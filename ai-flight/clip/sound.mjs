// La bande-son du clip « Pick a bird. Only 1 makes it. », écrite en code : aucun son extérieur.
// Les bruitages sortent des vrais événements de la course (plan.js) : chaque crash, chaque battement d'ailes, chaque
// porte passée par le gagnant ; un fond synthwave à 120 BPM (la m, fa, do, sol) qui se construit, se vide avant le mur,
// et revient en grand quand il n'en reste qu'un.
// Outils (filtre, lecture en boucle, limiteur, mixage) repris de map-scale/clip/sound.mjs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const req = createRequire(import.meta.url);
const PL = req('../plan.js'), S = req('../sim.js');
const D = JSON.parse(readFileSync(new URL('../trained.json', import.meta.url)));
const R = PL.setup(D);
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




const B = PL.BEAT, seg = (id) => PL.seg(id);
const W = R.birds[R.winner];
const T49 = PL.clipTimeOf(W.gates[48]), TFIN = PL.clipTimeOf(W.end), TCR = PL.clipTimeOf(PL.CRASH49);
const BR = seg('brain').t0;
const CUE = { eyes: seg('eyes').t0, brain: BR, g1: BR + 6 * B, g4: BR + 8 * B, g11: BR + 10 * B, wall: seg('wall').t0, slow: seg('slow').t0, crash: TCR, only: T49, fin: TFIN, end: seg('end').t0 + 3 * B };
export { CUE };

// ── les bruitages ──
function boom(T, gain = 1, f0 = 90, len = 0.8) {
  let ph = 0;
  play(SFX, T, len, (t) => { ph += TAU * (f0 * Math.exp(-t * 5) + 38) / SR; return Math.sin(ph) * env(t, 0.003, 0.25); }, { gain });
  INFO.cues.push({ T, type: 'boom' });
}
function whoosh(T, len, up = true, gain = 0.5, pan = 0) {
  const bp = svf(400, 1.4, 1);
  play(SFX, T, len, (t) => { const k = t / len; bp.freq(up ? 300 + 3800 * k * k : 4000 - 3600 * k); return bp(wn()) * Math.sin(Math.PI * k) ** 1.5 * 1.2; }, { gain, pan });
  INFO.cues.push({ T, type: 'whoosh' });
}
function bell(T, notes, len, gain = 0.5) {
  const parts = [[1, 1], [2.76, 0.4], [5.4, 0.22], [8.93, 0.1]];
  notes.forEach((m, k) => play(SFX, T + k * 0.02, len, (t) => parts.reduce((s, [r, a]) => s + Math.sin(TAU * mtof(m) * r * t) * a * env(t, 0.002, 0.9 / r ** 0.6), 0), { gain: gain / notes.length ** 0.5, pan: (k % 2 ? 0.2 : -0.2) }));
  INFO.cues.push({ T, type: 'bell' });
}
function stab(T, notes, gain = 0.45) {
  const lp = svf(2400, 0.9, 0); const ph = notes.map(() => 0);
  play(SFX, T, 0.5, (t) => { lp.freq(600 + 3000 * Math.exp(-t * 9)); let s = 0; notes.forEach((m, k) => { ph[k] += mtof(m) / SR; s += 2 * (ph[k] % 1) - 1; }); return lp(s / notes.length) * env(t, 0.004, 0.16) * 1.6; }, { gain });
  INFO.cues.push({ T, type: 'stab' });
}
function riser(T, len, gain = 0.4) {
  let ph = 0; const bp = svf(800, 2, 1);
  play(SFX, T, len, (t) => { const k = t / len; ph += (110 * 2 ** (k * 2)) / SR; bp.freq(400 + 3500 * k * k); return (bp(wn()) * 0.8 + (2 * (ph % 1) - 1) * 0.22) * k ** 1.8; }, { gain });
  INFO.cues.push({ T, type: 'riser' });
}
// un crash : un choc sourd, un claquement de verre et des plumes ; n oiseaux au même instant → plus gros, plus large
function crash(T, n, slow, pan) {
  const g = slow ? 0.45 : Math.min(0.5, 0.16 + 0.06 * Math.sqrt(n)), sl = slow ? 0.55 : 1;
  let ph = 0; const hp = svf(2500, 0.8, 2), bp = svf(5200, 3, 1);
  play(SFX, T, slow ? 1.2 : 0.5, (t) => {
    ph += TAU * (70 + 120 * Math.exp(-t * 30 * sl)) * sl / SR;
    return Math.sin(ph) * env(t, 0.002, 0.09 / sl) * 0.9 + hp(wn()) * env(t, 0.0005, 0.03 / sl) * 0.6 + bp(wn()) * env(t, 0.01, 0.12 / sl) * 0.35 * Math.min(2, n ** 0.5);
  }, { gain: g, pan });
  INFO.cues.push({ T, type: 'crash', n, g });
}
// un battement d'ailes : un souffle très court
function flap(T, gain, pan) {
  const bp = svf(1400, 1.2, 1);
  play(SFX, T, 0.09, (t) => bp(wn()) * env(t, 0.008, 0.025), { gain, pan });
}
// une porte passée par le gagnant : une note de la gamme de la mineure qui monte avec les portes
const SCALE = [0, 3, 5, 7, 10];
const gateNote = (n) => 69 + SCALE[n % 5] + 12 * Math.floor(n / 5) % 24;
function chime(T, m, gain) { play(SFX, T, 0.4, (t) => (Math.sin(TAU * mtof(m) * t) + 0.3 * Math.sin(TAU * mtof(m) * 2 * t)) * env(t, 0.002, 0.08), { gain, pan: 0.15 }); }
function crackle(T, len, gain) { // les étincelles de l'arrivée
  for (let k = 0; k < 40; k++) { const t0 = T + 0.15 + (k / 40) * len * (0.5 + 0.5 * rnd()); const hp = svf(3000 + 4000 * rnd(), 1, 2); play(SFX, t0, 0.03, (t) => hp(wn()) * env(t, 0.0003, 0.005), { gain: gain * (0.5 + rnd() * 0.5), pan: wn() * 0.7 }); }
}

function cues() {
  // les crashs : regroupés à 25 ms près
  const cr = R.events.filter((e) => e.type === 'crash').map((e) => ({ T: e.T, y: R.birds[e.bird].yEnd }));
  const groups = [];
  for (const c of cr) { const g = groups.at(-1); if (g && c.T - g.T < 0.025) { g.n++; g.y += c.y; } else groups.push({ T: c.T, n: 1, y: c.y }); }
  for (const g of groups) if (g.T < DUR - 0.05) crash(g.T, g.n, PL.speedAt(g.T) < 0.6, clamp((g.y / g.n - 965) / 700, -0.5, 0.5));
  // les battements d'ailes de tous les vivants (le gagnant un peu plus fort pendant les yeux)
  const fl = [];
  for (const b of R.birds) for (const f of b.flaps) { const T = PL.clipTimeOf(f); if (T > 0 && T < DUR - 0.02) fl.push([T, b.i]); }
  fl.sort((a, b) => a[0] - b[0]);
  for (const [T, i] of fl) { const sp = Math.max(1, PL.speedAt(T)), me = i === R.winner && T > CUE.eyes && T < CUE.wall;
    flap(T, (me ? 0.4 : 0.07) / Math.sqrt(sp), me ? 0.1 : ((i * 37) % 100 - 50) / 120); }
  // les portes du gagnant
  for (const e of R.events) if (e.type === 'gate' && e.T < CUE.fin && e.T > 0) chime(e.T, gateNote(e.n), e.n === 49 ? 0 : 0.16);
  // l'accroche : un accord qui pose la question
  bell(0.0, [57, 64, 69, 72], 1.6, 0.35);
  // les yeux et le cerveau
  whoosh(CUE.eyes - 0.15, 0.4, true, 0.3);
  stab(CUE.eyes + 2 * B, [69, 72, 76], 0.35);
  whoosh(CUE.brain, 2 * B, true, 0.45, -0.2);   // le balayage du cerveau
  stab(CUE.brain + 2 * B, [65, 69, 72, 76], 0.4);
  stab(CUE.g1, [57, 60, 64], 0.4); stab(CUE.g4, [60, 64, 67], 0.4); stab(CUE.g11, [64, 67, 71, 76], 0.45);
  // le mur : un coup sourd sur « Gate 49 », puis une montée jusqu'au crash
  boom(CUE.wall, 0.6, 60, 1.2);
  riser(CUE.slow - 1.5, TCR - CUE.slow + 1.5, 0.42);
  boom(TCR, 0.55, 55, 1.6);
  // ONLY 1, l'arrivée, la fin
  bell(T49, [69, 76, 81, 84], 2.2, 0.55); stab(T49, [57, 64, 69, 72, 76], 0.45);
  boom(TFIN, 0.45, 70); bell(TFIN, [72, 76, 79, 84, 88], 2.4, 0.4); crackle(TFIN, 1.0, 0.25);
  stab(CUE.end, [57, 64, 69, 72], 0.35);
}

// ── le fond : 120 BPM, la m – fa – do – sol, une mesure par accord ──
const PROG = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]];
// le niveau de chaque couche selon le moment : nappe, basse en croches, grosse caisse, arpège
function layers(T) {
  if (T >= CUE.wall && T < T49) { const k = T >= CUE.slow ? 0 : 1; return { pad: 1, bass: k * 0.5, kick: 0, arp: 0, heart: 1 }; }
  if (T < CUE.eyes) return { pad: 1, bass: 1, kick: 1, arp: 0, heart: 0 };
  if (T < CUE.brain) return { pad: 1, bass: 1, kick: 1, arp: 0.6, heart: 0 };
  return { pad: 1, bass: 1, kick: 1, arp: 1, heart: 0 };
}
function music() {
  const lpP = svf(1200, 0.7, 0), lpB = svf(400, 0.8, 0);
  const phP = [0, 0, 0], phB = [0, 0];
  let Lp = layers(0);
  for (let i = 0; i < N; i++) {
    const T = i / SR, beat = T / B, bar = Math.floor(beat / 4) % 4, ch = PROG[bar];
    const L = layers(T); for (const k in L) Lp[k] += (L[k] - Lp[k]) * 0.0004;
    let pad = 0; for (let k = 0; k < 3; k++) { phP[k] += mtof(ch[k + 1]) * (1 + 0.003 * k) / SR; pad += 2 * (phP[k] % 1) - 1; }
    let v = lpP(pad) * 0.1 * Lp.pad;
    { const e = (beat * 2) % 1, be = Math.exp(-e * 3); phB[0] += mtof(ch[0]) / SR; phB[1] += mtof(ch[0] + 12) * 1.004 / SR; lpB.freq(250 + 900 * be); v += lpB((2 * (phB[0] % 1) - 1) + 0.4 * (2 * (phB[1] % 1) - 1)) * be * 0.42 * Lp.bass; }
    { const kb = beat % 1; v += Math.sin(TAU * (50 + 110 * Math.exp(-kb * B * 30)) * kb * B) * Math.exp(-kb * B * 8) * 0.5 * Lp.kick; }
    // le cœur qui bat pendant le mur (deux coups par temps)
    if (Lp.heart > 0.01) { const hb = beat % 1; for (const o of [0, 0.22]) { const u = (hb - o) * B; if (u > 0 && u < 0.2) v += Math.sin(TAU * 52 * u) * Math.exp(-u * 22) * 0.6 * Lp.heart * (o ? 0.6 : 1); } }
    MUS.l[i] += v; MUS.r[i] += v;
  }
  for (let k = 0; k * B / 4 < DUR - 1e-6; k++) {
    const T = k * B / 4, a = layers(T).arp; if (!a) continue;
    const ch = PROG[Math.floor(T / B / 4) % 4], m = ch[1 + (k % 3)] + 12 * ((k >> 2) % 2) + 12;
    play(MUS, T, 0.18, (t) => (2 * ((mtof(m) * t) % 1) - 1) * env(t, 0.002, 0.05) * 0.22, { gain: a, pan: (k % 2 ? 0.35 : -0.35) });
  }
}
// le vent de la nuit, tout le long (boucle : période de 6,5 s)
function ambience() {
  const lp = svf(700, 0.7, 0);
  for (let i = 0; i < N; i++) { const T = i / SR, w = 0.6 + 0.4 * Math.sin(TAU * T / 6.5); const v = lp(wn()) * 0.3 * w; AMB.l[i] += v; AMB.r[i] += v * 0.9; }
}

export function renderMusic() {
  if (!MUTE.has('sfx')) cues();
  if (!MUTE.has('amb')) ambience();
  if (!MUTE.has('music')) music();
  const out = bus();
  const d1 = Math.round(0.067 * SR), d2 = Math.round(0.103 * SR);
  const rl = new Float32Array(N), rr = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { rl[i] = SFX.l[i] * 0.3 + 0.35 * rr[wrap(i - d1)]; rr[i] = SFX.r[i] * 0.3 + 0.35 * rl[wrap(i - d2)]; }
  const MG = 10 ** (-7 / 20), AG = 10 ** (-10 / 20); let duck = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]);
    const target = s > 0.35 ? 0.55 : 1;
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
