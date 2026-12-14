// Monte le clip « Games secretly cheat in YOUR favor — part 2 » : l'image filmée image par image + la bande-son écrite en code (music.mjs).
//   node tools/film.mjs game-cheats-2 --out film/game-cheats-2 --seconds 25 --size 1080x1920 --frames   (≈ 3 min)
//   node game-cheats-2/clip/make-clip.mjs           → film/game-cheats-2-clip.mp4, copié dans les exports de Vesper
//   node game-cheats-2/clip/make-clip.mjs --audio   → seulement le son (film/game-cheats-2-son/music.wav), son spectrogramme,
//                                                    le volume de chaque moment et la liste des bruitages, pour vérifier
// Le son est rendu en boucle (voir music.mjs) : la fin du fichier raccorde au début, comme l'image.
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { renderMusic, master, INFO, SR, N, DUR } from './music.mjs';

const ROOT = '/home/user/afterglow-lab';
const FILM = `${ROOT}/film/game-cheats-2`;
const SON = `${ROOT}/film/game-cheats-2-son`; // à part : film.mjs vide son dossier de sortie à chaque tournage
const WAV = process.env.WAV ?? `${SON}/music.wav`;
const OUT = `${ROOT}/film/game-cheats-2-clip.mp4`;
const EXPORT = '/home/user/vesper/tools/clips/out/export/extra-26-T-triches-2.mp4';
mkdirSync(SON, { recursive: true });

function writeWav(path, l, r) {
  const wav = Buffer.alloc(44 + N * 8);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(3, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 8, 28);
  wav.writeUInt16LE(8, 32); wav.writeUInt16LE(32, 34); wav.write('data', 36); wav.writeUInt32LE(N * 8, 40);
  for (let i = 0; i < N; i++) {
    if (!Number.isFinite(l[i]) || !Number.isFinite(r[i])) throw new Error(`échantillon invalide à ${(i / SR).toFixed(3)} s`);
    wav.writeFloatLE(l[i], 44 + i * 8); wav.writeFloatLE(r[i], 48 + i * 8);
  }
  writeFileSync(path, wav);
}
function loudness(path) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const last = (re) => +[...log.matchAll(re)].pop()?.[1];
  return { I: last(/I:\s+(-?[\d.]+) LUFS/g), peak: last(/Peak:\s+(-?[\d.]+) dBFS/g) };
}

const t0 = Date.now();
const mix = renderMusic();
console.log(`son rendu en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
// viser -14 LUFS (la norme des plateformes) sans dépasser -1,5 dB de crête
// FIXGAIN=x : gain fixe, sans limiteur ni normalisation (pour comparer des rendus partiels entre eux : MUTE=…)
const FIX = process.env.FIXGAIN;
let gain = FIX ? +FIX : 0, m;
for (let k = 0; k < (FIX ? 1 : 4); k++) {
  const out = master(mix, gain, FIX ? 1e9 : undefined);
  writeWav(WAV, out.l, out.r);
  m = loudness(WAV);
  console.log(`  passe ${k + 1} : gain ${gain.toFixed(2)} dB → ${m.I} LUFS, crête vraie ${m.peak} dBTP (limiteur : jusqu'à -${out.gr.toFixed(1)} dB, plus de 1 dB pendant ${out.grTime.toFixed(2)} s)`);
  if (Math.abs(m.I + 14) < 0.15) break;
  gain += -14 - m.I;
}

if (process.argv.includes('--audio')) {
  // la liste des bruitages, dans l'ordre du clip
  for (const c of INFO.cues) console.log(`  ${c.T.toFixed(3).padStart(6)} s  ${c.type.padEnd(7)} ${c.side.padEnd(4)} ${c.v !== undefined ? 'vitesse ' + c.v.toFixed(2) : ''}${c.len ? ' durée ' + c.len.toFixed(2) : ''}${c.att ? ' ' + c.att + ' dB' : ''}`);
  // les sons tenus (viseur, flottement, presse qui tremble) : de quand à quand
  for (const h of INFO.holds) console.log(`  ${h.T0.toFixed(3).padStart(6)} → ${h.T1.toFixed(3)} s  ~${h.type.padEnd(7)} ${h.side}`);
  // le volume de chaque moment (fenêtres de 400 ms, pondération K), et une image du son
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', WAV, '-af', 'ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.M', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const pts = [...log.matchAll(/pts_time:([\d.]+)[\s\S]*?lavfi\.r128\.M=(-?[\d.inf]+)/g)].map((x) => [+x[1], +x[2]]);
  const parts = [['accroche', 0.4, 2.5], ['rembobinage', 2.5, 3.0], ['#1 ralenti', 3.0, 5.3], ['#1 suite', 5.3, 7.5], ['#2', 7.5, 12.5], ['#3', 12.5, 17.5], ['#4', 17.5, 22.5], ['fin', 22.5, 25]];
  for (const [name, a, b] of parts) {
    const v = pts.filter(([t, x]) => t >= a && t < b && Number.isFinite(x)).map(([, x]) => x);
    const db = 10 * Math.log10(v.reduce((s, x) => s + 10 ** (x / 10), 0) / v.length);
    console.log(`  ${name.padEnd(13)} ${db.toFixed(1)} LUFS (moyenne des fenêtres de 400 ms), max ${Math.max(...v).toFixed(1)}`);
  }
  if (process.env.CURVE) for (const [t, x] of pts) if (Math.abs(t * 10 - Math.round(t * 10)) < 0.01) console.log(`    ${t.toFixed(1)} ${x.toFixed(1)}`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', WAV, '-lavfi', 'showspectrumpic=s=1800x600:legend=1:scale=log:fscale=log:color=intensity', `${SON}/spectre.png`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', WAV, '-lavfi', 'showwavespic=s=1800x300:split_channels=1:colors=white', `${SON}/onde.png`]);
  console.log(`→ ${WAV}, ${SON}/spectre.png, ${SON}/onde.png`);
  process.exit(0);
}

if (!existsSync(`${FILM}/video.mp4`)) throw new Error("filmer d'abord : node tools/film.mjs game-cheats-2 --frames …");
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${FILM}/video.mp4`, '-i', WAV,
  '-map', '0:v', '-map', '1:a', '-t', String(DUR),
  '-vf', 'gradfun=1.6:24', // tramage léger : évite les bandes dans les dégradés du ciel
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
const f = loudness(OUT);
console.log(`→ ${OUT} : ${f.I} LUFS, crête vraie ${f.peak} dBTP`);
copyFileSync(OUT, EXPORT);
console.log('→', EXPORT);
