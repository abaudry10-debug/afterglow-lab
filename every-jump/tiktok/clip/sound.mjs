// La bande-son de la version TikTok de « Every jump », écrite en code : aucun son extérieur.
// Mêmes instruments et même thème que ../../clip/sound.mjs, rangés dans l'ordre du nouveau montage et bouclés sans couture :
// l'accord final sonne dès la première image, tout redescend en une demi-seconde, puis le thème repart en bips et regagne ses couches.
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
const E8 = 0.25; // 120 BPM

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
    const j = wrap(i0 + i); // la fin d'un son déborde sur le début : boucle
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
    for (const d of D) { const buf = new Float32Array(N); const fb = 0.85; let lp = 0; for (let q = 0; q < 2 * N; q++) { const i = q % N, y = q >= d ? buf[wrap(i - d)] : 0; lp = y * 0.65 + lp * 0.35; buf[i] = ch[i] + lp * fb; if (q >= N) out[i] += y * 0.25; } } // deux tours : la queue de la fin est déjà là au début
    let x = out;
    for (const a of A) { const y = new Float32Array(N); for (let q = 0; q < 2 * N; q++) { const i = q % N, v = x[i] + 0.5 * (q >= a ? y[wrap(i - a)] : 0); y[i] = -0.5 * v + x[wrap(i - a)]; } x = y; }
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

// ── la musique ──
// [mesure du thème, instant de sa croche 0, de la croche, à la croche] : la 11 ouvre le clip, la 9 est l'arrivée, la 10 le bond
const SEG = [[11, 0, 0, 4], [0, 2, 0, 8], [2, 3, 4, 8], [3, 5, 0, 8], [4, 7, 0, 8], [5, 9, 0, 8], [6, 11, 0, 8], [7, 13, 0, 8], [8, 15, 0, 8], [9, 17, 0, 8], [10, 19, 0, 2]];
const ver = (t) => { if (t < PL.UNDO) return 20; let n = 1; for (const l of PL.L) if (t >= l - 1e-4) n++; return n; };
const CH = [[48, 52, 55], [43, 50, 55, 59], [45, 52, 57, 60], [41, 48, 53, 57], [48, 52, 55], [43, 50, 55, 59], [41, 48, 53, 57], [43, 50, 55, 59], [43, 48, 50, 55], [48, 52, 55, 60], [41, 48, 53, 57], [48, 52, 55, 60]];
const ROOT = [36, 31, 33, 29, 36, 31, 29, 31, 31, 36, 29, 36];
// le thème : [croche, note, durée en croches]
const TH = [
  [[0, 76, 2], [2, 79, 2], [4, 84, 2], [6, 83, 1], [7, 79, 1]], [[0, 74, 2], [2, 79, 2], [4, 83, 2], [6, 81, 1], [7, 79, 1]],
  [[0, 72, 2], [2, 76, 2], [4, 81, 2], [6, 79, 1], [7, 76, 1]], [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 86, 2]],
  [[0, 88, 3], [3, 86, 1], [4, 84, 2], [6, 79, 2]], [[0, 86, 3], [3, 84, 1], [4, 83, 2], [6, 79, 2]],
  [[0, 84, 2], [2, 81, 2], [4, 77, 2], [6, 81, 2]], [[0, 83, 2], [2, 86, 2], [4, 79, 2], [6, 83, 2]],
  [[0, 79, 1], [1, 81, 1], [2, 83, 1], [3, 84, 1], [4, 86, 1], [5, 88, 1], [6, 89, 1], [7, 91, 1]],
  [[0, 96, 4], [4, 91, 2], [6, 88, 2]], [[0, 89, 3], [3, 88, 1], [4, 84, 4]], [[0, 88, 3], [3, 86, 1], [4, 84, 2]]];
function square(b, t0, len, m, g, duty = 0.5, pan = 0) { const f = mtof(m), lp = svf(7000, 0.7, 0); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return lp((ph % 1) < duty ? 1 : -1) * Math.exp(-t * 2.2); }, { gain: g, pan }); }
function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }

const CHIP = bus(), MUS = bus(), SFX = bus();
function music() {
  // les rectangles : deux bips, comme un jeu qui n'a encore rien
  square(CHIP, PL.START, 0.2, 72, 0.13); square(CHIP, PL.START + 0.25, 0.2, 74, 0.13);
  for (const [bar, tb, e0, e1] of SEG) {
    for (const [e, m, d] of TH[bar]) {
      if (e < e0 || e >= e1) continue;
      const t = tb + e * E8, v = ver(t), len = Math.min(d, e1 - e) * E8;
      if (v <= 8) square(CHIP, t, len * 0.92, m, v <= 5 ? 0.12 : 0.05, v >= 4 ? 0.25 : 0.5);
      if (v >= 6) bell(MUS, t, m, v < 14 ? 0.12 : 0.07, 0.15, 0.7);
      if (v >= 9) celesta(MUS, t, m, 0.10, -0.2);
      if (v >= 12) pad(MUS, t, len * 0.95, [m], v >= 14 ? 0.055 : 0.03, 3600, 0.05);
      if (v >= 15) pad(MUS, t, len * 0.95, [m - 12], 0.045, 2600, 0.05);
      if (v >= 20) choir(MUS, t, len * 0.95, [m - 12], 0.05);
    }
    for (let e = e0; e < e1; e++) {
      const t = tb + e * E8, v = ver(t), c = CH[bar];
      if (v >= 3 && v <= 8 && e % 2 === 0) { const f = mtof(ROOT[bar] + 12); let ph = 0; play(CHIP, t, E8 * 1.7, (s) => { ph += f / SR; return tri(ph) * Math.exp(-s * 3); }, { gain: 0.24 }); }
      if (v >= 4 && v <= 10) { square(CHIP, t, 0.11, c[e % c.length] + 24, 0.035, 0.125, e % 2 ? 0.4 : -0.4); square(CHIP, t + 0.125, 0.11, c[(e + 1) % c.length] + 24, 0.03, 0.125, e % 2 ? -0.4 : 0.4); }
      if (v >= 5) { hat(MUS, t, v < 20 ? 0.05 : 0.03); if (v >= 13) hat(MUS, t + 0.125, 0.025, 0.02); }
      if (v >= 5 && v < 20) { if (e % 4 === 0) kick(MUS, t, v < 8 ? 0.35 : 0.55, 95); if (e % 4 === 2) snare(MUS, t, v < 8 ? 0.13 : 0.2); if (v >= 10 && e === 5) kick(MUS, t, 0.35, 95); }
      if (v >= 7 && e % 2 === 0) bass(MUS, t, E8 * 1.8, ROOT[bar] + (e === 6 ? 7 : 0), v < 12 ? 0.26 : 0.32);
      if (v >= 10) pluck(MUS, t, c[(e * 3) % c.length] + 24, 0.09, e % 2 ? 0.45 : -0.45);
      if (v >= 17) jingle(MUS, t, 0.035, 0.3);
    }
    // les nappes, par demi-mesure (une version)
    for (const h of [0, 4]) { if (h < e0 || h >= e1) continue; const t = tb + h * E8, v = ver(t), c = CH[bar], len = 1;
      if (v >= 8 && v < 20) pad(MUS, t, len, c.map((m) => m + 12), 0.016 + 0.0022 * (v - 8), 1000 + 160 * (v - 8), 0.1);
      if (v >= 14 && v < 20) choir(MUS, t, len, c.map((m) => m + 12), 0.022 + 0.004 * (v - 14)); }
  }
  // la montée, puis l'arrivée ; le même accord plein ouvre le clip
  const A = PL.A; swell(MUS, A - 2, 2, 0.16); for (let i = 0; i < 16; i++) tom(MUS, A - 1 + i / 16, 0.12 + i * 0.018, 110 + i * 7);
  boom(MUS, A, 0.85); boom(MUS, 0, 0.6); swell(MUS, 0, 0.9, 0.07, false);
  for (const [bar, t, l] of [[9, A, 2], [10, A + 2, 0.5], [11, 0, 1]]) { const c = CH[bar]; pad(MUS, t, l, [...c.map((m) => m + 12), c[1] + 24], 0.05, 3000, 0.05); choir(MUS, t, l, c.map((m) => m + 12), 0.05); bass(MUS, t, l * 0.97, ROOT[bar], 0.4); for (let e = 0; e < l / E8; e++) pluck(MUS, t + e * E8 + 0.001, c[e % c.length] + 36, 0.06, e % 2 ? 0.5 : -0.5); if (bar === 10) kick(MUS, t, 0.5, 80); }
  for (const [i, t] of [PL.LINE1, PL.LINE2, 0].entries()) [72, 76, 79, 84].forEach((m, k) => bell(MUS, t + k * (i > 1 ? 0.03 : 0.05), m + (i ? 12 : 0), 0.06, (k - 1.5) * 0.3, 1.2));
}
function cues() {
  PL.L.forEach((l, k) => {
    const v = k + 2;
    if (k && v < 7) { const f0 = 300; let ph = 0; play(SFX, PL.TO[k], 0.16, (t) => { ph += (f0 + 2600 * t) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-t * 9); }, { gain: 0.05 }); } // saut « carré »
    else { const bp = svf(700, 1.4, 1); play(SFX, PL.TO[k], 0.35, (t) => { bp.freq(500 + 2600 * t); return bp(wn()) * Math.sin(Math.PI * t / 0.35); }, { gain: 0.10 }); }
    // l'atterrissage et l'onde : un choc sourd, un souffle qui s'ouvre, un petit accord qui monte d'un cran à chaque version
    kick(SFX, l, 0.5, 130); const lp = svf(300, 0.9, 1); play(SFX, l, 0.6, (t) => { lp.freq(400 + 7000 * (t / 0.6) ** 1.5); return lp(wn()) * env(t, 0.01, 0.2); }, { gain: 0.16 });
    const SC = [0, 2, 4, 7, 9]; for (let i = 0; i < 4; i++) { const n = Math.floor(k / 3) + i; celesta(SFX, l + 0.02 + i * 0.045, 72 + SC[n % 5] + 12 * Math.floor(n / 5), 0.055, (i - 1.5) * 0.35); }
    INFO.cues.push({ T: l, type: 'v' + v });
  });
  PL.COINS_T.map((t) => ({ t })).forEach((c, k) => { for (const [d, m] of [[0, 83], [0.07, 88]]) if (k < 5) square(SFX, c.t + d, d ? 0.3 : 0.07, m, 0.045); else bell(SFX, c.t + d, m, 0.05, 0.2, 0.35); });
  // l'eau, les oiseaux, les cascades, le vent du sommet
  const amb = (t0, t1, f, q, g, mode = 1) => { const a = svf(f, q, mode), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / 0.5) * sm((n - t) / 0.3) * (0.75 + 0.25 * Math.sin(TAU * 0.45 * t)), { gain: g }); };
  const OUT = DUR + PL.UNDO + 0.1; // l'ambiance du dernier monde dure jusque dans l'ouverture
  amb(PL.L[9], OUT, 700, 0.6, 0.035); amb(PL.L[16], OUT, 1500, 0.5, 0.045);
  for (let t = PL.L[10] + 0.3; t < OUT - 0.5; t += 0.55 + rnd() * 0.8) { const f = 2600 + rnd() * 1500, n = 2 + Math.floor(rnd() * 3), p = rnd() * 1.4 - 0.7; for (let i = 0; i < n; i++) { let ph = 0; play(SFX, t + i * 0.09, 0.07, (s) => { ph += (f + 900 * Math.sin(s * 60)) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * s / 0.07); }, { gain: 0.022, pan: p }); } }
  // le bond vers le château : un souffle, et des notes qui montent jusqu'à l'accord d'ouverture
  { const bp = svf(700, 1.4, 1); play(SFX, PL.LEAP, 0.9, (t) => { bp.freq(500 + 2600 * Math.min(1, t / 0.5)); return bp(wn()) * Math.sin(Math.PI * t / 0.9); }, { gain: 0.16 }); }
  [77, 81, 84, 88, 89, 91, 93, 95].forEach((m, i) => celesta(SFX, PL.LEAP + i * 0.05, m, 0.05 + 0.005 * i, (i % 2 - 0.5) * 0.6));
  // tout se défait : une note par version, des cloches aux bips carrés, et un souffle qui tombe
  const PENTA = [0, 2, 4, 7, 9];
  for (let i = 0; i < 15; i++) { const n = 14 - i, m = 60 + PENTA[n % 5] + 12 * Math.floor(n / 5), t = PL.UNDO + i / PL.FPS; if (i < 8) celesta(SFX, t, m, 0.16 - 0.012 * i); square(CHIP, t, 0.034, m, 0.03 + 0.006 * i); }
  sweep(SFX, PL.UNDO - 0.02, 0.54, 0.22); kick(CHIP, PL.START, 0.45, 90);
  INFO.cues.push({ T: PL.UNDO, type: 'défait' }, { T: PL.START, type: 'v1' }, { T: PL.LEAP, type: 'bond' });
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.26, 1.2); reverb(SFX, 0.14, 1);
  // la musique du monde fini se coupe pendant que tout se défait : les rectangles arrivent dans un silence net
  for (let i = 0; i < Math.round(PL.L[0] * SR); i++) { const t = i / SR, g = t < PL.L[0] - 0.02 ? 1 - sm((t - PL.UNDO) / 0.34) : (t - PL.L[0] + 0.02) / 0.02; MUS.l[i] *= g; MUS.r[i] *= g; }
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = CHIP.l[i] + MUS.l[i] + SFX.l[i]; out.r[i] = CHIP.r[i] + MUS.r[i] + SFX.r[i]; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0), h = svf(30, 0.7, 2), src = ch.slice(); for (let i = -SR; i < N; i++) { const y = h(b(a(src[wrap(i)]))); if (i >= 0) ch[i] = y; } }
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
