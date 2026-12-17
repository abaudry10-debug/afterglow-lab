// La bande-son du clip « Every game ocean starts FLAT. », écrite en code : aucun son extérieur.
// Elle se construit comme l'image : la mer finie ouvre le clip avec toute la musique ; quand la mer se vide, tout tombe ;
// puis une couche d'instruments de plus à chaque technique (96 BPM, une mesure par technique), et le filtre s'ouvre.
// La mer elle-même (bruit filtré qui respire) suit l'image : silencieuse sur la feuille plate, rendue par les vagues et l'écume.
// Outils (filtre, lecture en boucle, réverbération, limiteur) repris de ps1/clip/sound.mjs.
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
let seed = 2026;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
const saw = (ph) => 2 * (ph % 1) - 1, sq = (ph, w = 0.5) => ((ph % 1) < w ? 1 : -1), tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);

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

function kick(b, T, g = 1, f0 = 110) { let ph = 0; play(b, T, 0.5, (t) => { ph += TAU * (f0 * Math.exp(-t * 24) + 44) / SR; return Math.sin(ph) * env(t, 0.002, 0.2); }, { gain: g }); }
function snare(b, T, g = 0.5, tone = 190) { const hp = svf(1300, 0.7, 2); play(b, T, 0.35, (t) => (hp(wn()) * env(t, 0.001, 0.1) + Math.sin(TAU * tone * t) * env(t, 0.001, 0.06) * 0.6), { gain: g }); }
function hat(b, T, g = 0.12, pan = 0.25) { const hp = svf(8500, 0.7, 2); play(b, T, 0.07, (t) => hp(wn()) * env(t, 0.0005, 0.02), { gain: g, pan }); }

// ── l'harmonie (rêveuse, 96 BPM) : Dmaj9 – Bm9 – Gmaj9 – Asus, une mesure (2,5 s) chacun ──
const BEAT = 60 / PL.BPM, E8 = BEAT / 2, E16 = BEAT / 4, BAR = PL.BAR, NBAR = Math.round(DUR / BAR);
const ROOT = [38, 35, 31, 33];
const CH = [[54, 57, 61, 64, 69], [50, 54, 57, 61, 64], [55, 59, 62, 66, 69], [52, 57, 59, 62, 66]];
const MEL = [[76, null, 74, 73, null, 69, 71, null], [73, null, null, 69, 71, null, 73, 76], [74, null, 71, 69, null, 66, 69, null], [71, null, 69, 66, null, null, 64, null]];
const notesOf = (b) => { const m = MEL[b % 4], out = []; m.forEach((n, k) => { if (n === null) return; let d = 1; while (k + d < 8 && m[k + d] === null) d++; out.push([k, n, d]); }); return out; };

// les couches : 0 toujours ; k = 1 … 7 s'ouvre avec la technique k ; toutes ouvertes dans l'accroche et à la fin
const LAY = Array.from({ length: 8 }, () => bus());
function l0(b) { // une nappe chaude (scies désaccordées, filtrées)
  for (let bar = 0; bar < NBAR; bar++) CH[bar % 4].slice(0, 4).forEach((m, k) => {
    const lp = svf(900, 0.7, 0), ph = [0, 0.37, 0.71];
    play(b, bar * BAR, BAR + 0.4, (t) => { let v = 0; for (let d = 0; d < 3; d++) { ph[d] += mtof(m) * (1 + (d - 1) * 0.006) / SR; v += saw(ph[d]); } return lp(v / 3) * adsr(t, BAR - 0.05, 0.35, 0.4); }, { gain: 0.1, pan: (k - 1.5) * 0.35 });
  });
}
function l1(b) { // 1 · la grille : un arpège en doubles croches, net et numérique
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 16; s++) {
      const m = c[[0, 2, 4, 2, 1, 3, 4, 3][s % 8]] + 12, lp = svf(3000, 1.2, 0); let ph = 0;
      play(b, bar * BAR + s * E16, 0.2, (t) => { ph += mtof(m) / SR; lp.freq(900 + 4000 * Math.exp(-t * 30)); return lp(sq(ph, 0.25)) * env(t, 0.002, 0.08); }, { gain: 0.42, pan: s % 2 ? 0.4 : -0.4 });
    }
  }
}
function l2(b) { // 2 · une vague : la basse qui ondule et la grosse caisse sur le 1
  for (let bar = 0; bar < NBAR; bar++) {
    const f = mtof(ROOT[bar % 4]);
    for (const [s, len] of [[0, 1.5], [5, 0.3], [6, 0.6]]) { let ph = 0; play(b, bar * BAR + s * E8, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.08, 0.01, 0.1); }, { gain: 0.5 }); }
    kick(b, bar * BAR, 0.5, 95);
  }
}
function l3(b) { // 3 · quarante vagues : charleston en croches, grosse caisse sur 3, mélodie en cloche (FM)
  for (let bar = 0; bar < NBAR; bar++) {
    for (let s = 0; s < 8; s++) hat(b, bar * BAR + s * E8, s % 2 ? 0.09 : 0.05, s % 2 ? 0.3 : -0.2);
    kick(b, bar * BAR + 2 * BEAT, 0.42, 95);
    for (const [s, m, d] of notesOf(bar)) { const f = mtof(m); play(b, bar * BAR + s * E8, d * E8 + 1.3, (t) => Math.sin(TAU * f * t + 1.4 * Math.exp(-t * 3) * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.002, 0.75), { gain: 0.11, pan: 0.12 }); }
  }
}
function l4(b) { // 4 · les crêtes : un claquement sur 2 et 4 et une basse plus ronde
  for (let bar = 0; bar < NBAR; bar++) {
    for (const s of [1, 3]) { snare(b, bar * BAR + s * BEAT, 0.28, 210); const hp = svf(1800, 0.8, 1); for (const o of [0, 0.011, 0.023]) play(b, bar * BAR + s * BEAT + o, 0.12, (t) => hp(wn()) * env(t, 0.0005, 0.02), { gain: 0.12 }); }
    const f = mtof(ROOT[bar % 4] + 12); let ph = 0; const lp = svf(500, 1.5, 0);
    play(b, bar * BAR + 2 * E8, BAR - 2 * E8, (t) => { ph += f / SR; return lp(saw(ph)) * adsr(t, BAR - 2 * E8 - 0.1, 0.02, 0.1); }, { gain: 0.1 });
  }
}
function l5(b) { // 5 · Fresnel : des cordes aiguës qui brillent
  for (let bar = 0; bar < NBAR; bar++) for (const m of CH[bar % 4].slice(2).map((x) => x + 12)) {
    const lp = svf(3600, 0.7, 0); let ph = 0;
    play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.003 * Math.sin(TAU * 5.5 * t + m)) / SR; return lp(saw(ph)) * adsr(t, BAR - 0.1, 0.5, 0.5); }, { gain: 0.055, pan: (m % 3 - 1) * 0.5 });
  }
}
function l6(b) { // 6 · la lumière dans la crête : un piano, avec un écho
  const dry = bus();
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const [s, k] of [[1, 2], [3, 3], [4, 4], [7, 2]]) { const f = mtof(c[k] + 12); play(dry, bar * BAR + s * E8, 1.4, (t) => [1, 2, 3].reduce((a, h) => a + Math.sin(TAU * f * h * t) * env(t, 0.003, 0.8 / h) / h ** 1.7, 0), { gain: 0.1, pan: -0.25 }); }
  }
  const d = Math.round(3 * E8 * SR);
  for (const [src, dst, pan] of [[dry.l, b.l, 0], [dry.r, b.r, 1]]) {
    const y = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) y[i] = src[i] + 0.42 * y[wrap(i - d)];
    for (let i = 0; i < N; i++) dst[i] += src[i] + (y[i] - src[i]) * (pan ? 0.8 : 0.5);
  }
}
function l7(b) { // 7 · l'écume : un chœur large, des étincelles aiguës, la basse à l'octave
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const m of [c[1], c[2], c[4], c[2] + 12]) {
      const f1 = svf(700, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2600, 8, 1); let ph = 0;
      play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.25 * f3(x)) * adsr(t, BAR - 0.1, 0.6, 0.6); }, { gain: 0.045, pan: (m % 3 - 1) * 0.4 });
    }
    for (const [s, m] of notesOf(bar + 2)) { if (s % 2) continue; const f = mtof(m + 24); play(b, bar * BAR + s * E8 + E16, 1.2, (t) => Math.sin(TAU * f * t) * env(t, 0.002, 0.35), { gain: 0.045, pan: -0.4 }); }
    const f = mtof(ROOT[bar % 4] - 12); let ph = 0;
    play(b, bar * BAR, BAR, (t) => { ph += f / SR; return Math.sin(TAU * ph) * adsr(t, BAR - 0.1, 0.05, 0.2); }, { gain: 0.22 });
  }
}
const LFN = [l0, l1, l2, l3, l4, l5, l6, l7];

// ── la mer : un bruit filtré qui respire avec la houle ; il suit l'image (se tait quand la mer est plate) ──
function oceanAmount(T) { const w = PL.state(T).w; return { body: Math.min(1, 0.45 * w.amp1 + 0.55 * w.ampN), hiss: w.foam * 0.6 + w.chop * 0.4 }; }
const SEA = bus();
function sea() {
  for (const [ch, s0] of [[SEA.l, 0], [SEA.r, 1]]) {
    const lp = svf(500, 0.6, 0), hp = svf(2500, 0.7, 2), lp2 = svf(7000, 0.7, 0);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const T = i / SR, A = oceanAmount(T);
      // des vagues qui se brisent : une enveloppe lente faite de sinus entiers sur la boucle (elle boucle aussi)
      const sw = 0.5 + 0.5 * Math.sin(TAU * 4 * T / DUR + s0) * Math.sin(TAU * 7 * T / DUR + 1.3) + 0.25 * Math.sin(TAU * 11 * T / DUR + 2 * s0);
      lp.freq(300 + 900 * sw);
      const n = wn();
      const v = lp(n) * (0.5 + 0.8 * sw) * A.body * 0.9 + lp2(hp(n)) * Math.max(0, sw - 0.3) * A.hiss * 0.35;
      if (pass) ch[i] = v;
    }
  }
}

// ── les bruitages ──
const SFX = bus();
function drain(T, len) { // la mer se vide : un son qui tombe et un souffle aspiré
  let ph = 0; play(SFX, T, len + 0.4, (t) => { const k = Math.min(1, t / len); ph += (660 * 2 ** (-4 * k) + 30) / SR; return Math.sin(TAU * ph) * (1 - k * 0.6) * env(t, 0.01, 0.6); }, { gain: 0.25 });
  const bp = svf(3000, 1.4, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(4000 * 2 ** (-5 * k)); return bp(wn()) * Math.sin(Math.PI * k) * 1.4; }, { gain: 0.28 });
  INFO.cues.push({ T, type: 'drain' });
}
function thud(T) { // la feuille plate : un coup sourd, sec
  kick(SFX, T, 0.7, 70);
  INFO.cues.push({ T, type: 'thud' });
}
function step(T, k, gain = 0.17) { // une technique s'allume : une cloche, une note plus haut à chaque fois
  const m = [74, 76, 78, 81, 83, 85, 86][k - 1], f = mtof(m);
  const bp = svf(3500, 3, 1); play(SFX, T, 0.03, (t) => bp(wn()) * env(t, 0.0003, 0.004) * 3, { gain: 0.2 });
  play(SFX, T, 1.8, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 6) + 0.2 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.5), { gain, pan: 0.15 });
  INFO.cues.push({ T, type: 'step' + k });
}
function ticks(T0, T1, gain = 0.07) { // le compteur de triangles : des déclics de plus en plus serrés
  let T = T0, n = 0;
  while (T < T1) { const bp = svf(3000 + 1500 * rnd(), 4, 1); play(SFX, T, 0.02, (t) => bp(wn()) * env(t, 0.0003, 0.003) * 3, { gain, pan: wn() * 0.4 }); const u = (T - T0) / (T1 - T0); T += 0.06 * (1 - 0.75 * u) + 0.01; n++; }
  INFO.cues.push({ T: T0, type: `ticks×${n}` });
}
function swell(T, len, gain = 0.22) { // une vague qui se lève : un souffle filtré qui monte puis retombe
  const bp = svf(300, 1.2, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(250 * 2 ** (3 * Math.sin(Math.PI * k))); return bp(wn()) * Math.sin(Math.PI * k) ** 1.5 * 1.3; }, { gain, pan: -0.2 });
  INFO.cues.push({ T, type: 'swell' });
}
function fizz(T, len) { // l'écume : un pétillement
  const hp = svf(5000, 0.7, 2); for (let k = 0; k < 120; k++) { const t0 = T + rnd() * len * (0.3 + 0.7 * rnd()); play(SFX, t0, 0.03, (t) => hp(wn()) * env(t, 0.0005, 0.006), { gain: 0.05 + 0.05 * rnd(), pan: wn() * 0.7 }); }
  INFO.cues.push({ T, type: 'fizz' });
}
function bloom(T) { // « Just math. » : un grand coup et un scintillement
  kick(SFX, T, 0.55, 65);
  const lp = svf(400, 0.7, 0); play(SFX, T, 3.0, (t) => { lp.freq(400 + 7000 * Math.exp(-t * 1.1)); return lp(wn()) * Math.exp(-t * 1.3); }, { gain: 0.12 });
  CH[(Math.floor(T / BAR)) % 4].forEach((m, k) => { const f = mtof(m + 24); play(SFX, T + k * 0.05, 3, (t) => Math.sin(TAU * f * t) * env(t, 0.004, 1.2), { gain: 0.045, pan: (k - 2) * 0.3 }); });
  INFO.cues.push({ T, type: 'bloom' });
}
function beamHit(T) { // le pinceau du phare passe sur nous : un scintillement doux
  const bp = svf(6000, 4, 1); play(SFX, T - 0.5, 1.4, (t) => { const k = t / 1.4; return bp(wn()) * Math.sin(Math.PI * k) ** 2; }, { gain: 0.12, pan: 0.3 });
  INFO.cues.push({ T, type: 'beam' });
}
function cues() {
  drain(PL.DRAIN0, PL.DRAIN1 - PL.DRAIN0);
  thud(PL.DRAIN1);
  for (const S of PL.STEPS) step(PL.S0(S.k), S.k);
  ticks(PL.S0(1) + 0.05, PL.S0(1) + 1.4);
  swell(PL.S0(2), 1.6, 0.22); swell(PL.S0(3) + 0.1, 1.2, 0.14); swell(PL.S0(4), 1.4, 0.2);
  fizz(PL.S0(7) + 0.1, 1.6);
  beamHit(PL.beam ? 20.5 : 20.5);
  bloom(PL.LINE2);
}

// le volume de chaque couche : ouverte dans l'accroche, fermée quand la mer se vide, rouverte par sa technique
function gate(k, T) {
  if (k === 0) return 1;
  if (T < PL.DRAIN0) return 1;
  if (T < PL.S0(1)) return 1 - sm((T - PL.DRAIN0) / (PL.DRAIN1 - PL.DRAIN0 - 0.1));
  return sm((T - PL.S0(k) + 0.03) / 0.1);
}
// le filtre de la musique suit l'image : grand ouvert sur la mer finie, étouffé sur la feuille plate, puis il s'ouvre technique après technique
function cutoff(T) {
  const s = PL.state(T);
  const st = s.phase === 'hook' || s.phase === 'final' ? 7 : s.step;
  return 1500 * 2 ** (st * 0.5);
}
export function renderMusic() {
  for (let k = 0; k <= 7; k++) if (!MUTE.has('l' + k)) LFN[k](LAY[k]);
  if (!MUTE.has('sea')) sea();
  if (!MUTE.has('sfx')) cues();
  const raw = bus();
  for (let k = 0; k <= 7; k++) for (let i = 0; i < N; i++) { const g = gate(k, i / SR); raw.l[i] += LAY[k].l[i] * g; raw.r[i] += LAY[k].r[i] * g; }
  const mus = bus();
  const fl = svf(2000, 0.7, 0), fr = svf(2000, 0.7, 0);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const c = cutoff(i / SR); fl.freq(c); fr.freq(c); const L = fl(raw.l[i]), R = fr(raw.r[i]); if (pass) { mus.l[i] = L; mus.r[i] = R; } }
  reverb(mus, 0.24, 1.15);
  const out = bus();
  for (let i = 0; i < N; i++) { out.l[i] = mus.l[i] + SFX.l[i] + SEA.l[i] * 0.5; out.r[i] = mus.r[i] + SFX.r[i] + SEA.r[i] * 0.5; }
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
