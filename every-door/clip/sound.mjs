// La bande-son du clip « Every door makes the game more real. », écrite en code : aucun son extérieur.
// Le même thème traverse les mondes et change d'instruments à chaque porte (bips → FM → batterie → marimba → tambours et pluie → cloches →
// synthés → sous l'eau → orgue et chœur → orchestre), se tait devant la porte géante, puis laisse place à une vraie chambre.
// Outils et instruments repris de every-jump/clip/sound.mjs.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.json');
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

// ── la musique ──
const BAR = 2, E8 = 0.25, T0 = 0.5;
const at = (bar, e = 0) => T0 + bar * BAR + e * E8;
const C = PL.CROSS, wd = (t) => { let k = 0; while (k < 10 && t >= C[k + 1] - 1e-4) k++; return k; }; // monde où est Pixel
const CH = [[48, 52, 55], [43, 50, 55, 59], [45, 52, 57, 60], [41, 48, 53, 57], [48, 52, 55, 60], [43, 50, 55, 59], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]];
const ROOT = [36, 31, 33, 29, 36, 31, 33, 29, 31];
const TH = [
  [[0, 76, 2], [2, 79, 2], [4, 84, 2], [6, 83, 1], [7, 79, 1]], [[0, 74, 2], [2, 79, 2], [4, 83, 2], [6, 81, 1], [7, 79, 1]],
  [[0, 72, 2], [2, 76, 2], [4, 81, 2], [6, 79, 1], [7, 76, 1]], [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 86, 2]],
  [[0, 88, 3], [3, 86, 1], [4, 84, 2], [6, 79, 2]], [[0, 86, 3], [3, 84, 1], [4, 83, 2], [6, 79, 2]],
  [[0, 84, 2], [2, 81, 2], [4, 84, 2], [6, 88, 2]], [[0, 89, 3], [3, 88, 1], [4, 84, 2], [6, 81, 2]], [[0, 86, 6]]];
function square(b, t0, len, m, g, duty = 0.5, pan = 0) { const f = mtof(m), lp = svf(7000, 0.7, 0); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return lp((ph % 1) < duty ? 1 : -1) * Math.exp(-t * 2.2); }, { gain: g, pan }); }
function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g, d = 0.07) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25 + d, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, d) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }
function marimba(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 1, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 30) + 0.12 * Math.sin(TAU * f * 9.2 * t) * Math.exp(-t * 60)) * env(t, 0.0015, 0.22), { gain: g, pan }); }
function lead(b, t0, len, m, g, cut = 2600) { const f = mtof(m), lp = svf(cut, 1.2, 0); let a = rnd(), c = rnd(); play(b, t0, len + 0.15, (t) => { a += f * 1.004 / SR; c += f * 0.996 / SR; lp.freq(cut * (0.5 + Math.exp(-t * 5))); return lp(saw(a) + saw(c)) * 0.5 * adsr(t, len, 0.006, 0.15); }, { gain: g }); }
function organ(b, t0, len, m, g, pan = 0) { const f = mtof(m), H = [[0.5, 0.5], [1, 1], [2, 0.6], [3, 0.28], [4, 0.3], [6, 0.12], [8, 0.12]]; play(b, t0, len + 0.3, (t) => { let v = 0; for (const [h, a] of H) v += a * Math.sin(TAU * f * h * t * (1 + 0.0004 * h)); return v * 0.4 * adsr(t, len, 0.03, 0.28); }, { gain: g, pan }); }
function piano(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 3, (t) => { let v = 0; for (let h = 1; h < 7; h++) v += Math.sin(TAU * f * h * Math.sqrt(1 + 0.0004 * h * h) * t) / h ** 1.4 * Math.exp(-t * (0.9 + 0.9 * h)); return v * Math.min(1, t / 0.003); }, { gain: g, pan }); }
function creak(b, t0, len, g, f0 = 260) { // bois qui grince : impulsions irrégulières dans deux résonances
  const r1 = svf(f0 * 2.3, 9, 1), r2 = svf(f0 * 5.1, 11, 1); let ph = 0;
  play(b, t0, len, (t) => { const k = t / len, f = f0 * 0.16 * (0.6 + 1.1 * Math.sin(Math.PI * k) + 0.25 * Math.sin(t * 31)); ph += f / SR; let x = 0; if (ph >= 1) { ph -= 1; x = 22 * (0.6 + 0.4 * rnd()); } r1.freq(f0 * 2.3 * (1 + 0.35 * k)); return (r1(x) + 0.7 * r2(x)) * Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.6; }, { gain: g });
}
const CHIP = bus(), MUS = bus(), SEA = bus(), SFX = bus(), ROOM = bus(), TV = bus();

function music() {
  for (let bar = 0; bar < 9; bar++) {
    const c = CH[bar];
    for (const [e, m, d] of TH[bar]) {
      const t = at(bar, e), w = wd(t), len = d * E8; if (t > 17.2) continue;
      if (w <= 1) square(CHIP, t, len * 0.92, m, 0.15, w ? 0.25 : 0.5);
      if (w === 2) { bell(MUS, t, m, 0.13, 0.1, 0.6); square(CHIP, t, len * 0.9, m, 0.05, 0.25); }
      if (w === 3) { lead(MUS, t, len * 0.8, m - 12, 0.10, 2200); bell(MUS, t, m, 0.06, 0.2, 0.5); }
      if (w === 4) { marimba(MUS, t, m, 0.26, 0.1); marimba(MUS, t + 0.125, m, 0.09, -0.4); pluck(MUS, t, m - 12, 0.08, -0.2); }
      if (w === 5) { pad(MUS, t, len * 0.95, [m - 24, m - 12], 0.075, 1100, 0.05); marimba(MUS, t, m - 12, 0.12); }
      if (w === 6) { celesta(MUS, t, m, 0.15, -0.15); bell(MUS, t, m + 12, 0.04, 0.3, 0.9); pad(MUS, t, len * 0.95, [m], 0.035, 3200, 0.05); }
      if (w === 7) { lead(MUS, t, len * 0.85, m - 12, 0.15, 3400); lead(MUS, t + 0.1875, len * 0.5, m - 12, 0.04, 1800); }
      if (w === 8) { lead(SEA, t, len, m - 12, 0.14, 1500); celesta(SEA, t, m, 0.16, 0.2); }
      if (w === 9) { organ(MUS, t, len * 0.96, m, 0.075); organ(MUS, t, len * 0.96, m - 12, 0.06, 0.2); choir(MUS, t, len * 0.95, [m - 12], 0.05); }
      if (w === 10) { pad(MUS, t, len * 0.97, [m, m - 12], 0.07, 3800, 0.04); choir(MUS, t, len * 0.95, [m - 12], 0.06); bell(MUS, t, m, 0.08, 0.2, 1); }
    }
    for (let q = 0; q < 16; q++) {
      const t = at(bar, q / 2), w = wd(t), e = q >> 1, on = q % 2 === 0; if (t > 17.2) continue;
      const B = w === 8 ? SEA : MUS;
      if (w === 1 || w === 2) { if (on && e % 2 === 0) { const f = mtof(ROOT[bar] + 12); let ph = 0; play(CHIP, t, E8 * 1.7, (s) => { ph += f / SR; return tri(ph) * Math.exp(-s * 3); }, { gain: 0.26 }); } square(CHIP, t, 0.11, c[q % c.length] + 24, 0.03, 0.125, q % 2 ? 0.4 : -0.4); if (w === 2 && on) hat(MUS, t, 0.05); if (w === 2 && on && e % 4 === 2) snare(MUS, t, 0.12); if (w === 2 && on && e % 4 === 0) kick(MUS, t, 0.35, 95); }
      if (w === 3) { if ([0, 5, 8, 11].includes(q)) kick(MUS, t, 0.55, 100); if (q % 8 === 4) snare(MUS, t, 0.24); hat(MUS, t, on ? 0.055 : 0.035); if (on) bass(MUS, t, E8 * 0.9, ROOT[bar] + (e % 4 === 3 ? 12 : 0), 0.3); }
      if (w === 4) { if (on && e % 4 === 0) kick(MUS, t, 0.42, 90); if (q % 8 === 4) clap(MUS, t, 0.10); jingle(MUS, t, on ? 0.02 : 0.035, 0.4); if (q % 4 === 0) bass(MUS, t, E8 * 1.6, ROOT[bar] + (q % 8 ? 7 : 0), 0.3); if (q % 4 === 2) for (const m of c.slice(1)) pluck(MUS, t, m + 12, 0.07, 0.3, 0.3); }
      if (w === 5) { if ([0, 3, 6, 8, 11, 14, 15].includes(q)) tom(MUS, t, q % 8 === 0 ? 0.55 : 0.3, q % 3 ? 120 : 78); if (q === 0) pad(MUS, t, 1.9, [ROOT[bar], ROOT[bar] + 12], 0.08, 500, 0.1); }
      if (w === 6) { if (on) jingle(MUS, t, 0.07, 0.25); if (on && e % 4 === 0) kick(MUS, t, 0.4, 90); if (q % 8 === 4) snare(MUS, t, 0.14); if (q % 4 === 0) bass(MUS, t, E8 * 1.8, ROOT[bar] + (q % 8 ? 7 : 0), 0.3); celesta(MUS, t, c[q % c.length] + 36, 0.035, q % 2 ? 0.5 : -0.5); }
      if (w === 7) { if (on && e % 2 === 0) kick(MUS, t, 0.62, 100); if (q % 8 === 4) snare(MUS, t, 0.30, 0.13); hat(MUS, t, on ? 0.03 : 0.055); lead(MUS, t, 0.09, ROOT[bar] + (q % 4 === 3 ? 12 : 0), 0.26, 900); square(MUS, t, 0.1, c[(q * 3) % c.length] + 24, 0.028, 0.25, q % 2 ? 0.6 : -0.6); }
      if (w === 8) { if (on && e % 4 === 0) kick(SEA, t, 0.6, 80); if (q % 4 === 0) bass(SEA, t, E8 * 1.8, ROOT[bar] + 12, 0.35); pluck(SEA, t, c[(q * 5) % c.length] + 24, 0.12, q % 2 ? 0.5 : -0.5); }
      if (w === 9) { if (q % 4 === 0) organ(MUS, t, E8 * 1.95, ROOT[bar], 0.11); if (q % 8 === 0) tom(MUS, t, 0.4, 70); }
      if (w === 10 && t < 17) { if (on) tom(MUS, t, 0.22 + 0.03 * e, 90 + e * 6); if (q % 4 === 0) { kick(MUS, t, 0.5, 85); bass(MUS, t, E8 * 1.9, ROOT[bar], 0.36); } }
    }
    for (const h of [0, 2, 4, 6]) { const t = at(bar, h), w = wd(t); if (t > 16.9) continue; const cc = c.map((m) => m + 12);
      if (w === 3 || w === 4) pad(MUS, t, 0.5, cc, 0.018, 1500, 0.05);
      if (w === 6 || w === 7) pad(MUS, t, 0.5, cc, 0.032, w === 7 ? 1800 : 2400, 0.05);
      if (w === 8) pad(SEA, t, 0.5, [...c, ...cc], 0.05, 1600, 0.12);
      if (w === 9) { cc.forEach((m, k) => organ(MUS, t, 0.49, m, 0.030, (k - 1.5) * 0.3)); choir(MUS, t, 0.5, cc, 0.045); }
      if (w === 10) { pad(MUS, t, 0.5, [...cc, c[1] + 24], 0.050, 2800, 0.05); choir(MUS, t, 0.5, cc, 0.05); } }
  }
  // la toute première demi-seconde : l'élan, en bips
  [[0, 67], [0.125, 71], [0.25, 74], [0.375, 77]].forEach(([t, m]) => square(CHIP, t, 0.11, m, 0.13));
  // devant la porte géante : dernier accord qui s'éteint, puis presque rien
  [43, 50, 55, 62].forEach((m) => pad(MUS, 17, 0.7, [m], 0.05, 1400, 0.05)); choir(MUS, 17, 0.6, [55, 62, 67], 0.04); boom(MUS, 17, 0.45);
  // la lumière : montée
  swell(MUS, 18.75, 0.78, 0.22); choir(MUS, 18.8, 0.7, [60, 64, 67, 72], 0.06); pad(MUS, 18.8, 0.7, [48, 60, 64, 67, 72, 76], 0.05, 4200, 0.5);
  // la chambre : quelques notes de piano, comme d'une autre pièce
  [[19.95, 64], [20.45, 67], [20.95, 72], [21.7, 71], [21.95, 67], [22.45, 62], [22.45, 55]].forEach(([t, m], i) => piano(ROOM, t, m, 0.13, i % 2 ? 0.15 : -0.15));
  // le téléviseur joue le thème en bips ; il prend toute la place quand on y entre
  const tv = [[20.5, 76], [21, 79], [21.5, 84], [22, 83], [22.25, 79], [22.5, 74], [23, 79]]; tv.forEach(([t, m]) => square(TV, t, 0.24, m, 0.10));
  [[23.25, 76], [23.375, 79], [23.5, 84], [23.625, 88], [23.75, 91]].forEach(([t, m]) => square(CHIP, t, 0.115, m, 0.11));
}
function cues() {
  const cue = (T, type) => INFO.cues.push({ T, type });
  for (let k = 1; k <= 10; k++) {
    const o = Math.max(0, PL.OPEN[k]), t = C[k], early = k <= 3;
    // la porte s'ouvre
    if (early) { let ph = 0; play(SFX, o, 0.28, (s) => { ph += (260 + 900 * s * k) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-s * 8); }, { gain: 0.05 }); if (k === 3) creak(SFX, o, 0.4, 0.10, 330); }
    else if (k === 8) { const bp = svf(1200, 1.5, 1); play(SFX, o, 0.4, (s) => { bp.freq(700 + 5000 * s); return bp(wn()) * Math.sin(Math.PI * s / 0.4); }, { gain: 0.16 }); }
    else { creak(SFX, o, 0.45, 0.17, k === 5 || k === 6 ? 210 : 280); kick(SFX, o, 0.16, 180); }
    cue(o, 'ouvre' + k);
    // il la franchit : souffle, choc, petit accord qui monte d'un cran à chaque porte
    const lp = svf(300, 0.9, 1); play(SFX, t - 0.22, 0.7, (s) => { lp.freq(400 + 6500 * Math.exp(-(((s - 0.24) / 0.16) ** 2))); return lp(wn()) * Math.exp(-(((s - 0.24) / 0.13) ** 2)); }, { gain: 0.30 });
    kick(SFX, t, 0.55, 130); const SC = [0, 2, 4, 7, 9]; for (let i = 0; i < 5; i++) { const n = Math.floor(k / 2) + i, m = 72 + SC[n % 5] + 12 * Math.floor(n / 5); early ? square(SFX, t + i * 0.045, 0.12, m, 0.035, 0.25, (i - 2) * 0.3) : celesta(SFX, t + i * 0.045, m, 0.06, (i - 2) * 0.3); }
    cue(t, 'porte' + k);
  }
  // les pas, selon le sol
  const G = PL.G; const step = (t, w) => {
    if (w <= 2) return play(SFX, t, 0.03, (s) => ((s * 420) % 1 < 0.5 ? 1 : -1) * Math.exp(-s * 90), { gain: 0.035 });
    const P = { 3: [900, 1.2, 0.02, 0.09], 4: [420, 3, 0.03, 0.20], 5: [2600, 0.8, 0.05, 0.10], 6: [3400, 0.7, 0.06, 0.09], 7: [1900, 0.9, 0.035, 0.09], 8: [300, 1, 0.06, 0.10], 9: [350, 1, 0.04, 0.12], 10: [1300, 1.6, 0.02, 0.12] }[w], f = svf(P[0] * (0.9 + 0.2 * rnd()), P[1], 1); play(SFX, t, P[2] * 6, (s) => f(wn()) * env(s, w === 6 ? 0.012 : 0.001, P[2]), { gain: P[3], pan: rnd() * 0.3 - 0.15 });
  };
  for (let i = 1; i < G.length; i++) { const t = i / 60; if (t > 18.2) break; for (const ph of [0.6, 1.1, 3.3, 3.8]) if (Math.floor((G[i] - ph) / TAU) > Math.floor((G[i - 1] - ph) / TAU) && !C.some((c) => c && Math.abs(t - c) < 0.25)) step(t, wd(t)); }
  // les ambiances
  const amb = (t0, t1, f, q, g, mode = 1, w = 0.45) => { const a = svf(f, q, mode), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / 0.25) * sm((n - t) / 0.25) * (0.75 + 0.25 * Math.sin(TAU * w * t)), { gain: g }); };
  amb(C[4], C[5] + 0.2, 700, 0.5, 0.09, 1, 0.5); amb(C[5] - 0.1, C[6] + 0.2, 3800, 0.4, 0.11, 1, 0.2); amb(C[5], C[6] + 0.2, 500, 0.5, 0.06); amb(C[6], C[7] + 0.2, 900, 1.2, 0.05, 1, 0.9); amb(C[7], C[8] + 0.1, 140, 0.7, 0.10, 1, 0.3); amb(C[8], C[9] + 0.1, 220, 0.8, 0.16, 1, 0.6); amb(C[10], 19.3, 600, 1.0, 0.06, 1, 0.35);
  for (const t0 of [8.98, 9.98]) { const lp = svf(160, 0.8, 0); play(SFX, t0, 1.6, (t) => { lp.freq(90 + 900 * Math.exp(-t * 7)); return lp(wn()) * Math.exp(-t * 2.2) * (1 + 0.6 * Math.sin(t * 23)); }, { gain: t0 < 9.5 ? 0.9 : 0.45 }); cue(t0, 'tonnerre'); }
  for (let i = 0; i < 26; i++) { const t0 = C[8] + rnd() * 1.6, f = 380 + rnd() * 700; let ph = 0; play(SFX, t0, 0.09, (t) => { ph += f * (1 + 9 * t) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.09); }, { gain: 0.05, pan: rnd() * 1.4 - 0.7 }); }
  for (const [t0, f] of [[4.2, 2100], [6.3, 1900], [6.9, 2000]]) for (let i = 0; i < 2; i++) { let ph = 0; play(SFX, t0 + i * 0.2, 0.16, (t) => { ph += (f - 2600 * t + 500 * Math.sin(t * 40)) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.16); }, { gain: t0 < 5 ? 0 : 0.03, pan: 0.5 }); }
  // la porte géante : un petit coup de museau, un long grincement, un grondement
  { let ph = 0; play(SFX, PL.PUSH - 0.32, 0.22, (t) => { ph += (520 + 260 * Math.sin(t * 14)) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.22) ** 1.5; }, { gain: 0.045 }); } cue(PL.PUSH, 'pousse');
  kick(SFX, PL.PUSH, 0.6, 80); creak(SFX, PL.PUSH + 0.02, 0.85, 0.34, 120); { const lp = svf(90, 0.8, 0); play(SFX, PL.PUSH, 0.95, (t) => lp(wn()) * sm(t / 0.5), { gain: 0.8 }); }
  // la chambre : air, oiseaux dehors, griffes sur le parquet, téléviseur, halètement
  { const a = svf(320, 0.6, 1); play(ROOM, 19.42, 4.3, (t) => a(wn()) * sm(t / 0.3) * sm((4.3 - t) / 0.7), { gain: 0.035 }); }
  for (const [t0, f, n] of [[19.75, 3600, 3], [20.7, 4300, 4], [21.55, 3300, 2], [22.2, 4000, 4]]) for (let i = 0; i < n; i++) { let ph = 0; play(ROOM, t0 + i * 0.105, 0.075, (s) => { ph += (f + 1100 * Math.sin(s * 70 + i)) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * s / 0.075); }, { gain: 0.022, pan: -0.55 }); }
  for (let t = 19.62, i = 0; t < 21.2; t += i % 2 ? 0.115 : 0.075, i++) { const rug = t > 20.35, f = svf(rug ? 260 : 3100 + 700 * rnd(), rug ? 0.9 : 3, 1); play(ROOM, t, 0.09, (s) => f(wn()) * env(s, 0.0008, rug ? 0.018 : 0.006), { gain: rug ? 0.10 : 0.17, pan: rnd() * 0.3 - 0.15 }); cue(t, 'griffes'); }
  for (let i = 0; i < 6; i++) { const bp = svf(1500, 1.1, 1); play(ROOM, 21.35 + i * 0.24, 0.17, (s) => bp(wn()) * Math.sin(Math.PI * s / 0.17) ** 2, { gain: i % 2 ? 0.035 : 0.055 }); }
  // il saute dans l'écran
  { const bp = svf(700, 1.2, 1); play(SFX, 22.95, 0.4, (t) => { bp.freq(400 + 5200 * t); return bp(wn()) * Math.sin(Math.PI * t / 0.4) ** 1.4; }, { gain: 0.34 }); } cue(23.3, 'écran');
  { let ph = 0; play(SFX, 23.29, 0.42, (t) => { ph += 1700 * Math.exp(-t * 6) * (Math.floor(t * 40) % 2 ? 1.5 : 1) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * Math.exp(-t * 7); }, { gain: 0.10 }); } kick(SFX, 23.29, 0.6, 140); for (let i = 0; i < 14; i++) square(SFX, 23.33 + i * 0.028, 0.03, 96 - ((i * 5) % 17), 0.03, 0.5, rnd() - 0.5);
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.24, 1.2); reverb(SEA, 0.5, 1.5); reverb(SFX, 0.14, 1); reverb(ROOM, 0.12, 0.45);
  for (const ch of [SEA.l, SEA.r]) { const a = svf(1100, 0.8, 0); for (let i = 0; i < N; i++) ch[i] = a(ch[i]) * 0.85; }
  // le téléviseur : petit haut-parleur (200–3 200 Hz)
  for (const ch of [TV.l, TV.r]) { const a = svf(420, 0.8, 2), b = svf(2600, 0.9, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])) * (0.28 + 0.5 * sm((i / SR - 22.6) / 0.8)); }
  const out = bus(); for (let i = 0; i < N; i++) { const t = i / SR, g = t < 17.5 ? 1 : t < 19.44 ? 1 : 1, r = 1.5; const cut = t > 19.46 && t < 19.62 ? 1 - sm((t - 19.46) / 0.16) : t >= 19.62 && t < 22.9 ? 0 : 1; out.l[i] = CHIP.l[i] + (MUS.l[i] + SEA.l[i]) * g * cut + SFX.l[i] + ROOM.l[i] * r + TV.l[i]; out.r[i] = CHIP.r[i] + (MUS.r[i] + SEA.r[i]) * g * cut + SFX.r[i] + ROOM.r[i] * r + TV.r[i]; }
  for (let i = N - 400; i < N; i++) { const g = (N - i) / 400; out.l[i] *= g; out.r[i] *= g; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0), h = svf(30, 0.7, 2); for (let i = 0; i < N; i++) ch[i] = h(b(a(ch[i]))); }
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
