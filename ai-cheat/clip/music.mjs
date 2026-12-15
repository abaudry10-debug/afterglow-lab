// La bande-son du clip « It's going in circles. And it's winning. », écrite en code (aucun fichier son).
// Même moteur que le clip game feel (game-juice/clip/music.mjs) : mêmes instruments, mêmes effets, même limiteur.
//  - Les bruitages viennent des vraies courses montrées (plan.js, les mêmes que l'image) : chaque pièce sonne à
//    l'instant où la voiture la touche à l'écran, chaque arrivée, chaque accident. Les pièces jouent des notes (la
//    gamme pentatonique de ré mineur), dans l'ordre du circuit : le rond-point monte d'une note par pièce, dans le sens
//    où la voiture tourne, et la boucle devient un arpège qui ne s'arrête pas ; la ligne d'arrivée finit la gamme.
//  - La musique (96 à la noire, Dm9 G13 | B♭maj9 Am7, ré dorien) : complète pendant l'accroche ; la bande s'arrête
//    pendant le rembobinage ; elle se reconstruit avec l'entraînement (une partie de plus par génération) ; le disque
//    accroche sur « Wait… what? » et tout se tait : on n'entend plus que les deux voitures qui tournent ; elle repart
//    sur la génération 400 (le jackpot : les pièces de 65 voitures) ; plus sobre pour la correction ; et une petite
//    phrase qui retombe sur le premier temps de l'accroche.
// Rendu en boucle : ce qui dépasse 27,5 s revient au début (queues d'écho comprises), le clip boucle sans coupure.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const S = require('../sim.js');
const PL = require('../plan.js');
const D = JSON.parse(readFileSync(new URL('../trained.json', import.meta.url), 'utf8'));
export const RUN = PL.setup(D);

export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const BEAT = PL.BEAT; // 0,625 s
const S16 = BEAT / 4;
const E8 = BEAT / 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// hasard reproductible : le même son à chaque rendu
let seed = 20261216;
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
const GAME = bus(); // les gros bruitages du jeu (la musique s'efface sous eux)
const COIN = bus(); // les pièces : trop nombreuses pour baisser la musique à chacune
const UI = bus(); // l'interface (clavier, notes, bips, souffles)
const FX = { mEcho: bus(), mRoom: bus(), gRoom: bus(), gEcho: bus() };
// pour vérifier l'équilibre sans écouter : MUTE=music node …  (parties : drums bass keys arp lead | game coin ui)
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
let PART = 'drums';
let BARG = 1; // le gain du temps en cours (la musique seulement)
// l'équilibre de chaque partie (dB) : celui du clip game feel (mêmes instruments, voicings de même hauteur) ;
// toute la musique 5 dB plus bas (règle « Son » : bien en dessous du jeu ; ici les pièces sonnent sans arrêt)
const LEVEL = { drums: -4.7, bass: -9.6, keys: -3.9, arp: 5.5, lead: 2.3, game: 0, coin: 0, ui: 0 };
const MUSIC_DB = -5;
const GROUP = { drums: 'music', bass: 'music', keys: 'music', arp: 'music', lead: 'music', game: 'sfx', coin: 'sfx', ui: 'sfx' };

// écrit une voix (générateur mono appelé une fois par échantillon, dans l'ordre) dans une piste
function play(dest, t0, len, gen, o = {}) {
  if (MUTE.has(PART) || MUTE.has(GROUP[PART])) return;
  const { pan = 0, echo = 0, room = 0, dry = 1 } = o, gain = (o.gain ?? 1) * 10 ** ((LEVEL[PART] ?? 0) / 20) * (dest === MUS ? BARG * 10 ** (MUSIC_DB / 20) : 1);
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  const fo = Math.min(240, n >> 1);
  const isMus = dest === MUS, E = isMus ? FX.mEcho : FX.gEcho, Rm = isMus ? FX.mRoom : FX.gRoom;
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo; // ni clic d'attaque, ni clic de fin
    const j = wrap(i0 + k), l = s * gl, r = s * gr;
    if (dry) { dest.l[j] += l * dry; dest.r[j] += r * dry; }
    if (echo) { E.l[j] += l * echo; E.r[j] += r * echo; }
    if (room) { Rm.l[j] += l * room; Rm.r[j] += r * room; }
  }
}

// ---------- oscillateurs (repris du clip game feel) ----------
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
function fm2(fc, ratio, index) { // deux opérateurs ; fc peut varier dans le temps
  const F = fnOf(fc); let pc = rnd(), pm = 0;
  return (t) => {
    const f = F(t), v = Math.sin(TAU * pc + index(t) * Math.sin(TAU * pm));
    pc += f / SR; pm += (f * ratio) / SR; if (pc >= 1) pc -= 1; if (pm >= 1) pm -= 1;
    return v;
  };
}

// ======================================================================
// LA MUSIQUE
// ======================================================================
// ré dorien : Dm9 → G13 | B♭maj9 → Am7, un accord par demi-mesure ; la basse ré sol si♭ la ; les voicings bougent d'une
// note à la fois (ou d'un degré). 44 temps = 22 demi-mesures : la boucle finit sur G13 et retombe sur Dm9 (l'accroche).
const CH = {
  Dm: { root: 38, v: [53, 57, 60, 64] }, // Dm9 : fa la do mi, ré à la basse
  G: { root: 43, v: [53, 57, 59, 64] }, // G13 : fa la si mi, sol à la basse
  Bb: { root: 46, v: [53, 57, 60, 62] }, // B♭maj9 : fa la do ré, si♭ à la basse
  Am: { root: 45, v: [52, 55, 57, 60] }, // Am7 : mi sol la do, la à la basse
};
const PROG = ['Dm', 'G', 'Bb', 'Am'];
const chordAt = (b) => CH[PROG[Math.floor(b / 2) % 4]];
// ce qui joue à chaque temps (0-43), scène par scène (plan.js : P.SEG)
const ALL = ['keys', 'bass', 'hats', 'kick', 'snare', 'arp'];
function layers(b) {
  if (b <= 4) return ALL; // l'accroche
  if (b === 5) return []; // le rembobinage : la bande s'arrête
  if (b <= 7) return ['keys', 'bass']; // reward.js s'écrit
  if (b === 8) return ['keys', 'bass', 'hats']; // « Score more → win. »
  if (b <= 10) return ['keys', 'bass', 'hats']; // génération 1
  if (b <= 12) return ['keys', 'bass', 'hats', 'kick']; // génération 40
  if (b <= 14) return ['keys', 'bass', 'hats', 'kick', 'snare']; // génération 200
  if (b === 15) return ALL; // génération 203…
  if (b <= 17) return []; // « Wait… what? » : tout se tait
  if (b <= 20) return ALL; // génération 400 : le jackpot
  if (b <= 27) return ['keys', 'bass', 'hats', 'kick']; // pourquoi : les pièces mènent
  if (b <= 32) return ALL; // la dernière seconde, l'arrivée
  if (b <= 34) return ['keys']; // la correction s'écrit
  if (b <= 36) return ['keys', 'bass', 'hats', 'kick']; // la nouvelle génération
  if (b <= 38) return ['keys', 'bass', 'hats', 'kick', 'snare'];
  return ALL; // la fin
}
const has = (b, part) => layers(((b % 44) + 44) % 44).includes(part);
// le gain de chaque temps (dB) : l'accroche et le jackpot un peu au-dessus, l'écriture du code et la révélation en dessous
function beatDb(b) {
  if (b <= 4) return 1;
  if (b <= 8) return -2.5;
  if (b <= 14) return -1;
  if (b >= 18 && b <= 20) return 0;
  if (b >= 21 && b <= 27) return -1.5;
  if (b >= 33 && b <= 34) return -3;
  if (b >= 35 && b <= 38) return -0.5;
  return 0;
}
// les coups de cymbale : la prise de tête, le retour du jackpot, l'arrivée à la dernière seconde
const CRASH_AT = [1, 18, 32];

// batterie lo-fi
function kick(t0, { gain = 0.38, f0 = 120, f1 = 46 } = {}) {
  const s = sine((t) => f1 + (f0 - f1) * Math.exp(-t / 0.03));
  play(MUS, t0, 0.5, (t) => Math.tanh(1.5 * (s(t) * Math.exp(-t / 0.16) + (t < 0.003 ? 0.1 * wn() * (1 - t / 0.003) : 0))) / 1.2, { gain });
}
function snare(t0, { gain = 0.2, pan = 0 } = {}) {
  const f = svfF(1700, 0.7, 1), s = sine((t) => 185 * (1 + 0.25 * Math.exp(-t / 0.01)));
  play(MUS, t0, 0.45, (t) => f(wn()) * 2.4 * Math.exp(-t / 0.075) + 0.5 * s(t) * Math.exp(-t / 0.045), { gain, pan, room: 0.6 });
}
function hat(t0, { gain = 0.045, td = 0.02, pan = 0.15 } = {}) {
  const f = svfF(7800, 0.7, 2);
  play(MUS, t0, td * 7, (t) => f(wn()) * Math.exp(-t / td), { gain, pan });
}
function crash(t0, { gain = 0.07 } = {}) { // la cymbale : bruit très aigu, longue queue
  const hp = svfF(5200, 0.7, 2), bp = svfF(8800, 0.9, 1), air = svfF(11000, 0.7, 0);
  play(MUS, t0, 1.6, (t) => air(hp(wn()) * 0.8 + bp(wn()) * 0.5) * Math.exp(-t / 0.5) * Math.min(1, t / 0.0015), { gain, pan: -0.2, room: 0.5 });
}
// piano électrique (FM : la porteuse et son modulateur au même rapport, la « dent » au départ ; deux voix un peu désaccordées)
function ep(m, len, { vel = 1 } = {}) {
  const f = mtof(m), voices = [-4, 4].map((c) => {
    const fc = f * 2 ** (c / 1200);
    return { o: fm2(fc, 1, (t) => 0.3 + 1.6 * vel * Math.exp(-t / 0.25)), tine: fm2(fc * 2, 7, (t) => 1.2 * Math.exp(-t / 0.012)) };
  });
  const lp = svfF(Math.min(9000, 2200 + f * 3), 0.6, 0);
  return (t) => {
    let s = 0;
    for (const v of voices) s += v.o(t) + 0.18 * v.tine(t) * Math.exp(-t / 0.05);
    const env = Math.exp(-t / 1.4) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.18));
    return lp(s * 0.5 * env * vel);
  };
}
function bassNote(t0, len, m, vel = 1) {
  const f = mtof(m), s = sine(f), tr = tri4(f), lp = svfF(700, 0.7, 0);
  play(MUS, t0, len + 0.12, (t) => {
    const env = (t < 0.006 ? t / 0.006 : 1) * Math.exp(-t / 0.9) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.1));
    return lp(Math.tanh(1.6 * (s(t) + 0.22 * tr(t)))) * env * vel;
  }, { gain: 0.32 });
}

function music() {
  const swing = 0.14 * S16;
  for (let b = 0; b < 44; b++) {
    const t = b * BEAT, L = layers(b), bar = Math.floor(b / 4), q = b % 4;
    BARG = 10 ** (beatDb(b) / 20);
    // --- batterie : grosse caisse 1 et 3 (+ une note fantôme), caisse claire 2 et 4, charleston en doubles croches balancées
    PART = 'drums';
    if (L.includes('kick')) {
      if (q === 0 || q === 2) kick(t);
      if (q === (bar % 2 ? 1 : 2)) kick(t + (bar % 2 ? 0.5 : 0.75) * BEAT, { gain: 0.27 });
    }
    if (L.includes('snare') && (q === 1 || q === 3)) snare(t);
    if (L.includes('hats')) for (let k = 0; k < 4; k++) hat(t + k * S16 + (k % 2 ? swing : 0), { gain: 0.045 * [1, 0.35, 0.65, 0.4][k], pan: 0.18 });
    if (CRASH_AT.includes(b)) { crash(t); if (!L.includes('kick') || q % 2) kick(t); }
    // la relance avant l'accroche (la boucle) et avant « tout ensemble » de la fin
    if (b === 43 || b === 38) [1, 2, 3].forEach((k, i) => snare(t + k * S16 + (k % 2 ? swing : 0), { gain: 0.05 + 0.03 * i, pan: -0.1 }));
    if (q % 2) continue;
    // --- basse et piano : un accord par demi-mesure (temps pairs)
    const c = chordAt(b);
    PART = 'bass';
    if (L.includes('bass')) { bassNote(t, 1.35 * BEAT, c.root); if (has(b + 1, 'bass')) bassNote(t + 1.5 * BEAT, 0.4 * BEAT, c.root + 12, 0.7); }
    PART = 'keys';
    if (L.includes('keys')) c.v.forEach((m, i) => {
      play(MUS, t + i * 0.009, 1.5 * BEAT, ep(m, 1.35 * BEAT, { vel: 0.9 }), { gain: 0.11, pan: (i - 1.5) * 0.18, room: 0.35 });
      if (has(b + 1, 'keys')) play(MUS, t + 1.5 * BEAT + i * 0.006, 0.7 * BEAT, ep(m, 0.38 * BEAT, { vel: 0.55 }), { gain: 0.11, pan: (i - 1.5) * 0.18, room: 0.35 });
    });
    // --- arpège discret (onde carrée fine, écho ping-pong à la croche pointée)
    PART = 'arp';
    [0, 1, 2, 3, 2, 1, 2, 3].forEach((ix, k) => {
      if (!has(b + (k >> 2), 'arp')) return;
      const m = c.v[ix] + 12, o = pulse(mtof(m), 0.25), lp = svfF(3200, 0.7, 0);
      play(MUS, t + k * S16 + (k % 2 ? swing : 0), S16 * 0.9, (x) => lp(o(x)) * Math.exp(-x / 0.07), { gain: 0.035 * (k % 2 ? 0.7 : 1), pan: k % 2 ? 0.3 : -0.3, echo: 0.5 });
    });
  }
  BARG = 1;
  // --- la petite phrase de fin (temps 40-43) : elle monte sur Dm9, redescend sur G13 et se pose sur le ré du premier
  //     temps de l'accroche (la boucle)
  PART = 'lead';
  const t9 = 40 * BEAT;
  const phrase = [[0, 1, 81], [1, 1, 84], [2, 2, 86], [4, 1, 88], [5, 1, 86], [6, 1, 83], [7, 1, 81], [8, 3, 74]];
  for (const [k, l, m] of phrase) {
    const f = mtof(m), o = pulse((t) => f * 2 ** ((t > 0.12 ? 9 * Math.sin(TAU * 5.5 * t) : 0) / 1200), 0.125), lp = svfF(2600, 0.7, 0);
    const len = l * E8 * 0.85;
    play(MUS, t9 + k * E8, len + 0.1, (t) => lp(o(t)) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.08)) * (0.75 + 0.25 * Math.exp(-t / 0.1)), { gain: 0.08, echo: 0.6, room: 0.2 });
  }
}

// ======================================================================
// LES BRUITAGES
// ======================================================================
// la note de chaque pièce : la gamme pentatonique de ré mineur, dans l'ordre où le circuit les présente (route du
// départ, rond-point dans le sens où les voitures tournent, route de l'arrivée)
const PENTA = [67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91, 93, 96];
const ORDER = [0, 1, 2, 3, 8, 7, 6, 5, 4]; // puis 9 → 15
export const PITCH = {};
ORDER.forEach((i, k) => (PITCH[i] = PENTA[k]));
for (let i = 9; i < S.NCOIN; i++) PITCH[i] = PENTA[i - 3]; // 81 → 96 : après le rond-point, la gamme reprend au la
const panOf = (x) => clamp((x - 160) / 140, -1, 1) * 0.45; // le son suit la voiture (gauche, droite)

function cues() {
  const list = [];
  const push = (c) => list.push({ g: 0, pan: 0, ...c });
  const at = (seg, t) => PL.clipTimeOf(RUN, seg, t);
  // plusieurs événements presque ensemble (100 voitures) : un seul son par fenêtre, un peu plus fort s'ils sont nombreux
  // (jusqu'à +3 dB ; pas pour les nuées de pièces, déjà serrées)
  const thin = (evs, win, extra = {}, boost = true) => {
    evs.sort((a, b) => a.T - b.T);
    const out = [];
    for (const e of evs) {
      const last = out[out.length - 1];
      if (last && e.T - last.T < win) { last.n++; continue; }
      out.push({ ...e, n: 1 });
    }
    for (const e of out) push({ ...e, ...extra, g: (extra.g ?? e.g ?? 0) + (boost ? Math.min(3, 1.5 * Math.log2(e.n)) : 0) });
  };
  const coinsOf = (R, seg, from = 0, to = Infinity) => R.ev.filter((e) => e.type === 'coin').map((e) => ({ e, T: at(seg, e.t) }))
    .filter((x) => x.T !== null && x.T - seg.t0 >= from && x.T - seg.t0 <= to)
    .map(({ e, T }) => ({ T, type: 'coin', m: PITCH[e.i], pan: panOf(S.COINS[e.i].x) }));
  const endsOf = (runs, seg, cause) => runs.filter((R) => R.cause === cause).map((R) => ({ T: at(seg, R.end) })).filter((x) => x.T !== null);

  // --- l'accroche : les pièces de la voiture dorée, la prise de tête (la 2e ligne du titre, la couronne)
  { const seg = PL.seg('hook');
    for (const c of coinsOf(RUN.race[0], seg)) push(c);
    push({ T: seg.t0 + PL.HOOK.lead, type: 'lead' }); }
  // --- le rembobinage, le départ, reward.js qui s'écrit
  { const seg = PL.seg('setup');
    push({ T: seg.t0, type: 'rewind' });
    push({ T: seg.t0 + PL.REWIND, type: 'start' });
    PL.SETUP_TYPE.forEach(([a, b], k) => typing(push, seg.t0, a, b, S.REWARD.coins[k]));
    push({ T: seg.t1 - 0.6, type: 'swell', g: -2 }); } // « Score more → win. » … et l'entraînement commence
  // --- l'entraînement : une note par génération ; les accidents, les arrivées ; puis les pièces des voitures qui bouclent
  PL.GENS.forEach((g, k) => {
    const seg = PL.seg('g' + g), runs = RUN['g' + g];
    push({ T: seg.t0, type: 'note', m: [74, 77, 79, 81, 86][k], side: 'ui' });
    thin(endsOf(runs, seg, 'crash'), 0.07, { type: 'bonk', g: g === 1 ? -2 : g === 203 ? -9 : -5 });
    thin(endsOf(runs, seg, 'finish'), 0.09, { type: 'fin', g: g === 203 ? -9 : g === 400 ? -6 : -2 }); // 203 : le silence est aux deux voitures qui bouclent
    if (g === 203) {
      push({ T: seg.t0 + PL.D2.g203, type: 'scratch' }); // « Wait… what? »
      thin(runs.filter((R) => R.loop).flatMap((R) => coinsOf(R, seg)), 1 / 10, { g: -7 }, false);
      push({ T: seg.t1 - 0.6, type: 'swell' });
    }
    if (g === 400) { // le jackpot : les pièces des 65 voitures qui bouclent (une sur beaucoup : 20 par seconde au plus)
      thin(runs.filter((R) => R.loop).flatMap((R) => coinsOf(R, seg)), 1 / 20, { g: -10 }, false);
      push({ T: seg.t0, type: 'bling' });
    }
  });
  // --- pourquoi : on plonge dans le rond-point ; les pièces une à une (vitesse normale)
  { const seg = PL.seg('why');
    push({ T: seg.t0, type: 'zoom' });
    for (const c of coinsOf(RUN.race[0], seg)) push(c); }
  // --- la dernière seconde : l'avance rapide, puis les pièces de la sortie et l'arrivée (+100)
  { const seg = PL.seg('last'), R = RUN.race[0];
    push({ T: seg.t0, type: 'ffwd' });
    for (const c of coinsOf(R, seg, PL.LAST.a)) push(c);
    push({ T: at(seg, R.end), type: 'bigFinish' }); }
  // --- la correction : la ligne s'écrit, la nouvelle génération part ; ses arrivées
  { const seg = PL.seg('fix');
    push({ T: seg.t0, type: 'whoosh' });
    typing(push, seg.t0, PL.FIX.type[0], PL.FIX.type[1], S.REWARD.fixed[0]);
    push({ T: seg.t0 + PL.FIX.go, type: 'go' });
    thin(endsOf(RUN.fix300, seg, 'crash'), 0.07, { type: 'bonk', g: -6 });
    thin(endsOf(RUN.fix300, seg, 'finish'), 0.09, { type: 'fin', g: -3 });
    // leurs pièces (chacune ne paie qu'une fois, mais elle sonne quand on la prend) : un scintillement discret
    thin(RUN.fix300.flatMap((R) => coinsOf(R, seg)), 1 / 12, { g: -12 }, false); }
  // --- la fin : la voiture corrigée fait la course, chaque pièce une fois ; l'arrivée
  { const seg = PL.seg('end'), R = RUN.fixed;
    push({ T: seg.t0, type: 'whoosh', g: -4 });
    for (const c of coinsOf(R, seg)) push(c);
    push({ T: at(seg, R.end), type: 'finish' }); }
  list.sort((a, b) => a.T - b.T);
  for (const c of list) c.side ??= SIDE[c.type];
  return list;
}
// une ligne de code qui s'écrit (index.html : typed(u, a, b, len)) : une touche au plus toutes les 45 ms, puis Entrée
function typing(push, t0, a, b, code) {
  let last = -1;
  for (let k = 1; k <= code.length; k++) {
    const u = a + ((b - a) * k) / code.length;
    if (code[k - 1] === ' ' || u - last < 0.045 || k === code.length) continue;
    last = u;
    push({ T: t0 + u, type: 'type', var: rnd() });
  }
  push({ T: t0 + b + 0.02, type: 'enter' });
}
const SIDE = { coin: 'coin', lead: 'game', bigFinish: 'game', finish: 'game', fin: 'game', bonk: 'game', scratch: 'game', zoom: 'game' };

// --- les voix ; c = l'événement (note, variante…)
const env = (t, a, d) => Math.min(1, t / a) * Math.exp(-t / d);
export const VOICE = {
  coin(c) { // une pièce : une note brève d'onde carrée qui glisse vers le haut au départ (le « blip »), son octave en sinus
    const f = mtof(c.m), o = pulse((t) => f * (1 - 0.16 * Math.exp(-t / 0.006)), 0.25), s = sine(f * 2), lp = svfF(7000, 0.7, 0), hp = svfF(6500, 0.7, 2);
    return [0.26, (t) => lp(o(t)) * 0.45 * env(t, 0.001, 0.075) + s(t) * 0.25 * env(t, 0.001, 0.05) + hp(wn()) * 0.18 * Math.exp(-t / 0.004)];
  },
  fin() { // une voiture passe l'arrivée (l'entraînement) : deux notes de cloche, la quinte
    const a = fm2(mtof(86), 2, (t) => 1.1 * Math.exp(-t / 0.04)), b = fm2(mtof(93), 2, (t) => 1.1 * Math.exp(-t / 0.04));
    return [0.45, (t) => a(t) * 0.5 * env(t, 0.001, 0.09) + (t > 0.05 ? b(t) * 0.5 * env(t - 0.05, 0.001, 0.12) : 0)];
  },
  finish() { // l'arrivée de la voiture corrigée : un arpège de cloches ré fa la ré, et des étincelles
    const notes = [74, 77, 81, 86].map((m, k) => ({ k, o: fm2(mtof(m), 2, (t) => 1.3 * Math.exp(-t / 0.05)) })), hp = svfF(7000, 0.8, 2);
    return [0.9, (t) => {
      let s = 0;
      for (const { k, o } of notes) { const x = t - k * 0.055; if (x > 0) s += o(t) * 0.42 * env(x, 0.001, k === 3 ? 0.3 : 0.12); }
      return s + hp(wn()) * 0.12 * Math.exp(-t / 0.15) * (0.5 + 0.5 * Math.sin(TAU * 31 * t));
    }];
  },
  bigFinish() { // l'arrivée à 29,7 s (+100) : le même arpège plus large, un coup sourd dessous, des étincelles plus longues
    const notes = [62, 69, 74, 77, 81, 86].map((m, k) => ({ k, o: fm2(mtof(m), 2, (t) => 1.4 * Math.exp(-t / 0.06)) }));
    const boom = sine((t) => 52 + 70 * Math.exp(-t / 0.05)), hp = svfF(6500, 0.8, 2), sub = svfF(45, 0.7, 2);
    return [1.4, (t) => {
      let s = 0;
      for (const { k, o } of notes) { const x = t - k * 0.045; if (x > 0) s += o(t) * 0.36 * env(x, 0.001, k === 5 ? 0.45 : 0.16); }
      return sub(s + boom(t) * 0.7 * env(t, 0.002, 0.18) + hp(wn()) * 0.16 * Math.exp(-t / 0.3) * (0.5 + 0.5 * Math.sin(TAU * 27 * t)));
    }];
  },
  bonk(c) { // une voiture qui tape le bord : coup sourd, choc de tôle bref
    const v = c.var ?? rnd(), s = sine((t) => (85 + 40 * v) * (1 + 1.3 * Math.exp(-t / 0.012))), bp = svfF(900 + 700 * v, 1.2, 1);
    const k = fm2(380 + 220 * v, 1.41, (t) => 1.6 * Math.exp(-t / 0.02));
    return [0.3, (t) => Math.tanh(1.5 * (s(t) * 0.8 * Math.exp(-t / 0.06) + bp(wn()) * 0.8 * Math.exp(-t / 0.022) + k(t) * 0.22 * Math.exp(-t / 0.05))) / 1.5];
  },
  lead() { // la voiture dorée passe en tête : ré la ré en onde carrée, la dernière tenue avec vibrato, et un scintillement
    const notes = [[0, 74, 0.06], [0.06, 81, 0.06], [0.12, 86, 0.4]].map(([d, m, l]) => ({ d, l, o: pulse((t) => mtof(m) * 2 ** ((t > 0.1 ? 14 * Math.sin(TAU * 6 * t) : 0) / 1200), 0.25), lp: svfF(5000, 0.7, 0) }));
    const sh = fm2(mtof(98), 3.01, (t) => 2 * Math.exp(-t / 0.1));
    return [0.75, (t) => {
      let s = 0;
      for (const n of notes) { const x = t - n.d; if (x > 0) s += n.lp(n.o(x)) * 0.32 * (x < n.l ? 1 : Math.max(0, 1 - (x - n.l) / 0.08)) * (0.8 + 0.2 * Math.exp(-x / 0.05)); }
      return s + (t > 0.12 ? sh(t) * 0.1 * Math.exp(-(t - 0.12) / 0.18) : 0);
    }];
  },
  rewind() { // le rembobinage : la bande file à l'envers (sifflement qui accélère, flottement), puis le « clac » de l'arrêt
    const f = svf(), lp = svf(), saw = pulse((t) => 160 + 1300 * Math.min(1, t / 0.58) ** 1.5, 0.5), clunk = sine((t) => 95 * (1 + Math.exp(-t / 0.008)));
    const E = 0.58;
    return [0.7, (t) => {
      const x = Math.min(1, t / E);
      const flutter = 0.6 + 0.4 * Math.sin(TAU * (12 + 26 * x) * t);
      const hiss = f(wn(), 700 + 2800 * x, 2.5, 1) * 0.55, squeal = lp(saw(t), 900 + 2600 * x, 0.8, 0) * 0.22;
      const body = (hiss + squeal) * flutter * (t < E ? Math.min(1, t / 0.03) : Math.max(0, 1 - (t - E) / 0.015));
      return body + (t > E ? clunk(t - E) * 0.5 * Math.exp(-(t - E) / 0.035) : 0);
    }];
  },
  start() { // START : un bip court, comme les feux d'un départ
    const o = pulse(mtof(81), 0.5), lp = svfF(4000, 0.7, 0);
    return [0.16, (t) => lp(o(t)) * 0.3 * (t < 0.11 ? 1 : Math.max(0, 1 - (t - 0.11) / 0.03))];
  },
  go() { // la nouvelle génération part : le bip aigu du départ, et 100 moteurs qui s'élancent (souffle qui monte)
    const o = pulse(mtof(93), 0.5), lp = svfF(5000, 0.7, 0), f = svf(), m = pulse((t) => 70 + 90 * Math.min(1, t / 0.5), 0.3), ml = svfF(600, 0.7, 0);
    return [0.75, (t) => lp(o(t)) * 0.28 * (t < 0.2 ? 1 : Math.max(0, 1 - (t - 0.2) / 0.03))
      + (f(wn(), 300 + 2500 * Math.min(1, t / 0.5), 0.9, 0) * 0.3 + ml(m(t)) * 0.25) * Math.sin(Math.PI * Math.min(1, t / 0.75)) ** 1.2];
  },
  scratch() { // « Wait… what? » : le disque qui accroche (va-et-vient sous la main), puis plus rien
    const f = svf(), saw = pulse((t) => 140 + 900 * Math.abs(Math.sin(TAU * 2.4 * t)), 0.5), lp = svfF(3500, 0.7, 0);
    return [0.42, (t) => {
      const m = Math.abs(Math.sin(TAU * 2.4 * t));
      return (f(wn(), 500 + 3800 * m, 3, 1) * 0.9 + lp(saw(t)) * 0.22) * Math.sqrt(m) * (t < 0.38 ? 1 : Math.max(0, 1 - (t - 0.38) / 0.04));
    }];
  },
  swell() { // la cymbale à l'envers : elle monte jusqu'au retour de la musique (génération 400)
    const hp = svfF(4500, 0.7, 2), f = svf();
    return [0.6, (t) => { const x = t / 0.6; return f(hp(wn()), 2000 + 7000 * x, 0.8, 0) * 0.55 * x ** 3 * (x < 0.97 ? 1 : (1 - x) / 0.03); }];
  },
  bling() { // le jackpot : la sonnette d'une machine à sous (deux notes qui alternent vite)
    const a = fm2(mtof(93), 3.5, () => 1.2), b = fm2(mtof(96), 3.5, () => 1.2);
    return [0.7, (t) => (Math.floor(t / 0.045) % 2 ? b(t) : a(t)) * 0.35 * Math.exp(-t / 0.3) * Math.min(1, t / 0.002)];
  },
  zoom() { // on plonge dans le rond-point : un souffle qui descend et un coup grave
    const f = svf(), boom = sine((t) => 48 + 60 * Math.exp(-t / 0.08)), sub = svfF(40, 0.7, 2);
    return [0.9, (t) => { const x = t / 0.9; return sub(f(wn(), 3500 * (1 - x) ** 2 + 250, 1.1, 1) * 0.5 * Math.sin(Math.PI * Math.min(1, x * 1.3)) + boom(t) * 0.55 * env(t, 0.01, 0.2)); }];
  },
  ffwd() { // l'avance rapide (×7) : la bande qui file (sifflement qui monte, flottement rapide)
    const f = svf(), o = pulse((t) => 220 + 900 * Math.min(1, t / 0.95), 0.5), lp = svf();
    return [1.0, (t) => {
      const x = Math.min(1, t / 0.95), fl = 0.65 + 0.35 * Math.sin(TAU * (22 + 30 * x) * t);
      return (f(wn(), 900 + 3200 * x, 2.2, 1) * 0.45 + lp(o(t), 1000 + 3000 * x, 0.8, 0) * 0.18) * fl * Math.min(1, t / 0.05) * (t < 0.95 ? 1 : Math.max(0, 1 - (t - 0.95) / 0.05));
    }];
  },
  type(c) { // une touche du clavier, légère (la ligne qui s'écrit) ; chaque touche un peu différente
    const v = c.var ?? 0.5, bp = svfF(2800 + 1800 * v, 1.5, 1), b = sine((t) => (1300 + 700 * v) * (1 + 0.3 * Math.exp(-t / 0.003)));
    return [0.05, (t) => Math.tanh(2 * (bp(wn()) * 0.5 * Math.exp(-t / 0.006) + b(t) * 0.14 * Math.exp(-t / 0.012))) / 2];
  },
  enter() { // la touche Entrée : le clic mécanique (bruit dans le médium, petit corps, un peu de grave)
    const bp = svfF(2600, 1.4, 1), b = sine((t) => 1250 * (1 + 0.3 * Math.exp(-t / 0.004))), lo = sine((t) => 180 * (1 + Math.exp(-t / 0.006)));
    return [0.1, (t) => Math.tanh(2 * (bp(wn()) * 0.55 * Math.exp(-t / 0.012) + b(t) * 0.2 * Math.exp(-t / 0.025) + lo(t) * 0.3 * Math.exp(-t / 0.03))) / 2];
  },
  note(c) { // une génération de plus : une note ronde (FM douce), un petit glissé vers le haut au départ
    const f = mtof(c.m), o = fm2((t) => f * (1 - 0.04 * Math.exp(-t / 0.012)), 2, (t) => 0.9 * Math.exp(-t / 0.07));
    return [0.6, (t) => o(t) * Math.min(1, t / 0.002) * Math.exp(-t / 0.18)];
  },
  whoosh() { // changement de scène : un souffle
    const f = svf();
    return [0.42, (t) => { const x = t / 0.42; return f(wn(), 350 + 2600 * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 2, 1.3, 1) * 0.55 * Math.sin(Math.PI * x) ** 1.5; }];
  },
};
// niveau (dB) de chaque bruitage, réglé en mesurant chacun seul (clip/levels.mjs : fenêtre de 100 ms, pondération K) ;
// les niveaux visés sont dans levels.mjs (la pièce -20, l'arrivée finale -14,5, le disque -17,5, le clavier -27…)
export const SFX_DB = { coin: -10, fin: -15.9, finish: -10.1, bigFinish: -8.4, bonk: -11.3, lead: -9, rewind: -9.4, start: -14.3, go: -12.5,
  scratch: -16.3, swell: -7.7, bling: -11.3, zoom: -7.9, ffwd: -9.4, type: -2.9, enter: -3.3, note: -18, whoosh: -10.8 };

function sfx(list) {
  for (const c of list) {
    PART = c.side === 'game' ? 'game' : c.side === 'coin' ? 'coin' : 'ui';
    const [len, gen] = VOICE[c.type](c);
    const t0 = c.type === 'enter' ? c.T - 0.012 : c.type === 'swell' ? c.T : c.T; // la touche précède d'une image ce qu'elle fait
    const gain = 10 ** ((SFX_DB[c.type] + (c.g ?? 0)) / 20);
    const dest = c.side === 'game' ? GAME : c.side === 'coin' ? COIN : UI;
    const echo = c.type === 'note' || c.type === 'lead' ? 0.3 : 0;
    const pan = c.type === 'type' ? (c.var - 0.5) * 0.3 : c.pan ?? 0;
    play(dest, t0, len, gen, { pan, gain, room: c.side === 'ui' ? 0.1 : 0.25, echo });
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
// la bande qui s'arrête (le rembobinage) : la musique ralentit jusqu'à l'arrêt en « len » s (sa hauteur tombe avec),
// puis le silence jusqu'à « until »
function tapeStop(m, t0, len, until) {
  const i0 = Math.round(t0 * SR), n = Math.round(len * SR), i1 = Math.round(until * SR);
  for (const ch of [m.l, m.r]) {
    const src = ch.slice(i0, i0 + n);
    let pos = 0;
    for (let k = 0; k < i1 - i0; k++) {
      if (k >= n) { ch[i0 + k] = 0; continue; }
      const sp = (1 - k / n) ** 1.6, a = Math.floor(pos), f = pos - a, v = (src[a] ?? 0) * (1 - f) + (src[a + 1] ?? 0) * f;
      ch[i0 + k] = v * Math.min(1, (n - k) / 240);
      pos += sp;
    }
  }
}
// le silence net (« Wait… what? ») : la musique se coupe en 12 ms et revient d'un coup au temps « until »
function gate(m, t0, until) {
  const i0 = Math.round(t0 * SR), i1 = Math.round(until * SR), f = Math.round(0.012 * SR);
  for (const ch of [m.l, m.r]) for (let i = i0; i < i1; i++) ch[i] *= i < i0 + f ? 1 - (i - i0) / f : 0;
}
// la musique s'efface sous les gros bruitages du jeu (pas sous les pièces) : attaque 3 ms, retour 140 ms, 8 ms d'avance
const DUCK_DB = 6;
function duck(m, g) {
  const env = new Float32Array(N), A = Math.exp(-1 / (0.003 * SR)), Rl = Math.exp(-1 / (0.14 * SR)), AHEAD = Math.round(0.008 * SR);
  let e = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    const j = wrap(i + AHEAD), x = Math.max(Math.abs(g.l[j]), Math.abs(g.r[j]));
    e = x > e ? x + (e - x) * A : x + (e - x) * Rl;
    if (pass) env[i] = e;
  }
  const E0 = 0.05;
  for (let i = 0; i < N; i++) { const k = 10 ** ((-DUCK_DB * Math.min(1, env[i] / E0)) / 20); m.l[i] *= k; m.r[i] *= k; }
}

// ---------- tout assembler ----------
export const INFO = {};
export function renderMusic() {
  const list = cues();
  music();
  INFO.cues = sfx(list);
  const echo = pingpong(FX.mEcho, 0.46875, 0.36, 2800);
  const room = freeverb(FX.mRoom, { size: 0.8, fb: 0.78, damp: 0.5, pre: 0.01 });
  for (let i = 0; i < N; i++) { MUS.l[i] += echo.l[i] + room.l[i]; MUS.r[i] += echo.r[i] + room.r[i]; }
  filterBus(MUS, 35, 9500);
  // la bande s'arrête au rembobinage ; le disque accroche sur « Wait… what? »
  const rw = PL.seg('setup').t0, g203 = PL.seg('g203');
  tapeStop(MUS, rw, 0.22, rw + PL.REWIND);
  gate(MUS, g203.t0 + PL.D2.g203, PL.seg('g400').t0);
  const gRoom = freeverb(FX.gRoom, { size: 0.6, fb: 0.7, damp: 0.45, pre: 0.006, wet: 2 });
  const gEcho = pingpong(FX.gEcho, 0.15625, 0.3, 4000);
  duck(MUS, GAME);
  for (let i = 0; i < N; i++) { GAME.l[i] += gRoom.l[i]; GAME.r[i] += gRoom.r[i]; UI.l[i] += gEcho.l[i]; UI.r[i] += gEcho.r[i]; }
  filterBus(GAME, 30, 0);
  const mix = bus();
  for (let i = 0; i < N; i++) { mix.l[i] = MUS.l[i] + GAME.l[i] + COIN.l[i] + UI.l[i]; mix.r[i] = MUS.r[i] + GAME.r[i] + COIN.r[i] + UI.r[i]; }
  filterBus(mix, 20, 0);
  return mix;
}

// limiteur à anticipation, en boucle : aucune crête au-dessus de « ceil », gain lissé, raccord fin → début sans saute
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
