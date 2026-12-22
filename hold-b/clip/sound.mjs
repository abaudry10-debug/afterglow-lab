// La bande-son du clip « Holding B NEVER caught a Pokémon. », écrite en code : aucun son extérieur, aucune musique du jeu.
// Une berceuse de nuit (boîte à musique), puis une montée qui accélère avec les lancers ; chaque capture tinte (grave à gauche pour B, aigu à droite sans B).
// Silence avant l'égalité, puis la berceuse revient, seule, pendant la balle au ralenti.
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

function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }


const MUS = bus(), SFX = bus();
// la mineur → fa → do → sol : [basse, accord]
const CH = [[33, [57, 60, 64, 71]], [29, [57, 60, 65, 69]], [36, [55, 60, 64, 67]], [31, [55, 59, 62, 69]]];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
const chord = (t) => CH[Math.floor(t / 2) % 4];
function music() {
  // la boîte à musique, tout le clip sauf le silence d'avant l'égalité
  const MEL = [[88, 0, 0, 84, 83, 0, 79, 0], [81, 0, 0, 84, 88, 0, 86, 0], [84, 0, 0, 79, 76, 0, 79, 0], [83, 0, 86, 0, 91, 0, 86, 0]];
  for (let e = 0; e < DUR / E8; e++) {
    const t = e * E8, [root, c] = chord(t); if (t > 12.1 && t < 12.7) continue;
    const quiet = t >= 14.3, test = t >= 3 && t < 12.2, k = clamp((t - 3) / 9);
    const m = MEL[Math.floor(t / 2) % 4][e % 8]; if (m && t < DUR - 0.2) { celesta(MUS, t, m, quiet ? 0.17 : 0.13, 0.12); if (!test) bell(MUS, t, m - 12, 0.045, -0.2, 0.9); }
    pluck(MUS, t, c[ARP[e % 8]] + 12, test ? 0.10 + 0.08 * k : 0.055, e % 2 ? 0.4 : -0.4, 0.5);
    if (test) {
      if (t >= 7.5) pluck(MUS, t + 0.125, c[ARP[(e + 3) % 8]] + 24, 0.03 + 0.05 * k, e % 2 ? -0.5 : 0.5, 0.3);
      if (e % 2 === 0) kick(MUS, t, 0.42 + 0.22 * k, 95); if (e % 4 === 2 && t > 5) clap(MUS, t, 0.10 + 0.10 * k); hat(MUS, t + 0.125, 0.03 + 0.03 * k); if (t > 9) { hat(MUS, t, 0.03); hat(MUS, t + 0.0625, 0.02); }
      bass(MUS, t, E8 * 0.9, root + (e % 4 === 3 ? 12 : 0), 0.26 + 0.08 * k);
    }
    if (t >= 20 && e % 4 === 0) kick(MUS, t, 0.32, 85); if (t >= 22 && e % 2 === 0) kick(MUS, t, 0.3, 90);
  }
  for (let b = 0; b < 12; b++) { const t = b * 2, [root, c] = CH[b % 4], len = Math.min(2, b === 5 ? 1.9 : b === 6 ? 0.05 : 2); if (b === 6) continue; const k = t >= 4 && t < 12 ? (t - 2) / 10 : 0.25; pad(MUS, t, len - 0.1, c, 0.034 + 0.035 * k, 900 + 2400 * k, 0.35); if (t < 3 || t >= 14) bass(MUS, t, len - 0.1, root, 0.24); if (t >= 8 && t < 12) choir(MUS, t, len - 0.1, c.map((m) => m + 12), 0.028); }
  swell(MUS, 10.2, 2, 0.15); for (let i = 0; i < 16; i++) tom(MUS, 11.2 + i / 16, 0.08 + i * 0.016, 105 + i * 7);
  // l'égalité
  boom(MUS, T.same, 0.85); pad(MUS, T.same, 1.4, [57, 60, 64, 69, 76], 0.06, 3200, 0.02); choir(MUS, T.same, 1.3, [57, 64, 69, 72], 0.05); [69, 76, 81, 84, 88].forEach((m, i) => bell(MUS, T.same + i * 0.04, m, 0.08, (i - 2) * 0.25, 1.3)); kick(MUS, T.same + 0.45, 0.6, 110);
}
const whoosh = (t0, len, f0, f1, g, pan = 0, q = 1.4) => { const bp = svf(f0, q, 1); play(SFX, t0, len, (t) => { const u = t / len; bp.freq(f0 * (f1 / f0) ** u); return bp(wn()) * Math.sin(Math.PI * u); }, { gain: g, pan }); };
function knock(t0, g) { for (const [o, f] of [[0, 210], [0.21, 170]]) { let ph = 0; const bp = svf(1900, 3, 1); play(SFX, t0 + 0.05 + o, 0.16, (t) => { ph += TAU * f * (1 + 0.5 * Math.exp(-t * 60)) / SR; return Math.sin(ph) * env(t, 0.001, 0.05) + bp(wn()) * env(t, 0.0005, 0.012) * 0.8; }, { gain: g }); } INFO.cues.push({ T: t0, type: 'secousse' }); }
function burst(t0) { kick(SFX, t0, 0.6, 160); whoosh(t0, 0.5, 600, 7000, 0.3); swell(SFX, t0, 0.8, 0.12, false); [84, 88, 91, 96, 100].forEach((m, i) => celesta(SFX, t0 + 0.03 + i * 0.04, m, 0.09, (i - 2) * 0.3)); // la créature sort : deux petits cris inventés
  for (const [o, f, l] of [[0.22, 720, 0.12], [0.37, 980, 0.18]]) { let ph = 0; play(SFX, t0 + o, l, (t) => { ph += f * (1 + 0.35 * Math.sin(Math.PI * t / l) + 0.02 * Math.sin(TAU * 30 * t)) / SR; return tri(ph) * Math.sin(Math.PI * Math.min(1, t / l)); }, { gain: 0.13 }); } INFO.cues.push({ T: t0, type: 'évasion' }); }
function land(t0) { kick(SFX, t0, 0.55, 140); const bp = svf(900, 0.8, 1); play(SFX, t0, 0.25, (t) => bp(wn()) * env(t, 0.002, 0.05), { gain: 0.3 }); whoosh(t0 - 0.02, 0.35, 5000, 700, 0.14); INFO.cues.push({ T: t0, type: 'touche' }); }
function cues() {
  boom(SFX, 0, 0.35); knock(T.shake1, 0.5); knock(T.shake2, 0.6); burst(T.burst); whoosh(2.4, 0.7, 400, 2600, 0.16);
  // les lancers : chacun s'entend au début, puis on en garde au plus un toutes les 45 ms par côté
  const SC = [0, 2, 4, 7, 9]; let last = [-9, -9], n = [0, 0];
  for (let i = 0; i < PL.N; i++) { const t = PL.landT(i), k = clamp((t - 3) / 9); for (const s of [0, 1]) { const hit = (s ? PL.SIM.n : PL.SIM.b)[i], tt = t + s * 0.03; if (tt - last[s] < 0.045) continue; last[s] = tt; const p = s ? 0.55 : -0.55, g = 1 - 0.72 * k;
      let ph = 0; play(SFX, tt, 0.07, (x) => { ph += TAU * 190 / SR; return Math.sin(ph) * env(x, 0.001, 0.02); }, { gain: 0.24 * g, pan: p }); if (i < 9) whoosh(tt - 0.4, 0.4, 500, 1800, 0.05, p);
      if (hit) { const d = n[s]++ % 10; celesta(SFX, tt + 0.1, (s ? 84 : 72) + SC[d % 5] + 12 * Math.floor(d / 5) * (k > 0.4 ? 1 : 0), 0.13 * g, p); } } }
  { const lp = svf(500, 0.7, 1); play(SFX, 7.5, 4.7, (t) => { lp.freq(400 + 500 * t); return lp(wn()) * sm(t / 4.5) ; }, { gain: 0.10 }); } // la pluie de balles
  // le rembobinage, la balle au ralenti, l'étiquette
  whoosh(T.rewind - 0.05, 1.1, 5200, 260, 0.34, 0, 2); { let ph = 0; play(SFX, T.rewind, 0.95, (t) => { ph += (900 * Math.exp(-t * 1.9)) * (1 + 0.08 * Math.sin(TAU * 24 * t)) / SR; return tri(ph) * Math.sin(Math.PI * t / 0.95); }, { gain: 0.07 }); }
  { const lp = svf(220, 1.2, 1); play(SFX, T.back, T.flyEnd - T.back, (t) => { const u = t / 2.7; lp.freq(200 + 260 * Math.sin(Math.PI * u)); return lp(wn()) * Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(TAU * 1.9 * t)); }, { gain: 0.42 }); }
  { const t0 = T.back + 0.75; kick(SFX, t0, 0.5, 120); [76, 75].forEach((m, i) => bell(SFX, t0 + i * 0.12, m, 0.10, 0, 0.5)); INFO.cues.push({ T: t0, type: 'étiquette' }); }
  land(T.flyEnd); knock(T.sh1, 0.6); knock(T.sh2, 0.7); burst(T.burst2); kick(SFX, T.read, 0.5, 110); kick(SFX, T.read + 0.3, 0.5, 100); { let ph = 0; play(SFX, T.burst2 + 0.55, 0.12, (t) => { ph += (500 - 1500 * t) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * env(t, 0.001, 0.03); }, { gain: 0.08, pan: -0.3 }); }
  kick(SFX, T.throw3 - 0.05, 0.5, 130); whoosh(T.throw3, 0.65, 500, 3600, 0.26); land(T.land3);
  // la nuit : un souffle et des grillons
  { const a = svf(420, 0.6, 1); play(SFX, 0, DUR, (t) => a(wn()) * (0.7 + 0.3 * Math.sin(TAU * t / 6)), { gain: 0.035 }); } for (let t = 0.3; t < DUR - 0.5; t += 0.9 + rnd() * 0.7) { if (t > 6 && t < 14.5) continue; const p = rnd() * 1.4 - 0.7, f = 4100 + rnd() * 500; for (let i = 0; i < 4; i++) { let ph = 0; play(SFX, t + i * 0.055, 0.035, (s) => { ph += TAU * f / SR; return Math.sin(ph) * Math.sin(Math.PI * s / 0.035); }, { gain: 0.014, pan: p }); } }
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
