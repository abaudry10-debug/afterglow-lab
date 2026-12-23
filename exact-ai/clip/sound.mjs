// La bande-son du clip « This AI does EXACTLY what you say. », écrite en code : aucun son extérieur, aucun enregistrement.
// Chaque consigne change la musique comme elle change l'image : joueuse, vide, somptueuse, sans insectes, endormie, étouffée sous verre ; puis tout se rembobine.
// Outils et instruments repris de thousand-dogs/clip/sound.mjs.
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), PL = rq('../plan.json'), OV = rq('../overlay-node.cjs');
OV.load(PL);
export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
let seed = 1224;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
const saw = (ph) => 2 * (ph % 1) - 1, tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);

function svf(f, q, mode) {
  let ic1 = 0, ic2 = 0, cur = f;
  const fn = (x) => {
    const g = Math.tan((Math.PI * Math.min(cur, 0.45 * SR)) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
  fn.freq = (ff) => { cur = ff; };
  return fn;
}
function play(dest, t0, len, gen, { pan = 0, gain = 1 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(len * SR), fo = Math.min(240, n >> 1);
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  for (let i = 0; i < n; i++) {
    const j = wrap(i0 + i); // le son est une boucle : ce qui dépasse la fin résonne au début
    let v = gen(i / SR);
    if (i < 24) v *= i / 24; else if (i > n - fo) v *= (n - i) / fo;
    dest.l[j] += v * gl; dest.r[j] += v * gr;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, len, a, r) => (t < a ? t / a : t < len ? 1 : Math.max(0, 1 - (t - len) / r));

function reverb(b, mix, size = 1) { // réverbération de Schroeder (4 peignes + 2 passe-tout), calculée sur deux tours : la queue de la fin résonne au début
  const D = [1557, 1617, 1491, 1422, 1277, 1356].map((d, i) => Math.round(d * size * SR / 44100)), A = [225, 556, 441], N2 = 2 * N;
  [b.l, b.r].forEach((ch, c) => {
    const out = new Float32Array(N2);
    for (const d0 of D) { const d = d0 + c * 23, buf = new Float32Array(N2); let lp = 0; for (let i = 0; i < N2; i++) { const y = i >= d ? buf[i - d] : 0; lp = y * 0.62 + lp * 0.38; buf[i] = ch[i % N] + lp * 0.86; out[i] += y * 0.17; } }
    let x = out; for (const a of A) { const y = new Float32Array(N2); for (let i = 0; i < N2; i++) { const v = x[i] + 0.5 * (i >= a ? y[i - a] : 0); y[i] = -0.5 * v + (i >= a ? x[i - a] : 0); } x = y; }
    for (let i = 0; i < N; i++) ch[i] = ch[i] * (1 - mix * 0.35) + x[i + N] * mix;
  });
}

// ── les instruments ──
function bell(b, t0, m, g = 0.2, pan = 0, dec = 1.1) { // cloche FM (porteuse + modulante ×3,5 qui s'éteint)
  const f = mtof(m);
  play(b, t0, dec * 3.2, (t) => {
    const I = 2.2 * Math.exp(-t * 5);
    return (Math.sin(TAU * f * t + I * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.0015, dec) + 0.25 * Math.sin(TAU * f * 2.76 * t) * env(t, 0.001, dec * 0.25));
  }, { gain: g, pan });
}
function celesta(b, t0, m, g = 0.15, pan = 0) {
  const f = mtof(m);
  play(b, t0, 1.6, (t) => (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 18) + 0.12 * Math.sin(TAU * f * 2 * t)) * env(t, 0.002, 0.42), { gain: g, pan });
}
function pluck(b, t0, m, g = 0.2, pan = 0, len = 0.5) { // pizzicato : scie filtrée qui se ferme vite
  const f = mtof(m), lp = svf(3000, 1.1, 0); let ph = rnd();
  play(b, t0, len, (t) => { ph += f / SR; lp.freq(300 + 3200 * Math.exp(-t * 22)); return lp(saw(ph) * 0.6 + tri(ph) * 0.4) * env(t, 0.002, 0.16); }, { gain: g, pan });
}
function pad(b, t0, len, ms, g = 0.06, cut = 1400, att = 0.3) { // cordes (scies désaccordées)
  ms.forEach((m, k) => {
    const lp = svf(cut, 0.7, 0), ph = [rnd(), rnd(), rnd()];
    play(b, t0, len + 0.6, (t) => { let v = 0; for (let d = 0; d < 3; d++) { ph[d] += mtof(m) * (1 + (d - 1) * 0.005 + 0.002 * Math.sin(TAU * 5 * t + k)) / SR; v += saw(ph[d]); } return lp(v / 3) * adsr(t, len, att, 0.5); }, { gain: g, pan: (k / Math.max(1, ms.length - 1) - 0.5) * 0.8 });
  });
}
function choir(b, t0, len, ms, g = 0.05) { // « aah » : scies à travers 3 formants
  ms.forEach((m, k) => {
    const f1 = svf(750, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2700, 8, 1); let ph = rnd();
    play(b, t0, len + 0.6, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5.2 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.22 * f3(x)) * adsr(t, len, 0.25, 0.55); }, { gain: g, pan: (k % 3 - 1) * 0.45 });
  });
}
function bass(b, t0, len, m, g = 0.4) { const f = mtof(m); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.06, 0.008, 0.08); }, { gain: g }); }
function kick(b, t0, g = 0.7, f0 = 100) { let ph = 0; play(b, t0, 0.55, (t) => { ph += TAU * (f0 * Math.exp(-t * 22) + 42) / SR; return Math.sin(ph) * env(t, 0.002, 0.22); }, { gain: g }); }
function tom(b, t0, g = 0.4, f0 = 140) { let ph = 0; play(b, t0, 0.5, (t) => { ph += TAU * (f0 * (1 + 0.6 * Math.exp(-t * 30))) / SR; return Math.sin(ph) * env(t, 0.002, 0.16); }, { gain: g }); }
function clap(b, t0, g = 0.25) { const hp = svf(1400, 0.9, 1); for (const o of [0, 0.009, 0.019]) play(b, t0 + o, 0.2, (t) => hp(wn()) * env(t, 0.0005, o > 0.015 ? 0.07 : 0.012), { gain: g }); }
function jingle(b, t0, g = 0.07, pan = 0.3) { // grelots : petites cloches métalliques bruitées
  const bp = svf(7500, 2.5, 1), bp2 = svf(5200, 3, 1);
  play(b, t0, 0.22, (t) => { const n = wn(); return (bp(n) + 0.6 * bp2(n)) * env(t, 0.003, 0.05) * (1 + 0.5 * Math.sin(TAU * 31 * t)); }, { gain: g, pan });
}
function swell(b, t0, len, g = 0.12, up = true) { // cymbale qui enfle (bruit filtré)
  const hp = svf(3000, 0.7, 2);
  play(b, t0, len, (t) => { const k = t / len, a = up ? k ** 2.2 : (1 - k) ** 2; return hp(wn()) * a; }, { gain: g });
}
function boom(b, t0, g = 0.8) { kick(b, t0, g, 70); const lp = svf(200, 0.7, 0); play(b, t0, 2.5, (t) => { lp.freq(120 + 900 * Math.exp(-t * 3)); return lp(wn()) * Math.exp(-t * 1.7); }, { gain: g * 0.5 }); }
function sweep(b, t0, len, g = 0.12, down = true) { // le balayage de la carte de chaleur : un bruit filtré qui glisse
  const bp = svf(2000, 4, 1); let ph = 0;
  play(b, t0, len, (t) => { const k = t / len, f = 300 * 2 ** (4.5 * (down ? 1 - k : k)); bp.freq(f); ph += f * 0.5 / SR; return (bp(wn()) * 1.2 + 0.15 * Math.sin(TAU * ph * 4)) * Math.sin(Math.PI * k) ** 0.7; }, { gain: g, pan: down ? -0.2 : 0.2 });
}


const MUS = bus(), SFX = bus(), BIG = bus(), SM = bus(), BEAT = 0.5, BAR = 2, U = PL.UNDO;
const CH = { C: [60, 64, 67], G: [59, 62, 67], a: [57, 60, 64], F: [57, 60, 65] }, RT = { C: 48, G: 43, a: 45, F: 41 };
const mark = (T, type) => INFO.cues.push({ T, type });
function hat(b, t0, g) { const hp = svf(8000, 0.8, 2); play(b, t0, 0.07, (t) => hp(wn()) * Math.exp(-t * 60), { gain: g, pan: 0.25 }); }
function lead(b, t0, len, m, g, pan = 0) { let ph = rnd(); const lp = svf(2600, 0.8, 0); play(b, t0, len + 0.1, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5.5 * t)) / SR; return lp(tri(ph) + 0.35 * (ph % 1 < 0.5 ? 1 : -1)) * adsr(t, len, 0.006, 0.08); }, { gain: g, pan }); }
function brass(b, t0, len, ms, g) { ms.forEach((m, k) => { const lp = svf(900, 0.9, 0), ph = [rnd(), rnd()]; play(b, t0, len + 0.12, (t) => { ph[0] += mtof(m) / SR; ph[1] += mtof(m) * 1.006 / SR; lp.freq(500 + 3400 * Math.min(1, t / 0.03) * Math.exp(-t * 5)); return lp(saw(ph[0]) + saw(ph[1])) * 0.5 * adsr(t, len, 0.008, 0.1); }, { gain: g, pan: (k - 1) * 0.35 }); }); }
function noise(b, t0, len, f0, f1, q, g, sh, pan = 0) { const bp = svf(f0, q, 1); play(b, t0, len, (t) => { const u = t / len; bp.freq(f0 * (f1 / f0) ** u); return bp(wn()) * sh(u, t); }, { gain: g, pan }); }
function slide(b, t0, len, m0, m1, g, sh = (u) => Math.sin(Math.PI * Math.sqrt(u)), pan = 0) { let ph = 0; play(b, t0, len, (t) => { const u = t / len; ph += mtof(m0 + (m1 - m0) * u) / SR; return (tri(ph) + 0.25 * Math.sin(TAU * 2 * ph)) * sh(u); }, { gain: g, pan }); }
function thunk(b, t0, g, f = 95) { kick(b, t0, g, f); noise(b, t0, 0.25, 700, 180, 0.8, g * 0.9, (u, t) => Math.exp(-t * 18)); }
function wah(b, t0, m, len, g) { let ph = 0; const lp = svf(600, 2.2, 0); play(b, t0, len, (t) => { ph += mtof(m) * (1 + 0.012 * Math.sin(TAU * 5 * t)) / SR; lp.freq(350 + 1100 * Math.sin(Math.PI * Math.min(1, t / len * 1.2)) ** 2); return lp(saw(ph)) * adsr(t, len - 0.12, 0.03, 0.12); }, { gain: g }); }

function music() {
  const seq = ['C', 'F', 'C', 'G', 'C', 'a', 'F', 'C', 'F', 'C', 'a'], E1 = 3.9, W = PL.WAVE0, B = 11.7;
  // 1. joueuse : contrebasse en pizzicato et sifflet ; le géant l'alourdit
  const tune = [[0, 76], [0.5, 79], [1, 84], [1.5, 79], [2, 81], [2.5, 79], [3, 76], [3.5, 72]], tun2 = [[0, 77], [0.5, 81], [1, 84], [1.5, 81], [2, 79], [2.5, 76], [3, 74], [3.5, 72]];
  for (let t = 0, k = 0; t < 6.2; t += BEAT / 2, k++) { const c = seq[Math.floor(t / BAR)], full = t < E1 ? 1 : t < 4.75 ? 0.75 : t < 5.5 ? 0.5 : 0.3;
    if (k % 2 === 0) pluck(MUS, t, RT[c] + (k % 4 ? 7 : 0), 0.34 * (full > 0.4 ? 1 : 0.5), 0, 0.35);
    if (k % 2 && full > 0.4) CH[c].forEach((m, j) => pluck(MUS, t, m, 0.075 * full, (j - 1) * 0.4, 0.2));
    if (full > 0.6) { if (k % 4 === 0) kick(MUS, t, 0.42, 90); if (k % 4 === 2) clap(MUS, t, 0.17); hat(MUS, t, k % 2 ? 0.08 : 0.04); } }
  for (let bar = 0; bar < 2; bar++) for (const [k, m] of (bar ? tun2 : tune)) if (bar * BAR + k * BEAT < E1 - 0.1) lead(MUS, bar * BAR + k * BEAT, 0.17, m, 0.085, 0.1);
  [[4, 76], [4.5, 74], [5, 72], [5.75, 67]].forEach(([t, m]) => lead(MUS, t, 0.15, m, 0.05));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) play(SFX, 6.2 + i * 0.36 + j * 0.055, 0.045, (t) => Math.sin(TAU * 4300 * t) * Math.sin(Math.PI * t / 0.045), { gain: 0.05, pan: 0.5 }); // un grillon, dans le vide
  // 2. somptueuse : la vague, puis l'orchestre
  boom(BIG, W, 0.75); swell(MUS, W - 0.45, 0.45, 0.14);
  [48, 55, 60, 64, 67, 72, 76, 79, 84, 88].forEach((m, i) => bell(MUS, W + 0.05 + i * 0.09, m + 12, 0.055, i % 2 ? 0.5 : -0.5, 0.9));
  const gr = [['C', 8], ['G', 9], ['a', 10], ['F', 11]], mel = [[8, 79], [8.5, 84], [9, 83], [9.25, 81], [9.5, 79], [10, 81], [10.25, 83], [10.5, 84], [11, 88], [11.5, 86]];
  pad(MUS, W, 0.6, [55, 60, 64, 67], 0.05, 2600, 0.05);
  gr.forEach(([c, t], i) => { const len = i === 3 ? 0.68 : 0.98; pad(MUS, t, len, [CH[c][0] - 12, ...CH[c], CH[c][1] + 12], 0.052, 3000, 0.05); choir(MUS, t, len, CH[c].map((m) => m + 12), 0.032); bass(MUS, t, len * 0.9, RT[c] - 12, 0.30); brass(MUS, t, 0.35, CH[c], 0.075);
    for (let e = 0; e < 8; e++) { const tt = t + e * 0.125; if (tt > B) break; celesta(MUS, tt, CH[c][[0, 1, 2, 1][e % 4]] + (e > 3 ? 24 : 12), 0.062, e % 2 ? 0.5 : -0.5); if (e % 4 === 0) kick(MUS, tt, 0.5, 80); if (e === 4) clap(MUS, tt, 0.2); if (e % 2) hat(MUS, tt, 0.07); } });
  mel.forEach(([t, m], i) => lead(MUS, t, (mel[i + 1]?.[0] ?? 11.75) - t - 0.06, m, 0.088));
  // 3. les « bugs » : la musique perd ses battements d'ailes
  for (let k = 0; k < 7; k++) { const t = 11.75 + k * 0.25; pluck(MUS, t, [48, 55, 52, 55, 45, 52, 43][k], 0.26 * (1 - k * 0.09), 0, 0.3); }
  [[13.4, 55], [13.62, 54], [13.84, 53]].forEach(([t, m], i) => wah(MUS, t, m, i === 2 ? 0.5 : 0.2, 0.16));
  // 4. réaliste, puis la berceuse
  pad(MUS, 14.45, 2.2, [48, 55, 62, 64], 0.045, 1500, 0.5); choir(MUS, 14.8, 1.8, [67, 72], 0.02);
  const lul = [[16.7, 76], [17.0, 79], [17.45, 72], [17.75, 74], [18.05, 76], [18.35, 79], [18.95, 81], [19.25, 79], [19.55, 76], [19.9, 72]]; lul.forEach(([t, m]) => celesta(MUS, t, m, 0.19, 0.1)); [[16.7, 'C'], [17.75, 'F'], [18.7, 'C']].forEach(([t, c]) => pad(MUS, t, 1.1, CH[c].map((m) => m - 12), 0.045, 900, 0.3));
  // 5. sous verre : la même berceuse, étouffée
  [[20.15, 76], [20.4, 79], [20.95, 72], [21.2, 74], [21.45, 67]].forEach(([t, m]) => celesta(SM, t, m, 0.17)); pad(SM, 20.0, 1.9, [48, 52, 55], 0.07, 700, 0.3);
}
function cues() {
  // la frappe, l'envoi, le trait de lumière
  PL.PROMPTS.forEach(([s, a, b, send, hit], k) => { const click = (t, g) => { const bp = svf(2300 + 900 * rnd(), 2.5, 1); play(SFX, t, 0.05, (x) => bp(wn()) * Math.exp(-x * 120) + 0.3 * Math.sin(TAU * 240 * x) * Math.exp(-x * 90), { gain: g, pan: rnd() * 0.3 - 0.15 }); };
    for (let i = 0; i < s.length; i++) { const t = a + (i + 1) * (b - a) / s.length; if (i % 2 === 0) click(k === 0 ? t : t, 0.42); }
    click(send, 0.9); kick(SFX, send, 0.3, 160); noise(SFX, send, hit - send + 0.1, 500, 5200, 1.6, 0.42, (u) => u ** 1.3 * (1 - u) ** 0.3 * 1.5); [84, 91].forEach((m, i) => bell(SFX, hit + i * 0.03, m, 0.09, i ? 0.3 : -0.3, 0.35)); mark(hit, s); });
  // Pixel géant : trois coups de croissance, des pas qui secouent, des blocs qui volent
  PL.STEPS.forEach(([t], i) => { slide(SFX, t - 0.02, 0.24, 48 + i * 5, 67 + i * 5, 0.30, (u) => Math.sin(Math.PI * u ** 0.7)); boom(BIG, t + 0.05, 0.30 + 0.2 * i); mark(t, `taille ${i + 1}`); });
  PL.feet.forEach(([t, s]) => { if (s > 1.5 && t < 4) { kick(BIG, t, 0.10 * s, 62); noise(BIG, t, 0.3, 260, 90, 0.7, 0.10 * s, (u, x) => Math.exp(-x * 12)); } else if (t < 14.6) noise(SFX, t, 0.05, t > 8.3 ? 1500 : 900, 500, 1.2, 0.13, (u, x) => Math.exp(-x * 70)); });
  { let last = -1; const SC = [55, 57, 60, 62, 64, 67, 69]; for (const t of PL.hits) if (t - last > 0.045) { last = t; const f = mtof(SC[Math.floor(rnd() * 7)]); let ph = 0; play(SFX, t, 0.18, (x) => { ph += f * (1 + Math.exp(-x * 60)) / SR; return Math.sin(TAU * ph) * Math.exp(-x * 26) + 0.4 * wn() * Math.exp(-x * 170); }, { gain: 0.17, pan: rnd() * 1.2 - 0.6 }); } }
  slide(SFX, PL.SHRINK - 0.05, 0.34, 88, 60, 0.20); mark(PL.SHRINK, 'rapetisse');
  for (let i = 0; i < 10; i++) play(SFX, 3.9 + i * 0.045, 0.06, (t) => Math.sin(TAU * (1200 + i * 90) * t) * Math.exp(-t * 60), { gain: 0.09, pan: i / 5 - 1 });
  PL.pops.forEach((t, i) => { const m = [72, 74, 76, 79, 81, 84, 86, 88, 91, 96][i]; let ph = 0; play(SFX, t, 0.16, (x) => { ph += mtof(m - 12) * (1 + 1.2 * Math.exp(-x * 40)) / SR; return Math.sin(TAU * ph) * Math.exp(-x * 26); }, { gain: 0.34 * (1 - i * 0.045), pan: 0.2 }); celesta(SFX, t, m, 0.09); mark(t, 'obstacle'); });
  // la vague : un souffle qui s'éloigne ; les pièces
  noise(SFX, PL.WAVE0, 2.2, 300, 6500, 0.9, 0.40, (u) => Math.sin(Math.PI * u ** 0.5) * (1 - u) ** 0.8); [8.0, 8.38, 9.0].forEach((t, i) => { brass(SFX, t, 0.12, [[60, 64, 67], [62, 67, 71], [64, 67, 72]][i], 0.06); mark(t, 'étape'); });
  for (let t = 9.0; t < 11.6; t += 0.5) { play(SFX, t, 0.35, (x) => { const f = x < 0.06 ? 1976 : 2637; return (Math.sin(TAU * f * x) > 0 ? 1 : -1) * Math.exp(-Math.max(0, x - 0.06) * 14); }, { gain: 0.022 }); }
  for (let i = 0; i < 9; i++) { const t0 = 8.9 + i * 0.36, f = 2600 + 1500 * rnd(), p = rnd() * 1.6 - 0.8; for (let j = 0; j < 3; j++) play(SFX, t0 + j * 0.09, 0.07, (x) => Math.sin(TAU * (f * x + 900 * x * x * (j % 2 ? 1 : -1) * 6)) * Math.sin(Math.PI * x / 0.07), { gain: 0.035, pan: p }); }
  // les papillons : sélection, puis suppression, note par note vers le bas
  for (let i = 0; i < 6; i++) play(SFX, 11.7 + i * 0.03, 0.03, (t) => Math.sin(TAU * 1800 * t) * Math.exp(-t * 90), { gain: 0.10 });
  [...PL.bugpops].sort((a, b) => a - b).forEach((t, i) => { const m = 96 - [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 36][i]; slide(SFX, t, 0.11, m, m - 9, 0.17, (u) => (1 - u) ** 1.5, i % 2 ? 0.4 : -0.4); noise(SFX, t, 0.08, 3500, 900, 1, 0.24, (u) => (1 - u) ** 2); mark(t, 'papillon'); });
  // squelette (xylophone d'os), muscles, pelage
  for (let i = 0; i < 11; i++) { const t = PL.SW[0][0] + i * 0.05, f = mtof([60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84][i]); play(SFX, t, 0.16, (x) => (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 3.9 * x) * Math.exp(-x * 60)) * Math.exp(-x * 26) + 0.2 * wn() * Math.exp(-x * 300), { gain: 0.24, pan: i / 10 - 0.5 }); }
  noise(SFX, PL.SW[1][0], 0.46, 260, 900, 3.2, 0.75, (u, t) => Math.sin(Math.PI * u) * (0.55 + 0.45 * Math.sin(TAU * 17 * t))); noise(SFX, PL.SW[2][0], 0.6, 2500, 6500, 0.8, 0.26, (u, t) => Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(TAU * 9 * t))); [72, 76, 79, 84].forEach((m, i) => bell(SFX, PL.SW[2][1] - 0.05 + i * 0.05, m + 12, 0.05, 0, 0.6)); PL.SW.forEach(([t], i) => mark(t, ['squelette', 'muscles', 'pelage'][i]));
  slide(SFX, 16.42, 0.42, 74, 62, 0.10); noise(SFX, 17.35, 0.35, 500, 200, 0.8, 0.5, (u) => Math.sin(Math.PI * u)); // bâillement, il s'étale
  for (let i = 0; i < 3; i++) { noise(SFX, 17.75 + i * 0.95, 0.5, 260, 420, 2.5, 0.42, (u, t) => Math.sin(Math.PI * u) * (0.5 + 0.5 * Math.sin(TAU * 24 * t))); noise(SFX, 18.27 + i * 0.95, 0.34, 1500, 700, 1.2, 0.09, (u) => Math.sin(Math.PI * u)); } // ronflement
  // la boîte de verre
  PL.PANES.forEach((t, i) => { const T = t + 0.24, f = [2093, 2349, 2637, 2794, 1568][i]; noise(SFX, t, 0.24, 700, 2600, 1.4, 0.20, (u) => u * u); play(SFX, T, 0.9, (x) => (Math.sin(TAU * f * x) + 0.6 * Math.sin(TAU * f * 2.41 * x) * Math.exp(-x * 6) + 0.4 * Math.sin(TAU * f * 3.77 * x) * Math.exp(-x * 14)) * Math.exp(-x * 7), { gain: 0.085, pan: [0.4, -0.5, 0.2, -0.3, 0][i] }); thunk(i === 4 ? BIG : SFX, T, i === 4 ? 0.5 : 0.20, 110); mark(T, `vitre ${i + 1}`); });
  [79, 84].forEach((m, i) => bell(SFX, 20.0 + i * 0.09, m, 0.12, 0, 0.5)); wah(SFX, 20.76, 52, 0.24, 0.17); wah(SFX, 21.02, 47, 0.5, 0.19); mark(20.76, 'WAYS TO PLAY 0');
}
export function renderMusic() {
  music(); cues(); { const a = svf(620, 0.7, 0), c = svf(620, 0.7, 0); for (let i = 0; i < N; i++) { SM.l[i] = a(SM.l[i]) * 2.0; SM.r[i] = c(SM.r[i]) * 2.0; } }
  reverb(MUS, 0.18, 1.0); reverb(SFX, 0.11, 0.8); reverb(BIG, 0.22, 1.3); reverb(SM, 0.3, 0.5);
  const out = bus(); let en = 0; for (let i = 0; i < N; i++) { const x = Math.abs(BIG.l[i]) + 0.4 * Math.abs(SFX.l[i]); en += (x - en) * (x > en ? 0.004 : 0.00008); const d = 1 / (1 + 0.6 * en); out.l[i] = MUS.l[i] * d + SFX.l[i] + BIG.l[i] + SM.l[i]; out.r[i] = MUS.r[i] * d + SFX.r[i] + BIG.r[i] + SM.r[i]; }
  // « Undo everything » : la bande-son elle-même repasse à l'envers, à la vitesse de l'image, puis retombe sur la première mesure
  { const s = { l: out.l.slice(), r: out.r.slice() }, i0 = Math.round(U * SR); for (const k of ['l', 'r']) { const lp = svf(5200, 0.7, 0), hp = svf(160, 0.7, 2); for (let i = i0; i < N; i++) { const t = i / SR, p0 = OV.back(t) * SR, p1 = OV.back(t + 1 / SR) * SR; let v = 0; for (let q = 0; q < 12; q++) v += s[k][clamp(Math.round(p0 + (p1 - p0) * q / 12), 0, i0 - 1)]; v /= 12; const e = Math.min(1, (t - U) / 0.03) * Math.min(1, (DUR - t) / 0.02); out[k][i] = (0.60 * hp(lp(v)) + (t < U + 0.6 ? s[k][i] * Math.max(0, 1 - (t - U) / 0.6) : 0)) * e + s[k][i] * 0.35 * sm((t - DUR + 0.9) / 0.4) + s[k][i] * (1 - Math.min(1, (t - U) / 0.03)); } }
    const X = bus(); noise(X, U, 1.9, 700, 3600, 1.2, 0.24, (u, t) => Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(TAU * (9 + 22 * u) * t))); slide(X, U + 0.05, 1.75, 50, 86, 0.10, (u) => Math.sin(Math.PI * u) * (0.7 + 0.3 * Math.sin(u * 160))); swell(X, DUR - 0.6, 0.6, 0.12); kick(X, U, 0.6, 80); bell(X, 22.14, 76, 0.13, 0, 0.5); bell(X, 22.64, 72, 0.15, 0, 0.7); mark(U, 'rembobinage'); for (let i = 0; i < N; i++) { out.l[i] += X.l[i]; out.r[i] += X.r[i]; } }
  for (const k of ['l', 'r']) { const a = svf(16000, 0.7, 0), h = svf(38, 0.7, 2), lo = svf(115, 0.6, 0), hi = svf(2200, 0.6, 2); const src = out[k].slice(); for (let i = -SR; i < N; i++) { const x = h(a(src[wrap(i)])), y = x - 0.4 * lo(x) + 0.55 * hi(x); if (i >= 0) out[k][i] = y; } }
  return out;
}
export function master(mix, gainDb, ceil = 10 ** (-2.2 / 20)) {
  const g = 10 ** (gainDb / 20), L = new Float32Array(N), R = new Float32Array(N);
  const look = Math.round(0.005 * SR), rel = Math.exp(-1 / (0.08 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
  const m = new Float32Array(N), dq = new Int32Array(N + look + 1);
  let h = 0, t = 0;
  for (let i = N + look - 1; i >= 0; i--) {
    const v = need[wrap(i)];
    while (t > h && need[wrap(dq[t - 1])] >= v) t--;
    dq[t++] = i;
    while (dq[h] > i + look) h++;
    if (i < N) m[i] = need[wrap(dq[h])];
  }
  const r = new Float32Array(N);
  let cur = 1;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { cur = m[i] < cur ? m[i] : m[i] - (m[i] - cur) * rel; r[i] = cur; }
  let acc = 0; for (let k = 0; k <= look; k++) acc += r[wrap(-k)];
  let grMax = 0, grTime = 0;
  for (let i = 0; i < N; i++) {
    if (i > 0) acc += r[i] - r[wrap(i - look - 1)];
    const gi = Math.min(1, acc / (look + 1));
    L[i] = mix.l[i] * g * gi; R[i] = mix.r[i] * g * gi;
    const db = -20 * Math.log10(gi); if (db > grMax) grMax = db; if (db > 1) grTime += 1 / SR;
  }
  return { l: L, r: R, gr: grMax, grTime };
}
