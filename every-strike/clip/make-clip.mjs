// Monte le clip « Every strike, Opus 5.6 makes the lightning more real. » : l'image filmée image par image + la bande-son écrite en code (sound.mjs).
// Repris du montage de xmas-lights (même mastering, même pré-roulage AAC, mêmes vérifications).
//   node every-strike/clip/render.cjs        → film/every-strike/video.mp4 (les images des versions 6 à 20 doivent être calculées : voir README.md)
//   node every-strike/clip/make-clip.mjs           → film/every-strike-clip.mp4, copié dans every-strike/export/
//   node every-strike/clip/make-clip.mjs --audio   → seulement le son (film/every-strike-son/music.wav), son spectrogramme,
//                                                    le volume de chaque scène et la liste des bruitages, pour vérifier
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { renderMusic, master, INFO, SR, N, DUR } from './sound.mjs';
const PL = createRequire(import.meta.url)('../plan.js');

const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const FILM = `${ROOT}/film/every-strike`;
const SON = `${ROOT}/film/every-strike-son`; // à part : film.mjs vide son dossier de sortie à chaque tournage
const WAV = process.env.WAV ?? `${SON}/music.wav`;
const OUT = `${ROOT}/film/every-strike-clip.mp4`;
const EXPORT = process.env.EXPORT ?? `${ROOT}/every-strike/export/extra-76-A-every-strike.mp4`;
mkdirSync(new URL('../export', import.meta.url).pathname, { recursive: true });
mkdirSync(SON, { recursive: true });

function writeWav(path, l, r) {
  const n = l.length, wav = Buffer.alloc(44 + n * 8);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(3, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 8, 28);
  wav.writeUInt16LE(8, 32); wav.writeUInt16LE(32, 34); wav.write('data', 36); wav.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) {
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
let gain = FIX ? +FIX : 0, m, out;
for (let k = 0; k < (FIX ? 1 : 4); k++) {
  out = master(mix, gain, FIX ? 1e9 : undefined);
  writeWav(WAV, out.l, out.r);
  m = loudness(WAV);
  console.log(`  passe ${k + 1} : gain ${gain.toFixed(2)} dB → ${m.I} LUFS, crête vraie ${m.peak} dBTP (limiteur : jusqu'à -${out.gr.toFixed(1)} dB, plus de 1 dB pendant ${out.grTime.toFixed(2)} s)`);
  if (Math.abs(m.I + 14) < 0.15) break;
  gain += -14 - m.I;
}

if (process.argv.includes('--audio')) {
  // la liste des bruitages, dans l'ordre du clip
  for (const c of INFO.cues.sort((a, b) => a.T - b.T)) console.log(`  ${c.T.toFixed(3).padStart(6)} s  ${c.type.padEnd(7)} `);
  // le volume de chaque moment (fenêtres de 400 ms, pondération K), et une image du son
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', WAV, '-af', 'ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.M', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const pts = [...log.matchAll(/pts_time:([\d.]+)[\s\S]*?lavfi\.r128\.M=(-?[\d.inf]+)/g)].map((x) => [+x[1], +x[2]]);
  const parts = [['v1–5', 0, 5.5], ['v6–9', 5.5, 9.5], ['v10–13', 9.5, 13.5], ['v14–19', 13.5, 19.4], ['le noir', 19.4, 20.75], ['le traceur', 20.75, 22.4], ['la lumière', 22.4, 23.2], ['LE TONNERRE', 23.2, 24.2], ['la fin', 24.2, 27.4], ['boucle', 27.4, PL.DUR]];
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

if (!existsSync(`${FILM}/video.mp4`)) throw new Error("filmer d'abord : node every-strike/clip/render.cjs");
// L'encodeur AAC abîme le tout début d'un flux quand celui-ci s'ouvre sur un choc (ici le premier bip) :
// 4 ms faussées, jusqu'à +2,4 dB au-dessus de 0 dB, donc écrêtées chez les plateformes, quel que soit le débit.
// Le son étant une boucle, on place devant le début ses PRE derniers échantillons : l'encodeur a déjà démarré quand
// le clip commence, et la liste d'édition du MP4 (qui sert déjà à sauter le délai propre à l'encodeur) fait partir
// la lecture pile au début. Si un lecteur l'ignorait, le son aurait 21 ms de retard : imperceptible.
const PRE = 1024;
const WAVPRE = `${SON}/music-pre.wav`;
const loopIn = (x) => { const y = new Float32Array(PRE + N); y.set(x, PRE); return y; }; // ici pas de boucle : du silence devant
writeWav(WAVPRE, loopIn(out.l), loopIn(out.r));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-t', String(DUR), '-i', `${FILM}/video.mp4`, '-itsoffset', String(-PRE / SR), '-i', WAVPRE,
  '-map', '0:v', '-map', '1:a',
  '-vf', 'gradfun=1.6:24', // tramage léger : évite les bandes dans les dégradés du ciel
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p',
  // sans substitution de bruit (PNS) : l'encodeur remplaçait les éclats (craquement, échardes) par du bruit synthétique,
  // avec des écarts de crête jusqu'à 0,4 ; 256k : la copie envoyée sera ré-encodée par chaque plateforme
  '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
const f = loudness(OUT);
console.log(`→ ${OUT} : ${f.I} LUFS, crête vraie ${f.peak} dBTP`);
// ce que les plateformes recevront : le son décodé du MP4 doit tomber au même instant que l'original, sans crête au début
const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', OUT, '-vn', '-f', 'f32le', '-ac', '2', '-'], { maxBuffer: 1 << 30 }).stdout;
const nd = dec.length / 8, at = (i) => dec.readFloatLE(i * 8);
let lag = 0, best = -Infinity;
for (let k = -2048; k <= 2048; k++) { let s = 0; for (let i = 2048; i < 2 * SR; i += 3) s += out.l[i] * at(i + k); if (s > best) { best = s; lag = k; } }
let p0 = 0; for (let i = 0; i < 0.05 * SR; i++) p0 = Math.max(p0, Math.abs(at(i)), Math.abs(dec.readFloatLE(i * 8 + 4)));
const frames = +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', OUT], { encoding: 'utf8' });
console.log(`  son décodé : ${(nd / SR).toFixed(3)} s, décalage ${lag} échantillon(s), crête des 50 premières ms ${(20 * Math.log10(p0)).toFixed(1)} dB ; image : ${frames} images`);
// (le décodeur rend la dernière trame AAC entière : quelques échantillons de plus que le son, la durée du MP4 reste 28,000 s)
if (lag !== 0 || nd < N || nd > N + 1024 || f.peak > -1 || frames !== Math.round(DUR * 30)) throw new Error('MP4 à revoir (voir ci-dessus)');
copyFileSync(OUT, EXPORT);
console.log('→', EXPORT);
