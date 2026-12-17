// La bande-son du clip « Why did PS1 games look like THIS? », écrite en code : aucun son extérieur.
// La musique se construit comme l'image : une couche d'instruments de plus à chaque limite réparée (80 BPM, une mesure par limite),
// et sa « fidélité » suit l'image : elle ondule tant que l'image tremble, puis son filtre s'ouvre à chaque réparation.
// (Ce n'est qu'une image sonore : le son de la PS1 elle-même était de qualité CD.)
// Chaque balayage a son souffle (de gauche à droite, comme la ligne), chaque réparation un déclic et une cloche.
// Outils (filtre, lecture en boucle, réverbération, limiteur) repris de one-frame/clip/sound.mjs.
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

function kick(b, T, g = 1, f0 = 110) { let ph = 0; play(b, T, 0.5, (t) => { ph += TAU * (f0 * Math.exp(-t * 24) + 44) / SR; return Math.sin(ph) * env(t, 0.002, 0.2); }, { gain: g }); }
function snare(b, T, g = 0.5, tone = 190) { const hp = svf(1300, 0.7, 2); play(b, T, 0.35, (t) => (hp(wn()) * env(t, 0.001, 0.1) + Math.sin(TAU * tone * t) * env(t, 0.001, 0.06) * 0.6), { gain: g }); }
function hat(b, T, g = 0.12, pan = 0.25) { const hp = svf(8500, 0.7, 2); play(b, T, 0.07, (t) => hp(wn()) * env(t, 0.0005, 0.02), { gain: g, pan }); }

// ── l'harmonie (nostalgique, 80 BPM) : Fmaj9 – Em9 – Dm9 – Cadd9, une mesure (3 s) chacun ──
const BEAT = 60 / PL.BPM, E8 = BEAT / 2, E16 = BEAT / 4, BAR = PL.BAR, NBAR = Math.round(DUR / BAR);
const ROOT = [41, 40, 38, 36];
const CH = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 55, 60, 62, 64]];
const MEL = [[72, null, 71, 69, null, 67, 69, null], [71, null, null, 67, 69, null, 71, 74], [72, null, 69, 67, null, 65, 64, null], [67, null, 64, 62, null, null, 64, null]];
const notesOf = (b) => { const m = MEL[b % 4], out = []; m.forEach((n, k) => { if (n === null) return; let d = 1; while (k + d < 8 && m[k + d] === null) d++; out.push([k, n, d]); }); return out; };

// les couches d'instruments : chacune rend la boucle entière dans son bus et s'ouvre quand sa limite est réparée
// (0 : dès l'accroche ; 1 à 6 : les réparations ; 7 : la lumière moderne)
const LAY = Array.from({ length: 8 }, () => bus());
function l0(b) { // l'accroche : un arpège carré en doubles croches et une nappe douce (un son de console des années 90)
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 16; s++) {
      const m = c[[0, 2, 4, 2, 1, 3, 4, 3][s % 8]] + 12;
      const lp = svf(2600, 0.9, 0); let ph = 0;
      play(b, bar * BAR + s * E16, 0.2, (t) => { ph += mtof(m) / SR; return lp(sq(ph, 0.25)) * env(t, 0.002, 0.07); }, { gain: 0.3, pan: s % 2 ? 0.35 : -0.35 });
    }
    c.slice(0, 4).forEach((m, k) => { const lp = svf(800, 0.7, 0), ph = [0, 0.3]; play(b, bar * BAR, BAR + 0.3, (t) => { let v = 0; for (let d = 0; d < 2; d++) { ph[d] += mtof(m) * (1 + (d - 0.5) * 0.005) / SR; v += saw(ph[d]); } return lp(v / 2) * adsr(t, BAR - 0.05, 0.4, 0.35); }, { gain: 0.08, pan: (k - 1.5) * 0.3 }); });
  }
  lBass(b);
}
function lBass(b) { // la basse (dès l'accroche)
  for (let bar = 0; bar < NBAR; bar++) {
    const f = mtof(ROOT[bar % 4]);
    for (const [s, len] of [[0, 1.6], [5, 0.3], [6, 0.7]]) { let ph = 0; play(b, bar * BAR + s * E8, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.08, 0.01, 0.1); }, { gain: 0.42 }); }
  }
}
function l1(b) { // 1 · un arpège en triangle, en croches, qui monte et descend
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 8; s++) { const m = c[[0, 1, 2, 3, 4, 3, 2, 1][s]] + 24; let ph = 0; play(b, bar * BAR + s * E8, 0.6, (t) => { ph += mtof(m) / SR; return tri(ph) * env(t, 0.003, 0.22); }, { gain: 0.08, pan: Math.sin(s * 0.8) * 0.6 }); }
  }
}
function l2(b) { // 2 · la grosse caisse, sur 1 et 3
  for (let bar = 0; bar < NBAR; bar++) for (const s of [0, 2]) kick(b, bar * BAR + s * BEAT, 0.55);
}
function l3(b) { // 3 · charleston en croches et la mélodie en cloche (FM)
  for (let bar = 0; bar < NBAR; bar++) {
    for (let s = 0; s < 8; s++) hat(b, bar * BAR + s * E8, s % 2 ? 0.09 : 0.05, s % 2 ? 0.3 : -0.2);
    for (const [s, m, d] of notesOf(bar)) { const f = mtof(m + 12); play(b, bar * BAR + s * E8, d * E8 + 1.4, (t) => Math.sin(TAU * f * t + 1.5 * Math.exp(-t * 3) * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.002, 0.8), { gain: 0.12, pan: 0.1 }); }
  }
}
function l4(b) { // 4 · caisse claire sur 2 et 4, cordes
  for (let bar = 0; bar < NBAR; bar++) {
    for (const s of [1, 3]) snare(b, bar * BAR + s * BEAT, 0.3);
    const c = CH[bar % 4];
    for (const m of [c[2] + 12, c[3] + 12, c[4] + 12]) { const lp = svf(3200, 0.7, 0); let ph = 0; play(b, bar * BAR, BAR + 0.4, (t) => { ph += mtof(m) * (1 + 0.003 * Math.sin(TAU * 5.5 * t + m)) / SR; return lp(saw(ph)) * adsr(t, BAR - 0.1, 0.5, 0.5); }, { gain: 0.03, pan: (m % 3 - 1) * 0.4 }); }
  }
}
function l5(b) { // 5 · un piano, avec un écho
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
function l7(b) { // 7 · la lumière : un chœur large et une basse à l'octave
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const m of [c[1], c[2], c[4], c[2] + 12]) {
      const f1 = svf(700, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2600, 8, 1); let ph = 0;
      play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.25 * f3(x)) * adsr(t, BAR - 0.1, 0.6, 0.6); }, { gain: 0.05, pan: (m % 3 - 1) * 0.4 });
    }
    const f = mtof(ROOT[bar % 4] - 12); let ph = 0;
    play(b, bar * BAR, BAR, (t) => { ph += f / SR; return Math.sin(TAU * ph) * adsr(t, BAR - 0.1, 0.05, 0.2); }, { gain: 0.25 });
  }
}
function l6(b) { // 6 · des étincelles : une cloche aiguë qui répond à la mélodie
  for (let bar = 0; bar < NBAR; bar++) for (const [s, m] of notesOf(bar + 2)) {
    if (s % 2) continue; const f = mtof(m + 24);
    play(b, bar * BAR + s * E8 + E16, 1.2, (t) => Math.sin(TAU * f * t) * env(t, 0.002, 0.35), { gain: 0.05, pan: -0.4 });
  }
}
const LFN = [l0, l1, l2, l3, l4, l5, l6, l7];

// ── les bruitages ──
const SFX = bus();
function sweep(T, len, gain = 0.28) { // le balayage : un souffle filtré qui traverse l'écran de gauche à droite
  const bp = svf(1000, 2.2, 1);
  const i0 = Math.round(T * SR), n = Math.round(len * SR);
  for (let i = 0; i < n; i++) {
    const k = i / n; bp.freq(500 * 2 ** (3.5 * k));
    const v = bp(wn()) * Math.sin(Math.PI * k) ** 0.8 * 1.4 * gain, pan = -0.8 + 1.6 * k;
    const j = wrap(i0 + i); SFX.l[j] += v * Math.min(1, 1 - pan); SFX.r[j] += v * Math.min(1, 1 + pan);
  }
  INFO.cues.push({ T, type: 'sweep' });
}
function fixed(T, k, gain = 0.2) { // une limite réparée : un déclic et une cloche, une note plus haut à chaque fois
  const m = [76, 79, 81, 84, 86, 88][k - 1], f = mtof(m);
  const bp = svf(3500, 3, 1); play(SFX, T, 0.03, (t) => bp(wn()) * env(t, 0.0003, 0.004) * 3, { gain: 0.25 });
  play(SFX, T, 1.8, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 6) + 0.2 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.5), { gain, pan: 0.15 });
  INFO.cues.push({ T, type: 'fix' + k });
}
function ticks(T0, T1, gain = 0.08) { // un compteur : des déclics de plus en plus serrés
  let T = T0, n = 0;
  while (T < T1) { const bp = svf(3000 + 1500 * rnd(), 4, 1); play(SFX, T, 0.02, (t) => bp(wn()) * env(t, 0.0003, 0.003) * 3, { gain, pan: wn() * 0.4 }); const u = (T - T0) / (T1 - T0); T += 0.06 * (1 - 0.75 * u) + 0.01; n++; }
  INFO.cues.push({ T: T0, type: `ticks×${n}` });
}
function riser(T, len) { // la lumière arrive : un souffle qui monte, puis un grand coup avec un scintillement
  const bp = svf(400, 1.5, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(300 * 2 ** (5 * k)); return bp(wn()) * k ** 2 * 1.6; }, { gain: 0.3 });
  INFO.cues.push({ T, type: 'riser' });
}
function bloom(T) {
  kick(SFX, T, 0.6, 65);
  const lp = svf(400, 0.7, 0); play(SFX, T, 3.2, (t) => { lp.freq(400 + 7000 * Math.exp(-t * 1.1)); return lp(wn()) * Math.exp(-t * 1.3); }, { gain: 0.16 });
  CH[(Math.floor(T / BAR)) % 4].forEach((m, k) => { const f = mtof(m + 24); play(SFX, T + k * 0.05, 3, (t) => Math.sin(TAU * f * t) * env(t, 0.004, 1.2), { gain: 0.05, pan: (k - 2) * 0.3 }); });
  INFO.cues.push({ T, type: 'bloom' });
}
function glitch(T0, T1) { // retour à la PS1 : des éclats de son en morceaux qui retombent
  for (let T = T0, k = 0; T < T1; T += 0.05 + 0.04 * rnd(), k++) {
    const f = 900 * 2 ** (-k * 0.25) * (0.8 + 0.4 * rnd()); let ph = 0;
    play(SFX, T, 0.045, (t) => { ph += f / SR; return sq(ph) * 0.5 * env(t, 0.001, 0.02); }, { gain: 0.13, pan: wn() * 0.5 });
  }
  let ph = 0; play(SFX, T0, 0.6, (t) => { ph += (220 * Math.exp(-t * 5) + 40) / SR; return Math.sin(TAU * ph) * env(t, 0.003, 0.2); }, { gain: 0.3 });
  INFO.cues.push({ T: T0, type: 'glitch' });
}
function cues() {
  for (const F of PL.FIXES) { sweep(PL.T_OF(F.k) - PL.WIPE, PL.WIPE + 0.05); fixed(PL.T_OF(F.k), F.k); }
  ticks(PL.T_OF(5) - PL.WIPE + 0.2, PL.T_OF(5) + 1.1, 0.06); // les pixels comptés
  riser(PL.LIGHT0 - 0.4, PL.LIGHT1 - PL.LIGHT0 + 0.4);
  bloom(PL.LIGHT1);
  ticks(PL.SAME, PL.SAME + 0.9, 0.05);
  glitch(PL.BACK0, PL.BACK1);
}

// le volume de chaque couche selon le temps : ouverte quand sa limite est réparée, fermée au retour à la PS1 (raccord de boucle)
function gate(k, T) {
  if (k === 0) return 1;
  const on = k <= 6 ? PL.T_OF(k) - 0.05 : PL.LIGHT1 - 0.05;
  if (T >= PL.BACK0) return 1 - sm((T - PL.BACK0) / 0.12);
  return sm((T - on) / 0.12);
}
// la « fidélité » de la musique suit l'image : au début elle ondule (comme l'image qui tremble) et reste étouffée ;
// chaque réparation ouvre un peu le filtre, la première arrête l'ondulation
function fidelity(T) {
  const s = PL.state(T);
  const wob = T < PL.T_OF(1) - PL.WIPE ? 1 : T < PL.T_OF(1) ? 1 - sm((T - (PL.T_OF(1) - PL.WIPE)) / PL.WIPE) : T > PL.BACK0 ? sm((T - PL.BACK0) / (PL.BACK1 - PL.BACK0)) : 0;
  let fx = s.phase === 'final' || s.phase === 'light' ? 7 : s.fixed;
  if (T >= PL.BACK0) fx = 7 * (1 - sm((T - PL.BACK0) / (PL.BACK1 - PL.BACK0)));
  return { wob, cut: 2200 * 2 ** (fx * 0.5) };
}
export function renderMusic() {
  for (let k = 0; k <= 7; k++) if (!MUTE.has('l' + k)) LFN[k](LAY[k]);
  if (!MUTE.has('sfx')) cues();
  const raw = bus();
  for (let k = 0; k <= 7; k++) for (let i = 0; i < N; i++) { const g = gate(k, i / SR); raw.l[i] += LAY[k].l[i] * g; raw.r[i] += LAY[k].r[i] * g; }
  // ondulation (un retard qui varie, comme une bande qui tremble) puis filtre qui s'ouvre
  const mus = bus();
  const fl = svf(2200, 0.7, 0), fr = svf(2200, 0.7, 0);
  for (let i = 0; i < N; i++) {
    const T = i / SR, F = fidelity(T);
    const d = (0.006 + 0.0045 * Math.sin(TAU * 4.3 * T) + 0.002 * Math.sin(TAU * 0.9 * T)) * F.wob * SR;
    const j = i - d, j0 = Math.floor(j), a = j - j0;
    const L = raw.l[wrap(j0)] * (1 - a) + raw.l[wrap(j0 + 1)] * a, R = raw.r[wrap(j0)] * (1 - a) + raw.r[wrap(j0 + 1)] * a;
    fl.freq(F.cut); fr.freq(F.cut);
    mus.l[i] = fl(L); mus.r[i] = fr(R);
  }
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
