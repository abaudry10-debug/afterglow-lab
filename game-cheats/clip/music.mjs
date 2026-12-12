// La bande-son du clip « Games secretly cheat in YOUR favor », écrite en code (aucun fichier son).
//  - Les bruitages du jeu : chacun part d'un événement réel des simulations (sim.js : appui, saut, atterrissage,
//    choc contre un mur, coin, pic, chute) et passe par la même déformation du temps que l'image :
//    au ralenti il devient plus grave et plus long, pendant le retour en arrière c'est la bande qui rembobine.
//    Panneau du haut (triche coupée) un peu à gauche, panneau du bas (triche active) un peu à droite ;
//    quand les deux mondes font le même bruit au même instant, on ne l'entend qu'une fois, au centre.
//  - Un fond lo-fi à 96 à la noire, Fmaj9 G6/9 | Em9 Am9 (deux mesures : une astuce), ~7 dB sous le jeu,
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
const MUS = bus(); // la musique (sèche)
const GAME = bus(); // les bruitages du jeu et de l'interface
const FX = { mEcho: bus(), mRoom: bus(), gRoom: bus(), gEcho: bus() };
// pour vérifier l'équilibre sans écouter : MUTE=music node …  (parties : drums bass keys arp lead | game ui | rew)
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
let PART = 'drums';
// l'équilibre de chaque partie (dB), réglé en mesurant chaque partie seule (make-clip --audio avec MUTE=…) :
// batterie -24,5 LUFS, piano -25, basse -25, arpège -31, phrase de fin -27 → la musique seule ≈ -20, 5 dB sous les bruitages
// (le saut à -15) ; elle s'efface encore de 7 dB sous chacun d'eux : 12 dB d'écart quand le jeu fait un son
const LEVEL = { drums: -4.7, bass: -9.6, keys: -3.9, arp: 5.5, lead: 2.3, game: 0, ui: 0 };
const GROUP = { drums: 'music', bass: 'music', keys: 'music', arp: 'music', lead: 'music', game: 'sfx', ui: 'sfx' };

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
// deux mesures par astuce : la mesure A (Fmaj9 → G6/9) puis la mesure B (Em9 → Am9).
// Les astuces commencent aux mesures 1, 3, 5, 7 ; la fin (mesure 9) et l'accroche (mesure 0) font le cycle à cheval sur la boucle.
const CH = {
  F: { root: 41, v: [57, 60, 64, 67] }, //  Fmaj9 : la do mi sol, fa à la basse
  G: { root: 43, v: [57, 59, 62, 64] }, //  G6/9  : la si ré mi, sol à la basse
  Em: { root: 40, v: [55, 59, 62, 66] }, // Em9   : sol si ré fa#, mi à la basse
  Am: { root: 45, v: [55, 59, 60, 64] }, // Am9   : sol si do mi, la à la basse
};
const isB = (bar) => (((bar - 1) % 2) + 2) % 2 === 1;
const chordOf = (bar, half) => CH[isB(bar) ? ['Em', 'Am'][half] : ['F', 'G'][half]];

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
  // --- la petite phrase de fin (mesure 9), qui se pose sur le premier temps de l'accroche
  PART = 'lead';
  const t9 = 9 * BAR, E8 = BEAT / 2;
  const phrase = [[0, 1, 81], [1, 1, 84], [2, 2, 88], [4, 1, 86], [5, 1, 84], [6, 1, 83], [7, 1, 79], [8, 3, 76]];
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
const WORLD = new Set(['jump', 'land', 'bonk', 'corner', 'die', 'fall']); // les sons « du jeu » ralentissent avec lui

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
        if (e.type === 'press') {
          add(e.t, 'key', side); add(e.t + 0.09, 'keyUp', side);
          const now = E.some((j) => j.type === 'jump' && Math.abs(j.t - e.t) < 1e-6);
          const soon = E.some((j) => j.type === 'jump' && j.t > e.t + 1e-6 && j.t - e.t <= 0.1 + 1e-6);
          if (!now) add(e.t, soon ? 'save' : 'nope', side);
        }
        if (e.type === 'jump') add(e.t, 'jump', side);
        if (e.type === 'land') add(e.t, 'land', side);
        if (e.type === 'wall' && e.y < 30) add(e.t, 'bonk', side); // un choc hors de l'image ne s'entend pas
        if (e.type === 'corner') add(e.t, 'corner', side);
        if (e.type === 'die') add(e.t, 'die', side);
      }
      // la chute : le sifflet descend depuis la perte d'appui (bord quitté ou mur heurté) jusqu'à la sortie de l'image
      if (R.fell) {
        const lost = E.filter((e) => (e.type === 'leave' || (e.type === 'wall' && e.y < 30)) && e.t < R.fell.t).pop();
        const s0 = lost.t + 0.12, s1 = R.fell.t;
        for (const u0 of crossings(seg, s0)) {
          const u1 = crossings(seg, s1).find((u) => u > u0);
          if (u1 !== undefined) list.push({ T: seg.t0 + u0, u: u0, seg, type: 'fall', side, v: S.speedAt(seg, u0), len: clamp(u1 - u0 + 0.08, 0.35, 0.9) });
        }
      }
    }
    if (seg.id === 'end') continue;
    // ✓ / ✗ : au moment où l'image les fait apparaître (le dernier passage en avançant, comme index.html)
    const k = seg.scen, off = run.off, on = run.on, ev = (R, type, n = 0) => R.events.filter((e) => e.type === type)[n];
    const fail = k === 'hitbox' ? off.dead.t + 0.09 : off.fell.t;
    const ok = k === 'buffer' ? ev(on, 'land', 1).t : k === 'corner' ? ev(on, 'corner').t + 0.12 : ev(on, 'land').t;
    addLast(fail, 'buzz', 'off');
    addLast(ok, 'chime', 'on');
    // les étiquettes : le chronomètre du bord (#1) égrène les millisecondes, la mesure du coin (#4) apparaît
    if (seg.id === 'coyote') {
      const leave = ev(off, 'leave').t, press = ev(off, 'press').t;
      for (const side of ['off', 'on']) {
        add(leave, 'pop', side);
        for (let ms = 10; ms < (press - leave) * 1000 - 2; ms += 10) add(leave + ms / 1000, 'tick', side);
      }
    }
    if (seg.id === 'corner') for (const side of ['off', 'on']) add(ev(off, 'wall').t - 0.03, 'pop', side);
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
  // quand plusieurs bruitages tombent ensemble, les moins importants s'effacent de 4 dB (priorité, comme dans un moteur de jeu)
  for (const c of out) {
    if (c.type === 'key' || c.type === 'keyUp') continue;
    if (out.some((d) => d !== c && Math.abs(d.T - c.T) < 0.015 && PRIO.indexOf(d.type) < PRIO.indexOf(c.type))) c.att = -4;
  }
  return out;
}
const PRIO = ['die', 'bonk', 'corner', 'chime', 'buzz', 'jump', 'land', 'nope', 'save', 'fall', 'key', 'keyUp', 'pop', 'tick', 'whoosh', 'slowIn', 'slowOut'];

// --- les voix des bruitages ; p = facteur de ralenti (fréquences × p, durées ÷ p)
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
  corner(p) { // le coup de pouce : deux notes qui montent, très courtes
    const f = (t) => p * mtof(t * p < 0.05 ? 84 : 91), o = pulse(f, 0.125), lp = svfF(6000 * p, 0.7, 0);
    return [0.2 / p, (t) => { const x = t * p; return lp(o(t)) * 0.32 * (x < 0.05 ? 1 : Math.exp(-(x - 0.05) / 0.05)); }];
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
  key() { // la touche : le clic mécanique (bruit dans le médium, petit corps, un peu de grave)
    const bp = svfF(2600, 1.4, 1), b = sine((t) => 1250 * (1 + 0.3 * Math.exp(-t / 0.004))), lo = sine((t) => 180 * (1 + Math.exp(-t / 0.006)));
    return [0.1, (t) => Math.tanh(2 * (bp(wn()) * 0.55 * Math.exp(-t / 0.012) + b(t) * 0.2 * Math.exp(-t / 0.025) + lo(t) * 0.3 * Math.exp(-t / 0.03))) / 2];
  },
  keyUp() { // la touche relâchée, plus douce et plus aiguë
    const bp = svfF(3600, 1.4, 1), b = sine(1600);
    return [0.07, (t) => Math.tanh(2 * (bp(wn()) * 0.4 * Math.exp(-t / 0.008) + b(t) * 0.15 * Math.exp(-t / 0.016))) / 2];
  },
  nope() { // appui ignoré : deux petites notes sourdes qui descendent
    const o = pulse((t) => (t < 0.06 ? 196 : 147), 0.5), lp = svfF(1400, 0.7, 0);
    const env = (t) => (t < 0.056 ? 1 : t < 0.06 ? 1 - 0.6 * (t - 0.056) / 0.004 : t < 0.064 ? 0.4 + 0.6 * (t - 0.06) / 0.004 : Math.exp(-(t - 0.064) / 0.04));
    return [0.17, (t) => lp(o(t)) * 0.28 * env(t)];
  },
  save() { // appui gardé en mémoire : un petit « bip » qui monte
    const o = pulse((t) => mtof(t < 0.04 ? 88 : 93), 0.25), lp = svfF(5000, 0.7, 0);
    return [0.12, (t) => lp(o(t)) * 0.16 * (t < 0.04 ? 1 : Math.exp(-(t - 0.04) / 0.03))];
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
  tick() { // le chronomètre (une tranche de 10 ms de jeu) : un petit bloc de bois aigu
    const s = sine(2300), bp = svfF(5200, 1.2, 1);
    return [0.07, (t) => s(t) * 0.3 * Math.exp(-t / 0.02) + bp(wn()) * 0.15 * Math.exp(-t / 0.004)];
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
// niveau (dB) de chaque bruitage, réglé en mesurant chacun seul (fenêtre de 100 ms, pondération K) : le saut à -15 LUFS,
// le pic -13, le choc -14, l'atterrissage -17, la touche -21, le chronomètre -24… (à gain final nul) ; le saut retouché à -16
export const SFX_DB = { jump: -5, land: -5.5, bonk: -3.5, corner: -4.1, die: -8.3, fall: -6.9, key: -3.4, keyUp: -2.9, nope: -7.3, save: -3.2, chime: -4.5, buzz: -9.5, pop: -7, tick: -6.3, whoosh: -11.2, slowIn: -11.8, slowOut: -8.9 };

function sfx() {
  const list = cues();
  for (const c of list) {
    const world = WORLD.has(c.type);
    PART = world ? 'game' : 'ui';
    const p = world ? clamp(c.v ** 0.33, 0.45, 1) : 1;
    const [len, gen] = VOICE[c.type](p, c);
    // slowOut finit à l'instant de sortie du ralenti ; le clic de la touche précède d'une image la réaction du jeu (12 ms)
    const t0 = c.type === 'slowOut' ? c.T - 0.4 : c.type === 'key' ? c.T - 0.012 : c.T;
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
const REW = S.SEG.find((g) => g.id === 'coyote');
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
