// Monte le clip « One tweet, one world » : l'image filmée image par image + la musique rendue à partir de la formule de code.js.
//   node tools/film.mjs tweet-world --frames --size 1080x1920 --seconds 24 --out film/tweet-world   (≈ 30 min)
//   node tweet-world/clip/make-clip.mjs   → film/tweet-world-clip.mp4, copié dans les exports de Vesper
// Le clip dure 24 s = 3 tours exacts de la musique (elle boucle toutes les 8 s) : la vidéo boucle sans coupure de son.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = '/home/user/afterglow-lab';
const FILM = `${ROOT}/film/tweet-world`;
const OUT = `${ROOT}/film/tweet-world-clip.mp4`;
const EXPORT = '/home/user/vesper/tools/clips/out/export/extra-20-A-un-tweet.mp4';
const DUR = 24, SR = 48000;

// 1. la musique : la formule exacte affichée dans le clip, évaluée échantillon par échantillon
const ctx = { window: {} };
vm.runInNewContext(readFileSync(`${ROOT}/tweet-world/code.js`, 'utf8'), ctx);
const { MUSIC } = ctx.window;
const f = vm.runInNewContext(`(${MUSIC})`); // mode non strict : la formule utilise with(Math)
const n = DUR * SR, wav = Buffer.alloc(44 + n * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(3, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28);
wav.writeUInt16LE(4, 32); wav.writeUInt16LE(32, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
let peak = 0;
for (let i = 0; i < n; i++) {
  const s = f(i / SR);
  if (!Number.isFinite(s)) throw new Error(`échantillon invalide à ${i / SR} s`);
  peak = Math.max(peak, Math.abs(s));
  wav.writeFloatLE(s, 44 + i * 4);
}
writeFileSync(`${FILM}/music.wav`, wav);
console.log(`musique : ${MUSIC.length} caractères, crête ${peak.toFixed(3)}`);

// 2. image + son : un peu de gain et un limiteur pour viser ~ -14 LUFS sans dépasser -1 dB
if (!existsSync(`${FILM}/video.mp4`)) throw new Error('filmer d\'abord : node tools/film.mjs tweet-world --frames …');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${FILM}/video.mp4`, '-i', `${FILM}/music.wav`,
  '-map', '0:v', '-map', '1:a', '-t', String(DUR),
  '-vf', 'gradfun=1.6:24', // tramage léger : évite les bandes dans le dégradé du ciel
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-af', 'volume=2dB,alimiter=limit=0.89:attack=4:release=80:level=disabled',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', OUT, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const last = (re) => [...log.matchAll(re)].pop()?.[1];
console.log(`→ ${OUT} : ${last(/I:\s+(-?[\d.]+) LUFS/g)} LUFS, crête ${last(/Peak:\s+(-?[\d.]+) dBFS/g)} dBFS`);
copyFileSync(OUT, EXPORT);
console.log('→', EXPORT);
