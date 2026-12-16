// La bande-son du clip « How a game draws ONE frame », écrite en code : aucun son extérieur.
// La musique se construit comme l'image : une couche d'instruments de plus à chaque couche du rendu (120 BPM, une mesure par couche).
//   1 triangles : un arpège « numérique » ; 2 profondeur : la basse ; 3 normales : un arpège scintillant ; 4 couleur : la nappe ;
//   5 soleil : la cloche (mélodie) ; 6 ombres : la grosse caisse ; 7 ciel : charleston et cordes aiguës ; 8 reflets : piano en écho ;
//   9 brouillard : chœur ; 10 halo : caisse claire, tout le monde.
// Au début de la boucle (1,08 s), tout s'éteint sauf l'arpège des triangles : l'image vient d'être démontée.
// Chaque balayage a son souffle (qui descend avec la ligne) et une petite cloche quand la couche est posée.
// Outils (filtre, lecture en boucle, réverbération, limiteur) repris de screen-zoom/clip/sound.mjs.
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
let seed = 4242;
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


function kick(b, T, g = 1, f0 = 110) { let ph = 0; play(b, T, 0.45, (t) => { ph += TAU * (f0 * Math.exp(-t * 26) + 46) / SR; return Math.sin(ph) * env(t, 0.002, 0.16); }, { gain: g }); }
function snare(b, T, g = 0.5, tone = 200) { const hp = svf(1400, 0.7, 2); play(b, T, 0.3, (t) => (hp(wn()) * env(t, 0.001, 0.08) + Math.sin(TAU * tone * t) * env(t, 0.001, 0.05) * 0.6), { gain: g }); }
function hat(b, T, g = 0.12, pan = 0.25) { const hp = svf(8000, 0.7, 2); play(b, T, 0.07, (t) => hp(wn()) * env(t, 0.0005, 0.018), { gain: g, pan }); }

// ── l'harmonie : Gmaj9 – D/F# – Em9 – Asus4, une mesure chacun ──
const BEAT = 60 / PL.BPM, E8 = BEAT / 2, E16 = BEAT / 4, BAR = PL.BAR, NBAR = Math.round(DUR / BAR);
const ROOT = [43, 42, 40, 45];
const CH = [[55, 59, 62, 66, 69], [54, 57, 62, 66, 69], [52, 55, 59, 62, 66], [57, 62, 64, 69, 71]];
const MEL = [[78, null, 76, 74, null, 71, 74, null], [74, null, null, 69, 71, null, 74, 76], [79, null, 78, 76, null, 74, 71, null], [76, null, 73, 74, null, null, 69, null]];
const notesOf = (b) => { const m = MEL[b % 4], out = []; m.forEach((n, k) => { if (n === null) return; let d = 1; while (k + d < 8 && m[k + d] === null) d++; out.push([k, n, d]); }); return out; };

// chaque couche d'instruments rend la boucle entière dans son bus ; on l'ouvre au moment où sa couche d'image se pose
const LAY = Array.from({ length: 11 }, () => bus());
function l1(b) { // triangles : arpège carré, fin, en doubles croches
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 16; s++) {
      const m = c[[0, 2, 4, 2, 1, 3, 4, 3][s % 8]] + 12;
      const lp = svf(2400, 0.9, 0); let ph = 0;
      play(b, bar * BAR + s * E16, 0.16, (t) => { ph += mtof(m) / SR; return lp(sq(ph, 0.25)) * env(t, 0.002, 0.05); }, { gain: 0.2, pan: s % 2 ? 0.35 : -0.35 });
    }
  }
}
function l2(b) { // profondeur : la basse
  for (let bar = 0; bar < NBAR; bar++) {
    const f = mtof(ROOT[bar % 4]);
    for (const [s, len] of [[0, 1.4], [6, 0.5]]) { let ph = 0; play(b, bar * BAR + s * E8, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.08, 0.01, 0.08); }, { gain: 0.42 }); }
  }
}
function l3(b) { // normales : arpège en triangle, en croches, qui monte et descend, d'un côté à l'autre
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 8; s++) {
      const m = c[[0, 1, 2, 3, 4, 3, 2, 1][s]] + 12;
      let ph = 0; play(b, bar * BAR + s * E8, 0.5, (t) => { ph += mtof(m) / SR; return tri(ph) * env(t, 0.003, 0.18); }, { gain: 0.1, pan: Math.sin(s * 0.8) * 0.6 });
    }
  }
}
function l4(b) { // couleur : la nappe chaude (scies désaccordées, filtrées)
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    c.slice(0, 4).forEach((m, k) => {
      const lp = svf(900, 0.7, 0), ph = [0, 0.3, 0.6];
      play(b, bar * BAR, BAR + 0.25, (t) => { let v = 0; for (let d = 0; d < 3; d++) { ph[d] += mtof(m) * (1 + (d - 1) * 0.004) / SR; v += saw(ph[d]); } return lp(v / 3) * adsr(t, BAR - 0.05, 0.25, 0.3); }, { gain: 0.07, pan: (k - 1.5) * 0.3 });
    });
  }
}
function l5(b) { // soleil : la mélodie en cloche (FM)
  for (let bar = 0; bar < NBAR; bar++) for (const [s, m, d] of notesOf(bar)) {
    const f = mtof(m);
    play(b, bar * BAR + s * E8, d * E8 + 1.2, (t) => Math.sin(TAU * f * t + 1.6 * Math.exp(-t * 3) * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.002, 0.7), { gain: 0.15, pan: 0.1 });
  }
}
function l6(b) { // ombres : la grosse caisse, sur 1 et 3
  for (let bar = 0; bar < NBAR; bar++) for (const s of [0, 2]) kick(b, bar * BAR + s * BEAT, 0.55);
}
function l7(b) { // ciel : charleston en croches, cordes aiguës
  for (let bar = 0; bar < NBAR; bar++) {
    for (let s = 0; s < 8; s++) hat(b, bar * BAR + s * E8, s % 2 ? 0.1 : 0.055, s % 2 ? 0.3 : -0.2);
    const c = CH[bar % 4];
    for (const m of [c[3] + 12, c[4] + 12]) { const lp = svf(3000, 0.7, 0); let ph = 0; play(b, bar * BAR, BAR + 0.3, (t) => { ph += mtof(m) * (1 + 0.003 * Math.sin(TAU * 5.5 * t)) / SR; return lp(saw(ph)) * adsr(t, BAR - 0.1, 0.4, 0.4); }, { gain: 0.035, pan: m % 2 ? 0.4 : -0.4 }); }
  }
}
function l8(b) { // reflets : piano, avec un écho (le même motif, rejoué plus bas : comme dans l'eau)
  const dry = bus();
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const [s, k] of [[1, 2], [3, 3], [4, 4], [7, 2]]) {
      const f = mtof(c[k] + 12);
      play(dry, bar * BAR + s * E8, 1.2, (t) => [1, 2, 3].reduce((a, h) => a + Math.sin(TAU * f * h * t) * env(t, 0.003, 0.7 / h) / h ** 1.7, 0), { gain: 0.11, pan: -0.25 });
    }
  }
  const d = Math.round(3 * E8 * SR);
  for (const [src, dst, pan] of [[dry.l, b.l, 0], [dry.r, b.r, 1]]) {
    const y = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) y[i] = src[i] + 0.45 * y[wrap(i - d)];
    for (let i = 0; i < N; i++) dst[i] += src[i] + (y[i] - src[i]) * (pan ? 0.8 : 0.5);
  }
}
function l9(b) { // brouillard : un chœur (trois formants sur une scie douce)
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const m of [c[1], c[2], c[4]]) {
      const f1 = svf(700, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2600, 8, 1); let ph = 0;
      play(b, bar * BAR, BAR + 0.4, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.25 * f3(x)) * adsr(t, BAR - 0.1, 0.5, 0.5); }, { gain: 0.05, pan: (m % 3 - 1) * 0.35 });
    }
  }
}
function l10(b) { // halo : caisse claire sur 2 et 4, basse à l'octave, un ride
  for (let bar = 0; bar < NBAR; bar++) {
    for (const s of [1, 3]) snare(b, bar * BAR + s * BEAT, 0.34);
    for (let s = 0; s < 4; s++) hat(b, bar * BAR + s * BEAT + E8, 0.07, -0.35);
    const f = mtof(ROOT[bar % 4] + 12);
    for (let s = 0; s < 8; s += 2) { let ph = 0; play(b, bar * BAR + s * E8 + E8, 0.2, (t) => { ph += f / SR; return saw(ph) * env(t, 0.004, 0.08); }, { gain: 0.06 }); }
  }
}
const LFN = [null, l1, l2, l3, l4, l5, l6, l7, l8, l9, l10];
const LV = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

// ── les bruitages ──
const SFX = bus();
function sweep(T, len, up, gain = 0.3) { // le balayage : un souffle filtré qui suit la ligne
  const bp = svf(1000, 2.2, 1);
  play(SFX, T, len, (t) => { const k = t / len; bp.freq(up ? 300 * 2 ** (5 * k) : 6000 * 2 ** (-4 * k)); return bp(wn()) * Math.sin(Math.PI * k) ** 0.8 * 1.4; }, { gain });
  INFO.cues.push({ T, type: up ? 'up' : 'sweep' });
}
function chime(T, k, gain = 0.16) { // la couche est posée : une petite cloche, une note plus haut à chaque couche
  const m = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95][k - 1], f = mtof(m);
  play(SFX, T, 1.6, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 6)) * env(t, 0.002, 0.45), { gain, pan: 0.15 });
  INFO.cues.push({ T, type: 'chime' + k });
}
function ticks(T0, T1) { // le compteur de triangles : des déclics de plus en plus serrés
  let T = T0, n = 0;
  while (T < T1) { const f = 3000 + 1500 * rnd(); const bp = svf(f, 4, 1); play(SFX, T, 0.02, (t) => bp(wn()) * env(t, 0.0003, 0.003) * 3, { gain: 0.09, pan: wn() * 0.4 }); const u = (T - T0) / (T1 - T0); T += 0.06 * (1 - 0.75 * u) + 0.01; n++; }
  INFO.cues.push({ T: T0, type: `ticks×${n}` });
}
function powerDown(T) { // l'image se démonte : la musique s'éteint d'un coup, avec un « ploc » grave
  let ph = 0; play(SFX, T - 0.05, 0.5, (t) => { ph += (180 * Math.exp(-t * 7) + 40) / SR; return Math.sin(TAU * ph) * env(t, 0.003, 0.15); }, { gain: 0.35 });
  INFO.cues.push({ T, type: 'down' });
}
function hit(T) { // l'image finale : un coup sourd et un souffle qui s'ouvre
  kick(SFX, T, 0.5, 70);
  const lp = svf(400, 0.7, 0); play(SFX, T - 0.6, 2.6, (t) => { lp.freq(300 + 6000 * sm(t / 0.6) * Math.exp(-Math.max(0, t - 0.6) * 1.2)); return lp(wn()) * (t < 0.6 ? (t / 0.6) ** 2 : Math.exp(-(t - 0.6) * 1.4)); }, { gain: 0.22 });
  INFO.cues.push({ T, type: 'final' });
}
function cues() {
  sweep(PL.UP_START, PL.DUR - PL.UP_START + PL.T1, true, 0.22);
  ticks(PL.T1, PL.T1 + 1.3);
  powerDown(PL.T1);
  for (let k = 2; k <= 10; k++) { sweep(PL.T_OF(k) - PL.SWEEP, PL.SWEEP + 0.05, false, 0.26); chime(PL.T_OF(k), k); }
  hit(PL.T_OF(10));
}

// le volume de chaque couche d'instruments selon le temps : ouverte dès sa couche d'image, jusqu'à la fin de la boucle,
// et pendant le début de la boucle (avant que l'image soit démontée)
function gate(k, T) {
  if (k === 1) return 1;
  const on = PL.T_OF(k) - PL.SWEEP * 0.5;
  if (T < PL.T1) return 1 - sm((T - (PL.T1 - 0.06)) / 0.06);
  return sm((T - on) / 0.2);
}
export function renderMusic() {
  for (let k = 1; k <= 10; k++) if (!MUTE.has('l' + k)) LFN[k](LAY[k]);
  if (!MUTE.has('sfx')) cues();
  const mus = bus();
  for (let k = 1; k <= 10; k++) for (let i = 0; i < N; i++) { const g = gate(k, i / SR) * LV[k]; mus.l[i] += LAY[k].l[i] * g; mus.r[i] += LAY[k].r[i] * g; }
  reverb(mus, 0.22, 1.1);
  const out = bus();
  for (let i = 0; i < N; i++) { out.l[i] = mus.l[i] + SFX.l[i]; out.r[i] = mus.r[i] + SFX.r[i]; }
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
