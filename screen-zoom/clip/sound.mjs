// La bande-son du clip « Zoom into the screen. », écrite en code : aucun son extérieur.
// Un seul thème (Fmaj7 – G6 – Em7 – Am9, 80 BPM, une mesure par monde), joué par chaque époque avec ses instruments :
// la chambre (pluie, piano feutré), 2026 (nappes, cordes pincées, sub), 2001 (piano électrique, breakbeat),
// 1996 (cordes « échantillonnées », cloche, grande réverbération, 12 bits), 1991 (synthèse FM), 1985 (deux ondes carrées,
// triangle, bruit), 1977 (une seule voix carrée, notes un peu fausses), 1972 (seulement les bips de la balle).
// Avant d'entrer dans un écran, on entend déjà le monde suivant, étouffé (passe-bas), qui s'ouvre pendant la plongée.
// Outils (filtre, lecture en boucle, limiteur) repris de map-scale/clip/sound.mjs.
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
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));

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
    let v = gen(i / SR);
    if (i < 24) v *= i / 24; else if (i > n - fo) v *= (n - i) / fo;
    const j = wrap(i0 + i); dest.l[j] += v * gl; dest.r[j] += v * gr;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, len, a, r) => (t < a ? t / a : t < len ? 1 : Math.max(0, 1 - (t - len) / r));

// ── le thème ──
const BEAT = 60 / PL.BPM, E8 = BEAT / 2, BAR = PL.BAR;
const CH = [[53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [57, 60, 64, 71]]; // Fmaj7, G6, Em7, Am(add9)
const MEL = [[69, 72, 76, null, 74, 72, 69, null], [71, 74, 76, null, 79, 76, 74, null], [67, 71, 74, null, 76, 74, 71, null], [72, 71, 69, null, 76, null, null, null]];
// la note tenue jusqu'à la suivante : [début (croches), note, durée (croches)]
const notesOf = (b) => { const m = MEL[b % 4], out = []; m.forEach((n, k) => { if (n === null) return; let d = 1; while (k + d < 8 && m[k + d] === null) d++; out.push([k, n, d]); }); return out; };

// ── les voix de chaque époque (chacune rend ses 8 mesures dans son propre bus) ──
const ERA = PL.L.map(() => bus());
const saw = (ph) => 2 * (ph % 1) - 1, sq = (ph, w = 0.5) => ((ph % 1) < w ? 1 : -1), tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);
function reverb(b, mix, size = 1) { // réverbération de Schroeder (4 peignes + 2 passe-tout), en boucle
  const D = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size * SR / 44100)), A = [225, 556];
  for (const ch of [b.l, b.r]) {
    const out = new Float32Array(N);
    for (const [k, d] of D.entries()) { const buf = new Float32Array(N); const fb = 0.84; let lp = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const y = buf[wrap(i - d)]; lp = y * 0.7 + lp * 0.3; buf[i] = ch[i] + lp * fb; if (pass) out[i] += y * 0.25; } }
    let x = out;
    for (const a of A) { const y = new Float32Array(N); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const v = x[i] + 0.5 * y[wrap(i - a)]; y[i] = -0.5 * v + x[wrap(i - a)] + 0 * v; } x = y; }
    for (let i = 0; i < N; i++) ch[i] = ch[i] * (1 - mix * 0.4) + x[i] * mix;
  }
}
function kick(b, T, g = 1, f0 = 120) { let ph = 0; play(b, T, 0.4, (t) => { ph += TAU * (f0 * Math.exp(-t * 28) + 45) / SR; return Math.sin(ph) * env(t, 0.002, 0.12); }, { gain: g }); }
function snare(b, T, g = 0.5, tone = 190) { const hp = svf(1200, 0.7, 2); play(b, T, 0.25, (t) => (hp(wn()) * env(t, 0.001, 0.06) + Math.sin(TAU * tone * t) * env(t, 0.001, 0.04) * 0.6), { gain: g }); }
function hat(b, T, g = 0.15, pan = 0.2) { const hp = svf(7000, 0.7, 2); play(b, T, 0.06, (t) => hp(wn()) * env(t, 0.0005, 0.015), { gain: g, pan }); }

function eraRoom(b) { // la chambre : la pluie sur la vitre, un piano feutré
  const lp = svf(1800, 0.6, 0), lp2 = svf(500, 0.6, 0);
  for (let i = 0; i < N; i++) { const w = 0.75 + 0.25 * Math.sin(TAU * i / SR / 6); const v = lp(wn()) * 0.16 * w + lp2(wn()) * 0.12; b.l[i] += v; b.r[i] += lp2(wn()) * 0.12 + v * 0.8; }
  for (let k = 0; k < 900; k++) { const T = rnd() * DUR, f = 2500 + rnd() * 3000; const bp = svf(f, 6, 1); play(b, T, 0.03, (t) => bp(wn()) * env(t, 0.0003, 0.004) * 0.9, { gain: 0.12 + rnd() * 0.2, pan: rnd() * 1.6 - 0.8 }); }
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    CH[bar % 4].forEach((m, k) => play(b, T0 + k * 0.03, 2.9, (t) => [1, 2, 3].reduce((s, h) => s + Math.sin(TAU * mtof(m) * h * t) * env(t, 0.004, 1.4 / h) / h ** 1.6, 0) * 0.16, { pan: (k - 1.5) * 0.15 }));
    for (const [s, m, d] of notesOf(bar)) play(b, T0 + s * E8, d * E8 + 0.8, (t) => [1, 2, 4].reduce((a, h) => a + Math.sin(TAU * mtof(m) * h * t) * env(t, 0.003, 0.9 / h) / h ** 1.8, 0) * 0.22);
  }
}
function era2026(b) { // nappes larges, cordes pincées, sub, battement doux
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    CH[bar % 4].forEach((m, k) => { const lp = svf(1400, 0.7, 0); const ph = [0, 0, 0]; play(b, T0, BAR + 0.6, (t) => { let s = 0; [-0.09, 0, 0.11].forEach((d, j) => { ph[j] += mtof(m + 12 + d) / SR; s += saw(ph[j]); }); lp.freq(900 + 900 * Math.sin(Math.PI * Math.min(t / BAR, 1))); return lp(s / 3) * adsr(t, BAR, 0.5, 0.6) * 0.1; }, { pan: (k - 1.5) * 0.35 }); });
    let ph = 0; play(b, T0, BAR, (t) => { ph += mtof(CH[bar % 4][0] - 24) / SR; return Math.sin(TAU * ph) * adsr(t, BAR - 0.1, 0.02, 0.1) * 0.32; });
    for (const [s, m, d] of notesOf(bar)) { const lp = svf(3000, 1.2, 0); let p2 = 0; play(b, T0 + s * E8, d * E8 + 0.5, (t) => { p2 += mtof(m + 12) / SR; lp.freq(500 + 4500 * Math.exp(-t * 9)); return lp(saw(p2) * 0.6 + sq(p2) * 0.4) * env(t, 0.002, 0.45) * 0.22; }, { pan: 0.1 }); }
    for (let k = 0; k < 4; k++) { if (k % 2 === 0) kick(b, T0 + k * BEAT, 0.5, 90); hat(b, T0 + k * BEAT + E8, 0.06); }
  }
  reverb(b, 0.45, 1.3);
}
function era2001(b) { // piano électrique (FM doux), breakbeat, basse ronde
  const ep = (m, len, g) => (t) => { const f = mtof(m); return Math.sin(TAU * f * t + 1.6 * Math.exp(-t * 6) * Math.sin(TAU * f * t)) * env(t, 0.002, len) * g; };
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    for (const off of [0, 1.5 * BEAT]) CH[bar % 4].forEach((m, k) => play(b, T0 + off + k * 0.01, 1.1, ep(m, 0.7, 0.07), { pan: (k - 1.5) * 0.2 }));
    for (const [s, m, d] of notesOf(bar)) play(b, T0 + s * E8, d * E8 + 0.4, ep(m + 12, 0.5, 0.2));
    let ph = 0; const r = CH[bar % 4][0] - 24;
    for (const [s, len] of [[0, 1.2], [2.5, 0.35], [3, 0.7]]) play(b, T0 + s * BEAT, len, (t) => { ph += mtof(r) / SR; return Math.tanh(Math.sin(TAU * ph) * 1.6) * env(t, 0.004, 0.5) * 0.28; });
    kick(b, T0, 0.6); kick(b, T0 + 1.75 * BEAT, 0.45); snare(b, T0 + BEAT, 0.35); snare(b, T0 + 3 * BEAT, 0.35); kick(b, T0 + 2.5 * BEAT, 0.4);
    for (let k = 0; k < 8; k++) hat(b, T0 + k * E8, k % 2 ? 0.05 : 0.08, k % 2 ? -0.2 : 0.2);
  }
  reverb(b, 0.2, 0.8);
}
function era1996(b) { // cordes « échantillonnées » lentes, cloche FM, grande réverbération, puis 12 bits à 22 kHz
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    CH[bar % 4].forEach((m, k) => { const lp = svf(2200, 0.6, 0); const ph = [0, 0]; play(b, T0, BAR + 0.5, (t) => { ph[0] += mtof(m) * (1 + 0.003 * Math.sin(TAU * 5 * t)) / SR; ph[1] += mtof(m + 0.08) / SR; return lp((saw(ph[0]) + saw(ph[1])) / 2) * adsr(t, BAR, 0.35, 0.5) * 0.12; }, { pan: (k - 1.5) * 0.3 }); });
    for (const [s, m, d] of notesOf(bar)) play(b, T0 + s * E8, 1.6, (t) => { const f = mtof(m + 12); return Math.sin(TAU * f * t + 2.2 * Math.exp(-t * 3) * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.001, 0.6) * 0.2; });
    let ph = 0; play(b, T0, BAR, (t) => { ph += mtof(CH[bar % 4][0] - 24) / SR; return tri(ph) * adsr(t, BAR - 0.2, 0.01, 0.2) * 0.3; });
    kick(b, T0, 0.45, 100); snare(b, T0 + 2 * BEAT, 0.25, 220);
  }
  reverb(b, 0.75, 1.6);
  for (const ch of [b.l, b.r]) { let hold = 0; for (let i = 0; i < N; i++) { if (i % 2 === 0) hold = Math.round(ch[i] * 2048) / 2048; ch[i] = hold; } }
}
function era1991(b) { // synthèse FM à 2 opérateurs : lead, basse « slap », caisse claire
  const fm = (f, ratio, idx, dec) => (t) => Math.sin(TAU * f * t + idx * Math.exp(-t * dec) * Math.sin(TAU * f * ratio * t));
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    for (const [s, m, d] of notesOf(bar)) { const g = fm(mtof(m + 12), 1, 2.5, 4); play(b, T0 + s * E8, d * E8 + 0.15, (t) => g(t) * adsr(t, d * E8 - 0.02, 0.005, 0.12) * 0.2, { pan: -0.1 }); }
    const r = CH[bar % 4][0] - 24;
    for (let k = 0; k < 8; k++) { const m = r + (k % 2 ? 12 : 0); const g = fm(mtof(m), 0.5, 4, 14); play(b, T0 + k * E8, E8 * 0.9, (t) => g(t) * env(t, 0.002, 0.12) * 0.26); }
    CH[bar % 4].forEach((m, k) => { const g = fm(mtof(m + 12), 2, 0.7, 2); play(b, T0 + 2 * E8 + k * 0.0, BAR - 2 * E8, (t) => g(t) * adsr(t, BAR - 0.5, 0.05, 0.2) * 0.045, { pan: (k - 1.5) * 0.3 }); });
    kick(b, T0, 0.5, 140); kick(b, T0 + 2 * BEAT, 0.5, 140); snare(b, T0 + BEAT, 0.3, 240); snare(b, T0 + 3 * BEAT, 0.3, 240);
  }
  reverb(b, 0.18, 0.7);
}
function era1985(b) { // deux carrées (12,5 % et 50 %), un triangle à 16 marches, du bruit en guise de batterie
  const tri4 = (ph) => Math.round(tri(ph) * 7.5) / 7.5;
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    for (const [s, m, d] of notesOf(bar)) { let ph = 0; play(b, T0 + s * E8, d * E8, (t) => { ph += mtof(m + 12) * (1 + 0.004 * Math.sin(TAU * 6 * t) * clamp(t * 4 - 0.4)) / SR; return sq(ph, 0.25) * adsr(t, d * E8 - 0.03, 0.002, 0.03) * 0.11; }, { pan: -0.15 }); }
    const ch = CH[bar % 4];
    for (let k = 0; k < 16; k++) { let ph = 0; const m = ch[[0, 1, 2, 3, 2, 1][k % 6]] + 12; play(b, T0 + k * E8 / 2, E8 / 2, (t) => { ph += mtof(m) / SR; return sq(ph, 0.125) * env(t, 0.002, 0.08) * 0.06; }, { pan: 0.2 }); }
    let pb = 0; play(b, T0, BAR, (t) => { const m = ch[0] - 12 + ((Math.floor(t / E8) % 2) ? 12 : 0); pb += mtof(m) / SR; return tri4(pb) * 0.26; });
    for (let k = 0; k < 8; k++) { const lf = k % 4 === 2; play(b, T0 + k * E8, lf ? 0.12 : 0.04, (t) => (rnd() < 0.5 ? 1 : -1) * env(t, 0.001, lf ? 0.05 : 0.012) * (lf ? 0.18 : 0.06)); }
  }
}
function era1977(b) { // une seule voix carrée, grave, accordage approximatif ; un bruit de souffle
  const DET = [0.3, -0.25, 0.15, -0.35, 0.2, 0.1, -0.2];
  for (let bar = 0; bar < 8; bar++) {
    const T0 = bar * BAR;
    for (const [s, m, d] of notesOf(bar)) { let ph = 0; const f = mtof(m + DET[m % 7]); play(b, T0 + s * E8, d * E8 * 0.85, (t) => { ph += f / SR; return sq(ph) * 0.12; }); }
    for (let k = 0; k < 4; k++) { let ph = 0; play(b, T0 + k * BEAT, 0.09, (t) => { ph += 60 / SR; return (rnd() < 0.5 ? 1 : -1) * 0.12 * (1 - t / 0.09); }); }
  }
  for (const ch of [b.l, b.r]) { let hold = 0; for (let i = 0; i < N; i++) { if (i % 3 === 0) hold = Math.round(ch[i] * 16) / 16; ch[i] = hold; } }
}
// 1972 : les bips de la balle, tirés de sa vraie trajectoire (même calcul que la page : pixel-eras.js)
const [BX, BY] = PL.BALL_AT, TSTOP = 21.65, ACC = 0.9;
const travel = (T) => { const tau = Math.max(0, TSTOP - T); return tau > ACC ? tau - ACC / 2 : (tau * tau) / (2 * ACC); };
const triF = (u, a, b) => { const L = b - a, k = (((u - a) % (2 * L)) + 2 * L) % (2 * L); return a + (k < L ? k : 2 * L - k); };
const ball = (T) => { const d = travel(T); return [triF(BX - 34 * d, 9, 119), triF(BY - 21 * d, 6, 90)]; };
function era1972(b) {
  let prev = ball(12), pdx = 0, pdy = 0;
  for (let T = 12; T < TSTOP; T += 1 / 1000) {
    const c = ball(T), dx = Math.sign(c[0] - prev[0]), dy = Math.sign(c[1] - prev[1]);
    if (pdx && dx && dx !== pdx) { const f = 490; play(b, T, 0.045, (t) => sq(f * t) * 0.16); INFO.cues.push({ T, type: 'paddle' }); }
    if (pdy && dy && dy !== pdy) { const f = 245; play(b, T, 0.03, (t) => sq(f * t) * 0.14); INFO.cues.push({ T, type: 'wall' }); }
    prev = c; pdx = dx || pdx; pdy = dy || pdy;
  }
}
const ERAFN = [eraRoom, era2026, era2001, era1996, era1991, era1985, era1977, era1972];

// ── les passages d'un écran à l'autre ──
// l'instant où l'écran remplit l'image (sa largeur = celle de l'image), par monde
const tOfZ = (z) => { let a = 0, b = DUR; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; (PL.z(m) < z ? (a = m) : (b = m)); } return (a + b) / 2; };
export const PASS = PL.L.map((L, i) => { const v0 = PL.view(i, 0), f = Math.log(L.S.w / v0.w) / Math.log(1 / v0.ratio); return { i, f, T: tOfZ(i + f) }; });
const SFX = bus();
function whoosh(T, len, gain = 0.4) { const bp = svf(400, 1.2, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(250 + 5200 * k * k); return bp(wn()) * Math.sin(Math.PI * k) ** 1.4 * 1.3; }, { gain }); INFO.cues.push({ T, type: 'whoosh' }); }
function glass(T, gain = 0.3) { // le passage de la vitre : un éclat bref, brillant, et un souffle grave
  const hp = svf(5000, 0.8, 2); play(SFX, T, 0.5, (t) => hp(wn()) * env(t, 0.001, 0.05) * 0.6 + Math.sin(TAU * (60 + 40 * Math.exp(-t * 10)) * t) * env(t, 0.002, 0.18), { gain }); INFO.cues.push({ T, type: 'glass' });
}
function cues() {
  for (const p of PASS) { whoosh(p.T - 1.05, 1.15, p.i === 7 ? 0.55 : 0.35); glass(p.T, p.i === 7 ? 0.42 : 0.28); }
  // la balle qui s'arrête en plein vol : une note qui monte et se suspend
  { let ph = 0; play(SFX, TSTOP - 0.2, 1.6, (t) => { ph += (490 * (1 + 0.5 * sm(t / 1.2))) / SR; return sq(ph) * 0.05 * env(t, 0.05, 0.8); }, { gain: 1 }); INFO.cues.push({ T: TSTOP, type: 'stop' }); }
}

export function renderMusic() {
  ERAFN.forEach((fn, e) => { if (!MUTE.has('e' + e)) fn(ERA[e]); });
  if (!MUTE.has('sfx')) cues();
  const out = bus();
  // chaque époque : pleine dans sa mesure ; la suivante est déjà là, étouffée, et s'ouvre pendant la plongée
  const NE = PL.NL, LV = [0.9, 0.85, 0.85, 0.6, 0.95, 1.05, 1.6, 2.0];
  const filt = ERA.map(() => [svf(500, 0.7, 0), svf(500, 0.7, 0)]);
  for (let n = 0; n < 2; n++) for (let j = 0; j < N; j++) {
    const T = j / SR, { i, f } = PL.state(T);
    let L = 0, R = 0;
    for (let e = 0; e < NE; e++) {
      let g = 0, cut = 20000;
      if (e === i) g = 1 - sm((f - 0.8) / 0.2);
      else if (e === (i + 1) % NE) { const k = sm((f - 0.3) / 0.62); g = 0.16 + 0.84 * k; cut = 380 * 2 ** (5.7 * k); }
      if (g <= 0) { if (n) { filt[e][0](0); filt[e][1](0); } continue; }
      filt[e][0].freq(cut); filt[e][1].freq(cut);
      const a = filt[e][0](ERA[e].l[j]), b = filt[e][1](ERA[e].r[j]);
      L += a * g * LV[e]; R += b * g * LV[e];
    }
    if (n) { out.l[j] = L + SFX.l[j]; out.r[j] = R + SFX.r[j]; }
  }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])); }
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
