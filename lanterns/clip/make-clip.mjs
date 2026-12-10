// Monte le clip « Lanterns » : textes au style du jeu (serif doré, lueur), boucle parfaite (la fin = le début).
//   node lanterns/clip/make-clip.mjs  → film/lanterns-clip.mp4
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const ROOT = '/home/user/afterglow-lab';
const { chromium } = createRequire('/home/user/vesper/tools/clips/package.json')('playwright');
const film = (d) => ({ dir: `${ROOT}/film/${d}`, ...JSON.parse(readFileSync(`${ROOT}/film/${d}/capture.json`, 'utf8')) });
const L = film('lanterns'), P = film('lanterns-prompt');
const OUT = `${ROOT}/film/lanterns-clip`;
const CODE = {
  light: { file: 'lanterns · game', tag: 'step()', lines: [
    'for (const l of lanterns) {',
    '  if (l.t < 0 && !l.finale &&',
    '      Math.hypot(l.X - boat.X,',
    '                 (l.Z - boat.Z) * .9) < .17) {',
    '    l.t = simT;',
    '    lit++;',
    '    bell(lit + 1);',
    '  }',
    '  const a = simT - l.t;',
    '  l.lit = Math.min(1, a / .7);'], hl: [4, 5, 6, 9] },
  water: { file: 'lanterns · shader', tag: 'the lake', lines: [
    'float z = CAMH / max(HY - p.y, .001);  // depth',
    'vec2 w = vec2(p.x*z, z);  // point on the lake',
    'float t = T*.6;',
    'vec2 n = vec2(fbm(w*vec2(5.,2.)+vec2(t*.4,-t*.2))-.5,',
    '        fbm(w*vec2(4.,1.6)+vec2(-t*.3,t*.35)+7.)-.5);',
    'float persp = 1./z;',
    'wob = n * vec2(.007, .004) * (0.35 + persp*.5);',
    'vec2 rp = vec2(p.x, 2.*HY - p.y) + wob*vec2(1.,1.5);',
    'vec3 refl = far(rp, 1.);',
    'float fres = .55 + .4*pow(1.-clamp(persp*1.1,0.,1.), 2.);'], hl: [7, 8] },
  rise: { file: 'lanterns · game', tag: 'step()', lines: [
    'if (l.t >= 0) {',
    '  const a = simT - l.t;',
    '  l.lit = Math.min(1, a / .7);',
    '  if (a > 1.6) l.h += dt',
    '    * (.08 + .05 * Math.sin(l.sway))',
    '    * Math.min(1, (a - 1.6) / 2);',
    '}'], hl: [3, 4, 5] },
  finale: { file: 'lanterns · game', tag: 'finale', lines: [
    'lanterns.filter((l) => l.finale && l.t < 0)',
    '  .sort((a, b) => b.Z - a.Z)',
    '  .forEach((l, i) => {',
    '    if (simT > finaleT + i * .11) {',
    '      l.t = simT;',
    '      if (i % 3 === 0) bell(lit + 2 + i / 3, .08);',
    '    }',
    '  });'], hl: [3, 4, 5] },
};
const LIGHTS = [0.8, 1.7, 3.667, 5.117, 6.267, 6.967, 7.817, 8.717, 9.95, 10.783, 11.683, 12.367, 12.783, 13.567, 14.033, 14.617, 15.35, 17.95]; mkdirSync(OUT, { recursive: true });
// segments : [source, début, fin, textes [{kind, text, y, a, b}]] (a, b : secondes dans le segment)
const SEG = [
  [L, 26.0, 28.6, [{ kind: 'hook', y: 640, a: 0, b: 2.6, instant: true }], [['rise', 0, 2.6, true]]],
  [P, 0.3, P.marks.building + 0.4, [{ kind: 'mid', text: 'The prompt:', y: 1240, a: 0.1, b: 1.9 }]],
  [L, 0.4, 8.0, [{ kind: 'mid', text: 'Reach a lantern…\nit lights up.', y: 860, a: 0.5, b: 3.7 }, { kind: 'mid', text: 'No images. No audio files.\nOnly code.', y: 860, a: 3.9, b: 7.4 }],
    [['light', 0, 3.8, false], ...LIGHTS.filter((t) => t >= 0.4 && t < 4.2).map((t) => ['light', t - 0.4, Math.min(3.8, t - 0.4 + 0.75), true]), ['water', 3.8, 7.6, true]]],
  [L, 16.6, 26.0, [{ kind: 'mid', text: 'Then they rise…', y: 860, a: 0.4, b: 2.5 }, { kind: 'mid', text: '…and the whole lake\nanswers.', y: 860, a: 2.8, b: 9.0 }],
    [['rise', 0, 2.57, true], ['finale', 2.57, 9.4, true]]],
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
// les panneaux de code (une image par état : sans / avec les lignes allumées)
const pp = await b.newPage({ viewport: { width: 1080, height: 530 } });
const panels = {};
for (const [key, c] of Object.entries(CODE)) for (const on of [false, true]) {
  const f = `${OUT}/code-${key}-${on ? 'on' : 'off'}.png`;
  await pp.goto(`file://${ROOT}/lanterns/clip/panel.html?k=${key}${on}#` + encodeURIComponent(JSON.stringify({ ...c, hl: on ? c.hl : [] })));
  await pp.waitForTimeout(120);
  await pp.screenshot({ path: f, omitBackground: true });
  panels[key + on] = f;
}
await b.close();
// 2. le montage
const args = ['-v', 'error', '-y'];
const fc = []; let n = 0; const vs = [], as = [];
let t0 = 0;
SEG.forEach(([src, a, z, caps, code], i) => {
  const dur = z - a;
  const vi = n++; args.push('-ss', a.toFixed(3), '-t', dur.toFixed(3), '-i', `${src.dir}/${src.video ?? 'video.webm'}`);
  const ai = n++; const off = src.audioOffset ?? 0;
  args.push('-ss', Math.max(0, a - off).toFixed(3), '-t', dur.toFixed(3), '-i', `${src.dir}/${src.audio}`);
  const crop = code ? ',crop=1080:1340:0:100,pad=1080:1920:0:0:color=0x07060d' : '';
  fc.push(`[${vi}:v]fps=30,scale=1080:1920,setsar=1${crop},format=yuv420p[v${i}_0]`);
  let last = `v${i}_0`;
  (code ?? []).forEach(([key, pa, pb, on], j) => {
    const pi = n++; args.push('-loop', '1', '-t', dur.toFixed(3), '-i', panels[key + on]);
    fc.push(`[${last}][${pi}:v]overlay=0:1340:enable='between(t,${pa.toFixed(3)},${pb.toFixed(3)})'[v${i}_p${j}]`);
    last = `v${i}_p${j}`;
  });
  caps.forEach((c, j) => {
    const ci = n++; args.push('-loop', '1', '-t', dur.toFixed(3), '-i', c.png);
    const fi = c.instant ? '' : `,fade=t=in:st=${c.a}:d=0.45:alpha=1`;
    fc.push(`[${ci}:v]format=rgba${fi},fade=t=out:st=${(c.b - 0.4).toFixed(2)}:d=0.4:alpha=1[c${i}_${j}]`);
    fc.push(`[${last}][c${i}_${j}]overlay=0:0:enable='between(t,${c.a},${c.b})'[v${i}_c${j}]`);
    last = `v${i}_c${j}`;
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
