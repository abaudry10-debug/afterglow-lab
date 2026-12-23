// Relève les statistiques privées d'Instagram (« Instagram API with Unified login » de Meta, compte professionnel / créateur)
// pour chaque Reel du compte et les écrit dans journal/analytics/ :
//   instagram-latest.json → tout le détail (compte, abonnés par jour, chaque Reel et ses mesures)
//   instagram-latest.md   → tableau lisible
//   instagram.csv         → une ligne par Reel et par relevé (historique)
//
// Lancé deux fois par jour par GitHub Actions (.github/workflows/yt-analytics.yml), juste après le relevé YouTube.
// Le jeton (utilisateur système) vient du secret GitHub IG_TOKEN, jamais du code. Il part dans un en-tête, jamais dans une adresse,
// et il est retiré de tout message d'erreur : le dépôt et ses journaux sont publics.
// Mode d'emploi et réparation : journal/instagram-connexion.md. Sans IG_TOKEN, le script ne fait rien et sort sans erreur.
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'journal', 'analytics');
const jsonFile = join(outDir, 'instagram-latest.json');
const TOKEN = (process.env.IG_TOKEN ?? '').trim();
if (!TOKEN) { console.log('IG_TOKEN absent : Instagram pas encore connecté (voir journal/instagram-connexion.md).'); process.exit(0); }
if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${TOKEN}`);
const API = 'https://graph.facebook.com/v26.0';
const propre = (t) => String(t).split(TOKEN).join('***').replace(/access_token=[^&\s"]+/g, 'access_token=***');
const now = new Date();
const stamp = now.toISOString().slice(0, 16).replace('T', ' ');

async function get(path, params = {}) {
  for (let essai = 1; ; essai++) {
    const r = await fetch(`${API}/${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${TOKEN}` } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if (r.status >= 500 && essai < 3) { await new Promise((ok) => setTimeout(ok, 2000 * essai)); continue; }
    const e = new Error(propre(`${r.status} ${j.error?.message ?? JSON.stringify(j)}`)); e.code = j.error?.code; throw e;
  }
}

// 1. Le jeton : autorisations et date d'expiration (information seulement, le relevé continue si Meta ne répond pas).
let tokenLine = 'clé acceptée (créée sans date d\'expiration ; Meta ne laisse pas la clé le vérifier elle-même)';
try {
  const { data: d } = await get('debug_token', { input_token: TOKEN });
  const jours = d.expires_at ? Math.round((d.expires_at * 1000 - now) / 864e5) : null;
  tokenLine = jours == null ? 'clé sans date d\'expiration'
    : `${jours < 10 ? '⚠️ ' : ''}clé valable jusqu'au ${new Date(d.expires_at * 1000).toISOString().slice(0, 10)} (${jours} j)`;
  console.log(`Autorisations de la clé : ${(d.scopes ?? []).join(', ') || '?'}`);
  if (d.scopes && !d.scopes.includes('instagram_manage_insights')) console.error('Il manque l\'autorisation instagram_manage_insights : refaire l\'étape 3 de journal/instagram-connexion.md.');
} catch (e) { console.warn(`Détails de la clé indisponibles : ${e.message}`); }
console.log(`Connexion Instagram : ${tokenLine}`);

// 2. Le compte : la clé est celle d'un utilisateur système, qui donne la liste des comptes Instagram qu'on lui a confiés.
let me;
try {
  const comptes = (await get('me/assigned_instagram_accounts', { fields: 'id,username' })).data ?? [];
  console.log(`Comptes Instagram accessibles : ${comptes.map((c) => '@' + c.username).join(', ') || 'aucun'}`);
  const c = comptes.find((x) => x.username === 'afterglowstudiodev') ?? comptes[0];
  if (!c) throw new Error('aucun compte Instagram confié à cette clé');
  me = await get(c.id, { fields: 'id,username,followers_count,follows_count,media_count' });
} catch (e) {
  console.error('Échec de la connexion à Instagram :', e.message);
  if (e.code === 190) console.error('La clé a expiré ou a été révoquée : refaire les étapes 3 et 4 de journal/instagram-connexion.md.');
  process.exit(1);
}
console.log(`Instagram @${me.username} : ${me.followers_count} abonnés, ${me.media_count} publications`);

// 3. Les publications.
const media = [];
let after = null;
do {
  const page = await get(`${me.id}/media`, { fields: 'id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count', limit: 100, ...(after ? { after } : {}) });
  media.push(...(page.data ?? []));
  after = page.paging?.next ? page.paging.cursors?.after : null; // l'adresse « next » contient la clé : on ne garde que le curseur
} while (after);
const reels = media.filter((m) => m.media_product_type === 'REELS' || m.media_type === 'VIDEO');
console.log(`${reels.length} Reels sur ${media.length} publications`);

// 4. Les mesures de chaque Reel. Instagram refuse toute la requête si une seule mesure n'existe pas (ou plus) :
//    on teste d'abord chaque mesure sur le premier Reel, puis on garde celles qui passent.
const WANTED = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'total_interactions', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'reels_skip_rate', 'reposts'];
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
  const j = await get(`${me.id}/insights`, { metric: 'follower_count', period: 'day', since, until: Math.floor(+now / 1000) });
  followers = (j.data?.[0]?.values ?? []).map((v) => ({ day: v.end_time?.slice(0, 10), value: v.value }));
} catch (e) { console.warn(`Abonnés par jour indisponibles : ${e.message}`); }

// 6. Écriture.
mkdirSync(outDir, { recursive: true });
writeFileSync(jsonFile, JSON.stringify({ releve_utc: stamp, token: tokenLine, compte: me, mesures: metrics, mesures_refusees: refused, followers, reels: out }, null, 1));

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
