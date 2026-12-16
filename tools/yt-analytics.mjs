// Relève les statistiques privées de YouTube Studio (API YouTube Analytics) pour chaque vidéo de la chaîne
// et les écrit dans journal/analytics/ :
//   latest.json  → tout le détail (par vidéo : chiffres, courbe de rétention, sources de trafic, vues par jour ;
//                  pour la chaîne : âge/sexe, pays, appareils)
//   latest.md    → tableau lisible
//   videos.csv   → une ligne par vidéo et par relevé (historique)
//
// Lancé chaque jour par GitHub Actions (.github/workflows/yt-analytics.yml).
// Les identifiants viennent des secrets GitHub du dépôt, jamais du code :
//   YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN
// À la main (si ces variables existent) : node tools/yt-analytics.mjs
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'journal', 'analytics');
const [YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN] = ['YT_CLIENT_ID', 'YT_CLIENT_SECRET', 'YT_REFRESH_TOKEN'].map((k) => (process.env[k] ?? '').trim());
if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) {
  console.error('Il manque YT_CLIENT_ID, YT_CLIENT_SECRET ou YT_REFRESH_TOKEN.');
  process.exit(1);
}

// 1. Jeton d'accès (valable 1 h) à partir du jeton de renouvellement.
const tok = await (await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: YT_CLIENT_ID, client_secret: YT_CLIENT_SECRET, refresh_token: YT_REFRESH_TOKEN, grant_type: 'refresh_token' }),
})).json();
if (!tok.access_token) {
  console.error('Échec du jeton OAuth :', JSON.stringify(tok));
  if (tok.error === 'invalid_grant') console.error('Le jeton de renouvellement a expiré ou a été révoqué : refaire l\'étape 3 de journal/youtube-connexion.md.');
  process.exit(1);
}
const auth = { authorization: `Bearer ${tok.access_token}` };
// Durée de vie du jeton de renouvellement : Google ne l'indique que s'il est limité (appli en mode « Test » : 7 jours).
const left = tok.refresh_token_expires_in;
const token = left
  ? `⚠️ jeton LIMITÉ, il expire dans ${(left / 86400).toFixed(1)} jours (appli Google en mode Test) : voir journal/youtube-connexion.md`
  : 'jeton permanent (aucune date d\'expiration annoncée par Google)';
console.log(`Connexion YouTube : ${token}`);

// Requête GET ; on réessaie 2 fois les erreurs passagères de Google (5xx).
async function get(url, params) {
  for (let essai = 1; ; essai++) {
    const r = await fetch(`${url}?${new URLSearchParams(params)}`, { headers: auth });
    const j = await r.json();
    if (r.ok) return j;
    if (r.status >= 500 && essai < 3) { await new Promise((ok) => setTimeout(ok, 2000 * essai)); continue; }
    throw new Error(`${r.status} ${j.error?.message ?? JSON.stringify(j)}`);
  }
}
const data = (path, p) => get(`https://www.googleapis.com/youtube/v3/${path}`, p);

const today = new Date().toISOString().slice(0, 10);
const START = '2026-12-01';
// Rapport Analytics ; si une métrique n'est pas acceptée, on réessaie sans elle (l'API refuse tout le rapport sinon).
async function report(params, optional = []) {
  let metrics = params.metrics.split(',');
  for (;;) {
    try {
      const j = await get('https://youtubeanalytics.googleapis.com/v2/reports', { ids: 'channel==MINE', startDate: START, endDate: today, ...params, metrics: metrics.join(',') });
      const cols = j.columnHeaders.map((c) => c.name);
      return (j.rows ?? []).map((r) => Object.fromEntries(r.map((v, i) => [cols[i], v])));
    } catch (e) {
      const named = /identifier \((\w+)\)/.exec(e.message)?.[1];
      const drop = optional.includes(named) && metrics.includes(named) ? named : null;
      if (!drop) { console.warn(`  rapport ignoré (${params.dimensions ?? 'total'}) : ${e.message}`); return null; }
      console.warn(`  « ${drop} » refusée, on réessaie sans : ${e.message}`);
      metrics = metrics.filter((m) => m !== drop);
    }
  }
}

// 2. Liste des vidéos de la chaîne.
const ch = (await data('channels', { part: 'snippet,statistics,contentDetails', mine: 'true' })).items[0];
const ids = [];
let page;
do {
  const pl = await data('playlistItems', { part: 'contentDetails', playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: 50, ...(page && { pageToken: page }) });
  ids.push(...pl.items.map((i) => i.contentDetails.videoId));
  page = pl.nextPageToken;
} while (page);
const meta = {};
for (let i = 0; i < ids.length; i += 50) {
  for (const v of (await data('videos', { part: 'snippet,contentDetails,statistics', id: ids.slice(i, i + 50).join(',') })).items) {
    meta[v.id] = { title: v.snippet.title, published: v.snippet.publishedAt, duration: v.contentDetails.duration, public: v.statistics };
  }
}
console.log(`${ch.snippet.title} : ${ids.length} vidéos`);

// 3. Chiffres par vidéo (cumul depuis la publication).
const MAIN = 'views,engagedViews,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,dislikes,comments,shares,subscribersGained,subscribersLost';
const perVideo = await report({ dimensions: 'video', metrics: MAIN, sort: '-views', maxResults: 200 }, ['engagedViews', 'dislikes']) ?? [];
const byId = Object.fromEntries(perVideo.map((r) => [r.video, r]));

// 4. Détail de chaque vidéo : courbe de rétention, sources de trafic, vues par jour.
const videos = [];
for (const id of ids) {
  const f = { filters: `video==${id}` };
  const retention = await report({ ...f, dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio,relativeRetentionPerformance' }, ['relativeRetentionPerformance']);
  const traffic = await report({ ...f, dimensions: 'insightTrafficSourceType', metrics: 'views,estimatedMinutesWatched', sort: '-views' });
  const daily = await report({ ...f, dimensions: 'day', metrics: 'views,engagedViews,averageViewPercentage,shares,subscribersGained', sort: 'day' }, ['engagedViews']);
  videos.push({ id, ...meta[id], stats: byId[id] ?? null, retention, traffic, daily });
}

// 5. Public de la chaîne.
const channel = {
  title: ch.snippet.title,
  subscribers: ch.statistics.subscriberCount,
  views: ch.statistics.viewCount,
  ageGender: await report({ dimensions: 'ageGroup,gender', metrics: 'viewerPercentage', sort: 'gender,ageGroup' }),
  countries: await report({ dimensions: 'country', metrics: 'views,averageViewPercentage', sort: '-views', maxResults: 15 }),
  devices: await report({ dimensions: 'deviceType', metrics: 'views' }),
  subscribedStatus: await report({ dimensions: 'subscribedStatus', metrics: 'views,averageViewPercentage' }),
};

// 6. Écriture.
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
writeFileSync(join(outDir, 'latest.json'), JSON.stringify({ releve_utc: stamp, token, channel, videos }, null, 1));

const n = (x, d = 0) => (x == null ? '?' : Number(x).toFixed(d));
// Rétention aux moments clés (ratio de la durée : 0 = début, 1 = fin ; > 1 possible pour les boucles).
const at = (ret, r) => { if (!ret?.length) return '?'; const p = ret.reduce((a, b) => (Math.abs(b.elapsedVideoTimeRatio - r) < Math.abs(a.elapsedVideoTimeRatio - r) ? b : a)); return `${Math.round(p.audienceWatchRatio * 100)} %`; };
const md = [
  `# YouTube Analytics — relevé du ${stamp} UTC`, '',
  `Chaîne : ${channel.subscribers} abonnés, ${channel.views} vues. Les chiffres d'Analytics ont 1 à 3 jours de retard ; « Vues (direct) » est le compteur public, à jour.`, '',
  `Connexion YouTube : ${token}`, '',
  '| Publiée | Titre | Vues (direct) | Vues | Vues engagées | % regardé | Durée moy. (s) | Rétention 10 % / 50 % / 90 % | Partages | J\'aime | Comm. | Abonnés + | 1re source |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...videos.map((v) => { const s = v.stats ?? {}; return `| ${v.published?.slice(0, 16).replace('T', ' ')} | ${v.title} | ${n(v.public?.viewCount)} | ${n(s.views)} | ${n(s.engagedViews)} | ${n(s.averageViewPercentage, 1)} | ${n(s.averageViewDuration)} | ${at(v.retention, 0.1)} / ${at(v.retention, 0.5)} / ${at(v.retention, 0.9)} | ${n(s.shares)} | ${n(s.likes)} | ${n(s.comments)} | ${n(s.subscribersGained)} | ${v.traffic?.[0]?.insightTrafficSourceType ?? '?'} |`; }),
  '',
];
writeFileSync(join(outDir, 'latest.md'), md.join('\n'));

const csv = join(outDir, 'videos.csv');
const COLS = ['views', 'engagedViews', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage', 'likes', 'comments', 'shares', 'subscribersGained', 'subscribersLost'];
if (!existsSync(csv)) writeFileSync(csv, `releve_utc,video_id,publie_utc,titre,${COLS.join(',')}\n`);
appendFileSync(csv, videos.map((v) => [stamp, v.id, v.published?.slice(0, 16).replace('T', ' '), `"${String(v.title).replace(/"/g, '""')}"`, ...COLS.map((c) => v.stats?.[c] ?? '')].join(',') + '\n').join(''));
console.log(md.join('\n'));
