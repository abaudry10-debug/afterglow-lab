// La bande-son du clip « The car behind you is cheating », écrite en code (aucun fichier son).
//  - Le jeu : le moteur de chaque voiture (sa hauteur suit sa vraie vitesse dans la course simulée, et monte avec le
//    coup de pouce de la ligne : la voiture rose « hurle » quand elle revient de l'arrière), placé à gauche ou à
//    droite selon sa place à l'écran ; les dépassements, les tête-à-queue (crissement), les arrivées (cloche).
//    Tout est calé sur les événements de sim.js, aux instants où l'image les montre (plan.js).
//  - L'interface : rembobinage (bande qui recule), arrêt sur image, touches du clavier pour la ligne de code,
//    « DELETED » (coupure), « BACK ON » (remise sous tension), petits souffles des titres.
//  - La musique (96 à la noire, ré mineur), bien en dessous des bruitages : complète pendant la course, elle se tait
//    au rembobinage, ne garde qu'une nappe quand la ligne est supprimée (la course « seule » est vide), repart à
//    l'arrivée serrée, et sa dernière mesure (la) retombe sur ré au début de l'accroche.
// Rendu en boucle : ce qui dépasse la fin revient au début, le clip boucle sans coupure.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../sim.js');
const PL = require('../plan.js');
export const RUN = PL.setup();

export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const B = PL.BEAT;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
let seed = 20261216;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wn = () => rnd() * 2 - 1;

const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const MUS = bus(), SFX = bus(), ENG = bus(), ROOM = bus();
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean)); // music,engine,sfx
export const INFO = { cues: [] };

function play(dest, t0, len, gen, o = {}) {
  const tag = dest === MUS ? 'music' : dest === ENG ? 'engine' : 'sfx';
  if (MUTE.has(tag)) return;
  const { pan = 0, gain = 1, room = 0 } = o;
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan), fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo;
    const j = wrap(i0 + k);
    dest.l[j] += s * gl; dest.r[j] += s * gr;
    if (room) { ROOM.l[j] += s * gl * room; ROOM.r[j] += s * gr * room; }
  }
}
function svf(f, q, mode) {
  let ic1 = 0, ic2 = 0;
  return (x, ff = f) => {
    const g = Math.tan((Math.PI * Math.min(ff, 0.45 * SR)) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

// ======================================================================
// LE JEU : les moteurs
// ======================================================================
// paramètres de contrôle tous les 1/1000 s : pour chaque voiture, fréquence, volume, place à l'écran
function engines() {
  const CR = 1000, n = Math.ceil(DUR * CR);
  const F = [0, 1, 2, 3].map(() => new Float32Array(n)), G = [0, 1, 2, 3].map(() => new Float32Array(n)), PAN = [0, 1, 2, 3].map(() => new Float32Array(n));
  for (let k = 0; k < n; k++) {
    const T = k / CR, { seg, u } = PL.segAt(T), R = RUN[seg.race], t = PL.raceTime(seg, u);
    const rew = PL.rewinding(seg, u), hold = seg.id === 'xray' && u >= PL.REW && u < PL.REW + PL.XRAY.hold;
    for (let j = 0; j < 4; j++) {
      const st = S.state(R, j, t), p = S.pose(st.d, S.CARS[j].lane);
      F[j][k] = 38 + st.v * 1.25;                                  // la vraie vitesse (coup de pouce compris)
      let g = 0.16 + 0.10 * clamp(st.v / 90);
      if (j === 0) g *= 1.25;                                      // YOU un peu devant
      if (st.m > 1.12) g *= 1 + 1.2 * clamp((st.m - 1.12) / 0.4); // la voiture poussée s'entend
      if (rew) g *= 0;
      if (hold) g *= 0.25;
      G[j][k] = g; PAN[j][k] = clamp((p.x / S.W) * 2 - 1, -1, 1) * 0.7;
    }
  }
  for (let j = 0; j < 4; j++) {
    const lp = svf(400, 0.9, 0), hp = svf(60, 0.7, 2), Fj = F[j], Gj = G[j], Pj = PAN[j];
    let ph = rnd(), ph2 = rnd(), gs = 0, fs = Fj[0];
    const det = [1, 1.004, 0.997, 1.007][j];
    play(ENG, 0, DUR, (t) => {
      const k = Math.min(n - 1, Math.floor(t * CR));
      fs += (Fj[k] * det - fs) * 0.004; gs += (Gj[k] - gs) * 0.003;
      ph += fs / SR; if (ph >= 1) ph -= 1;
      ph2 += (fs * 0.5) / SR; if (ph2 >= 1) ph2 -= 1;
      // un moteur : dents de scie + pulsation à demi-fréquence (les cylindres) + un peu de souffle
      const saw = 2 * ph - 1, sub = ph2 < 0.3 ? 1 : -0.43;
      const x = saw * 0.6 + sub * 0.5 + wn() * 0.25;
      return hp(lp(x, 180 + fs * 5)) * gs;
    }, { gain: 0.9 });
  }
  return { F, G, PAN, n, CR };
}

// ======================================================================
// LE JEU : les événements
// ======================================================================
function whoosh(T, pan, gain = 1, up = true) {
  const bp = svf(800, 2.2, 1);
  play(SFX, T - 0.18, 0.5, (t) => {
    const k = t / 0.5, f = up ? 500 + 2600 * k * k : 3000 - 2500 * k;
    return bp(wn(), f) * Math.sin(Math.PI * k) ** 2 * 0.7;
  }, { pan, gain, room: 0.2 });
}
function screech(T, pan, dur = 1.1) {
  const bp1 = svf(1600, 9, 1), bp2 = svf(2400, 12, 1);
  play(SFX, T, dur + 0.15, (t) => {
    const w = 1 + 0.06 * Math.sin(TAU * 9 * t) + 0.03 * Math.sin(TAU * 23 * t);
    const e = clamp(t / 0.03) * (t < dur ? 1 - 0.5 * (t / dur) : Math.max(0, 1 - (t - dur) / 0.15));
    return (bp1(wn(), 1500 * w) * 0.9 + bp2(wn(), 2350 * w) * 0.6) * e * 0.32;
  }, { pan, room: 0.25 });
}
function bell(T, pan, m = 86, gain = 1) {
  let ph = 0, pm = 0; const f = mtof(m);
  play(SFX, T, 1.4, (t) => {
    const v = Math.sin(TAU * ph + 2.2 * Math.exp(-t * 6) * Math.sin(TAU * pm));
    ph += f / SR; pm += (f * 3.5) / SR;
    return v * env(t, 0.003, 0.4) * 0.32;
  }, { pan, gain, room: 0.5 });
}
function blip(T, m, gain = 1, pan = 0, len = 0.12) {
  let ph = 0; const f = mtof(m);
  play(SFX, T, len, (t) => { ph += f / SR; return (ph % 1 < 0.5 ? 1 : -1) * env(t, 0.002, len / 3) * 0.12; }, { pan, gain, room: 0.3 });
}
function key(T, gain = 1) {
  const hp = svf(2500, 0.8, 2);
  play(SFX, T, 0.05, (t) => hp(wn()) * env(t, 0.001, 0.008) * 0.5 + Math.sin(TAU * 180 * t) * env(t, 0.001, 0.01) * 0.25, { gain });
}
function tape(T, len) { // le rembobinage : une bande qui recule (hauteur qui monte, gazouillis)
  let ph = 0; const bp = svf(1000, 4, 1);
  play(SFX, T, len, (t) => {
    const k = t / len, f = 300 + 1800 * k;
    ph += f / SR;
    const chirp = Math.sin(TAU * ph) * (0.5 + 0.5 * Math.sin(TAU * 31 * t));
    return (chirp * 0.18 + bp(wn(), f * 1.5) * 0.35) * Math.sin(Math.PI * clamp(k)) ** 0.6;
  }, { gain: 0.9, room: 0.2 });
}
function freeze(T) { // arrêt sur image : un « clac » puis un halo
  const lp = svf(900, 0.8, 0);
  play(SFX, T, 0.25, (t) => lp(wn()) * env(t, 0.001, 0.03) * 0.9);
  let a = 0, b = 0;
  play(SFX, T, 1.3, (t) => { a += mtof(74) / SR; b += mtof(81) / SR; return (Math.sin(TAU * a) + Math.sin(TAU * b) * 0.7) * env(t, 0.05, 0.45) * 0.06; }, { room: 0.6 });
}
function cut(T) { // « DELETED » : une coupure grave, comme un courant qui saute
  let ph = 0; const lp = svf(2500, 0.7, 0);
  play(SFX, T, 0.5, (t) => { ph += (180 * Math.exp(-t * 6) + 40) / SR; return Math.sin(TAU * ph) * env(t, 0.002, 0.14) * 0.7 + lp(wn()) * env(t, 0.001, 0.02) * 0.5; }, { room: 0.3 });
}
function powerOn(T) { // « BACK ON » : une montée
  let ph = 0;
  play(SFX, T, 0.45, (t) => { ph += (120 + 900 * (t / 0.45) ** 2) / SR; return (ph % 1 < 0.5 ? 1 : -1) * Math.sin(Math.PI * t / 0.45) * 0.08; }, { room: 0.3 });
  blip(T + 0.42, 86, 1); blip(T + 0.52, 93, 0.8);
}

function cues() {
  const at = (seg, t) => PL.clipTimeOf(seg, t);
  for (const seg of PL.SEG) {
    const R = RUN[seg.race];
    for (const e of R.events) {
      const T = at(seg, e.t);
      if (T === null) continue;
      const st = S.state(R, e.car, e.t), pan = clamp((S.pose(st.d, 0).x / S.W) * 2 - 1, -1, 1) * 0.6;
      if (e.type === 'spin') { screech(T, pan, S.SPINS.find((q) => q.car === e.car).dur / Math.max(0.6, PL.speedAt(seg, T - seg.t0))); INFO.cues.push({ T, type: 'spin', car: e.car }); }
      if (e.type === 'pass' && e.t > 0.5) {
        // un dépassement de la voiture poussée : souffle + petit signal (aigu quand c'est YOU qui passe)
        whoosh(T, pan, e.car === 0 ? 0.8 : 1);
        blip(T, e.car === 0 ? 81 + (4 - e.rank) * 2 : 69 + (4 - e.rank) * 2, 0.9, pan);
        INFO.cues.push({ T, type: 'pass', car: e.car, rank: e.rank });
      }
      if (e.type === 'finish') { bell(T, pan, e.car === 0 ? 86 : 79, e.car === 0 ? 1.1 : 0.7); INFO.cues.push({ T, type: 'finish', car: e.car }); }
    }
  }
  // l'interface
  const sx = PL.seg('xray'), sy = PL.seg('you'), so = PL.seg('off'), sn = PL.seg('on'), se = PL.seg('end');
  tape(sx.t0, PL.REW); tape(sy.t0, PL.REW);
  freeze(sx.t0 + PL.REW);
  const L = S.LINE.length;
  for (let c = 0; c < L; c++) if (S.LINE[c] !== ' ') key(sx.t0 + 1.0 + (0.75 * c) / L + 0.01, 0.8);
  cut(so.t0 + 0.15); powerOn(sn.t0);
  // la 2e ligne des titres
  const D2 = { xray: 0.95, you: 1.6, off: 1.15, on: 1.2, end: 1.2 };
  for (const [id, d] of Object.entries(D2)) whoosh(PL.seg(id).t0 + d + 0.12, 0, 0.35, false);
  INFO.cues.push({ T: sx.t0, type: 'rewind' }, { T: sy.t0, type: 'rewind' }, { T: so.t0, type: 'cut' }, { T: sn.t0, type: 'power' });
}

// ======================================================================
// LA MUSIQUE
// ======================================================================
// les accords, par scène (en temps) : la dernière mesure (la) mène au ré de l'accroche
const CH = { Dm: [50, 57, 62, 65, 69], Bb: [46, 53, 58, 62, 65], F: [41, 53, 57, 60, 65], C: [48, 55, 60, 64, 67], Gm: [43, 55, 58, 62, 67], A: [45, 57, 61, 64, 69] };
const PROG = [
  [0, 4, 'Dm'], [4, 8, 'Bb'],                 // accroche
  [8, 9, null], [9, 13, 'F'], [13, 17, 'C'],  // rembobinage, l'arrêt sur image, la ligne
  [17, 18, null], [18, 22, 'Dm'], [22, 26, 'Bb'],
  [26, 32, 'Gm'],                             // la ligne supprimée : la nappe seule
  [32, 34, 'F'], [34, 36, 'C'],               // l'arrivée serrée
  [36, 38, 'Dm'], [38, 40, 'Bb'], [40, 42, 'A'],
];
const FULL = (b) => !(b >= 26 && b < 32) && !(b >= 8 && b < 9) && !(b >= 17 && b < 18) && !(b >= 9.8 && b < 11); // pendant l'arrêt sur image : rien que la nappe
function music() {
  for (const [b0, b1, name] of PROG) {
    if (!name) continue;
    const ch = CH[name], t0 = b0 * B, len = (b1 - b0) * B;
    // la nappe : dents de scie désaccordées, filtrées
    for (const [i, m] of ch.slice(1).entries()) {
      const lp = svf(900, 0.7, 0); let p1 = rnd(), p2 = rnd();
      const f = mtof(m + 12 * (m < 55 ? 1 : 0));
      play(MUS, t0, len + 0.3, (t) => {
        p1 += (f * 1.003) / SR; p2 += (f * 0.997) / SR; p1 %= 1; p2 %= 1;
        return lp((2 * p1 - 1 + 2 * p2 - 1) * 0.5, 700 + 500 * Math.sin(TAU * t / (len * 2))) * clamp(t / 0.08) * 0.055;
      }, { pan: (i - 1.5) * 0.35, room: 0.5 });
    }
    // basse, batterie, arpège : sur les temps « pleins »
    for (let b = b0; b < b1; b += 0.5) {
      if (!FULL(b)) continue;
      const T = b * B;
      { // basse en croches
        const m = ch[0] - 12 + (Math.floor(b * 2) % 4 === 3 ? 12 : 0); let ph = 0; const lp = svf(300, 1.2, 0); const f = mtof(m + 12);
        play(MUS, T, B * 0.45, (t) => { ph += f / SR; ph %= 1; return lp(2 * ph - 1, 200 + 1600 * Math.exp(-t * 14)) * env(t, 0.004, 0.18) * 0.32; });
      }
      if (b % 1 === 0) { // grosse caisse
        let ph = 0;
        play(MUS, T, 0.3, (t) => { ph += (50 + 110 * Math.exp(-t * 32)) / SR; return Math.sin(TAU * ph) * env(t, 0.002, 0.11) * 0.75; });
      }
      if (b % 2 === 1) { // caisse claire (2 et 4)
        const bp = svf(1800, 0.8, 1);
        play(MUS, T, 0.25, (t) => (bp(wn()) * 0.8 + Math.sin(TAU * 190 * t) * 0.3) * env(t, 0.002, 0.06) * 0.5, { room: 0.6 });
      }
      { // charleston
        const hp = svf(7000, 0.7, 2);
        play(MUS, T, 0.06, (t) => hp(wn()) * env(t, 0.001, 0.015) * (b % 1 ? 0.22 : 0.14), { pan: 0.25 });
      }
      for (let q = 0; q < 2; q++) { // arpège en doubles croches
        const m = ch[1 + ((Math.floor(b * 4) + q) % 4)] + 12, f = mtof(m); let ph = 0;
        play(MUS, T + q * B / 4, B * 0.22, (t) => { ph += f / SR; ph %= 1; return (ph < 0.25 ? 1 : -1) * env(t, 0.002, 0.05) * 0.05; }, { pan: q ? 0.4 : -0.4, room: 0.5 });
      }
    }
  }
}

// ======================================================================
// le mélange
// ======================================================================
export function renderMusic() {
  const eng = engines();
  // les moteurs ont été rendus au centre ; on les replace : le bus est mono (l = r), on le répartit selon la
  // moyenne des places, pondérée par le volume de chaque voiture (assez pour donner le côté de l'action)
  for (let i = 0; i < N; i++) {
    const k = Math.min(eng.n - 1, Math.floor((i / SR) * eng.CR));
    let p = 0, g = 0; for (let j = 0; j < 4; j++) { p += eng.PAN[j][k] * eng.G[j][k]; g += eng.G[j][k]; }
    const pan = g > 0 ? p / g : 0, x = ENG.l[i];
    ENG.l[i] = x * Math.min(1, 1 - pan); ENG.r[i] = x * Math.min(1, 1 + pan);
  }
  cues();
  music();
  // la salle : un écho court et diffus (deux retards croisés)
  const out = bus();
  const d1 = Math.round(0.083 * SR), d2 = Math.round(0.131 * SR);
  const rl = new Float32Array(N), rrr = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    rl[i] = ROOM.l[i] + 0.45 * rrr[wrap(i - d1)];
    rrr[i] = ROOM.r[i] + 0.45 * rl[wrap(i - d2)];
  }
  // la musique s'efface sous les gros bruitages (et toujours ~7 dB sous le jeu)
  const MUSG = 10 ** (-7 / 20);
  let duck = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]);
    const target = s > 0.25 ? 0.55 : 1;
    duck += (target - duck) * (target < duck ? 0.01 : 0.00008);
    out.l[i] = SFX.l[i] * 0.7 + ENG.l[i] * 0.8 + MUS.l[i] * MUSG * duck + rl[i] * 0.25;
    out.r[i] = SFX.r[i] * 0.7 + ENG.r[i] * 0.8 + MUS.r[i] * MUSG * duck + rrr[i] * 0.25;
  }
  // rien au-dessus de 16 kHz : les bruits blancs y feraient des crêtes entre les échantillons
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])); }
  return out;
}

// gain (dB) puis limiteur à anticipation (5 ms) : le gain est le minimum de ce qu'il faut sur la fenêtre à venir,
// relâché en 80 ms, puis moyenné sur la fenêtre (une rampe, jamais un saut : pas de crête entre les échantillons)
export function master(mix, gainDb, ceil = 10 ** (-1.6 / 20)) {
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
