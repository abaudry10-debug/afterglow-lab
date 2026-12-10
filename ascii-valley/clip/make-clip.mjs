// Monte le clip « Valley » (paysage en caractères) : accroche, prompt, zoom sur les lettres, coucher de soleil → nuit.
//   node ascii-valley/clip/make-clip.mjs  → film/ascii-valley-clip.mp4
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const ROOT = '/home/user/afterglow-lab';
const { chromium } = createRequire('/home/user/vesper/tools/clips/package.json')('playwright');
const film = (d) => ({ dir: `${ROOT}/film/${d}`, ...JSON.parse(readFileSync(`${ROOT}/film/${d}/capture.json`, 'utf8')) });
const V = film('ascii-valley'), P = film('ascii-prompt');
const OUT = `${ROOT}/film/ascii-valley-clip`; mkdirSync(OUT, { recursive: true });
// segments : [source, début, fin, textes [{kind, text, y, a, b}]] (a, b : secondes dans le segment)
const SEG = [
  [V, 10.5, 13.1, [{ kind: 'hook', y: 220, a: 0, b: 2.6, instant: true }]],
  [P, 0.3, P.marks.building + 0.4, [{ kind: 'mid', text: 'The prompt:', y: 1240, a: 0.1, b: 1.9 }]],
  [V, 0.3, 9.6, [{ kind: 'mid', text: 'Look closer…', y: 300, a: 1.2, b: 3.6 }, { kind: 'mid', text: 'Every dot of colour\nis a character.', y: 300, a: 4.2, b: 7.2 }]],
  [V, 15.5, 30.5, [{ kind: 'mid', text: 'The sun sets…', y: 300, a: 0.5, b: 3.8 }, { kind: 'mid', text: '…the stars come out…', y: 500, a: 5.5, b: 9.0 }, { kind: 'mid', text: '…and the fireflies\nwake up.', y: 500, a: 10.2, b: 14.6 }]],
];
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let k = 0;
for (const s of SEG) for (const c of s[3]) {
  c.png = `${OUT}/cap${k++}.png`;
  await pg.goto(`file://${ROOT}/ascii-valley/clip/caption.html?kind=${c.kind}&y=${c.y}&text=${encodeURIComponent(c.text ?? '')}`);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: c.png, omitBackground: true });
}
await b.close();
const args = ['-v', 'error', '-y'];
const fc = []; let n = 0; const vs = [], as = []; let t0 = 0;
SEG.forEach(([src, a, z, caps], i) => {
  const dur = z - a;
  const vi = n++; args.push('-ss', a.toFixed(3), '-t', dur.toFixed(3), '-i', `${src.dir}/${src.video ?? 'video.webm'}`);
  const ai = n++; const off = src.audioOffset ?? 0;
  args.push('-ss', Math.max(0, a - off).toFixed(3), '-t', dur.toFixed(3), '-i', `${src.dir}/${src.audio}`);
  fc.push(`[${vi}:v]fps=30,scale=1080:1920,setsar=1,format=yuv420p[v${i}_0]`);
  let last = `v${i}_0`;
  caps.forEach((c, j) => {
    const ci = n++; args.push('-loop', '1', '-t', dur.toFixed(3), '-i', c.png);
    const fi = c.instant ? '' : `,fade=t=in:st=${c.a}:d=0.45:alpha=1`;
    fc.push(`[${ci}:v]format=rgba${fi},fade=t=out:st=${(c.b - 0.4).toFixed(2)}:d=0.4:alpha=1[c${i}_${j}]`);
    fc.push(`[${last}][c${i}_${j}]overlay=0:0:enable='between(t,${c.a},${c.b})'[v${i}_c${j}]`);
    last = `v${i}_c${j}`;
  });
  vs.push(`[${last}]`);
  fc.push(`[${ai}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${dur.toFixed(3)},afade=t=in:d=0.06,afade=t=out:st=${(dur - 0.08).toFixed(3)}:d=0.08,asetpts=PTS-STARTPTS[a${i}]`);
  as.push(`[a${i}]`);
  t0 += dur;
});
fc.push(`${vs.join('')}concat=n=${SEG.length}:v=1:a=0[v]`);
fc.push(`${as.join('')}concat=n=${SEG.length}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=11[a]`);
execFileSync('ffmpeg', [...args, '-filter_complex', fc.join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', `${ROOT}/film/ascii-valley-clip.mp4`], { stdio: 'inherit' });
console.log(`→ ${ROOT}/film/ascii-valley-clip.mp4 (${t0.toFixed(1)} s)`);
