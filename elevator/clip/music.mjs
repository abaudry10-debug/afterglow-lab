// La bande-son du clip « Why are game elevators SO slow? », écrite en code (aucun fichier son).
//  - Le jeu : la musique d'ascenseur (bossa en ré majeur, piano électrique FM, basse, balais, vibraphone), passée dans
//    un petit haut-parleur (bande 250 Hz – 4 kHz) : c'est le son de la cabine, pas une musique ajoutée. En ×5, la même
//    musique repart en accéléré (et une octave plus haut), puis se coupe net quand les portes s'ouvrent trop tôt.
//    Le ronronnement de la cabine suit sa vraie vitesse ; un « tic » par bloc chargé, qui monte avec le pourcentage ;
//    une alarme quand la mémoire est pleine ; le « ding », la porte, les pas de Pixel, sa chute (sifflet).
//    Tout est calé sur sim.js, aux instants où l'image les montre (plan.js).
//  - Le vide : une nappe grave pendant la chute et la fin, qui laisse la place à la musique d'ascenseur au raccord.
// Rendu en boucle : ce qui dépasse la fin revient au début, le clip boucle sans coupure.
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
const MUZ = bus(), SFX = bus(), HUM = bus(), PAD = bus(), ROOM = bus();
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean)); // muzak,sfx,hum,pad
export const INFO = { cues: [] };
const cue = (T, type, x = '') => INFO.cues.push({ T, type, x });

function play(dest, t0, len, gen, o = {}) {
  const tag = dest === MUZ ? 'muzak' : dest === HUM ? 'hum' : dest === PAD ? 'pad' : 'sfx';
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

// l'instant du clip où une scène montre l'heure t d'un trajet (début de scène compris)
function clipT(id, t, run) {
  const seg = PL.seg(id), r0 = PL.rideAt(seg, 0);
  if (r0.run === run && !r0.rew && Math.abs(r0.t - t) < 1e-6) return seg.t0;
  return PL.clipTimeOf(seg, t, run);
}

// ======================================================================
// LA MUSIQUE D'ASCENSEUR (le son de la cabine)
// ======================================================================
// en temps de la musique : 14 temps de trajet ; accords de 2 temps, rythme de bossa
const CH = { D: [50, 61, 64, 66, 69], Bm: [47, 57, 62, 66, 69], Em: [52, 59, 62, 66, 67], A7: [45, 55, 61, 64, 67] };
const PROG = ['D', 'Bm', 'Em', 'A7', 'D', 'Bm', 'Em', 'A7'];
const MEL = [[0, 78, 1.5], [1.5, 76, 0.5], [2, 74, 1], [3, 73, 1], [4, 71, 1.5], [5.5, 73, 0.5], [6, 76, 2],
  [8, 78, 1], [9, 81, 1], [10, 78, 1], [11, 74, 1], [12, 76, 1], [13, 73, 1]];
// joue les temps [b0, b1) de la musique, à partir de l'instant T0 du clip, accélérée de « speed » (et transposée de « tr »)
function muzak(T0, b0, b1, speed = 1, tr = 0, cutAt = Infinity) {
  const bt = B / speed, at = (b) => T0 + (b - b0) * bt;
  const ok = (b, len) => b >= b0 && b < b1 && at(b) < cutAt;
  const lenTo = (b, len) => Math.max(0.01, Math.min(len, cutAt - at(b)));
  for (let c = 0; c < PROG.length; c++) {
    const ch = CH[PROG[c]], b = c * 2;
    // le piano électrique (FM) : 0 et 1,5 temps (bossa), 3 notes de l'accord
    for (const [hb, len] of [[b, 1.2], [b + 1.5, 0.45]]) {
      if (!ok(hb)) continue;
      for (const [i, m] of ch.slice(1, 4).entries()) {
        const f = mtof(m + tr); let ph = rnd(), pm = 0;
        play(MUZ, at(hb) + i * 0.008, lenTo(hb, len * bt + 0.3), (t) => {
          ph += f / SR; pm += f / SR;
          return Math.sin(TAU * ph + 1.4 * Math.exp(-t * 5) * Math.sin(TAU * pm)) * env(t, 0.004, 0.5) * 0.09;
        }, { pan: (i - 1) * 0.3, room: 0.4 });
      }
    }
    // la basse : fondamentale, puis quinte
    for (const [hb, m] of [[b, ch[0]], [b + 1.5, ch[0] + 7]]) {
      if (!ok(hb)) continue;
      const f = mtof(m - 12 + tr); let ph = 0;
      play(MUZ, at(hb), lenTo(hb, 0.45 * bt + 0.1), (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.3 * Math.sin(2 * TAU * ph)) * env(t, 0.006, 0.25) * 0.3; });
    }
    // les balais : un frottement en croches, accent sur 2 et 4
    for (let q = 0; q < 4; q++) {
      const hb = b + q * 0.5; if (!ok(hb)) continue;
      const bp = svf(5000, 0.9, 1);
      play(MUZ, at(hb), 0.12, (t) => bp(wn()) * env(t, 0.004, q % 2 ? 0.02 : 0.035) * (q === 2 ? 0.18 : 0.1), { pan: 0.3 });
    }
  }
  // le vibraphone
  for (const [mb, m, len] of MEL) {
    if (!ok(mb)) continue;
    const f = mtof(m + tr); let ph = 0;
    play(MUZ, at(mb), lenTo(mb, len * bt + 0.4), (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.25 * Math.sin(4 * TAU * ph) * Math.exp(-t * 12)) * env(t, 0.003, 0.45) * (1 + 0.15 * Math.sin(TAU * 5.5 * t)) * 0.11; }, { pan: -0.2, room: 0.5 });
  }
}

// ======================================================================
// LES BRUITAGES
// ======================================================================
function ding(T, gain = 1, tr = 0) { // le « ding » de l'ascenseur : deux cloches (mi, do)
  for (const [d, m] of [[0, 88], [0.32, 84]]) {
    let ph = 0, pm = 0; const f = mtof(m + tr);
    play(SFX, T + d, 1.6, (t) => { ph += f / SR; pm += (f * 2.76) / SR; return Math.sin(TAU * ph + 0.9 * Math.exp(-t * 4) * Math.sin(TAU * pm)) * env(t, 0.002, 0.55) * 0.3; }, { gain, room: 0.6 });
  }
}
function doorSlide(T, gain = 1) {
  const bp = svf(600, 1.4, 1);
  play(SFX, T, 0.55, (t) => { const k = t / 0.5; return (bp(wn(), 400 + 900 * k) * 0.5 + Math.sin(TAU * 70 * t) * 0.1) * Math.sin(Math.PI * clamp(k)) * 0.8; }, { gain, pan: 0.2, room: 0.2 });
  const lp = svf(1200, 0.8, 0);
  play(SFX, T + 0.46, 0.15, (t) => lp(wn()) * env(t, 0.001, 0.025) * 0.6, { gain, pan: 0.2 }); // le butoir
}
function step(T, gain = 1) {
  const lp = svf(1800, 1.2, 0);
  play(SFX, T, 0.06, (t) => (lp(wn()) * 0.7 + Math.sin(TAU * 140 * t) * 0.4) * env(t, 0.001, 0.012) * 0.45, { gain, pan: 0.15 });
}
function tick(T, k, pan) { // un bloc chargé : la hauteur monte avec le pourcentage (gamme de ré majeur pentatonique)
  const scale = [0, 2, 4, 7, 9], idx = Math.floor(k * 14), m = 74 + 12 * Math.floor(idx / 5) + scale[idx % 5];
  let ph = 0; const f = mtof(m);
  play(SFX, T, 0.09, (t) => { ph += f / SR; return (ph % 1 < 0.5 ? 1 : -1) * env(t, 0.001, 0.018) * 0.05; }, { pan, room: 0.25 });
}
function alarm(T) { // mémoire pleine : deux bips graves
  for (const d of [0, 0.16]) { let ph = 0; play(SFX, T + d, 0.12, (t) => { ph += 392 / SR; return (ph % 1 < 0.5 ? 1 : -1) * env(t, 0.003, 0.05) * 0.09; }, { pan: -0.3 }); }
}
function whistle(T, len) { // la chute : un sifflet qui descend
  let ph = 0;
  play(SFX, T, len, (t) => { const k = t / len; ph += (1500 * Math.exp(-k * 1.6) + 200) / SR; return Math.sin(TAU * ph) * Math.min(1, t / 0.05) * (1 - k) ** 1.2 * 0.13; }, { room: 0.4 });
}
function boing(T) { // le petit « hop » quand il perd pied
  let ph = 0;
  play(SFX, T, 0.25, (t) => { ph += (300 + 500 * Math.exp(-t * 20)) / SR; return Math.sin(TAU * ph) * env(t, 0.002, 0.08) * 0.25; });
}
function scratch(T) { // la musique d'ascenseur se coupe net
  const bp = svf(1500, 3, 1);
  play(SFX, T, 0.3, (t) => { const k = t / 0.3; return bp(wn(), 2500 - 2000 * k) * Math.sin(Math.PI * k) * 0.5; }, { room: 0.2 });
}
function key(T, gain = 1) {
  const hp = svf(2500, 0.8, 2);
  play(SFX, T, 0.05, (t) => hp(wn()) * env(t, 0.001, 0.008) * 0.5 + Math.sin(TAU * 180 * t) * env(t, 0.001, 0.01) * 0.25, { gain });
}
function tape(T, len) { // le rembobinage
  let ph = 0; const bp = svf(1000, 4, 1);
  play(SFX, T, len, (t) => {
    const k = t / len, f = 300 + 1800 * k;
    ph += f / SR;
    const chirp = Math.sin(TAU * ph) * (0.5 + 0.5 * Math.sin(TAU * 31 * t));
    return (chirp * 0.18 + bp(wn(), f * 1.5) * 0.35) * Math.sin(Math.PI * clamp(k)) ** 0.6;
  }, { gain: 0.9, room: 0.2 });
}
function whoosh(T, gain = 1) {
  const bp = svf(800, 2.2, 1);
  play(SFX, T - 0.18, 0.5, (t) => { const k = t / 0.5; return bp(wn(), 3000 - 2500 * k) * Math.sin(Math.PI * k) ** 2 * 0.7; }, { gain, room: 0.2 });
}
function chord(T, ms, len, gain = 1) { // 100 % : un accord lumineux en arpège
  ms.forEach((m, i) => { let ph = 0, pm = 0; const f = mtof(m); play(SFX, T + i * 0.06, len, (t) => { ph += f / SR; pm += (f * 2) / SR; return Math.sin(TAU * ph + 0.5 * Math.exp(-t * 3) * Math.sin(TAU * pm)) * env(t, 0.01, 0.9) * 0.08; }, { gain, pan: (i / (ms.length - 1) - 0.5) * 0.8, room: 0.7 }); });
}

// le ronronnement de la cabine : sa hauteur et son volume suivent la vitesse de la cabine montrée
function hum() {
  const CR = 1000, n = Math.ceil(DUR * CR), V = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const T = k / CR, { seg, u } = PL.segAt(T), r = PL.rideAt(seg, u), R = RUN[r.run];
    if (r.rew) { V[k] = 0; continue; }
    const t = Math.max(0, r.t), v = Math.abs(S.cabY(R, t + 0.005) - S.cabY(R, t)) / 0.005; // pixels de jeu par seconde
    V[k] = v;
  }
  const lp = svf(300, 0.8, 0); let ph = 0, ph2 = 0, vs = 0;
  play(HUM, 0, DUR, (t) => {
    const k = Math.min(n - 1, Math.floor(t * CR)); vs += (V[k] - vs) * 0.002;
    const g = clamp(vs / 50) ** 0.7, f = 48 + vs * 0.35;
    ph += f / SR; ph2 += (f * 1.5) / SR;
    return lp((2 * (ph % 1) - 1) * 0.5 + Math.sin(TAU * ph2) * 0.3 + wn() * 0.15, 120 + vs * 4) * g * 0.5;
  });
}

function cues() {
  const R = RUN.real, F = RUN.fast;
  // le trajet normal : la musique d'ascenseur dès la 1re image (la cabine roule depuis T0 s : on entre au bon temps)
  const tArr = clipT('arrive', R.D, 'real');
  const b0 = PL.T0 / B;
  muzak(0, b0, 16, 1, 0, tArr);
  cue(0, 'muzak');
  // la fin du rembobinage final retombe sur la musique : les temps qui précèdent T0 (rejoués en boucle à la fin)
  muzak(DUR - PL.T0, 0, b0, 1, 0);
  ding(tArr); cue(tArr, 'ding');
  chord(tArr + 0.05, [62, 66, 69, 73, 76, 81], 2.2, 1);
  const tOpen = clipT('arrive', R.tOpen, 'real'); doorSlide(tOpen); cue(tOpen, 'door');
  for (let t = R.tWalk; t < R.tStop; t += 0.15) { const T = clipT('arrive', t, 'real'); if (T !== null) step(T, 0.8); }
  // l'expérience ×5 : la même musique, accélérée, coupée quand les portes s'ouvrent
  const sf = PL.seg('fast'), fT0 = sf.t0 + PL.REW;
  const fOpen = clipT('fast', F.tOpen, 'fast'), fArr = clipT('fast', F.D, 'fast');
  muzak(fT0, 0, 14, S.FAST * 0.75, 12, fArr);
  scratch(fArr); ding(fArr + 0.02, 0.9); cue(fArr, 'ding-fast');
  doorSlide(fOpen); cue(fOpen, 'door-fast');
  for (let t = F.tWalk; t < F.tFall; t += 0.15) { const T = clipT('fast', t, 'fast'); if (T !== null) step(T, 0.8); }
  const fFall = clipT('fast', F.tFall, 'fast');
  boing(fFall); whistle(fFall + 0.05, 2.4); cue(fFall, 'fall');
  // le niveau finit de charger… trop tard : un « ding » plus grave et plus doux
  const tLate = clipT('end', S.TLOAD, 'fast'); ding(tLate, 0.6, -7); cue(tLate, 'too-late');
  // les blocs chargés et la mémoire pleine, seulement quand on les voit (murs transparents)
  for (const seg of PL.SEG) {
    let prev = PL.rideAt(seg, 0), lastTick = -1, wasFull = S.memFull(Math.max(0, prev.t));
    for (let u = 0.001; u < seg.t1 - seg.t0; u += 0.001) {
      const cur = PL.rideAt(seg, u), T = seg.t0 + u;
      const vis = PL.walls(seg, u) < 0.5 && !cur.rew && !prev.rew;
      if (vis && cur.t > prev.t) {
        const a = Math.floor(S.loaded2(Math.max(0, prev.t))), b = Math.floor(S.loaded2(Math.max(0, cur.t)));
        // un tic par bloc, mais pas plus de 16 par seconde (au-delà, ils se fondent)
        if (b > a && T - lastTick > 1 / 16) { tick(T, b / S.N2, ((b * 7) % 11) / 11 - 0.5); lastTick = T; }
        const full = S.memFull(cur.t);
        if (full && !wasFull) { alarm(T); cue(T, 'full'); }
        wasFull = full;
      }
      prev = cur;
    }
  }
  // l'interface
  tape(sf.t0, PL.REW); const se = PL.seg('end'); tape(se.t1 - PL.REW_END, PL.REW_END);
  cue(sf.t0, 'rewind'); cue(se.t1 - PL.REW_END, 'rewind');
  const D2 = { xray: 1.25, arrive: 0.9, end: 1.25 };
  for (const [id, d] of Object.entries(D2)) whoosh(PL.seg(id).t0 + d + 0.12, 0.35);
  whoosh(sf.t0 + PL.REW + 0.17, 0.35);
}

// la nappe du vide : de la chute jusqu'au rembobinage final (ré, la, mi : froid et ouvert)
function pad() {
  const F = RUN.fast, a = clipT('fast', F.tFall, 'fast') + 0.2, se = PL.seg('end'), b = se.t1 - PL.REW_END + 0.2;
  for (const [i, m] of [38, 45, 52, 57, 64].entries()) {
    const lp = svf(500, 0.7, 0); let p1 = rnd(), p2 = rnd(); const f = mtof(m), len = b - a;
    play(PAD, a, len, (t) => {
      p1 += (f * 1.004) / SR; p2 += (f * 0.996) / SR; p1 %= 1; p2 %= 1;
      const e = clamp(t / 1.2) * clamp((len - t) / 0.5);
      return lp((2 * p1 - 1 + 2 * p2 - 1) * 0.5, 300 + 400 * Math.sin(TAU * t / 6) ** 2) * e * 0.07;
    }, { pan: (i - 2) * 0.3, room: 0.6 });
  }
}

// ======================================================================
// le mélange
// ======================================================================
export function renderMusic() {
  hum();
  cues();
  pad();
  // la musique d'ascenseur sort d'un petit haut-parleur
  for (const ch of [MUZ.l, MUZ.r]) { const hp = svf(250, 0.7, 2), lp = svf(4200, 0.8, 0); for (let i = 0; i < N; i++) ch[i] = lp(hp(ch[i])); }
  const out = bus();
  const d1 = Math.round(0.083 * SR), d2 = Math.round(0.131 * SR);
  const rl = new Float32Array(N), rrr = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    rl[i] = ROOM.l[i] + 0.45 * rrr[wrap(i - d1)];
    rrr[i] = ROOM.r[i] + 0.45 * rl[wrap(i - d2)];
  }
  // la musique d'ascenseur s'efface un peu sous les gros bruitages
  let duck = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]);
    const target = s > 0.25 ? 0.6 : 1;
    duck += (target - duck) * (target < duck ? 0.01 : 0.00008);
    out.l[i] = SFX.l[i] * 0.7 + MUZ.l[i] * 0.55 * duck + HUM.l[i] * 0.6 + PAD.l[i] * 0.8 + rl[i] * 0.25;
    out.r[i] = SFX.r[i] * 0.7 + MUZ.r[i] * 0.55 * duck + HUM.r[i] * 0.6 + PAD.r[i] * 0.8 + rrr[i] * 0.25;
  }
  // rien au-dessus de 16 kHz : les bruits blancs y feraient des crêtes entre les échantillons
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])); }
  return out;
}

// gain (dB) puis limiteur à anticipation (5 ms) : repris de rubber-band/clip/music.mjs (rampe, pas de crête entre échantillons)
export function master(mix, gainDb, ceil = 10 ** (-1.6 / 20)) {
  const g = 10 ** (gainDb / 20), L = new Float32Array(N), R = new Float32Array(N);
  const look = Math.round(0.005 * SR), rel = Math.exp(-1 / (0.08 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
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
