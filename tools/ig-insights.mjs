// Relève les statistiques privées d'Instagram (API Instagram avec connexion Instagram, compte professionnel / créateur)
// pour chaque Reel du compte et les écrit dans journal/analytics/ :
//   instagram-latest.json → tout le détail (compte, abonnés par jour, chaque Reel et ses mesures)
//   instagram-latest.md   → tableau lisible
//   instagram.csv         → une ligne par Reel et par relevé (historique)
//
// Lancé deux fois par jour par GitHub Actions (.github/workflows/yt-analytics.yml), juste après le relevé YouTube.
// Le jeton vient des secrets GitHub du dépôt, jamais du code : IG_TOKEN (jeton longue durée, valable 60 jours).
// Renouvellement : une fois par jour au plus, le script demande à Instagram un nouveau jeton (encore 60 jours) et l'écrit
// dans le fichier IG_NEW_TOKEN_FILE (hors du dépôt) ; le workflow le range alors dans le secret IG_TOKEN
// (il lui faut le secret GH_SECRETS_TOKEN, voir journal/instagram-connexion.md).
// À la main (si IG_TOKEN existe) : node tools/ig-insights.mjs
// Sans IG_TOKEN, le script ne fait rien et sort sans erreur (Instagram pas encore connecté).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'journal', 'analytics');
const jsonFile = join(outDir, 'instagram-latest.json');
const TOKEN = (process.env.IG_TOKEN ?? '').trim();
if (!TOKEN) { console.log('IG_TOKEN absent : Instagram pas encore connecté (voir journal/instagram-connexion.md).'); process.exit(0); }
if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${TOKEN}`);
const API = 'https://graph.instagram.com';
const prev = existsSync(jsonFile) ? JSON.parse(readFileSync(jsonFile, 'utf8')) : {};
const now = new Date();
const stamp = now.toISOString().slice(0, 16).replace('T', ' ');

async function get(path, params = {}, token = TOKEN) {
  for (let essai = 1; ; essai++) {
    const r = await fetch(`${API}/${path}?${new URLSearchParams({ ...params, access_token: token })}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if (r.status >= 500 && essai < 3) { await new Promise((ok) => setTimeout(ok, 2000 * essai)); continue; }
    const e = new Error(`${r.status} ${j.error?.message ?? JSON.stringify(j)}`); e.code = j.error?.code; throw e;
  }
}

// 1. Le compte.
let me;
try {
  me = await get('me', { fields: 'user_id,username,account_type,followers_count,follows_count,media_count' });
} catch (e) {
  console.error('Échec de la connexion à Instagram :', e.message);
  if (e.code === 190) console.error('Le jeton a expiré ou a été révoqué : refaire l\'étape 3 de journal/instagram-connexion.md.');
  process.exit(1);
}
console.log(`Instagram @${me.username} (${me.account_type}) : ${me.followers_count} abonnés, ${me.media_count} publications`);

// 2. Le jeton : on note quand on l'a vu pour la 1re fois (empreinte, jamais le jeton) pour annoncer son expiration,
//    et on le renouvelle une fois par jour au plus (Instagram exige qu'il ait au moins 24 h).
const fp = createHash('sha256').update(TOKEN).digest('hex').slice(0, 12);
let tokenInfo = prev.token_info?.fp === fp ? prev.token_info : { fp, vu_le: now.toISOString(), expire_vers: new Date(+now + 60 * 864e5).toISOString() };
const newFile = process.env.IG_NEW_TOKEN_FILE;
const lastRefresh = prev.token_info?.renouvele_le ? new Date(prev.token_info.renouvele_le) : null;
const canSave = newFile && process.env.IG_CAN_SAVE === '1'; // sans moyen de ranger le nouveau jeton, ne pas le demander
if (canSave && (!lastRefresh || now - lastRefresh > 20 * 36e5)) {
  try {
    const r = await get('refresh_access_token', { grant_type: 'ig_refresh_token' });
    if (r.access_token) {
      if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${r.access_token}`);
      writeFileSync(newFile, r.access_token, { mode: 0o600 });
      const nfp = createHash('sha256').update(r.access_token).digest('hex').slice(0, 12);
      tokenInfo = { fp: nfp, vu_le: now.toISOString(), renouvele_le: now.toISOString(), expire_vers: new Date(+now + (r.expires_in ?? 60 * 86400) * 1000).toISOString() };
      console.log(`Jeton renouvelé : valable jusqu'au ${tokenInfo.expire_vers.slice(0, 10)} (si le workflow arrive à le ranger dans le secret IG_TOKEN).`);
    }
  } catch (e) {
    console.warn(`Renouvellement du jeton refusé (normal s'il a moins de 24 h) : ${e.message}`);
  }
}
const daysLeft = (new Date(tokenInfo.expire_vers) - now) / 864e5;
const tokenLine = tokenInfo.renouvele_le
  ? `jeton renouvelé automatiquement le ${tokenInfo.renouvele_le.slice(0, 10)}, valable jusque vers le ${tokenInfo.expire_vers.slice(0, 10)}`
  : `${daysLeft < 10 ? '⚠️ ' : ''}jeton pas encore renouvelé automatiquement ; il expire vers le ${tokenInfo.expire_vers.slice(0, 10)} (${Math.round(daysLeft)} j)` +
    (canSave ? '' : ' : secret GH_SECRETS_TOKEN manquant, voir journal/instagram-connexion.md');
console.log(`Connexion Instagram : ${tokenLine}`);

// 3. Les publications.
const media = [];
let next = null;
do {
  const page = next ? await (await fetch(next)).json() : await get('me/media', { fields: 'id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count', limit: 100 });
  media.push(...(page.data ?? []));
  next = page.paging?.next ?? null;
} while (next);
const reels = media.filter((m) => m.media_product_type === 'REELS' || m.media_type === 'VIDEO');
console.log(`${reels.length} Reels sur ${media.length} publications`);

// 4. Les mesures de chaque Reel. Instagram refuse toute la requête si une seule mesure n'existe pas (ou plus) :
//    on teste d'abord chaque mesure sur le premier Reel, puis on garde celles qui passent.
const WANTED = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'total_interactions', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'reels_skip_rate'];
const val = (d) => d.total_value?.value ?? d.values?.[0]?.value ?? null;
let metrics = WANTED;
const refused = {};
async function insights(id) {
  const j = await get(`${id}/insights`, { metric: metrics.join(',') });
  return Object.fromEntries((j.data ?? []).map((d) => [d.name, val(d)]));
}
if (reels.length) {
  try { await insights(reels[0].id); } catch {
    const ok = [];
    for (const m of WANTED) {
      try { await get(`${reels[0].id}/insights`, { metric: m }); ok.push(m); } catch (e) { refused[m] = e.message; }
    }
    metrics = ok;
    console.warn(`Mesures refusées par Instagram : ${Object.keys(refused).join(', ') || 'aucune'}`);
  }
}
const out = [];
for (const m of reels) {
  let stats = null, erreur = null;
  try { stats = metrics.length ? await insights(m.id) : {}; } catch (e) { erreur = e.message; }
  out.push({ id: m.id, published: m.timestamp, permalink: m.permalink, caption: (m.caption ?? '').slice(0, 300), like_count: m.like_count, comments_count: m.comments_count, stats, erreur });
}

// 5. Les abonnés gagnés par jour (30 derniers jours au plus, selon Instagram).
let followers = null;
try {
  const since = Math.floor((+now - 29 * 864e5) / 1000);
  const j = await get('me/insights', { metric: 'follower_count', period: 'day', since, until: Math.floor(+now / 1000) });
  followers = (j.data?.[0]?.values ?? []).map((v) => ({ day: v.end_time?.slice(0, 10), value: v.value }));
} catch (e) { console.warn(`Abonnés par jour indisponibles : ${e.message}`); }

// 6. Écriture.
mkdirSync(outDir, { recursive: true });
writeFileSync(jsonFile, JSON.stringify({ releve_utc: stamp, token: tokenLine, token_info: tokenInfo, compte: me, mesures: metrics, mesures_refusees: refused, followers, reels: out }, null, 1));

const n = (x, d = 0) => (x == null ? '?' : Number(x).toFixed(d));
const pct = (x) => (x == null ? '?' : `${Math.round(x > 1 ? x : x * 100)} %`);
const one = (s) => String(s ?? '').split('\n')[0].replace(/\|/g, '/').slice(0, 70);
const md = [
  `# Instagram — relevé du ${stamp} UTC`, '',
  `Compte @${me.username} : ${me.followers_count} abonnés, ${me.media_count} publications. Instagram a jusqu'à 48 h de retard sur certaines mesures.`, '',
  `Connexion Instagram : ${tokenLine}`, '',
  '« Balayés 3 s » = part des vues où la personne a passé le Reel dans les 3 premières secondes (`reels_skip_rate` : plus bas = meilleure accroche).', '',
  '| Publié | Légende | Vues | Comptes touchés | Balayés 3 s | Visionnage moyen (s) | Partages | Enregistrements | J\'aime | Comm. |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...out.map((r) => { const s = r.stats ?? {}; return `| ${r.published?.slice(0, 16).replace('T', ' ')} | ${one(r.caption)} | ${n(s.views)} | ${n(s.reach)} | ${pct(s.reels_skip_rate)} | ${s.ig_reels_avg_watch_time == null ? '?' : n(s.ig_reels_avg_watch_time / 1000, 1)} | ${n(s.shares)} | ${n(s.saved)} | ${n(s.likes ?? r.like_count)} | ${n(s.comments ?? r.comments_count)} |`; }),
  '',
];
if (Object.keys(refused).length) md.push(`Mesures refusées par Instagram à ce relevé : ${Object.keys(refused).join(', ')}.`, '');
writeFileSync(join(outDir, 'instagram-latest.md'), md.join('\n'));

const csv = join(outDir, 'instagram.csv');
if (!existsSync(csv)) writeFileSync(csv, `releve_utc,media_id,publie_utc,${WANTED.join(',')}\n`);
appendFileSync(csv, out.map((r) => [stamp, r.id, r.published?.slice(0, 16).replace('T', ' '), ...WANTED.map((k) => r.stats?.[k] ?? '')].join(',') + '\n').join(''));
console.log(md.join('\n'));
