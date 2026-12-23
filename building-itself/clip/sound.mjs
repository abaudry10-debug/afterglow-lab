// La bande-son de « This video is building itself. », écrite en code : aucun son extérieur, aucun enregistrement.
// Chaque outil apporte SON instrument : cœur, cliquetis, basse et pluie, percussions, accords, boîte à musique, chant, cordes ; tout joue ensemble à 24 s.
// Mélodie originale. Outils de synthèse repris de snake-garden/clip/sound.mjs.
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
const MUS = bus(), SFX = bus(), PAD = bus(), DR = bus(), { B, S16, TOOLS } = PL;
const cue = (T, type) => INFO.cues.push({ T, type });
function key(t, g = 0.2) { const bp = svf(1900 + 900 * rnd(), 2.2, 1), lo = svf(260, 1.2, 1), pn = rnd() * 0.5 - 0.25; play(SFX, t, 0.09, (s) => { const n = wn(); return bp(n) * Math.exp(-s * 95) + 1.6 * lo(n) * Math.exp(-s * 60); }, { gain: g, pan: pn }); }
function hat(t, g, d = 0.03, pan = 0.25) { const hp = svf(8200, 0.8, 2); play(DR, t, d * 5, (s) => hp(wn()) * env(s, 0.001, d), { gain: g, pan }); }
function snare(t, g) { const bp = svf(1900, 0.8, 1); play(DR, t, 0.28, (s) => bp(wn()) * env(s, 0.001, 0.075) + 0.5 * Math.sin(TAU * 185 * s) * env(s, 0.001, 0.05), { gain: g }); }
function wood(t, m, g, pan = 0) { const f = mtof(m); play(DR, t, 0.2, (s) => (Math.sin(TAU * f * s) + 0.5 * Math.sin(TAU * f * 2.7 * s) * Math.exp(-s * 60)) * env(s, 0.001, 0.035), { gain: g, pan }); }
function lead(t, m, len, g) { const f = mtof(m), lp = svf(3400, 0.8, 0); let a = rnd(), b2 = rnd(); play(MUS, t, len + 0.25, (s) => { const v = f * (1 + 0.005 * Math.sin(TAU * 5.4 * s) * clamp(s * 4)); a += v / SR; b2 += v * 1.006 / SR; return lp(tri(a) * 0.9 + 0.35 * saw(b2)) * adsr(s, len * 0.92, 0.012, 0.2); }, { gain: g, pan: 0.05 }); }
const has = (t, k) => t >= TOOLS[k].t - 1e-6;
function music() {
  const full = (t) => t >= PL.FIN - 1e-6, mid = (t) => t >= 21.6 && t < 23.99, tail = (t) => t > 27.55;
  for (let i = 0; i < PL.CHORDS.length - 1; i++) { const c = PL.CHORDS[i], L = PL.CHORDS[i + 1].t - c.t, t = c.t, f = full(t);
    if (!has(t, 1) || t > 27.5) pad(PAD, t, L, [c.tones[0] - 12, c.tones[2] - 12], 0.060, 900, 0.4);
    else pad(PAD, t, L, c.tones.slice(0, 3).map((m) => m - 12), 0.022, has(t, 2) ? 900 : 650, 0.25);
    if (has(t, 4) && !tail(t)) pad(PAD, t, L, c.tones.slice(0, 4), f ? 0.050 : mid(t) ? 0.022 : 0.030, f ? 3200 : mid(t) ? 800 : 1700, 0.06); // les câbles : les accords
    if (has(t, 7) && !tail(t)) { pad(PAD, t, L, c.tones.slice(1, 5).map((m) => m + (f ? 12 : 0)), f ? 0.026 : 0.030, 4200, f ? 0.05 : 0.5); if (!mid(t)) choir(PAD, t, L, c.tones.slice(0, 3), f ? 0.034 : 0.022); }
    if (has(t, 2) && !tail(t)) for (let b = 0; b < Math.round(L / B); b++) { const q = t + b * B; bass(MUS, q, B * 0.9, c.root, mid(t) ? 0.17 : f ? 0.25 : 0.22); if (has(t, 4) && !mid(t)) bass(MUS, q + 0.45, 0.15, c.root + 12, 0.15); } }
  for (let b = 0; b < 48; b++) { const t = b * B; if (t < 1.79 || tail(t)) continue; const m = mid(t), f = full(t);
    if (!has(t, 1)) { kick(DR, t, 0.42, 66); kick(DR, t + 0.15, 0.24, 58); } // réfléchir : un cœur
    else if (!m) kick(DR, t, f ? 0.60 : 0.46, 92); else if (b % 2 === 0) kick(DR, t, 0.30, 70);
    if (has(t, 1) && !m) for (let k = 0; k < 4; k++) hat(t + k * S16, (k === 2 ? 0.125 : 0.060) * (f ? 1.35 : 1), k === 2 && f ? 0.06 : 0.022, k % 2 ? 0.4 : -0.3); // le code : un cliquetis régulier
    if (has(t, 3) && !m) { if (b % 2 === 1) { snare(t, f ? 0.46 : 0.34); clap(DR, t, f ? 0.26 : 0.18); } wood(t + 0.30, 76, 0.07, 0.4); if (b % 2) wood(t + 0.45, 81, 0.06, -0.4); } }
  for (const n of PL.NOTES) { if (n.t > 28.3) continue; const f = full(n.t), g = mid(n.t) ? 0.10 : f ? 0.15 : n.t < 15.6 ? 0.155 : 0.115; box(MUS, n.t, n.m, g, (n.lane / PL.NL - 0.5) * 0.7); if (f && n.lane > 5) glass(MUS, n.t, n.m + 12, 0.018, 0.3); }
  for (const [t, m, L] of PL.LEAD) { const f = full(t); lead(t, m - (f ? 0 : 12), L, f ? 0.165 : 0.13); bell(MUS, t, m, f ? 0.095 : 0.055, -0.2, 0.6); if (f) celesta(MUS, t, m + 12, 0.035, 0.3); }
  swell(MUS, 23.0, 1.0, 0.16); swell(MUS, 24.0, 1.8, 0.13, false); boom(MUS, 24.0, 0.42); swell(MUS, 5.2, 0.8, 0.08); swell(MUS, 12.6, 0.6, 0.06); swell(MUS, 18.6, 0.6, 0.09);
}
function cues() {
  let n0 = PL.CH0; for (let i = 0; i < 60; i++) { const t = i / 30, n = PL.typed(t); if (n > n0 && t < 1.7) { key(t + 0.004, 0.55); n0 = n; } } for (let i = 0; i < 6; i++) key(PL.T_END + 0.03 + i * 0.068, 0.45); cue(0, 'frappe');
  [1.62, 1.68, 1.74].forEach((t, i) => glass(SFX, t, 77 + [0, 5, 9][i], 0.07, (i - 1) * 0.4));
  for (let i = 0; i < 12; i++) { const t = 2.10 + (i % 4) * 0.15 + Math.floor(i / 4) * 0.075; glass(SFX, t, [74, 77, 81, 86, 69, 74, 77, 81, 77, 81, 86, 89][i], 0.050, (i % 3 - 1) * 0.5); } cue(2.1, 'idées');
  sweep(SFX, 3.2, 0.45, 0.10, false); for (let i = 0; i < 70; i++) harp(SFX, 3.62 + 1.3 * rnd() ** 1.4, [82, 86, 89, 94, 98][Math.floor(rnd() * 5)], 0.014, rnd() * 1.6 - 0.8); cue(3.6, 'étoiles');
  for (let i = 0; i < 40; i++) harp(SFX, 5.1 + i * 0.022, 98 - Math.floor(i / 2), 0.012, rnd() * 1.4 - 0.7);
  { const lp = svf(160, 0.8, 0); play(SFX, 6.0, 1.15, (s) => { lp.freq(90 + 160 * s); return lp(wn()) * Math.sin(Math.PI * s / 1.15) ** 0.6; }, { gain: 0.55 }); } [6.05, 6.37, 6.67].forEach((t) => tom(SFX, t, 0.30, 82)); cue(6, 'relief');
  { const a = svf(3800, 0.6, 1), b2 = svf(900, 0.5, 1); play(SFX, 7.0, 1.5, (s) => { const n = wn(); return (a(n) + 0.5 * b2(n)) * sm(s / 0.2) * (1 - sm((s - 1.05) / 0.45)); }, { gain: 0.060 }); for (let i = 0; i < 60; i++) { const f = 1400 + 2600 * rnd(); play(SFX, 7.05 + rnd() * 1.2, 0.05, (s) => Math.sin(TAU * f * (1 + s * 6) * s) * Math.exp(-s * 90), { gain: 0.035, pan: rnd() * 1.6 - 0.8 }); } } cue(7, 'pluie');
  const up = (t, L, f0, f1, g) => { let ph = 0; play(SFX, t, L, (s) => { ph += lerp2(f0, f1, s / L) / SR; return (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * 2 * ph)) * Math.sin(Math.PI * s / L) ** 0.5; }, { gain: g }); }, lerp2 = (a, b, k) => a * (b / a) ** k;
  up(8.55, 0.42, 180, 420, 0.085); wood(8.98, 72, 0.22); up(9.15, 0.42, 260, 620, 0.080); wood(9.58, 77, 0.22); [9.75, 9.79, 9.83, 9.87].forEach((t, i) => wood(t, 84 + i * 2, 0.13, (i - 1.5) * 0.3)); for (let i = 0; i < 26; i++) wood(10.05 + 0.7 * (i / 26) ** 0.8, [67, 72, 76, 79, 84][i % 5] + (i > 13 ? 12 : 0), 0.085, rnd() * 1.4 - 0.7); cue(10.05, 'copies');
  PL.PLUGS.forEach((t, i) => { kick(SFX, t, 0.30, 130); key(t, 0.34); sweep(SFX, t, 0.45, 0.085, false); [0, 0.05, 0.1].forEach((d, k) => harp(SFX, t + d, PL.chord(t).tones[1 + k] + 12 * (i > 1), 0.10, (i - 1.5) * 0.35)); cue(t, 'câble ' + (i + 1)); });
  up(PL.HOP[0], 0.16, 300, 520, 0.10); tom(SFX, PL.HOP[1], 0.20, 120); up(PL.PULL[0], PL.PULL[1] - PL.PULL[0], 160, 640, 0.045); up(PL.JUMP[0], 0.45, 240, 980, 0.12); { const w = svf(900, 1.2, 1); play(SFX, 18.1, 1.0, (s) => { w.freq(700 + 1500 * Math.abs(Math.sin(s * TAU))); return w(wn()) * Math.sin(Math.PI * s); }, { gain: 0.12 }); } cue(18, 'saut'); boom(SFX, PL.JUMP[1], 0.40);
  for (let i = 0; i < 60; i++) { const t = PL.TILE[0] + (PL.TILE[1] - PL.TILE[0]) * i / 59 + 0.19; harp(SFX, t, PL.chord(t).tones[i % 6] + 12, 0.034, (i % 5 - 2) * 0.3); if (i % 2 === 0) key(t, 0.05); } cue(19.35, 'carreaux');
  for (let i = 0; i < 9; i++) { key(21.70 + i * 0.05, 0.16); wood(21.70 + i * 0.05, 72 + i, 0.06, (i - 4) * 0.15); } sweep(SFX, 22.05, 0.45, 0.075, false); sweep(SFX, 22.85, 0.6, 0.075, true); cue(21.7, 'timeline');
  sweep(SFX, PL.OUT, 0.8, 0.07, true); [89, 84, 81, 77].forEach((m, i) => bell(SFX, 27.6 + i * 0.15, m, 0.075, (i - 1.5) * 0.25, 0.8)); cue(26.6, 'fenêtre');
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.24, 1.2); reverb(PAD, 0.30, 1.3); reverb(SFX, 0.20, 1); reverb(DR, 0.07, 0.8);
  // les nappes respirent avec la grosse caisse
  for (let i = 0; i < N; i++) { const t = i / SR, on = t > 3.6 && t < 27.5 && !(t >= 21.6 && t < 24), g = on ? 1 - 0.38 * Math.exp(-((t / PL.B) % 1) * 5) * Math.min(1, ((t / PL.B) % 1) * 60) : 1; PAD.l[i] *= g; PAD.r[i] *= g; }
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = MUS.l[i] + PAD.l[i] + DR.l[i] + SFX.l[i]; out.r[i] = MUS.r[i] + PAD.r[i] + DR.r[i] + SFX.r[i]; }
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
