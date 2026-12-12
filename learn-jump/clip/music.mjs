// La bande-son du clip « AI learns to jump », écrite en code (aucun fichier son).
//  - Les bruitages partent des vrais événements des courses (sim.js rejoue trained.json) : saut, atterrissage, pique,
//    élimination (immobile trop longtemps), os. Ils passent par la même déformation du temps que l'image : au ralenti de
//    la génération 91 ils deviennent plus graves et plus longs.
//    Le héros (génération 91) a ses bruitages pleins. La foule (100 robots) est regroupée : des événements à quelques
//    dizaines de ms d'écart ne font qu'un son, un peu plus fort s'ils sont nombreux. Chaque robot a sa note, prise dans
//    la gamme de l'accord en cours : quand cent robots sautent au hasard, ça scintille au lieu de crépiter.
//  - Une musique 8 bits à 124,8 à la noire (13 mesures = 25 s), en do majeur, do – la m – fa – sol. Le montage est
//    calé dessus (clip.js : chaque génération commence sur un temps fort). Elle grandit avec les générations, se tait
//    presque au ralenti, monte pendant la course du héros, s'arrête net quand il touche l'os, repart avec tout le groupe
//    et le thème pour la génération 1000, puis retombe dans la mesure de la boucle.
//    Elle reste ~5 dB sous les bruitages, s'efface encore sous ceux du héros et de l'interface (pas sous la foule,
//    presque continue) et s'étouffe pendant le ralenti (decisions.md, « Son »).
// Rendu en boucle : ce qui dépasse 25 s revient au début (queues d'écho comprises), le clip boucle sans coupure.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const S = req('../sim.js');
const C = req('../clip.js');
C.build(S, req('../trained.json'));

export const SR = 48000;
export const DUR = C.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const BEAT = C.BEAT, BAR = C.BAR, S16 = BEAT / 4, E8 = BEAT / 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const SEG = Object.fromEntries(C.SEG.map((g) => [g.id, g]));

// hasard reproductible : le même son à chaque rendu
let seed = 20261214;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wn = () => rnd() * 2 - 1;

// ---------- pistes ----------
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const MUS = bus(); // la musique (sèche)
const GAME = bus(); // le héros et l'interface
const CROWD = bus(); // la foule
const KEY = bus(); // ce qui fait s'effacer la musique (le héros et l'interface, chacun avec son poids : KEY_OF)
const FX = { mEcho: bus(), mRoom: bus(), gRoom: bus(), gEcho: bus(), cRoom: bus(), cEcho: bus() };
// pour vérifier l'équilibre sans écouter : MUTE=music node …  (parties : drums bass arp lead pad | game crowd ui)
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
let PART = 'drums';
// l'équilibre de chaque partie (dB), réglé en mesurant chaque partie seule (make-clip --parts)
// batterie -25,5 LUFS, basse -26, mélodie -27, arpège -30,5, nappe -30,5 → la musique seule ≈ -23, ~6 dB sous les bruitages
const LEVEL = { drums: -7.5, bass: -6.4, arp: 6.0, lead: -3.1, pad: -7.3, game: 0, crowd: 0, ui: 0 };
const GROUP = { drums: 'music', bass: 'music', arp: 'music', lead: 'music', pad: 'music', game: 'sfx', crowd: 'sfx', ui: 'sfx' };

// écrit une voix (générateur mono appelé une fois par échantillon, dans l'ordre) dans une piste
// volume de la musique par mesure : plus forte pendant la course du héros (la foule est presque toute morte, il n'y a
// que lui à entendre) ; un peu moins forte quand tout le groupe joue sous les cent robots de la génération 1000
const MUS_BAR_DB = [0, 0, 0, 0, 0, 0, 2, 2, -1.5, -1.5, -1.5, -1.5, -1];
function play(dest, t0, len, gen, o = {}) {
  if (MUTE.has(PART) || MUTE.has(GROUP[PART])) return;
  const bdb = dest === MUS ? MUS_BAR_DB[barOf(t0 + 0.002)] : 0;
  const { pan = 0, echo = 0, room = 0, dry = 1, key = 0 } = o, gain = (o.gain ?? 1) * 10 ** (((LEVEL[PART] ?? 0) + bdb) / 20);
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  const fo = Math.min(240, n >> 1);
  const E = dest === MUS ? FX.mEcho : dest === CROWD ? FX.cEcho : FX.gEcho, Rm = dest === MUS ? FX.mRoom : dest === CROWD ? FX.cRoom : FX.gRoom;
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo; // ni clic d'attaque, ni clic de fin
    const j = wrap(i0 + k), l = s * gl, r = s * gr;
    if (dry) { dest.l[j] += l * dry; dest.r[j] += r * dry; }
    if (echo) { E.l[j] += l * echo; E.r[j] += r * echo; }
    if (room) { Rm.l[j] += l * room; Rm.r[j] += r * room; }
    if (key) { KEY.l[j] += l * key; KEY.r[j] += r * key; }
  }
}

// ---------- oscillateurs (repris des clips précédents) ----------
const fnOf = (f) => (typeof f === 'function' ? f : () => f);
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
function pulse(f, duty = 0.5) {
  const F = fnOf(f), D = fnOf(duty); let ph = 0;
  return (t) => {
    const dt = F(t) / SR, d = D(t), dc = 2 * d - 1;
    let v = ph < d ? 1 : -1;
    v += blep(ph, dt);
    let p2 = ph - d; if (p2 < 0) p2 += 1;
    v -= blep(p2, dt);
    ph += dt; if (ph >= 1) ph -= 1;
    return v - dc;
  };
}
function sine(f, ph0 = 0) {
  const F = fnOf(f); let ph = ph0;
  return (t) => { const v = Math.sin(TAU * ph); ph += F(t) / SR; if (ph >= 1) ph -= 1; return v; };
}
function tri4(f) { // le triangle en 16 marches des consoles 8 bits
  const F = fnOf(f); let ph = 0;
  return (t) => { const v = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; ph += F(t) / SR; if (ph >= 1) ph -= 1; return Math.round((v + 1) * 7.5) / 7.5 - 1; };
}
function lfsr(clock, short = false) { // le bruit des consoles 8 bits (registre à décalage, mode court = métallique)
  let st = 1, acc = 0, v = 1;
  const Cl = fnOf(clock);
  return (t) => { acc += Cl(t) / SR; while (acc >= 1) { acc -= 1; const bit = (st ^ (st >> (short ? 6 : 1))) & 1; st = (st >> 1) | (bit << 14); v = st & 1 ? 1 : -1; } return v; };
}
function fm2(fc, ratio, index) { // deux opérateurs ; fc peut varier dans le temps
  const F = fnOf(fc); let pc = rnd(), pm = 0;
  return (t) => {
    const f = F(t), v = Math.sin(TAU * pc + index(t) * Math.sin(TAU * pm));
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

// ======================================================================
// LA MUSIQUE
// ======================================================================
// une mesure par accord : do – la m – fa – sol, trois fois, et do pour la mesure de la boucle
const PROG = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'];
const CH = {
  //      basse         accord (pour l'arpège)   la gamme des robots (pentatonique de l'accord, octave 5-6)
  C: { bass: 48, tri: [60, 64, 67], pent: [84, 86, 88, 91, 93] },
  Am: { bass: 45, tri: [57, 60, 64], pent: [81, 84, 86, 88, 91] },
  F: { bass: 41, tri: [57, 60, 65], pent: [81, 84, 86, 89, 91] },
  G: { bass: 43, tri: [55, 59, 62], pent: [83, 86, 88, 91, 93] },
};
const barOf = (T) => Math.min(12, Math.floor((((T % DUR) + DUR) % DUR) / BAR + 1e-9));
const chordAt = (T) => CH[PROG[barOf(T)]];

// batterie 8 bits
function kick(t0, gain = 0.5) {
  const s = sine((t) => 46 + 140 * Math.exp(-t / 0.02));
  play(MUS, t0, 0.42, (t) => Math.tanh(1.8 * (s(t) * Math.exp(-t / 0.14) + (t < 0.002 ? 0.3 * wn() : 0))) / 1.3, { gain });
}
function snare(t0, gain = 0.2, pan = -0.05) {
  const n = lfsr(12000), bp = svfF(2300, 0.6, 1), s = sine((t) => 196 * (1 + 0.3 * Math.exp(-t / 0.008)));
  play(MUS, t0, 0.32, (t) => bp(n(t)) * 1.7 * Math.exp(-t / 0.075) + 0.5 * s(t) * Math.exp(-t / 0.04), { gain, pan, room: 0.35 });
}
function hat(t0, gain = 0.04, td = 0.022, pan = 0.22) {
  const n = lfsr(20000), hp = svfF(7500, 0.7, 2);
  play(MUS, t0, td * 6, (t) => hp(n(t)) * Math.exp(-t / td), { gain, pan });
}
function crash(t0, gain = 0.08) {
  const hp = svfF(3800, 0.7, 2), lp = svfF(12000, 0.7, 0);
  play(MUS, t0, 1.7, (t) => lp(hp(wn())) * Math.exp(-t / 0.55) * (1 + 0.8 * Math.exp(-t / 0.025)), { gain, pan: -0.2, room: 0.4 });
}
function revCrash(tEnd, len, gain = 0.06) { // le souffle à l'envers qui monte jusqu'au temps fort
  const hp = svfF(3200, 0.7, 2);
  play(MUS, tEnd - len, len, (t) => hp(wn()) * (t / len) ** 2.6, { gain, pan: 0.15, room: 0.25 });
}
function riser(t0, len, gain = 0.05) { // la montée : un souffle dont le filtre s'ouvre
  const f = svf();
  play(MUS, t0, len, (t) => { const x = t / len; return f(wn(), 350 * 18 ** x, 2.2, 1) * x * x; }, { gain, room: 0.3 });
}
// basse : le triangle des consoles, un peu de carrée filtrée pour les petits haut-parleurs, une sous-octave douce
function bass(t0, len, m, vel = 1) {
  const f = mtof(m), tr = tri4(f), sq = pulse(f, 0.5), sub = sine(f / 2), lp = svfF(1000, 0.7, 0);
  play(MUS, t0, len + 0.05, (t) => {
    const env = (t < 0.004 ? t / 0.004 : 1) * (0.72 + 0.28 * Math.exp(-t / 0.07)) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.04));
    return (tr(t) * 0.6 + lp(sq(t)) * 0.28 + sub(t) * 0.32) * env * vel;
  }, { gain: 0.3 });
}
// arpège : carrée fine, notes très courtes
function arp(t0, m, vel = 1, pan = 0) {
  const o = pulse(mtof(m), 0.125), lp = svfF(4500, 0.7, 0);
  play(MUS, t0, S16 * 1.6, (t) => lp(o(t)) * Math.exp(-t / 0.075) * vel, { gain: 0.05, pan, echo: 0.3 });
}
// mélodie : carrée 25 % qui s'arrondit, vibrato sur les notes tenues, écho à la croche pointée
function lead(t0, len, m, vel = 1) {
  const f = mtof(m);
  const o = pulse((t) => f * 2 ** ((t > 0.16 ? 14 * Math.sin(TAU * 5.6 * (t - 0.16)) * Math.min(1, (t - 0.16) / 0.25) : 0) / 1200), (t) => 0.25 - 0.08 * Math.min(1, t / 0.3));
  const lp = svfF(5200, 0.7, 0);
  play(MUS, t0, len + 0.1, (t) => lp(o(t)) * vel * (t < len ? 0.8 + 0.2 * Math.exp(-t / 0.05) : 0.8 * Math.max(0, 1 - (t - len) / 0.09)), { gain: 0.06, echo: 0.35, room: 0.2 });
}
// nappe : deux carrées désaccordées, filtrées, attaque lente
function pad(t0, len, notes, gain = 0.025) {
  notes.forEach((m, i) => {
    const a = pulse(mtof(m) * 1.0035, 0.5), b = pulse(mtof(m) * 0.9965, 0.5), lp = svfF(1700, 0.6, 0);
    play(MUS, t0, len, (t) => lp(a(t) + b(t)) * Math.min(1, t / 0.35) * Math.min(1, (len - t) / 0.45), { gain, pan: (i - (notes.length - 1) / 2) * 0.35, room: 0.6 });
  });
}

// le thème (mesures 8 à 12) : chaque mesure dessine un saut — on monte, on redescend — puis on grimpe et on se pose
// [mesure, croche de départ, durée en croches, note]
const THEME = [
  [8, 0, 1, 72], [8, 1, 1, 79], [8, 2, 2, 84], [8, 4, 1, 83], [8, 5, 1, 79], [8, 6, 2, 76],
  [9, 0, 1, 69], [9, 1, 1, 76], [9, 2, 2, 81], [9, 4, 1, 79], [9, 5, 1, 76], [9, 6, 2, 72],
  [10, 0, 1, 65], [10, 1, 1, 72], [10, 2, 1, 77], [10, 3, 1, 81], [10, 4, 2, 84], [10, 6, 1, 81], [10, 7, 1, 84],
  [11, 0, 4, 86], [11, 4, 1, 83], [11, 5, 1, 79], [11, 6, 1, 81], [11, 7, 1, 83],
  [12, 0, 5, 84],
];

function music() {
  for (let b = 0; b < 13; b++) {
    const t0 = b * BAR, ch = CH[PROG[b]], at = (k) => t0 + k * BEAT, r = ch.bass;
    // ----- génération 1 (mesures 0-1) : grosse caisse, basse qui sautille, charleston au hasard ; les robots font la mélodie
    if (b <= 1) {
      PART = 'drums';
      kick(at(0), 0.55); kick(at(2), 0.42);
      if (b === 1) { kick(at(3.5), 0.3); snare(at(3), 0.12); snare(at(3.5), 0.16); snare(at(3.75), 0.2); }
      for (let k = 0; k < 16; k++) if (rnd() < 0.7) hat(t0 + k * S16, 0.035 * (0.35 + 0.65 * rnd()));
      PART = 'bass';
      [0, 0, 12, 0, 0, 12, 0, 7].forEach((d, k) => bass(t0 + k * E8, E8 * 0.42, r + d, k % 2 ? 0.7 : 1));
    }
    // ----- génération 10 (mesures 2-3) : le rythme s'installe, l'arpège arrive
    if (b === 2 || b === 3) {
      PART = 'drums';
      kick(at(0), 0.5); kick(at(2), 0.45); if (b === 3) kick(at(2.5), 0.32);
      snare(at(1)); snare(at(3));
      if (b === 3) { snare(at(3.5), 0.12); snare(at(3.75), 0.16); }
      for (let k = 0; k < 8; k++) hat(t0 + k * E8, k % 2 ? 0.042 : 0.026);
      PART = 'bass';
      for (let k = 0; k < 8; k++) bass(t0 + k * E8, E8 * 0.6, r + (k % 2 ? 12 : 0), k % 2 ? 0.75 : 1);
      PART = 'arp';
      const tones = [...ch.tri, ch.tri[0] + 12], pat = [0, 1, 2, 3, 2, 1, 2, 3];
      for (let k = 0; k < 16; k++) arp(t0 + k * S16, tones[pat[k % 8]], k % 4 ? 0.6 : 0.85, k % 2 ? 0.25 : -0.25);
    }
    // ----- génération 80 (mesure 4) : coincés — tout tourne sur place (basse et arpège bloqués sur une note)
    if (b === 4) {
      PART = 'drums';
      for (let k = 0; k < 4; k++) kick(at(k), k ? 0.4 : 0.5);
      for (let k = 0; k < 16; k++) hat(t0 + k * S16, 0.03 * (k % 2 ? 0.5 : 1));
      snare(at(3.5), 0.1); snare(at(3.75), 0.14);
      PART = 'bass';
      for (let k = 0; k < 16; k++) bass(t0 + k * S16, S16 * 0.45, r, k % 4 ? 0.6 : 0.9);
      PART = 'arp';
      for (let k = 0; k < 16; k++) arp(t0 + k * S16, 79, k % 4 ? 0.5 : 0.75, k % 2 ? 0.2 : -0.2);
    }
    // ----- génération 91, mesure 5 : le ralenti — presque plus rien, une nappe et une note tenue (étouffées par le ralenti)
    if (b === 5) {
      PART = 'drums';
      kick(at(0), 0.55); kick(at(2), 0.3);
      PART = 'bass';
      bass(t0, BAR * 0.95, r, 0.8);
      PART = 'pad';
      pad(t0, BAR + 0.3, [57, 60, 64, 69]);
    }
    // ----- mesure 6 : il retombe pile sur le temps fort ; tout repart et ça monte
    if (b === 6) {
      PART = 'drums';
      kick(at(0), 0.55); crash(at(0), 0.07); for (let k = 1; k < 4; k++) kick(at(k), 0.45);
      for (let k = 0; k < 8; k++) hat(t0 + k * E8, k % 2 ? 0.04 : 0.025);
      for (let k = 0; k < 8; k++) snare(t0 + k * E8, 0.05 + 0.014 * k);
      PART = 'bass';
      for (let k = 0; k < 8; k++) bass(t0 + k * E8, E8 * 0.6, r, k % 2 ? 0.75 : 1);
      PART = 'arp';
      const tones = [...ch.tri, ch.tri[0] + 12];
      for (let k = 0; k < 16; k++) arp(t0 + k * S16, tones[k % 4], 0.5 + 0.3 * (k / 16), k % 2 ? 0.25 : -0.25);
      PART = 'drums';
      riser(at(2), 4 * BEAT, 0.07);
    }
    // ----- mesure 7 : roulement de caisse claire ; l'os est touché sur le 3e temps, puis silence jusqu'à l'explosion
    if (b === 7) {
      PART = 'drums';
      kick(at(0), 0.5); kick(at(1), 0.48);
      for (let k = 0; k < 8; k++) snare(t0 + k * S16, 0.12 + 0.02 * k);
      for (let k = 0; k < 4; k++) hat(t0 + k * E8, k % 2 ? 0.045 : 0.03);
      kick(at(2), 0.55); crash(at(2), 0.09);
      revCrash(at(4), 1.0, 0.07);
      PART = 'bass';
      for (let k = 0; k < 4; k++) bass(t0 + k * E8, E8 * 0.6, r, k % 2 ? 0.75 : 1);
      bass(at(2), BEAT * 0.9, r - 12, 0.9);
      PART = 'arp';
      const tones = [...ch.tri, ch.tri[0] + 12, ch.tri[1] + 12];
      for (let k = 0; k < 8; k++) arp(t0 + k * S16, tones[k % 5], 0.8, k % 2 ? 0.25 : -0.25);
    }
    // ----- génération 1000 (mesures 8-11) : tout le groupe, le thème
    if (b >= 8 && b <= 11) {
      PART = 'drums';
      for (let k = 0; k < 4; k++) kick(at(k), k % 2 ? 0.42 : 0.5);
      snare(at(1), 0.22); snare(at(3), 0.22);
      for (let k = 0; k < 16; k++) if (k % 4 !== 2) hat(t0 + k * S16, 0.03 * [1, 0.45, 0, 0.6][k % 4]);
      for (let k = 0; k < 4; k++) hat(at(k + 0.5), 0.038, 0.08, 0.28); // charleston ouvert à contretemps
      if (b === 8 || b === 11) crash(at(0), b === 8 ? 0.1 : 0.07);
      if (b === 10) for (let k = 0; k < 4; k++) snare(at(3 + k / 4), 0.1 + 0.035 * k);
      PART = 'bass';
      for (let k = 0; k < 8; k++) bass(t0 + k * E8, E8 * 0.7, r + (k % 2 ? 12 : 0) + (k === 6 ? 7 : 0), k % 2 ? 0.8 : 1);
      PART = 'arp';
      const tones = [...ch.tri, ch.tri[0] + 12, ch.tri[1] + 12], pat = [0, 1, 2, 3, 4, 3, 2, 1];
      for (let k = 0; k < 16; k++) arp(t0 + k * S16, tones[pat[k % 8]], k % 4 ? 0.55 : 0.8, k % 2 ? 0.3 : -0.3);
    }
    // ----- mesure 12 (la boucle) : on se pose sur do, tout s'éteint, les robots de la génération 1 se rallument
    if (b === 12) {
      PART = 'drums';
      kick(at(0), 0.55); crash(at(0), 0.09);
      PART = 'bass';
      bass(t0, BEAT * 1.6, r, 1);
      bass(at(3.5), E8 * 0.42, r - 5, 0.6); // la petite reprise vers la mesure 0
      PART = 'pad';
      pad(at(0.5), BAR - 0.5 * BEAT - 0.05, [60, 64, 67], 0.018);
    }
  }
  // le thème
  PART = 'lead';
  for (const [b, e, d, m] of THEME) lead(b * BAR + e * E8, d * E8 * 0.9, m, d >= 4 ? 0.9 : 1);
}

// ======================================================================
// LES BRUITAGES
// ======================================================================
// --- les voix ; p = facteur de ralenti (fréquences × p, durées ÷ p) ; c = l'événement (note, k…)
export const VOICE = {
  // le héros
  jump(p) { // le « bwip » : carrée qui monte vite
    const f = (t) => p * 250 * 2 ** (1.5 * (1 - Math.exp(-(t * p) / 0.045))), o = pulse(f, (t) => 0.25 + 0.2 * Math.min(1, (t * p) / 0.1)), lp = svfF(5200 * p, 0.7, 0);
    return [0.2 / p, (t) => { const x = t * p; return lp(o(t)) * 0.42 * Math.exp(-x / 0.065) * (x < 0.003 ? x / 0.003 : 1); }];
  },
  land(p) { // le « tchok » : un coup sourd et un peu de poussière
    const s = sine((t) => p * (55 + 110 * Math.exp(-(t * p) / 0.018))), n = svfF(1100 * p, 0.8, 0);
    return [0.22 / p, (t) => { const x = t * p; return Math.tanh(1.4 * (s(t) * 0.75 * Math.exp(-x / 0.055) + n(wn()) * 0.55 * Math.exp(-x / 0.03))) / 1.4; }];
  },
  // la foule
  cjump(p, c) { // petit « bip » qui monte d'une quarte jusqu'à la note du robot
    const f1 = mtof(c.note) * p, f0 = f1 * 0.75;
    const o = pulse((t) => f0 + (f1 - f0) * Math.min(1, (t * p) / 0.02), 0.25), lp = svfF(Math.min(9000, f1 * 4), 0.7, 0);
    return [0.13 / p, (t) => { const x = t * p; return lp(o(t)) * 0.3 * (x < 0.003 ? x / 0.003 : 1) * Math.exp(-x / 0.05); }];
  },
  cland(p) { // petit « tac » sourd
    const s = sine((t) => p * (110 + 160 * Math.exp(-(t * p) / 0.008))), n = svfF(2400 * p, 0.9, 1);
    return [0.09 / p, (t) => { const x = t * p; return s(t) * 0.45 * Math.exp(-x / 0.022) + n(wn()) * 0.3 * Math.exp(-x / 0.008); }];
  },
  cdie(p, c) { // le robot éclate en pixels : craquement 8 bits et petit « pew » qui tombe
    const k = c.k, nz = lfsr((t) => p * (6000 + 3000 * k) * Math.exp(-(t * p) / 0.1), true);
    const o = pulse((t) => p * (80 + (700 + 400 * k) * Math.exp(-(t * p) / 0.045)), 0.5), lp = svfF(4800 * p, 0.7, 0);
    return [0.32 / p, (t) => { const x = t * p; return nz(t) * 0.38 * Math.exp(-x / 0.035) + lp(o(t)) * 0.28 * Math.exp(-x / 0.08); }];
  },
  cstall(p, c) { // le robot s'éteint : une note qui tombe, un souffle
    const k = c.k, o = pulse((t) => p * (520 + 260 * k) * 0.25 ** Math.min(1, (t * p) / 0.32), 0.25), lp = svfF(2600, 0.7, 0), n = svfF(900, 0.7, 0);
    return [0.42 / p, (t) => { const x = t * p; return lp(o(t)) * 0.24 * Math.exp(-x / 0.16) * Math.min(1, x / 0.004) + n(wn()) * 0.18 * Math.exp(-x / 0.05); }];
  },
  mstall() { // toute une foule s'éteint d'un coup : un accord de notes qui tombent ensemble, un grand souffle
    const vs = [0, 4, 7, 12].map((d, i) => ({ o: pulse((t) => mtof(72 + d) * (1 + 0.004 * (i - 1.5)) * 0.2 ** Math.min(1, t / 0.5), 0.25), lp: svfF(2400, 0.7, 0) }));
    const n = svfF(700, 0.6, 0);
    return [0.7, (t) => { let s = 0; for (const v of vs) s += v.lp(v.o(t)); return s * 0.13 * Math.exp(-t / 0.24) * Math.min(1, t / 0.006) + n(wn()) * 0.3 * Math.exp(-t / 0.09); }];
  },
  cbonk(p) { // une tête cogne le plafond sans s'y piquer : bloc de bois creux
    const o = fm2((t) => p * (330 - 70 * Math.min(1, (t * p) / 0.06)), 1.41, (t) => 0.4 + 2.6 * Math.exp(-(t * p) / 0.025));
    return [0.3 / p, (t) => { const x = t * p; return o(t) * 0.5 * Math.exp(-x / 0.07); }];
  },
  chop(p, c) { // un robot arrivé saute de joie et retouche le sol : un tout petit « pip » sur la note de l'accord
    const s = sine(mtof(c.note));
    return [0.06, (t) => s(t) * 0.25 * Math.min(1, t / 0.002) * Math.exp(-t / 0.014)];
  },
  cbone(p, c) { // un robot arrive à l'os : une clochette (la note monte avec le nombre d'arrivées)
    const f = mtof(c.note), o = fm2(f, 3.5, (t) => 1.8 * Math.exp(-t / 0.04)), h = sine(f * 2);
    return [0.9, (t) => (o(t) * 0.22 + h(t) * 0.07 * Math.exp(-t / 0.08)) * Math.exp(-t / 0.24) * Math.min(1, t / 0.002)];
  },
  // l'interface
  tick(p, c) { // le compteur de générations défile : un petit déclic, plus aigu quand le nombre grandit
    const f = 1500 * 2 ** (Math.log10(c.n) / 3), s = sine(f), bp = svfF(f * 2.2, 1.2, 1);
    return [0.05, (t) => s(t) * 0.3 * Math.exp(-t / 0.012) + bp(wn()) * 0.18 * Math.exp(-t / 0.003)];
  },
  ding(p, c) { // le compteur s'arrête : une petite cloche sur la note de l'accord
    const f = mtof(c.note), o = fm2(f, 2, (t) => 1.1 * Math.exp(-t / 0.06));
    return [0.6, (t) => o(t) * 0.24 * Math.exp(-t / 0.2) * Math.min(1, t / 0.002)];
  },
  pop() { // une étiquette apparaît : une petite bulle qui monte
    const s = sine((t) => 620 + 900 * Math.min(1, t / 0.03));
    return [0.1, (t) => s(t) * 0.3 * Math.min(1, t / 0.002) * Math.exp(-t / 0.035)];
  },
  buzz(p, c) { // ✗ (TOO HIGH, TOO LOW) : deux bourdonnements graves (carrées désaccordées, adoucies)
    const k = c.low ? 0.75 : 1, a = pulse(98 * k, 0.5), b = pulse(104 * k, 0.5), lp = svfF(1300, 0.6, 0), hp = svfF(140, 0.7, 2);
    const gate = (t, t0, t1) => clamp(Math.min((t - t0) / 0.004, (t1 - t) / 0.004));
    return [0.34, (t) => Math.tanh(1.5 * hp(lp(a(t) + b(t))) * 0.6) / 1.5 * Math.max(gate(t, 0, 0.11), gate(t, 0.15, 0.3))];
  },
  chime() { // ✓ (JUST RIGHT) : deux notes claires qui montent (mi, la)
    const n1 = fm2(mtof(88), 2, (t) => 0.9 * Math.exp(-t / 0.08)), n2 = fm2(mtof(93), 2, (t) => 0.9 * Math.exp(-t / 0.08));
    const d = S16 / 2;
    return [1.0, (t) => n1(t) * 0.22 * Math.exp(-t / 0.3) + (t > d ? n2(t - d) * 0.24 * Math.exp(-(t - d) / 0.42) * Math.min(1, (t - d) / 0.003) : 0)];
  },
  jingle() { // FIRST ONE! : sol si ré sol en doubles croches, la dernière tenue, et des étincelles
    const notes = [79, 83, 86, 91], vs = notes.map((m, i) => ({ t0: i * S16, o: pulse((t) => mtof(m) * 2 ** ((t > 0.12 ? 16 * Math.sin(TAU * 6 * (t - 0.12)) : 0) / 1200), 0.25), lp: svfF(5500, 0.7, 0) }));
    const sp = svfF(9000, 1.5, 1);
    const L = BEAT * 2 - 0.02;
    return [L, (t) => {
      let s = 0;
      for (let i = 0; i < 4; i++) {
        const v = vs[i], x = t - v.t0;
        if (x < 0) continue;
        const end = i < 3 ? S16 * 0.85 : L - v.t0 - 0.05;
        s += v.lp(v.o(x)) * (x < end ? 0.8 + 0.2 * Math.exp(-x / 0.05) : Math.max(0, 1 - (x - end) / 0.05) * 0.8) * (i < 3 ? 1 : Math.exp(-Math.max(0, x - 0.3) / 0.6));
      }
      const spark = t > 3 * S16 ? sp(wn()) * (rnd() < 0.06 ? 1 : 0.1) * 0.5 * Math.exp(-(t - 3 * S16) / 0.35) : 0;
      return s * 0.22 + spark;
    }];
  },
  tada() { // le compte final (89 / 100) : deux cloches (sol, ré) qui sonnent ensemble
    const a = fm2(mtof(91), 2, (t) => 1.2 * Math.exp(-t / 0.07)), b = fm2(mtof(98), 2, (t) => 1.2 * Math.exp(-t / 0.07));
    return [1.3, (t) => (a(t) * 0.2 + b(t) * 0.16) * Math.exp(-t / 0.4) * Math.min(1, t / 0.002)];
  },
  whoosh() { // la caméra repart au départ
    const f = svf();
    return [1.1, (t) => { const x = t / 1.1; return f(wn(), 300 + 2400 * Math.sin(Math.PI * Math.min(1, x * 1.1)) ** 2, 1.2, 1) * 0.5 * Math.sin(Math.PI * x) ** 1.4; }];
  },
  powerDown() { // la génération 1000 s'efface : une note qui tombe de deux octaves, le filtre qui se ferme
    const o = pulse((t) => mtof(79) * 0.25 ** Math.min(1, t / 0.75), 0.25), f = svf();
    return [0.85, (t) => f(o(t), 3000 * 0.15 ** Math.min(1, t / 0.75), 0.8, 0) * 0.3 * Math.min(1, t / 0.01) * Math.min(1, (0.85 - t) / 0.12)];
  },
  bootUp() { // la génération 1 se rallume : do mi sol do mi en triples croches
    const notes = [72, 76, 79, 84, 88], step = S16 / 2;
    const vs = notes.map((m) => ({ o: pulse(mtof(m), 0.125), lp: svfF(6000, 0.7, 0) }));
    return [notes.length * step + 0.25, (t) => {
      let s = 0;
      vs.forEach((v, i) => { const x = t - i * step; if (x >= 0) s += v.lp(v.o(x)) * Math.exp(-x / (i === vs.length - 1 ? 0.12 : 0.04)); });
      return s * 0.2;
    }];
  },
  slowIn() { // le temps ralentit : une onde grave qui tombe, un souffle qui se ferme
    const s = sine((t) => 40 + 130 * Math.exp(-t / 0.18)), f = svf();
    return [0.7, (t) => s(t) * 0.5 * Math.exp(-t / 0.22) * Math.min(1, t / 0.01) + f(wn(), 2400 * Math.exp(-t / 0.15) + 200, 0.9, 0) * 0.25 * Math.exp(-t / 0.2)];
  },
  slowOut() { // le temps repart : un souffle qui monte jusqu'à la vitesse normale (posé pour finir à l'instant de sortie)
    const f = svf(), s = sine((t) => 50 + 120 * (t / 0.4) ** 2);
    return [0.42, (t) => { const x = t / 0.4; return (f(wn(), 300 + 3200 * x * x, 1.1, 1) * 0.4 + s(t) * 0.18) * (x < 1 ? x ** 2 : Math.max(0, 1 - (t - 0.4) / 0.02)); }];
  },
};
// niveau (dB) de chaque bruitage, réglé en mesurant chacun seul (make-clip --voices : fenêtre de 100 ms, pondération K,
// à gain final nul) : le saut du héros à -16 LUFS, son atterrissage -18 ; un robot de la foule : saut -23, atterrissage
// -27, pique -24, extinction -22 (un groupe de 10 sonne ~3 dB plus fort) ; la grande extinction -16, la clochette -24,
// le saut de joie -31 ;
// l'interface : ✗ -17, ✓ -16, FIRST ONE! -15, les déclics du compteur -27, sa cloche -21, la bulle -22…
export const SFX_DB = {
  jump: -5.0, land: -6.4, cjump: -8.2, cland: -9.5, cdie: -14.2, cstall: -8.2, mstall: -3.5, cbonk: -10.6, cbone: -10.6, chop: -6.7,
  tick: -7.2, ding: -5.8, pop: -4.0, buzz: -9.5, chime: -6.9, jingle: -4.5, tada: -5.0, whoosh: -10.9, powerDown: -13.2,
  bootUp: -3.5, slowIn: -11.7, slowOut: -7.9,
};
// combien chaque bruitage fait s'effacer la musique (1 = complètement) ; la foule, presque continue, pas du tout
const KEY_OF = { jump: 0.6, land: 0.25, mstall: 1, buzz: 1, chime: 1, jingle: 1, tada: 1, pop: 0.6, ding: 0.6, tick: 0.3,
  whoosh: 0.4, powerDown: 0.6, bootUp: 0.8, slowIn: 0.8, slowOut: 0.6 };
// la foule de chaque génération, par rapport à ses propres réglages (dB) : au ralenti, le héros passe devant
const CROWD_DB = { gen1: -1, gen10: -1, gen80: -3, gen91: -6, gen1000: 0, loop: -1 };

// ---------- la liste des bruitages ----------
// position à l'écran (pour placer le son à gauche ou à droite) : le point (cx, cy) du monde est au centre
const panOf = (seg, u, x) => { const cam = seg.cam(u); return clamp(((x - cam.cx) * cam.z) / 540, -1, 1) * 0.55; };
// regroupe les événements de la foule : un groupe = tous ceux qui tombent moins de « win » après le premier
function groups(list, win) {
  const out = [];
  for (const c of list) {
    const g = out[out.length - 1];
    if (g && c.T - g.T < win) g.items.push(c); else out.push({ T: c.T, items: [c] });
  }
  return out;
}
// le numéro affiché par la pastille GEN (copie de index.html)
const ROLL = { gen10: 0.35, gen80: 0.6, gen91: 0.4, gen1000: 0.7, loop: 0.8 };
const ROLL_END = { gen10: 0.35, gen80: 0.6, gen91: 0.4, gen1000: 0.7, loop: 1.15 };
function genShown(seg, u) {
  const i = C.SEG.indexOf(seg), prev = i > 0 ? C.SEG[i - 1] : C.SEG[C.SEG.length - 1];
  const roll = ROLL[seg.id];
  if (!roll || u >= roll + 0.4) return seg.gen;
  if (seg.id === 'loop' && u < 0.35) return prev.gen;
  const k = smooth((u - (seg.id === 'loop' ? 0.35 : 0)) / roll);
  return Math.max(1, Math.round(Math.exp(lerp(Math.log(prev.gen), Math.log(seg.gen), k))));
}

function cues() {
  const list = [];
  // les événements des courses (clip.js), plus les 0,3 premières secondes de la génération 1 jouées en fin de boucle
  const ev = C.cues().map((c) => ({ ...c, segO: SEG[c.seg] }));
  const L = SEG.loop, R1 = C.runs[1];
  for (const e of C.events(R1)) {
    if (!(e.s > 0 && e.s < C.S0)) continue;
    const u = C.uOf(L, e.s), st = C.state(R1, e.i, e.s);
    ev.push({ T: L.t0 + u, seg: 'loop', segO: L, gen: 1, i: e.i, type: e.type, x: st.x, y: st.y, hero: false, v: 1, hit: R1.agents[e.i].hit });
  }
  ev.sort((a, b) => a.T - b.T);
  const at = (c) => ({ pan: panOf(c.segO, c.T - c.segO.t0, c.x), p: clamp(c.v ** 0.33, 0.45, 1) });
  // le héros : chaque événement a son son
  for (const c of ev.filter((c) => c.hero)) {
    if (c.type === 'jump' || c.type === 'land') list.push({ T: c.T, type: c.type, part: 'game', ...at(c), seg: c.seg });
  }
  // la foule : regroupée par génération et par genre
  const WIN = { jump: 0.03, land: 0.04, die: 0.025, stall: 0.05, bonk: 0.05, bone: 0.03 };
  const GK = { jump: 0.15, land: 0.15, die: 0.15, stall: 0.25, bonk: 0.2, bone: 0.15 }; // gain du groupe : 1 + GK·log2(n)
  const VO = { jump: 'cjump', land: 'cland', die: 'cdie', stall: 'cstall', bonk: 'cbonk', bone: 'cbone' };
  let boneCount = 0;
  for (const segId of ['gen1', 'gen10', 'gen80', 'gen91', 'gen1000', 'loop']) {
    for (const type of Object.keys(WIN)) {
      const items = ev.filter((c) => c.seg === segId && c.type === type && !c.hero);
      for (const g of groups(items, WIN[type])) {
        const n = g.items.length, c0 = g.items[0];
        const x = g.items.reduce((s, c) => s + c.x, 0) / n;
        const { p } = at(c0), pan = panOf(c0.segO, g.T - c0.segO.t0, x);
        const gain = Math.min(2.2, 1 + GK[type] * Math.log2(n)) * 10 ** (CROWD_DB[segId] / 20);
        const cue = { T: g.T, type: VO[type], part: 'crowd', p, pan, gain, n, seg: segId };
        if (type === 'jump') cue.note = chordAt(g.T).pent[c0.i % 5];
        if (type === 'die' || type === 'stall') cue.k = rnd();
        if (type === 'stall' && n >= 12) { cue.type = 'mstall'; cue.gain = 10 ** (CROWD_DB[segId] / 20); } // déjà une foule
        if (type === 'bone') { // la cascade de clochettes : un pas de plus dans la gamme de sol à chaque groupe
          const G = [79, 81, 83, 86, 88, 91, 93, 95, 98, 100, 103];
          cue.note = G[Math.min(G.length - 1, Math.floor((boneCount / 89) * G.length))];
          boneCount += n;
        }
        list.push(cue);
      }
    }
  }
  // les sauts de joie des robots arrivés : index.html les fait retomber à côté de l'os puis sauter sur place
  // (|sin((g − chute) × 7,5 + 0,9 i)| × 6 px) ; un « pip » à chaque fois qu'ils retouchent le sol, tant qu'on les voit
  const R1k = C.runs[1000], G1k = SEG.gen1000, sEnd = G1k.warp(G1k.t1 - G1k.t0), hops = [];
  R1k.agents.forEach((a, i) => {
    if (!a.done) return;
    const endS = a.end / 60, st = C.state(R1k, i, endS + 0.5);
    const fallT = Math.sqrt(Math.max(0, (2 * (S.FLOOR[2] - st.y)) / S.G));
    const gs = [fallT];
    for (let k = 0; k < 80; k++) { const g = fallT + (k * Math.PI - i * 0.9) / 7.5; if (g > fallT + 0.15 && g < fallT + 4) gs.push(g); }
    for (const g of gs) {
      const s = endS + g, u = C.uOf(G1k, s);
      let T, segO, fade = 1;
      if (u !== null && G1k.t0 + u < G1k.t1) { T = G1k.t0 + u; segO = G1k; }
      else { // la boucle : la génération 1000 continue en temps réel pendant qu'elle s'efface (s = fin + u)
        const uL = s - sEnd;
        if (uL < 0 || uL > 0.6) continue;
        T = SEG.loop.t0 + uL; segO = SEG.loop; fade = 1 - smooth((uL - 0.2) / 0.45);
      }
      hops.push({ T, i, x: st.x, segO, seg: segO.id, land: g === fallT, fade });
    }
  });
  hops.sort((a, b) => a.T - b.T);
  for (const land of [true, false]) {
    for (const g of groups(hops.filter((h) => h.land === land), 0.03)) {
      const n = g.items.length, c0 = g.items[0], x = g.items.reduce((s, c) => s + c.x, 0) / n;
      const fade = g.items.reduce((s, c) => s + c.fade, 0) / n;
      list.push({ T: g.T, type: land ? 'cland' : 'chop', part: 'crowd', p: 1, pan: panOf(c0.segO, g.T - c0.segO.t0, x),
        gain: Math.min(2.2, 1 + 0.15 * Math.log2(n)) * fade * 10 ** (CROWD_DB[c0.seg] / 20), n, seg: c0.seg, note: chordAt(g.T).pent[c0.i % 5] + 12 });
    }
  }
  // ---------- l'interface ----------
  const ui = (T, type, extra = {}) => list.push({ T, type, part: 'ui', p: 1, pan: 0, ...extra });
  // l'objectif (GOAL) apparaît sur le 1er temps de la mesure 1
  ui(SEG.gen1.t0 + C.BAR, 'pop');
  // les verdicts : au moment où l'image les fait apparaître (mêmes instants que index.html)
  ui(SEG.gen10.t0 + C.uOf(SEG.gen10, 3.02), 'buzz');
  ui(SEG.gen80.t0 + C.uOf(SEG.gen80, 3.30), 'buzz', { low: true });
  ui(SEG.gen91.t0 + C.uOf(SEG.gen91, 3.86), 'chime');
  ui(SEG.gen91.t0 + C.uOf(SEG.gen91, 6.95), 'jingle');
  const bones = C.events(C.runs[1000]).filter((e) => e.type === 'bone').map((e) => e.s);
  ui(SEG.gen1000.t0 + C.uOf(SEG.gen1000, bones[bones.length - 1]) + 0.12, 'tada');
  // le compteur de générations : un déclic à chaque image où le numéro change (30 images/s), une cloche quand il s'arrête
  for (const seg of C.SEG) {
    if (!ROLL[seg.id]) continue;
    let prev = genShown(seg, 0);
    for (let f = 1; f / 30 <= ROLL_END[seg.id] + 0.05; f++) {
      const u = f / 30, n = genShown(seg, u);
      if (n !== prev) ui(seg.t0 + u, 'tick', { n });
      prev = n;
    }
    // (la cloche sonne la quinte de l'accord en cours, ou le do aigu quand on revient à la génération 1)
    ui(seg.t0 + ROLL_END[seg.id], 'ding', { note: seg.id === 'loop' ? 96 : chordAt(seg.t0 + ROLL_END[seg.id]).tri[2] + 24 });
  }
  // la boucle : la caméra repart, la génération 1000 s'éteint, la génération 1 se rallume
  ui(SEG.loop.t0 + 0.2, 'whoosh');
  ui(SEG.loop.t0 + 0.3, 'powerDown');
  ui(SEG.loop.t0 + 2 * BEAT, 'bootUp');
  // le badge SLOW-MO (vitesse sous 0,6) : entrée et sortie
  const G91 = SEG.gen91;
  let slow = false;
  for (let u = 0; u <= G91.t1 - G91.t0; u += 0.001) {
    const v = C.speedAt(G91, u), now = v < 0.6;
    if (now && !slow) ui(G91.t0 + u, 'slowIn');
    if (!now && slow) ui(G91.t0 + u - 0.4, 'slowOut'); // le souffle finit à l'instant de sortie
    slow = now;
  }
  return list.sort((a, b) => a.T - b.T);
}

function sfx() {
  const list = cues();
  for (const c of list) {
    PART = c.part;
    const [len, gen] = VOICE[c.type](c.p, c);
    const gain = (c.gain ?? 1) * 10 ** (SFX_DB[c.type] / 20);
    const dest = c.part === 'crowd' ? CROWD : GAME;
    const echo = c.type === 'chime' || c.type === 'jingle' || c.type === 'cbone' || c.type === 'tada' ? 0.3 : 0;
    play(dest, c.T, len, gen, { pan: c.pan, gain, room: c.part === 'ui' ? 0.12 : 0.22, echo, key: KEY_OF[c.type] ?? 0 });
  }
  return list;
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

// ---------- la vitesse du temps à chaque instant (1 = normal, < 1 ralenti) ----------
// (la mesure de la boucle n'est pas un ralenti : la génération 1000 y continue en temps réel pendant qu'elle s'efface)
function speedCurve() {
  const M = Math.round(DUR * 1000), v = new Float32Array(M);
  for (let k = 0; k < M; k++) { const { seg, u } = C.segAt(k / 1000); v[k] = seg.id === 'loop' ? 1 : C.speedAt(seg, u); }
  return (i) => v[Math.min(M - 1, Math.floor((i / SR) * 1000))];
}

// le ralenti étouffe la musique : passe-bas qui suit la vitesse (≈ 600 Hz au plus lent), et ~5 dB de moins
const slowMix = (v) => (v < 0 ? 0 : smooth((v - 0.12) / (0.9 - 0.12)));
function slowFilter(m, spd) {
  const fl = svf(), fr = svf(), ol = new Float32Array(N), or = new Float32Array(N);
  let w = 1;
  const a = 1 - Math.exp(-1 / (0.03 * SR)); // lissage 30 ms
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    w += (slowMix(spd(i)) - w) * a;
    const fc = 600 * (18000 / 600) ** w, g = 10 ** ((-5 * (1 - w)) / 20);
    const l = fl(m.l[i], fc, 0.75, 0) * g, r = fr(m.r[i], fc, 0.75, 0) * g;
    if (pass) { ol[i] = l; or[i] = r; }
  }
  m.l.set(ol); m.r.set(or);
}

// la musique s'efface sous le héros et l'interface (enveloppe : attaque 4 ms, retour 150 ms) ; pas sous la foule : cent
// robots font du bruit presque sans arrêt, elle serait baissée en permanence (elle est déjà réglée ~5 dB sous eux)
const DUCK_DB = 7;
function duck(m, g) {
  const A = Math.exp(-1 / (0.004 * SR)), Rl = Math.exp(-1 / (0.15 * SR)), E0 = 0.08; // au-delà de E0, baissée de tout DUCK_DB
  const env = new Float32Array(N);
  let e = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    const x = Math.max(Math.abs(g.l[i]), Math.abs(g.r[i]));
    e = x > e ? x + (e - x) * A : x + (e - x) * Rl;
    if (pass) env[i] = e;
  }
  for (let i = 0; i < N; i++) { const k = 10 ** ((-DUCK_DB * Math.min(1, env[i] / E0)) / 20); m.l[i] *= k; m.r[i] *= k; }
}

// ---------- tout assembler ----------
export const INFO = {};
export function renderMusic() {
  music();
  INFO.cues = sfx();
  // la musique : écho à la croche pointée, petite salle
  const echo = pingpong(FX.mEcho, 0.75 * BEAT, 0.34, 3000);
  const room = freeverb(FX.mRoom, { size: 0.8, fb: 0.78, damp: 0.45, pre: 0.01 });
  for (let i = 0; i < N; i++) { MUS.l[i] += echo.l[i] + room.l[i]; MUS.r[i] += echo.r[i] + room.r[i]; }
  filterBus(MUS, 35, 12000);
  slowFilter(MUS, speedCurve());
  // le jeu : une petite pièce, un écho à la double croche pour les cloches
  const gRoom = freeverb(FX.gRoom, { size: 0.6, fb: 0.7, damp: 0.45, pre: 0.006, wet: 2 });
  const gEcho = pingpong(FX.gEcho, S16, 0.3, 4500);
  for (let i = 0; i < N; i++) { GAME.l[i] += gRoom.l[i] + gEcho.l[i]; GAME.r[i] += gRoom.r[i] + gEcho.r[i]; }
  // la foule : la même pièce, son propre écho (ses retours restent dans sa piste : ils ne font pas s'effacer la musique)
  const cRoom = freeverb(FX.cRoom, { size: 0.6, fb: 0.7, damp: 0.45, pre: 0.006, wet: 2 });
  const cEcho = pingpong(FX.cEcho, S16, 0.3, 4500);
  for (let i = 0; i < N; i++) { CROWD.l[i] += cRoom.l[i] + cEcho.l[i]; CROWD.r[i] += cRoom.r[i] + cEcho.r[i]; }
  filterBus(GAME, 30, 0);
  filterBus(CROWD, 170, 0); // les petits coups sourds de cent robots brouilleraient le grave : la foule reste au-dessus de la basse
  duck(MUS, KEY);
  // SOLO=music ou SOLO=sfx : n'écrire qu'une moitié du mélange, une fois l'effacement appliqué (pour le mesurer)
  const solo = process.env.SOLO, km = solo === 'sfx' ? 0 : 1, ks = solo === 'music' ? 0 : 1;
  const mix = bus();
  for (let i = 0; i < N; i++) { mix.l[i] = km * MUS.l[i] + ks * (GAME.l[i] + CROWD.l[i]); mix.r[i] = km * MUS.r[i] + ks * (GAME.r[i] + CROWD.r[i]); }
  filterBus(mix, 20, 0);
  return mix;
}

// limiteur à anticipation, en boucle : aucune crête au-dessus de « ceil », gain lissé, raccord 25 → 0 sans saute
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
  const out = { l: new Float32Array(N), r: new Float32Array(N), red: new Float32Array(N), gr: 0, grTime: 0 };
  let acc = 0; for (let k = N - A; k < N; k++) acc += env[k];
  for (let i = 0; i < N; i++) {
    acc += env[i] - env[wrap(i - A)];
    const gg = (acc / A) * g;
    out.l[i] = mix.l[i] * gg; out.r[i] = mix.r[i] * gg;
    const red = (out.red[i] = -20 * Math.log10(acc / A)); // réduction du limiteur (dB)
    if (red > out.gr) out.gr = red;
    if (red > 1) out.grTime += 1 / SR;
  }
  return out;
}

// pour régler les niveaux : chaque voix seule, rendue à vitesse normale (make-clip --voices)
export function renderVoice(type, extra = {}) {
  const c = { note: 84, k: 0.5, n: 100, ...extra };
  const [len, gen] = VOICE[type](1, c);
  const n = Math.round(len * SR), out = new Float32Array(n);
  for (let k = 0; k < n; k++) out[k] = gen(k / SR);
  return out;
}
