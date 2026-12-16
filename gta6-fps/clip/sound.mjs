// La bande-son du clip « Why can't GTA 6 run at 60 FPS? », écrite en code : aucun son extérieur, pas de lo-fi.
// Le son suit le sujet : la rumeur d'une ville en plein jour (circulation, foule, vagues) qui n'existe que quand la ville
// est simulée à l'écran (ville vide = silence presque complet), un tic par image pendant le balayage des 16,7 ms,
// un son par couche ajoutée (klaxon, foule, rebond, grondement du monde lointain), une alarme d'erreur quand la barre
// dépasse 16,7 ms, un carillon quand tout tient en 33,3 ms ; dessous, un pouls de synthé à 112 BPM en la mineur.
// Outils (filtre, lecture en boucle, limiteur) repris de gacha-pity/clip/sound.mjs.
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



const B = 60 / 112; // un temps
const vis = (id, T) => { // la présence de chaque couche de la ville, comme sur la page
  const s = PL.segAt(T).id;
  if (s === 'hook' || s === 'pro' || s === 'end') return 1;
  if (s === 'budget') return PL.budgetVis(id, T); // v2 : la ville reste pleine, se vide à la fin
  const k = clamp((T - C[id]) / PL.GROW); return 1 - (1 - k) ** 3;
};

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
function horn(T, gain = 0.3, pan = 0.3) { // klaxon de voiture : deux tons carrés, court-long
  for (const [d, len] of [[0, 0.09], [0.14, 0.26]]) {
    const lp = svf(1800, 0.8, 0);
    play(SFX, T + d, len, (t) => lp(((Math.sin(TAU * 392 * t) > 0 ? 1 : -1) + (Math.sin(TAU * 494 * t) > 0 ? 1 : -1)) * 0.5) * clamp(t / 0.01) * clamp((len - t) / 0.02) * 0.6, { gain, pan });
  }
  INFO.cues.push({ T, type: 'horn' });
}
function boing(T, gain = 0.4) { // le ballon qui rebondit : trois rebonds qui montent et raccourcissent
  [0, 0.28, 0.48].forEach((d, k) => { let ph = 0; play(SFX, T + d, 0.22, (t) => { ph += TAU * (180 + k * 40) * (1 + 0.8 * Math.exp(-t * 25)) / SR; return Math.sin(ph) * env(t, 0.002, 0.06); }, { gain: gain * (1 - k * 0.25), pan: -0.4 }); });
  INFO.cues.push({ T, type: 'boing' });
}
function rumble(T, gain = 0.7) { // le monde lointain qui se charge : grondement + scintillement
  const lp = svf(160, 0.8, 0);
  play(SFX, T, 1.1, (t) => lp(wn()) * env(t, 0.05, 0.4) * 3, { gain });
  for (let k = 0; k < 8; k++) { const m = 84 + [0, 3, 7, 10, 12, 15, 19, 22][k]; play(SFX, T + 0.05 + k * 0.05, 0.3, (t) => Math.sin(TAU * mtof(m) * t) * env(t, 0.002, 0.06), { gain: 0.12, pan: (k % 2 ? 0.4 : -0.4) }); }
  INFO.cues.push({ T, type: 'rumble' });
}
function buzzer(T, gain = 0.45, reps = 2) { // l'alarme : « erreur » (deux tons qui descendent)
  for (let r = 0; r < reps; r++) for (const [d, f] of [[0, 330], [0.16, 247]]) {
    const lp = svf(2200, 0.7, 0);
    play(SFX, T + r * 0.36 + d, 0.15, (t) => lp((Math.sin(TAU * f * t) > 0 ? 1 : -1) * 0.6 + (2 * ((f * 1.007 * t) % 1) - 1) * 0.4) * clamp(t / 0.006) * clamp((0.15 - t) / 0.02), { gain });
  }
  INFO.cues.push({ T, type: 'buzzer' });
}
function tick(T, m = 96, gain = 0.35) { // une image : petit déclic d'obturateur
  const hp = svf(3000, 0.8, 2);
  play(SFX, T, 0.08, (t) => hp(wn()) * env(t, 0.0005, 0.005) + Math.sin(TAU * mtof(m) * t) * env(t, 0.001, 0.02) * 0.5, { gain });
  INFO.cues.push({ T, type: 'tick' });
}
function powerUp(T, len, up, gain = 0.4) { // la jauge qui grimpe (GPU) ou qui cale (CPU)
  let ph = 0;
  play(SFX, T, len, (t) => { const k = t / len; const f = up ? 180 * 2 ** (k * 2.2) : 220 * 2 ** (k * 0.35 - 0.0) * (1 - 0.25 * k); ph += f / SR; return (2 * (ph % 1) - 1) * 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.2)) ** 0.7; }, { gain });
  INFO.cues.push({ T, type: up ? 'power' : 'weak' });
}

function cues() {
  // accroche : la ville tourne, l'alarme dit déjà « non »
  horn(0.25, 0.22, 0.4);
  buzzer(0.45, 0.28, 1);
  pop(C.notEven, 72, 0.45); boom(C.notEven, 0.45, 80);
  // le budget (v2 : la ville reste pleine, se vide couche par couche à 6,2–6,85 s), « 16.7 ms », puis un tic par image balayée
  whoosh(PL.STRIP.world - 0.05, 0.6, false, 0.45); // v2 : la ville se vide à la fin du budget
  boom(C.ms, 0.6, 100); pop(C.ms, 79, 0.5);
  for (let T = C.sweep0; T < PL.SEG[2].t0 - 0.05; T += 0.62) tick(T, 96, 0.4);
  pop(C.city, 74, 0.45);
  // les couches : un accord qui monte d'un cran par bloc + le son de la couche
  const CH = [[57, 60, 64], [60, 64, 67], [62, 65, 69], [64, 67, 71]];
  PL.BLOCKS.forEach((b, k) => { stab(C[b.id], CH[k].map((m) => m + 12), 0.4); whoosh(C[b.id] - 0.15, 0.25, true, 0.25); });
  horn(C.traffic + 0.2, 0.3, 0.35); horn(C.traffic + 0.75, 0.18, -0.4);
  boing(C.physics + 0.1, 0.45);
  rumble(C.world, 0.7);
  buzzer(C.over, 0.45, 2); boom(C.over, 0.75, 90);
  bell(C.fit, [69, 73, 76, 81], 1.6, 0.5);
  // PS5 Pro
  whoosh(PL.SEG[3].t0 - 0.2, 0.3, true, 0.3);
  powerUp(C.gpu, 0.7, true, 0.35); bell(C.gpu + 0.65, [76, 81, 88], 1.2, 0.4);
  powerUp(C.cpu, 0.6, false, 0.3);
  buzzer(C.still, 0.35, 1); boom(C.still, 0.5, 80);
  // la fin
  boom(C.quote, 0.7, 70);
  pop(C.quote + 0.5, 69, 0.4);
  boom(C.ask, 0.6, 100); pop(C.ask, 76, 0.45); pop(C.ask + 0.12, 81, 0.4); pop(C.ask + 0.5, 74, 0.35);
}

// ── l'ambiance de la ville (suit la présence des couches à l'écran) ──
function ambience() {
  const lpT = svf(220, 0.7, 0), bpC = svf(700, 0.9, 1), bpC2 = svf(1300, 1.2, 1), lpW = svf(600, 0.6, 0), lpWorld = svf(90, 0.7, 0);
  let br = 0;
  for (let i = 0; i < N; i++) {
    const T = i / SR;
    const tr = vis('traffic', T), cr = vis('crowds', T), ph = vis('physics', T), wo = vis('world', T);
    const end = T >= C.quote ? 0.55 : 1; // la ville passe un peu derrière pendant la citation
    br = br * 0.995 + wn() * 0.05;
    const traffic = lpT(br) * 2.2 * (0.8 + 0.2 * Math.sin(T * 0.9));
    const murmur = (bpC(wn()) * 0.9 + bpC2(wn()) * 0.5) * (0.6 + 0.4 * Math.sin(T * 5.3) * Math.sin(T * 2.1));
    const waves = lpW(wn()) * (0.3 + 0.7 * Math.sin(T * 1.3) ** 2) * 0.8;
    const world = lpWorld(wn()) * 1.2;
    const v = (traffic * 0.5 * tr + murmur * 0.22 * cr + waves * 0.35 * ph + world * 0.5 * wo) * end;
    AMB.l[i] += v * (1 + 0.1 * Math.sin(T * 0.7)); AMB.r[i] += v * (1 - 0.1 * Math.sin(T * 0.7));
  }
  // des voitures qui passent (panoramique gauche → droite)
  for (let T = 0.6; T < DUR - 0.5; T += 1.45) {
    if (vis('traffic', T) < 0.5) continue;
    const dir = Math.round(T / 1.45) % 2 ? 1 : -1, len = 1.0, bp = svf(500, 1, 1);
    play(AMB, T, len, (t) => { const k = t / len; bp.freq(380 + 300 * Math.sin(Math.PI * k)); return bp(wn()) * Math.sin(Math.PI * k) ** 2 * 1.6; }, { gain: 0.35, pan: dir * (0.8 - 1.6 * 0.5) });
  }
}

// ── le pouls : synthé à 112 BPM en la mineur (Am F C G), qui s'amincit quand la ville est vide ──
const PROG = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]];
function music() {
  const lpB = svf(500, 0.8, 0), lpP = svf(1400, 0.7, 0);
  const phB = [0, 0], phP = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) {
    const T = i / SR, beat = T / B, bar = Math.floor(beat / 4), ch = PROG[bar % 4];
    const seg = PL.segAt(T).id;
    const fill = seg === 'fill' ? 0.6 + 0.4 * clamp((T - C.traffic) / (C.fit - C.traffic)) : 1;
    const thin = seg === 'budget' ? 0.35 : fill;
    const endDrop = T >= C.quote && T < C.ask ? 0.45 : 1;
    // basse en croches, attaque à chaque demi-temps
    const e = (beat * 2) % 1, benv = Math.exp(-e * 3.2);
    phB[0] += mtof(ch[0] - 12 + 12) / SR; phB[1] += mtof(ch[0]) * 1.005 / SR;
    lpB.freq(300 + 900 * benv * thin);
    const bass = lpB((2 * (phB[0] % 1) - 1) + 0.5 * (2 * (phB[1] % 1) - 1)) * benv * 0.5;
    // nappe
    let pad = 0; for (let k = 1; k < 4; k++) { phP[k] += mtof(ch[k]) * (1 + 0.002 * k) / SR; pad += 2 * (phP[k] % 1) - 1; }
    pad = lpP(pad) * 0.09 * (seg === 'budget' ? 0.4 : 1);
    // grosse caisse sur les temps (pas pendant le budget)
    const kb = beat % 1, kick = seg === 'budget' ? 0 : Math.sin(TAU * (55 + 120 * Math.exp(-kb * B * 30)) * kb * B) * Math.exp(-kb * B * 9) * 0.55;
    const v = (bass * thin + pad + kick * fill) * endDrop;
    MUS.l[i] += v; MUS.r[i] += v;
  }
  // charleston sur les contretemps quand la ville est pleine
  for (let k = 0; (k + 0.5) * B < DUR; k++) {
    const T = (k + 0.5) * B, s = PL.segAt(T).id;
    if (s === 'budget' || (s === 'fill' && T < C.crowds) || (T >= C.quote && T < C.ask)) continue;
    const hp = svf(7000, 0.7, 2);
    play(MUS, T, 0.06, (t) => hp(wn()) * env(t, 0.001, 0.012) * 0.6, { gain: 0.5, pan: 0.2 });
  }
  // l'accord final (la majeur) sous la question
  const notes = [57, 61, 64, 69, 73];
  for (const m of notes) play(MUS, C.ask, DUR - C.ask, (t) => Math.sin(TAU * mtof(m) * t) * env(t, 0.03, 2.5) * 0.12, { gain: 1 });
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
