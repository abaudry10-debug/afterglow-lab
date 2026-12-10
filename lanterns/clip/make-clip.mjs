// Monte le clip « Lanterns » : textes au style du jeu (serif doré, lueur), boucle parfaite (la fin = le début).
//   node lanterns/clip/make-clip.mjs  → film/lanterns-clip.mp4
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const ROOT = '/home/user/afterglow-lab';
const { chromium } = createRequire('/home/user/vesper/tools/clips/package.json')('playwright');
const film = (d) => ({ dir: `${ROOT}/film/${d}`, ...JSON.parse(readFileSync(`${ROOT}/film/${d}/capture.json`, 'utf8')) });
const L = film('lanterns'), P = film('lanterns-prompt');
const OUT = `${ROOT}/film/lanterns-clip`; mkdirSync(OUT, { recursive: true });
// segments : [source, début, fin, textes [{kind, text, y, a, b}]] (a, b : secondes dans le segment)
const SEG = [
  [L, 26.0, 28.6, [{ kind: 'hook', y: 1000, a: 0, b: 2.6, instant: true }]],
  [P, 0.3, P.marks.building + 0.4, [{ kind: 'mid', text: 'The prompt:', y: 1240, a: 0.1, b: 1.9 }]],
  [L, 0.4, 8.0, [{ kind: 'mid', text: 'Reach a lantern…\nit lights up.', y: 1200, a: 0.5, b: 3.7 }, { kind: 'mid', text: 'No images. No audio files.\nOnly code.', y: 1200, a: 3.9, b: 7.4 }]],
  [L, 16.6, 26.0, [{ kind: 'mid', text: 'Then they rise…', y: 1200, a: 0.4, b: 3.4 }, { kind: 'mid', text: '…and the whole lake\nanswers.', y: 1200, a: 3.7, b: 9.0 }]],
];
// 1. les textes, en images transparentes
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let k = 0;
for (const s of SEG) for (const c of s[3]) {
  c.png = `${OUT}/cap${k++}.png`;
  await pg.goto(`file://${ROOT}/lanterns/clip/caption.html?kind=${c.kind}&y=${c.y}&text=${encodeURIComponent(c.text ?? '')}`);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: c.png, omitBackground: true });
}
await b.close();
// 2. le montage
const args = ['-v', 'error', '-y'];
const fc = []; let n = 0; const vs = [], as = [];
let t0 = 0;
SEG.forEach(([src, a, z, caps], i) => {
  const dur = z - a;
  const vi = n++; args.push('-ss', a.toFixed(3), '-t', dur.toFixed(3), '-i', `${src.dir}/${src.video ?? 'video.webm'}`);
  const ai = n++; const off = src.audioOffset ?? 0;
  args.push('-ss', Math.max(0, a - off).toFixed(3), '-t', dur.toFixed(3), '-i', `${src.dir}/${src.audio}`);
  let cur = `[${vi}:v]fps=30,scale=1080:1920,setsar=1,format=yuv420p[v${i}_0]`; fc.push(cur);
  let last = `v${i}_0`;
  caps.forEach((c, j) => {
    const ci = n++; args.push('-loop', '1', '-t', dur.toFixed(3), '-i', c.png);
    const fi = c.instant ? '' : `,fade=t=in:st=${c.a}:d=0.45:alpha=1`;
    fc.push(`[${ci}:v]format=rgba${fi},fade=t=out:st=${(c.b - 0.4).toFixed(2)}:d=0.4:alpha=1[c${i}_${j}]`);
    fc.push(`[${last}][c${i}_${j}]overlay=0:0:enable='between(t,${c.a},${c.b})'[v${i}_${j + 1}]`);
    last = `v${i}_${j + 1}`;
  });
  vs.push(`[${last}]`);
  fc.push(`[${ai}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${dur.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`);
  as.push(`[a${i}]`);
  t0 += dur;
});
fc.push(`${vs.join('')}concat=n=${SEG.length}:v=1:a=0[v]`);
fc.push(`${as.join('')}concat=n=${SEG.length}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=11[a]`);
execFileSync('ffmpeg', [...args, '-filter_complex', fc.join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', `${ROOT}/film/lanterns-clip.mp4`], { stdio: 'inherit' });
console.log(`→ ${ROOT}/film/lanterns-clip.mp4 (${t0.toFixed(1)} s)`);
