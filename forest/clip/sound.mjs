// La bande-son du clip « Why do trees POP IN? », écrite en code : aucun son extérieur.
// Elle se construit comme l'image : la forêt finie ouvre le clip avec toute la musique ; quand la forêt disparaît, tout tombe ;
// puis une couche d'instruments de plus à chaque étape (96 BPM, une mesure par étape), et le filtre s'ouvre.
// Chaque pop de l'image (calculé par le plan : quel arbre change de niveau, à quelle image) a son « pop » dans le son.
// La forêt elle-même (vent dans les aiguilles, oiseaux du soir) suit l'image : muette quand il ne reste qu'un arbre.
// Outils (filtre, lecture en boucle, réverbération, limiteur) repris de ocean/clip/sound.mjs.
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

// ── l'harmonie (chaude, 96 BPM) : Emaj9 – C#m9 – Amaj9 – B6sus, une mesure (2,5 s) chacun ──
const BEAT = 60 / PL.BPM, E8 = BEAT / 2, E16 = BEAT / 4, BAR = PL.BAR, NBAR = Math.round(DUR / BAR);
const ROOT = [40, 37, 33, 35];
const CH = [[56, 59, 63, 66, 71], [52, 56, 59, 63, 66], [57, 61, 64, 68, 71], [54, 59, 61, 63, 68]];
const MEL = [[75, null, 73, 71, null, 68, 71, null], [73, null, null, 68, 71, null, 73, 75], [76, null, 73, 71, null, 68, 71, null], [71, null, 68, 66, null, null, 63, null]];
const notesOf = (b) => { const m = MEL[b % 4], out = []; m.forEach((n, k) => { if (n === null) return; let d = 1; while (k + d < 8 && m[k + d] === null) d++; out.push([k, n, d]); }); return out; };

const LAY = Array.from({ length: 8 }, () => bus());
function l0(b) { // une nappe chaude (scies désaccordées, filtrées)
  for (let bar = 0; bar < NBAR; bar++) CH[bar % 4].slice(0, 4).forEach((m, k) => {
    const lp = svf(800, 0.7, 0), ph = [0, 0.37, 0.71];
    play(b, bar * BAR, BAR + 0.4, (t) => { let v = 0; for (let d = 0; d < 3; d++) { ph[d] += mtof(m) * (1 + (d - 1) * 0.006) / SR; v += saw(ph[d]); } return lp(v / 3) * adsr(t, BAR - 0.05, 0.35, 0.4); }, { gain: 0.1, pan: (k - 1.5) * 0.35 });
  });
}
function l1(b) { // 1 · un arbre : une boîte à musique en croches
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 8; s++) { const f = mtof(c[[0, 2, 4, 2, 1, 3, 4, 3][s]] + 12); play(b, bar * BAR + s * E8, 1.0, (t) => (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 4.01 * t) * Math.exp(-t * 12)) * env(t, 0.002, 0.35), { gain: 0.26, pan: s % 2 ? 0.35 : -0.35 }); }
  }
}
function l2(b) { // 2 · un million : la basse et la grosse caisse
  for (let bar = 0; bar < NBAR; bar++) {
    const f = mtof(ROOT[bar % 4]);
    for (const [s, len] of [[0, 1.5], [5, 0.3], [6, 0.6]]) { let ph = 0; play(b, bar * BAR + s * E8, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.08, 0.01, 0.1); }, { gain: 0.5 }); }
    kick(b, bar * BAR, 0.5, 95); kick(b, bar * BAR + 2 * BEAT, 0.42, 95);
  }
}
function l3(b) { // 3 · astuce 1 : charleston en croches, mélodie en cloche (FM)
  for (let bar = 0; bar < NBAR; bar++) {
    for (let s = 0; s < 8; s++) hat(b, bar * BAR + s * E8, s % 2 ? 0.09 : 0.05, s % 2 ? 0.3 : -0.2);
    for (const [s, m, d] of notesOf(bar)) { const f = mtof(m); play(b, bar * BAR + s * E8, d * E8 + 1.3, (t) => Math.sin(TAU * f * t + 1.4 * Math.exp(-t * 3) * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.002, 0.75), { gain: 0.1, pan: 0.12 }); }
  }
}
function l4(b) { // 4 · astuce 2 : un claquement sur 2 et 4, une basse plus ronde
  for (let bar = 0; bar < NBAR; bar++) {
    for (const s of [1, 3]) { snare(b, bar * BAR + s * BEAT, 0.26, 210); const hp = svf(1800, 0.8, 1); for (const o of [0, 0.011, 0.023]) play(b, bar * BAR + s * BEAT + o, 0.12, (t) => hp(wn()) * env(t, 0.0005, 0.02), { gain: 0.12 }); }
    const f = mtof(ROOT[bar % 4] + 12); let ph = 0; const lp = svf(500, 1.5, 0);
    play(b, bar * BAR + 2 * E8, BAR - 2 * E8, (t) => { ph += f / SR; return lp(saw(ph)) * adsr(t, BAR - 2 * E8 - 0.1, 0.02, 0.1); }, { gain: 0.1 });
  }
}
function l5(b) { // 5 · astuce 3 : des cordes aiguës
  for (let bar = 0; bar < NBAR; bar++) for (const m of CH[bar % 4].slice(2).map((x) => x + 12)) {
    const lp = svf(3600, 0.7, 0); let ph = 0;
    play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.003 * Math.sin(TAU * 5.5 * t + m)) / SR; return lp(saw(ph)) * adsr(t, BAR - 0.1, 0.5, 0.5); }, { gain: 0.05, pan: (m % 3 - 1) * 0.5 });
  }
}
function l6(b) { // 6 · le pop : un piano en écho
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
function l7(b) { // 7 · la solution : un chœur large, des étincelles, la basse à l'octave
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const m of [c[1], c[2], c[4], c[2] + 12]) {
      const f1 = svf(700, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2600, 8, 1); let ph = 0;
      play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.25 * f3(x)) * adsr(t, BAR - 0.1, 0.6, 0.6); }, { gain: 0.045, pan: (m % 3 - 1) * 0.4 });
    }
    for (const [s, m] of notesOf(bar + 2)) { if (s % 2) continue; const f = mtof(m + 24); play(b, bar * BAR + s * E8 + E16, 1.2, (t) => Math.sin(TAU * f * t) * env(t, 0.002, 0.35), { gain: 0.04, pan: -0.4 }); }
    const f = mtof(ROOT[bar % 4] - 12); let ph = 0;
    play(b, bar * BAR, BAR, (t) => { ph += f / SR; return Math.sin(TAU * ph) * adsr(t, BAR - 0.1, 0.05, 0.2); }, { gain: 0.2 });
  }
}
const LFN = [l0, l1, l2, l3, l4, l5, l6, l7];

// ── la forêt : le vent dans les aiguilles et des oiseaux du soir ; elle suit l'image (combien d'arbres sont là) ──
function forestAmount(T) { const R = PL.growAt(((T % DUR) + DUR) % DUR); return R > 1e8 ? 1 : Math.min(1, Math.max(0, (Math.log(R) - Math.log(22)) / (Math.log(3000) - Math.log(22)))); }
const AMB = bus();
function forest() {
  for (const [ch, s0] of [[AMB.l, 0], [AMB.r, 1]]) {
    const bp = svf(900, 0.8, 1), hp = svf(3000, 0.7, 2);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const T = i / SR, A = forestAmount(T);
      const gust = 0.5 + 0.35 * Math.sin(TAU * 3 * T / DUR + s0) * Math.sin(TAU * 5 * T / DUR + 0.7) + 0.15 * Math.sin(TAU * 13 * T / DUR + s0 * 2);
      bp.freq(500 + 900 * gust);
      const n = wn();
      const v = bp(n) * gust * 0.7 * (0.25 + 0.75 * A) + hp(n) * gust * gust * 0.12 * A;
      if (pass) ch[i] = v;
    }
  }
  // des oiseaux : deux ou trois notes glissées, posées seulement quand la forêt est là
  for (let k = 0; k < 9; k++) {
    const T = 0.4 + k * 2.71 + rnd() * 0.8; if (forestAmount(T) < 0.6) continue;
    const f0 = 2600 + rnd() * 1400, n = 2 + Math.floor(rnd() * 3), pan = wn() * 0.8;
    for (let j = 0; j < n; j++) { let ph = 0; const T0 = T + j * 0.13; play(AMB, T0, 0.11, (t) => { ph += (f0 * (1 + 0.35 * Math.sin(Math.PI * t / 0.11)) - j * 80) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.11) ** 2; }, { gain: 0.05, pan }); }
  }
}

// ── les bruitages ──
const SFX = bus();
function vanish(T, len) { // la forêt disparaît : un son qui tombe et un souffle aspiré
  let ph = 0; play(SFX, T, len + 0.4, (t) => { const k = Math.min(1, t / len); ph += (700 * 2 ** (-4 * k) + 30) / SR; return Math.sin(TAU * ph) * (1 - k * 0.6) * env(t, 0.01, 0.6); }, { gain: 0.22 });
  const bp = svf(3000, 1.4, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(5000 * 2 ** (-5 * k)); return bp(wn()) * Math.sin(Math.PI * k) * 1.4; }, { gain: 0.26 });
  INFO.cues.push({ T, type: 'vanish' });
}
function pop(T, big) { // un arbre change de niveau : « pop » (une bulle qui monte + un déclic)
  let ph = 0; const f0 = big ? 300 : 420;
  play(SFX, T, 0.16, (t) => { ph += f0 * (1 + 3.5 * (1 - Math.exp(-t * 60))) / SR; return Math.sin(TAU * ph) * env(t, 0.001, 0.035); }, { gain: 0.32, pan: wn() * 0.3 });
  const bp = svf(2500, 2, 1); play(SFX, T, 0.02, (t) => bp(wn()) * env(t, 0.0003, 0.003) * 2, { gain: 0.12 });
  INFO.cues.push({ T, type: 'pop' });
}
function step(T, k, gain = 0.16) { // une étape : une cloche, une note plus haut à chaque fois
  const m = [76, 78, 80, 83, 85, 87, 88][k - 1], f = mtof(m);
  const bp = svf(3500, 3, 1); play(SFX, T, 0.03, (t) => bp(wn()) * env(t, 0.0003, 0.004) * 3, { gain: 0.2 });
  play(SFX, T, 1.8, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 6) + 0.2 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.5), { gain, pan: 0.15 });
  INFO.cues.push({ T, type: 'step' + k });
}
function ticks(T0, T1, gain = 0.07) { // le compteur qui monte : des déclics de plus en plus serrés
  let T = T0, n = 0;
  while (T < T1) { const bp = svf(3000 + 1500 * rnd(), 4, 1); play(SFX, T, 0.02, (t) => bp(wn()) * env(t, 0.0003, 0.003) * 3, { gain, pan: wn() * 0.4 }); const u = (T - T0) / (T1 - T0); T += 0.07 * (1 - 0.8 * u) + 0.008; n++; }
  INFO.cues.push({ T: T0, type: `ticks×${n}` });
}
function drop(T, len, gain = 0.14) { // le compteur qui tombe : un glissando vers le grave
  let ph = 0; play(SFX, T, len, (t) => { const k = t / len; ph += 1400 * 2 ** (-3.2 * k) / SR; return (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * 2 * ph)) * Math.sin(Math.PI * Math.min(1, k * 1.2)) ** 0.5 * (1 - k); }, { gain, pan: -0.1 });
  INFO.cues.push({ T, type: 'drop' });
}
function grow(T, len) { // la forêt repousse : un souffle qui monte, large
  const bp = svf(200, 1.0, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(200 * 2 ** (4.5 * k)); return bp(wn()) * Math.sin(Math.PI * Math.min(1, k * 1.1)) ** 1.2 * 1.3; }, { gain: 0.22, pan: 0.2 });
  INFO.cues.push({ T, type: 'grow' });
}
function bloom(T) { // la fin : un grand coup et un scintillement
  kick(SFX, T, 0.5, 65);
  const lp = svf(400, 0.7, 0); play(SFX, T, 3.0, (t) => { lp.freq(400 + 7000 * Math.exp(-t * 1.1)); return lp(wn()) * Math.exp(-t * 1.3); }, { gain: 0.1 });
  CH[(Math.floor(T / BAR)) % 4].forEach((m, k) => { const f = mtof(m + 24); play(SFX, T + k * 0.05, 3, (t) => Math.sin(TAU * f * t) * env(t, 0.004, 1.2), { gain: 0.04, pan: (k - 2) * 0.3 }); });
  INFO.cues.push({ T, type: 'bloom' });
}
function cues() {
  vanish(PL.SHRINK0, PL.SHRINK1 - PL.SHRINK0);
  kick(SFX, PL.SHRINK1 + 0.02, 0.55, 70); INFO.cues.push({ T: PL.SHRINK1, type: 'thud' });
  for (const S of PL.STEPS) step(PL.S0(S.k), S.k);
  for (const e of PL.pops()) pop(e.t, e.to === 1);
  grow(PL.GROW0, PL.GROW1 - PL.GROW0 + 0.3);
  ticks(PL.GROW0, PL.GROW1);
  drop(PL.S0(3) + 0.5, 1.3); drop(PL.S0(4) + 0.3, 1.2, 0.12); drop(PL.S0(5) + 0.3, 1.2, 0.11);
  bloom(PL.LINE2);
}

// le volume de chaque couche : ouverte dans l'accroche, fermée quand la forêt disparaît, rouverte par son étape
function gate(k, T) {
  if (k === 0) return 1;
  if (T < PL.SHRINK0) return 1;
  if (T < PL.S0(1)) return 1 - sm((T - PL.SHRINK0) / (PL.SHRINK1 - PL.SHRINK0 - 0.1));
  return sm((T - PL.S0(k) + 0.03) / 0.1);
}
function cutoff(T) {
  if (T < PL.SHRINK0 || T >= PL.END) return 1500 * 2 ** 3.5;
  if (T < PL.S0(1)) return 1500 * 2 ** (3.5 * (1 - sm((T - PL.SHRINK0) / (PL.SHRINK1 - PL.SHRINK0))));
  const st = Math.min(7, (T - PL.S0(1)) / BAR + 1);
  return 1500 * 2 ** (st * 0.5);
}
export function renderMusic() {
  for (let k = 0; k <= 7; k++) if (!MUTE.has('l' + k)) LFN[k](LAY[k]);
  if (!MUTE.has('amb')) forest();
  if (!MUTE.has('sfx')) cues();
  const raw = bus();
  for (let k = 0; k <= 7; k++) for (let i = 0; i < N; i++) { const g = gate(k, i / SR); raw.l[i] += LAY[k].l[i] * g; raw.r[i] += LAY[k].r[i] * g; }
  const mus = bus();
  const fl = svf(2000, 0.7, 0), fr = svf(2000, 0.7, 0);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const c = cutoff(i / SR); fl.freq(c); fr.freq(c); const L = fl(raw.l[i]), R = fr(raw.r[i]); if (pass) { mus.l[i] = L; mus.r[i] = R; } }
  reverb(mus, 0.24, 1.15);
  const out = bus();
  for (let i = 0; i < N; i++) { out.l[i] = mus.l[i] + SFX.l[i] + AMB.l[i] * 0.45; out.r[i] = mus.r[i] + SFX.r[i] + AMB.r[i] * 0.45; }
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
