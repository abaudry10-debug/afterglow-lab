// La bande-son du clip « Your life, as a video game. », écrite en code : aucun son extérieur, aucun enregistrement.
// Une berceuse originale : la même mélodie grandit avec le personnage. Boîte à musique (bébé), piano et pizzicati (enfant),
// orchestre léger (vélo), piano feutré sous la pluie (la ville), cordes et chœur (la famille), puis tout s'arrête au niveau 80…
// et la vie entière revient à l'orchestre. La boîte à musique reprend avec le bébé : la fin s'enchaîne avec le début.
// Les pas donnent le rythme : ils tombent sur les temps, comme dans l'image (plan.js).
// Outils et instruments repris de every-bounce/clip/sound.mjs.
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

function beep(b, t0, m, g, len = 0.5) { const f = mtof(m); play(b, t0, len, (t) => (Math.sin(TAU * f * t) + 0.12 * Math.sin(TAU * f * 3 * t)) * env(t, 0.004, len * 0.32), { gain: g }); }
function box(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 2, (t) => Math.sin(TAU * f * t) * env(t, 0.001, 0.5) + 0.28 * Math.sin(TAU * f * 5.4 * t) * env(t, 0.001, 0.05) + 0.2 * Math.sin(TAU * f * 2.0 * t) * env(t, 0.001, 0.25), { gain: g, pan }); } // boîte à musique
function glass(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 2.6, (t) => Math.sin(TAU * f * t + 0.4 * Math.sin(TAU * 4 * t) * 0.02 * f * 0.01) * env(t, 0.003, 0.8) + 0.35 * Math.sin(TAU * f * 2.71 * t) * env(t, 0.001, 0.30) + 0.16 * Math.sin(TAU * f * 5.15 * t) * env(t, 0.001, 0.12), { gain: g, pan }); } // un verre qu'on tinte
function piano(b, t0, m, g, len = 1.4, pan = 0) { // piano : partiels légèrement inharmoniques, trois cordes, marteau
  const f = mtof(m), P = [1, 2, 3, 4, 5, 6, 7].map((k) => [k * f * Math.sqrt(1 + 0.0004 * k * k), [1, 0.62, 0.34, 0.24, 0.12, 0.08, 0.05][k - 1], (1.6 * 2 ** (-(m - 60) / 18)) / (1 + 0.55 * (k - 1))]).filter((p) => p[0] < 14000), hm = svf(1700, 0.8, 1);
  play(b, t0, Math.max(0.35, len) + 0.35, (t) => { let v = 0; for (const [w, a, d] of P) v += a * Math.exp(-t / d) * (Math.sin(TAU * w * t) + 0.5 * Math.sin(TAU * w * 1.0011 * t + 0.6)); const rel = t > len ? Math.exp(-(t - len) * 9) : 1; return (v * 0.55 * Math.min(1, t / 0.0025) + hm(wn()) * Math.exp(-t * 130) * 0.25) * rel; }, { gain: g, pan });
}
function harp(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 1.5, (t) => (Math.sin(TAU * f * t) + 0.42 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 5) + 0.16 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.40), { gain: g, pan }); }
const MUS = bus(), SFX = bus(), B = PL.BEAT, T = PL.T;
// ── la musique ── [temps, durée, note], 44 temps à 100 à la minute
const MEL = [
  [0, .5, 74], [.5, 1, 81], [1.5, .5, 79], [2, 1, 78], [3, .5, 76], [3.5, .5, 78],
  [4, .5, 74], [4.5, .5, 79], [5, .5, 83], [5.5, .5, 81], [6, 1, 79], [7, .5, 78], [7.5, .5, 76],
  [8, .5, 78], [8.5, 1, 81], [9.5, .5, 83], [10, 1, 81], [11, .5, 76], [11.5, .5, 78],
  [12, .5, 79], [12.5, 1, 83], [13.5, .5, 86], [14, 1, 85], [15, .5, 81], [15.5, .5, 83],
  [16, .5, 78], [16.5, 1, 86], [17.5, .5, 85], [18, 1.5, 81], [19.5, .5, 78],
  [20, .5, 79], [20.5, .5, 78], [21, 1, 76],
  [22, .5, 74], [22.5, 1, 83], [23.5, .5, 81], [24, 1, 78], [25, .5, 81], [25.5, .5, 78],
  [26, .5, 74], [26.5, 1, 81], [27.5, .5, 79], [28, .5, 78], [28.5, .5, 81], [29, .5, 83], [29.5, .5, 81],
  [30, .5, 79], [30.5, .5, 83], [31, .5, 86], [31.5, .5, 83], [32, .5, 81], [32.5, .5, 85], [33, .5, 86], [33.5, .5, 88], [34, 1, 90],
  [36, .5, 74], [36.5, 1, 81], [37.5, .5, 79], [38, 1, 78], [39, .5, 81], [39.5, .5, 86],
  [40, .5, 83], [40.5, 1, 79], [41.5, .5, 76],
  [42, .5, 73], [42.5, .5, 76], [43, .5, 79], [43.5, .5, 76]];
// [temps, durée, basse, accord]
const CH = [
  [0, 4, 50, [62, 66, 69]], [4, 4, 43, [59, 62, 67]], [8, 2, 47, [59, 62, 66]], [10, 2, 45, [57, 61, 64]], [12, 2, 43, [59, 62, 67]], [14, 2, 45, [61, 64, 69]],
  [16, 2, 47, [59, 62, 66]], [18, 2, 42, [57, 61, 66]], [20, 2, 40, [59, 64, 67]], [22, 2, 43, [59, 62, 67]], [24, 2, 42, [57, 62, 66]],
  [26, 2, 50, [62, 66, 69]], [28, 2, 47, [59, 62, 66]], [30, 2, 43, [59, 62, 67]], [32, 1, 45, [61, 64, 69]], [33, 1, 47, [62, 66, 71]], [34, 1, 45, [61, 64, 69]],
  [36, 2, 38, [62, 66, 69]], [38, 1, 42, [61, 66, 69]], [39, 1, 47, [62, 66, 71]], [40, 2, 43, [59, 62, 67]], [42, 2, 45, [57, 61, 64]]];
const at = (b) => b * B;
function music() {
  for (const [b, d, m] of MEL) {
    const t = at(b), L = d * B, pan = 0.12 * Math.sin(b * 1.7);
    if (b < 6 || b >= 40) box(MUS, t, m + (b < 6 || b >= 42 ? 12 : 0), b < 6 || b >= 42 ? 0.30 : 0.16, pan); // la boîte à musique
    if (b < 5 || b >= 42) celesta(MUS, t, m, 0.07, -pan);
    if (b >= 5 && b < 12) { piano(MUS, t, m, 0.24, L * 1.1, pan); pluck(MUS, t, m, 0.09, -pan, 0.3); }
    if (b >= 12 && b < 19) { piano(MUS, t, m, 0.22, L * 1.1, pan); pad(MUS, t, L * 0.96, [m], 0.050, 3200, 0.04); glass(MUS, t, m + 12, 0.035, -pan); }
    if (b >= 19 && b < 26) piano(MUS, t, m, b < 22 ? 0.24 : 0.29, L * 1.5, pan); // la ville : le piano seul
    if (b >= 24 && b < 26) pad(MUS, t, L * 0.96, [m - 12], 0.040, 2200, 0.08);
    if (b >= 26 && b < 35) { piano(MUS, t, m, 0.22, L * 1.1, pan); pad(MUS, t, L * 0.96, [m], 0.052, 3400, 0.04); harp(MUS, t, m + 12, 0.05, -pan); if (b >= 30) choir(MUS, t, L * 0.95, [m - 12], 0.035); }
    if (b >= 36 && b < 40) { pad(MUS, t, L * 0.98, [m, m + 12], 0.062, 4600, 0.03); choir(MUS, t, L * 0.96, [m], 0.045); piano(MUS, t, m, 0.22, L * 1.2, pan); bell(MUS, t, m + 12, 0.030, -pan, 0.9); }
    if (b >= 40 && b < 42) { piano(MUS, t, m, 0.16, L * 1.3, pan); pad(MUS, t, L, [m], 0.030, 2200, 0.05); }
  }
  for (const [b, d, r, c] of CH) {
    const t = at(b), L = d * B, big = b >= 36 && b < 40;
    if (b < 5) { for (let k = 0; k < d; k++) box(MUS, at(b + k), [r + 24, ...c.map((x) => x + 12)][k % 4], 0.075, k % 2 ? 0.35 : -0.35); if (b === 4) pad(MUS, at(5), 3 * B, c, 0.016, 1100, 0.4); }
    if (b >= 42) c.forEach((m, j) => box(MUS, at(b + j * 0.5 + (j ? 0.5 : 0)), m + 12, 0.06, j % 2 ? 0.35 : -0.35));
    if (b >= 5 && b < 12 || b === 4) for (let k = b === 4 ? 1 : 0; k < d; k++) { pluck(MUS, at(b + k), k % 2 ? r + 7 : r, 0.20, 0, 0.5); c.forEach((m, j) => pluck(MUS, at(b + k + 0.5), m, 0.065, j * 0.3 - 0.3, 0.22)); }
    if (b >= 8 && b < 19) pad(MUS, t, L, c, b < 12 ? 0.018 : 0.030, b < 12 ? 1200 : 1900, 0.12);
    if (b >= 12 && b < 19) { bass(MUS, t, L * 0.96, r - (r > 44 ? 12 : 0), 0.26); for (let e = 0; e < d * 2; e++) harp(MUS, at(b + e / 2), [r + 12, c[0], c[1], c[2], c[0] + 12][e % 5] + 0, 0.085, e % 2 ? 0.45 : -0.45); }
    if (b >= 18 && b < 26) { pad(MUS, t, L, [r, ...c], b < 22 ? 0.016 : 0.022, 750 + 40 * (b - 18), 0.4); piano(MUS, t, r, 0.17, L * 1.1, -0.2); c.forEach((m, j) => piano(MUS, at(b + 0.5 + j * 0.5), m, 0.085, 0.8, 0.2)); }
    if (b >= 26 && b < 35) { const n = b < 30 ? 2 : 4; bass(MUS, t, L * 0.96, r - (r > 44 ? 12 : 0), 0.28); pad(MUS, t, L, c, 0.030, 1800 + 150 * (b - 26), 0.08); for (let e = 0; e < d * n; e++) { harp(MUS, at(b + e / n), [r + 12, c[0], c[1], c[2], c[0] + 12, c[2], c[1], c[0]][e % 8], 0.080, e % 2 ? 0.45 : -0.45); if (b >= 30) pluck(MUS, at(b + e / n), [r + 12, c[1], c[2], c[1]][e % 4], 0.07, e % 2 ? -0.35 : 0.35, 0.2); } }
    if (big) { bass(MUS, t, L * 0.98, r, 0.36); pad(MUS, t, L, [...c, c[0] + 12, c[1] + 12], 0.040, 3400, 0.06); choir(MUS, t, L, c, 0.036); for (let e = 0; e < d * 4; e++) harp(MUS, at(b + e / 4), [r + 12, c[0], c[1], c[2], c[0] + 12, c[1] + 12, c[2] + 12, c[0] + 24][e % 8], 0.075, e % 2 ? 0.55 : -0.55); }
    if (b === 40) { pad(MUS, t, L, [r, ...c], 0.030, 1500, 0.1); bass(MUS, t, L, r, 0.20); }
  }
  // la pulsation : grelots à vélo, tambours quand les années s'emballent
  for (let e = 0; e < 14; e++) jingle(MUS, at(12 + e / 2), e % 2 ? 0.022 : 0.036);
  for (let b = 12; b < 19; b++) kick(MUS, at(b), 0.22, 80);
  for (let b = 26; b < 35; b++) { kick(MUS, at(b), 0.22 + 0.02 * (b - 26), 84); for (let e = 0; e < 4; e++) jingle(MUS, at(b + e / 4), (e % 2 ? 0.012 : 0.022) * (1 + (b - 26) / 9)); if (b >= 30) clap(MUS, at(b + 0.5), 0.07); }
  for (let e = 0; e < 16; e++) tom(MUS, at(33 + e / 8), 0.06 + 0.012 * e, 100 + 5 * e);
  swell(MUS, at(33), 2 * B, 0.13); // le niveau 80 : tout s'arrête
  piano(MUS, at(35), 86, 0.20, 1.6); piano(MUS, at(35), 50, 0.14, 1.6); piano(MUS, at(35.5), 81, 0.11, 1.2);
  swell(MUS, at(35.2), 0.8 * B, 0.09); boom(MUS, at(36), 0.50); swell(MUS, at(36), 1.6, 0.13, false); for (let i = 0; i < 9; i++) harp(MUS, at(35.55 + i * 0.05), [62, 66, 69, 74, 78, 81, 86, 90, 93][i], 0.07, i / 9 - 0.5);
  for (const b of [37, 38, 39]) kick(MUS, at(b), 0.26, 74);
}
// ── les bruits ──
const cue = (t, type) => INFO.cues.push({ T: t, type });
function noise(t0, len, f, q, g, mode, a = 0.002, d = 0.05, pan = 0) { const n = svf(f, q, mode); play(SFX, t0, len, (t) => n(wn()) * env(t, a, d), { gain: g, pan }); }
function step(t, kind, side, g = 1) {
  const pan = side * 0.14;
  if (kind === 'paper') { noise(t, 0.10, 2600, 1.2, 0.22 * g, 1, 0.003, 0.024, pan); let ph = 0; play(SFX, t, 0.1, (s) => { ph += (220 + 120 * Math.exp(-s * 50)) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 42); }, { gain: 0.26 * g, pan }); } // le crayon sur le papier
  else if (kind === 'dirt') { noise(t, 0.14, 900, 0.8, 0.20 * g, 1, 0.003, 0.030, pan); noise(t + 0.02, 0.1, 3200, 0.8, 0.05 * g, 1, 0.004, 0.02, pan); }
  else if (kind === 'wet') { noise(t, 0.16, 520, 1.0, 0.24 * g, 1, 0.002, 0.028, pan); noise(t + 0.01, 0.24, 3600, 0.7, 0.085 * g, 1, 0.012, 0.055, pan); }
  else if (kind === 'snow') { for (let k = 0; k < 4; k++) noise(t + k * 0.022, 0.06, 1500 + 500 * k, 1.6, 0.13 * g, 1, 0.004, 0.012, pan); }
  else if (kind === 'leaves') { noise(t, 0.12, 800, 0.8, 0.16 * g, 1, 0.003, 0.028, pan); for (let k = 0; k < 5; k++) noise(t + rnd() * 0.09, 0.04, 4200 + 2000 * rnd(), 2, 0.09 * g, 1, 0.001, 0.007, pan); }
}
function cues() {
  // les pas : deux par temps pour le bébé et l'enfant, un par temps ensuite ; rien pendant les sauts, ni à vélo
  const S = PL.SEAS, hop = (t) => (t > 4.25 && t < 5.1) || (t > 5.75 && t < 6.65);
  for (let i = 0; i < 24; i++) { const t = i * B / 2; if (!hop(t)) { step(t, t < 3.3 ? 'paper' : 'dirt', i % 2 ? 1 : -1, t < 3 ? 0.9 : 0.8); cue(t, 'pas'); } }
  for (let i = 0; i < 3; i++) { step((42 + i / 2 + 0.5) * B, i ? 'paper' : 'dirt', i % 2 ? -1 : 1, 0.9); }
  for (let b = 19; b < 35; b++) { const s = PL.heroS(at(b)), k = b < 25 ? 'wet' : s > S[3] && s < S[4] ? 'snow' : s > S[2] && s < S[3] ? 'leaves' : 'dirt'; step(at(b), k, b % 2 ? 1 : -1, b < 25 ? 1 : 0.8); cue(at(b), 'pas ' + k); }
  for (const t of [5.15, 6.70]) step(t, 'dirt', 0, 1.5);
  for (const t of [4.2, 5.7]) { let ph = 0; play(SFX, t, 0.42, (s) => { ph += 330 * 2 ** (1.6 * s / 0.42) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * s / 0.42); }, { gain: 0.075 }); cue(t, 'hop'); } // une, deux… hop
  // le chiot, deux petits jappements
  for (const t of [3.32, 3.50]) { let ph = 0; const f1 = svf(1500, 2.5, 1); play(SFX, t, 0.12, (s) => { const u = s / 0.12; ph += (620 + 520 * Math.sin(Math.PI * Math.min(1, u * 1.3))) / SR; return f1(saw(ph) + 0.35 * wn()) * Math.sin(Math.PI * u) ** 0.6; }, { gain: 0.16, pan: -0.3 }); } cue(3.32, 'chiot');
  // la sonnette du vélo, puis la roue libre
  for (const t of [7.32, 7.46]) { bell(SFX, t, 93, 0.055, 0.2, 0.30); bell(SFX, t, 97, 0.030, 0.2, 0.22); } cue(7.32, 'sonnette');
  for (let t = 7.7, d = 0.07; t < 11.1; t += d) noise(t, 0.02, 4800, 5, 0.05 * (1 - sm((t - 9.7) / 1.4) * 0.8), 1, 0.0005, 0.003);
  for (const t of [8.7, 9.9]) bell(SFX, t, 90, 0.03, t < 9 ? -0.5 : 0.5, 0.25);
  // la petite montée de niveau : un tintement à chaque dizaine d'images où le chiffre change
  let L0 = 1; for (let i = 0; i < T.stop * 60; i++) { const t = i / 60, l = PL.level(t); if (l !== L0) { L0 = l; if (!PL.UPS.some((u) => Math.abs(u - t) < 0.05)) { const q = [0, 2, 4, 7, 9][l % 5] + 12 * Math.floor((l % 15) / 5); beep(SFX, t, 74 + q, t > 15.6 ? 0.022 : 0.036, 0.10); } } }
  // les grandes étapes : quatre notes qui montent
  for (const t of PL.UPS) { const end = t === T.stop; [0, 4, 7, 12].forEach((n, i) => { glass(SFX, t + i * 0.055, (end ? 74 : 86) + n, end ? 0.05 : 0.060, i % 2 ? 0.3 : -0.3); beep(SFX, t + i * 0.055, 74 + n, 0.045, 0.16); }); noise(t, 0.5, 7000, 0.8, 0.028, 1, 0.01, 0.16); cue(t, 'niveau ' + PL.level(t + 0.01)); }
  [0, 4, 7, 12].forEach((n, i) => box(SFX, T.baby + i * 0.055, 86 + n, 0.07, i % 2 ? 0.3 : -0.3)); cue(T.baby, 'niveau 1');
  // avance rapide : un souffle à chaque accélération
  for (const [t, k] of [[16.5, 1], [17.5, 1.3], [18.6, 1.6]]) { sweep(SFX, t, 0.45, 0.07 * k, false); cue(t, 'avance rapide'); }
  // la caméra : elle recule des parents, rattrape la ville, puis fait le tour au sommet, et revient
  const whoosh = (t0, len, g, f = 700) => { const bp = svf(f, 0.9, 1); play(SFX, t0, len, (t) => { const u = t / len; bp.freq(f * 2 ** (1.6 * Math.sin(Math.PI * u))); return bp(wn()) * Math.sin(Math.PI * u) ** 1.6; }, { gain: g, pan: 0 }); };
  whoosh(10.4, 1.2, 0.10); whoosh(21.1, 1.2, 0.09, 420); whoosh(23.9, 1.2, 0.11, 520); whoosh(25.2, 0.8, 0.05, 2200);
  { const p = svf(3000, 1.5, 1); play(SFX, 25.2, 0.95, (t) => p(wn()) * (0.5 + 0.5 * Math.sign(Math.sin(TAU * 11 * t))) * Math.sin(Math.PI * t / 0.95), { gain: 0.05 }); } // le crayon redessine le monde
  // les ambiances
  const amb = (t0, t1, f, q, g, mode = 1, fi = 0.6, fo = 0.6) => { const a = svf(f, q, mode), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / fi) * sm((n - t) / fo) * (0.8 + 0.2 * Math.sin(TAU * 0.37 * t)), { gain: g }); };
  amb(3.4, 11, 700, 0.6, 0.018); amb(11, 15.5, 5200, 0.5, 0.034, 1, 0.8, 0.8); amb(11, 15.5, 900, 0.5, 0.020, 1, 0.8, 0.8); amb(15.3, 21.4, 800, 0.6, 0.020); amb(20.8, 25.3, 420, 0.7, 0.05, 1, 0.8, 0.8);
  for (let i = 0; i < 90; i++) { const t = 11.3 + 3.9 * rnd(), f = 900 + 1700 * rnd(); let ph = 0; play(SFX, t, 0.05, (s) => { ph += f * (1 + 4 * s) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 90); }, { gain: 0.014 + 0.02 * rnd(), pan: rnd() * 1.6 - 0.8 }); } // les gouttes sur le parapluie
  for (const [t, p] of [[0.75, .5], [2.1, -.5], [4.7, .6], [6.3, -.6], [8.4, .5], [15.9, -.5], [16.8, .6], [22.7, .5], [23.5, -.5], [25.8, .5]]) for (let k = 0; k < 3; k++) { let ph = 0; const f = 3100 + 500 * ((k * 7 + t * 3) % 3); play(SFX, t + k * 0.10, 0.07, (s) => { ph += f * (1 + 0.25 * Math.sin(TAU * 26 * s)) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * s / 0.07); }, { gain: 0.016, pan: p }); } // les oiseaux
}
export function renderMusic() {
  if (!MUTE.has('mus')) music(); if (!MUTE.has('sfx')) cues(); reverb(MUS, 0.30, 1.25); reverb(SFX, 0.12, 1);
  // le volume raconte aussi l'histoire : doux au berceau, retenu en ville, plein quand toute la vie s'allume
  const vol = PL.curve([[0, 0.70], [3, 0.78], [7.2, 0.90], [11, 0.90], [12, 0.82], [15, 0.88], [18, 0.98], [20.9, 1.02], [21.15, 0.55], [21.45, 0.62], [21.75, 1.16], [23.6, 1.16], [24.6, 0.80], [26.4, 0.70]]);
  const out = bus(); for (let i = 0; i < N; i++) { const v = vol(i / SR); out.l[i] = (MUS.l[i] + 1.9 * SFX.l[i]) * v; out.r[i] = (MUS.r[i] + 1.9 * SFX.r[i]) * v; }
  for (const k of ['l', 'r']) { const a = svf(16000, 0.7, 0), h = svf(38, 0.7, 2), lo = svf(110, 0.6, 0); const src = out[k].slice(); for (let i = -SR; i < N; i++) { const x = h(a(src[wrap(i)])), y = x - 0.35 * lo(x); if (i >= 0) out[k][i] = y; } }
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
