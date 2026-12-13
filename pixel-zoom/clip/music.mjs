// La bande-son du clip « Zoom into 1 pixel », écrite en code (aucun fichier son).
//  - la plongée : un souffle qui monte avec le zoom, une note à chaque doublement du grossissement (×2, ×4 … ×64),
//    un choc sourd quand le pixel remplit l'écran
//  - le pixel jaune « sonne » : deux notes ensemble, do (le rouge) et mi (le vert). Quand il se sépare en 3 lumières,
//    elles s'écartent comme les barres (rouge à gauche, vert au milieu) ; la 3e note, sol (le bleu, à droite), reste
//    muette : un simple déclic étouffé
//  - les nombres : le volume des deux notes suit les nombres qui montent de 0 à 255 et 220 ; des déclics de compteur
//  - les bits : un bip par bit, dans l'ordre où ils s'allument (1 = une note claire, 0 = un déclic sourd)
//  - le code : les lampes se rassemblent, les octets montent, volent et se posent (un clic et un accord)
//  - la reconstruction : une note par anneau de pixels calculés, puis une pluie de notes qui suit le nombre d'appels
//    de pixel(), une montée, et l'accord quand le monde est complet
//  - un fond : un accord de do majeur 9 très doux, qui s'efface sous les événements
// Rendu en boucle : ce qui dépasse 24 s revient au début ; les sons tenus ont des fréquences qui bouclent sur 24 s.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const C = req('../clip.js');
const Wd = req('../world.js');

export const SR = 48000;
export const DUR = C.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const { clamp, smooth, lerp, SEG } = C;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const loopF = (f) => Math.round(f * DUR) / DUR; // une fréquence qui fait un nombre entier de tours en 24 s
const wrap = (i) => ((i % N) + N) % N;
const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;

let seed = 20261213;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wn = () => rnd() * 2 - 1;

// ---------- pistes ----------
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const PAD = bus(), SFX = bus();
const FX = { room: bus(), echo: bus() };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean)); // parties : pad dive color bits code build ui
// l'équilibre de chaque partie (dB), réglé en mesurant chaque partie seule (make-clip --parts)
const LEVEL = { pad: 0, dive: -3, color: -1, bits: -0.5, code: 0.5, build: 1.5, ui: 2 };
let PART = 'ui';
function play(dest, t0, len, gen, o = {}) {
  if (MUTE.has(PART)) return;
  const { pan = 0, echo = 0, room = 0 } = o, gain = (o.gain ?? 1) * 10 ** ((LEVEL[PART] ?? 0) / 20);
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const panF = typeof pan === 'function' ? pan : null;
  const fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo;
    const p = panF ? panF(k / SR) : pan, gl = gain * Math.min(1, 1 - p), gr = gain * Math.min(1, 1 + p);
    const j = wrap(i0 + k), l = s * gl, r = s * gr;
    dest.l[j] += l; dest.r[j] += r;
    if (echo) { FX.echo.l[j] += l * echo; FX.echo.r[j] += r * echo; }
    if (room) { FX.room.l[j] += l * room; FX.room.r[j] += r * room; }
  }
}

// ---------- oscillateurs, filtres (repris des clips précédents) ----------
const fnOf = (f) => (typeof f === 'function' ? f : () => f);
function sine(f, ph0 = 0) { const F = fnOf(f); let ph = ph0; return (t) => { const v = Math.sin(TAU * ph); ph += F(t) / SR; if (ph >= 1) ph -= 1; return v; }; }
function fm2(fc, ratio, index) {
  const F = fnOf(fc); let pc = rnd(), pm = 0;
  return (t) => { const f = F(t), v = Math.sin(TAU * pc + index(t) * Math.sin(TAU * pm)); pc += f / SR; pm += (f * ratio) / SR; if (pc >= 1) pc -= 1; if (pm >= 1) pm -= 1; return v; };
}
function svf() {
  let ic1 = 0, ic2 = 0;
  return (x, f, q, mode) => {
    const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
}
function svfF(f, q, mode) {
  const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  let ic1 = 0, ic2 = 0;
  return (x) => { const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2; };
}

// ---------- quelques sons ----------
function bell(t0, m, gain = 1, pan = 0, len = 2.4, decay = 0.65) { // une cloche : FM douce et un partiel aigu qui s'éteint vite
  const f = mtof(m), o = fm2(f, 3.01, (t) => 1.5 * Math.exp(-t / 0.09)), h = sine(f * 4.02);
  play(SFX, t0, len, (t) => (o(t) * 0.24 + h(t) * 0.05 * Math.exp(-t / 0.12)) * Math.exp(-t / decay) * Math.min(1, t / 0.002), { gain, pan, echo: 0.28, room: 0.45 });
}
function pluck(t0, m, gain = 1, pan = 0) { // une note courte et claire
  const f = mtof(m), o = fm2(f, 2.0, (t) => 2.2 * Math.exp(-t / 0.03)), s = sine(f);
  play(SFX, t0, 0.9, (t) => (o(t) * 0.16 + s(t) * 0.14) * Math.exp(-t / 0.18) * Math.min(1, t / 0.001), { gain, pan, echo: 0.2, room: 0.3 });
}
function blip(t0, f, gain = 1, pan = 0) { // un bit à 1 : un bip clair
  const s = sine(f), h = sine(f * 2);
  play(SFX, t0, 0.16, (t) => (s(t) * 0.3 + h(t) * 0.05) * Math.exp(-t / 0.045) * Math.min(1, t / 0.0015), { gain, pan, echo: 0.12, room: 0.18 });
}
function dead(t0, gain = 1, pan = 0) { // un bit à 0, ou la lumière bleue éteinte : un déclic sourd
  const s = sine((t) => 190 * (1 + 0.6 * Math.exp(-t / 0.004))), bp = svfF(900, 1.2, 1);
  play(SFX, t0, 0.07, (t) => (s(t) * 0.32 * Math.exp(-t / 0.018) + bp(wn()) * 0.1 * Math.exp(-t / 0.004)), { gain, pan, room: 0.1 });
}
function tick(t0, f, gain = 1, pan = 0) { // un déclic de compteur
  const s = sine(f), bp = svfF(f * 1.6, 1.4, 1);
  play(SFX, t0, 0.05, (t) => (s(t) * 0.22 * Math.exp(-t / 0.01) + bp(wn()) * 0.1 * Math.exp(-t / 0.003)), { gain, pan, room: 0.12 });
}
function thump(t0, gain = 1) { // le pixel remplit l'écran : un choc grave
  const s = sine((t) => 52 + 80 * Math.exp(-t / 0.05)), lp = svfF(1800, 0.7, 0);
  play(SFX, t0, 0.8, (t) => (Math.tanh(2.2 * s(t)) * 0.42 * Math.exp(-t / 0.26) + lp(wn()) * 0.18 * Math.exp(-t / 0.03)) * Math.min(1, t / 0.002), { gain, room: 0.25 });
}
function whoosh(t0, len, f0, f1, gain = 1, pan0 = 0, pan1 = 0) { // un souffle filtré qui glisse de f0 à f1
  const f = svf();
  play(SFX, t0, len, (t) => { const x = clamp(t / len); return f(wn(), f0 * (f1 / f0) ** x, 1.3, 1) * 0.5 * Math.sin(Math.PI * x) ** 1.4; }, { gain, pan: (t) => lerp(pan0, pan1, clamp(t / len)), room: 0.2 });
}

// ---------- les instants (comme la page) ----------
export const INFO = { cues: [] };
const cue = (T, what) => INFO.cues.push([T, what]);
const PAN = [-0.55, 0.05, 0.6]; // rouge, vert, bleu : la place des barres à l'écran
const VAL = [0xff, 0xdc, 0x00];
const RGB_NOTE = [72, 76, 79]; // do5, mi5, sol5

// la plongée
function dive() {
  PART = 'dive';
  const [d0, d1] = SEG.dive;
  // le souffle et une note qui montent avec le grossissement
  const f = svf(), o = sine((t) => 110 * 2 ** (2.2 * Math.log(C.zoom(d0 + t)) / Math.log(C.ZP)));
  play(SFX, d0, d1 - d0 + 0.05, (t) => {
    const e = Math.log(C.zoom(d0 + t)) / Math.log(C.ZP), env = smooth(t / 0.25) * (0.35 + 0.65 * e) * (1 - smooth((t - (d1 - d0) + 0.12) / 0.12));
    return (f(wn(), 300 * 16 ** e, 1.1, 1) * 0.45 + o(t) * 0.1) * env;
  }, { room: 0.25 });
  // une note à chaque doublement : ×2, ×4 … ×64 (do majeur pentatonique, en montant)
  const scale = [60, 62, 64, 67, 69, 72, 74];
  let k = 1;
  for (let ms = Math.round(d0 * 1000); ms <= Math.round(d1 * 1000); ms++) {
    const T = ms / 1000;
    if (C.zoom(T) >= 2 ** k) { cue(T, `×${2 ** k}`); bell(T, scale[k - 1] + 12, 0.55 + 0.04 * k, ((k % 2) - 0.5) * 0.4, 1.6, 0.45); k++; }
  }
  thump(d1, 1); cue(d1, 'le pixel');
}

// la couleur : do + mi (rouge + vert) ; le bleu (sol) reste muet
function color() {
  PART = 'color';
  const t0 = SEG.dive[1], split0 = SEG.light[0] + 0.05, split1 = split0 + 0.6;
  const n0 = SEG.number[0], end = SEG.bits[0] + 0.7;
  // le volume de chaque lumière : la valeur montrée / 255 (comme la page : remise à 0 puis montée pendant « number »)
  const shown = (i, T) => {
    const off = 1 - clamp((T - n0) / 0.04); // l'extinction : 40 ms, pour éviter un déclic
    const p = T < n0 ? 1 : easeOut((T - n0 - 0.25) / 0.9);
    return (VAL[i] / 255) * Math.max(p, T < n0 ? 1 : off);
  };
  for (const i of [0, 1]) {
    const fq = mtof(RGB_NOTE[i]), a = sine(loopF(fq)), b = sine(loopF(fq * 1.003)), h = sine(loopF(fq * 2)), v = sine(5.2);
    const lp = svfF(i === 0 ? 2400 : 3400, 0.7, 0);
    play(SFX, t0, end - t0, (t) => {
      const T = t0 + t, sp = smooth((T - split0) / (split1 - split0));
      const env = Math.min(1, t / 0.04) * (1 - smooth((T - SEG.bits[0] - 0.1) / 0.5)) * shown(i, T);
      const x = (a(t) + b(t)) * 0.5 + h(t) * (0.12 + 0.18 * sp) * (i === 0 ? 1.4 : 0.8) + v(t) * 0.0;
      return lp(x) * 0.17 * env * (1 + 0.04 * Math.sin(TAU * 5 * t));
    }, { pan: (t) => PAN[i] * smooth((t0 + t - split0) / (split1 - split0)), room: 0.35, echo: 0.1 });
  }
  // la séparation : un éclat qui s'ouvre en stéréo
  whoosh(split0, 0.6, 800, 5000, 0.5, 0, 0.3);
  cue(split0, 'séparation');
  // le bleu : éteint
  dead(split1, 0.9, PAN[2]); cue(split1, 'bleu éteint');
  // les nombres : des déclics de compteur pendant que rouge et vert montent ; le bleu reste à 0
  const p = (T) => easeOut((T - n0 - 0.25) / 0.9);
  for (const i of [0, 1]) {
    let last = 0;
    for (let ms = Math.round((n0 + 0.25) * 1000); ms <= Math.round((n0 + 1.2) * 1000); ms++) {
      const T = ms / 1000, v = Math.floor((VAL[i] * p(T)) / 16);
      if (v > last) { tick(T, 1400 + 7 * v * 16 + i * 200, 0.55, PAN[i]); last = v; }
    }
  }
  dead(n0 + 0.3, 0.6, PAN[2]);
}

// les bits : un bip par bit, au moment où sa lampe s'allume (comme la page : 0,3 + 0,05 × rang)
function bits() {
  PART = 'bits';
  const b0 = SEG.bits[0];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) {
    const T = b0 + 0.3 + (i * 8 + j) * 0.05, on = (VAL[i] >> (7 - j)) & 1;
    if (on) blip(T, mtof(RGB_NOTE[i] + 12) * (1 + 0.0 * j), 0.75, PAN[i]); else dead(T, 0.7, PAN[i]);
  }
  cue(b0 + 0.3, '24 bits');
}

// le code : les lampes se rassemblent, les octets montent, le panneau arrive, les octets s'y posent
function code() {
  PART = 'code';
  const c0 = SEG.code[0], T = { lamps: 0.05, pop: 0.3, rise: [0.4, 0.8], panel: [0.45, 0.9], fly: [0.9, 1.35] };
  for (let i = 0; i < 3; i++) whoosh(c0 + T.lamps, 0.3, 4000, 700, 0.35, PAN[i], PAN[i]);
  for (let i = 0; i < 3; i++) pluck(c0 + T.pop + i * 0.03, RGB_NOTE[i] + 12, i === 2 ? 0.5 : 0.8, PAN[i]);
  whoosh(c0 + T.rise[0], T.rise[1] - T.rise[0], 500, 2500, 0.45);
  // le panneau : un souffle grave
  { const s = sine((t) => 140 - 50 * t), lp = svfF(700, 0.8, 0); play(SFX, c0 + T.panel[0], 0.55, (t) => (s(t) * 0.25 + lp(wn()) * 0.25) * Math.sin(Math.PI * clamp(t / 0.55)) ** 1.5, { room: 0.3 }); }
  whoosh(c0 + T.fly[0], T.fly[1] - T.fly[0], 3000, 900, 0.45, 0.2, 0.6);
  // les octets se posent : un clic et l'accord (do mi sol do)
  const land = c0 + T.fly[1];
  tick(land, 2600, 1.1, 0.5);
  [60, 64, 67, 72, 76].forEach((m, i) => bell(land + 0.01 + i * 0.012, m + 12, 0.42 - 0.03 * i, (i - 2) * 0.15, 2.6, 0.8));
  cue(land, 'ligne de code');
}

// la reconstruction : l'aspiration vers le 1er pixel, une note par anneau, puis une pluie qui suit le nombre d'appels
// de pixel() (plus il y en a par seconde, plus les notes sont serrées), une montée, et l'accord quand le compteur est complet
function build() {
  PART = 'build';
  const s0 = SEG.build[0], O = C.buildOrder(Wd.W, Wd.H, Wd.FLY);
  const FX0 = Wd.FLY.x + 0.5;
  // les pixels, rangés par instant de calcul ; le dernier : le compteur passe en or
  const idx = Array.from(O.TC.keys()).sort((a, b) => O.TC[a] - O.TC[b]);
  const full = O.TC[idx[idx.length - 1]];
  // le panneau de code s'efface : une aspiration qui mène au 1er pixel
  { const f = svf(), len = 0.75; play(SFX, s0 - len + 0.01, len, (t) => { const x = clamp(t / len); return f(wn(), 500 * 10 ** x, 1.3, 1) * 0.32 * x ** 3; }, { room: 0.2 }); }
  pluck(s0 + 0.02, 84, 0.8, 0); bell(s0 + 0.02, 84, 0.4, 0, 2.0, 0.6); cue(s0, 'pixel n° 1');
  // les premiers anneaux : une note chacun (do majeur pentatonique, en montant), au moins 90 ms d'écart
  const penta = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
  let k = 0, last = -1;
  for (const i of idx) {
    const t = O.TC[i];
    if (t <= 0 || t > 1.25 || k >= penta.length) continue;
    if (t - last < 0.09) continue;
    pluck(s0 + t, penta[k], 0.55 - 0.02 * k, ((k % 3) - 1) * 0.3); k++; last = t;
  }
  // ensuite, une pluie : des notes brèves, au rythme des appels (de ~10 à 40 par seconde), à la place du pixel calculé
  const per = new Float32Array(Math.ceil((full + 0.2) * 100) + 1); // appels par tranche de 10 ms
  for (const i of idx) per[Math.min(per.length - 1, Math.floor(O.TC[i] * 100))]++;
  const pps = (u) => { const c = Math.floor(u * 100); let n = 0; for (let q = c - 5; q < c + 5; q++) n += per[q] ?? 0; return n / 0.1; };
  const rain = [79, 81, 84, 86, 88, 91, 93, 96, 98, 100, 103];
  let j = 0;
  for (let ms = 1000; ms <= Math.round(full * 1000); ms++) {
    const u = ms / 1000;
    while (j < idx.length && O.TC[idx[j]] <= u) j++;
    const rate = clamp(6 * Math.log2(Math.max(1, pps(u)) / 100), 0, 40) * smooth((u - 1.0) / 0.4);
    if (rnd() < rate / 1000) {
      const p = idx[Math.max(0, j - 1 - Math.floor(rnd() * 40))], x = (p % Wd.W) + 0.5;
      const lo = Math.round((rain.length - 5) * clamp((u - 1.0) / (full - 1.0))); // la gamme monte avec le calcul
      const m = rain[lo + Math.floor(rnd() * 5)];
      const o = fm2(mtof(m), 3.0, (t) => 1.2 * Math.exp(-t / 0.02));
      play(SFX, s0 + u, 0.35, (t) => o(t) * 0.12 * Math.exp(-t / 0.07) * Math.min(1, t / 0.001), { gain: 1 - 0.35 * rate / 40, pan: clamp((x - FX0) / 60, -0.8, 0.8), echo: 0.12, room: 0.3 });
    }
  }
  // la montée vers le monde complet
  const r0 = s0 + C.B.sweep0 - 0.3, r1 = s0 + full;
  { const f = svf(); play(SFX, r0, r1 - r0, (t) => { const x = clamp(t / (r1 - r0)); return f(wn(), 400 * 10 ** x, 1.0, 1) * 0.3 * x ** 2; }, { room: 0.3 }); }
  // l'accord, quand le dernier pixel est calculé : do majeur 9, avec une basse (saturée : ses harmoniques s'entendent sur un téléphone)
  const done = s0 + full;
  cue(done, 'monde complet');
  [48, 55, 62, 64, 71, 76].forEach((m, i) => bell(done + i * 0.015, m + 12, 0.4 - 0.03 * i, (i - 2.5) * 0.18, 3.2, 1.1));
  { const s = sine(mtof(36)); play(SFX, done, 3.2, (t) => Math.tanh(1.8 * s(t)) * 0.13 * Math.exp(-t / 0.9) * Math.min(1, t / 0.01) * (1 - smooth((t - 2.2) / 1)), { room: 0.3 }); }
}

// l'accroche : l'accord « jaune » (do + mi) dès la première image, et un scintillement quand le texte revient
function ui() {
  PART = 'ui';
  bell(0.0, 72, 0.55, -0.3, 2.2, 0.7); bell(0.02, 76, 0.5, 0.1, 2.2, 0.7);
  // « 24 on/off switches = 1 pixel. » : le même accord jaune (do + mi), une octave plus haut
  const one = SEG.bits[0] + 1.6;
  bell(one, 84, 0.36, -0.3, 1.8, 0.6); bell(one + 0.02, 88, 0.32, 0.1, 1.8, 0.6);
  const back = SEG.loop[0] + 1.85;
  [91, 96].forEach((m, i) => bell(back + i * 0.06, m, 0.22, (i - 0.5) * 0.4, 1.5, 0.5));
}

// ---------- le fond : do majeur 9, très doux, qui s'efface sous les événements ----------
const PAD_NOTES = [48, 55, 62, 64, 71];
function padLayer(duck) {
  PART = 'pad';
  if (MUTE.has(PART)) return;
  const g = 10 ** (LEVEL.pad / 20);
  const vs = PAD_NOTES.map((m, i) => {
    const f = mtof(m), det = 1 + 0.0016 * (i % 2 ? 1 : -1);
    return { a: sine(loopF(f * det), rnd()), b: sine(loopF(f / det), rnd()), h: sine(loopF(f * 2), rnd()), lfo: sine(loopF(0.13 + 0.04 * i), rnd()), pan: (i - 2) * 0.3 };
  });
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // plus présent à la fin (le monde reconstruit) et pendant l'accroche
    const T = t, end = 0.3 * smooth((T - SEG.build[0] - 3.2) / 1.6) * (1 - smooth((T - 21.5) / 2.5));
    const hook = 0.15 * (T < 12 ? 1 - smooth(T / 2.6) : smooth((T - 23) / 1));
    const lift = 0.7 + end + hook;
    let l = 0, r = 0;
    for (const v of vs) { const s = (v.a(t) + v.b(t)) * 0.5 + 0.15 * v.h(t), am = 0.85 + 0.15 * v.lfo(t); l += s * am * (1 - v.pan); r += s * am * (1 + v.pan); }
    const k = 0.04 * g * lift * duck[i];
    PAD.l[i] = l * k; PAD.r[i] = r * k;
  }
  for (let i = 0; i < N; i++) { FX.room.l[i] += PAD.l[i] * 0.5; FX.room.r[i] += PAD.r[i] * 0.5; }
}
// l'effacement du fond : il suit l'enveloppe des événements (attaque 10 ms, relâche 300 ms), en boucle
function duckCurve() {
  const env = new Float32Array(N), at = Math.exp(-1 / (0.01 * SR)), re = Math.exp(-1 / (0.3 * SR));
  let e = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    const x = Math.max(Math.abs(SFX.l[i]), Math.abs(SFX.r[i]));
    e = x > e ? x + (e - x) * at : x + (e - x) * re;
    if (pass) env[i] = 1 / (1 + 5 * e);
  }
  return env;
}

// ---------- effets (en boucle : plusieurs tours, on garde le dernier) ----------
function filterBus(s, hp, lp) {
  for (const ch of [s.l, s.r]) {
    const fh = hp ? svfF(hp, 0.707, 2) : null, fl = lp ? svfF(lp, 0.707, 0) : null, out = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { let x = ch[i]; if (fh) x = fh(x); if (fl) x = fl(x); if (pass) out[i] = x; }
    ch.set(out);
  }
}
function pingpong(src, time, fb, lp) {
  const Dl = Math.round(time * SR), bl = new Float32Array(Dl), br = new Float32Array(Dl), fl = svfF(lp, 0.7, 0), fr = svfF(lp, 0.7, 0), out = bus();
  let w = 0;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const dl = bl[w], dr = br[w];
    bl[w] = (src.l[i] + src.r[i]) * 0.5 + fb * fr(dr); br[w] = fb * fl(dl);
    if (++w >= Dl) w = 0;
    if (pass === 2) { out.l[i] = dl; out.r[i] = dr; }
  }
  return out;
}
function freeverb(src, { size = 1, fb = 0.84, damp = 0.3, pre = 0, wet = 3 } = {}) {
  const sc = (SR / 44100) * size, sp = Math.round(23 * sc);
  const CL = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((x) => Math.round(x * sc));
  const AL = [556, 441, 341, 225].map((x) => Math.round((x * SR) / 44100));
  const mk = (lens) => lens.map((n) => ({ b: new Float32Array(n), i: 0, s: 0 }));
  const cL = mk(CL), cR = mk(CL.map((x) => x + sp)), aL = mk(AL), aR = mk(AL.map((x) => x + sp));
  const P = Math.round(pre * SR), out = bus();
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const j = wrap(i - P), x = (src.l[j] + src.r[j]) * 0.015;
    let l = 0, r = 0;
    for (const c of cL) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; l += y; }
    for (const c of cR) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; r += y; }
    for (const a of aL) { const y = a.b[a.i]; a.b[a.i] = l + y * 0.5; if (++a.i >= a.b.length) a.i = 0; l = y - l; }
    for (const a of aR) { const y = a.b[a.i]; a.b[a.i] = r + y * 0.5; if (++a.i >= a.b.length) a.i = 0; r = y - r; }
    if (pass === 2) { out.l[i] = l * wet; out.r[i] = r * wet; }
  }
  return out;
}

// ---------- tout assembler ----------
export function renderMusic() {
  dive(); color(); bits(); code(); build(); ui();
  padLayer(duckCurve());
  const echo = pingpong(FX.echo, 0.33, 0.36, 3500);
  const room = freeverb(FX.room, { size: 1.15, fb: 0.86, damp: 0.4, pre: 0.02, wet: 2.4 });
  const mix = bus();
  for (let i = 0; i < N; i++) {
    mix.l[i] = PAD.l[i] + SFX.l[i] + echo.l[i] + room.l[i];
    mix.r[i] = PAD.r[i] + SFX.r[i] + echo.r[i] + room.r[i];
  }
  filterBus(mix, 25, 0);
  return mix;
}

// limiteur à anticipation, en boucle (repris de learn-jump)
export function master(mix, gainDb = 0, ceil = 0.76) {
  const g = 10 ** (gainDb / 20), A = 240, R = Math.exp(-1 / (0.09 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
  const ahead = new Float32Array(N), q = new Int32Array(N + A + 1);
  let h = 0, tl = 0;
  for (let k = 0; k < N + A; k++) {
    const v = need[k % N];
    while (tl > h && need[q[tl - 1] % N] >= v) tl--;
    q[tl++] = k;
    if (k >= A) { while (q[h] < k - A) h++; ahead[(k - A) % N] = need[q[h] % N]; }
  }
  const env = new Float32Array(N); let e = 1;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const t = ahead[i]; e = t < e ? t : t + (e - t) * R; env[i] = e; }
  const out = { l: new Float32Array(N), r: new Float32Array(N), gr: 0, grTime: 0 };
  let acc = 0; for (let k = N - A; k < N; k++) acc += env[k];
  for (let i = 0; i < N; i++) {
    acc += env[i] - env[wrap(i - A)];
    const gg = (acc / A) * g;
    out.l[i] = mix.l[i] * gg; out.r[i] = mix.r[i] * gg;
    const red = -20 * Math.log10(acc / A);
    if (red > out.gr) out.gr = red;
    if (red > 1) out.grTime += 1 / SR;
  }
  return out;
}
