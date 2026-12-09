// Relève les chiffres publics des vidéos YouTube de la chaîne et les ajoute à journal/youtube.csv.
//   node tools/yt-stats.mjs            → relève, ajoute une ligne par vidéo, affiche le tableau
// La clé API n'est pas dans ce fichier : elle est ajoutée aux requêtes par l'environnement cloud
// (secret réseau « X-Goog-Api-Key » pour youtube.googleapis.com).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Le fetch de Node n'emprunte le proxy (qui ajoute la clé) qu'avec NODE_USE_ENV_PROXY=1 : on se relance avec.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== '1') {
  const r = spawnSync(process.execPath, ['--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

const HANDLE = '@afterglowstudiodev';
const API = 'https://youtube.googleapis.com/youtube/v3';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const csv = join(root, 'journal', 'youtube.csv');

async function get(path, params) {
  const url = `${API}/${path}?${new URLSearchParams(params)}`;
  const r = await fetch(url);
  const j = await r.json();
  if (!r.ok) throw new Error(`${path} : ${r.status} ${JSON.stringify(j.error?.message ?? j)}`);
  return j;
}

const ch = (await get('channels', { part: 'snippet,statistics,contentDetails', forHandle: HANDLE })).items[0];
const uploads = ch.contentDetails.relatedPlaylists.uploads;
const ids = [];
let page;
do {
  const pl = await get('playlistItems', { part: 'contentDetails', playlistId: uploads, maxResults: 50, ...(page && { pageToken: page }) });
  ids.push(...pl.items.map((i) => i.contentDetails.videoId));
  page = pl.nextPageToken;
} while (page);

const videos = [];
for (let i = 0; i < ids.length; i += 50) {
  const v = await get('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') });
  videos.push(...v.items);
}

const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
if (!existsSync(csv)) writeFileSync(csv, 'releve_utc,video_id,publie_utc,titre,duree,vues,jaime,commentaires\n');
const rows = videos.map((v) => [now, v.id, v.snippet.publishedAt.slice(0, 16).replace('T', ' '), q(v.snippet.title), v.contentDetails.duration,
  v.statistics.viewCount ?? 0, v.statistics.likeCount ?? 0, v.statistics.commentCount ?? 0].join(','));
appendFileSync(csv, rows.map((r) => r + '\n').join(''));

const s = ch.statistics;
console.log(`${ch.snippet.title} — ${s.subscriberCount} abonnés, ${s.viewCount} vues au total, ${s.videoCount} vidéos (relevé ${now} UTC)`);
for (const v of videos) {
  const st = v.statistics;
  console.log(`  ${v.snippet.publishedAt.slice(0, 16).replace('T', ' ')}  ${String(st.viewCount).padStart(6)} vues  ${String(st.likeCount ?? 0).padStart(4)} j'aime  ${String(st.commentCount ?? 0).padStart(3)} comm.  ${v.snippet.title}`);
}
