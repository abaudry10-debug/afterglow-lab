// La bande-son du clip « Combos were never supposed to exist. », écrite en code : aucun son extérieur, rien de la série.
// Une note par coup, qui monte d'une octave du 1er au 8e coup (l'escalade s'entend), des tics d'horloge pendant le ralenti,
// le rembobinage, le tampon « KEEP », le plafond « MAX? » qui se brise ; un fond façon arcade qui se construit palier par palier.
// Outils (filtre, lecture en boucle, limiteur, mixage) repris de map-scale/clip/sound.mjs.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');
const C = PL.CUE;
export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const SFX = bus(), AMB = bus(), MUS = bus();
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean)); // sfx,amb,music

// filtre à variable d'état, forme TPT (0 = passe-bas, 1 = passe-bande, 2 = passe-haut) : repris de rubber-band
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
// joue un générateur gen(t) de t0 à t0+len dans un bus (en boucle), avec panoramique ; fondus de 0,5 ms / 5 ms aux bords (pas de clic)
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



// ── les bruitages ──
function boom(T, gain = 1, f0 = 90) {
  let ph = 0;
  play(SFX, T, 0.8, (t) => { ph += TAU * (f0 * Math.exp(-t * 5) + 40) / SR; return Math.sin(ph) * env(t, 0.003, 0.22); }, { gain });
  INFO.cues.push({ T, type: 'boom' });
}
function whoosh(T, len, up = true, gain = 0.5, pan = 0) {
  const bp = svf(400, 1.4, 1);
  play(SFX, T, len, (t) => { const k = t / len; bp.freq(up ? 300 + 3800 * k * k : 4000 - 3600 * k); return bp(wn()) * Math.sin(Math.PI * k) ** 1.5 * 1.2; }, { gain, pan });
  INFO.cues.push({ T, type: 'whoosh' });
}
function pop(T, m = 76, gain = 0.5) {
  let ph = 0;
  play(SFX, T, 0.16, (t) => { ph += TAU * mtof(m) * (1 + 1.5 * Math.exp(-t * 40)) / SR; return Math.sin(ph) * env(t, 0.002, 0.04); }, { gain });
  INFO.cues.push({ T, type: 'pop' });
}
function bell(T, notes, len, gain = 0.5) {
  const parts = [[1, 1], [2.76, 0.4], [5.4, 0.22], [8.93, 0.1]];
  notes.forEach((m, k) => play(SFX, T + k * 0.02, len, (t) => parts.reduce((s, [r, a]) => s + Math.sin(TAU * mtof(m) * r * t) * a * env(t, 0.002, 0.9 / r ** 0.6), 0), { gain: gain / notes.length ** 0.5, pan: (k % 2 ? 0.2 : -0.2) }));
  INFO.cues.push({ T, type: 'bell' });
}
function stab(T, notes, gain = 0.45) { // un accord bref de synthé (chaque bloc qui pousse)
  const lp = svf(2400, 0.9, 0); const ph = notes.map(() => 0);
  play(SFX, T, 0.5, (t) => { lp.freq(600 + 3000 * Math.exp(-t * 9)); let s = 0; notes.forEach((m, k) => { ph[k] += mtof(m) / SR; s += 2 * (ph[k] % 1) - 1; }); return lp(s / notes.length) * env(t, 0.004, 0.16) * 1.6; }, { gain });
  INFO.cues.push({ T, type: 'stab' });
}

// ── les bruitages propres à ce clip ──
const SCALE = [69, 71, 72, 74, 76, 77, 79, 81]; // la mineur, une octave : le n-ième coup joue la n-ième note
function hit(T, n, move, slow, final) {
  const g = final ? 0.5 : move === 'special' ? 0.55 : 0.45;
  // le choc : une sinusoïde qui tombe (le corps), un craquement de bruit (la peau)
  let ph = 0; const f0 = slow ? 70 : move === 'special' ? 110 : 140, d = slow ? 0.35 : 0.16;
  play(SFX, T, 0.9, (t) => { ph += TAU * (f0 * Math.exp(-t * (slow ? 6 : 14)) + 38) / SR; return Math.sin(ph) * env(t, 0.002, d) * 1.1; }, { gain: g });
  const bp = svf(slow ? 1200 : 2600, 0.9, 1);
  play(SFX, T, 0.2, (t) => bp(wn()) * env(t, 0.0008, slow ? 0.05 : 0.025) * 0.9, { gain: g * 0.8, pan: 0.1 });
  // la note du compteur : un carré doux, plus grave au ralenti
  const m = SCALE[n - 1] - (slow && !final ? 12 : 0), lp = svf(3200, 0.7, 0); let q = 0;
  play(SFX, T + 0.01, final ? 1.6 : 0.5, (t) => { q += mtof(m) / SR; return lp(q % 1 < 0.5 ? 1 : -1) * env(t, 0.003, final ? 0.6 : 0.16) * (final ? 0.2 : 0.32); }, { gain: 1, pan: (n % 2 ? -0.15 : 0.15) });
  INFO.cues.push({ T, type: `hit${n}${slow ? 's' : ''}` });
}
function swing(T, gain = 0.3) { // le coup part : un souffle court
  const bp = svf(900, 1.2, 1);
  play(SFX, T, 0.12, (t) => { bp.freq(700 + 2600 * (t / 0.12)); return bp(wn()) * Math.sin(Math.PI * t / 0.12); }, { gain });
}
function rewind(T, len, gain = 0.45) { // le rembobinage : gazouillis qui descendent sur un souffle de bande
  const bp = svf(2000, 3, 1); let ph = 0;
  play(SFX, T, len, (t) => { const k = t / len; ph += (1800 - 1300 * k + 300 * Math.sin(t * 90)) / SR; bp.freq(3000 - 2000 * k); return (bp(wn()) * 0.6 + Math.sin(TAU * ph) * 0.18 * (Math.sin(t * 60) > 0 ? 1 : 0.3)) * Math.sin(Math.PI * k) ** 0.6; }, { gain });
  INFO.cues.push({ T, type: 'rewind' });
}
function tick(T, gain = 0.25, m = 96) {
  const hp = svf(4000, 0.8, 2);
  play(SFX, T, 0.05, (t) => hp(wn()) * env(t, 0.0004, 0.004) + Math.sin(TAU * mtof(m) * t) * env(t, 0.001, 0.012) * 0.5, { gain });
}
function erase(T, len = 0.3, gain = 0.4) { // la récupération barrée : un trait de feutre
  const bp = svf(3000, 2, 1);
  play(SFX, T, len, (t) => { bp.freq(2500 + 1500 * (t / len)); return bp(wn()) * (0.6 + 0.4 * Math.sin(t * 160)) * Math.sin(Math.PI * t / len); }, { gain });
  INFO.cues.push({ T, type: 'erase' });
}
function error(T, gain = 0.32) { // « BUG? » : deux bips carrés qui descendent
  [[0, 81], [0.14, 76], [0.42, 81], [0.56, 76]].forEach(([d, m]) => { let q = 0; const lp = svf(2500, 0.7, 0); play(SFX, T + d, 0.12, (t) => { q += mtof(m) / SR; return lp(q % 1 < 0.5 ? 1 : -1) * env(t, 0.002, 0.08); }, { gain }); });
  INFO.cues.push({ T, type: 'error' });
}
function stamp(T) { // « KEEP » : le tampon tombe, puis une cloche qui dit oui
  boom(T, 0.5, 75);
  const lp = svf(600, 0.8, 0); play(SFX, T, 0.12, (t) => lp(wn()) * env(t, 0.001, 0.03) * 2, { gain: 0.6 });
  bell(T + 0.05, [69, 76, 81], 1.4, 0.4);
  INFO.cues.push({ T, type: 'stamp' });
}
function clonk(T) { // « MAX? » : une barre de métal qui tombe en travers
  const parts = [[1, 1], [2.32, 0.6], [4.25, 0.35], [6.8, 0.2]];
  play(SFX, T, 1.0, (t) => parts.reduce((s, [r, a]) => s + Math.sin(TAU * 196 * r * t) * a * env(t, 0.001, 0.25 / r ** 0.4), 0) * 0.5, { gain: 0.5 });
  boom(T, 0.35, 60);
  INFO.cues.push({ T, type: 'clonk' });
}
function shatter(T) { // le plafond se brise : un éclat de verre et des morceaux qui tintent
  const hp = svf(3000, 0.7, 2);
  play(SFX, T, 0.5, (t) => hp(wn()) * env(t, 0.001, 0.09) * 1.2, { gain: 0.28 });
  for (let k = 0; k < 9; k++) { const m = 96 + ((k * 5) % 12), t0 = T + 0.04 + k * 0.045 + rnd() * 0.02; play(SFX, t0, 0.3, (t) => Math.sin(TAU * mtof(m) * t) * env(t, 0.001, 0.05), { gain: 0.14, pan: (k % 3 - 1) * 0.5 }); }
  INFO.cues.push({ T, type: 'shatter' });
}

const HITS = PL.hitTimes();
function cues() {
  for (const h of HITS) {
    const final = h.seq === 'p3' && h.n === 8;
    // le souffle du coup, un peu avant le contact (sauf le coup de l'image 0, déjà en train de toucher)
    if (h.T > 0.1 && !h.slow) swing(h.T - 0.09, 0.22);
    hit(h.T, h.n, h.move, h.slow, final);
  }
  // l'image 0 : un bip de « mode debug »
  tick(0.0, 0.3, 100);
  // les rembobinages
  for (const c of PL.CLOCK) for (const [a, b, tag] of c.tag ?? []) if (tag === 'rewind') rewind(a, b - a);
  // le ralenti commence : une note qui tombe comme une bande qui ralentit
  { let ph = 0; const lp = svf(1500, 0.8, 0); play(SFX, 2.95, 0.7, (t) => { ph += (330 * 2 ** (-t * 2.2)) / SR; return lp(ph % 1 < 0.5 ? 1 : -1) * Math.min(1, t * 30) * Math.exp(-t * 2.5) * 0.5; }, { gain: 0.45 }); INFO.cues.push({ T: 2.95, type: 'tapestop' }); }
  // le ralenti : un tic par image de jeu
  for (let f = 0; f <= 27; f++) tick(3.15 + f / 7.5, f === 4 || f === 11 ? 0 : 0.16, 98);
  erase(3.15 + 7 / 7.5, 0.4, 0.4);
  // la frise : « BUG? », puis le tampon « KEEP »
  error(C.bug, 0.3);
  stamp(C.keep);
  // le plafond, puis il se brise
  clonk(C.max);
  shatter(C.shatter);
  // le 8e coup : une montée qui s'arrête net sur l'impact, puis un accord
  riser(C.eight - 0.5, 0.5, 0.35);
  boom(C.eight, 0.6, 60);
  bell(C.eight + 0.02, [57, 64, 69, 72, 76], 2.2, 0.28);
  // « So they kept it. »
  stab(18.6, [57, 64, 69, 72], 0.4);
  // les pastilles s'éteignent une à une (la gamme redescend)
  for (let j = 1; j <= 8; j++) pop(C.off0 + (j / 8.999) * (C.off1 - C.off0), SCALE[8 - j] + 12, 0.22);
  // « Every combo since started here. »
  bell(20.5, [69, 76], 1.2, 0.3);
}
function riser(T, len, gain = 0.4) {
  let ph = 0; const bp = svf(800, 2, 1);
  play(SFX, T, len, (t) => { const k = t / len; ph += (220 * 2 ** (k * 1.5)) / SR; bp.freq(500 + 3000 * k * k); return (bp(wn()) * 0.8 + (2 * (ph % 1) - 1) * 0.25) * k ** 1.6; }, { gain });
  INFO.cues.push({ T, type: 'riser' });
}

// ── le fond : la mineur façon arcade, 12 mesures de 4 temps = 22 s pile (≈ 130,9 BPM ; la boucle raccorde) ──
const B = PL.DUR / 48; // un temps
const PROG = [[45, 69, 72, 76], [41, 69, 72, 77], [48, 67, 72, 76], [43, 67, 71, 74]]; // Am F C G
function layers(T) { // 1 nappe · 2 + basse · 3 + charleston · 4 + grosse caisse et arpège
  if (T < 2.5) return 4;
  if (T < 7.05) return 1;   // le ralenti : la musique se retire
  if (T < 10.55) return 2;
  if (T < 13.95) return 3;
  if (T < 20.5) return 4;
  if (T < 22 - 4.5 / 24) return 2;
  return 4;
}
function music() {
  const lpP = svf(1400, 0.7, 0), lpB = svf(500, 0.8, 0), hpH = svf(7000, 0.7, 2);
  const phP = [0, 0, 0], phB = [0];
  for (let i = 0; i < N; i++) {
    const T = i / SR, beat = T / B, bar = Math.floor(beat / 4) % 4, ch = PROG[bar];
    const L = layers(T), slow = L === 1 ? 1.3 : 1;
    let pad = 0; for (let k = 0; k < 3; k++) { phP[k] += mtof(ch[k + 1] - 12) * (1 + 0.004 * k) / SR; pad += (phP[k] % 1 < 0.5 ? 1 : -1); }
    lpP.freq(L === 1 ? 700 : 1400);
    let v = lpP(pad / 3) * 0.12 * slow;
    if (L >= 2) { const e = (beat * 2) % 1, be = Math.exp(-e * 4); phB[0] += mtof(ch[0] + ((Math.floor(beat * 2) % 2) ? 12 : 0)) / SR; lpB.freq(300 + 900 * be); v += lpB(phB[0] % 1 < 0.5 ? 1 : -1) * be * 0.32; }
    if (L >= 3) { const e = (beat * 2) % 1; v += hpH(wn()) * Math.exp(-e * B * 2 * 60) * 0.18; }
    if (L >= 4) { const kb = beat % 1; v += Math.sin(TAU * (48 + 120 * Math.exp(-kb * B * 30)) * kb * B) * Math.exp(-kb * B * 9) * 0.55; }
    if (L === 1) { for (const o of [0, 0.32]) { const u = ((beat + 4 - o) % 2) * B; v += Math.sin(TAU * 52 * u) * Math.exp(-u * 11) * 0.5; } } // un cœur qui bat pendant le ralenti
    MUS.l[i] += v; MUS.r[i] += v;
  }
  // l'arpège (couche 4) : doubles croches en carré doux
  for (let k = 0; k * B / 4 < DUR - 1e-6; k++) {
    const T = k * B / 4; if (layers(T) < 4) continue;
    const ch = PROG[Math.floor(T / B / 4) % 4], m = ch[1 + (k % 3)] + 12 * ((k >> 2) % 2);
    let q = 0; const lp = svf(2500, 0.7, 0);
    play(MUS, T, 0.12, (t) => { q += mtof(m) / SR; return lp(q % 1 < 0.5 ? 1 : -1) * env(t, 0.002, 0.05) * 0.16; }, { gain: 1, pan: (k % 2 ? 0.35 : -0.35) });
  }
}
// la ruelle : un souffle très bas de ville la nuit (boucle : période de 11 s)
function ambience() {
  const lp = svf(400, 0.7, 0);
  for (let i = 0; i < N; i++) { const T = i / SR, w = 0.6 + 0.4 * Math.sin(TAU * T / 11); const v = lp(wn()) * 0.3 * w; AMB.l[i] += v; AMB.r[i] += v * 0.9; }
}

export function renderMusic() {
  if (!MUTE.has('sfx')) cues();
  if (!MUTE.has('amb')) ambience();
  if (!MUTE.has('music')) music();
  const out = bus();
  // un peu de salle : deux retards croisés
  const d1 = Math.round(0.067 * SR), d2 = Math.round(0.103 * SR);
  const rl = new Float32Array(N), rr = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { rl[i] = SFX.l[i] * 0.3 + 0.35 * rr[wrap(i - d1)]; rr[i] = SFX.r[i] * 0.3 + 0.35 * rl[wrap(i - d2)]; }
  // le fond reste ~10 dB sous les bruitages, et s'efface encore sous les gros coups
  const MG = 10 ** (-3 / 20), AG = 10 ** (-9 / 20); let duck = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]);
    const target = s > 0.3 ? 0.5 : 1;
    duck += (target - duck) * (target < duck ? 0.01 : 0.00008);
    out.l[i] = SFX.l[i] + (MUS.l[i] * MG + AMB.l[i] * AG) * duck + rl[i] * 0.4;
    out.r[i] = SFX.r[i] + (MUS.r[i] * MG + AMB.r[i] * AG) * duck + rr[i] * 0.4;
  }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])); }
  return out;
}
// gain (dB) puis limiteur à anticipation (5 ms) : le gain est le minimum de ce qu'il faut sur la fenêtre à venir,
// relâché en 80 ms, puis moyenné sur la fenêtre (une rampe, jamais un saut : pas de crête entre les échantillons)
export function master(mix, gainDb, ceil = 10 ** (-2.2 / 20)) {
  const g = 10 ** (gainDb / 20), L = new Float32Array(N), R = new Float32Array(N);
  const look = Math.round(0.005 * SR), rel = Math.exp(-1 / (0.08 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
  // minimum glissant exact (file à double entrée), en boucle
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
