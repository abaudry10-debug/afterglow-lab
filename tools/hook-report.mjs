// Bilan des accroches : croise journal/hooks.csv (ce que chaque clip a tenté) avec journal/analytics/latest.json
// (ce que YouTube Analytics a mesuré) et écrit journal/analytics/hooks.md (+ hooks.json).
//   node tools/hook-report.mjs
// Lancé par GitHub Actions juste après tools/yt-analytics.mjs et tools/ig-insights.mjs. Aucun accès réseau : il lit seulement des fichiers.
// Instagram : section à part, à partir de journal/analytics/instagram-latest.json (s'il existe).
//
// Ce qu'on mesure pour une accroche (YouTube Shorts) :
//   restés      = vues engagées / vues : la part qui n'a pas balayé au début (proche de « ont continué de regarder »)
//   ret. 3 s    = part de l'audience encore là à 3 s (courbe de rétention ; > 100 % quand les gens revoient en boucle)
//   perf. 3 s   = performance relative de la rétention à 3 s par rapport aux Shorts de même durée sur YouTube
//                 (0,5 = dans la moyenne de YouTube, 1 = meilleur que tous) : le chiffre le plus juste pour comparer des accroches
//   ret. 50 %   = rétention à mi-vidéo : ce qui sépare un succès d'un clip moyen (le corps du clip, pas l'accroche)
//   abonnés et partages pour 1 000 vues, vues des 3 premiers jours (J0 à J2, pour comparer à âge égal)
// Une vidéo n'est jugée que quand Analytics a ses 3 premiers jours (J0 à J2) et sa courbe de rétention :
// Analytics a 1 à 3 jours de retard, donc compter 4 à 5 jours après la publication.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'journal', 'analytics');
const latest = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8'));

// CSV simple (champs entre guillemets possibles).
function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const out = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); rows.push(out);
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const hooksFile = join(root, 'journal', 'hooks.csv');
const registry = existsSync(hooksFile) ? parseCsv(readFileSync(hooksFile, 'utf8')) : [];
const byVideo = Object.fromEntries(registry.map((r) => [r.video_id, r]));

const secs = (iso) => { const m = /PT(?:(\d+)M)?(?:(\d+)S)?/.exec(iso ?? ''); return m ? (+m[1] || 0) * 60 + (+m[2] || 0) : null; };
const near = (ret, r, key) => { if (!ret?.length) return null; const p = ret.reduce((a, b) => (Math.abs(b.elapsedVideoTimeRatio - r) < Math.abs(a.elapsedVideoTimeRatio - r) ? b : a)); return p[key] ?? null; };
const releve = new Date(latest.releve_utc.replace(' ', 'T') + 'Z');
const lastDay = latest.videos.flatMap((v) => (v.daily ?? []).filter((d) => d.views > 0).map((d) => d.day)).sort().at(-1) ?? '';

const rows = latest.videos.map((v) => {
  const s = v.stats ?? {};
  const dur = secs(v.duration);
  const age = (releve - new Date(v.published)) / 864e5;
  const r3 = dur ? Math.min(1, 3 / dur) : 0.1;
  const pubDay = v.published?.slice(0, 10);
  // Jours déjà comptés par Analytics (le dernier jour avec des vues sur la chaîne = la limite des données).
  const firstDays = (v.daily ?? []).filter((d) => d.day >= pubDay && d.day <= lastDay).slice(0, 3);
  return {
    id: v.id, title: v.title, published: v.published?.slice(0, 10), age: +age.toFixed(1), dur,
    mature: firstDays.length === 3 && !!v.retention?.length,
    views: s.views ?? null,
    restes: s.views ? s.engagedViews / s.views : null,
    ret3: near(v.retention, r3, 'audienceWatchRatio'),
    perf3: near(v.retention, r3, 'relativeRetentionPerformance'),
    ret50: near(v.retention, 0.5, 'audienceWatchRatio'),
    pct: s.averageViewPercentage ?? null,
    subsK: s.views ? (s.subscribersGained / s.views) * 1000 : null,
    sharesK: s.views ? (s.shares / s.views) * 1000 : null,
    views3d: firstDays.length === 3 ? firstDays.reduce((a, d) => a + d.views, 0) : null,
    reg: byVideo[v.id] ?? null,
  };
});

// Repères : médiane des vidéos jugeables.
const median = (xs) => { const a = xs.filter((x) => x != null).sort((p, q) => p - q); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const mature = rows.filter((r) => r.mature);
const KEYS = ['restes', 'ret3', 'perf3', 'ret50', 'pct', 'subsK', 'views3d'];
const med = Object.fromEntries(KEYS.map((k) => [k, median(mature.map((r) => r[k]))]));
const mark = (x, m) => (x == null || m == null ? '' : x > m * 1.1 ? ' ▲' : x < m * 0.9 ? ' ▼' : '');

// Verdict de l'accroche : restés et perf. 3 s contre la médiane de la chaîne.
for (const r of rows) {
  if (!r.mature) { r.verdict = r.views == null ? 'pas encore de données' : `trop tôt (${r.age} j)`; continue; }
  if (r.restes == null || r.perf3 == null) { r.verdict = 'données incomplètes'; continue; }
  const up = [r.restes > med.restes * 1.1, r.perf3 > med.perf3 * 1.1].filter(Boolean).length;
  const down = [r.restes < med.restes * 0.9, r.perf3 < med.perf3 * 0.9].filter(Boolean).length;
  r.verdict = up && !down ? 'accroche forte' : down && !up ? 'accroche faible' : 'accroche moyenne';
}

const pc = (x) => (x == null ? '?' : `${Math.round(x * 100)} %`);
const f = (x, d = 0) => (x == null ? '?' : Number(x).toFixed(d).replace('.', ','));
const md = [
  `# Bilan des accroches — relevé du ${latest.releve_utc} UTC`, '',
  'Généré par `tools/hook-report.mjs` (ne pas modifier à la main). Méthode et boucle : `journal/amelioration-continue.md`.', '',
  latest.token ? `Connexion YouTube : ${latest.token}` : '', '',
  `Données Analytics jusqu'au ${lastDay || '?'} inclus. Une vidéo est jugée quand ses 3 premiers jours et sa courbe de rétention sont arrivés.`, '',
  `Repères (médiane des ${mature.length} vidéos jugées) : restés ${pc(med.restes)}, rétention à 3 s ${pc(med.ret3)}, perf. relative à 3 s ${f(med.perf3, 2)}, rétention à mi-vidéo ${pc(med.ret50)}, % regardé ${f(med.pct)} %, abonnés pour 1 000 vues ${f(med.subsK, 1)}, vues J0–J2 ${f(med.views3d)}.`,
  '▲ / ▼ : plus de 10 % au-dessus / en dessous de la médiane.', '',
  '## Toutes les vidéos', '',
  '| Publiée | Clip | Forme d\'accroche | Texte d\'accroche | Restés | Rét. 3 s | Perf. 3 s | Rét. 50 % | % regardé | Abonnés /1 000 | Vues J0–J2 | Vues | Verdict |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.published} | ${r.reg?.clip ?? `**à enregistrer** (${r.title})`} | ${r.reg?.forme_accroche || '?'} | ${r.reg?.texte_accroche || '?'} | ${pc(r.restes)}${mark(r.restes, med.restes)} | ${pc(r.ret3)}${mark(r.ret3, med.ret3)} | ${f(r.perf3, 2)}${mark(r.perf3, med.perf3)} | ${pc(r.ret50)}${mark(r.ret50, med.ret50)} | ${f(r.pct)}${mark(r.pct, med.pct)} | ${f(r.subsK, 1)}${mark(r.subsK, med.subsK)} | ${f(r.views3d)}${mark(r.views3d, med.views3d)} | ${f(r.views)} | ${r.verdict} |`),
  '',
];

// Par forme d'accroche (seulement les vidéos jugeables).
const forms = {};
for (const r of mature) { const k = r.reg?.forme_accroche || '?'; (forms[k] ??= []).push(r); }
md.push('## Par forme d\'accroche', '', 'Peu de vidéos par forme : une tendance, pas une preuve (il faut au moins 3 vidéos par forme).', '',
  '| Forme | Vidéos | Restés (méd.) | Perf. 3 s (méd.) | Rét. 50 % (méd.) | Vues J0–J2 (méd.) |', '|---|---|---|---|---|---|',
  ...Object.entries(forms).sort((a, b) => median(b[1].map((r) => r.restes)) - median(a[1].map((r) => r.restes)))
    .map(([k, rs]) => `| ${k} | ${rs.length} | ${pc(median(rs.map((r) => r.restes)))} | ${f(median(rs.map((r) => r.perf3)), 2)} | ${pc(median(rs.map((r) => r.ret50)))} | ${f(median(rs.map((r) => r.views3d)))} |`), '');

// Hypothèses testées par un clip : à reporter dans journal/enseignements.md.
const tested = rows.filter((r) => r.reg?.hypothese_testee);
if (tested.length) {
  md.push('## Hypothèses testées par un clip', '', 'À reporter dans `journal/enseignements.md` dès que le clip est jugeable.', '',
    ...tested.map((r) => `- **${r.reg.clip}** — « ${r.reg.hypothese_testee} » → ${r.verdict}${r.mature ? ` (restés ${pc(r.restes)}, perf. 3 s ${f(r.perf3, 2)}, rét. 50 % ${pc(r.ret50)})` : ''}`), '');
}
const missing = rows.filter((r) => !r.reg);
if (missing.length) md.push('## Vidéos à enregistrer dans journal/hooks.csv', '', ...missing.map((r) => `- ${r.id} · ${r.published} · ${r.title}`), '');

// Instagram (si tools/ig-insights.mjs a déjà tourné) : chaque Reel relié à son clip par la colonne ig_media_id de hooks.csv.
// Pas de courbe de rétention ici : l'accroche se lit sur « balayés 3 s » (plus bas = mieux), le corps sur le visionnage moyen,
// et le partage (le ressort d'Instagram) sur les partages pour 1 000 vues. Chiffres cumulés : comparer à âge égal (colonne Âge).
const igFile = join(dir, 'instagram-latest.json');
let igRows = [];
if (existsSync(igFile)) {
  const ig = JSON.parse(readFileSync(igFile, 'utf8'));
  const byIg = Object.fromEntries(registry.filter((r) => r.ig_media_id).map((r) => [r.ig_media_id, r]));
  const relIg = new Date(ig.releve_utc.replace(' ', 'T') + 'Z');
  igRows = ig.reels.map((m) => {
    const s = m.stats ?? {};
    const skip = s.reels_skip_rate == null ? null : s.reels_skip_rate > 1 ? s.reels_skip_rate / 100 : s.reels_skip_rate;
    return {
      id: m.id, published: m.published?.slice(0, 10), age: +((relIg - new Date(m.published)) / 864e5).toFixed(1), caption: m.caption,
      views: s.views ?? null, skip, watch: s.ig_reels_avg_watch_time == null ? null : s.ig_reels_avg_watch_time / 1000,
      sharesK: s.views ? ((s.shares ?? 0) / s.views) * 1000 : null, savesK: s.views ? ((s.saved ?? 0) / s.views) * 1000 : null,
      commentsK: s.views ? ((s.comments ?? m.comments_count ?? 0) / s.views) * 1000 : null, reg: byIg[m.id] ?? null,
    };
  });
  const old = igRows.filter((r) => r.age >= 3);
  const im = Object.fromEntries(['views', 'skip', 'watch', 'sharesK', 'savesK', 'commentsK'].map((k) => [k, median(old.map((r) => r[k]))]));
  const markLow = (x, m) => (x == null || m == null ? '' : x < m * 0.9 ? ' ▲' : x > m * 1.1 ? ' ▼' : ''); // balayés : plus bas = mieux
  md.push('## Instagram', '', `Relevé Instagram du ${ig.releve_utc} UTC. Connexion Instagram : ${ig.token}`, '',
    `Repères (médiane des ${old.length} Reels de 3 jours et plus) : vues ${f(im.views)}, balayés 3 s ${pc(im.skip)}, visionnage moyen ${f(im.watch, 1)} s, partages pour 1 000 vues ${f(im.sharesK, 1)}, enregistrements pour 1 000 vues ${f(im.savesK, 1)}, commentaires pour 1 000 vues ${f(im.commentsK, 1)}.`,
    '▲ / ▼ : meilleur / moins bon que la médiane de plus de 10 % (pour « balayés 3 s », ▲ veut dire moins de balayés).', '',
    '| Publié | Âge (j) | Clip | Forme d\'accroche | Vues | Balayés 3 s | Visionnage moy. (s) | Partages /1 000 | Enreg. /1 000 | Comm. /1 000 |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...igRows.map((r) => `| ${r.published} | ${f(r.age, 1)} | ${r.reg?.clip ?? `**à relier** (${String(r.caption ?? '').split('\n')[0].replace(/\|/g, '/').slice(0, 50)})`} | ${r.reg?.forme_accroche || '?'} | ${f(r.views)}${mark(r.views, im.views)} | ${pc(r.skip)}${markLow(r.skip, im.skip)} | ${f(r.watch, 1)}${mark(r.watch, im.watch)} | ${f(r.sharesK, 1)}${mark(r.sharesK, im.sharesK)} | ${f(r.savesK, 1)}${mark(r.savesK, im.savesK)} | ${f(r.commentsK, 1)}${mark(r.commentsK, im.commentsK)} |`), '');
  const loose = igRows.filter((r) => !r.reg);
  if (loose.length) md.push('Reels à relier à leur clip (mettre leur identifiant dans la colonne `ig_media_id` de `journal/hooks.csv`) :', '',
    ...loose.map((r) => `- ${r.id} · ${r.published} · ${String(r.caption ?? '').split('\n')[0].slice(0, 80)}`), '');
}

writeFileSync(join(dir, 'hooks.md'), md.join('\n'));
writeFileSync(join(dir, 'hooks.json'), JSON.stringify({ releve_utc: latest.releve_utc, medianes: med, videos: rows, instagram: igRows }, null, 1));
console.log(md.join('\n'));
