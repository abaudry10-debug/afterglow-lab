// La bande-son du clip « Every strike, Opus 5.6 makes the lightning more real. », écrite en code : aucun son extérieur.
// Chaque éclair tombe sur un temps (120 BPM, un par seconde) et grandit avec l'image : zap de console, arc électrique, puis vrai tonnerre.
// La finale : coupure de courant, la pluie ralentit et se fige, le traceur grésille en descendant, la lumière d'abord, le tonnerre 0,75 s après.
// Outils et instruments repris de every-bomb/clip/sound.mjs.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');
export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
let seed = 1225;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
const saw = (ph) => 2 * (ph % 1) - 1, tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);
const BAR = 2, E8 = 0.25, T0 = 0.5; // 120 BPM ; la mesure 0 commence au premier BOUM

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
    const j = i0 + i; if (j < 0) continue; if (j >= N) break;
    let v = gen(i / SR);
    if (i < 24) v *= i / 24; else if (i > n - fo) v *= (n - i) / fo;
    dest.l[j] += v * gl; dest.r[j] += v * gr;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, len, a, r) => (t < a ? t / a : t < len ? 1 : Math.max(0, 1 - (t - len) / r));

function reverb(b, mix, size = 1) { // réverbération de Schroeder (4 peignes + 2 passe-tout)
  const D = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size * SR / 44100)), A = [225, 556];
  for (const ch of [b.l, b.r]) {
    const out = new Float32Array(N);
    for (const d of D) { const buf = new Float32Array(N); const fb = 0.85; let lp = 0; for (let i = 0; i < N; i++) { const y = i >= d ? buf[i - d] : 0; lp = y * 0.65 + lp * 0.35; buf[i] = ch[i] + lp * fb; out[i] += y * 0.25; } }
    let x = out;
    for (const a of A) { const y = new Float32Array(N); for (let i = 0; i < N; i++) { const v = x[i] + 0.5 * (i >= a ? y[i - a] : 0); y[i] = -0.5 * v + (i >= a ? x[i - a] : 0); } x = y; }
    for (let i = 0; i < N; i++) ch[i] = ch[i] * (1 - mix * 0.35) + x[i] * mix;
  }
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

function square(b, t0, len, m, g, duty = 0.5, pan = 0) { const f = mtof(m), lp = svf(7000, 0.7, 0); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return lp((ph % 1) < duty ? 1 : -1) * Math.exp(-t * 2.2); }, { gain: g, pan }); }
function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }
function stac(b, t0, m, g, pan = 0) { pluck(b, t0, m, g, pan, 0.16); pad(b, t0, 0.06, [m], g * 0.5, 2600, 0.012); } // cordes piquées
function brass(b, t0, len, ms, g = 0.09) { // cuivres : scies dont le filtre s'ouvre avec l'attaque
  ms.forEach((m, k) => { const lp = svf(400, 0.9, 0), ph = [rnd(), rnd()]; play(b, t0, len + 0.25, (t) => { let v = 0; for (let d = 0; d < 2; d++) { ph[d] += mtof(m) * (1 + (d - 0.5) * 0.006) / SR; v += saw(ph[d]); } lp.freq(350 + 2300 * Math.min(1, t / 0.07) * Math.exp(-t * 0.9)); return Math.tanh(lp(v * 0.6) * 1.4) * adsr(t, len, 0.03, 0.2); }, { gain: g, pan: (k / Math.max(1, ms.length - 1) - 0.5) * 0.6 }); }); }
function taiko(b, t0, g = 0.5, f0 = 78) { let ph = 0; const lp = svf(900, 0.8, 0); play(b, t0, 0.9, (t) => { ph += TAU * f0 * (1 + 0.7 * Math.exp(-t * 28)) / SR; return Math.sin(ph) * env(t, 0.002, 0.24) + lp(wn()) * env(t, 0.001, 0.035) * 0.9; }, { gain: g }); }
function noiseHit(b, t0, len, g, f0, f1, q = 0.9, pan = 0) { const bp = svf(f0, q, 1); play(b, t0, len, (t) => { bp.freq(f0 * Math.pow(f1 / f0, t / len)); return bp(wn()) * Math.sin(Math.PI * Math.min(1, t / len) ** 0.5); }, { gain: g, pan }); }

// ── la musique ── mi mineur ; une couche de plus par éclair : bips, basse, batterie, cordes, tambours, cuivres, chœur
const at = (bar, e = 0) => T0 + bar * BAR + e * E8;
const ver = (t) => { let n = 0; for (const l of PL.T) if (t >= l - 1e-4) n++; return Math.max(1, n); };
//            mi m             do               sol              ré               mi m             do               la m             si               mi m
const CH = [[52, 59, 64, 67], [52, 55, 60, 64], [55, 59, 62, 67], [54, 57, 62, 66], [52, 59, 64, 67], [55, 60, 64, 67], [57, 60, 64, 69], [54, 59, 63, 66], [55, 59, 64, 71]];
const ROOT = [28, 36, 31, 38, 28, 36, 33, 35, 28];
// le thème : trois notes qui tombent sur chaque éclair, puis deux qui remontent
const TH = [
  [[0, 83, 1], [1, 79, 1], [2, 76, 2], [5, 78, 1], [6, 79, 2]], [[0, 84, 1], [1, 79, 1], [2, 76, 2], [5, 79, 1], [6, 81, 2]],
  [[0, 83, 1], [1, 79, 1], [2, 74, 2], [5, 79, 1], [6, 83, 2]], [[0, 86, 1], [1, 81, 1], [2, 78, 2], [5, 81, 1], [6, 86, 2]],
  [[0, 88, 1], [1, 83, 1], [2, 79, 2], [4, 83, 1], [5, 86, 1], [6, 88, 2]], [[0, 88, 1], [1, 84, 1], [2, 79, 2], [4, 84, 1], [5, 86, 1], [6, 88, 2]],
  [[0, 88, 1], [1, 84, 1], [2, 81, 2], [4, 84, 1], [5, 88, 1], [6, 93, 2]], [[0, 90, 1], [1, 87, 1], [2, 83, 2], [4, 87, 1], [5, 90, 1], [6, 95, 2]],
  [[0, 91, 1], [1, 88, 1], [2, 83, 2], [4, 88, 1], [5, 91, 1], [6, 95, 1], [7, 91, 1]]];

const CHIP = bus(), MUS = bus(), SFX = bus(), BIG = bus();
function music() {
  for (let bar = 0; bar < 9; bar++) {
    for (const [e, m, d] of TH[bar]) { const t = at(bar, e), v = ver(t), len = d * E8;
      if (v <= 8) square(CHIP, t, len * 0.92, m, v <= 5 ? 0.12 : 0.06, v >= 4 ? 0.25 : 0.5);
      if (v >= 6 && v < 13) bell(MUS, t, m, 0.085, 0.15, 0.6);
      if (v >= 9) pad(MUS, t, len * 0.95, [m], 0.045, 3400, 0.04);
      if (v >= 12) brass(MUS, t, len * 0.9, [m - 12], 0.075);
      if (v >= 16) brass(MUS, t, len * 0.9, [m - 24], 0.06);
      if (v >= 14) choir(MUS, t, len * 0.95, [m], 0.045); }
    for (let e = 0; e < 8; e++) { const t = at(bar, e), v = ver(t), c = CH[bar];
      if (v >= 2 && v <= 8 && e % 2 === 0) { const f = mtof(ROOT[bar] + 12); let ph = 0; play(CHIP, t, E8 * 1.7, (s) => { ph += f / SR; return tri(ph) * Math.exp(-s * 3); }, { gain: 0.26 }); }
      if (v >= 4 && v <= 9) { square(CHIP, t, 0.11, c[e % c.length] + 24, 0.035, 0.125, 0.4); square(CHIP, t + 0.125, 0.11, c[(e + 1) % c.length] + 24, 0.03, 0.125, -0.4); }
      if (v >= 5 && v < 12) { hat(MUS, t, 0.05); if (e % 4 === 2) snare(MUS, t, 0.18); }
      if (v >= 7) bass(MUS, t, E8 * 0.9, ROOT[bar] + (ROOT[bar] < 31 ? 12 : 0) + (e % 4 === 3 ? 12 : 0), v < 13 ? 0.24 : 0.30);
      if (v >= 8) for (const h of [0, 0.125]) stac(MUS, t + h, c[(e + (h ? 1 : 0)) % c.length] + 12, v < 13 ? 0.10 : 0.12, h ? 0.4 : -0.4);
      if (v >= 12) { if ([3, 6, 7].includes(e)) taiko(MUS, t, 0.42, 92); hat(MUS, t, 0.05); hat(MUS, t + 0.125, 0.03, 0.02); if (e % 4 === 2) snare(MUS, t, 0.22); if (v >= 15) snare(MUS, t + (e % 2 ? 0.125 : 0), 0.09); } }
    for (const h of [0, 4]) { const t = at(bar, h), v = ver(t), c = CH[bar];
      if (v >= 8) pad(MUS, t, 1, c.map((m) => m + 12), 0.020 + 0.002 * (v - 8), 1000 + 140 * (v - 8), 0.08);
      if (v >= 10) brass(MUS, t, 0.35, [ROOT[bar] + 12, ROOT[bar] + 19], 0.08);
      if (v >= 13) choir(MUS, t, 1, c.map((m) => m + 12), 0.026 + 0.004 * (v - 13)); }
  }
  // 18,5 → 19,34 : la nuit ; puis la coupure de courant
  pad(MUS, 18.5, 0.84, [60, 64, 67, 72], 0.05, 2600, 0.05); choir(MUS, 18.5, 0.84, [60, 64, 67, 72], 0.045); brass(MUS, 18.5, 0.8, [36, 48, 55], 0.07); for (let i = 0; i < 7; i++) stac(MUS, 18.5 + i * 0.125, [60, 64, 67, 72][i % 4], 0.11, i % 2 ? 0.4 : -0.4);
  { let ph = 0; play(MUS, PL.DARK, 0.42, (t) => { ph += mtof(64) * 2 ** (-6 * t) / SR; return (saw(ph) * 0.5 + Math.sin(TAU * ph)) * Math.exp(-t * 4); }, { gain: 0.16 }); }
  // l'attente : un bourdon grave, des cordes qui tremblent et montent
  { const n = PL.BIG - 0.10 - PL.REVEAL; let a = 0, b = 0; const lp = svf(180, 0.8, 0); play(BIG, PL.REVEAL, n, (t) => { const u = t / n; a += mtof(28) / SR; b += mtof(28.12) / SR; lp.freq(140 + 900 * u * u); return lp(saw(a) + saw(b)) * sm(t / 0.5) * (0.45 + 0.75 * u); }, { gain: 0.16 }); }
  for (const [t, l, m, g] of [[20.0, 1.0, [76, 83], 0.022], [21.0, 0.75, [76, 79, 83], 0.034], [21.75, 0.65, [78, 81, 84, 87], 0.050]]) pad(BIG, t, l, m, g, 4200, 0.25);
  swell(BIG, 21.2, PL.BIG - 0.08 - 21.2, 0.13); { let ph = 0; const n = PL.BIG - 0.08 - 21.2; play(BIG, 21.2, n, (t) => { ph += mtof(52) * 2 ** (1.5 * t / n) / SR; return (saw(ph) * 0.4 + Math.sin(TAU * ph)) * (t / n) ** 1.6; }, { gain: 0.07 }); }
  // la finale : accords très larges, au ralenti, sous le tonnerre
  const S0 = PL.SHOCK; for (const [t, l, c, r, mel] of [[S0 + 0.05, 0.7, [52, 59, 64, 67], 28, 83], [PL.LINE1, 0.8, [55, 60, 64, 67], 24, 88], [PL.LINE2, 0.75, [55, 59, 62, 67], 31, 91], [25.65, 1.35, [57, 62, 66, 69], 26, 93]]) {
    pad(BIG, t, l, c.map((m) => m + 12), 0.055, 2800, 0.09); choir(BIG, t, l, [...c.map((m) => m + 12), mel], 0.06); brass(BIG, t, l * 0.95, [r + 12, r + 24, c[1], c[3]], 0.075); bass(BIG, t, l, r + 12, 0.34); pad(BIG, t, l, [mel], 0.055, 4200, 0.05); bell(BIG, t, mel + 12, 0.05, 0.2, 1.3); taiko(BIG, t, 0.45, 70); }
  swell(BIG, 25.7, PL.END - 25.7, 0.13);
}
// le tonnerre : le canal est long de plusieurs kilomètres, chaque morceau claque et arrive à son tour ; plus c'est loin, plus c'est grave
function thunder(b, t0, k, g) { // k : 0 (petit) → 1 (grand)
  const len = 0.75 + 3.0 * k, n = Math.round(26 + 90 * k);
  for (let i = 0; i < n; i++) { const u = rnd() ** (2.4 - 0.7 * k), t = t0 + u * len * 0.8, near = 1 - u, f = 260 + 5200 * near ** 2.2, lp = svf(f, 0.75, 0), d = 0.010 + 0.05 * u + 0.02 * rnd(), a = (0.25 + 0.75 * rnd()) * Math.exp(-u * 1.9) * (i < 5 ? 1.5 : 1); play(b, i < 4 ? t0 + i * 0.011 : t, d * 6, (s) => { const e = s < d * 0.15 ? s / (d * 0.15) : Math.exp(-(s - d * 0.15) / d); return Math.tanh(lp(wn()) * 2.2) * e; }, { gain: g * 0.42 * a, pan: (rnd() * 2 - 1) * 0.7 * u }); }
  const lp2 = svf(170, 0.8, 0), mid = svf(330, 0.9, 1); let r = 1, rt = 1, c = 0; play(b, t0, len * 1.25, (t) => { if (c++ % 2600 === 0) rt = 0.35 + 1.0 * rnd(); r += (rt - r) * 0.0006; const x = wn(); return (lp2(x) * 2.6 + mid(x) * 0.5) * r * Math.min(1, t / 0.03) * Math.exp(-t * (3.0 - 2.1 * k)); }, { gain: g * 0.8 });
  let ph = 0; play(b, t0, 0.6 + 0.7 * k, (t) => { ph += (34 + (80 + 50 * k) * Math.exp(-t * (15 - 7 * k))) / SR; return Math.tanh(Math.sin(TAU * ph) * 1.7) * Math.exp(-t * (5.5 - 2.8 * k)); }, { gain: g * 0.75 });
}
// l'arc électrique : un bourdonnement déchiré, plein d'étincelles
function arc(b, t0, len, g, f0 = 90, pan = 0, up = 0) { const hp = svf(1500, 0.8, 2), bp = svf(3200, 1.4, 1); let ph = 0, k = 0, a = 1; play(b, t0, len, (t) => { const u = t / len; ph += f0 * 2 ** (up * u) / SR; if (k++ % 180 === 0) a = rnd() < 0.55 ? 0.15 + rnd() : 0.05; const x = Math.tanh(saw(ph) * 2 + wn() * 1.3) * a; return (hp(x) * 0.6 + bp(x) * 0.8) * (up ? 1 : Math.exp(-u * 3.2)); }, { gain: g, pan }); }
function crackle(b, t0, len, n, g, p = 1.6) { for (let i = 0; i < n; i++) { const t = t0 + len * rnd() ** p, f = 2200 + 5200 * rnd(), bp = svf(f, 4, 1); play(b, t, 0.016, (s) => bp(wn()) * Math.exp(-s * 340), { gain: g * (0.3 + 0.7 * rnd()), pan: rnd() * 1.4 - 0.7 }); } }
function cues() {
  PL.T.forEach((l, i) => { const v = i + 1; INFO.cues.push({ T: l, type: 'éclair ' + v });
    // Pixel hurle juste avant, puis rebondit
    { let ph = 0; const chip = v < 6; play(SFX, l - 0.36, 0.30, (t) => { const u = t / 0.30, f = (chip ? 420 : 380) * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.25) * 0.5)) * (1 + 0.012 * Math.sin(TAU * 7 * t)); ph += f / SR; const x = chip ? ((ph % 1) < 0.5 ? 0.6 : -0.6) : Math.sin(TAU * ph) + 0.35 * Math.sin(TAU * 2 * ph) + 0.12 * Math.sin(TAU * 3 * ph); return x * Math.sin(Math.PI * u) ** 0.8; }, { gain: chip ? 0.05 : 0.055, pan: -0.35 }); }
    if (v <= 5) { let h = 0, k = 0, ph = 0; const hold = [40, 30, 22, 15, 11][i]; play(SFX, l, 0.5, (t) => { if (k++ % Math.round(hold * (1 + t * 6)) === 0) h = rnd() < 0.5 ? -1 : 1; ph += (1700 * Math.exp(-t * 17) + 70) / SR; return ((ph % 1) < 0.5 ? 0.6 : -0.6) * Math.exp(-t * 9) + h * 0.55 * Math.min(1, t / 0.03) * Math.exp(-t * 7); }, { gain: 0.34 + 0.01 * i }); }
    else if (v < 14) { const k = (v - 6) / 8; arc(SFX, l, 0.42 + 0.2 * k, 0.34, 110 - 4 * v); noiseHit(SFX, l, 0.10, 0.30, 7000, 900, 0.7); kick(SFX, l, 0.62, 120); if (v >= 8) crackle(SFX, l, 0.45, 14, 0.22); if (v >= 9) thunder(SFX, l + 0.01, 0.02 + 0.10 * k, 0.26 + 0.18 * k); }
    else { const k = (v - 14) / 5; { const hp = svf(2600, 0.7, 2); play(SFX, l, 0.07, (t) => hp(wn()) * Math.exp(-t * 60), { gain: 0.55 }); } arc(SFX, l, 0.35, 0.22, 60); crackle(SFX, l, 0.35, 22, 0.28, 1.2); thunder(SFX, l + 0.015, 0.16 + 0.16 * k, 0.60 + 0.12 * k); if (v >= 18) crackle(SFX, l + 0.1, 0.8, 34, 0.20); }
  });
  // la pluie : elle tombe dès la version 15 ; quand le temps ralentit, elle s'étire vers le grave, puis il ne reste que des gouttes
  { const t0 = PL.T[14], n = PL.SLOW + 0.65 - t0, a = svf(5200, 0.6, 1), h = svf(1100, 0.6, 1), top = svf(9000, 0.7, 0); play(SFX, t0, n, (t) => { const T = t0 + t, sl = sm((T - PL.SLOW) / 0.6), x = wn(); top.freq(9000 * 2 ** (-5 * sl)); return top(a(x) * 0.8 + h(x) * 0.5) * sm(t / 0.4) * (1 - sl) ** 0.5 * (T > PL.DARK && T < PL.REVEAL + 0.3 ? 0.55 : 1); }, { gain: 0.085 }); }
  const drop = (t0, f, g, pan) => { let ph = 0; play(BIG, t0, 0.35, (t) => { ph += f * (1 + 0.7 * t / 0.05 * Math.exp(-t * 30)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 16); }, { gain: g, pan }); };
  { let ph = 0; play(BIG, PL.SLOW, 0.8, (t) => { ph += 520 * 2 ** (-4.5 * t) / SR; return (Math.sin(TAU * ph) + 0.4 * saw(ph)) * Math.sin(Math.PI * t / 0.8) ** 0.7; }, { gain: 0.12 }); } // le temps ralentit
  for (const [t, f, p] of [[21.3, 900, -0.5], [21.52, 1240, 0.4], [21.84, 760, 0.1], [22.08, 1500, -0.3], [23.9, 880, 0.5], [24.5, 1180, -0.5], [25.2, 990, 0.3], [25.8, 1320, -0.1]]) drop(t, f, 0.045, p);
  // l'orage au loin, avant la foudre
  for (const [t, g] of [[19.78, 0.30], [20.2, 0.22], [20.6, 0.30], [21.1, 0.20]]) { const lp = svf(130, 0.8, 0); let r = 1, rt = 1, c = 0; play(BIG, t, 1.3, (s) => { if (c++ % 3000 === 0) rt = 0.4 + rnd(); r += (rt - r) * 0.0005; return lp(wn()) * 2.4 * r * Math.sin(Math.PI * Math.min(1, s / 1.3) ** 0.45); }, { gain: g }); }
  { let ph = 0; play(SFX, 20.4, 0.24, (t) => { ph += (480 + 900 * t) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.24); }, { gain: 0.07 }); } // « hm ? »
  // le traceur descend : grésillement qui se resserre, pas à pas
  { const n = PL.BIG - 0.09 - PL.LEADER; arc(BIG, PL.LEADER, n, 0.10, 55, 0, 2.2); for (let i = 0; i < 90; i++) { const u = (i / 90) ** 0.62, t = PL.LEADER + 0.08 + u * (n - 0.1), bp = svf(2400 + 4600 * rnd(), 3.5, 1); play(BIG, t, 0.02, (s) => bp(wn()) * Math.exp(-s * 260), { gain: 0.07 + 0.22 * u, pan: rnd() * 1.2 - 0.6 }); } let ph = 0; play(BIG, 21.45, PL.BIG - 0.09 - 21.45, (t) => { ph += (2400 + 1900 * t) / SR; return Math.sin(TAU * ph) * sm(t / 0.5) * (0.7 + 0.3 * Math.sin(TAU * 31 * t)); }, { gain: 0.022 }); }
  // la lumière d'abord : un claquement sec, l'air qui se retire, un sifflement dans les oreilles
  { const hp = svf(1800, 0.7, 2); play(BIG, PL.BIG, 0.12, (t) => hp(wn()) * Math.exp(-t * 45), { gain: 0.75 }); let ph = 0; play(BIG, PL.BIG, 0.75, (t) => { ph += (32 + 70 * Math.exp(-t * 14)) / SR; return Math.tanh(Math.sin(TAU * ph) * 2.2) * Math.exp(-t * 3.6); }, { gain: 0.5 }); let q = 0; play(BIG, PL.BIG + 0.02, 1.3, (t) => { q += 3950 / SR; return Math.sin(TAU * q) * Math.exp(-t * 2.4); }, { gain: 0.03 }); arc(BIG, PL.BIG, 0.6, 0.20, 50); crackle(BIG, PL.BIG, 0.7, 40, 0.24, 1); }
  { const n = PL.SHOCK - PL.BIG - 0.02, bp = svf(400, 1.3, 1); play(BIG, PL.BIG + 0.02, n, (t) => { const u = t / n; bp.freq(260 * 2 ** (4 * u)); return bp(wn()) * u ** 2.6; }, { gain: 0.34 }); }
  // LE TONNERRE
  thunder(BIG, PL.SHOCK, 1, 1.0); thunder(BIG, PL.SHOCK + 0.06, 0.55, 0.45); boom(BIG, PL.SHOCK, 0.5); noiseHit(BIG, PL.SHOCK, 0.9, 0.30, 7000, 260, 0.6); INFO.cues.push({ T: PL.SHOCK, type: 'LE TONNERRE' });
  // les éclairs qui rampent sous les nuages
  for (const [t, p] of [[23.45, 0.5], [24.0, -0.5], [25.1, 0]]) { arc(BIG, t, 0.9, 0.09, 70, p); crackle(BIG, t, 1.1, 46, 0.17, 1); }
  for (const [t, g] of [[24.75, 0.26], [25.6, 0.22]]) thunder(BIG, t, 0.35, g);
  // la dernière salve, puis le blanc
  [0, 0.07, 0.15, 0.22, 0.28].forEach((d, i) => { const t = PL.LAST + d, hp = svf(2200, 0.7, 2); play(BIG, t, 0.08, (s) => hp(wn()) * Math.exp(-s * 55), { gain: 0.5, pan: [0.5, -0.5, 0.7, -0.3, 0.3][i] }); thunder(BIG, t + 0.01, 0.30, 0.42); INFO.cues.push({ T: t, type: 'salve' }); });
  { const n = PL.END - PL.LAST, bp = svf(500, 0.7, 1); play(BIG, PL.LAST, n, (t) => { bp.freq(500 * 2 ** (3.4 * t / n)); return bp(wn()) * (t / n) ** 1.4; }, { gain: 0.40 }); let ph = 0; play(BIG, PL.LAST, n, (t) => { ph += 880 * 2 ** (1.6 * t / n) / SR; return Math.sin(TAU * ph) * (t / n) ** 2; }, { gain: 0.05 }); }
  // retour à la console : le blanc se casse en carrés
  [81, 76, 72, 69].forEach((m, i) => square(CHIP, PL.END + i * 0.067, 0.07, m, 0.10)); square(CHIP, PL.END + 0.36, 0.12, 76, 0.08);
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.24, 1.15); reverb(SFX, 0.15, 1.15); reverb(BIG, 0.22, 1.6);
  const out = bus(); for (let i = 0; i < N; i++) { const t = i / SR; let d = 1; for (const l of PL.T) { const s = t - l; if (s >= 0 && s < 0.6) d = Math.min(d, 1 - 0.45 * Math.exp(-s * 7)); } if (t > PL.DARK) d *= 1 - 0.95 * sm((t - PL.DARK - 0.30) / 0.15); if (t > PL.END) d = 1; // la musique s'efface sous chaque éclair, et se coupe avant la finale
    const w = t > PL.DARK && t < PL.SLOW ? 0.75 : 1, e = t > PL.END ? Math.exp(-(t - PL.END) * 16) : 1, gap = t > PL.BIG - 0.09 && t < PL.BIG ? 0.12 : 1; const early = 1.55 - 0.55 * sm((t - 5) / 2); out.l[i] = CHIP.l[i] * early + MUS.l[i] * d + SFX.l[i] * w * e + BIG.l[i] * e * gap; out.r[i] = CHIP.r[i] * early + MUS.r[i] * d + SFX.r[i] * w * e + BIG.r[i] * e * gap; }
  for (let i = N - 600; i < N; i++) { const g = (N - i) / 600; out.l[i] *= g; out.r[i] *= g; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0), h = svf(38, 0.7, 2), lo = svf(105, 0.6, 0); for (let i = 0; i < N; i++) { const x = h(b(a(ch[i]))); ch[i] = x - 0.38 * lo(x); } } // un peu moins de graves : beaucoup écoutent sur un téléphone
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
