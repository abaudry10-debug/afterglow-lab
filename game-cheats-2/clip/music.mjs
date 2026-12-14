// La bande-son du clip « Games secretly cheat in YOUR favor — part 2 », écrite en code (aucun fichier son).
// Même moteur que la partie 1 (game-cheats/clip/music.mjs) ; d'autres bruitages et une autre grille d'accords.
//  - Les bruitages du jeu partent chacun d'un événement réel des simulations (sim.js : tir, balle qui frôle, balle
//    dans la caisse, laser, saut, chute, presse qui frappe…) et passent par la même déformation du temps que l'image :
//    au ralenti ils deviennent plus graves et plus longs, pendant le retour en arrière c'est la bande qui rembobine.
//    Trois sons durent tant que dure ce qu'on voit : le viseur de la tourelle (il clignote avec le point rouge),
//    le flottement quand la gravité est divisée par 2, la presse qui tremble avant de tomber.
//    Panneau du haut (triche coupée) un peu à gauche, panneau du bas (triche active) un peu à droite ;
//    quand les deux mondes font le même bruit au même instant, on ne l'entend qu'une fois, au centre.
//  - Un fond lo-fi à 96 à la noire, Bbmaj9 Am9 | Gm9 C9sus4 (deux mesures : une astuce), ~7 dB sous le jeu,
//    étouffé pendant les ralentis et qui s'efface sous chaque bruitage (decisions.md, règle « Son »).
// Rendu en boucle : ce qui dépasse 25 s revient au début (queues d'écho comprises), le clip boucle sans coupure.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../sim.js');

export const SR = 48000;
export const DUR = S.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const BEAT = 60 / S.BPM; // 0,625 s
const BAR = S.BAR; // 2,5 s
const S16 = BEAT / 4;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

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
const GAME = bus(); // les bruitages du jeu et de l'interface
const FX = { mEcho: bus(), mRoom: bus(), gRoom: bus(), gEcho: bus() };
// pour vérifier l'équilibre sans écouter : MUTE=music node …  (parties : drums bass keys arp lead | game hold ui | rew)
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
let PART = 'drums';
// l'équilibre de chaque partie (dB), réglé en mesurant chaque partie seule (make-clip --audio avec MUTE=…) :
// batterie -24,5 LUFS, piano -25, basse -25, arpège -31, phrase de fin -27 → la musique seule ≈ -20, 5 dB sous les bruitages
// (le saut à -15) ; elle s'efface encore de 7 dB sous chacun d'eux : 12 dB d'écart quand le jeu fait un son
// (repris de la partie 1 : mêmes instruments, voicings de même hauteur)
const LEVEL = { drums: -4.7, bass: -9.6, keys: -3.9, arp: 5.5, lead: 2.3, game: 0, hold: 0, ui: 0 };
const GROUP = { drums: 'music', bass: 'music', keys: 'music', arp: 'music', lead: 'music', game: 'sfx', hold: 'sfx', ui: 'sfx' };

// écrit une voix (générateur mono appelé une fois par échantillon, dans l'ordre) dans une piste
function play(dest, t0, len, gen, o = {}) {
  if (MUTE.has(PART) || MUTE.has(GROUP[PART])) return;
  const { pan = 0, echo = 0, room = 0, dry = 1 } = o, gain = (o.gain ?? 1) * 10 ** ((LEVEL[PART] ?? 0) / 20);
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

// ---------- oscillateurs (repris du clip « 50 years ») ----------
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
function tri(f) {
  const F = fnOf(f); let ph = 0;
  return (t) => { const v = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; ph += F(t) / SR; if (ph >= 1) ph -= 1; return v; };
}
function tri4(f) { // le triangle en 16 marches des consoles 8 bits
  const F = fnOf(f); let ph = 0;
  return (t) => { const v = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; ph += F(t) / SR; if (ph >= 1) ph -= 1; return Math.round((v + 1) * 7.5) / 7.5 - 1; };
}
function lfsr(clock, short = false) { // le bruit des consoles 8 bits (registre à décalage, mode court = métallique)
  let st = 1, acc = 0, v = 1;
  const C = fnOf(clock);
  return (t) => { acc += C(t) / SR; while (acc >= 1) { acc -= 1; const bit = (st ^ (st >> (short ? 6 : 1))) & 1; st = (st >> 1) | (bit << 14); v = st & 1 ? 1 : -1; } return v; };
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
// deux mesures par astuce : la mesure A (Bbmaj9 → Am9) puis la mesure B (Gm9 → C9sus4), IV iii ii V en fa majeur ;
// C9sus4 revient sur Bbmaj9 sans se résoudre (la boucle ne « finit » jamais).
// Les astuces commencent aux mesures 1, 3, 5, 7 ; la fin (mesure 9) et l'accroche (mesure 0) font le cycle à cheval sur la boucle.
const CH = {
  Bb: { root: 46, v: [57, 60, 62, 65] }, // Bbmaj9 : la do ré fa, si bémol à la basse
  Am: { root: 45, v: [55, 59, 60, 64] }, // Am9    : sol si do mi, la à la basse
  Gm: { root: 43, v: [57, 58, 62, 65] }, // Gm9    : la si bémol ré fa, sol à la basse
  C: { root: 36, v: [55, 58, 62, 65] }, //  C9sus4 : sol si bémol ré fa, do à la basse
};
const isB = (bar) => (((bar - 1) % 2) + 2) % 2 === 1;
const chordOf = (bar, half) => CH[isB(bar) ? ['Gm', 'C'][half] : ['Bb', 'Am'][half]];

// batterie lo-fi
function kick(t0, { gain = 0.45, f0 = 120, f1 = 46 } = {}) {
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
function fm2(fc, ratio, index) { // deux opérateurs ; fc peut varier dans le temps
  const F = fnOf(fc); let pc = rnd(), pm = 0;
  return (t) => {
    const f = F(t), v = Math.sin(TAU * pc + index(t) * Math.sin(TAU * pm));
    pc += f / SR; pm += (f * ratio) / SR; if (pc >= 1) pc -= 1; if (pm >= 1) pm -= 1;
    return v;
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
  for (let bar = 0; bar < 10; bar++) {
    const t0 = bar * BAR, B = isB(bar);
    // --- batterie : grosse caisse 1 et 3 (+ une note fantôme), caisse claire 2 et 4, charleston en doubles croches balancées
    PART = 'drums';
    kick(t0); kick(t0 + 2 * BEAT);
    kick(t0 + (B ? 1.5 : 2.75) * BEAT, { gain: 0.32 });
    snare(t0 + BEAT); snare(t0 + 3 * BEAT);
    const swing = 0.14 * S16;
    for (let k = 0; k < 16; k++) hat(t0 + k * S16 + (k % 2 ? swing : 0), { gain: 0.045 * [1, 0.35, 0.65, 0.4][k % 4], pan: 0.18 });
    if (B) [13, 14, 15].forEach((k, i) => snare(t0 + k * S16 + (k % 2 ? swing : 0), { gain: 0.05 + 0.03 * i, pan: -0.1 })); // la relance vers l'astuce suivante
    // --- basse : la fondamentale, puis l'octave juste avant l'accord suivant
    PART = 'bass';
    for (let h = 0; h < 2; h++) {
      const c = chordOf(bar, h), th = t0 + h * 2 * BEAT;
      bassNote(th, 1.35 * BEAT, c.root);
      bassNote(th + 1.5 * BEAT, 0.4 * BEAT, c.root + 12, 0.7);
    }
    // --- piano électrique : l'accord sur le temps, rappelé à contretemps
    PART = 'keys';
    for (let h = 0; h < 2; h++) {
      const c = chordOf(bar, h), th = t0 + h * 2 * BEAT;
      c.v.forEach((m, i) => {
        play(MUS, th + i * 0.009, 1.5 * BEAT, ep(m, 1.35 * BEAT, { vel: 0.9 }), { gain: 0.11, pan: (i - 1.5) * 0.18, room: 0.35 });
        play(MUS, th + 1.5 * BEAT + i * 0.006, 0.7 * BEAT, ep(m, 0.38 * BEAT, { vel: 0.55 }), { gain: 0.11, pan: (i - 1.5) * 0.18, room: 0.35 });
      });
    }
    // --- arpège discret (onde carrée fine, écho ping-pong à la croche pointée)
    PART = 'arp';
    for (let h = 0; h < 2; h++) {
      const c = chordOf(bar, h), th = t0 + h * 2 * BEAT, pat = [0, 1, 2, 3, 2, 1, 2, 3];
      pat.forEach((ix, k) => {
        const m = c.v[ix] + 12, o = pulse(mtof(m), 0.25), lp = svfF(3200, 0.7, 0);
        play(MUS, th + k * S16 + (k % 2 ? swing : 0), S16 * 0.9, (t) => lp(o(t)) * Math.exp(-t / 0.07), { gain: 0.035 * (k % 2 ? 0.7 : 1), pan: k % 2 ? 0.3 : -0.3, echo: 0.5 });
      });
    }
  }
  // --- la petite phrase de fin (mesure 9), qui se pose sur le premier temps de l'accroche (même dessin que la partie 1 :
  //     l'arpège qui monte sur Bbmaj9, qui redescend sur Am9, et se pose sur le sol de Gm9)
  PART = 'lead';
  const t9 = 9 * BAR, E8 = BEAT / 2;
  const phrase = [[0, 1, 74], [1, 1, 77], [2, 2, 81], [4, 1, 76], [5, 1, 74], [6, 1, 72], [7, 1, 69], [8, 3, 67]];
  for (const [k, l, m] of phrase) {
    const f = mtof(m), o = pulse((t) => f * 2 ** ((t > 0.12 ? 9 * Math.sin(TAU * 5.5 * t) : 0) / 1200), 0.125), lp = svfF(2600, 0.7, 0);
    const len = l * E8 * 0.85;
    play(MUS, t9 + k * E8, len + 0.1, (t) => lp(o(t)) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.08)) * (0.75 + 0.25 * Math.exp(-t / 0.1)), { gain: 0.05, echo: 0.6, room: 0.2 });
  }
}

// ======================================================================
// LES BRUITAGES
// ======================================================================
const RUNS = S.runAll();
const DU = 0.0005;
// les instants du clip (dans un segment) où la simulation passe s en avançant
function crossings(seg, s) {
  const out = [], dur = seg.t1 - seg.t0;
  let prev = seg.warp(0);
  for (let k = 1; k * DU <= dur + 1e-9; k++) {
    const u = k * DU, cur = seg.warp(u);
    if (prev < s && cur >= s) out.push(u - DU + (DU * (s - prev)) / (cur - prev));
    prev = cur;
  }
  return out;
}
const PAN = { off: -0.35, on: 0.35, both: 0 };
// les sons « du jeu » ralentissent avec lui ; ceux de l'interface (étiquettes, ✓ ✗, glissements) gardent leur vitesse
const WORLD = new Set(['jump', 'land', 'bonk', 'die', 'fall', 'shot', 'whiz', 'spark', 'zap', 'zapHalf', 'slam']);
const evOf = (R, type, n = 0) => R.events.filter((e) => e.type === type)[n];
// l'arrivée au drapeau (#2, la vitesse retombe à 0) et la fenêtre où la gravité est divisée par 2 (#3) : comme index.html
function flagTime(R) { for (let i = 1; i <= R.n; i++) if (R.vx[i] === 0 && R.vx[i - 1] > 0) return i * S.DT; return null; }
const HALF = (() => {
  const R = RUNS.gap.on;
  let on = null, off = null;
  for (let i = 0; i < R.n; i++) {
    const half = !R.ground[i] && Math.abs(R.vy[i]) < 80;
    if (half && on === null) on = i * S.DT;
    if (!half && on !== null && off === null && i * S.DT > on + 0.01) off = i * S.DT;
  }
  return { on, off };
})();

function cues() {
  const list = [];
  for (const seg of S.SEG) {
    const run = RUNS[seg.scen], add = (s, type, side, extra = {}) => {
      for (const u of crossings(seg, s)) list.push({ T: seg.t0 + u, u, seg, type, side, v: S.speedAt(seg, u), ...extra });
    };
    const addLast = (s, type, side) => { const us = crossings(seg, s); if (us.length) { const u = us[us.length - 1]; list.push({ T: seg.t0 + u, u, seg, type, side, v: S.speedAt(seg, u) }); } };
    for (const side of ['off', 'on']) {
      const R = run[side], E = R.events;
      for (const e of E) {
        if (e.type === 'press') { add(e.t, 'key', side); add(e.t + 0.09, 'keyUp', side); }
        if (e.type === 'jump') add(e.t, 'jump', side);
        if (e.type === 'land') add(e.t, 'land', side);
        if (e.type === 'wall' && e.y < 30) add(e.t, 'bonk', side); // un choc hors de l'image ne s'entend pas
        if (e.type === 'shot') add(e.t, 'shot', side);
        if (e.type === 'spark') add(e.t, 'spark', side); // la balle dans la caisse
        if (e.type === 'hurt') add(e.t, e.half ? 'zapHalf' : 'zap', side);
        if (e.type === 'die') add(e.t, 'die', side);
        if (e.type === 'crush_hold') add(e.t, 'slam', side);
      }
      // la balle qui frôle Pixel sans le toucher (le tir d'avertissement) : le sifflement culmine quand elle passe au plus près
      for (const b of R.bullets) if (b.end === 'gone' && b.near < 20) add(b.nearT, 'whiz', side);
      // la chute : le sifflet descend depuis l'instant où Pixel passe sous le bord du trou jusqu'à la sortie de l'image
      if (R.fell) {
        let s0 = null;
        for (let i = 1; i <= R.n; i++) if (R.y[i] > 0 && R.y[i - 1] <= 0 && R.vy[i] > 0) { s0 = i * S.DT; break; }
        for (const u0 of crossings(seg, s0)) {
          const u1 = crossings(seg, R.fell.t).find((u) => u > u0);
          if (u1 !== undefined) list.push({ T: seg.t0 + u0, u: u0, seg, type: 'fall', side, v: S.speedAt(seg, u0), len: clamp(u1 - u0 + 0.08, 0.35, 0.9) });
        }
      }
    }
    if (seg.id === 'end') continue;
    // ✓ / ✗ : au moment où l'image les fait apparaître (le dernier passage en avançant, comme index.html)
    const k = seg.scen, off = run.off, on = run.on;
    const fail = { turret: off.dead?.t + 0.04, lasers: off.dead?.t + 0.06, gap: off.fell?.t, crusher: off.dead?.t + 0.06 }[k];
    const ok = { turret: evOf(on, 'spark')?.t, lasers: flagTime(on), gap: evOf(on, 'land')?.t, crusher: evOf(on, 'crush_hold')?.t + 0.02 }[k];
    addLast(fail, 'buzz', 'off');
    addLast(ok, 'chime', 'on');
    // les étiquettes qui expliquent la ligne de code (elles apparaissent dans les deux panneaux à la fois : une bulle au centre)
    const chipAt = { turret: () => evOf(off, 'shot').t - 0.072, lasers: () => evOf(off, 'hurt', 2).t - 0.06, gap: () => HALF.on, crusher: () => evOf(off, 'crush_fall').t - 0.1 }[seg.id];
    if (chipAt) for (const side of ['off', 'on']) add(chipAt(), 'pop', side);
  }
  // les glissements d'une astuce à l'autre
  for (const T of [7.5, 12.5, 17.5, 22.5]) list.push({ T, type: 'whoosh', side: 'both', v: 1 });
  // entrée et sortie des ralentis (le badge SLOW-MO)
  for (const seg of S.SEG.filter((g) => g.n)) {
    let prev = false;
    for (let u = 0; u <= seg.t1 - seg.t0; u += 0.001) {
      const v = S.speedAt(seg, u), slow = v >= 0 && v < 0.45;
      if (slow && !prev) list.push({ T: seg.t0 + u, type: 'slowIn', side: 'both', v });
      if (!slow && prev) list.push({ T: seg.t0 + u, type: 'slowOut', side: 'both', v });
      prev = slow;
    }
  }
  // le même bruit, au même instant, dans les deux mondes : on ne l'entend qu'une fois, au centre
  list.sort((a, b) => a.T - b.T);
  const out = [];
  for (const c of list) {
    const twin = out.find((d) => d.type === c.type && Math.abs(d.T - c.T) < 0.002 && d.side !== c.side && d.side !== 'both');
    if (twin) twin.side = 'both'; else out.push({ ...c });
  }
  // quand plusieurs bruitages tombent ensemble (à 50 ms près : au ralenti, ils durent plus d'une seconde et se recouvrent),
  // les moins importants s'effacent de 4 dB (priorité, comme dans un moteur de jeu)
  for (const c of out) {
    if (c.type === 'key' || c.type === 'keyUp') continue;
    if (out.some((d) => d !== c && Math.abs(d.T - c.T) < 0.05 && PRIO.indexOf(d.type) < PRIO.indexOf(c.type))) c.att = -4;
  }
  return out;
}
const PRIO = ['die', 'slam', 'zap', 'zapHalf', 'shot', 'chime', 'buzz', 'bonk', 'spark', 'whiz', 'jump', 'land', 'fall', 'key', 'keyUp', 'pop', 'whoosh', 'slowIn', 'slowOut'];

// --- les voix des bruitages ; p = facteur de ralenti (fréquences × p, durées ÷ p)
//     (jump, land, bonk, die, fall, key, keyUp, chime, buzz, pop, whoosh, slowIn, slowOut : repris de la partie 1)
export const VOICE = {
  jump(p) { // le « bwip » : carrée qui monte vite
    const f = (t) => p * 250 * 2 ** (1.5 * (1 - Math.exp(-(t * p) / 0.045))), o = pulse(f, (t) => 0.25 + 0.2 * Math.min(1, t * p / 0.1)), lp = svfF(5200 * p, 0.7, 0);
    return [0.2 / p, (t) => { const x = t * p; return lp(o(t)) * 0.42 * Math.exp(-x / 0.065) * (x < 0.003 ? x / 0.003 : 1); }];
  },
  land(p) { // le « tchok » : un coup sourd et un peu de poussière
    const s = sine((t) => p * (55 + 110 * Math.exp(-(t * p) / 0.018))), n = svfF(1100 * p, 0.8, 0);
    return [0.22 / p, (t) => { const x = t * p; return Math.tanh(1.4 * (s(t) * 0.75 * Math.exp(-x / 0.055) + n(wn()) * 0.55 * Math.exp(-x / 0.03))) / 1.4; }];
  },
  bonk(p) { // le « bonk » : un bloc de bois creux, et le corps qui cogne
    const o = fm2((t) => p * (330 - 70 * Math.min(1, (t * p) / 0.06)), 1.41, (t) => 0.4 + 2.6 * Math.exp(-(t * p) / 0.025));
    const body = sine((t) => p * (70 + 60 * Math.exp(-(t * p) / 0.015)));
    return [0.35 / p, (t) => { const x = t * p; return Math.tanh(1.8 * (o(t) * 0.55 * Math.exp(-x / 0.075) + body(t) * 0.5 * Math.exp(-x / 0.07))) / 1.8; }];
  },
  die(p) { // touché : craquement (bruit 8 bits), chute de hauteur, et les pixels qui s'éparpillent
    const nz = lfsr((t) => p * 9000 * Math.exp(-(t * p) / 0.25), true), o = pulse((t) => p * (70 + 830 * Math.exp(-(t * p) / 0.08)), 0.5), lp = svfF(4500 * p, 0.7, 0);
    const sp = svfF(7000 * p, 0.8, 2);
    return [0.75 / p, (t) => {
      const x = t * p;
      const crunch = nz(t) * 0.5 * Math.exp(-x / 0.09);
      const drop = lp(o(t)) * 0.3 * Math.exp(-x / 0.16);
      const spark = x > 0.06 ? sp(wn()) * (rnd() < 0.08 ? 1 : 0.15) * 0.6 * Math.exp(-(x - 0.06) / 0.18) : 0;
      return crunch + drop + spark;
    }];
  },
  fall(p, c) { // le sifflet qui descend (glissando de triangle, un peu de vibrato)
    const L = c.len, o = tri((t) => p * 950 * (160 / 950) ** clamp(t / L) * (1 + 0.02 * Math.sin(TAU * 7 * t)));
    return [L + 0.06, (t) => o(t) * 0.42 * (t < 0.012 ? t / 0.012 : 1) * (t < L ? 1 - 0.55 * (t / L) : 0.45 * Math.max(0, 1 - (t - L) / 0.06))];
  },
  shot(p) { // le tir : un « piou » (carrée qui tombe vite), le souffle du canon, un petit coup sourd
    const o = pulse((t) => p * (260 + 1700 * Math.exp(-(t * p) / 0.03)), 0.3), lp = svfF(6500 * p, 0.7, 0);
    const n = svfF(2400 * p, 0.8, 1), th = sine((t) => p * (55 + 95 * Math.exp(-(t * p) / 0.02)));
    return [0.3 / p, (t) => { const x = t * p; return Math.tanh(1.3 * (lp(o(t)) * 0.45 * Math.exp(-x / 0.06) + n(wn()) * 0.6 * Math.exp(-x / 0.018) + th(t) * 0.5 * Math.exp(-x / 0.06))) / 1.3; }];
  },
  whiz(p) { // la balle qui frôle : un sifflement qui descend (effet Doppler), le plus fort au milieu (au plus près)
    const L = 0.22, f = svf(), o = sine((t) => p * (2500 - 1300 * smooth((t * p) / L)));
    return [L / p, (t) => { const x = (t * p) / L, env = Math.sin(Math.PI * clamp(x)) ** 2; return (o(t) * 0.22 + f(wn(), p * (3400 - 1800 * x), 2.8, 1) * 0.7) * env; }];
  },
  spark(p) { // la balle dans la caisse : un « toc » de bois creux et des étincelles qui crépitent
    const o = fm2(p * 520, 1.47, (t) => 2.2 * Math.exp(-(t * p) / 0.012)), body = sine((t) => p * (170 + 90 * Math.exp(-(t * p) / 0.01)));
    const hp = svfF(5200 * p, 0.7, 2);
    return [0.32 / p, (t) => {
      const x = t * p;
      const crackle = x > 0.008 ? hp(wn()) * (rnd() < 0.05 ? 1 : 0.08) * 0.7 * Math.exp(-(x - 0.008) / 0.09) : 0;
      return o(t) * 0.42 * Math.exp(-x / 0.028) + body(t) * 0.4 * Math.exp(-x / 0.045) + crackle;
    }];
  },
  zap(p) { // le laser : une décharge électrique (dent de scie qui grésille, craquements) et le coup sourd
    let ph = 0;
    const bp = svfF(1700 * p, 1.3, 1), hit = sine((t) => p * (85 + 130 * Math.exp(-(t * p) / 0.015)));
    return [0.32 / p, (t) => {
      const x = t * p;
      ph += (p * (118 + 45 * Math.sin(TAU * 37 * x))) / SR; ph -= Math.floor(ph);
      const crack = rnd() < 0.25 ? wn() : 0;
      return Math.tanh(2 * (bp(2 * ph - 1 + 0.9 * crack) * 0.9 * Math.exp(-x / 0.08) + hit(t) * 0.3 * Math.exp(-x / 0.05))) / 2;
    }];
  },
  zapHalf(p) { // le même laser, mais la triche amortit : la décharge étouffée et plus courte, et un « ting » de bouclier
    const [, z] = VOICE.zap(p), lp = svfF(1000 * p, 0.7, 0), ting = fm2(p * mtof(91), 3.01, (t) => 0.7 * Math.exp(-(t * p) / 0.05));
    return [0.7 / p, (t) => { const x = t * p; return (x < 0.3 ? lp(z(t)) * 0.75 * Math.exp(-x / 0.06) : 0) + ting(t) * 0.24 * Math.exp(-x / 0.2) * Math.min(1, x / 0.003); }];
  },
  slam(p) { // la presse frappe le sol : un boum grave, le métal qui résonne (partiels inharmoniques), la poussière
    const boom = sine((t) => p * (36 + 75 * Math.exp(-(t * p) / 0.035)));
    const parts = [196, 287, 413, 559, 742].map((f, i) => ({ o: sine(p * f), d: 0.3 / (1 + 0.6 * i) }));
    const n = svfF(1100 * p, 0.7, 0), hp = svfF(55, 0.7, 2); // sous 55 Hz : inaudible sur un téléphone, et ça ferait travailler le limiteur
    return [0.95 / p, (t) => {
      const x = t * p;
      let m = 0;
      for (const q of parts) m += q.o(t) * Math.exp(-x / q.d);
      return hp(Math.tanh(1.5 * (boom(t) * 0.55 * Math.exp(-x / 0.3) + m * 0.16 + n(wn()) * 0.8 * Math.exp(-x / 0.05))) / 1.5);
    }];
  },
  key() { // la touche : le clic mécanique (bruit dans le médium, petit corps, un peu de grave)
    const bp = svfF(2600, 1.4, 1), b = sine((t) => 1250 * (1 + 0.3 * Math.exp(-t / 0.004))), lo = sine((t) => 180 * (1 + Math.exp(-t / 0.006)));
    return [0.1, (t) => Math.tanh(2 * (bp(wn()) * 0.55 * Math.exp(-t / 0.012) + b(t) * 0.2 * Math.exp(-t / 0.025) + lo(t) * 0.3 * Math.exp(-t / 0.03))) / 2];
  },
  keyUp() { // la touche relâchée, plus douce et plus aiguë
    const bp = svfF(3600, 1.4, 1), b = sine(1600);
    return [0.07, (t) => Math.tanh(2 * (bp(wn()) * 0.4 * Math.exp(-t / 0.008) + b(t) * 0.15 * Math.exp(-t / 0.016))) / 2];
  },
  chime() { // ✓ : deux notes claires (mi, si)
    const n1 = fm2(mtof(88), 2, (t) => 0.9 * Math.exp(-t / 0.08)), n2 = fm2(mtof(95), 2, (t) => 0.9 * Math.exp(-t / 0.08));
    return [0.9, (t) => n1(t) * 0.22 * Math.exp(-t / 0.3) + (t > 0.075 ? n2(t - 0.075) * 0.24 * Math.exp(-(t - 0.075) / 0.4) * Math.min(1, (t - 0.075) / 0.003) : 0)];
  },
  buzz() { // ✗ : deux bourdonnements graves (carrées désaccordées, adoucies), portes de 4 ms
    const a = pulse(98, 0.5), b = pulse(104, 0.5), lp = svfF(1300, 0.6, 0), hp = svfF(160, 0.7, 2);
    const gate = (t, t0, t1) => clamp(Math.min((t - t0) / 0.004, (t1 - t) / 0.004));
    return [0.34, (t) => Math.tanh(1.5 * hp(lp(a(t) + b(t))) * 0.6) / 1.5 * Math.max(gate(t, 0, 0.11), gate(t, 0.15, 0.3))];
  },
  pop() { // une étiquette apparaît : une petite bulle qui monte
    const s = sine((t) => 620 + 900 * Math.min(1, t / 0.03));
    return [0.1, (t) => s(t) * 0.3 * Math.min(1, t / 0.002) * Math.exp(-t / 0.035)];
  },
  whoosh() { // glissement des panneaux (de droite à gauche)
    const f = svf();
    return [0.42, (t) => { const x = t / 0.42; return f(wn(), 350 + 2600 * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 2, 1.3, 1) * 0.55 * Math.sin(Math.PI * x) ** 1.5; }];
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
// niveau (dB) de chaque bruitage. Partie 1 : réglés en mesurant chacun seul (fenêtre de 100 ms, pondération K), repris tels quels.
// Partie 2 (tir, sifflement, caisse, lasers, presse) : mesurés de la même façon (clip/levels.mjs) et placés parmi eux :
// la presse et le laser au niveau des chocs (-13/-14), le tir comme le saut, la caisse et le sifflement un peu en dessous
export const SFX_DB = { jump: -5, land: -5.5, bonk: -3.5, die: -8.3, fall: -6.9, key: -3.4, keyUp: -2.9, chime: -4.5, buzz: -9.5, pop: -7, whoosh: -11.2, slowIn: -11.8, slowOut: -8.9,
  shot: -5.6, whiz: -11.1, spark: -5.2, zap: 1.1, zapHalf: -2.9, slam: -1.9 }; // → tir -15, sifflement -17, caisse -17, laser -14 / -15,5, presse -13

function sfx() {
  const list = cues();
  for (const c of list) {
    const world = WORLD.has(c.type);
    PART = world ? 'game' : 'ui';
    const p = world ? clamp(c.v ** 0.33, 0.45, 1) : 1;
    const [len, gen] = VOICE[c.type](p, c);
    // slowOut finit à l'instant de sortie du ralenti ; le clic de la touche précède d'une image la réaction du jeu (12 ms) ;
    // le sifflement de la balle culmine à l'instant où elle passe au plus près de Pixel
    const t0 = c.type === 'slowOut' ? c.T - 0.4 : c.type === 'key' ? c.T - 0.012 : c.type === 'whiz' ? c.T - 0.11 / p : c.T;
    const pan = c.type === 'whoosh' ? 0 : PAN[c.side];
    const gain = 10 ** ((SFX_DB[c.type] + (c.att ?? 0)) / 20);
    if (c.type === 'whoosh') { // le souffle suit les panneaux : de droite à gauche
      const n = Math.round(len * SR), i0 = Math.round(t0 * SR);
      if (!MUTE.has('ui') && !MUTE.has('sfx')) for (let k = 0; k < n; k++) {
        const x = k / n, v = gen(k / SR) * gain, pp = 0.6 - 1.2 * x, j = wrap(i0 + k);
        GAME.l[j] += v * Math.min(1, 1 - pp); GAME.r[j] += v * Math.min(1, 1 + pp);
      }
      continue;
    }
    play(GAME, t0, len, gen, { pan, gain, room: world ? 0.25 : 0.1, echo: c.type === 'chime' ? 0.35 : 0 });
  }
  return list;
}

// ---------- les sons qui durent tant que dure ce qu'on voit ----------
// Ils suivent le temps de la simulation, échantillon par échantillon : au ralenti ils descendent (comme les bruitages)
// et leurs battements ralentissent (ils battent en temps de jeu, comme le point rouge clignote en temps de jeu).
export const HOLD = {
  // le viseur laser : une note fine qui monte pendant la charge (0,55 s avant chaque tir) et clignote avec le point rouge
  aim: {
    scen: 'turret',
    act(side, s) {
      const R = RUNS.turret[side];
      for (const ts of RUNS.turret.sc.shots) {
        if (s < ts - S.AIM_TIME || s > ts || (R.dead && R.dead.t <= ts)) continue;
        const left = ts - s;
        return { a: left < 0.16 ? (Math.floor(left / 0.035) % 2 ? 0.3 : 1) : 1, x: 1 - left / S.AIM_TIME };
      }
      return null;
    },
    make() {
      let ph = 0, tr = 0;
      return (p, x, ds) => {
        ph += (p * (440 + 440 * x * x)) / SR; ph -= Math.floor(ph);
        tr += 14 * ds;
        return (Math.sin(TAU * ph) + 0.3 * Math.sin(3 * TAU * ph) + 0.12 * Math.sin(5 * TAU * ph)) * (0.8 + 0.2 * Math.sin(TAU * tr));
      };
    },
  },
  // le flottement : deux notes douces à la quinte, un vibrato, un souffle ; seulement dans le monde triché, pendant G/2
  float: {
    scen: 'gap',
    act(side, s) {
      if (side !== 'on' || s < HALF.on || s >= HALF.off) return null;
      return { a: 1, x: (s - HALF.on) / (HALF.off - HALF.on) };
    },
    make() {
      let a = 0, b = 0, vib = 0;
      const bp = svfF(2600, 1.4, 1);
      return (p, x, ds) => {
        vib += 5.5 * ds;
        const f = p * 587.33 * (1 + 0.05 * Math.sin(Math.PI * x)) * (1 + 0.01 * Math.sin(TAU * vib));
        a += f / SR; b += (1.5 * f) / SR; a -= Math.floor(a); b -= Math.floor(b);
        return 0.6 * Math.sin(TAU * a) + 0.3 * Math.sin(TAU * b) + 0.35 * bp(wn());
      };
    },
  },
  // la presse qui tremble : un grondement sourd et une ferraille qui claque, de plus en plus fort jusqu'à la chute
  rumble: {
    scen: 'crusher',
    act(side, s) {
      const st = S.stateAt(RUNS.crusher[side], s), ph = S.crushPhase(st.crushT);
      return ph.state === 'shake' ? { a: 1, x: ph.k / S.CRUSH.shake } : null;
    },
    make() {
      const lo = svf(), hi = svf();
      let rat = 0;
      return (p, x, ds) => {
        rat += 23 * ds;
        const gate = rat % 1 < 0.35 ? 1 : 0.2;
        return lo(wn(), 140 * p, 0.9, 0) * 2.4 * (0.55 + 0.45 * x) + hi(wn(), 1300 * p, 2.5, 1) * 0.9 * gate * (0.3 + 0.7 * x);
      };
    },
  },
};
export const HOLD_DB = { aim: -20, float: -18.4, rumble: -7.9 }; // → viseur -21, flottement -22, presse qui tremble -19 (tenus : plus bas que les coups)
function holds() {
  const spans = [];
  PART = 'hold';
  if (MUTE.has('hold') || MUTE.has('sfx')) return spans;
  const i0 = Math.round(7.5 * SR); // départ en #2, où rien ne dure : les oscillateurs passent le raccord 25 → 0 sans saute
  const A = 1 - Math.exp(-1 / (0.004 * SR)); // 4 ms pour entrer et sortir : ni clic, ni mollesse
  for (const [type, H] of Object.entries(HOLD)) {
    const gain = 10 ** (HOLD_DB[type] / 20), V = {};
    for (const side of ['off', 'on', 'both']) V[side] = { gen: H.make(), env: 0, x: 0, open: null };
    let prevS = null;
    for (let k = 0; k < N; k++) {
      const i = wrap(i0 + k), { seg, u } = S.segAt(i / SR), s = seg.warp(u);
      const ds = prevS === null ? 0 : s - prevS;
      prevS = s;
      const tgt = { off: null, on: null, both: null };
      if (seg.scen === H.scen) {
        const a = H.act('off', s), b = H.act('on', s);
        // les deux mondes au même point (le premier tir) : un seul son, au centre
        if (a && b && Math.abs(a.a - b.a) < 1e-9 && Math.abs(a.x - b.x) < 1e-9) tgt.both = a;
        else { tgt.off = a; tgt.on = b; }
      }
      let p = null;
      for (const side of ['off', 'on', 'both']) {
        const v = V[side], t = tgt[side];
        if (t) { v.x = t.x; if (v.open === null) v.open = i / SR; }
        else if (v.open !== null) { spans.push({ type, side, T0: v.open, T1: i / SR }); v.open = null; }
        v.env += ((t ? t.a : 0) - v.env) * A;
        if (!t && v.env < 1e-4) { v.env = 0; continue; }
        if (p === null) p = clamp(Math.abs(S.speedAt(seg, u)) ** 0.33, 0.45, 1);
        const x = v.gen(p, v.x, ds) * v.env * gain, pan = PAN[side], gl = Math.min(1, 1 - pan), gr = Math.min(1, 1 + pan);
        GAME.l[i] += x * gl; GAME.r[i] += x * gr;
        FX.gRoom.l[i] += x * gl * 0.15; FX.gRoom.r[i] += x * gr * 0.15;
      }
    }
  }
  return spans.sort((a, b) => a.T0 - b.T0);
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

// ---------- la vitesse du temps à chaque instant (1 = normal, < 1 ralenti, < 0 retour en arrière) ----------
function speedCurve() {
  const M = Math.round(DUR * 1000), v = new Float32Array(M);
  for (let k = 0; k < M; k++) { const { seg, u } = S.segAt(k / 1000); v[k] = S.speedAt(seg, u); }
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

// la musique s'efface sous les bruitages (enveloppe du bus du jeu : attaque 4 ms, retour 250 ms)
const DUCK_DB = 7;
function duck(m, g) {
  const env = new Float32Array(N), A = Math.exp(-1 / (0.004 * SR)), Rl = Math.exp(-1 / (0.25 * SR));
  let e = 0, peak = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    const x = Math.max(Math.abs(g.l[i]), Math.abs(g.r[i]));
    e = x > e ? x + (e - x) * A : x + (e - x) * Rl;
    if (pass) { env[i] = e; if (e > peak) peak = e; }
  }
  const E0 = 0.05; // au-delà (amplitude), la musique est baissée de tout DUCK_DB
  void peak;
  for (let i = 0; i < N; i++) { const k = 10 ** ((-DUCK_DB * Math.min(1, env[i] / E0)) / 20); m.l[i] *= k; m.r[i] *= k; }
}

// ---------- le rembobinage (#1, 2,5 → 3,0 s) : la bande repart en arrière sur l'accroche, au rythme exact de l'image ----------
// (l'image remonte de s = 5,0 à 2,36 : un peu avant le début de l'accroche, c'est-à-dire la fin du clip, s = u de la fin)
const REW = S.SEG.find((g) => g.id === 'turret');
const REW_T0 = REW.t0, REW_T1 = REW.t0 + 0.5;
const REW_GAIN = 0.2; // lue 4 fois plus vite, l'accroche monte de deux octaves : bien plus forte à l'oreille, on la baisse
function rewind(mix) {
  const out = bus();
  if (MUTE.has('rew')) return out;
  const i0 = Math.round(REW_T0 * SR), n = Math.round((REW_T1 - REW_T0) * SR);
  const read = (ch, T) => { const x = T * SR, j = Math.floor(x), f = x - j; return ch[wrap(j)] * (1 - f) + ch[wrap(j + 1)] * f; };
  const tape = svf(), lpL = svfF(3800, 0.7, 0), lpR = svfF(3800, 0.7, 0);
  for (let k = 0; k < n; k++) {
    const u = k / SR, s = REW.warp(u), src = s - 2.5; // l'image de l'accroche à cet instant (s = 2,5 + u de l'accroche)
    const env = Math.min(1, u / 0.008, (n - k) / SR / 0.04), v = Math.abs(S.speedAt(REW, u));
    const j = i0 + k;
    out.l[j] += lpL(read(mix.l, src)) * REW_GAIN * env;
    out.r[j] += lpR(read(mix.r, src)) * REW_GAIN * env;
    // la bande qui chuinte, plus aiguë quand elle va vite
    const h = tape(wn(), 700 + 900 * v, 2.2, 1) * 0.07 * env * Math.min(1, v / 1.5 + 0.2);
    out.l[j] += h; out.r[j] += h;
  }
  // deux déclics : la touche enfoncée, puis la lecture qui repart
  for (const [t, g] of [[0, 0.3], [REW_T1 - REW_T0 - 0.004, 0.2]]) {
    const s = sine((u) => 70 + 110 * Math.exp(-u / 0.01)), m = Math.round(0.05 * SR), j0 = i0 + Math.round(t * SR), lp = svfF(3500, 0.7, 0);
    for (let i = 0; i < m; i++) { const u = i / SR, v = (s(u) * Math.exp(-u / 0.015) + lp(wn()) * 1.2 * Math.exp(-u / 0.003)) * g; out.l[wrap(j0 + i)] += v; out.r[wrap(j0 + i)] += v; }
  }
  return out;
}
// pendant le rembobinage, la lecture normale se tait (5 ms pour couper, 25 ms pour revenir)
function rewindGate(i) {
  const T = i / SR;
  if (T < REW_T0 - 0.005 || T > REW_T1 + 0.025) return 1;
  if (T < REW_T0) return (REW_T0 - T) / 0.005;
  if (T < REW_T1) return 0;
  return (T - REW_T1) / 0.025;
}

// ---------- tout assembler ----------
export const INFO = {};
export function renderMusic() {
  music();
  const list = sfx();
  INFO.cues = list;
  INFO.holds = holds();
  // la musique : écho de l'arpège et de la phrase, petite salle, bande passante « lo-fi »
  const echo = pingpong(FX.mEcho, 0.46875, 0.36, 2800);
  const room = freeverb(FX.mRoom, { size: 0.8, fb: 0.78, damp: 0.5, pre: 0.01 });
  for (let i = 0; i < N; i++) { MUS.l[i] += echo.l[i] + room.l[i]; MUS.r[i] += echo.r[i] + room.r[i]; }
  filterBus(MUS, 35, 9500);
  const spd = speedCurve();
  slowFilter(MUS, spd);
  // le jeu : une petite pièce, un écho pour le ✓
  const gRoom = freeverb(FX.gRoom, { size: 0.6, fb: 0.7, damp: 0.45, pre: 0.006, wet: 2 });
  const gEcho = pingpong(FX.gEcho, 0.15625, 0.3, 4000);
  for (let i = 0; i < N; i++) { GAME.l[i] += gRoom.l[i] + gEcho.l[i]; GAME.r[i] += gRoom.r[i] + gEcho.r[i]; }
  filterBus(GAME, 30, 0);
  duck(MUS, GAME);
  const mix = bus();
  for (let i = 0; i < N; i++) { const g = rewindGate(i); mix.l[i] = (MUS.l[i] + GAME.l[i]) * g; mix.r[i] = (MUS.r[i] + GAME.r[i]) * g; }
  // le rembobinage lit l'accroche telle qu'on l'entend (musique et bruitages), à l'envers
  const src = bus();
  for (let i = 0; i < N; i++) { src.l[i] = MUS.l[i] + GAME.l[i]; src.r[i] = MUS.r[i] + GAME.r[i]; }
  const rw = rewind(src);
  for (let i = 0; i < N; i++) { mix.l[i] += rw.l[i]; mix.r[i] += rw.r[i]; }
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
