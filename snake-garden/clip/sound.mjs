// La bande-son du clip « Can this snake fill the WHOLE board? », écrite en code : aucun son extérieur, aucun enregistrement.
// « Dans l'antre du roi de la montagne » (Grieg, 1875, domaine public) : une croche tous les deux coups du serpent, donc la musique accélère AVEC lui.
// Un silence à la dernière case, puis l'accord majeur quand le plateau est plein. Outils et instruments repris de every-bounce/clip/sound.mjs.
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
// ── la musique ──
// le thème, en croches (0 = la note d'avant tient) : A en si mineur, B transposé sur fa dièse
const A = [47, 49, 50, 52, 54, 50, 54, 0, 53, 49, 53, 0, 52, 48, 52, 0, 47, 49, 50, 52, 54, 50, 54, 59, 57, 54, 50, 54, 57, 0, 0, 0];
const Bt = [54, 56, 58, 59, 61, 58, 61, 0, 62, 58, 62, 0, 61, 58, 61, 0, 54, 56, 58, 59, 61, 58, 61, 0, 62, 58, 62, 0, 61, 0, 0, 0];
const THEME = [...A, ...Bt, ...A.map((x) => x && x + 12), ...A.map((x) => x && x + 12)];
const CHORD = (k) => { const bar = Math.floor(k / 8), half = k % 8 >= 4, inB = bar >= 4 && bar < 8; if (inB) return bar % 2 && !half ? [62, 65, 70] : [61, 66, 70]; const r = bar % 4; return r === 1 ? (half ? [60, 64, 67] : [61, 65, 68]) : r === 3 ? [62, 66, 69] : [59, 62, 66]; };
const ROOT = (k) => { const bar = Math.floor(k / 8), half = k % 8 >= 4; if (bar >= 4 && bar < 8) return half ? 37 : 42; const r = bar % 4; return r === 1 ? (half ? 36 : 37) : r === 3 ? 38 : half ? 42 : 35; };
const MUS = bus(), SFX = bus(), T = (k) => PL.TM[Math.min(PL.M, 2 * k)];
function stac(b, t0, m, len, g, cut, pan) { const f = mtof(m), lp = svf(cut, 0.8, 0); let p1 = rnd(), p2 = rnd(); play(b, t0, len, (t) => { p1 += f * 1.003 / SR; p2 += f * 0.997 / SR; return lp(saw(p1) + saw(p2)) * 0.5 * env(t, 0.006, len * 0.45); }, { gain: g, pan }); }
function music() {
  for (let k = 0; k < 128; k++) {
    const t = T(k), n = THEME[k], p = k / 128, end = k >= 124; let L = T(k + 1) - t; if (n) { let j = k; while (THEME[j + 1] === 0 && j + 1 < 126) j++; const len = Math.min(1.0, T(j + 1) - t);
      pluck(MUS, t, n, 0.36, -0.12, 0.5); pluck(MUS, t, n - 12, 0.20 * (1 - 0.4 * p), 0.15, 0.5); // pizzicato grave, comme l'original
      if (k >= 24) harp(MUS, t, n + 12, 0.05 + 0.06 * p, 0.35); if (k >= 40) stac(MUS, t, n + 12, len * 1.1 + 0.05, 0.05 + 0.09 * p, 1200 + 3200 * p, 0.25); if (k >= 64) { stac(MUS, t, n, len + 0.05, 0.12, 2600, -0.3); celesta(MUS, t, n + 24, 0.05, 0.4); } if (k >= 96) { stac(MUS, t, n + 12, len + 0.06, 0.13, 5200, -0.35); stac(MUS, t, n - 12, len + 0.06, 0.11, 1800, 0.1); pad(MUS, t, len, [n + 12], 0.05, 4200, 0.02); } }
    if (end) continue; const c = CHORD(k), r = ROOT(k);
    if (k % 4 === 0) { bass(MUS, t, Math.min(0.5, L * 1.8), r, 0.20 + 0.16 * p); if (k >= 32) tom(MUS, t, 0.10 + 0.26 * p, 92); }
    if (k % 4 === 2) { c.forEach((m, j) => pluck(MUS, t, m, 0.05 + 0.05 * p, (j - 1) * 0.4, 0.25)); if (k >= 64) clap(MUS, t, 0.04 + 0.07 * p); }
    if (k >= 48) jingle(MUS, t, 0.010 + 0.022 * p, k % 2 ? 0.4 : -0.4); if (k >= 80 && k % 2) c.forEach((m, j) => stac(MUS, t, m, 0.12, 0.030 + 0.02 * p, 2800, (j - 1) * 0.5));
    if (k % 8 === 0 && k >= 64) { kick(MUS, t, 0.34 + 0.2 * p, 85); pad(MUS, t, T(k + 8) - t - 0.05, c, 0.016 + 0.018 * p, 1400 + 1500 * p, 0.1); } if (k % 32 === 0 && k >= 64) swell(MUS, t, 1.2, 0.07, false);
  }
  const L = PL.LAST, F = PL.FILL; swell(MUS, L - 1.7, 1.7, 0.10);
  // une seule case : tout s'arrête, le cœur bat, une note tremble
  [0.02, 0.36, 0.66, 0.92].forEach((o, i) => { kick(SFX, L + o, 0.50 + 0.07 * i, 62); kick(SFX, L + o + 0.11, 0.26, 55); }); pad(MUS, L, 1.15, [47, 54, 66, 67], 0.045, 1500, 0.35); swell(MUS, L + 0.35, 0.88, 0.13);
  { let ph = 0; play(SFX, L + 0.2, 1.03, (t) => { ph += 220 * 2 ** (t * 2.1) / SR; return Math.sin(TAU * ph) * (t / 1.03) ** 2; }, { gain: 0.10 }); }
  // plein : si majeur
  boom(MUS, F, 0.72); swell(MUS, F, 2.0, 0.17, false); pad(MUS, F, 3.0, [47, 54, 59, 63, 66, 71], 0.040, 3400, 0.03); choir(MUS, F, 3.0, [59, 63, 66, 71], 0.034); bass(MUS, F, 2.6, 35, 0.36); [59, 63, 66, 71, 75].forEach((m, i) => piano(MUS, F + i * 0.012, m, 0.10, 2.2, (i - 2) * 0.2));
  [71, 75, 78, 83].forEach((m, i) => bell(MUS, PL.FACE - 0.10 + i * 0.13, m, 0.10, (i - 1.5) * 0.3, 0.9)); [83, 87, 90].forEach((m, i) => glass(MUS, PL.WINK + i * 0.07, m, 0.075, 0.25)); // le portrait, puis le clin d'œil
  pad(MUS, PL.FADE - 0.1, 1.4, [47, 54, 62, 66], 0.030, 1300, 0.5); // retour vers si mineur
}
function cues() {
  const SC = [59, 62, 66, 71, 74, 78]; PL.fruits.forEach((f, i) => { const t = f.t1 - 0.02, m = SC[i % 6] + 12 * (i % 12 >= 6 ? 1 : 0) + 12; bell(SFX, t, m > 95 ? m - 12 : m, 0.13, 0.1, 0.45); glass(SFX, t + 0.05, m + 12 > 100 ? m : m + 12, 0.05, -0.2); let ph = 0; play(SFX, t, 0.11, (s) => { ph += (260 + 900 * s * 6) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 30); }, { gain: 0.24 }); INFO.cues.push({ T: f.t1, type: 'fruit ' + (i + 1) }); });
  PL.graze.forEach((g, i) => { const hp = svf(5200, 1.8, 1), pn = clamp(g.x / 8, -0.7, 0.7); play(SFX, g.t, 0.09, (s) => hp(wn()) * Math.exp(-s * 55), { gain: 0.10, pan: pn }); });
  for (let m = 1; m <= PL.M; m++) if (PL.g.tails[m] === PL.g.tails[m - 1]) { const left = PL.NC - PL.L0 - (m - PL.g.tails[m]); if (left > 24 || left < 1) continue; const f = mtof(83 + (24 - left) * 0.5); play(SFX, PL.TM[m], 0.05, (s) => Math.sin(TAU * f * s) * Math.exp(-s * 70), { gain: 0.07 }); } // le compte à rebours
  for (let i = 0; i < 150; i++) { const u = i / 150, m = [71, 75, 78, 83, 87, 90, 95][Math.floor(rnd() * 7)]; play(SFX, PL.FILL + 0.15 + u * 1.45 + rnd() * 0.03, 0.07, (s) => Math.sin(TAU * mtof(m) * s) * Math.exp(-s * 60), { gain: 0.030, pan: rnd() * 1.4 - 0.7 }); } // les écailles se posent
  for (let i = 0; i < 80; i++) { const u = i / 80, m = [90, 86, 83, 78, 74, 71, 66][Math.min(6, Math.floor(u * 7))] + 12 * (rnd() < 0.3); harp(SFX, PL.FADE + 0.05 + u * 1.25, m, 0.018 * (1 - u * 0.5), rnd() * 1.4 - 0.7); } // et s'envolent
  const w = svf(700, 0.7, 1); play(SFX, PL.FADE, 1.5, (t) => { w.freq(500 + 2200 * t); return w(wn()) * Math.sin(Math.PI * t / 1.5) ** 2; }, { gain: 0.07 });
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.30, 1.25); reverb(SFX, 0.16, 1);
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = MUS.l[i] + SFX.l[i]; out.r[i] = MUS.r[i] + SFX.r[i]; }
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
