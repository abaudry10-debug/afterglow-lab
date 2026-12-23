// La bande-son du clip « 1,000 dogs. 1 survivor. », écrite en code : aucun son extérieur, aucun enregistrement.
// Les bruitages suivent les vrais événements de la course (sim.js) : chocs, dalles, lave, couleurs éliminées ; la musique se tend, se tait pour le duel, puis éclate.
// Outils et instruments repris de every-bounce/clip/sound.mjs.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');
const RACE = PL.load(), TW = PL.TW;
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


// ── la musique : 14 mesures pile dans la durée du clip (≈ 127 à la noire), en la mineur ──
const MUS = bus(), SFX = bus(), BIG = bus(), BEAT = DUR / 56, BAR = BEAT * 4;
const ROOT = [45, 45, 41, 43, 45, 45, 41, 43, 38, 41, 43, 44, 45, 45], CH = { 45: [57, 60, 64], 41: [57, 60, 65], 43: [55, 59, 62], 38: [57, 62, 65], 44: [56, 59, 64] };
const DUEL = PL.filmT(PL.SLOW[0]); // la musique se retire au ralenti
function hat(b, t0, g) { const hp = svf(8000, 0.8, 2); play(b, t0, 0.07, (t) => hp(wn()) * Math.exp(-t * 60), { gain: g, pan: 0.25 }); }
function brass(b, t0, len, ms, g) { ms.forEach((m, k) => { const lp = svf(900, 0.9, 0), ph = [rnd(), rnd()]; play(b, t0, len + 0.12, (t) => { ph[0] += mtof(m) / SR; ph[1] += mtof(m) * 1.006 / SR; lp.freq(500 + 3400 * Math.min(1, t / 0.03) * Math.exp(-t * 5)); return lp(saw(ph[0]) + saw(ph[1])) * 0.5 * adsr(t, len, 0.008, 0.1); }, { gain: g, pan: (k - 1) * 0.35 }); }); }
function lead(b, t0, len, m, g, pan = 0) { let ph = rnd(); const lp = svf(2600, 0.8, 0); play(b, t0, len + 0.1, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5.5 * t)) / SR; return lp(tri(ph) + 0.35 * (ph % 1 < 0.5 ? 1 : -1)) * adsr(t, len, 0.006, 0.08); }, { gain: g, pan }); }
function music() {
  const MEL = [[0, 76], [0.5, 76], [1.5, 74], [2, 72], [2.5, 74], [3, 76], [3.5, 69]], ME2 = [[0, 77], [0.5, 77], [1.5, 76], [2, 74], [2.5, 72], [3, 74], [3.5, 71]];
  for (let bar = 0; bar < 14; bar++) { const t0 = bar * BAR, r = ROOT[bar], c = CH[r], lvl = bar < 2 ? 0.8 : bar < 9 ? 1 : 0.85;
    for (let e = 0; e < 16; e++) { const t = t0 + e * BEAT / 4; if (t > DUEL - 0.02) break; // une croche double à la fois
      if (e % 4 === 0) kick(MUS, t, 0.52 * lvl, 95); if (e === 4 || e === 12) clap(MUS, t, 0.22 * lvl); if (e % 2 === 0) hat(MUS, t, e % 4 === 2 ? 0.10 : 0.05); if (bar >= 9 && e % 2) hat(MUS, t, 0.05);
      if (e % 2 === 0) bass(MUS, t, BEAT * 0.42, r - 12 + (e % 8 === 6 ? 12 : 0), 0.34 * lvl);
      if (bar >= 1) pluck(MUS, t, c[[0, 1, 2, 1][e % 4]] + (e % 8 > 3 ? 12 : 0), 0.075, e % 2 ? 0.4 : -0.4, 0.2);
    }
    if (t0 < DUEL - 0.3) { for (const [k, l] of [[0, 0.3], [1.5, 0.2], [2.5, 0.2]]) if (t0 + k * BEAT < DUEL - 0.1) brass(MUS, t0 + k * BEAT, l, c, 0.085 * lvl); pad(MUS, t0, Math.min(BAR * 0.96, DUEL - t0), c, 0.018 + 0.002 * bar, 900 + 130 * bar, 0.2); }
    if (bar < 8 || (bar >= 9 && bar < 12)) for (const [k, m] of (bar % 4 < 2 ? MEL : ME2)) if (t0 + k * BEAT < DUEL - 0.1) lead(MUS, t0 + k * BEAT, BEAT * 0.4, m + (bar === 8 || bar > 9 ? 12 : 0), 0.060, 0.1);
  }
  swell(MUS, DUEL - 1.4, 1.4, 0.12); boom(BIG, DUEL, 0.42);
  // le duel : deux notes tenues, un cœur qui bat, un tic-tac
  pad(MUS, DUEL, TW - DUEL - 0.1, [57, 64, 71], 0.034, 1500, 0.4); pad(MUS, DUEL + 0.6, TW - DUEL - 0.7, [76, 77], 0.018, 2600, 0.9);
  for (let t = DUEL + 0.12, k = 0; t < TW - 0.1; k++) { kick(BIG, t, 0.55, 62); kick(BIG, t + 0.17, 0.36, 55); t += Math.max(0.40, 0.62 - k * 0.05); }
  for (let t = DUEL + 0.1; t < TW - 0.05; t += 0.155) play(SFX, t, 0.03, (s) => Math.sin(TAU * 2600 * s) * Math.exp(-s * 190), { gain: 0.09, pan: 0.3 });
  // la victoire : grand accord majeur et fanfare, qui relance sur la première mesure
  boom(BIG, TW, 0.62); brass(MUS, TW, 0.45, [57, 64, 69, 73], 0.13); pad(MUS, TW, DUR - TW - 0.1, [57, 61, 64, 69], 0.045, 3400, 0.03); choir(MUS, TW, DUR - TW - 0.15, [69, 73, 76], 0.035); bass(MUS, TW, 0.9, 45, 0.22);
  [69, 73, 76, 81, 85, 88].forEach((m, i) => { bell(MUS, TW + i * 0.075, m, 0.075, i % 2 ? 0.4 : -0.4, 0.7); }); [[0, 81], [0.24, 81], [0.36, 81], [0.48, 85], [0.80, 83], [1.0, 88]].forEach(([d, m]) => lead(MUS, TW + d, 0.2, m, 0.09)); swell(MUS, DUR - 0.75, 0.75, 0.16);
}
// ── la course ──
const mark = (T, type) => INFO.cues.push({ T, type });
function bonk(t, g, f, pan) { let ph = 0; play(SFX, t, 0.2, (s) => { ph += f * (1 + 1.4 * Math.exp(-s * 45)) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 24) + 0.25 * wn() * Math.exp(-s * 160); }, { gain: g, pan }); }
function cues() {
  const E = RACE.ev.map((e) => ({ ...e, T: PL.filmT(e.t) })).filter((e) => e.T < DUR - 0.05), thin = (k, gap) => { let last = -9; return E.filter((e) => e.k === k).filter((e) => (e.T - last >= gap ? ((last = e.T), true) : false)); }, SC = [57, 60, 62, 64, 67, 69, 72, 74, 76];
  for (const e of thin('hit', 0.075)) { bonk(e.T, 0.19, mtof(SC[Math.floor(rnd() * 9)]), clamp(e.x / 9, -0.7, 0.7)); mark(e.T, 'choc'); }
  for (const e of thin('hit', 0.45)) { const bp = svf(500, 1, 1); play(SFX, e.T, 0.35, (s) => bp(wn()) * Math.exp(-s * 13), { gain: 0.5 }); kick(SFX, e.T, 0.34, 120); }
  for (const e of thin('splash', 0.10)) { const bp = svf(1800, 0.8, 1); play(SFX, e.T, 0.6, (s) => { bp.freq(2600 * Math.exp(-s * 3) + 300); return bp(wn()) * Math.min(1, s * 60) * Math.exp(-s * 7); }, { gain: 0.24, pan: clamp(e.x / 10, -0.6, 0.6) }); mark(e.T, 'lave'); }
  for (const e of thin('bump', 0.08)) { bonk(e.T, 0.42, 190, 0); const hp = svf(900, 0.8, 1); play(SFX, e.T, 0.18, (s) => hp(wn()) * Math.exp(-s * 26), { gain: 0.4 }); mark(e.T, 'bousculade'); }
  { let last = -9; for (const p of [...RACE.C.P].sort((a, b) => a.fall - b.fall)) { const T = PL.filmT(p.fall); if (T > DUR - 0.3 || T - last < 0.09) continue; last = T; const f = p.k === 4 ? 150 : 95, lp = svf(700, 0.8, 0); let ph = 0; play(SFX, T, 0.4, (s) => { ph += f * Math.exp(-s * 3) / SR; return (Math.sin(TAU * ph) * 0.8 + lp(wn()) * 0.7) * Math.exp(-s * 11); }, { gain: p.k === 4 ? 0.30 : 0.15, pan: clamp(p.x / 16, -0.6, 0.6) }); } }
  // des petits aboiements électroniques : la chute de chaque chien, de moins en moins couverts par la foule
  for (const e of thin('out', 0.11)) { const f = 620 + 90 * e.c; let ph = 0; play(SFX, e.T - 0.12, 0.26, (s) => { const u = s / 0.26; ph += f * (1.25 - 0.75 * u) / SR; return (tri(ph) + 0.3 * Math.sin(TAU * 2 * ph)) * Math.sin(Math.PI * Math.sqrt(u)); }, { gain: e.T > 17 ? 0.13 : 0.075, pan: (e.c - 3.5) / 7 }); }
  // une couleur éliminée : deux notes qui descendent
  for (let c = 0; c < 8; c++) { const l = RACE.last.filter((d) => d.c === c)[0]; if (l.dead > 90) continue; const T = PL.filmT(l.dead); if (T > TW - 0.3) continue; lead(SFX, T, 0.10, 67, 0.15); lead(SFX, T + 0.12, 0.22, 60, 0.15); mark(T, 'OUT ' + PL.COL[c][0]); }
  // la foule qui court : des milliers de petits pas, selon le nombre de chiens encore en jeu
  { const bp = svf(1500, 1.1, 1), lp = svf(260, 0.8, 0); play(SFX, 0, DUR, (t) => { const n = PL.count(PL.simT(t)) / 1000, q = t < DUEL ? 1 : 0.0, g = Math.sqrt(n) * q, st = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(TAU * 4.6 * t + 0.6 * Math.sin(t * 7))), 3); return (bp(rnd() < 0.05 + 0.10 * n ? wn() * 3 : 0) * st * 0.8 + lp(wn()) * 0.7 * st) * g; }, { gain: 0.42 }); }
  // l'air, puis la lave
  { const lp = svf(170, 0.7, 0); play(SFX, 0, DUR, (t) => lp(wn()) * (0.10 + 0.55 * sm((t - 11) / 4) * (1 - sm((t - DUR + 0.8) / 0.7))), { gain: 0.34 }); }
  // le saut du duel : l'air siffle, puis le choc
  const sw = RACE.C.P.find((p) => p.k === 4 && p.left === 2), T0 = PL.filmT(sw.fall); sweep(SFX, T0 - 0.05, 0.9, 0.22, false); mark(T0, 'dernière dalle'); const wh = svf(1200, 1.5, 1); play(SFX, TW - 0.55, 0.55, (s) => { wh.freq(2600 - 3600 * s); return wh(wn()) * Math.sin(Math.PI * s / 0.55); }, { gain: 0.16 }); mark(TW, 'victoire');
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.16, 0.9); reverb(SFX, 0.12, 0.8); reverb(BIG, 0.22, 1.3);
  // la musique s'efface un peu sous la mêlée
  const out = bus(); let en = 0; for (let i = 0; i < N; i++) { const x = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]); en += (x - en) * (x > en ? 0.004 : 0.00008); const d = 1 / (1 + 0.55 * en); out.l[i] = MUS.l[i] * d + SFX.l[i] + BIG.l[i]; out.r[i] = MUS.r[i] * d + SFX.r[i] + BIG.r[i]; }
  for (const k of ['l', 'r']) { const a = svf(16000, 0.7, 0), h = svf(38, 0.7, 2), lo = svf(115, 0.6, 0), hi = svf(2200, 0.6, 2); const src = out[k].slice(); for (let i = -SR; i < N; i++) { const x = h(a(src[wrap(i)])), y = x - 0.45 * lo(x) + 0.8 * hi(x); if (i >= 0) out[k][i] = y; /* moins de graves, plus de présence : pensé pour un haut-parleur de téléphone */ } }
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
