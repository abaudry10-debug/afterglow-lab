// La musique du clip « Same game. 50 years of graphics. », écrite en code (aucun fichier son) :
// un seul thème de deux mesures, réorchestré à chaque époque —
//   1976 : buzzer 1 bit (une onde carrée, les percussions la coupent)
//   1985 : 8 bits (deux impulsions, un triangle en paliers, du bruit pour la batterie)
//   1991 : synthèse FM 16 bits, écho en ping-pong
//   1996 : piano, cordes, breakbeat, petite salle
//   2026 : piano, cordes, nappe, harpe, basse, grande salle, la montée puis le grand saut
// Le son est rendu « en boucle » : tout ce qui dépasse 24,6 s revient au début (queues de réverbération comprises),
// le clip boucle donc sans coupure. Les bruitages suivent la course de Pixel (world.js : sauts, os, portes) ;
// le rembobinage (2,0 → 2,6 s) rejoue chaque époque à l'envers, comme les images.
//   import { renderMusic, master } from './music.mjs'
import { createRequire } from 'node:module';
const W = createRequire(import.meta.url)('../world.js');

export const SR = 48000;
export const DUR = W.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const E8 = 0.25; // une croche (120 à la noire : une croche = une case de course)
const ERA_T = [2.6, 6.6, 10.6, 14.6, 18.6]; // début de chaque époque (la porte, un temps fort)
const REW_T = W.DUR + W.FF; // 26,6 s « déroulé » ≡ 2,0 s : le rembobinage
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const q16 = (v) => Math.round(clamp01(v) * 15) / 15; // volume en 16 paliers (8 bits)

// hasard reproductible : le même son à chaque rendu
let seed = 20261212;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wn = () => rnd() * 2 - 1;

// ---------- la partition ----------
// le thème : [croche, durée en croches, note MIDI]
const BAR_A = [[0, 1, 76], [1, 1, 79], [2, 2, 84], [4, 1, 83], [5, 1, 79], [6, 2, 74]]; //            mi sol DO – si sol ré –
const BAR_B = [[0, 1, 72], [1, 1, 76], [2, 2, 81], [4, 1, 79], [5, 1, 77], [6, 1, 76], [7, 1, 74]]; // do mi LA – sol fa mi ré
const BAR_UP = [[0, 1, 77], [1, 1, 81], [2, 1, 84], [3, 1, 81], [4, 1, 79], [5, 1, 83], [6, 1, 86], [7, 1, 89]]; // la montée (2026)
const BAR_TOP = [[0, 8, 88]]; // le grand saut : un mi aigu tenu
const CH = { C: { r: 36, v: [60, 64, 67] }, G: { r: 43, v: [55, 59, 62] }, Am: { r: 45, v: [57, 60, 64] }, F: { r: 41, v: [53, 57, 60] } };
const ERA_CHORDS = ['C', 'G', 'Am', 'F']; // une époque : do sol | la- fa (une demi-mesure chacun)
const melody = (bars, t0) => bars.flatMap((bar, i) => bar.map(([k, l, m]) => ({ t: t0 + 2 * i + k * E8, d: l * E8, m })));
const chords = (names, t0) => names.map((c, i) => ({ t: t0 + i, d: 1, ...CH[c] }));

// ---------- pistes ----------
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const STEM = [0, 1, 2, 3, 4, 5].map(bus); // 0-4 : le son sec de chaque époque ; 5 : bruitages neutres
const FX = { echo: bus(), room: bus(), hall: bus() };
// pour vérifier l'équilibre sans écouter : MUTE=harm,drums node … coupe ces parties (mel, bass, harm, drums, sfx, rew)
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
let PART = 'mel';
// l'équilibre (en dB) de chaque partie à chaque époque, réglé en mesurant chaque partie seule (make-clip --audio avec MUTE=…) :
// la mélodie devant, la batterie 3-4 dB dessous, la basse 4 dB, l'harmonie 6-7 dB, les bruitages audibles sans couvrir
const MIX = [
  { mel: 1, bass: 7, drums: 5.5, sfx: 6 },
  { mel: 3.4, harm: 8.3, bass: -3, drums: 4.8, sfx: 7.5 },
  { mel: 7, harm: 9.1, bass: 0.8, drums: 1.1, sfx: 7.5 },
  { mel: 2.3, harm: 8.5, bass: -1.5, drums: 0, sfx: 6 },
  { mel: 2.7, harm: 7.4, bass: -4, drums: 1.2, sfx: 1 },
  { sfx: 0 },
];
const REW_DB = -3.2;

// écrit une voix (générateur mono, appelé une fois par échantillon, dans l'ordre) dans une piste
function play(stem, t0, len, gen, o = {}) {
  if (MUTE.has(PART)) return;
  const { pan = 0, echo = 0, room = 0, hall = 0, dry = 1 } = o, gain = (o.gain ?? 1) * 10 ** ((MIX[stem][PART] ?? 0) / 20);
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  const S = STEM[stem], fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo; // ni clic d'attaque, ni clic de fin
    const j = wrap(i0 + k), l = s * gl, r = s * gr;
    if (dry) { S.l[j] += l * dry; S.r[j] += r * dry; }
    if (echo) { FX.echo.l[j] += l * echo; FX.echo.r[j] += r * echo; }
    if (room) { FX.room.l[j] += l * room; FX.room.r[j] += r * room; }
    if (hall) { FX.hall.l[j] += l * hall; FX.hall.r[j] += r * hall; }
  }
}
// porte de note : petites rampes
const gate = (t, d, a = 0.002, r = 0.006) => (t < a ? t / a : t < d ? 1 : t < d + r ? 1 - (t - d) / r : 0);

// ---------- oscillateurs ----------
const fnOf = (f) => (typeof f === 'function' ? f : () => f);
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
function pulse(f, duty = 0.5) {
  const F = fnOf(f), dc = 2 * duty - 1; let ph = 0;
  return (t) => {
    const dt = F(t) / SR;
    let v = ph < duty ? 1 : -1;
    v += blep(ph, dt);
    let p2 = ph - duty; if (p2 < 0) p2 += 1;
    v -= blep(p2, dt);
    ph += dt; if (ph >= 1) ph -= 1;
    return v - dc;
  };
}
function saw(f) {
  const F = fnOf(f); let ph = rnd();
  return (t) => { const dt = F(t) / SR; const v = 2 * ph - 1 - blep(ph, dt); ph += dt; if (ph >= 1) ph -= 1; return v; };
}
function sine(f, ph0 = 0) {
  const F = fnOf(f); let ph = ph0;
  return (t) => { const v = Math.sin(TAU * ph); ph += F(t) / SR; if (ph >= 1) ph -= 1; return v; };
}
function tri4(f) { // le triangle en 16 marches des consoles 8 bits
  const F = fnOf(f); let ph = 0;
  return (t) => { const tri = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; ph += F(t) / SR; if (ph >= 1) ph -= 1; return Math.round((tri + 1) * 7.5) / 7.5 - 1; };
}
function lfsr(clock, short = false) { // le bruit des consoles 8 bits (registre à décalage, mode court = métallique)
  let st = 1, acc = 0, v = 1;
  return () => { acc += clock / SR; while (acc >= 1) { acc -= 1; const bit = (st ^ (st >> (short ? 6 : 1))) & 1; st = (st >> 1) | (bit << 14); v = st & 1 ? 1 : -1; } return v; };
}
function noise1(clock) { // bruit d'un bit
  let acc = 1, v = 1;
  return () => { acc += clock / SR; if (acc >= 1) { acc %= 1; v = rnd() < 0.5 ? 1 : -1; } return v; };
}
function fm(fc, ratio, index, fb = 0) { // deux opérateurs, le modulateur peut se réinjecter
  const F = fnOf(fc); let pc = 0, pm = 0, y = 0;
  return (t) => {
    const f = F(t);
    y = Math.sin(TAU * pm + fb * y);
    const v = Math.sin(TAU * pc + index(t) * y);
    pc += f / SR; pm += (f * ratio) / SR; if (pc >= 1) pc -= 1; if (pm >= 1) pm -= 1;
    return v;
  };
}
// filtre à variables d'état (passe-bas 0, passe-bande 1, passe-haut 2), fréquence modulable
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
function svfF(f, q, mode) { // même filtre, fréquence fixe (plus rapide)
  const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  let ic1 = 0, ic2 = 0;
  return (x) => {
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
}

// ---------- instruments ----------
// piano additif : partiels légèrement inharmoniques, double décroissance, bruit de marteau, étouffoir
function piano(m, len, { bright = 1, vel = 1, detune = 0 } = {}) {
  const f0 = mtof(m) * 2 ** (detune / 1200), P = [];
  for (let n = 1; n <= 16; n++) {
    const fn = n * f0 * Math.sqrt(1 + 0.00035 * n * n);
    if (fn > 14000) break;
    const w = (TAU * fn) / SR, ph = rnd() * TAU;
    const a = vel * n ** -1.15 * bright ** (n - 1) * (1 + 0.3 * Math.sin(n * 1.7));
    const t1 = 0.22 / (1 + 0.15 * n), t2 = (2.4 * (261 / f0) ** 0.45) / (1 + 0.25 * (n - 1));
    P.push({ c: 2 * Math.cos(w), s1: Math.sin(ph), s2: Math.sin(ph - w), a, d1: Math.exp(-1 / (t1 * SR)), d2: Math.exp(-1 / (t2 * SR)), e1: 0.5, e2: 0.5 });
  }
  const hn = svfF(2600, 0.7, 0);
  return (t) => {
    let s = 0;
    for (const p of P) { const nx = p.c * p.s1 - p.s2; p.s2 = p.s1; p.s1 = nx; p.e1 *= p.d1; p.e2 *= p.d2; s += p.a * nx * (p.e1 + p.e2); }
    if (t < 0.012) s += hn(wn()) * 0.3 * vel * (1 - t / 0.012);
    return s * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.14));
  };
}
// harpe : corde pincée (Karplus-Strong)
function harp(f, t60 = 2.5) {
  const D = SR / f - 0.5, M = Math.ceil(D) + 4, buf = new Float32Array(M), P = Math.round(SR / f);
  const exc = new Float32Array(P); let lp = 0;
  for (let i = 0; i < P; i++) { lp += 0.45 * (wn() - lp); exc[i] = lp * Math.sin((Math.PI * i) / P); }
  const loss = 0.001 ** (1 / (f * t60));
  let w = 0, k = 0;
  return () => {
    const rp = w - D, i0 = Math.floor(rp), fr = rp - i0;
    const a = buf[((i0 % M) + M) % M], b = buf[(((i0 + 1) % M) + M) % M], c = buf[(((i0 - 1) % M) + M) % M];
    const yD = a + (b - a) * fr, yD1 = c + (a - c) * fr;
    const y = (k < P ? exc[k] : 0) + loss * 0.5 * (yD + yD1);
    k++; buf[w % M] = y; w++;
    return y;
  };
}
// nappe / cordes : dent de scie filtrée, enveloppe lente, vibrato léger
function padVoice(m, len, { cents = 0, cutoff = 2000, attack = 0.3, release = 0.6, q = 0.7, vib = 0 } = {}) {
  const f = mtof(m) * 2 ** (cents / 1200), ph = rnd() * TAU;
  const o = saw(vib ? (t) => f * 2 ** ((vib * Math.sin(TAU * 5 * t + ph)) / 1200) : f), flt = svf(), C = fnOf(cutoff);
  return (t) => {
    const env = t < attack ? t / attack : t < len ? 1 : 1 - (t - len) / release;
    if (env <= 0) return 0;
    return flt(o(t), C(t), q, 0) * env;
  };
}
// batterie
function kick(st, T0, { f0 = 150, f1 = 45, tp = 0.035, ta = 0.16, gain = 0.4, click = 0.25, ...o } = {}) {
  const s = sine((t) => f1 + (f0 - f1) * Math.exp(-t / tp));
  play(st, T0, ta * 6, (t) => s(t) * Math.exp(-t / ta) + (t < 0.004 ? click * wn() * (1 - t / 0.004) : 0), { gain, ...o });
}
function snare(st, T0, { fc = 1900, q = 0.8, tn = 0.1, tone = 190, tt = 0.05, mix = 0.45, gain = 0.2, ...o } = {}) {
  const f = svfF(fc, q, 1), s = sine(tone);
  play(st, T0, tn * 6, (t) => f(wn()) * 2.2 * Math.exp(-t / tn) + mix * s(t) * Math.exp(-t / tt), { gain, ...o });
}
function clap(st, T0, { gain = 0.2, ...o } = {}) {
  const f = svfF(1300, 0.9, 1);
  play(st, T0, 0.6, (t) => {
    const e = t < 0.033 ? (t % 0.011 < 0.0015 ? 1 : Math.exp(-(t % 0.011) / 0.004)) : Math.exp(-(t - 0.033) / 0.11);
    return f(wn()) * 2.6 * e;
  }, { gain, ...o });
}
function hat(st, T0, { fc = 7500, td = 0.022, gain = 0.05, ...o } = {}) {
  const f = svfF(fc, 0.7, 2);
  play(st, T0, td * 6, (t) => f(wn()) * Math.exp(-t / td), { gain, ...o });
}
function crash(st, T0, { fc = 4200, td = 0.9, gain = 0.08, len = 0, ...o } = {}) {
  const f = svfF(fc, 0.6, 2), f2 = svfF(10000, 0.5, 0);
  play(st, T0, len || td * 5, (t) => f2(f(wn())) * Math.exp(-t / td), { gain, ...o });
}
function tom(st, T0, f0, { gain = 0.25, ...o } = {}) {
  const s = sine((t) => f0 * (0.62 + 0.38 * Math.exp(-t / 0.06)));
  play(st, T0, 0.55, (t) => s(t) * Math.exp(-t / 0.13), { gain, ...o });
}

// ---------- les époques ----------
function era1976() {
  const t0 = ERA_T[0], st = 0, hits = [];
  for (let b = 0; b < 2; b++) for (let q = 0; q < 4; q++) hits.push({ t: t0 + 2 * b + 0.5 * q, k: q % 2 === 0 });
  const cutBy = (T) => { for (const h of hits) if (T >= h.t && T < h.t + 0.022) return true; return false; };
  PART = 'mel';
  // la mélodie : une seule onde carrée ; chaque percussion la coupe un instant (le buzzer ne sait faire qu'un son)
  for (const n of melody([BAR_A, BAR_B], t0)) {
    const d = n.d - 0.03, o = pulse(mtof(n.m), 0.5);
    play(st, n.t, d + 0.004, (t) => (cutBy(n.t + t) ? 0 : o(t) * gate(t, d, 0.001, 0.003)), { gain: 0.13 });
  }
  PART = 'bass';
  // une basse en impulsions étroites, sur les temps
  for (const c of chords(ERA_CHORDS, t0)) for (const q of [0, 0.5]) {
    const T0 = c.t + q, d = 0.09, o = pulse(mtof(c.r + 12), 0.25);
    play(st, T0, d + 0.004, (t) => (cutBy(T0 + t) ? 0 : o(t) * gate(t, d, 0.001, 0.003)), { gain: 0.075 });
  }
  PART = 'drums';
  for (const h of hits) {
    if (h.k) { const o = pulse((t) => 55 + 170 * Math.exp(-t / 0.01), 0.5); play(st, h.t, 0.022, (t) => o(t), { gain: 0.17 }); }
    else { const o = noise1(9000); play(st, h.t, 0.022, () => o(), { gain: 0.1 }); }
  }
}

function era1985() {
  const t0 = ERA_T[1], st = 1;
  PART = 'mel';
  // voix 1 : impulsion 25 %, volume en paliers, vibrato sur les notes tenues
  for (const n of melody([BAR_A, BAR_B], t0)) {
    const d = n.d - 0.02, f = mtof(n.m), long = n.d > 0.3;
    const o = pulse((t) => f * 2 ** ((long && t > 0.16 ? 0.2 * Math.sin(TAU * 6 * (t - 0.16)) : 0) / 12), 0.25);
    play(st, n.t, d + 0.005, (t) => o(t) * q16(1 - 0.35 * Math.min(1, t / 0.25)) * gate(t, d, 0.001, 0.004), { gain: 0.11 });
  }
  PART = 'harm';
  // voix 2 : impulsion 12,5 %, l'accord en arpège de doubles croches
  for (const c of chords(ERA_CHORDS, t0)) for (let i = 0; i < 8; i++) {
    const T0 = c.t + i * 0.125, m = [c.v[0], c.v[1], c.v[2], c.v[1]][i % 4] + 12, d = 0.1, o = pulse(mtof(m), 0.125);
    play(st, T0, d + 0.005, (t) => o(t) * q16(0.75 - (0.5 * t) / d) * gate(t, d, 0.001, 0.004), { gain: 0.05 });
  }
  PART = 'bass';
  // triangle : la basse en octaves
  for (const c of chords(ERA_CHORDS, t0)) for (let i = 0; i < 4; i++) {
    const T0 = c.t + i * E8, d = 0.21, o = tri4(mtof(c.r + (i % 2 ? 12 : 0)));
    play(st, T0, d + 0.005, (t) => o(t) * gate(t, d, 0.001, 0.004), { gain: 0.24 });
  }
  PART = 'drums';
  // bruit : grosse caisse (le triangle qui plonge), caisse claire (bruit long), charleston (bruit court)
  for (let b = 0; b < 2; b++) for (let i = 0; i < 8; i++) {
    const T0 = t0 + 2 * b + i * E8;
    if (i === 0 || i === 4 || (b === 1 && i === 5)) { const o = tri4((t) => 48 + 160 * Math.exp(-t / 0.018)); play(st, T0, 0.08, (t) => o(t), { gain: 0.3 }); }
    if (i === 2 || i === 6) { const o = lfsr(16000); play(st, T0, 0.2, (t) => o() * q16(Math.exp(-t / 0.055)), { gain: 0.13 }); }
    if (i % 2 === 1) { const o = lfsr(30000, true); play(st, T0, 0.045, (t) => o() * q16(Math.exp(-t / 0.012)), { gain: 0.05 }); }
  }
}

function era1991() {
  const t0 = ERA_T[2], st = 2;
  PART = 'mel';
  // la mélodie en FM « cuivrée » : deux voix à peine désaccordées, écho en ping-pong
  for (const n of melody([BAR_A, BAR_B], t0)) for (const [cents, pan] of [[-5, -0.3], [5, 0.3]]) {
    const d = n.d - 0.02, f = mtof(n.m) * 2 ** (cents / 1200);
    const o = fm((t) => f * 2 ** ((t > 0.18 ? 0.18 * Math.sin(TAU * 5.5 * (t - 0.18)) : 0) / 12), 1, (t) => 1.0 + 2.4 * Math.exp(-t / 0.1), 0.35);
    play(st, n.t, d + 0.06, (t) => o(t) * (0.72 + 0.28 * Math.exp(-t / 0.12)) * gate(t, d, 0.004, 0.06), { gain: 0.085, pan, echo: 0.28 });
  }
  PART = 'bass';
  // basse FM « slap »
  for (const c of chords(ERA_CHORDS, t0)) [0, 12, 7, 12].forEach((iv, i) => {
    const T0 = c.t + i * E8, d = 0.2, o = fm(mtof(c.r + iv), 1, (t) => 0.7 + 3.6 * Math.exp(-t / 0.035), 0.5);
    play(st, T0, d + 0.02, (t) => o(t) * Math.exp(-t / 0.3) * gate(t, d, 0.002, 0.02), { gain: 0.2 });
  });
  PART = 'harm';
  // piano électrique FM : l'accord sur les contretemps
  for (const c of chords(ERA_CHORDS, t0)) for (const k of [1, 3]) c.v.forEach((m, j) => {
    const T0 = c.t + k * E8, d = 0.18, f = mtof(m + 12);
    const a = fm(f, 1, (t) => 1.3 * Math.exp(-t / 0.25)), b = fm(f, 14, (t) => 0.9 * Math.exp(-t / 0.012));
    play(st, T0, d + 0.05, (t) => (a(t) + 0.25 * b(t)) * Math.exp(-t / 0.4) * gate(t, d, 0.002, 0.05), { gain: 0.035, pan: (j - 1) * 0.35, echo: 0.1 });
  });
  PART = 'drums';
  // batterie « échantillonnée »
  for (let b = 0; b < 2; b++) for (let i = 0; i < 16; i++) {
    const T0 = t0 + 2 * b + i * 0.125;
    if ([0, 6, 8].includes(i)) kick(st, T0, { f0: 140, f1: 45, ta: 0.17, gain: 0.4 });
    if (i === 4 || i === 12) snare(st, T0, { gain: 0.2, echo: 0.12 });
    if (!(b === 1 && i >= 12)) hat(st, T0, { gain: i % 2 ? 0.028 : 0.05, pan: 0.15 });
  }
  [200, 165, 135, 110].forEach((f, i) => tom(st, t0 + 3.5 + i * 0.125, f, { gain: 0.22, pan: 0.4 - i * 0.25 }));
}

function era1996() {
  const t0 = ERA_T[3], st = 3;
  PART = 'mel';
  // piano (un peu terne, comme un échantillon de l'époque), petite salle
  for (const n of melody([BAR_A, BAR_B], t0)) play(st, n.t, n.d + 1.2, piano(n.m, n.d + 0.05, { bright: 0.8, vel: 0.9 }), { gain: 0.17, pan: 0.1, room: 0.22 });
  PART = 'harm';
  // cordes synthétiques : deux dents de scie par note, filtrées, attaque lente
  for (const c of chords(ERA_CHORDS, t0)) for (const m of c.v) for (const [cents, pan] of [[-7, -0.5], [7, 0.5]]) {
    play(st, c.t, c.d + 0.3, padVoice(m, c.d, { cents, cutoff: 2300, attack: 0.18, release: 0.3, vib: 6 }), { gain: 0.02, pan, room: 0.35 });
  }
  PART = 'bass';
  // basse aux doigts
  for (const c of chords(ERA_CHORDS, t0)) [[0, 0, 0.32], [0.375, 0, 0.11], [0.5, 7, 0.2], [0.75, 12, 0.2]].forEach(([dt, iv, d]) => {
    const f = mtof(c.r + iv), a = sine(f), b = sine(2 * f), cc = sine(3 * f);
    play(st, c.t + dt, d + 0.04, (t) => (a(t) + 0.45 * b(t) + 0.2 * cc(t)) * Math.exp(-t / 0.5) * gate(t, d, 0.004, 0.04), { gain: 0.2 });
  });
  PART = 'drums';
  // breakbeat : doubles croches, un peu de swing
  for (let b = 0; b < 2; b++) for (let i = 0; i < 16; i++) {
    const T0 = t0 + 2 * b + i * 0.125 + (i % 2 ? 0.022 : 0);
    if ([0, 6, 10].includes(i) || (b === 1 && i === 11)) kick(st, T0, { f0: 120, f1: 48, tp: 0.04, ta: 0.2, gain: 0.42, click: 0.2 });
    if (i === 4 || i === 12) snare(st, T0, { fc: 2100, tn: 0.12, tone: 200, gain: 0.22, room: 0.25 });
    if (i === 7 || i === 15) snare(st, T0, { fc: 2300, tn: 0.05, tone: 210, gain: 0.06, room: 0.1 });
    if (i % 2 === 0) hat(st, T0, { fc: 8000, td: i % 4 ? 0.02 : 0.03, gain: i % 4 ? 0.035 : 0.05, pan: 0.2 });
  }
}

function era2026() {
  const st = 4, t9 = ERA_T[4], t11 = t9 + 4, t12 = t9 + 6, GAP = t12 - E8;
  const cut = (len, t) => Math.max(0, Math.min(len, REW_T - t)); // rien ne dépasse le rembobinage (2,0 s)
  const mel = melody([BAR_A, BAR_B, BAR_UP, BAR_TOP], t9);
  const chs = chords(['C', 'G', 'Am', 'F', 'F', 'G'], t9).concat([{ t: t12, d: 2, ...CH.C }]);
  PART = 'mel';
  // piano en stéréo, grande salle
  for (const n of mel) {
    const top = n.t >= t12, d = top ? 2 : n.d + 0.05;
    for (const [det, pan] of [[-3, -0.25], [3, 0.25]]) play(st, n.t, cut(d + 1.4, n.t), piano(n.m, d, { bright: 0.95, vel: top ? 1 : 0.85, detune: det }), { gain: 0.1, pan, hall: 0.3 });
  }
  PART = 'mel';
  // cordes : la mélodie une octave plus bas
  for (const n of mel) {
    const d = n.t >= t12 ? 2 : n.d;
    for (const [cents, pan] of [[-6, -0.45], [6, 0.45]]) play(st, n.t, cut(d + 0.25, n.t), padVoice(n.m - 12, d, { cents, cutoff: 3200, attack: 0.05, release: 0.25, vib: 9 }), { gain: 0.03, pan, hall: 0.4 });
  }
  PART = 'mel';
  // la voix « air » double la montée et le grand saut
  for (const n of mel.filter((n) => n.t >= t11)) {
    const top = n.t >= t12, d = top ? 2 : n.d - 0.02, f = mtof(n.m);
    const a = sine((t) => f * 2 ** ((t > 0.25 ? 0.22 * Math.sin(TAU * 5.2 * (t - 0.25)) : 0) / 12)), b = sine((t) => 2 * f);
    play(st, n.t, cut(d + 0.2, n.t), (t) => (a(t) + 0.18 * b(t)) * Math.min(1, t / 0.03) * (t < d ? 1 : 1 - (t - d) / 0.2), { gain: top ? 0.075 : 0.05, hall: 0.55 });
  }
  PART = 'harm';
  // nappe : dents de scie désaccordées, très large ; le filtre s'ouvre pendant la montée, grand ouvert au saut
  for (const c of chs) {
    const up = c.t >= t11 && c.t < t12, top = c.t >= t12;
    const d = up && c.t + c.d > GAP ? GAP - c.t : c.d; // un temps de silence juste avant le saut
    const cutoff = top ? (t) => 2400 + 2600 * Math.exp(-t / 0.6) : up ? (t) => 1300 + 1600 * clamp01((c.t - t11 + t) / 2) : 1300;
    for (const m of [...c.v, c.v[0] + 12]) for (const [cents, pan] of [[-14, -0.7], [-5, -0.25], [5, 0.25], [14, 0.7]]) { // la basse tient déjà l'octave grave
      play(st, c.t, cut(d + 0.5, c.t), padVoice(m, d, { cents, cutoff, attack: top ? 0.01 : 0.25, release: up ? 0.12 : 0.5, q: 0.6 }), { gain: top ? 0.0074 : 0.011, pan, hall: 0.45 });
    }
  }
  PART = 'bass';
  // basse : une sinusoïde grave et une dent de scie filtrée (qu'on entend aussi sur un téléphone)
  for (const c of chs) {
    const up = c.t >= t11 && c.t < t12, d = up && c.t + c.d > GAP ? GAP - c.t : c.d;
    const s = sine(mtof(c.r)), s2 = saw(mtof(c.r + 12)), f = svfF(380, 0.7, 0);
    play(st, c.t, cut(d + 0.08, c.t), (t) => (0.8 * s(t) + 0.4 * f(s2(t))) * gate(t, d - 0.02, 0.01, 0.08), { gain: 0.3 });
  }
  PART = 'harm';
  // harpe : arpèges montants en doubles croches (et plus fort pendant la montée)
  for (const c of chs.slice(0, 6)) {
    const tones = [c.v[0], c.v[1], c.v[2], c.v[0] + 12, c.v[1] + 12, c.v[2] + 12, c.v[0] + 24, c.v[1] + 24];
    tones.forEach((m, i) => {
      const T0 = c.t + i * 0.125;
      if (T0 >= GAP) return;
      play(st, T0, 1.6, harp(mtof(m), 2.2), { gain: c.t >= t11 ? 0.085 : 0.065, pan: i % 2 ? 0.45 : -0.45, hall: 0.35 });
    });
  }
  PART = 'drums';
  // batterie douce
  const K = { f0: 110, f1: 40, tp: 0.05, ta: 0.32, gain: 0.5, click: 0.12 };
  for (let b = 0; b < 2; b++) {
    const tb = t9 + 2 * b;
    kick(st, tb, K); kick(st, tb + 1, { ...K, gain: 0.42 });
    if (b === 1) kick(st, tb + 1.75, { ...K, gain: 0.3 });
    clap(st, tb + 0.5, { hall: 0.35 }); clap(st, tb + 1.5, { hall: 0.35 });
    for (let i = 0; i < 16; i++) hat(st, tb + i * 0.125, { fc: 8500, td: 0.03, gain: i % 2 ? 0.02 : 0.032, pan: i % 2 ? 0.3 : -0.3 });
  }
  PART = 'drums';
  // la montée : grosse caisse à chaque temps, roulement de caisse claire, souffle qui monte, cymbale à l'envers
  for (let q = 0; q < 4; q++) kick(st, t11 + q * 0.5, { ...K, gain: 0.45 });
  for (let i = 0; i < 8; i++) snare(st, t11 + i * 0.125, { gain: 0.05 + (0.04 * i) / 8, hall: 0.25, tn: 0.08 });
  for (let i = 0; i < 12; i++) snare(st, t11 + 1 + i * 0.0625, { gain: 0.09 + (0.08 * i) / 12, hall: 0.25, fc: 2100, tn: 0.06 });
  { const f = svf(); play(st, t11, 2, (t) => f(wn(), 300 * 2 ** (t * 2.25), 1.6, 1) * (t / 2) ** 2 * 1.6, { gain: 0.12, hall: 0.3 }); }
  { const f = svfF(5000, 0.6, 2); play(st, t12 - 1.25, 1.25, (t) => f(wn()) * (t / 1.25) ** 3, { gain: 0.12, hall: 0.25 }); }
  PART = 'drums';
  // le grand saut (2026 ≡ l'ouverture du clip) : impact, cymbale, accord plein, glissando de harpe au décollage
  { const s = sine((t) => 32 + 58 * Math.exp(-t / 0.18)); play(st, t12, cut(2, t12), (t) => Math.tanh(1.6 * s(t) * Math.exp(-t / 0.9)), { gain: 0.42 }); }
  { const f = svfF(1800, 0.7, 0); play(st, t12, 0.6, (t) => f(wn()) * Math.exp(-t / 0.09), { gain: 0.22, hall: 0.3 }); }
  crash(st, t12, { fc: 3500, td: 1.6, gain: 0.11, hall: 0.5, len: cut(8, t12) });
  kick(st, t12, { ...K, gain: 0.5 });
  PART = 'harm';
  for (const m of [48, 55, 60, 64, 67]) play(st, t12, cut(2, t12), piano(m, 2, { bright: 0.9, vel: 0.75 }), { gain: 0.047, pan: (m - 58) / 30, hall: 0.35 });
  for (const m of [60, 64, 67, 72]) for (const [cents, pan] of [[-7, -0.6], [7, 0.6]]) play(st, t12, cut(2, t12), padVoice(m, 2, { cents, cutoff: 3600, attack: 0.15, release: 0.3, vib: 8 }), { gain: 0.015, pan, hall: 0.45 });
  [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96].forEach((m, i) => {
    const T0 = t12 + E8 + i * 0.032;
    play(st, T0, cut(2.2, T0), harp(mtof(m), 2.5), { gain: 0.085, pan: -0.6 + (1.2 * i) / 10, hall: 0.4 });
  });
  PART = 'drums';
  kick(st, t12 + 1, { ...K, gain: 0.3 }); // un battement de cœur, au sommet du saut
}

// ---------- les bruitages ----------
const BONE_REG = [91, 95, 98]; // sol si ré aigus : l'accord de sol, sous lequel Pixel ramasse les os
const BONE_LEAP = [84, 88, 91, 96]; // do mi sol do : l'accord du grand saut
function sJump(e, T, kind) {
  const g = { jump: 1, hop: 0.75, drop: 0.6, leap: 1.3 }[kind];
  if (e === 0) { const o = pulse((t) => 260 * 2 ** (t * 31), 0.5); play(0, T, 0.07, (t) => o(t), { gain: 0.06 * g }); }
  else if (e === 1) { const o = pulse((t) => 300 * 2 ** (t * 12.3), 0.5); play(1, T, 0.13, (t) => o(t) * q16(1 - t * 5.4), { gain: 0.055 * g }); }
  else if (e === 2) { const o = fm((t) => 280 * 2 ** (t * 8.8), 2, (t) => 1.8 * Math.exp(-t / 0.05), 0.2); play(2, T, 0.16, (t) => o(t) * Math.exp(-t / 0.09), { gain: 0.06 * g, echo: 0.12 }); }
  else if (e === 3) { const o = sine((t) => 300 * 2 ** (t * 7.9)), f = svfF(1600, 0.8, 1); play(3, T, 0.14, (t) => (0.6 * o(t) + 0.8 * f(wn())) * Math.sin((Math.PI * t) / 0.14), { gain: 0.07 * g, room: 0.12 }); }
  else {
    const d = kind === 'leap' ? 0.55 : 0.22, f = svf(), o = sine((t) => 420 * 2 ** ((0.6 * t) / d));
    play(4, T, d, (t) => (f(wn(), 500 * 2 ** ((2.5 * t) / d), 1.2, 1) * 1.2 + 0.25 * o(t)) * Math.sin((Math.PI * t) / d) ** 2, { gain: 0.08 * g, hall: 0.2 });
  }
}
function sLand(e, T, kind) {
  const g = { jump: 1, hop: 0.7, drop: 0.7, leap: 1.3 }[kind];
  if (e === 0) { const o = noise1(5000); play(0, T, 0.014, () => o(), { gain: 0.07 * g }); }
  else if (e === 1) { const o = lfsr(5000); play(1, T, 0.07, (t) => o() * q16(Math.exp(-t / 0.018)), { gain: 0.08 * g }); }
  else if (e === 2) { const s = sine((t) => 90 + 80 * Math.exp(-t / 0.02)); play(2, T, 0.14, (t) => s(t) * Math.exp(-t / 0.04), { gain: 0.16 * g }); }
  else if (e === 3) { const s = sine((t) => 70 + 60 * Math.exp(-t / 0.03)), f = svfF(900, 0.7, 0); play(3, T, 0.2, (t) => (s(t) + 0.6 * f(wn())) * Math.exp(-t / 0.05), { gain: 0.16 * g, room: 0.1 }); }
  else { const s = sine((t) => 55 + 70 * Math.exp(-t / 0.035)), f = svfF(700, 0.7, 0); play(4, T, Math.min(0.32, REW_T - T), (t) => (s(t) + 0.8 * f(wn()) * Math.exp(-t / 0.02)) * Math.exp(-t / 0.07), { gain: 0.2 * g, hall: 0.1 }); }
}
function sBone(e, T, n, leap) {
  const f = mtof(leap ? BONE_LEAP[n] : BONE_REG[n]);
  if (e === 0) { const o = pulse(f, 0.5); play(0, T, 0.05, (t) => o(t), { gain: 0.04 }); }
  else if (e === 1) { const a = pulse(f, 0.25), b = pulse(2 * f, 0.25); play(1, T, 0.2, (t) => (t < 0.045 ? a(t) : b(t) * q16(Math.exp(-(t - 0.045) / 0.05))), { gain: 0.04 }); }
  else if (e === 2) { const o = fm(f, 3.5, (t) => 2.2 * Math.exp(-t / 0.08)); play(2, T, 0.6, (t) => o(t) * Math.exp(-t / 0.18), { gain: 0.05, echo: 0.3, pan: 0.2 }); }
  else if (e === 3) { const p = [1, 2.76, 5.4].map((r) => sine(f * r)); play(3, T, 0.9, (t) => (p[0](t) + 0.35 * p[1](t) * Math.exp(-t / 0.08) + 0.15 * p[2](t) * Math.exp(-t / 0.04)) * Math.exp(-t / 0.3), { gain: 0.06, room: 0.3, pan: 0.15 }); }
  else {
    const p = [1, 2, 3.01, 4.17].map((r) => sine(f * r, rnd())), dec = [0.9, 0.45, 0.25, 0.15], amp = [1, 0.35, 0.18, 0.1];
    play(4, T, Math.min(2.4, REW_T - T), (t) => amp[0] * p[0](t) * Math.exp(-t / dec[0]) + amp[1] * p[1](t) * Math.exp(-t / dec[1]) + amp[2] * p[2](t) * Math.exp(-t / dec[2]) + amp[3] * p[3](t) * Math.exp(-t / dec[3]),
      { gain: leap ? 0.075 : 0.055, hall: 0.5, pan: n % 2 ? 0.35 : -0.35 });
  }
}
function sGate(e, T) {
  // la montée vers la porte (neutre) : un souffle filtré qui s'ouvre
  { const f = svf(); play(5, T - 0.5, 0.5, (t) => f(wn(), 400 * 2 ** (t * 7.2), 1.4, 1) * (t / 0.5) ** 2 * 1.5, { gain: 0.07 }); }
  if (e === 1) { const o = lfsr(9000); play(1, T, 0.55, (t) => o() * q16(Math.exp(-t / 0.16)), { gain: 0.07 }); }
  else if (e === 2) crash(2, T, { gain: 0.07, echo: 0.1 });
  else if (e === 3) crash(3, T, { gain: 0.08, room: 0.25 });
  else crash(4, T, { gain: 0.08, hall: 0.4, td: 1.4 });
}
function sfx() {
  PART = 'sfx';
  for (const ev of W.EVENTS) {
    if (ev.L >= W.DUR - W.T_RUN + W.FF) continue; // au-delà : déjà le rembobinage
    const T = ev.L + W.T_RUN; // temps « déroulé » : 24,6 → 26,6 s = l'ouverture, ramenée au début par la boucle
    const e = T < ERA_T[1] ? 0 : T < ERA_T[2] ? 1 : T < ERA_T[3] ? 2 : T < ERA_T[4] ? 3 : 4;
    if (ev.type === 'jump') sJump(e, T, ev.kind);
    else if (ev.type === 'land') sLand(e, T, ev.kind);
    else if (ev.type === 'bone') sBone(e, T, ev.n, ev.L >= W.L_LOOP);
    else if (ev.type === 'gate') sGate(ev.era, T);
  }
}

// ---------- effets (rendus en boucle : on fait plusieurs tours et on garde le dernier) ----------
function filterBus(s, hp, lp) {
  for (const ch of [s.l, s.r]) {
    const fh = hp ? svfF(hp, 0.707, 2) : null, fl = lp ? svfF(lp, 0.707, 0) : null, out = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { let x = ch[i]; if (fh) x = fh(x); if (fl) x = fl(x); if (pass) out[i] = x; }
    ch.set(out);
  }
}
function pingpong(src, time, fb, lp) { // écho : gauche, droite, gauche… chaque retour plus doux et plus sourd
  const D = Math.round(time * SR), bl = new Float32Array(D), br = new Float32Array(D), fl = svfF(lp, 0.7, 0), fr = svfF(lp, 0.7, 0), out = bus();
  let w = 0;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const dl = bl[w], dr = br[w];
    bl[w] = (src.l[i] + src.r[i]) * 0.5 + fb * fr(dr);
    br[w] = fb * fl(dl);
    if (++w >= D) w = 0;
    if (pass === 2) { out.l[i] = dl; out.r[i] = dr; }
  }
  return out;
}
function freeverb(src, { size = 1, fb = 0.84, damp = 0.3, pre = 0, wet = 3 } = {}) { // la réverbération « Freeverb »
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

// le rembobinage (2,0 → 2,6 s) : déclic de la touche, bande qui chuinte, et chaque époque rejouée à l'envers, trois fois plus vite
function rewind(mix) {
  if (MUTE.has('rew')) return bus();
  const out = bus(), i0 = Math.round(REW_T * SR), n = Math.round((W.T_RUN - W.FF) * SR), seg = Math.round(n / 5);
  const src = [4, 3, 2, 1, 0].map((e) => Math.round((ERA_T[e] + 0.5 + 0.36) * SR)); // un bout de mélodie de chaque époque
  for (let k = 0; k < 5; k++) for (let i = 0; i < seg; i++) {
    const s = wrap(src[k] - i * 3), w = Math.min(1, i / 200, (seg - i) / 200), j = wrap(i0 + k * seg + i);
    out.l[j] += mix.l[s] * w * 0.5; out.r[j] += mix.r[s] * w * 0.5;
  }
  // la bande : un souffle qui siffle, avec le pleurage du moteur
  const f = svf();
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.03, (n - i) / SR / 0.05), wob = 1 + 0.25 * Math.sin(TAU * 23 * t);
    const v = f(wn(), 1300 * 2 ** (t * 1.6) * wob, 2.5, 1) * 0.5 * env, j = wrap(i0 + i);
    out.l[j] += v; out.r[j] += v;
  }
  // deux déclics : la touche enfoncée, puis la lecture qui repart
  for (const [t, g] of [[0, 0.5], [(W.T_RUN - W.FF) - 0.012, 0.3]]) {
    const s = sine((u) => 60 + 90 * Math.exp(-u / 0.01)), m = Math.round(0.05 * SR), j0 = i0 + Math.round(t * SR);
    for (let i = 0; i < m; i++) { const u = i / SR, v = (s(u) * Math.exp(-u / 0.015) + (u < 0.003 ? wn() * 0.8 : 0)) * g; out.l[wrap(j0 + i)] += v; out.r[wrap(j0 + i)] += v; }
  }
  filterBus(out, 60, 7000);
  const g = 10 ** (REW_DB / 20);
  for (let i = 0; i < N; i++) { out.l[i] *= g; out.r[i] *= g; }
  return out;
}

// ---------- tout assembler ----------
export function renderMusic() {
  era1976(); era1985(); era1991(); era1996(); era2026(); sfx();
  // chaque époque passe par le « matériel » de son temps (bande passante)
  [[40, 8500], [50, 12500], [35, 11000], [30, 10500], [25, 0], [30, 0]].forEach(([hp, lp], i) => filterBus(STEM[i], hp, lp));
  const echo = pingpong(FX.echo, 0.375, 0.38, 3200);
  const room = freeverb(FX.room, { size: 1.0, fb: 0.78, damp: 0.45, pre: 0.012 });
  const hall = freeverb(FX.hall, { size: 1.45, fb: 0.885, damp: 0.28, pre: 0.03 });
  const mix = bus();
  for (let i = 0; i < N; i++) {
    const T = i / SR;
    // 2026 se tait pendant le rembobinage et jusqu'à son retour (la queue de la grande salle s'efface en 0,15 s)
    const g26 = T < W.FF ? 1 : T < W.FF + 0.15 ? 1 - (T - W.FF) / 0.15 : T < ERA_T[4] - 0.6 ? 0 : 1;
    const d26 = T < W.FF ? 1 : T < W.FF + 0.01 ? 1 - (T - W.FF) / 0.01 : T < ERA_T[4] - 0.6 ? 0 : 1;
    let l = echo.l[i] + room.l[i] + hall.l[i] * g26, r = echo.r[i] + room.r[i] + hall.r[i] * g26;
    for (let s = 0; s < 6; s++) { const k = s === 4 ? d26 : 1; l += STEM[s].l[i] * k; r += STEM[s].r[i] * k; }
    mix.l[i] = l; mix.r[i] = r;
  }
  filterBus(mix, 20, 0); // pas de composante continue (les réverbérations en accumulent un peu)
  const rw = rewind(mix);
  for (let i = 0; i < N; i++) { mix.l[i] += rw.l[i]; mix.r[i] += rw.r[i]; }
  return mix;
}

// limiteur à anticipation, en boucle : aucune crête au-dessus de « ceil », gain lissé, raccord 24,6 → 0 sans saute
export function master(mix, gainDb = 0, ceil = 0.84) {
  const g = 10 ** (gainDb / 20), A = 240, R = Math.exp(-1 / (0.09 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
  // minimum sur les A échantillons à venir (file monotone, en boucle)
  const ahead = new Float32Array(N), q = new Int32Array(N + A + 1);
  let h = 0, tl = 0;
  for (let k = 0; k < N + A; k++) {
    const v = need[k % N];
    while (tl > h && need[q[tl - 1] % N] >= v) tl--;
    q[tl++] = k;
    if (k >= A) { while (q[h] < k - A) h++; ahead[(k - A) % N] = need[q[h] % N]; }
  }
  // relâchement doux (deux tours pour l'état stable), puis moyenne glissante sur A échantillons
  const env = new Float32Array(N); let e = 1;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const t = ahead[i]; e = t < e ? t : t + (e - t) * R; env[i] = e; }
  const out = { l: new Float32Array(N), r: new Float32Array(N) };
  let acc = 0; for (let k = N - A; k < N; k++) acc += env[k];
  for (let i = 0; i < N; i++) {
    acc += env[i] - env[wrap(i - A)];
    const gg = (acc / A) * g;
    out.l[i] = mix.l[i] * gg; out.r[i] = mix.r[i] * gg;
  }
  return out;
}
