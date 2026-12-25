// La bande-son du clip « Every bomb, Opus 5.6 makes the boom more real. », écrite en code : aucun son extérieur.
// Chaque BOUM tombe sur un temps (120 BPM, un par seconde) et grandit avec l'image : souffle de console, tambour, puis vraie détonation.
// La grande : la mèche s'éteint, silence, la lumière d'abord (sourde), le BOUM quand le souffle arrive.
// Outils et instruments repris de every-hit/clip/sound.mjs.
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
let seed = 1224;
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

// ── la musique ── la mineur ; une couche de plus par explosion : bips, basse, batterie, cordes, tambours, cuivres, chœur
const at = (bar, e = 0) => T0 + bar * BAR + e * E8;
const ver = (t) => { let n = 0; for (const l of PL.T) if (t >= l - 1e-4) n++; return Math.max(1, n); };
//            la m             fa               do               sol              la m             fa               ré m             mi               la m
const CH = [[57, 60, 64], [53, 57, 60, 65], [52, 55, 60, 64], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65], [50, 57, 62, 65], [52, 56, 59, 64], [57, 60, 64, 69]];
const ROOT = [33, 29, 36, 31, 33, 29, 38, 28, 33];
// le thème : deux notes qui montent après chaque BOUM, comme une bombe qu'on renvoie
const TH = [
  [[1, 76, 1], [2, 81, 2], [5, 79, 1], [6, 76, 2]], [[1, 77, 1], [2, 81, 2], [5, 79, 1], [6, 77, 2]],
  [[1, 76, 1], [2, 79, 2], [5, 84, 1], [6, 79, 2]], [[1, 79, 1], [2, 83, 2], [5, 86, 1], [6, 83, 2]],
  [[1, 81, 1], [2, 88, 2], [5, 86, 1], [6, 84, 2]], [[1, 84, 1], [2, 89, 2], [5, 88, 1], [6, 84, 2]],
  [[1, 86, 1], [2, 89, 2], [5, 88, 1], [6, 86, 2]], [[1, 83, 1], [2, 88, 2], [4, 92, 1], [5, 91, 1], [6, 88, 2]],
  [[0, 81, 1], [1, 84, 1], [2, 88, 2], [4, 89, 1], [5, 88, 1], [6, 84, 1], [7, 88, 1]]];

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
      if (v >= 12) { if ([3, 6, 7].includes(e)) taiko(MUS, t, 0.42, 92); hat(MUS, t, 0.05); hat(MUS, t + 0.125, 0.03, 0.02); if (e % 4 === 2) snare(MUS, t, 0.22); if (v >= 15) snare(MUS, t + (e % 2 ? 0.125 : 0), 0.09); }
      if (v >= 9 && e % 2) jingle(MUS, t, 0.05, e % 4 === 1 ? 0.4 : -0.4); }
    for (const h of [0, 4]) { const t = at(bar, h), v = ver(t), c = CH[bar];
      if (v >= 8) pad(MUS, t, 1, c.map((m) => m + 12), 0.020 + 0.002 * (v - 8), 1000 + 140 * (v - 8), 0.08);
      if (v >= 10) brass(MUS, t, 0.35, [ROOT[bar] + 12, ROOT[bar] + 19], 0.08);
      if (v >= 13) choir(MUS, t, 1, c.map((m) => m + 12), 0.026 + 0.004 * (v - 13)); }
  }
  // 18,5 → 20,85 : la nuit tombe ; la dernière bombe file sur la glace, tout monte puis se tait d'un coup
  pad(MUS, 18.5, 1, [65, 69, 72, 77], 0.05, 2600, 0.05); choir(MUS, 18.5, 1, [65, 69, 72, 77], 0.045); brass(MUS, 18.5, 0.9, [41, 53, 60], 0.07); for (let i = 0; i < 8; i++) stac(MUS, 18.5 + i * 0.125, [65, 69, 72, 77][i % 4], 0.11, i % 2 ? 0.4 : -0.4);
  pad(MUS, 19.5, 1.35, [64, 68, 71, 76], 0.045, 3000, 0.1); for (let i = 0; i < 11; i++) stac(MUS, 19.5 + i * 0.125, [64, 68, 71, 76, 80, 83][i % 6], 0.05 + i * 0.007, i % 2 ? 0.4 : -0.4);
  swell(MUS, 19.45, PL.STOP - 19.45, 0.16); { let ph = 0; const n = PL.STOP - 19.6; play(MUS, 19.6, n, (t) => { ph += mtof(64) * 2 ** (1.0 * t / n) / SR; return (saw(ph) * 0.4 + Math.sin(TAU * ph)) * (t / n) ** 1.5; }, { gain: 0.055 }); }
  // la grande : accords très larges, au ralenti, sous la détonation
  const S0 = PL.SHOCK; for (const [t, l, c, r, mel] of [[S0 + 0.1, 1.2, [57, 60, 64, 69], 33, 81], [PL.LINE1, 0.8, [53, 60, 65, 69], 29, 84], [PL.LINE2, 0.95, [55, 62, 67, 71], 31, 86], [25.5, 1.6, [57, 64, 69, 73], 33, 88]]) {
    pad(BIG, t, l, c.map((m) => m + 12), 0.055, 2800, 0.09); choir(BIG, t, l, [...c.map((m) => m + 12), mel], 0.06); brass(BIG, t, l * 0.95, [r + 12, r + 24, c[1], c[3]], 0.075); bass(BIG, t, l, r + (r < 31 ? 12 : 0), 0.34); pad(BIG, t, l, [mel], 0.055, 4200, 0.05); bell(BIG, t, mel + 12, 0.05, 0.2, 1.3); taiko(BIG, t, 0.45, 70); }
  swell(BIG, 25.6, PL.END - 25.6, 0.13);
}
// une détonation : le claquement, le souffle saturé, le coup grave, le grondement qui roule, les débris
function blast(b, t0, k, g) { // k : 0 (petite) → 1 (grande)
  const hp = svf(1700, 0.7, 2), lp = svf(3000, 0.8, 0), lp2 = svf(240, 0.7, 0), mid = svf(420, 1.1, 1), len = 0.7 + 2.6 * k; let ph = 0, r = 0, q = 0;
  play(b, t0, 0.14, (t) => hp(wn()) * Math.exp(-t * 48), { gain: g * 0.75 });
  play(b, t0, len, (t) => { lp.freq(220 + (2600 + 2600 * k) * Math.exp(-t * (9 - 5 * k))); if (q++ % 700 === 0) r = 0.75 + 0.5 * rnd(); const n = wn(); return Math.tanh((lp(n) * 1.9 + mid(n) * 1.3) * 1.5) * Math.exp(-t * (6.0 - 4.2 * k)) * (t > 0.12 ? 0.75 + 0.25 * r : 1); }, { gain: g * 0.62 });
  play(b, t0, 0.55 + 0.6 * k, (t) => { ph += (36 + (95 + 40 * k) * Math.exp(-t * (16 - 8 * k))) / SR; return Math.tanh(Math.sin(TAU * ph) * 1.6) * Math.exp(-t * (5.5 - 3 * k)); }, { gain: g * 0.85 });
  play(b, t0 + 0.05, len * 1.1, (t) => lp2(wn()) * 1.8 * Math.exp(-t * (3.4 - 2.4 * k)) * (0.7 + 0.3 * Math.sin(TAU * 6.3 * t + 3 * Math.sin(TAU * 1.7 * t))), { gain: g * 0.55 });
}
function crackle(b, t0, len, n, g) { for (let i = 0; i < n; i++) { const t = t0 + len * rnd() ** 1.6, f = 1800 + 4200 * rnd(), bp = svf(f, 5, 1); play(b, t, 0.022, (s) => bp(wn()) * Math.exp(-s * 260), { gain: g * (0.3 + 0.7 * rnd()), pan: rnd() * 1.4 - 0.7 }); } }
function cues() {
  // les têtes de Pixel : bip de console, puis « toc » de fonte
  [...PL.HITS].forEach((h) => { const t = h.c % DUR, v = h.k > 20 ? 1 : h.k; if (h.k === 21) return; if (v < 6) { let ph = 0; play(SFX, t, 0.12, (s) => { ph += (420 + 2600 * s) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-s * 16); }, { gain: 0.10 }); } else { const f = 520 - 9 * v; let ph = 0; play(SFX, t, 0.22, (s) => { ph += f * (1 + 0.5 * Math.exp(-s * 70)) / SR; return (Math.sin(TAU * ph) + 0.45 * Math.sin(TAU * ph * 2.76) * Math.exp(-s * 26) + 0.3 * Math.sin(TAU * ph * 5.4) * Math.exp(-s * 50)) * Math.exp(-s * 19); }, { gain: 0.24 }); const n = svf(2600, 1, 1); play(SFX, t, 0.03, (s) => n(wn()) * Math.exp(-s * 160), { gain: 0.35 }); }
    if (v >= 8) noiseHit(SFX, t + 0.02, 0.36, 0.05, 700, 2400, 1.6); INFO.cues.push({ T: t, type: 'tete' }); });
  // les BOUMS, de plus en plus vrais
  PL.T.forEach((l, i) => { const v = i + 1; INFO.cues.push({ T: l, type: 'boum ' + v });
    if (v <= 5) { let h = 0, k = 0, ph = 0; const hold = [44, 34, 26, 18, 13][i], d = [16, 13, 10, 8, 7][i]; play(SFX, l, 0.45, (t) => { if (k++ % Math.round(hold * (1 + t * 5)) === 0) h = rnd() < 0.5 ? -1 : 1; ph += (170 * Math.exp(-t * 14) + 45) / SR; return (h * 0.55 + ((ph % 1) < 0.5 ? 0.5 : -0.5)) * Math.exp(-t * d); }, { gain: 0.36 + 0.01 * i }); }
    else if (v < 14) { const k = (v - 6) / 8; kick(SFX, l, 0.75, 130); tom(SFX, l, 0.35, 95); noiseHit(SFX, l, 0.3 + 0.35 * k, 0.28 + 0.12 * k, 2600, 160, 0.7); if (v >= 10) blast(SFX, l, 0.05 + 0.10 * k, 0.28 + 0.12 * k); if (v >= 8) for (let j = 0; j < 7; j++) stac(SFX, l + 0.22 + 0.08 * j + 0.05 * rnd(), 60 + Math.floor(rnd() * 20), 0.05, rnd() * 1.2 - 0.6); }
    else { const k = (v - 14) / 5; blast(SFX, l, 0.16 + 0.16 * k, 0.62 + 0.10 * k); crackle(SFX, l + 0.12, 0.8, v >= 18 ? 46 : 16, v >= 18 ? 0.30 : 0.16); if (v >= 16) noiseHit(SFX, l + 0.02, 0.32, 0.22, 5200, 300, 1.1); if (v >= 17) for (let j = 0; j < 5; j++) { const f = 900 + 1500 * rnd(); let ph = 0; play(SFX, l + 0.10 + 0.55 * rnd(), 0.12, (t) => { ph += f * (1 + 1.6 * Math.exp(-t * 60)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 34); }, { gain: 0.05, pan: rnd() * 1.4 - 0.7 }); } } // la glace qui chante
  });
  // la dernière bombe : elle retombe sur la glace, glisse, la mèche grésille… puis s'éteint
  const ping = (t0, f, g, d = 9) => { let ph = 0; play(SFX, t0, 0.6, (t) => { ph += f * (1 + 2.2 * Math.exp(-t * 34)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * d); }, { gain: g }); };
  ping(PL.LAND, 520, 0.20); ping(PL.LAND + 0.13, 610, 0.12); ping(PL.LAND + 0.24, 660, 0.07); { const bp = svf(5200, 1.2, 1), n = PL.STOP - 19.6; let k = 0, a = 1; play(SFX, 19.6, n, (t) => { if (k++ % 260 === 0) a = 0.4 + rnd(); return bp(wn()) * a * (0.6 + 0.4 * t / n); }, { gain: 0.07 }); }
  { let ph = 0; play(SFX, PL.STOP, 0.35, (t) => { ph += (900 * Math.exp(-t * 9) + 80) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 11); }, { gain: 0.10 }); } // pfft
  { let ph = 0; play(SFX, 21.02, 0.24, (t) => { ph += (480 + 900 * t) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.24); }, { gain: 0.07 }); } // « hm ? »
  // la lumière arrive d'abord : un coup sourd par le sol, l'air qui se retire
  { let ph = 0; play(BIG, PL.BIG, 0.9, (t) => { ph += (34 + 60 * Math.exp(-t * 12)) / SR; return Math.tanh(Math.sin(TAU * ph) * 2.2) * Math.exp(-t * 3.2); }, { gain: 0.5 }); const lp = svf(300, 0.8, 0); play(BIG, PL.BIG, 0.9, (t) => { lp.freq(260 + 1500 * (t / 0.9) ** 3); return lp(wn()) * (0.35 + 0.9 * (t / 0.9) ** 2.5); }, { gain: 0.55 }); }
  { const n = PL.SHOCK - PL.BIG - 0.02, bp = svf(400, 1.3, 1); play(BIG, PL.BIG + 0.02, n, (t) => { const u = t / n; bp.freq(300 * 2 ** (4 * u)); return bp(wn()) * u ** 2.4; }, { gain: 0.40 }); }
  // LE BOUM
  blast(BIG, PL.SHOCK, 1, 0.95); blast(BIG, PL.SHOCK + 0.05, 0.6, 0.5); boom(BIG, PL.SHOCK, 0.55); noiseHit(BIG, PL.SHOCK, 1.3, 0.38, 7000, 260, 0.6); crackle(BIG, PL.SHOCK + 0.25, 3.4, 170, 0.26); INFO.cues.push({ T: PL.SHOCK, type: 'LE BOUM' });
  { const a = svf(700, 0.6, 1); play(BIG, PL.SHOCK + 0.1, 3.2, (t) => { a.freq(500 + 500 * Math.sin(t * 5) * Math.exp(-t)); return a(wn()) * Math.exp(-t * 0.9); }, { gain: 0.16 }); } // la neige qui file
  for (const [t, g] of [[23.35, 0.30], [24.1, 0.20], [25.0, 0.13]]) { const lp = svf(260, 0.7, 0); play(BIG, t, 1.4, (s) => lp(wn()) * Math.sin(Math.PI * Math.min(1, s / 1.4) ** 0.5) * 1.6, { gain: g }); } // l'écho des montagnes
  for (let i = 0; i < 9; i++) ping(23.0 + 3.0 * rnd(), 700 + 1700 * rnd(), 0.022, 12);
  { const n = PL.END - 26.1, bp = svf(500, 0.7, 1); play(BIG, 26.1, n + 0.12, (t) => { bp.freq(350 + 1500 * (t / n) ** 2); return bp(wn()) * Math.min(1, t / n) ** 1.6; }, { gain: 0.42 }); } // le nuage de neige avale tout
  // retour à la console
  square(CHIP, PL.END + 0.10, 0.10, 69, 0.09); square(CHIP, PL.END + 0.22, 0.10, 76, 0.09); { let ph = 0; play(CHIP, PL.END + 0.30, 0.28, (t) => { ph += (1500 - 3600 * t) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * 0.6; }, { gain: 0.05 }); }
  // le vent
  const amb = (t0, t1, f, q, g) => { const a = svf(f, q, 1), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / 0.5) * sm((n - t) / 0.1) * (0.75 + 0.25 * Math.sin(TAU * 0.35 * t)), { gain: g }); };
  amb(PL.T[8], PL.BIG, 520, 0.7, 0.05); amb(PL.T[12], PL.BIG, 900, 1.6, 0.025);
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.24, 1.15); reverb(SFX, 0.13, 1.05); reverb(BIG, 0.20, 1.5);
  const out = bus(); for (let i = 0; i < N; i++) { const t = i / SR; let d = 1; for (const l of PL.T) { const s = t - l; if (s >= 0 && s < 0.6) d = Math.min(d, 1 - 0.45 * Math.exp(-s * 7)); } if (t > PL.STOP) d *= 1 - 0.92 * sm((t - PL.STOP) / 0.12); if (t > PL.END) d = 1; // la musique s'efface sous chaque BOUM, et se tait avant le grand
    const w = t > PL.STOP + 0.1 && t < PL.BIG ? 0.6 : 1, e = t > PL.END ? Math.exp(-(t - PL.END) * 16) : 1; const early = 1.55 - 0.55 * sm((t - 5) / 2); out.l[i] = CHIP.l[i] * early + MUS.l[i] * d + SFX.l[i] * w * (t > PL.END ? e : 1) + BIG.l[i] * e; out.r[i] = CHIP.r[i] * early + MUS.r[i] * d + SFX.r[i] * w * (t > PL.END ? e : 1) + BIG.r[i] * e; }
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
