// La bande-son du clip « Every hit, Opus 5.6 makes this boss scarier. », écrite en code : aucun son extérieur.
// La musique grandit avec le boss : le thème commence en bips d'un bit et gagne une couche à chaque coup
// (basse, batterie, cordes, tambours, cuivres, chœur…), puis le noir (18,5 s), l'éclair et tout l'orchestre (19,5 s), et le cube gris qui retombe.
// Outils et instruments repris de every-jump/clip/sound.mjs.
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
const BAR = 2, E8 = 0.25, T0 = 0.5; // 120 BPM ; la mesure 0 commence au premier atterrissage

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

// ── la musique ── ré mineur ; un coup de Pixel = une couche de plus : bips, basse, batterie, cordes, tambours, cuivres, chœur
const at = (bar, e = 0) => T0 + bar * BAR + e * E8;
const ver = (t) => { if (t >= PL.END) return 1; let n = 1; for (const l of PL.L) if (t >= l - 1e-4) n++; return n; };
//            ré m              si b              fa               do                ré m              si b              sol m             la              ré m → la
const CH = [[50, 53, 57], [46, 50, 53, 58], [45, 48, 53, 57], [48, 52, 55, 60], [50, 53, 57, 62], [46, 50, 53, 58], [43, 50, 55, 58], [45, 49, 52, 57], [45, 49, 52, 55]];
const ROOT = [38, 34, 29, 36, 38, 34, 31, 33, 33];
const TH = [
  [[0, 74, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 69, 2]], [[0, 70, 2], [2, 74, 1], [3, 72, 1], [4, 70, 2], [6, 74, 2]],
  [[0, 77, 2], [2, 81, 1], [3, 79, 1], [4, 77, 2], [6, 72, 2]], [[0, 76, 2], [2, 79, 2], [4, 84, 2], [6, 79, 2]],
  [[0, 81, 3], [3, 79, 1], [4, 77, 2], [6, 74, 2]], [[0, 82, 3], [3, 81, 1], [4, 77, 2], [6, 74, 2]],
  [[0, 79, 2], [2, 82, 2], [4, 86, 3], [7, 84, 1]], [[0, 85, 2], [2, 81, 2], [4, 88, 2], [6, 85, 2]],
  [[0, 81, 1], [1, 82, 1], [2, 85, 1], [3, 86, 1], [4, 88, 1], [5, 89, 1], [6, 91, 1], [7, 93, 1]]];
function square(b, t0, len, m, g, duty = 0.5, pan = 0) { const f = mtof(m), lp = svf(7000, 0.7, 0); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return lp((ph % 1) < duty ? 1 : -1) * Math.exp(-t * 2.2); }, { gain: g, pan }); }
function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }
function stac(b, t0, m, g, pan = 0) { pluck(b, t0, m, g, pan, 0.16); pad(b, t0, 0.06, [m], g * 0.5, 2600, 0.012); } // cordes piquées
function brass(b, t0, len, ms, g = 0.09) { // cuivres : scies dont le filtre s'ouvre avec l'attaque
  ms.forEach((m, k) => { const lp = svf(400, 0.9, 0), ph = [rnd(), rnd()]; play(b, t0, len + 0.25, (t) => { let v = 0; for (let d = 0; d < 2; d++) { ph[d] += mtof(m) * (1 + (d - 0.5) * 0.006) / SR; v += saw(ph[d]); } lp.freq(350 + 2300 * Math.min(1, t / 0.07) * Math.exp(-t * 0.9)); return Math.tanh(lp(v * 0.6) * 1.4) * adsr(t, len, 0.03, 0.2); }, { gain: g, pan: (k / Math.max(1, ms.length - 1) - 0.5) * 0.6 }); }); }
function taiko(b, t0, g = 0.5, f0 = 78) { let ph = 0; const lp = svf(900, 0.8, 0); play(b, t0, 0.9, (t) => { ph += TAU * f0 * (1 + 0.7 * Math.exp(-t * 28)) / SR; return Math.sin(ph) * env(t, 0.002, 0.24) + lp(wn()) * env(t, 0.001, 0.035) * 0.9; }, { gain: g }); }
// le rugissement : une gorge (scie grave qui râle) à travers des formants qui descendent, plus un souffle
function roar(b, t0, len, g, f0) { const f1 = svf(500, 3, 1), f2 = svf(1100, 4, 1), f3 = svf(2300, 3, 1), ns = svf(1400, 0.8, 1); let ph = 0, r = 0, k = 0; play(b, t0, len, (t) => { const u = t / len, e = Math.min(1, t / 0.07) * Math.pow(1 - u, 0.8); if (k++ % 90 === 0) r = wn(); const f = f0 * (1.25 - 0.55 * u) * (1 + 0.10 * r); ph += f / SR; f1.freq(620 - 260 * u); f2.freq(1350 - 550 * u); f3.freq(2600 - 900 * u); const am = 0.6 + 0.4 * Math.sin(TAU * (27 + 9 * r) * t), x = saw(ph) + 0.6 * saw(ph * 0.503) + 0.5 * wn(); return Math.tanh((f1(x) * 1.5 + f2(x) + 0.5 * f3(x)) * 1.6) * am * e + ns(wn()) * 0.35 * e; }, { gain: g }); }
function noiseHit(b, t0, len, g, f0, f1, q = 0.9, pan = 0) { const bp = svf(f0, q, 1); play(b, t0, len, (t) => { bp.freq(f0 * Math.pow(f1 / f0, t / len)); return bp(wn()) * Math.sin(Math.PI * Math.min(1, t / len) ** 0.5); }, { gain: g, pan }); }

const CHIP = bus(), MUS = bus(), SFX = bus();
function music() {
  square(CHIP, 0.0, 0.2, 69, 0.13); square(CHIP, 0.25, 0.2, 73, 0.13);
  for (let bar = 0; bar < 9; bar++) {
    for (const [e, m, d] of TH[bar]) { const t = at(bar, e), v = ver(t), len = d * E8;
      if (v <= 8) square(CHIP, t, len * 0.92, m, v <= 5 ? 0.12 : 0.06, v >= 4 ? 0.25 : 0.5);
      if (v >= 6 && v < 12) bell(MUS, t, m, 0.08, 0.15, 0.6);
      if (v >= 8) pad(MUS, t, len * 0.95, [m], 0.045, 3400, 0.04);
      if (v >= 12) brass(MUS, t, len * 0.9, [m - 12], 0.075);
      if (v >= 16) brass(MUS, t, len * 0.9, [m - 24], 0.07);
      if (v >= 14) choir(MUS, t, len * 0.95, [m], 0.045); }
    for (let e = 0; e < 8; e++) { const t = at(bar, e), v = ver(t), c = CH[bar];
      if (v >= 3 && v <= 8 && e % 2 === 0) { const f = mtof(ROOT[bar] + 12); let ph = 0; play(CHIP, t, E8 * 1.7, (s) => { ph += f / SR; return tri(ph) * Math.exp(-s * 3); }, { gain: 0.26 }); }
      if (v >= 4 && v <= 8) { square(CHIP, t, 0.11, c[e % c.length] + 24, 0.035, 0.125, 0.4); square(CHIP, t + 0.125, 0.11, c[(e + 1) % c.length] + 24, 0.03, 0.125, -0.4); }
      if (v >= 5 && v < 12) { hat(MUS, t, 0.05); if (e % 4 === 0) kick(MUS, t, 0.45, 95); if (e % 4 === 2) snare(MUS, t, 0.17); }
      if (v >= 7) bass(MUS, t, E8 * 0.9, ROOT[bar] + (e % 4 === 3 ? 12 : 0), v < 13 ? 0.26 : 0.32);
      if (v >= 8) for (const h of [0, 0.125]) stac(MUS, t + h, c[(e + (h ? 1 : 0)) % c.length] + 12, v < 13 ? 0.10 : 0.12, h ? 0.4 : -0.4);
      if (v >= 12) { if ([0, 3, 4, 6].includes(e)) taiko(MUS, t, e % 4 ? 0.42 : 0.62, e % 4 ? 92 : 74); hat(MUS, t, 0.05); hat(MUS, t + 0.125, 0.03, 0.02); if (v >= 15) { snare(MUS, t + (e % 2 ? 0.125 : 0), 0.10); if (e % 4 === 2) snare(MUS, t, 0.24); } }
    }
    for (const h of [0, 4]) { const t = at(bar, h), v = ver(t), c = CH[bar];
      if (v >= 8) pad(MUS, t, 1, c.map((m) => m + 12), 0.020 + 0.002 * (v - 8), 1000 + 140 * (v - 8), 0.08);
      if (v >= 10) brass(MUS, t, 0.35, [ROOT[bar] + 12, ROOT[bar] + 19], 0.08);
      if (v >= 13) choir(MUS, t, 1, c.map((m) => m + 12), 0.026 + 0.004 * (v - 13)); }
  }
  swell(MUS, 16.5, 2, 0.17); for (let i = 0; i < 16; i++) taiko(MUS, 17.5 + i / 16, 0.14 + i * 0.022, 70 + i * 3);
  // le noir : un grondement, deux battements de cœur
  { let ph = 0; play(MUS, PL.DARK, 1.0, (t) => { ph += mtof(26) / SR; return (Math.sin(TAU * ph) + 0.3 * saw(ph)) * Math.min(1, t * 4); }, { gain: 0.16 }); } pad(MUS, PL.DARK, 0.9, [62, 63, 68], 0.018, 1500, 0.4);
  for (const t of [18.82, 18.98, 19.24]) kick(MUS, t, 0.55, 58);
  // la forme finale : tout l'orchestre
  boom(MUS, PL.ROAR, 0.9);
  for (const [t, l, c, r, mel] of [[19.5, 1, [50, 57, 62, 65], 26, [[0, 86, 0.75], [0.75, 84, 0.25]]], [20.5, 1, [46, 53, 58, 62], 34, [[0, 82, 0.75], [0.75, 81, 0.25]]], [21.5, 1, [45, 52, 57, 61], 33, [[0, 81, 0.5], [0.5, 85, 0.5]]]]) {
    pad(MUS, t, l, c.map((m) => m + 12), 0.05, 3000, 0.04); choir(MUS, t, l, [...c.map((m) => m + 12), c[1] + 24], 0.055); brass(MUS, t, l * 0.95, [r + 12, r + 24, ...c.slice(1)], 0.075); bass(MUS, t, l * 0.97, r + (r < 30 ? 12 : 0), 0.4);
    for (const [o, m, d] of mel) { brass(MUS, t + o, d * 0.95, [m - 12], 0.10); pad(MUS, t + o, d * 0.95, [m], 0.06, 4000, 0.03); choir(MUS, t + o, d * 0.95, [m], 0.05); }
    for (let i = 0; i < 8; i++) { stac(MUS, t + i * 0.125, c[i % 4] + 24, 0.11, i % 2 ? 0.4 : -0.4); if (i % 2 === 0) taiko(MUS, t + i * 0.125, i % 4 ? 0.4 : 0.65, i % 4 ? 92 : 70); } }
  for (let i = 0; i < 14; i++) taiko(MUS, 21.7 + i * 0.056, 0.10 + i * 0.03, 72 + i * 4);
}
function cues() {
  PL.L.forEach((l, k) => { // le coup : un claquement, un choc sourd, l'onde qui s'ouvre ; puis le boss répond, de plus en plus grave
    const v = k + 2, go = l - (k ? PL.AIR : 0.5);
    if (v < 7) { let ph = 0; play(SFX, Math.max(0, go), 0.16, (t) => { ph += (300 + 2600 * t) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-t * 9); }, { gain: 0.05 }); } else noiseHit(SFX, go, 0.3, 0.12, 500, 2200, 1.4);
    kick(SFX, l, 0.62, 150 - k * 2.5); { const hp = svf(1800, 0.8, 1); play(SFX, l, 0.09, (t) => hp(wn()) * Math.exp(-t * 55), { gain: 0.55 }); } noiseHit(SFX, l + 0.01, 0.55, 0.13, 350, 6500);
    if (v < 7) for (let i = 0; i < 3; i++) square(SFX, l + 0.02 + i * 0.045, 0.05, 86 - i * 7, 0.06); if (v >= 9) { const m = svf(2600 + k * 60, 9, 1); play(SFX, l, 0.35, (t) => m(wn()) * Math.exp(-t * 16), { gain: 0.35 }); }
    if (v >= 4 && v < 8) { let ph = 0; play(SFX, l + 0.12, 0.28, (t) => { ph += (130 - 130 * t) * (1 + 0.3 * Math.sin(TAU * 34 * t)) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.sin(Math.PI * t / 0.28); }, { gain: 0.09 }); }
    if (v >= 8 && v < 20) roar(SFX, l + 0.08, 0.42 + 0.02 * (v - 8), 0.13 + 0.013 * (v - 8), 150 - 6.5 * (v - 8));
    if (v >= 16 && v < 20) { const lp = svf(900, 0.7, 0), c = svf(60, 0.7, 2); play(SFX, l + 0.18, 0.62, (t) => { lp.freq(500 + 1700 * Math.sin(Math.PI * t / 0.62)); return c(lp(wn())) * Math.sin(Math.PI * t / 0.62) ** 0.6 * (0.8 + 0.2 * Math.sin(TAU * 23 * t)); }, { gain: 0.36 }); }
    INFO.cues.push({ T: l, type: 'v' + v });
  });
  const thunder = (t0, g) => { const lp = svf(300, 0.7, 0), hp = svf(2500, 0.7, 2); play(SFX, t0, 2.2, (t) => { lp.freq(120 + 1500 * Math.exp(-t * 5)); return lp(wn()) * (Math.exp(-t * 1.8) + 0.5 * Math.exp(-Math.pow((t - 0.35) * 6, 2))) * 1.3 + hp(wn()) * Math.exp(-t * 22) * 0.9; }, { gain: g }); };
  thunder(17.72, 0.28); thunder(PL.ROAR, 0.55); thunder(21.6, 0.2);
  noiseHit(SFX, PL.DARK, 0.5, 0.2, 2500, 90); roar(SFX, 18.75, 0.7, 0.07, 48);
  roar(SFX, PL.ROAR + 0.03, 1.45, 0.55, 88); roar(SFX, PL.ROAR + 0.05, 1.3, 0.28, 132);
  { const bp = svf(300, 1.2, 1); play(SFX, 21.1, 1.38, (t) => { const u = t / 1.38; bp.freq(250 * 2 ** (4.2 * u)); return bp(wn()) * u ** 1.7; }, { gain: 0.42 }); } // il aspire l'air
  noiseHit(SFX, PL.JUMP, 0.5, 0.12, 500, 2600, 1.4);
  boom(SFX, PL.END, 0.95); noiseHit(SFX, PL.END, 0.8, 0.3, 5000, 120); for (let i = 0; i < 9; i++) bell(SFX, PL.END + 0.04 + i * 0.05, 98 - i * 5, 0.045, (i % 3 - 1) * 0.5, 0.35);
  // le cube retombe : poc, poc, poc ; la barre de vie se remplit ; Pixel repart
  for (const [t, g] of [[PL.FALL, 1], [PL.FALL + 0.34, 0.5], [PL.FALL + 0.54, 0.25]]) { let ph = 0; play(SFX, t, 0.14, (s) => { ph += (150 + 260 * Math.exp(-s * 30)) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-s * 26); }, { gain: 0.22 * g }); }
  for (let i = 0; i < 8; i++) square(SFX, PL.FALL + 0.02 + i * 0.05, 0.045, 62 + [0, 3, 7, 12, 15, 19, 24, 27][i], 0.04);
  { let ph = 0; play(SFX, 23.7, 0.16, (t) => { ph += (300 + 2600 * t) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-t * 9); }, { gain: 0.05 }); }
  // la lave, le vent
  const amb = (t0, t1, f, q, g, mode = 1) => { const a = svf(f, q, mode), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / 0.5) * sm((n - t) / 0.1) * (0.75 + 0.25 * Math.sin(TAU * 0.45 * t)), { gain: g }); };
  amb(PL.L[10], PL.END, 420, 0.6, 0.05); amb(PL.L[12], PL.END, 140, 0.8, 0.12, 0);
  for (let t = PL.L[14]; t < PL.END; t += 0.05 + rnd() * 0.16) { const f = 1500 + rnd() * 3500; let bp = svf(f, 5, 1); play(SFX, t, 0.02, (s) => bp(wn()) * Math.exp(-s * 300), { gain: 0.16 * rnd(), pan: rnd() * 1.4 - 0.7 }); } // le crépitement
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.26, 1.2); reverb(SFX, 0.14, 1);
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = CHIP.l[i] + MUS.l[i] + SFX.l[i]; out.r[i] = CHIP.r[i] + MUS.r[i] + SFX.r[i]; }
  for (let i = N - 1200; i < N; i++) { const g = (N - i) / 1200; out.l[i] *= g; out.r[i] *= g; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0), h = svf(42, 0.7, 2), lo = svf(105, 0.6, 0); for (let i = 0; i < N; i++) { const t = i / SR, x = h(b(a(ch[i]))), dk = t > PL.DARK + 0.12 && t < PL.ROAR ? 1 - 0.6 * sm((t - PL.DARK - 0.12) / 0.25) : 1; ch[i] = (x - 0.45 * lo(x)) * dk; } } // moins de graves (téléphones) ; le noir se tait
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
