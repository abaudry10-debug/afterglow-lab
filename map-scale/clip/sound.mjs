// La bande-son du clip « Every GTA map. To scale. », écrite en code : aucun son extérieur.
// Une note par carte qui monte avec la taille, le compteur qui roule, une couche de musique de plus à chaque carte.
// Outils (filtre, lecture en boucle, limiteur, mixage) repris de gta6-fps/clip/sound.mjs.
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
function rollTicks(T, n = 6, len = 0.6, m0 = 88) { // le compteur qui roule : une rafale de petits déclics qui montent
  for (let k = 0; k < n; k++) { const t = T + (k / n) * len; const hp = svf(3500, 0.8, 2); play(SFX, t, 0.06, (u) => hp(wn()) * env(u, 0.0005, 0.004) * 0.7 + Math.sin(TAU * mtof(m0 + k) * u) * env(u, 0.001, 0.02) * 0.35, { gain: 0.32, pan: (k % 2 ? 0.25 : -0.25) }); }
  INFO.cues.push({ T, type: 'roll' });
}
function draw(T, len = 0.5, gain = 0.4) { // le contour qui se trace : un souffle qui monte et une corde frottée
  whoosh(T, len, true, gain * 0.8);
  INFO.cues.push({ T, type: 'draw' });
}
function riser(T, len, gain = 0.4) { // la question : une montée qui s'arrête net
  let ph = 0; const bp = svf(800, 2, 1);
  play(SFX, T, len, (t) => { const k = t / len; ph += (220 * 2 ** (k * 1.5)) / SR; bp.freq(500 + 3000 * k * k); return (bp(wn()) * 0.8 + (2 * (ph % 1) - 1) * 0.25) * k ** 1.6; }, { gain });
  INFO.cues.push({ T, type: 'riser' });
}
function boop(T, gain = 0.45) { // « Smaller?! » : deux notes qui descendent
  [[0, 79], [0.16, 72]].forEach(([d, m]) => { let ph = 0; play(SFX, T + d, 0.22, (t) => { ph += TAU * mtof(m) * (1 - 0.15 * t) / SR; return Math.sin(ph) * env(t, 0.003, 0.07); }, { gain }); });
  INFO.cues.push({ T, type: 'boop' });
}

const MAPS = PL.MAPS;
// une note par carte, de plus en plus aiguë (ré majeur) ; GTA 4, plus petite, descend
const NOTE = { gta3: 74, vc: 76, sa: 78, gta4: 71, gta5: 81, gta6: 86 };
function cues() {
  // l'image 0 : la destination (GTA 6) et l'accroche
  bell(0.0, [62, 69, 74, 78], 2.0, 0.42);
  // la plongée : un souffle qui descend, une note par carte qui disparaît (de GTA 6 à Vice City)
  whoosh(C.dive0, C.dive1 - C.dive0, false, 0.5);
  [86, 81, 71, 78, 76].forEach((m, k) => pop(C.dive0 + 0.1 + k * 0.24, m, 0.3));
  // chaque carte : son contour se trace, le compteur roule, sa note
  for (const m of MAPS) {
    if (m.id !== 'gta3') draw(m.t - 0.05, 0.5, m.id === 'gta6' ? 0.6 : 0.42);
    if (m.id !== 'gta6') rollTicks(m.t, 6, 0.6, NOTE[m.id] - 6);
    bell(m.t + 0.02, [NOTE[m.id], NOTE[m.id] - 12], 1.4, m.id === 'gta6' ? 0.55 : 0.4);
  }
  boom(MAPS[5].t, 0.9, 70);
  // les textes
  stab(C.x4, [62, 66, 69, 74], 0.42);
  boop(C.smaller, 0.45);
  stab(C.x2, [64, 69, 73, 76], 0.42);
  riser(C.ask, MAPS[5].t - C.ask, 0.42);
  pop(C.twice, 81, 0.5); stab(C.twice, [62, 66, 69, 74, 78], 0.4);
  // la comparaison : GTA 6 glisse, puis les trois cartes arrivent
  whoosh(C.combo, 0.6, true, 0.45, -0.3);
  whoosh(C.combo4 - 0.1, 0.4, true, 0.35, 0); pop(C.combo4 + 0.3, NOTE.gta4, 0.4);
  whoosh(C.combo5 - 0.15, 0.4, true, 0.35, 0.5); pop(C.combo5 + 0.3, NOTE.gta5, 0.4);
  whoosh(C.comboR - 0.15, 0.4, true, 0.35, 0.5); pop(C.comboR + 0.3, 79, 0.4);
  bell(C.comboTxt, [62, 69, 74, 78, 81], 1.8, 0.45);
  // le retour à l'image 0 et la phrase de fin
  whoosh(C.back, 0.8, false, 0.4);
  boom(C.end, 0.8, 75); stab(C.end, [62, 66, 69, 74, 78], 0.5);
}

// ── le fond : ré majeur, 100 BPM, 10 mesures = 24 s pile (la boucle raccorde) ; une couche de plus à chaque carte ──
const B = 0.6; // un temps
const PROG = [[38, 62, 66, 69], [35, 59, 62, 66], [31, 59, 62, 67], [33, 61, 64, 69]]; // D Bm G A
function layers(T) { // combien de couches jouent : 1 (nappe) → 4 (nappe, basse, arpège, grosse caisse)
  if (T < MAPS[0].t) return T < C.dive0 ? 4 : 1;
  if (T >= C.back) return 4;
  let n = 0; MAPS.forEach((m) => { if (T >= m.t) n++; });
  return Math.min(4, 1 + Math.floor(n * 0.6));
}
function music() {
  const lpP = svf(1200, 0.7, 0), lpB = svf(400, 0.8, 0);
  const phP = [0, 0, 0], phB = [0, 0];
  for (let i = 0; i < N; i++) {
    const T = i / SR, beat = T / B, bar = Math.floor(beat / 4) % 4, ch = PROG[bar];
    const L = layers(T), dive = T >= C.dive0 && T < MAPS[0].t ? 0.6 : 1;
    let pad = 0; for (let k = 0; k < 3; k++) { phP[k] += mtof(ch[k + 1]) * (1 + 0.003 * k) / SR; pad += 2 * (phP[k] % 1) - 1; }
    pad = lpP(pad) * 0.1 * dive;
    let v = pad;
    if (L >= 2) { const e = (beat * 2) % 1, be = Math.exp(-e * 3); phB[0] += mtof(ch[0]) / SR; phB[1] += mtof(ch[0] + 12) * 1.004 / SR; lpB.freq(250 + 700 * be); v += lpB((2 * (phB[0] % 1) - 1) + 0.4 * (2 * (phB[1] % 1) - 1)) * be * 0.45; }
    if (L >= 4) { const kb = beat % 1; v += Math.sin(TAU * (50 + 110 * Math.exp(-kb * B * 30)) * kb * B) * Math.exp(-kb * B * 8) * 0.5; }
    MUS.l[i] += v; MUS.r[i] += v;
  }
  // l'arpège (couche 3) : doubles croches douces sur les notes de l'accord
  for (let k = 0; k * B / 4 < DUR - 1e-6; k++) {
    const T = k * B / 4; if (layers(T) < 3) continue;
    const ch = PROG[Math.floor(T / B / 4) % 4], m = ch[1 + (k % 3)] + 12 * ((k >> 2) % 2);
    play(MUS, T, 0.2, (t) => Math.sin(TAU * mtof(m) * t) * env(t, 0.002, 0.07) * 0.35, { gain: 1, pan: (k % 2 ? 0.3 : -0.3) });
  }
}
// la mer : un souffle très bas qui respire, tout le long (boucle : période de 8 s)
function ambience() {
  const lp = svf(500, 0.7, 0);
  for (let i = 0; i < N; i++) { const T = i / SR, w = 0.6 + 0.4 * Math.sin(TAU * T / 8); const v = lp(wn()) * 0.35 * w; AMB.l[i] += v; AMB.r[i] += v * 0.9; }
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
  const MG = 10 ** (-8 / 20), AG = 10 ** (-9 / 20); let duck = 1;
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
