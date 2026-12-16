// Veille des sujets proches de la chaîne : pour chaque sujet de journal/veille/requetes.json, cherche sur YouTube
// les Shorts les plus vus des N derniers jours, puis mesure :
//   - la demande     : vues médianes des 10 Shorts les plus vus ;
//   - la saturation  : part des vues prise par les grosses chaînes (≥ 1 M d'abonnés) ;
//   - l'ouverture    : nombre de « percées », des Shorts de petites chaînes (< 100 k abonnés) qui dépassent
//                      100 k vues ET 5 fois leur nombre d'abonnés. Si de petites chaînes y percent, la porte est ouverte ;
//   - les chaînes modèles : parmi les chaînes qui ont percé, celles dont les derniers Shorts font aussi de bons chiffres
//                      (un format qui marche de façon régulière, pas un coup de chance).
// Écrit journal/veille/niches.md (lecture), niches.json (détail) et niches.csv (historique, une ligne par sujet et par relevé).
//
// Lancé chaque lundi par GitHub Actions (.github/workflows/yt-analytics.yml), ou à la demande :
//   gh api -X POST repos/abaudry10-debug/afterglow-lab/actions/workflows/yt-analytics.yml/dispatches -f ref=main -f 'inputs[veille]=true'
// Mêmes identifiants que tools/yt-analytics.mjs (secrets GitHub YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN).
// Quota : ~100 unités par sujet (recherche) sur 10 000 par jour, ~3 par chaîne modèle.
// REUTILISER=1 : ne refait pas les recherches, reprend niches.json et recalcule seulement les chaînes modèles.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'journal', 'veille');
const conf = JSON.parse(readFileSync(join(dir, 'requetes.json'), 'utf8'));
const JOURS = conf.fenetre_jours ?? 60;
const PETITE = 100_000;
const GROSSE = 1_000_000;
const PERCEE_VUES = 100_000;
const PERCEE_RATIO = 5;
const PILIERS = { 0: 'nos formats', 1: 'secrets de jeux', 2: 'phénomènes joueur', 3: 'expériences visuelles', 4: 'histoires-coulisses' };

const [YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN] = ['YT_CLIENT_ID', 'YT_CLIENT_SECRET', 'YT_REFRESH_TOKEN'].map((k) => (process.env[k] ?? '').trim());
if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) {
  console.error('Il manque YT_CLIENT_ID, YT_CLIENT_SECRET ou YT_REFRESH_TOKEN.');
  process.exit(1);
}
const tok = await (await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: YT_CLIENT_ID, client_secret: YT_CLIENT_SECRET, refresh_token: YT_REFRESH_TOKEN, grant_type: 'refresh_token' }),
})).json();
if (!tok.access_token) { console.error('Échec du jeton OAuth :', JSON.stringify(tok)); process.exit(1); }
const auth = { authorization: `Bearer ${tok.access_token}` };

async function data(path, params) {
  for (let essai = 1; ; essai++) {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, { headers: auth });
    const j = await r.json();
    if (r.ok) return j;
    if (r.status >= 500 && essai < 3) { await new Promise((ok) => setTimeout(ok, 2000 * essai)); continue; }
    throw new Error(`${r.status} ${j.error?.message ?? JSON.stringify(j)}`);
  }
}
const secondes = (iso) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso ?? '') ?? []; return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };
const mediane = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

const depuis = new Date(Date.now() - JOURS * 86400e3).toISOString();
function verdictDe({ n, demande, partGros, chainesPercees }) {
  if (n < 10) return 'peu de Shorts';
  if (demande < 50_000) return 'faible demande';
  if (chainesPercees >= 4 && partGros < 0.5) return 'ouvert';
  if (partGros >= 0.6 || (chainesPercees <= 1 && demande >= 300_000)) return 'verrouillé';
  if (chainesPercees <= 1) return 'peu de percées';
  return 'disputé';
}
const subsCache = {};
const REUTILISER = process.env.REUTILISER === '1' && existsSync(join(dir, 'niches.json'));
const resultats = REUTILISER ? JSON.parse(readFileSync(join(dir, 'niches.json'), 'utf8')).resultats : [];
for (const { q, pilier } of REUTILISER ? [] : conf.sujets) {
  try {
    const s = await data('search', { part: 'id', type: 'video', q, videoDuration: 'short', publishedAfter: depuis, order: 'viewCount', relevanceLanguage: 'en', maxResults: 50 });
    const ids = s.items.map((i) => i.id.videoId).filter(Boolean);
    const vids = ids.length ? (await data('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') })).items : [];
    const manquants = [...new Set(vids.map((v) => v.snippet.channelId))].filter((c) => !(c in subsCache));
    for (let i = 0; i < manquants.length; i += 50) {
      for (const c of (await data('channels', { part: 'statistics', id: manquants.slice(i, i + 50).join(',') })).items) {
        subsCache[c.id] = c.statistics.hiddenSubscriberCount ? null : Number(c.statistics.subscriberCount);
      }
    }
    const shorts = vids
      .filter((v) => secondes(v.contentDetails.duration) <= 180)
      .map((v) => ({ id: v.id, titre: v.snippet.title, chaine: v.snippet.channelTitle, chaineId: v.snippet.channelId, publie: v.snippet.publishedAt.slice(0, 10), vues: Number(v.statistics.viewCount ?? 0), abonnes: subsCache[v.snippet.channelId] ?? null }))
      .sort((a, b) => b.vues - a.vues);
    const total = shorts.reduce((t, v) => t + v.vues, 0) || 1;
    const demande = mediane(shorts.slice(0, 10).map((v) => v.vues));
    const partGros = shorts.filter((v) => v.abonnes >= GROSSE).reduce((t, v) => t + v.vues, 0) / total;
    const percees = shorts.filter((v) => v.abonnes != null && v.abonnes < PETITE && v.vues >= PERCEE_VUES && v.vues >= PERCEE_RATIO * Math.max(v.abonnes, 1));
    const chainesPercees = new Set(percees.map((v) => v.chaineId)).size;
    const verdict = verdictDe({ n: shorts.length, demande, partGros, chainesPercees });
    resultats.push({ q, pilier, n: shorts.length, demande, partGros, percees: percees.length, chainesPercees, chaines: new Set(shorts.map((v) => v.chaineId)).size, verdict, exemples: percees.slice(0, 4), percees_liste: percees, top: shorts.slice(0, 3) });
    console.log(`${q} : ${shorts.length} Shorts, demande ${Math.round(demande)}, gros ${Math.round(partGros * 100)} %, percées ${percees.length} (${chainesPercees} chaînes) → ${verdict}`);
  } catch (e) {
    console.warn(`${q} : ignoré (${e.message})`);
    resultats.push({ q, pilier, erreur: e.message });
    if (/quota/i.test(e.message)) break;
  }
}

for (const r of resultats) if (!r.erreur) r.verdict = verdictDe(r);

// Chaînes modèles : la régularité des chaînes qui ont percé (médiane des vues de leurs 20 derniers Shorts).
const parChaine = {};
for (const r of resultats.filter((x) => !x.erreur)) {
  for (const v of r.percees_liste ?? r.exemples) {
    const c = (parChaine[v.chaineId] ??= { id: v.chaineId, chaine: v.chaine, abonnes: v.abonnes, sujets: new Set(), meilleur: v });
    c.sujets.add(r.q);
    if (v.vues > c.meilleur.vues) c.meilleur = v;
  }
}
const candidates = Object.values(parChaine).sort((a, b) => b.meilleur.vues - a.meilleur.vues).slice(0, 80);
const modeles = [];
try {
  for (let i = 0; i < candidates.length; i += 50) {
    for (const c of (await data('channels', { part: 'contentDetails', id: candidates.slice(i, i + 50).map((x) => x.id).join(',') })).items) {
      const m = candidates.find((x) => x.id === c.id); if (m) m.uploads = c.contentDetails.relatedPlaylists.uploads;
    }
  }
  for (const c of candidates.filter((x) => x.uploads)) {
    try {
      const pl = await data('playlistItems', { part: 'contentDetails', playlistId: c.uploads, maxResults: 25 });
      const ids = pl.items.map((i) => i.contentDetails.videoId);
      if (!ids.length) continue;
      const vs = (await data('videos', { part: 'statistics,contentDetails', id: ids.join(',') })).items.filter((v) => secondes(v.contentDetails.duration) <= 180).slice(0, 20);
      const vues = vs.map((v) => Number(v.statistics.viewCount ?? 0));
      modeles.push({ chaine: c.chaine, id: c.id, abonnes: c.abonnes, sujets: [...c.sujets], meilleur: c.meilleur, shortsRecents: vues.length, medianeRecente: mediane(vues), part100k: vues.filter((x) => x >= 100_000).length / (vues.length || 1) });
    } catch (e) { console.warn(`chaîne ${c.chaine} : ${e.message}`); }
  }
} catch (e) { console.warn(`Chaînes modèles ignorées : ${e.message}`); }
modeles.sort((a, b) => b.medianeRecente - a.medianeRecente);
const regulieres = modeles.filter((m) => m.shortsRecents >= 8 && m.medianeRecente >= 50_000);
console.log(`Chaînes modèles : ${regulieres.length} régulières sur ${modeles.length} analysées.`);

// Écriture.
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
const csvPath = join(dir, 'niches.csv');
const avant = {};
if (existsSync(csvPath)) {
  for (const l of readFileSync(csvPath, 'utf8').trim().split('\n').slice(1)) {
    const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
    avant[c[1]] = { demande: +c[4], chainesPercees: +c[7] };
  }
}
writeFileSync(join(dir, 'niches.json'), JSON.stringify({ releve_utc: stamp, fenetre_jours: JOURS, seuils: { PETITE, GROSSE, PERCEE_VUES, PERCEE_RATIO }, resultats, modeles }, null, 1));
if (REUTILISER) { /* l'historique a déjà ce relevé */ } else {
if (!existsSync(csvPath)) writeFileSync(csvPath, 'releve_utc,sujet,pilier,shorts,demande_mediane_top10,part_grosses_chaines,percees,chaines_percees,verdict\n');
appendFileSync(csvPath, resultats.filter((r) => !r.erreur).map((r) => [stamp, `"${r.q}"`, r.pilier, r.n, Math.round(r.demande), r.partGros.toFixed(2), r.percees, r.chainesPercees, r.verdict].join(',') + '\n').join(''));
}

const k = (x) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)} M` : x >= 1e3 ? `${Math.round(x / 1e3)} k` : String(Math.round(x)));
const tendance = (r) => { const a = avant[r.q]; if (!a) return ''; const d = r.chainesPercees - a.chainesPercees; return d > 0 ? ` ▲${d}` : d < 0 ? ` ▼${-d}` : ''; };
const ORDRE = { ouvert: 0, disputé: 1, 'peu de percées': 2, verrouillé: 3, 'faible demande': 4, 'peu de Shorts': 5 };
const ok = resultats.filter((r) => !r.erreur).sort((a, b) => ORDRE[a.verdict] - ORDRE[b.verdict] || b.chainesPercees - a.chainesPercees || b.demande - a.demande);
const md = [
  `# Veille des sujets proches — relevé du ${stamp} UTC`, '',
  'Généré par `tools/veille-niches.mjs` (ne pas modifier à la main). Comment s\'en servir : `journal/amelioration-continue.md`, étape 1.', '',
  `Shorts YouTube en anglais publiés dans les ${JOURS} derniers jours, 50 plus vus par sujet. Sujets dans \`journal/veille/requetes.json\`.`, '',
  `- **Demande** : vues médianes des 10 Shorts les plus vus du sujet.`,
  `- **Gros** : part des vues prise par des chaînes de plus de 1 M d'abonnés.`,
  `- **Percées** : Shorts de chaînes de moins de 100 k abonnés qui font plus de 100 k vues et plus de 5 fois leurs abonnés (entre parenthèses : nombre de chaînes différentes ; ▲▼ : écart avec le relevé précédent).`,
  `- **Verdict** : *ouvert* = au moins 4 petites chaînes y percent et les grosses prennent moins de la moitié des vues ; *verrouillé* = les grosses prennent 60 % ou plus, ou presque personne de petit n'y perce ; *disputé* = entre les deux ; *peu de percées* = au plus 1 petite chaîne y perce, sans grosse chaîne dominante ; *faible demande* = top 10 sous 50 k vues.`, '',
  'Limites : la recherche YouTube n\'est pas le fil Shorts ; ce relevé dit où de petites chaînes réussissent, pas ce qui marchera pour nous. C\'est un indicateur parmi d\'autres (nos propres chiffres passent avant).', '',
  '| Verdict | Sujet | Pilier | Demande | Gros | Percées | Chaînes |',
  '|---|---|---|---|---|---|---|',
  ...ok.map((r) => `| ${r.verdict} | ${r.q} | ${PILIERS[r.pilier] ?? r.pilier} | ${k(r.demande)} | ${Math.round(r.partGros * 100)} % | ${r.percees} (${r.chainesPercees})${tendance(r)} | ${r.chaines} |`),
  ...resultats.filter((r) => r.erreur).map((r) => `| erreur | ${r.q} | ${PILIERS[r.pilier] ?? r.pilier} | — | — | — | — |`),
  '', '## Chaînes modèles (petites chaînes régulières)', '',
  'Chaînes de moins de 100 k abonnés qui ont percé sur un sujet ci-dessus ET dont les 20 derniers Shorts font au moins 50 k vues en médiane : leur format marche de façon répétée. À regarder pour comprendre ce qui accroche (rythme, 1re image, texte), sans copier.', '',
  '| Chaîne | Abonnés | Vues médianes (20 derniers Shorts) | Shorts ≥ 100 k | Sujets | Meilleure percée |',
  '|---|---|---|---|---|---|',
  ...regulieres.slice(0, 25).map((m) => `| ${m.chaine.replace(/\|/g, '/')} | ${k(m.abonnes)} | ${k(m.medianeRecente)} | ${Math.round(m.part100k * 100)} % | ${m.sujets.join(', ')} | ${k(m.meilleur.vues)} « ${m.meilleur.titre.replace(/\|/g, '/').slice(0, 70)} » https://youtube.com/shorts/${m.meilleur.id} |`),
  ...(regulieres.length ? [] : ['| — | | | | | |']),
  '', `Chaînes qui ont percé une fois mais pas de façon régulière (coup de chance probable) : ${modeles.length - regulieres.length} sur ${modeles.length}.`,
  '', '## Exemples de percées (petites chaînes)', '',
  'Les titres sont des accroches qui ont marché pour une petite chaîne : à lire comme exemples, pas à copier.', '',
  ...ok.filter((r) => r.exemples.length).flatMap((r) => [
    `**${r.q}** (${r.verdict})`, '',
    ...r.exemples.map((v) => `- ${k(v.vues)} vues, ${k(v.abonnes)} abonnés, ${v.publie} : « ${v.titre.replace(/\|/g, '/')} » (${v.chaine}) https://youtube.com/shorts/${v.id}`),
    '',
  ]),
];
writeFileSync(join(dir, 'niches.md'), md.join('\n'));
console.log(`Écrit journal/veille/niches.md (${ok.length} sujets).`);
