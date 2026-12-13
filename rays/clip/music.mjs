// La bande-son du clip « 1 ray per pixel vs 10,000 », écrite en code (aucun fichier son).
// Le son suit les vraies mesures du rendu (data.json) :
//  - le souffle (bruit blanc filtré + crépitements) suit le bruit mesuré de l'image affichée : fort à 1 rayon par pixel,
//    il baisse de moitié à chaque ×4 rayons, comme le bruit de l'image. Il est placé à gauche ou à droite selon la moitié
//    de l'écran qui est bruitée (l'accroche : à gauche le bruit, à droite l'image propre).
//  - l'accord (ré majeur 9, nappe douce) monte quand le bruit baisse : l'image propre « sonne ».
//  - à chaque doublement du nombre de rayons (2, 4, 8 … 8 192), une cloche, une note plus haut dans la gamme pentatonique de ré.
//  - le rayon dessiné : un « ping » à chaque rebond (miroir, sol, verre), une cloche brillante au soleil ; puis une pluie de
//    petits déclics, un par rayon des autres pixels et un plus petit par rebond, placés dans l'espace selon leur pixel.
// Rendu en boucle : ce qui dépasse 24 s revient au début ; les sons tenus ont des fréquences qui bouclent sur 24 s.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const req = createRequire(import.meta.url);
const C = req('../clip.js');
const D = JSON.parse(readFileSync(new URL('../data.json', import.meta.url), 'utf8'));

export const SR = 48000;
export const DUR = C.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const { clamp, smooth, lerp, SEG } = C;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const loopF = (f) => Math.round(f * DUR) / DUR; // une fréquence qui fait un nombre entier de tours en 24 s
const wrap = (i) => ((i % N) + N) % N;

let seed = 20261213;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wn = () => rnd() * 2 - 1;

// ---------- pistes ----------
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const NOISE = bus(), PAD = bus(), SFX = bus();
const FX = { room: bus(), echo: bus() };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean)); // parties : static pad bells ray burst ui
// l'équilibre de chaque partie (dB), réglé en mesurant chaque partie seule (make-clip --parts)
const LEVEL = { static: -4, pad: 2, bells: 0, ray: -1, burst: 2, ui: 0 };
let PART = 'bells';
function play(dest, t0, len, gen, o = {}) {
  if (MUTE.has(PART)) return;
  const { pan = 0, echo = 0, room = 0 } = o, gain = (o.gain ?? 1) * 10 ** ((LEVEL[PART] ?? 0) / 20);
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan), fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo;
    const j = wrap(i0 + k), l = s * gl, r = s * gr;
    dest.l[j] += l; dest.r[j] += r;
    if (echo) { FX.echo.l[j] += l * echo; FX.echo.r[j] += r * echo; }
    if (room) { FX.room.l[j] += l * room; FX.room.r[j] += r * room; }
  }
}

// ---------- oscillateurs, filtres (repris des clips précédents) ----------
const fnOf = (f) => (typeof f === 'function' ? f : () => f);
function sine(f, ph0 = 0) { const F = fnOf(f); let ph = ph0; return (t) => { const v = Math.sin(TAU * ph); ph += F(t) / SR; if (ph >= 1) ph -= 1; return v; }; }
function fm2(fc, ratio, index) {
  const F = fnOf(fc); let pc = rnd(), pm = 0;
  return (t) => { const f = F(t), v = Math.sin(TAU * pc + index(t) * Math.sin(TAU * pm)); pc += f / SR; pm += (f * ratio) / SR; if (pc >= 1) pc -= 1; if (pm >= 1) pm -= 1; return v; };
}
function svf() {
  let ic1 = 0, ic2 = 0;
  return (x, f, q, mode) => {
    const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
}
function svfF(f, q, mode) {
  const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  let ic1 = 0, ic2 = 0;
  return (x) => { const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2; };
}

// ---------- ce que montre l'image à chaque instant (comme la page) ----------
const idxOf = (target) => { let a = 0, b = D.spp.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (D.spp[m] <= target + 1e-9) a = m; else b = m - 1; } return a; };
const ratioOf = (i) => D.noise[i] / D.noise[0]; // le bruit mesuré, 1 = l'image à 1 rayon par pixel
// le bruit de chaque moitié de l'écran (gauche, droite) à l'instant T : à gauche de la ligne de partage, l'image à 1 rayon
function halves(T) {
  const v = C.view(T), nr = ratioOf(idxOf(v.right));
  const kl = clamp(v.split / 540), kr = clamp((v.split - 540) / 540);
  return [kl + (1 - kl) * nr, kr + (1 - kr) * nr];
}
// à la milliseconde, lissé sur 40 ms (en boucle)
const MS = Math.round(DUR * 1000), HL = new Float32Array(MS), HR = new Float32Array(MS);
{
  const a = 1 - Math.exp(-1 / 40);
  let l = 1, r = 1;
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < MS; k++) { const [x, y] = halves(k / 1000); l += (x - l) * a; r += (y - r) * a; if (pass) { HL[k] = l; HR[k] = r; } }
}
const msOf = (i) => Math.min(MS - 1, Math.floor((i / SR) * 1000));

// ======================================================================
// LE SOUFFLE : le bruit de l'image
// ======================================================================
// pendant l'explication du rayon, il s'efface pour laisser entendre les rebonds, puis revient avec « Not enough → noise »
function rayDuck(T) {
  const u = T - SEG.ray[0];
  if (u < 0 || u > SEG.ray[1] - SEG.ray[0]) return 1;
  return lerp(lerp(1, 0.22, smooth(u / 0.3)), 1, smooth((u - C.RAY.rain) / 0.75));
}
function staticLayer() {
  PART = 'static';
  if (MUTE.has(PART)) return;
  const g = 10 ** (LEVEL.static / 20);
  const hpL = svfF(260, 0.7, 2), lpL = svfF(6500, 0.6, 0), hpR = svfF(260, 0.7, 2), lpR = svfF(6500, 0.6, 0);
  const nl = new Float32Array(N), nr = new Float32Array(N);
  for (let i = 0; i < N; i++) { nl[i] = wn(); nr[i] = wn(); }
  // crépitements : de petits grains brillants, plus nombreux quand l'image est bruitée (ses points isolés)
  const cl = new Float32Array(N), cr = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const k = msOf(i), dens = 0.0009 * (HL[k] + HR[k]) * 0.5 * rayDuck(i / SR);
    if (rnd() < dens) {
      const f = 1800 + 6000 * rnd(), bp = svfF(f, 2.5, 1), amp = 0.5 + rnd(), pan = rnd();
      const len = Math.round(0.004 * SR);
      for (let j = 0; j < len; j++) { const v = bp(j === 0 ? 1 : 0) * amp * Math.exp(-j / (0.0012 * SR)); const w = wrap(i + j); cl[w] += v * (1 - pan) * HL[msOf(w)]; cr[w] += v * pan * HR[msOf(w)]; }
    }
  }
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < N; i++) {
      const k = msOf(i), d = rayDuck(i / SR);
      const l = lpL(hpL(nl[i])) * 0.16 * HL[k] * d + cl[i] * 0.5, r = lpR(hpR(nr[i])) * 0.16 * HR[k] * d + cr[i] * 0.5;
      if (pass) { NOISE.l[i] = l * g; NOISE.r[i] = r * g; }
    }
}

// ======================================================================
// L'ACCORD : l'image propre
// ======================================================================
// ré majeur 9 : ré2 la2 fa#3 do#4 mi4 la4, chaque note = deux sinus un peu désaccordés + une harmonique douce
const PAD_NOTES = [38, 45, 54, 61, 64, 69];
function padLayer() {
  PART = 'pad';
  if (MUTE.has(PART)) return;
  const g = 10 ** (LEVEL.pad / 20);
  const vs = PAD_NOTES.map((m, i) => {
    const f = mtof(m), det = 1 + 0.0016 * (i % 2 ? 1 : -1);
    return { a: sine(loopF(f * det), rnd()), b: sine(loopF(f / det), rnd()), h: sine(loopF(f * 2), rnd()), lfo: sine(loopF(0.11 + 0.03 * i), rnd()),
      pan: (i - (PAD_NOTES.length - 1) / 2) * 0.28, w: i === 0 ? 0.8 : i === 1 ? 0.9 : 0.75 };
  });
  for (let i = 0; i < N; i++) {
    const t = i / SR, k = msOf(i);
    // l'accord sonne là où l'image est propre : (1 − bruit)², par moitié d'écran
    const cl = (1 - HL[k]) ** 2, cr = (1 - HR[k]) ** 2;
    let l = 0, r = 0;
    for (const v of vs) {
      const s = (v.a(t) + v.b(t)) * 0.5 + 0.18 * v.h(t), am = v.w * (0.85 + 0.15 * v.lfo(t));
      l += s * am * (1 - v.pan) * cl; r += s * am * (1 + v.pan) * cr;
    }
    PAD.l[i] = l * 0.05 * g; PAD.r[i] = r * 0.05 * g;
  }
  for (let i = 0; i < N; i += 1) { FX.room.l[i] += PAD.l[i] * 0.5; FX.room.r[i] += PAD.r[i] * 0.5; }
}

// ======================================================================
// LES ÉVÉNEMENTS
// ======================================================================
function bell(t0, m, gain = 1, pan = 0) { // une cloche : FM douce et un partiel aigu qui s'éteint vite
  const f = mtof(m), o = fm2(f, 3.01, (t) => 1.6 * Math.exp(-t / 0.09)), h = sine(f * 4.02);
  play(SFX, t0, 2.4, (t) => (o(t) * 0.24 + h(t) * 0.05 * Math.exp(-t / 0.12)) * Math.exp(-t / 0.65) * Math.min(1, t / 0.002), { gain, pan, echo: 0.3, room: 0.45 });
}
function ping(t0, f, gain = 1, pan = 0) { // un rebond : un petit son clair et court
  const s = sine((x) => f * (1 + 0.5 * Math.exp(-x / 0.006))), h = sine(f * 2.76);
  play(SFX, t0, 0.5, (t) => (s(t) * 0.3 + h(t) * 0.08 * Math.exp(-t / 0.03)) * Math.exp(-t / 0.11) * Math.min(1, t / 0.001), { gain, pan, echo: 0.22, room: 0.3 });
}
function tick(t0, f, gain = 1, pan = 0) { // un petit déclic (la pluie des autres rayons)
  const s = sine(f), bp = svfF(f * 1.6, 1.4, 1);
  play(SFX, t0, 0.06, (t) => (s(t) * 0.25 * Math.exp(-t / 0.012) + bp(wn()) * 0.12 * Math.exp(-t / 0.003)), { gain, pan, room: 0.15 });
}
function sunChime(t0, gain = 1, pan = 0) { // le rayon trouve la lumière : trois notes brillantes ensemble, et des étincelles
  [81, 86, 88, 93].forEach((m, i) => { const o = fm2(mtof(m), 2.0, (t) => 1.3 * Math.exp(-t / 0.07)); play(SFX, t0 + i * 0.018, 2.2, (t) => o(t) * 0.16 * Math.exp(-t / 0.7) * Math.min(1, t / 0.002), { gain, pan, echo: 0.35, room: 0.5 }); });
  // les étincelles : des impulsions rares dans un filtre très résonant (de petits tintements aigus, pas un souffle)
  const sp = svfF(7800, 9, 1), sq = svfF(11200, 9, 1);
  play(SFX, t0, 0.9, (t) => { const x = rnd() < 0.004 * Math.exp(-t / 0.35) ? wn() * 0.3 : 0; return (sp(x) + sq(x) * 0.7) * 0.5; }, { gain, pan, room: 0.35 });
}
function whoosh(t0, len, pan0, pan1, gain = 1) { // la ligne de partage qui glisse : un souffle qui la suit
  const f = svf();
  const gen = (t) => { const x = clamp(t / len); return f(wn(), 400 + 2600 * Math.sin(Math.PI * x) ** 2, 1.2, 1) * 0.45 * Math.sin(Math.PI * x) ** 1.3; };
  // le panoramique suit la ligne : on écrit à la main (gauche/droite par échantillon)
  if (MUTE.has(PART)) return;
  const g = gain * 10 ** ((LEVEL[PART] ?? 0) / 20), i0 = Math.round(t0 * SR), n = Math.round(len * SR);
  for (let k = 0; k < n; k++) {
    const t = k / SR, s = gen(t) * g, p = lerp(pan0, pan1, C.easeInOut(t / len)), j = wrap(i0 + k);
    SFX.l[j] += s * Math.min(1, 1 - p); SFX.r[j] += s * Math.min(1, 1 + p);
    FX.room.l[j] += s * 0.2; FX.room.r[j] += s * 0.2;
  }
}

// les instants et les positions à l'écran (comme dans la page)
const cam = D.cam, AR = D.W / D.H, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function proj(p) { // l'abscisse à l'écran (0 … 1080) d'un point de la scène
  const q = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]], z = dot3(q, cam.fwd);
  return z <= 1e-6 ? 540 : (dot3(q, cam.right) / (z * cam.tanv * AR) + 1) * 540;
}
const panX = (x) => clamp((x / 1080 - 0.5) * 1.3, -0.8, 0.8);
const SUNX = (() => { const s = D.sun, z = dot3(s, cam.fwd); return (dot3(s, cam.right) / (z * cam.tanv * AR) + 1) * 540; })();
export const INFO = { cues: [] };
function events() {
  const r0 = SEG.ray[0], RAY = C.RAY;
  // le pixel choisi s'allume
  PART = 'ray';
  ping(r0 + 0.08, 1320, 0.5, panX(proj(D.paths[0].v[C.points(D.paths[0].v)[0].i])));
  // le rayon expliqué : un « ping » à chaque point (de plus en plus aigu ; plus doux à la sortie du verre), le soleil au bout
  const hp = C.points(D.paths[0].v), notes = [880, 1047, 1175, 1397, 1568, 1760];
  hp.forEach((q, i) => {
    const T = r0 + C.heroAt(i), v = D.paths[0].v[q.i];
    if (q.ev === 4 || q.ev === 5) { INFO.cues.push([T, 'soleil']); sunChime(T, 1, panX(SUNX)); return; }
    const exit = i > 0 && q.obj === 1 && hp[i - 1].obj === 1;
    INFO.cues.push([T, 'rebond']);
    ping(T, notes[Math.min(i, notes.length - 1)], exit ? 0.45 : 0.85, panX(proj(v)));
  });
  // la pluie des autres rayons : un déclic au départ de chacun, un plus petit à chaque rebond, une étincelle s'il trouve le soleil
  PART = 'burst';
  const pent = [74, 76, 78, 81, 83, 86, 88, 90, 93];
  D.paths.slice(1).forEach((p, jj) => {
    const j = jj + 1, t0 = r0 + C.rainT0(j), pts = C.points(p.v), m = pts.length - 1, pan = panX(p.x * 2);
    tick(t0, mtof(pent[j % pent.length]), 0.5, pan);
    for (let b = 1; b <= m; b++) {
      const q = pts[b], T = t0 + (RAY.draw * b) / m;
      if (q.ev === 4) { const o = fm2(mtof(93), 2.0, (t) => 1.1 * Math.exp(-t / 0.05)); play(SFX, T, 1.2, (t) => o(t) * 0.12 * Math.exp(-t / 0.4) * Math.min(1, t / 0.002), { gain: 0.8, pan: panX(SUNX), echo: 0.3, room: 0.4 }); }
      else if (q.ev !== 3) tick(T, mtof(pent[(j + b * 2) % pent.length] + 12), 0.22, pan);
    }
  });
  // les doublements : chaque fois que l'image montrée atteint 2, 4, 8 … rayons par pixel
  PART = 'bells';
  const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93];
  const [c0, c1] = SEG.climb;
  let k = 1;
  for (let ms = Math.round(c0 * 1000); ms <= Math.round(c1 * 1000) && k <= 13; ms++) {
    const T = ms / 1000, n = D.spp[idxOf(C.sppTarget(T))];
    if (n >= 2 ** k) {
      INFO.cues.push([T, `×2 → ${n}`]);
      bell(T, scale[k - 1], 0.62 + 0.02 * k, ((k % 2) - 0.5) * 0.3);
      while (n >= 2 ** k) k++;
    }
  }
  // la fin : 10 000 atteint (une cloche grave et l'accord), le temps de calcul, puis le cadre « temps réel »
  PART = 'ui';
  // l'accroche : un accord doux dès la première image (en boucle, il tombe quand la ligne de partage se pose)
  bell(0.0, 62, 0.7, 0.25); bell(0.015, 69, 0.56, 0.35); bell(0.03, 74, 0.48, 0.45);
  const f0 = SEG.final[0];
  bell(f0 + 0.02, 50, 0.7, 0); bell(f0 + 0.04, 62, 0.5, -0.2); bell(f0 + 0.06, 69, 0.42, 0.2);
  ping(f0 + 0.72, 1760, 0.35, 0);
  bell(f0 + 1.62, 81, 0.32, 0.15); bell(f0 + 1.7, 86, 0.26, -0.15);
  // la ligne de partage : vers la droite (2,2 – 2,9 s), puis depuis la gauche jusqu'au milieu (boucle)
  whoosh(SEG.wipe[0], SEG.wipe[1] - SEG.wipe[0], 0, 0.9, 0.9);
  const [l0, l1] = SEG.loop;
  whoosh(l0 + 0.1, l1 - l0 - 0.1, -0.9, 0, 0.8);
}

// ---------- effets (en boucle : plusieurs tours, on garde le dernier) ----------
function filterBus(s, hp, lp) {
  for (const ch of [s.l, s.r]) {
    const fh = hp ? svfF(hp, 0.707, 2) : null, fl = lp ? svfF(lp, 0.707, 0) : null, out = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { let x = ch[i]; if (fh) x = fh(x); if (fl) x = fl(x); if (pass) out[i] = x; }
    ch.set(out);
  }
}
function pingpong(src, time, fb, lp) {
  const Dl = Math.round(time * SR), bl = new Float32Array(Dl), br = new Float32Array(Dl), fl = svfF(lp, 0.7, 0), fr = svfF(lp, 0.7, 0), out = bus();
  let w = 0;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const dl = bl[w], dr = br[w];
    bl[w] = (src.l[i] + src.r[i]) * 0.5 + fb * fr(dr); br[w] = fb * fl(dl);
    if (++w >= Dl) w = 0;
    if (pass === 2) { out.l[i] = dl; out.r[i] = dr; }
  }
  return out;
}
function freeverb(src, { size = 1, fb = 0.84, damp = 0.3, pre = 0, wet = 3 } = {}) {
  const sc = (SR / 44100) * size, sp = Math.round(23 * sc);
  const CL = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((x) => Math.round(x * sc));
  const AL = [556, 441, 341, 225].map((x) => Math.round((x * SR) / 44100));
  const mk = (lens) => lens.map((n) => ({ b: new Float32Array(n), i: 0, s: 0 }));
  const cL = mk(CL), cR = mk(CL.map((x) => x + sp)), aL = mk(AL), aR = mk(AL.map((x) => x + sp));
  const P = Math.round(pre * SR), out = bus();
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const j = wrap(i - P), x = (src.l[j] + src.r[j]) * 0.015;
    let l = 0, r = 0;
    for (const c of cL) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; l += y; }
    for (const c of cR) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; r += y; }
    for (const a of aL) { const y = a.b[a.i]; a.b[a.i] = l + y * 0.5; if (++a.i >= a.b.length) a.i = 0; l = y - l; }
    for (const a of aR) { const y = a.b[a.i]; a.b[a.i] = r + y * 0.5; if (++a.i >= a.b.length) a.i = 0; r = y - r; }
    if (pass === 2) { out.l[i] = l * wet; out.r[i] = r * wet; }
  }
  return out;
}

// ---------- tout assembler ----------
export function renderMusic() {
  staticLayer();
  padLayer();
  events();
  const echo = pingpong(FX.echo, 0.36, 0.38, 3500);
  const room = freeverb(FX.room, { size: 1.15, fb: 0.86, damp: 0.4, pre: 0.02, wet: 2.4 });
  const mix = bus();
  for (let i = 0; i < N; i++) {
    mix.l[i] = NOISE.l[i] + PAD.l[i] + SFX.l[i] + echo.l[i] + room.l[i];
    mix.r[i] = NOISE.r[i] + PAD.r[i] + SFX.r[i] + echo.r[i] + room.r[i];
  }
  filterBus(mix, 25, 0);
  return mix;
}

// limiteur à anticipation, en boucle (repris de learn-jump)
export function master(mix, gainDb = 0, ceil = 0.76) {
  const g = 10 ** (gainDb / 20), A = 240, R = Math.exp(-1 / (0.09 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
  const ahead = new Float32Array(N), q = new Int32Array(N + A + 1);
  let h = 0, tl = 0;
  for (let k = 0; k < N + A; k++) {
    const v = need[k % N];
    while (tl > h && need[q[tl - 1] % N] >= v) tl--;
    q[tl++] = k;
    if (k >= A) { while (q[h] < k - A) h++; ahead[(k - A) % N] = need[q[h] % N]; }
  }
  const env = new Float32Array(N); let e = 1;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const t = ahead[i]; e = t < e ? t : t + (e - t) * R; env[i] = e; }
  const out = { l: new Float32Array(N), r: new Float32Array(N), gr: 0, grTime: 0 };
  let acc = 0; for (let k = N - A; k < N; k++) acc += env[k];
  for (let i = 0; i < N; i++) {
    acc += env[i] - env[wrap(i - A)];
    const gg = (acc / A) * g;
    out.l[i] = mix.l[i] * gg; out.r[i] = mix.r[i] * gg;
    const red = -20 * Math.log10(acc / A);
    if (red > out.gr) out.gr = red;
    if (red > 1) out.grTime += 1 / SR;
  }
  return out;
}
