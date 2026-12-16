// La bande-son du clip « You're not unlucky. You're being counted. » (pity des gachas), écrite en code :
// aucun son extérieur, aucune musique tendance, pas de lo-fi. Le son suit le sujet : des clics de tirage, un 4★ qui brille,
// une ligne plate de moniteur pour le 0,6 %, une gamme qui monte d'une note par vœu de 74 à 90, une averse de joueurs,
// une cloche dorée pour le 5★ ; dessous, une horloge (le compte à rebours) et une nappe qui enfle avec la tension.
// Outils (filtre, lecture en boucle, limiteur) repris de fallout-train/clip/sound.mjs.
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


const HOOK_RATE = PL.HOOK_RATE;

// ── les bruitages ──
function tick(T, m, gain = 0.5, pan = 0) { // un vœu : petit clic brillant (une carte qui tombe)
  const hp = svf(2500, 0.8, 2);
  play(SFX, T, 0.12, (t) => (hp(wn()) * env(t, 0.0005, 0.006) * 0.9 + Math.sin(TAU * mtof(m) * t) * env(t, 0.001, 0.035) * 0.7), { gain, pan });
  INFO.cues.push({ T, type: 'tick' });
}
function shimmer(T, root, gain = 0.45, len = 0.9) { // un 4★ : arpège cristallin violet
  [0, 4, 7, 12, 16].forEach((d, k) => play(SFX, T + k * 0.035, len, (t) => (Math.sin(TAU * mtof(root + d) * t) + 0.3 * Math.sin(TAU * mtof(root + d) * 3.01 * t)) * env(t, 0.002, 0.25), { gain: gain * 0.5, pan: (k - 2) * 0.15 }));
  INFO.cues.push({ T, type: 'shimmer' });
}
function boom(T, gain = 1, f0 = 90) { // un coup grave qui descend
  let ph = 0;
  play(SFX, T, 0.7, (t) => { ph += TAU * (f0 * Math.exp(-t * 5) + 38) / SR; return Math.sin(ph) * env(t, 0.003, 0.2); }, { gain });
  INFO.cues.push({ T, type: 'boom' });
}
function whoosh(T, len, up = true, gain = 0.5, pan = 0) {
  const bp = svf(400, 1.4, 1);
  play(SFX, T, len, (t) => { const k = t / len; bp.freq(up ? 300 + 3800 * k * k : 4000 - 3600 * k); return bp(wn()) * Math.sin(Math.PI * k) ** 1.5 * 1.2; }, { gain, pan });
  INFO.cues.push({ T, type: 'whoosh' });
}
function pop(T, m = 76, gain = 0.5) { // un texte qui apparaît : « plop » qui monte
  let ph = 0;
  play(SFX, T, 0.16, (t) => { ph += TAU * mtof(m) * (1 + 1.5 * Math.exp(-t * 40)) / SR; return Math.sin(ph) * env(t, 0.002, 0.04); }, { gain });
  INFO.cues.push({ T, type: 'pop' });
}
function bell(T, notes, len, gain = 0.5) { // cloche : partiels inharmoniques, longue tenue
  const parts = [[1, 1], [2.76, 0.4], [5.4, 0.22], [8.93, 0.1]];
  notes.forEach((m, k) => play(SFX, T + k * 0.012, len, (t) => parts.reduce((s, [r, a]) => s + Math.sin(TAU * mtof(m) * r * t) * a * env(t, 0.002, 0.9 / r ** 0.6), 0), { gain: gain / notes.length ** 0.5, pan: (k % 2 ? 0.2 : -0.2) }));
  INFO.cues.push({ T, type: 'bell' });
}
function sparkles(T, len, n, gain = 0.25) { // une pluie d'étincelles aiguës
  for (let k = 0; k < n; k++) { const t0 = T + rnd() * len, m = 88 + Math.floor(rnd() * 12); play(SFX, t0, 0.2, (t) => Math.sin(TAU * mtof(m) * t) * env(t, 0.001, 0.05), { gain, pan: rnd() * 1.4 - 0.7 }); }
  INFO.cues.push({ T, type: 'sparkle' });
}
function flatline(T0, T1) { // la ligne plate se trace : un bip continu de moniteur, très doux
  play(SFX, T0, T1 - T0 + 0.25, (t) => Math.sin(TAU * 988 * t) * clamp(t / 0.03) * clamp((T1 - T0 + 0.25 - t) / 0.25) * 0.16, { gain: 1 });
  INFO.cues.push({ T: T0, type: 'flat' });
}
function cues() {
  // accroche : un clic par vœu, un peu plus aigu à chaque fois ; le 4★ (tous les 10, comme le dessin) brille
  for (let n = 1; (n - 1) * HOOK_RATE < PL.SEG[0].t1 - 0.02; n++) {
    const T = (n - 1) * HOOK_RATE;
    tick(T, 79 + Math.min(12, n * 0.35), 0.26, ((n % 3) - 1) * 0.2);
    if (n % 10 === 7) shimmer(T + 0.02, 79, 0.4);
  }
  // la chance officielle
  boom(C.odds, 0.7, 100); pop(C.odds, 72, 0.5);
  // v2 : les clics de vœux continuent pendant la ligne plate (vœu 37 → 73), plus doux et sans monter : rien ne change… à 0,6 %
  for (let n = PL.HOOK_N1 + 1; n <= 73; n++) {
    const T = C.line0 + (n - PL.HOOK_N1) / (73 - PL.HOOK_N1) * (C.line1 - C.line0);
    tick(T, 86, 0.08, ((n % 3) - 1) * 0.2);
  }
  pop(C.wait, 79, 0.45); boom(C.wait, 0.35, 70);
  // la montée : une note par vœu de 74 à 90, de plus en plus forte
  whoosh(PL.SEG[2].t0 - 0.2, 0.4, true, 0.4);
  for (let n = 74; n <= 90; n++) {
    const T = C.climb0 + ((n - 73) / 17) * (C.climb1 - C.climb0) - 0.04, k = (n - 74) / 16;
    tick(T, 64 + (n - 74), 0.25 + 0.3 * k, (k - 0.5) * 0.6);
  }
  pop(C.player, 74, 0.35);
  bell(C.guar, [72, 76, 79, 84], 2.2, 0.5); boom(C.guar, 0.6, 80);
  // l'histogramme : une averse de petits clics (les joueurs qui arrivent), dense puis qui s'éteint
  whoosh(PL.SEG[3].t0 - 0.2, 0.4, false, 0.4);
  for (let T = C.hist0; T < C.hist1; T += 0.012) {
    const k = (T - C.hist0) / (C.hist1 - C.hist0), dens = (1 - k) ** 1.5;
    if (rnd() < 0.25 + 0.75 * dens) tick(T + rnd() * 0.01, 84 + Math.floor(rnd() * 10), 0.22 + 0.2 * dens, rnd() * 1.4 - 0.7);
  }
  boom(C.avg, 0.75, 90); pop(C.avg, 67, 0.4);
  bell(C.zone, [79, 83, 86], 1.4, 0.5);
  // la fin : la jauge termine (85 → 90), puis le 5★
  for (let n = 86; n <= 90; n++) tick(PL.SEG[4].t0 + ((n - 85) / 5) * (C.gold - PL.SEG[4].t0) - 0.1, 76 + (n - 86) * 2, 0.5);
  boom(C.gold, 0.7, 110); bell(C.gold, [60, 67, 72, 76, 79, 84], 3.0, 0.6); sparkles(C.gold, 1.6, 30, 0.2); whoosh(C.gold - 0.3, 0.35, true, 0.5);
  boom(C.countdown, 0.7, 80); pop(C.countdown, 72, 0.4);
  pop(C.ask, 79, 0.5);
  whoosh(C.reset, 0.5, false, 0.3);
}

// ── le fond : une horloge (tic-tac, le compte à rebours) et une nappe qui monte avec la tension ──
// la min. → fa → (montée) mi → do majeur au 5★ ; l'horloge se tait pendant l'histogramme et après le 5★
const CH = { Am: [45, 57, 60, 64], F: [41, 57, 60, 65], E: [40, 56, 59, 64], C: [36, 55, 60, 64] };
function chordAt(T) {
  if (T < PL.SEG[1].t0) return 'Am';
  if (T < PL.SEG[2].t0) return 'F';
  if (T < C.guar) return 'E';
  if (T < PL.SEG[3].t0) return 'Am';
  if (T < C.avg) return 'F';
  if (T < C.gold) return 'E';
  return 'C';
}
function music() {
  // tic-tac à 2 par seconde (« tic » aigu, « tac » plus grave)
  for (let k = 0; k * 0.5 < DUR - 1e-6; k++) {
    const T = k * 0.5;
    if ((T >= C.hist0 && T < C.avg) || (T >= C.gold && T < C.reset)) continue;
    const bp = svf(k % 2 ? 2200 : 3100, 6, 1);
    play(MUS, T, 0.06, (t) => bp(wn()) * env(t, 0.0005, 0.008) * 3, { gain: 0.5, pan: k % 2 ? 0.15 : -0.15 });
  }
  const lp = svf(700, 0.7, 0); const ph = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) {
    const T = i / SR, ch = CH[chordAt(T)];
    // la nappe enfle pendant la montée et à la fin
    const swell = T >= C.climb0 && T < C.guar ? 1 + 1.2 * (T - C.climb0) / (C.guar - C.climb0) : T >= C.gold && T < C.reset ? 1.8 : 1;
    lp.freq(600 + 900 * (swell - 1));
    let s = 0;
    for (let k = 0; k < 4; k++) { ph[k] += mtof(ch[k] + (k ? 0 : 12)) * (1 + 0.0015 * k) / SR; s += 2 * (ph[k] % 1) - 1; }
    const v = lp(s) * 0.1 * swell; MUS.l[i] += v; MUS.r[i] += v;
  }
}

export function renderMusic() {
  if (!MUTE.has('sfx')) cues();
  if (!MUTE.has('music')) music();
  const out = bus();
  // un peu de salle : deux retards croisés
  const d1 = Math.round(0.067 * SR), d2 = Math.round(0.103 * SR);
  const rl = new Float32Array(N), rr = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { rl[i] = SFX.l[i] * 0.3 + 0.35 * rr[wrap(i - d1)]; rr[i] = SFX.r[i] * 0.3 + 0.35 * rl[wrap(i - d2)]; }
  // le fond reste ~10 dB sous les bruitages, et s'efface encore sous les gros coups
  const MG = 10 ** (-10 / 20); let duck = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]);
    const target = s > 0.3 ? 0.5 : 1;
    duck += (target - duck) * (target < duck ? 0.01 : 0.00008);
    out.l[i] = SFX.l[i] + MUS.l[i] * MG * duck + rl[i] * 0.4;
    out.r[i] = SFX.r[i] + MUS.r[i] * MG * duck + rr[i] * 0.4;
  }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])); }
  return out;
}
// gain (dB) puis limiteur à anticipation (5 ms) : le gain est le minimum de ce qu'il faut sur la fenêtre à venir,
// relâché en 80 ms, puis moyenné sur la fenêtre (une rampe, jamais un saut : pas de crête entre les échantillons)
export function master(mix, gainDb, ceil = 10 ** (-2.8 / 20)) { // v2 : -2,8 (au lieu de -2,2) : l'AAC remontait une crête de l'histogramme à -0,6 dBTP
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
