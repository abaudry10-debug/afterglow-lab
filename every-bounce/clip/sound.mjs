// La bande-son du clip « Every bounce, Opus 5.6 makes this world prettier. », écrite en code : aucun son extérieur, aucun enregistrement.
// Le Canon de Pachelbel (vers 1680, domaine public) : chaque rebond EST une note de la mélodie (plan.js porte la partition).
// L'instrument évolue avec le monde : bip, boîte à musique, verre, piano, cordes, chœur, orchestre. La fin s'enchaîne avec le début.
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

// ── la musique ──
const BASS = [50, 45, 47, 42, 43, 38, 43, 45], CH = [[62, 66, 69], [61, 64, 69], [59, 62, 66], [57, 61, 66], [59, 62, 67], [57, 62, 66], [59, 62, 67], [61, 64, 69]];
function beep(b, t0, m, g, len = 0.5) { const f = mtof(m); play(b, t0, len, (t) => (Math.sin(TAU * f * t) + 0.12 * Math.sin(TAU * f * 3 * t)) * env(t, 0.004, len * 0.32), { gain: g }); }
function box(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 2, (t) => Math.sin(TAU * f * t) * env(t, 0.001, 0.5) + 0.28 * Math.sin(TAU * f * 5.4 * t) * env(t, 0.001, 0.05) + 0.2 * Math.sin(TAU * f * 2.0 * t) * env(t, 0.001, 0.25), { gain: g, pan }); } // boîte à musique
function glass(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 2.6, (t) => Math.sin(TAU * f * t + 0.4 * Math.sin(TAU * 4 * t) * 0.02 * f * 0.01) * env(t, 0.003, 0.8) + 0.35 * Math.sin(TAU * f * 2.71 * t) * env(t, 0.001, 0.30) + 0.16 * Math.sin(TAU * f * 5.15 * t) * env(t, 0.001, 0.12), { gain: g, pan }); } // un verre qu'on tinte
function piano(b, t0, m, g, len = 1.4, pan = 0) { // piano : partiels légèrement inharmoniques, trois cordes, marteau
  const f = mtof(m), P = [1, 2, 3, 4, 5, 6, 7].map((k) => [k * f * Math.sqrt(1 + 0.0004 * k * k), [1, 0.62, 0.34, 0.24, 0.12, 0.08, 0.05][k - 1], (1.6 * 2 ** (-(m - 60) / 18)) / (1 + 0.55 * (k - 1))]).filter((p) => p[0] < 14000), hm = svf(1700, 0.8, 1);
  play(b, t0, Math.max(0.35, len) + 0.35, (t) => { let v = 0; for (const [w, a, d] of P) v += a * Math.exp(-t / d) * (Math.sin(TAU * w * t) + 0.5 * Math.sin(TAU * w * 1.0011 * t + 0.6)); const rel = t > len ? Math.exp(-(t - len) * 9) : 1; return (v * 0.55 * Math.min(1, t / 0.0025) + hm(wn()) * Math.exp(-t * 130) * 0.25) * rel; }, { gain: g, pan });
}
function harp(b, t0, m, g, pan = 0) { const f = mtof(m); play(b, t0, 1.5, (t) => (Math.sin(TAU * f * t) + 0.42 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 5) + 0.16 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.40), { gain: g, pan }); }
const TONE = bus(), MUS = bus(), SFX = bus();
const ver = (t) => PL.ver(Math.min(t + 1e-4, 24));
function music() {
  PL.NOTES.forEach((n, i) => { // la mélodie : une note par rebond ; après le dernier, les ondes de lumière
    const t = n.t % PL.DUR, v = n.t >= PL.WHITE ? 0 : Math.min(24, i + 1), m = n.m, pan = 0.12 * Math.sin(i * 1.7), C = i >= 24, L = n.d;
    if (v <= 1) beep(TONE, t, m, C ? 0.34 : 0.50, C ? 0.35 : 0.9);
    if (v === 2 || v === 3) { box(MUS, t, m, 0.36, pan); box(MUS, t, m + 12, 0.05, -pan); }
    if (v >= 4) glass(MUS, t, m + (C ? 12 : 0), v < 7 ? 0.25 : C ? 0.030 : 0.085, pan);
    if (v >= 5) piano(MUS, t, m, C ? 0.20 : 0.25, Math.max(L * 1.1, 0.35), pan);
    if (v >= 8) box(MUS, t, m + 12, C ? 0.035 : 0.05, -pan);
    if (v >= 9) pad(MUS, t, L * 0.96, [m], C ? 0.050 : 0.042, 3200, Math.min(0.06, L * 0.3));
    if (v >= 24) { pad(MUS, t, L * 0.96, [m + 12], 0.022, 4500, 0.02); }
    if (v >= 16 && L >= 0.24) choir(MUS, t, L * 0.95, [m], 0.030);
  });
  for (let bar = 0; bar < 24; bar++) { // un accord par seconde
    const t = PL.T0 + bar, v = Math.min(24, ver(t)), c = CH[bar % 8], r = BASS[bar % 8], C = bar >= 16, end = bar >= 22, last = bar === 23;
    if (last) continue; // la dernière seconde : la lumière avale tout, il ne reste que la mélodie
    if (v >= 2) pluck(MUS, t, r, v < 9 ? 0.20 : 0.10, 0, 0.7);
    if (v >= 3) bass(MUS, t, 0.97, r - (r > 44 ? 12 : 0), C ? 0.34 : v < 9 ? 0.18 : 0.27);
    if (v >= 3) pad(MUS, t, 0.98, c, 0.010 + 0.0012 * v, 700 + 90 * v, 0.16);
    if (v >= 6) c.forEach((m, j) => harp(MUS, t + j * 0.25 + 0.25, m + (j === 2 ? 0 : 12), 0.045, j % 2 ? 0.45 : -0.45));
    if (v >= 9) for (let e = 0; e < (C ? 8 : 4); e++) harp(MUS, t + e / (C ? 8 : 4), [r + 12, ...c, c[0] + 12, c[1] + 12, c[2] + 12, c[1] + 12][(e * (C ? 1 : 2)) % 8], C ? 0.055 : 0.06, e % 2 ? 0.5 : -0.5);
    if (v >= 15) choir(MUS, t, 0.98, c, C ? 0.030 : 0.018);
    if (v >= 11 && !end) { kick(MUS, t, C ? 0.42 : 0.24, 80); kick(MUS, t + 0.5, C ? 0.34 : 0.12, 80); for (let e = 0; e < 8; e++) jingle(MUS, t + e / 8, (e % 2 ? 0.010 : 0.018) * (C ? 1.7 : 1), 0.3); if (C) clap(MUS, t + 0.5, 0.10); }
    if (C) { pad(MUS, t, 0.98, [c[0] + 12, c[2] + 12], 0.026, 3800, 0.05); stac2(t, c, r); }
  }
  swell(MUS, 14.5, 2, 0.10); boom(MUS, 16.5, 0.45); swell(MUS, 21.5, 1, 0.12); boom(MUS, 22.5, 0.62); swell(MUS, 22.5, 1.1, 0.16);
}
function stac2(t, c, r) { for (let e = 0; e < 4; e++) pluck(MUS, t + e / 4, [r + 12, c[1], c[2], c[1]][e], 0.085, e % 2 ? -0.35 : 0.35, 0.22); }
function cues() {
  PL.BN.forEach((n, i) => { const t = n.t, C = i >= 24, g = C ? 0.35 : 1;
    if (i < 4) { let ph = 0; play(SFX, t, 0.12, (s) => { ph += (170 + 160 * Math.exp(-s * 60)) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 34); }, { gain: 0.34 }); } // toc, sur le tambour
    else { let ph = 0; const f = 380 + 60 * (i % 5); play(SFX, t + 0.012, 0.16, (s) => { ph += f * (1 + 7 * s) / SR; return Math.sin(TAU * ph) * Math.min(1, s * 250) * Math.exp(-s * 26); }, { gain: 0.20 * g, pan: 0.1 }); const hp = svf(2600, 0.7, 1); play(SFX, t, 0.35, (s) => hp(wn()) * Math.exp(-s * 15) * Math.min(1, s * 300), { gain: 0.10 * g }); } // plouf
    if (!C) { const bp = svf(700, 1.6, 1); play(SFX, t + 0.01, i < 8 ? 0.6 : 0.4, (s) => { const u = s / (i < 8 ? 0.6 : 0.4); bp.freq(600 * 2 ** (3.2 * u)); return bp(wn()) * Math.sin(Math.PI * Math.sqrt(u)) * (1 - u); }, { gain: 0.11 }); } // l'onde
    INFO.cues.push({ T: t, type: 'note ' + n.m });
  });
  for (let i = 0; i < 5; i++) glass(SFX, 3.52 + i * 0.045, 86 + [0, 4, 7, 12, 16][i], 0.030, i % 2 ? 0.5 : -0.5); // le verre
  const amb = (t0, t1, f, q, g, mode = 1) => { const a = svf(f, q, mode), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / 0.8) * sm((n - t) / 0.7) * (0.8 + 0.2 * Math.sin(TAU * 0.4 * t)), { gain: g }); };
  amb(4.5, 23.6, 900, 0.6, 0.016); amb(10.5, 17.5, 2200, 0.5, 0.020); amb(9.5, 23.6, 260, 0.7, 0.03, 0); // l'eau, les cascades, le vent
}
export function renderMusic() {
  music(); cues(); reverb(TONE, 0.06, 0.8); reverb(MUS, 0.30, 1.25); reverb(SFX, 0.16, 1);
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = TONE.l[i] + MUS.l[i] + SFX.l[i]; out.r[i] = TONE.r[i] + MUS.r[i] + SFX.r[i]; }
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
