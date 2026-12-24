// Monte le clip « aurora » à partir des images filmées (node aurora/clip/render.cjs) :
//   aurora/export/extra-44-T-aurora.mp4        : 2 lignes de texte au début + l'ambiance (vent, feu lointain), assez bas pour poser une musique dessus
//   aurora/export/extra-44-T-aurora-clean.mp4  : l'image seule, sans texte ni son (la base pour la musique de l'auteur)
//   aurora/export/extra-44-T-aurora-ambiance.wav : l'ambiance seule, en boucle de 30 s
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { renderAmbience, SR, N, DUR } from './sound.mjs';
const require = createRequire(import.meta.url);
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));

const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const FILM = `${ROOT}/film/aurora`, FR = `${FILM}/frames`, TXT = `${FILM}/text`, EXP = `${ROOT}/aurora/export`;
mkdirSync(EXP, { recursive: true }); mkdirSync(TXT, { recursive: true });
const FPS = 30, NF = DUR * FPS, TEXT_FRAMES = 6 * FPS; // le texte a disparu avant 6 s
if (readdirSync(FR).filter((f) => f.endsWith('.jpg') && !f.includes('tmp')).length !== NF) throw new Error('filmer d\'abord : node aurora/clip/render.cjs');

// 1. le texte seul, fond transparent (calculé par la page, même code que l'aperçu)
if (!existsSync(`${TXT}/${String(TEXT_FRAMES - 1).padStart(4, '0')}.png`)) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`file://${ROOT}/aurora/index.html?frames&uionly`); await p.waitForFunction(() => window.__ready);
  for (let i = 0; i < TEXT_FRAMES; i++) {
    await p.evaluate((t) => window.__render(t), i / FPS);
    await p.locator('#ui').screenshot({ path: `${TXT}/${String(i).padStart(4, '0')}.png`, omitBackground: true });
  }
  await b.close();
}

// 2. l'ambiance : viser -30 LUFS (un fond discret sous une musique), crête bien en dessous de 0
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
const WAV = `${EXP}/extra-44-T-aurora-ambiance.wav`;
let g = 0.5, m;
for (let k = 0; k < 4; k++) {
  writeWav(WAV, amb.l.map((x) => x * g), amb.r.map((x) => x * g));
  m = loud(WAV); console.log(`ambiance : ${m.I} LUFS, crête ${m.peak} dBFS`);
  if (Math.abs(m.I + 30) < 0.2) break;
  g *= 10 ** ((-30 - m.I) / 20);
}

// 3. les deux vidéos
const common = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', `${FR}/%04d.jpg`, '-vf', 'gradfun=1.6:24', ...common, '-an', `${EXP}/extra-44-T-aurora-clean.mp4`], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', `${FR}/%04d.jpg`, '-framerate', String(FPS), '-i', `${TXT}/%04d.png`, '-i', WAV,
  '-filter_complex', '[0:v]gradfun=1.6:24[b];[b][1:v]overlay=0:0:eof_action=pass[v]', '-map', '[v]', '-map', '2:a',
  ...common, '-c:a', 'aac', '-b:a', '256k', '-t', String(DUR), `${EXP}/extra-44-T-aurora.mp4`], { stdio: 'inherit' });
for (const f of ['extra-44-T-aurora.mp4', 'extra-44-T-aurora-clean.mp4']) {
  const fr = +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', `${EXP}/${f}`], { encoding: 'utf8' });
  console.log(`→ ${f} : ${fr} images`);
  if (fr !== NF) throw new Error('nombre d\'images inattendu');
}
