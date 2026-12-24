// Calcule et monte le clip « coast » (≈ 3 min sur 4 cœurs) :
//   coast/export/extra-47-T-coast.mp4          : 2 lignes de texte au début + l'ambiance (mer, vent, goélands, grillons), assez bas pour poser une musique dessus
//   coast/export/extra-47-T-coast-clean.mp4    : l'image seule, sans texte ni son (la base pour la musique de l'auteur)
//   coast/export/extra-47-T-coast-ambiance.wav : l'ambiance seule, en boucle de 36 s
// L'image est calculée par scenes.js dans Node, en 4 morceaux en parallèle, directement en 1080 × 1920 (pixels d'art de 4 × 4).
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { renderAmbience, SR, DUR } from './sound.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? require('path').dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));

const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const FILM = `${ROOT}/film/coast`, TXT = `${FILM}/text`, EXP = `${ROOT}/coast/export`;
mkdirSync(EXP, { recursive: true }); mkdirSync(TXT, { recursive: true });
const FPS = 30, NF = DUR * FPS, TEXT_FRAMES = 6 * FPS, LUFS = -28, PARTS = 4;
const NAME = 'extra-47-T-coast';

// 1. l'image : 4 processus calculent chacun un quart des images, ffmpeg les garde sans perte (ffv1)
const MASTER = `${FILM}/master.mkv`;
if (!process.argv.includes('--sound-only')) {
  const t0 = Date.now();
  await Promise.all(Array.from({ length: PARTS }, (_, p) => new Promise((res, rej) => {
    const a = Math.floor((NF * p) / PARTS), b = Math.floor((NF * (p + 1)) / PARTS);
    const r = spawn('node', [`${ROOT}/coast/clip/render-part.mjs`, a, b, FPS], { stdio: ['ignore', 'pipe', 'inherit'] });
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'ffv1', '-pix_fmt', 'rgb24', `${FILM}/part${p}.mkv`], { stdio: ['pipe', 'inherit', 'inherit'] });
    r.stdout.pipe(ff.stdin);
    ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c))));
  })));
  writeFileSync(`${FILM}/parts.txt`, Array.from({ length: PARTS }, (_, p) => `file 'part${p}.mkv'`).join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${FILM}/parts.txt`, '-c', 'copy', MASTER], { stdio: 'inherit' });
  console.log(`${NF} images calculées en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

// 2. le texte seul, fond transparent (calculé par la page, même code que l'aperçu)
if (!existsSync(`${TXT}/${String(TEXT_FRAMES - 1).padStart(4, '0')}.png`)) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`file://${ROOT}/coast/index.html?frames&uionly`); await p.waitForFunction(() => window.__ready);
  for (let i = 0; i < TEXT_FRAMES; i++) {
    await p.evaluate((t) => window.__render(t), i / FPS);
    await p.locator('#ui').screenshot({ path: `${TXT}/${String(i).padStart(4, '0')}.png`, omitBackground: true });
  }
  await b.close();
}

// 3. l'ambiance, mesurée et réglée à -28 LUFS (un fond sous une musique), crête bien en dessous de 0
function writeWav(file, l, r) {
  const n = l.length, wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28);
  wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4); }
  writeFileSync(file, wav);
}
const loud = (f) => { const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const last = (re) => +[...log.matchAll(re)].pop()?.[1]; return { I: last(/I:\s+(-?[\d.]+) LUFS/g), peak: last(/Peak:\s+(-?[\d.]+) dBFS/g) }; };
const amb = renderAmbience();
const WAV = `${EXP}/${NAME}-ambiance.wav`;
let g = 0.5, m;
for (let k = 0; k < 6; k++) {
  writeWav(WAV, amb.l.map((x) => x * g), amb.r.map((x) => x * g));
  m = loud(WAV); console.log(`ambiance : ${m.I} LUFS, crête ${m.peak} dBFS`);
  if (Math.abs(m.I - LUFS) < 0.2) break;
  g *= 10 ** ((LUFS - m.I) / 20);
}

// 4. les deux vidéos
const common = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', MASTER, ...common, '-an', `${EXP}/${NAME}-clean.mp4`], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', MASTER, '-framerate', String(FPS), '-i', `${TXT}/%04d.png`, '-i', WAV,
  '-filter_complex', '[0:v][1:v]overlay=0:0:eof_action=pass[v]', '-map', '[v]', '-map', '2:a',
  ...common, '-c:a', 'aac', '-b:a', '256k', '-t', String(DUR), `${EXP}/${NAME}.mp4`], { stdio: 'inherit' });
for (const f of [`${NAME}.mp4`, `${NAME}-clean.mp4`]) {
  const fr = +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', `${EXP}/${f}`], { encoding: 'utf8' });
  console.log(`→ ${f} : ${fr} images`);
  if (fr !== NF) throw new Error('nombre d\'images inattendu');
}
