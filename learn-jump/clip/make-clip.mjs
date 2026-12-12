// Monte le clip « AI learns to jump » : l'image filmée image par image + la bande-son écrite en code (music.mjs).
//   node tools/film.mjs learn-jump --out film/learn-jump --seconds 25 --size 1080x1920 --frames   (≈ 3 min)
//   node learn-jump/clip/make-clip.mjs            → film/learn-jump-clip.mp4, copié dans les exports de Vesper
//   node learn-jump/clip/make-clip.mjs --audio    → seulement le son (film/learn-jump/music.wav), son spectrogramme,
//                                                    le volume de chaque moment, pour vérifier
//   node learn-jump/clip/make-clip.mjs --parts    → le volume de chaque partie jouée seule (pour régler LEVEL)
//   node learn-jump/clip/make-clip.mjs --voices   → le volume de chaque bruitage seul (pour régler SFX_DB)
// Le son est rendu en boucle (voir music.mjs) : la fin du fichier raccorde au début, comme l'image.
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = '/home/user/afterglow-lab';
const FILM = `${ROOT}/film/learn-jump`;
const WAV = process.env.WAV ?? `${FILM}/music.wav`;
const OUT = `${ROOT}/film/learn-jump-clip.mp4`;
const EXPORT = '/home/user/vesper/tools/clips/out/export/extra-23-A-apprend-a-sauter.mp4';
const SELF = fileURLToPath(import.meta.url);
mkdirSync(FILM, { recursive: true });

function loudness(path) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const last = (re) => +[...log.matchAll(re)].pop()?.[1];
  return { I: last(/I:\s+(-?[\d.]+) LUFS/g), peak: last(/Peak:\s+(-?[\d.]+) dBFS/g) };
}

// le volume de chaque moment du clip (moyenne des fenêtres de 400 ms, pondération K)
const B = 25 / 13;
const MOMENTS = [['gen 1', 0.4, 2 * B], ['gen 10', 2 * B, 4 * B], ['gen 80', 4 * B, 5 * B], ['gen 91 ralenti', 5 * B, 6 * B], ['gen 91 course', 6 * B, 8 * B], ['gen 1000', 8 * B, 12 * B], ['boucle', 12 * B, 25]];
function moments(path) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.M', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const pts = [...log.matchAll(/pts_time:([\d.]+)[\s\S]*?lavfi\.r128\.M=(-?[\d.inf]+)/g)].map((x) => [+x[1], +x[2]]);
  return { pts, avg: MOMENTS.map(([name, a, b]) => {
    const v = pts.filter(([t, x]) => t >= a && t < b && Number.isFinite(x)).map(([, x]) => x);
    return [name, 10 * Math.log10(v.reduce((s, x) => s + 10 ** (x / 10), 0) / v.length), Math.max(...v)];
  }) };
}

// ---------- le volume de chaque partie jouée seule (4 rendus à la fois) ----------
if (process.argv.includes('--parts')) {
  const PARTS = ['drums', 'bass', 'arp', 'lead', 'pad', 'game', 'crowd', 'ui', 'music', 'sfx'];
  const ALL = ['drums', 'bass', 'arp', 'lead', 'pad', 'game', 'crowd', 'ui'];
  const GROUPS = { music: ['drums', 'bass', 'arp', 'lead', 'pad'], sfx: ['game', 'crowd', 'ui'] };
  const run = (p) => new Promise((ok) => {
    const keep = GROUPS[p] ?? [p];
    const env = { ...process.env, MUTE: ALL.filter((x) => !keep.includes(x)).join(','), FIXGAIN: '0', WAV: `${FILM}/part-${p}.wav` };
    spawn('node', [SELF, '--render-only'], { env, stdio: 'ignore' }).on('exit', () => ok(p));
  });
  for (let i = 0; i < PARTS.length; i += 4) await Promise.all(PARTS.slice(i, i + 4).map(run));
  for (const p of PARTS) { const m = loudness(`${FILM}/part-${p}.wav`); console.log(`  ${p.padEnd(6)} ${m.I.toFixed(1).padStart(6)} LUFS   crête ${m.peak.toFixed(1)} dBFS`); }
  // musique seule (sans puis avec l'effacement sous les bruitages) et bruitages seuls, moment par moment
  await new Promise((ok) => spawn('node', [SELF, '--render-only'], { env: { ...process.env, SOLO: 'music', FIXGAIN: '0', WAV: `${FILM}/part-ducked.wav` }, stdio: 'ignore' }).on('exit', ok));
  const mu = moments(`${FILM}/part-music.wav`).avg, md = moments(`${FILM}/part-ducked.wav`).avg, sf = moments(`${FILM}/part-sfx.wav`).avg;
  console.log('  moment            musique  (effacée)  bruitages   écart');
  mu.forEach(([name, a], i) => console.log(`  ${name.padEnd(16)} ${a.toFixed(1).padStart(7)}   ${md[i][1].toFixed(1).padStart(7)}   ${sf[i][1].toFixed(1).padStart(9)}   ${(sf[i][1] - md[i][1]).toFixed(1).padStart(5)} dB`));
  process.exit(0);
}

const { renderMusic, renderVoice, master, INFO, SR, N, DUR } = await import('./music.mjs');

// ---------- le volume de chaque bruitage seul : la fenêtre de 100 ms la plus forte, pondération K (BS.1770) ----------
if (process.argv.includes('--voices')) {
  const kw = (x) => { // pondération K à 48 kHz : plateau +4 dB dans l'aigu, puis passe-haut ~38 Hz
    const st = (b, a) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (v) => { const y = b[0] * v + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }; };
    const s1 = st([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]);
    const s2 = st([1, -2, 1], [1, -1.99004745483398, 0.99007225036621]);
    return Float32Array.from(x, (v) => s2(s1(v)));
  };
  const { SFX_DB } = await import('./music.mjs');
  const W = Math.round(0.1 * SR);
  for (const type of Object.keys(SFX_DB)) {
    const v = renderVoice(type), k = kw(Float64Array.from([...v, ...new Float32Array(W)]));
    let acc = 0, best = 0;
    for (let i = 0; i < k.length; i++) { acc += k[i] * k[i]; if (i >= W) acc -= k[i - W] * k[i - W]; best = Math.max(best, acc / W); }
    const g = 10 ** (SFX_DB[type] / 20);
    console.log(`  ${type.padEnd(10)} ${(-0.691 + 10 * Math.log10(2 * best * g * g)).toFixed(1).padStart(6)} LUFS (100 ms, centré, à SFX_DB = ${SFX_DB[type]})`);
  }
  process.exit(0);
}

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

const t0 = Date.now();
const mix = renderMusic();
if (!process.argv.includes('--render-only')) console.log(`son rendu en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
// viser -14 LUFS (la norme des plateformes) sans dépasser -1,5 dB de crête
// FIXGAIN=x : gain fixe, sans limiteur ni normalisation (pour comparer des rendus partiels entre eux : MUTE=…)
const FIX = process.env.FIXGAIN;
let gain = FIX ? +FIX : 0, m;
for (let k = 0; k < (FIX ? 1 : 4); k++) {
  const out = master(mix, gain, FIX ? 1e9 : undefined);
  writeWav(WAV, out.l, out.r);
  if (FIX) break;
  m = loudness(WAV);
  console.log(`  passe ${k + 1} : gain ${gain.toFixed(2)} dB → ${m.I} LUFS, crête vraie ${m.peak} dBTP (limiteur : jusqu'à -${out.gr.toFixed(1)} dB, plus de 1 dB pendant ${out.grTime.toFixed(2)} s)`);
  if (Math.abs(m.I + 14) < 0.15) break;
  gain += -14 - m.I;
}
if (process.argv.includes('--render-only')) process.exit(0);

if (process.argv.includes('--audio')) {
  if (process.env.CUES) for (const c of INFO.cues) console.log(`  ${c.T.toFixed(3).padStart(6)} s  ${c.type.padEnd(9)} ${c.part.padEnd(5)} ${c.n ? '×' + c.n : ''} ${c.p < 1 ? 'ralenti ' + c.p.toFixed(2) : ''}`);
  // le volume de chaque moment (fenêtres de 400 ms, pondération K), et une image du son
  const { pts, avg } = moments(WAV);
  for (const [name, db, mx] of avg) console.log(`  ${name.padEnd(15)} ${db.toFixed(1)} LUFS (moyenne des fenêtres de 400 ms), max ${mx.toFixed(1)}`);
  if (process.env.CURVE) for (const [t, x] of pts) if (Math.abs(t * 10 - Math.round(t * 10)) < 0.01) console.log(`    ${t.toFixed(1)} ${x.toFixed(1)}`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', WAV, '-lavfi', 'showspectrumpic=s=1800x600:legend=1:scale=log:fscale=log:color=intensity', `${FILM}/spectre.png`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', WAV, '-lavfi', 'showwavespic=s=1800x300:split_channels=1:colors=white', `${FILM}/onde.png`]);
  console.log(`→ ${WAV}, ${FILM}/spectre.png, ${FILM}/onde.png`);
  process.exit(0);
}

if (!existsSync(`${FILM}/video.mp4`)) throw new Error("filmer d'abord : node tools/film.mjs learn-jump --frames …");
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${FILM}/video.mp4`, '-i', WAV,
  '-map', '0:v', '-map', '1:a', '-t', String(DUR),
  '-vf', 'gradfun=1.6:24', // tramage léger : évite les bandes dans les dégradés du ciel
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
const f = loudness(OUT);
console.log(`→ ${OUT} : ${f.I} LUFS, crête vraie ${f.peak} dBTP`);
copyFileSync(OUT, EXPORT);
console.log('→', EXPORT);
