// La bande-son du clip « What if light was SLOW? », écrite en code : aucun son extérieur.
// L'idée : le son voyage comme la lumière. Chaque clic lance une note qui revient en écho quand la lumière touche le village ;
// au miroir, chaque phrase est rejouée une seconde plus tard ; pendant la course tout monte (devant), puis tout descend (derrière).
// Outils et instruments repris de animal-eyes/clip/sound.mjs.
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
const E8 = 0.25, T = PL.T; // 120 BPM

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
function swell(b, t0, len, g = 0.12, up = true) { // cymbale qui enfle (bruit filtré)
  const hp = svf(3000, 0.7, 2);
  play(b, t0, len, (t) => { const k = t / len, a = up ? k ** 2.2 : (1 - k) ** 2; return hp(wn()) * a; }, { gain: g });
}
function boom(b, t0, g = 0.8) { kick(b, t0, g, 70); const lp = svf(200, 0.7, 0); play(b, t0, 2.5, (t) => { lp.freq(120 + 900 * Math.exp(-t * 3)); return lp(wn()) * Math.exp(-t * 1.7); }, { gain: g * 0.5 }); }
function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }



const MUS = bus(), SFX = bus();
// la mineur 9 → fa → do → sol : [basse, accord]
const CH = [[33, [57, 60, 64, 71]], [29, [57, 60, 65, 72]], [36, [55, 60, 64, 67]], [31, [55, 59, 62, 69]]];
const ARP = [0, 2, 1, 3, 2, 3, 1, 2];
function brass(b, t0, m, len, g, pan = 0) { const lp = svf(900, 0.9, 0); let p1 = rnd(), p2 = rnd(); play(b, t0, len + 0.12, (t) => { p1 += mtof(m) * 1.003 / SR; p2 += mtof(m) * 0.997 / SR; lp.freq(700 + 2600 * Math.min(1, t / 0.05) * Math.exp(-t * 2.2)); return lp(saw(p1) + saw(p2)) * 0.5 * adsr(t, len, 0.018, 0.1); }, { gain: g, pan }); }
function music() {
  for (let e = 0; e < DUR / E8; e++) {
    const t = e * E8, i = Math.floor(t / 2) % 4, [root, c] = CH[i], k = e % 8, pl = c[ARP[k]], pan = k % 2 ? 0.4 : -0.4;
    if (t < 8.75) { // la bulle : une boîte à musique, une pulsation douce ; tout s'allège quand la lampe s'éteint
      const off = t >= 5 && t < 6; celesta(MUS, t, pl + 12, off ? 0.05 : 0.10, pan); if (!off) { if (k % 4 === 0) kick(MUS, t, 0.42, 90); if (k % 2 === 0) bass(MUS, t, 0.42, root + 12, 0.26); if (t >= 2.5) { hat(MUS, t + 0.125, 0.03); if (k % 4 === 2) snare(MUS, t, 0.10); } if (t >= 6) pluck(MUS, t, pl + 24, 0.07, -pan); }
    } else if (t < 13) { // le miroir : une phrase, puis la même, une seconde plus tard, de l'autre côté
      if (k % 4 === 0) { bass(MUS, t, 0.7, root + 12, 0.24); kick(MUS, t, 0.28, 85); }
      if (t >= 10 && t < 11) { const n = [76, 79, 83, 81][k]; pluck(MUS, t, n - 12, 0.22, 0.45, 0.4); bell(MUS, t, n, 0.08, 0.4, 0.7); bell(MUS, t + PL.LAG, n, 0.05, -0.55, 0.9); pluck(MUS, t + PL.LAG, n - 12, 0.10, -0.6, 0.4); }
      if (t >= 12) tom(MUS, t, 0.10 + (t - 12) * 0.14, 90 + (t - 12) * 50);
    } else if (t < 19.25) { // la course : la même grille, de plus en plus vite et de plus en plus haut
      const back = t >= 16.75 && t < 18, up = t >= 18 ? 12 : 0, n = t >= 14.5 ? 4 : 2, g = back ? 0.05 : 0.10; for (let q = 0; q < n; q++) pluck(MUS, t + q * E8 / n, c[(ARP[k] + q) % 4] + (back ? -12 : 12 + up), g, ((q / n) * 2 - 1) * 0.6, 0.3);
      if (k % 2 === 0) { kick(MUS, t, back ? 0.35 : 0.55, back ? 70 : 110); } if (!back) { if (k % 4 === 2) { clap(MUS, t, 0.15); snare(MUS, t, 0.16); } hat(MUS, t + 0.125, 0.05); } bass(MUS, t, 0.22, root + (k % 2 && !back ? 12 : 0) + (back ? 0 : 12), 0.32);
      if (t >= 14.5 && !back && k % 2 === 0) brass(MUS, t, c[[3, 2, 3, 1][k >> 1]] + 12, 0.4, 0.09, 0.1);
    } else if (t < 22.25) { if (k % 2 === 0 && t >= 19.5) celesta(MUS, t, pl + 24, 0.06, pan); if (k % 4 === 0 && t >= 19.5) bass(MUS, t, 0.9, [36, 31][Math.floor(t / 1.5) % 2], 0.22); } // le soleil : large, calme
  }
  [0, 2, 4, 6].forEach((t, i) => pad(MUS, t, i === 2 ? 0.95 : 1.9, CH[i % 4][1], 0.045, 1300, t ? 0.3 : 0.05)); choir(MUS, 6, 2.4, [67, 71, 74], 0.03);
  pad(MUS, 8.75, 1.2, [52, 57, 64], 0.03, 1100, 0.3); pad(MUS, 10, 1.9, CH[1][1], 0.035, 1200, 0.3); pad(MUS, 12, 0.95, CH[2][1], 0.04, 1800, 0.4);
  pad(MUS, 13, 1, CH[2][1], 0.05, 2200, 0.1); pad(MUS, 14, 1.95, CH[3][1], 0.055, 2800, 0.05); pad(MUS, 16, 0.75, CH[0][1], 0.055, 3000, 0.05); pad(MUS, 16.75, 1.2, [45, 48, 52], 0.08, 420, 0.1); pad(MUS, 18, 1.3, CH[1][1].map((x) => x + 12), 0.06, 4200, 0.05); choir(MUS, 18, 1.2, [69, 72, 77, 81], 0.05);
  pad(MUS, 19.45, 2.7, [48, 55, 60, 64, 67, 74], 0.075, 3000, 0.03); choir(MUS, 19.45, 2.5, [67, 72, 76, 79], 0.06);
  swell(MUS, 12, 1.0, 0.10); swell(MUS, 18.2, 1.2, 0.20); swell(MUS, 21.4, 0.85, 0.07);
}
const whoosh = (t0, len, f0, f1, g, pan = 0, q = 1.4) => { const bp = svf(f0, q, 1); play(SFX, t0, len, (t) => { const u = t / len; bp.freq(f0 * (f1 / f0) ** u); return bp(wn()) * Math.sin(Math.PI * u); }, { gain: g, pan }); };
const chirp = (t0, f0, f1, l, g, pan = 0, wave = tri) => { let ph = 0; play(SFX, t0, l, (t) => { ph += f0 * (f1 / f0) ** (t / l) / SR; return wave(ph) * Math.sin(Math.PI * Math.min(1, t / l)); }, { gain: g, pan }); };
const cue = (T0, type) => INFO.cues.push({ T: T0, type });
function cues() {
  const click = (t, on) => { const hp = svf(2600, 1.2, 1); play(SFX, t, 0.05, (x) => hp(wn()) * env(x, 0.0004, 0.008), { gain: 0.8 }); let ph = 0; play(SFX, t, 0.12, (x) => { ph += (on ? 190 : 130) * Math.exp(-x * 6) / SR; return Math.sin(TAU * ph) * env(x, 0.001, 0.035); }, { gain: 0.55 }); };
  const jump = (t, g = 0.10, pan = 0, l = 0.42) => chirp(t - l, 260, 620, 0.16, g, pan), land = (t, g = 0.4, pan = 0) => { const lp = svf(500, 0.8, 0); play(SFX, t, 0.12, (x) => lp(wn()) * env(x, 0.001, 0.025), { gain: g, pan }); };
  // une bulle de lumière : la note part, un souffle grandit, et le village répond quand la lumière l'atteint (18 à 60 m : 1,5 à 5 s)
  const bubble = (t, ms, g = 0.12, echo = 1) => { ms.forEach((m, i) => bell(SFX, t + i * 0.03, m, g, (i - 1) * 0.3, 1.4)); whoosh(t, 1.6, 240, 1500, 0.16, 0, 0.8); [18, 27, 38].forEach((d, i) => { const u = t + d / PL.C; if (echo && u < 9) bell(SFX, u, ms[0] + 12, g * 0.28 / (i + 1), i % 2 ? 0.6 : -0.6, 0.8); }); };
  click(0, true); bubble(0, [64, 71, 76], 0.10); cue(0, 'bulle');
  whoosh(3.05, 0.35, 3200, 700, 0.20); kick(SFX, 3.4, 0.45, 90); cue(3.4, '43 km/h');
  jump(T.off); click(T.off, false); whoosh(T.off, 0.9, 1500, 160, 0.26); cue(T.off, 'éteinte');
  [[T.r1, 64], [T.r2, 69], [T.r3, 76]].forEach(([t, m]) => { jump(t); click(t, true); bubble(t, [m, m + 7, m + 12], 0.14); kick(SFX, t, 0.45, 100); cue(t, 'éclair'); });
  jump(T.on2); click(T.on2, true); bubble(T.on2, [60, 67, 72], 0.10, 0); cue(T.on2, 'allumée'); jump(9.15, 0.07); land(9.15, 0.3);
  // le miroir : le saut à droite, son reflet une seconde plus tard à gauche
  for (const j of [T.jump1, T.jump2]) { jump(j + 0.42, 0.16, 0.4); land(j + 0.55, 0.6, 0.4); chirp(j + PL.LAG, 260, 620, 0.16, 0.10, -0.7); land(j + PL.LAG + 0.55, 0.35, -0.7); cue(j, 'saut'); cue(j + PL.LAG, 'reflet'); }
  // la course : les pas suivent la distance, chaque arche passe en soufflant ; le vent monte avec la vitesse
  let s0 = null, a0 = null; for (let f = 13.35 * 240; f < 19.35 * 240; f++) { const t = f / 240, x = PL.runX(t), s = Math.floor(x / 1.45), a = Math.floor((x - 12 + 3) / 8); if (s0 !== null && s !== s0) land(t, 0.32); if (a0 !== null && a !== a0 && x > 7) { const back = t > 16.75 && t < 18; whoosh(t - 0.12, 0.3, back ? 900 : 2400, back ? 250 : 700, 0.22, 0, 1.2); } s0 = s; a0 = a; }
  { const bp = svf(500, 0.8, 1); play(SFX, 13.4, 6, (x) => { const t = 13.4 + x, b = PL.beta(t), back = sm((t - 16.4) / 0.5) * (1 - sm((t - 17.8) / 0.4)); bp.freq((300 + 2600 * b * b) * (1 - 0.8 * back)); return bp(wn()) * (0.1 + b * b); }, { gain: 0.24 }); let ph = 0; play(SFX, 14, 5.4, (x) => { const t = 14 + x, b = PL.beta(t), back = sm((t - 16.4) / 0.5) * (1 - sm((t - 17.8) / 0.4)); ph += 110 * (1 + 2.2 * b * b) * (1 - 0.62 * back) / SR; return (tri(ph) + 0.4 * tri(ph * 1.503)) * Math.min(1, x) * 0.6; }, { gain: 0.07 }); }
  boom(SFX, 16.85, 0.5); cue(16.85, 'derrière'); boom(SFX, 18.1, 0.35); cue(18.1, 'courbe');
  boom(SFX, T.flash + 0.03, 0.75); [72, 76, 79, 84, 88].forEach((m, i) => bell(SFX, T.flash + 0.03 + i * 0.05, m, 0.08, (i - 2) * 0.3, 1.6)); cue(T.flash, 'soleil');
  // le soleil s'éteint : tout s'arrête ; un cœur, puis le clic qui relance la boucle
  whoosh(T.dark, 0.8, 1800, 70, 0.34, 0, 0.8); kick(SFX, T.dark, 0.6, 60); cue(T.dark, 'noir'); for (const t of [22.9, 23.05]) kick(SFX, t, 0.3, 58); jump(T.relight); click(T.relight, true); [64, 71, 76].forEach((m, i) => bell(SFX, T.relight + i * 0.03, m, 0.07, (i - 1) * 0.3, 0.4)); cue(T.relight, 'relance');
  { const a = svf(420, 0.6, 1); play(SFX, 0, DUR, (t) => a(wn()) * (0.6 + 0.4 * Math.sin(TAU * t / 6)), { gain: 0.035 }); } // la mer
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.28, 1.3); reverb(SFX, 0.16, 1);
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = MUS.l[i] + SFX.l[i]; out.r[i] = MUS.r[i] + SFX.r[i]; }
  for (let i = N - 1200; i < N; i++) { const g = (N - i) / 1200; out.l[i] *= g; out.r[i] *= g; }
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
