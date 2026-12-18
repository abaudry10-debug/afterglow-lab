// La bande-son du clip « YOUR GPU vs. 100,000 Christmas lights », écrite en code : aucun son extérieur.
// Une adaptation originale de « Carol of the Bells » (Mykola Leontovych, « Shchedryk », 1916 : domaine public) en sol mineur,
// 3 temps à 150 à la noire (une mesure = 1,2 s) : l'ostinato des cloches (si♭ – la si♭ – sol) et nos propres contrechants.
//   0 – 4,8 s     les cloches seules, une étincelle par ampoule qui s'allume (de plus en plus dense)
//   4,8 – 9,0 s   cordes, basse qui descend, pulsation ; quand le jeu rame, la MUSIQUE RAME AUSSI : chaque image figée
//                 rejoue en boucle le petit morceau de son de cette image (le « bégaiement » d'un jeu qui saccade)
//   9,0 – 9,6 s   le son s'effondre (arrêt de bande), silence, un souffle inversé, IMPACT sur la carte de chaleur
//   9,6 – 15,6 s  le thème complet, fluide : chœur, cloches, pizzicati, grelots, batterie légère ; balayages de la carte
//   15,6 – 21,6 s la montée vers 100 000 : contrechant aigu, roulements, montée
//   21,6 – 25 s   l'arrivée en sol MAJEUR (tierce picarde), puis les cloches seules pour « Merry Christmas. »
// Outils (filtre, lecture, réverbération, limiteur) repris de sky/clip/sound.mjs.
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
const { T } = PL;
const BAR = PL.BAR, BEAT = BAR / 3, E8 = BEAT / 2, NBAR = Math.ceil(DUR / BAR);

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

// ── la musique ──
const G = 55; // sol grave (basse)
const OST = [[0, 70, 1], [1, 69, 0.5], [1.5, 70, 0.5], [2, 67, 1]]; // l'ostinato (temps, note, durée en temps) : si♭ – la si♭ – sol
const OSTMAJ = [[0, 71, 1], [1, 69, 0.5], [1.5, 71, 0.5], [2, 67, 1]]; // en majeur pour la fin (si ♮)
const BASSL = [55, 53, 51, 50]; // sol – fa – mi♭ – ré, une mesure chacune
const CHORD = [[55, 58, 62], [53, 57, 62, 65], [51, 55, 58, 62], [50, 54, 57, 62]]; // Sol m, Sol m/fa (fa – la – ré), Mi♭, Ré
const DESC = [[79, 2], [77, 1], [75, 2], [74, 1], [74, 3], [72, 1.5], [74, 1.5], [70, 3], [69, 3]]; // notre contrechant aigu (note, temps)
const bt = (bar, beat = 0) => bar * BAR + beat * BEAT;

const MUS = bus();
function music() {
  // 1. l'ostinato des cloches : tout le clip (sauf l'effondrement et l'impact) ; plus riche après l'astuce
  for (let bar = 0; bar < NBAR; bar++) {
    const s = bt(bar); if (s >= T.trick && s < T.heat) continue;
    const maj = s >= T.full;
    for (const [b0, m, d] of maj ? OSTMAJ : OST) {
      const tt = s + b0 * BEAT;
      if (tt > DUR) continue;
      const late = tt >= T.heat;
      celesta(MUS, tt, m + 12, late ? 0.10 : 0.22, -0.25);
      bell(MUS, tt, m, late ? 0.13 : 0.14, 0.2, 0.7);
      if (tt >= T.rise) bell(MUS, tt, m + 24, 0.035, 0.4, 0.5);
    }
  }
  // 2. cordes et basse à partir de la mesure 4 ; le chœur après l'astuce
  for (let bar = 1; bar < 4; bar++) pad(MUS, bt(bar), BAR, CHORD[0].map((m) => m + 12), 0.03 * bar / 3 + 0.012, 1000, 0.4); // une nappe discrète sous l'accroche
  for (let bar = 4; bar < NBAR; bar++) {
    const s = bt(bar); if (s >= T.trick - 0.01 && s < T.heat) continue;
    if (s >= T.full) break;
    const k = bar % 4, ch = CHORD[k];
    const late = s >= T.heat, build = s >= T.rise;
    pad(MUS, s, BAR, ch.map((m) => m + 12), late ? 0.045 : 0.035, late ? 2200 : 1300, 0.2);
    // la basse : noire, noire, noire (sol, sol, ré)
    for (let q = 0; q < 3; q++) bass(MUS, bt(bar, q), BEAT * 0.9, (q === 2 ? BASSL[k] + 7 : BASSL[k]) - 12, late ? 0.34 : 0.26);
    if (late) {
      choir(MUS, s, BAR, [ch[0] + 12, ch[1] + 12, ch[2] + 12], build ? 0.05 : 0.04);
      // pizzicati : arpège en croches
      for (let e = 0; e < 6; e++) pluck(MUS, bt(bar) + e * E8, ch[e % ch.length] + 24, 0.07, e % 2 ? 0.4 : -0.4);
      for (let e = 0; e < 6; e++) jingle(MUS, bt(bar) + e * E8, e % 2 ? 0.05 : 0.08, e % 2 ? 0.35 : -0.1);
      // batterie : grosse caisse sur 1, claquement sur 3 ; plus dense dans la montée
      kick(MUS, bt(bar, 0), 0.6, 95);
      if (build) kick(MUS, bt(bar, 1.5), 0.42, 95);
      clap(MUS, bt(bar, 2), build ? 0.24 : 0.18);
    } else {
      kick(MUS, bt(bar, 0), 0.4, 90); // la pulsation de l'attente
    }
  }
  // 3. le contrechant aigu dans la montée
  { let tt = T.rise; for (const [m, d] of DESC) { if (tt >= T.full - 0.05) break; const len = d * BEAT; pad(MUS, tt, len * 0.95, [m], 0.04, 4200, 0.06); bell(MUS, tt, m, 0.06, -0.3, 0.9); tt += len; } }
  // roulement de toms vers 100 000 et cymbale qui enfle
  for (let k = 0; k < 12; k++) tom(MUS, T.full - BAR + k * (BAR / 12), 0.18 + k * 0.025, 120 + k * 8);
  swell(MUS, T.full - 2 * BAR, 2 * BAR, 0.13);
  // 4. l'arrivée : sol majeur, grand accord, puis seulement les cloches
  boom(MUS, T.full, 0.75);
  pad(MUS, T.full, 2.3, [55, 59, 62, 67, 71, 74], 0.05, 3000, 0.02);
  choir(MUS, T.full, 2.4, [67, 71, 74, 79], 0.055);
  bass(MUS, T.full, 2.2, 43, 0.4);
  for (let e = 0; e < 18; e++) jingle(MUS, T.full + e * E8, e % 2 ? 0.05 : 0.08, e % 2 ? 0.35 : -0.1);
  // « Merry Christmas. » : un dernier accord de cloches qui sonne jusqu'au bout
  [67, 71, 74, 79, 83].forEach((m, k) => bell(MUS, T.line2 + k * 0.06, m, 0.07, (k - 2) * 0.3, 1.6));
  choir(MUS, T.line2, DUR - T.line2, [55, 62, 67, 71], 0.035);
  INFO.cues.push({ T: T.full, type: 'arrivee' });
}

// ── la saccade : quand le jeu rame, son son aussi ──
// Pour chaque image figée, le lecteur rejoue le petit morceau de musique de la dernière image dessinée (un « bégaiement »),
// puis saute à la nouvelle image. On mélange avec un peu de musique filtrée pour que l'oreille garde le fil.
function stutter(src) {
  const out = bus(), F = PL.FPS, i0 = Math.floor(5.0 * F), i1 = Math.round(T.trick * F);
  out.l.set(src.l); out.r.set(src.r);
  const seg = Math.round(SR / F), xf = 96;
  const lpL = svf(900, 0.7, 0), lpR = svf(900, 0.7, 0);
  for (let i = i0; i < i1; i++) {
    const shown = PL.sceneT(i / F), t0 = Math.round((i / F) * SR), s0 = Math.round(shown * SR);
    const held = Math.abs(shown - i / F) > 1e-6;
    for (let k = 0; k < seg; k++) {
      const j = t0 + k; if (j >= N) break;
      let L = src.l[j], R = src.r[j];
      if (held) {
        // le morceau de la dernière image, en boucle, avec des fondus aux coutures
        const p = s0 + (k % seg); const w = Math.min(1, k / xf, (seg - k) / xf);
        const fl = lpL(src.l[j]), fr = lpR(src.r[j]);
        L = src.l[p] * (0.35 + 0.65 * w) + fl * 0.3; R = src.r[p] * (0.35 + 0.65 * w) + fr * 0.3;
      } else { lpL(L); lpR(R); }
      out.l[j] = L; out.r[j] = R;
    }
  }
  // l'effondrement : 9,0 → 9,45 s, la bande ralentit et descend ; puis silence jusqu'à l'impact
  const a = Math.round(T.trick * SR), b = Math.round((T.trick + 0.45) * SR);
  let pos = a;
  for (let j = a; j < Math.round(T.heat * SR); j++) {
    if (j < b) { const u = (j - a) / (b - a); pos += 1 - u; const p = Math.floor(pos), f = pos - p; const g = (1 - u) ** 1.5; out.l[j] = (src.l[p] * (1 - f) + src.l[p + 1] * f) * g; out.r[j] = (src.r[p] * (1 - f) + src.r[p + 1] * f) * g; }
    else { out.l[j] = 0; out.r[j] = 0; }
  }
  return out;
}

// ── les bruitages ──
const SFX = bus();
function cues() {
  // la première ampoule : un « clic » et un petit bourdonnement chaud
  { const bp = svf(2500, 2, 1); play(SFX, 0.0, 0.04, (t) => bp(wn()) * env(t, 0.0003, 0.006) * 2, { gain: 0.35, pan: -0.3 }); }
  play(SFX, 0.0, 1.2, (t) => (Math.sin(TAU * 100 * t) + 0.3 * Math.sin(TAU * 200 * t)) * env(t, 0.02, 0.5) * 0.5, { gain: 0.06, pan: -0.3 });
  INFO.cues.push({ T: 0, type: 'clic' });
  // les étincelles : une par « paquet » d'ampoules qui s'allument (de plus en plus serrées, puis un scintillement continu)
  const SCALE = [67, 70, 72, 74, 77, 79, 82, 84, 86, 89, 91];
  const emit = (a, bEnd, rate) => { for (let tt = a; tt < bEnd;) { const n = PL.nLit(tt); const r = rate(tt, n); const m = SCALE[Math.floor(rnd() * SCALE.length)] + 12; celesta(SFX, tt, m, 0.05 + 0.03 * rnd(), rnd() * 1.4 - 0.7); tt += 1 / r * (0.6 + 0.8 * rnd()); } };
  emit(0.7, T.trick - 0.2, (tt, n) => Math.min(22, 1.2 + 3.2 * Math.log10(n + 1)));
  emit(T.rise, T.full, (tt) => 6 + 18 * Math.sin(Math.PI * clamp((tt - T.rise) / (T.full - T.rise))));
  // la saccade : un petit accroc grave à chaque image affichée
  for (const st of PL.CUE.stutters) if (st < T.heat - 0.01) { const lp = svf(400, 1, 0); play(SFX, st, 0.05, (t) => lp(wn()) * env(t, 0.0005, 0.012) * 2.5, { gain: 0.12 }); }
  // « THE TRICK » : souffle inversé puis impact, balayage de la carte de chaleur
  swell(SFX, T.trick + 0.25, T.heat - T.trick - 0.25, 0.16);
  boom(SFX, T.heat, 0.8);
  sweep(SFX, T.heat, 0.75, 0.13, true);
  sweep(SFX, T.unheat, 0.65, 0.1, false);
  // chaque phrase : une petite cloche
  for (const tt of [T.naive, T.boxes + 0.25, T.lists, T.rise + 0.45, 19.0]) bell(SFX, tt, 86, 0.05, 0.3, 0.5);
  INFO.cues.push({ T: T.heat, type: 'impact' });
}

export function renderMusic() {
  if (!MUTE.has('music')) music();
  if (!MUTE.has('sfx')) cues();
  reverb(MUS, 0.3, 1.3);
  const m2 = stutter(MUS);
  const sfx = SFX; reverb(sfx, 0.18, 1.0);
  const out = bus();
  for (let i = 0; i < N; i++) { out.l[i] = m2.l[i] + sfx.l[i]; out.r[i] = m2.r[i] + sfx.r[i]; }
  // fondu de fin très court (la vidéo s'arrête sur les cloches)
  for (let i = N - 2400; i < N; i++) { const g = (N - i) / 2400; out.l[i] *= g; out.r[i] *= g; }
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
