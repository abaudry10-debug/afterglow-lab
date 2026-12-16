// La bande-son du clip « The train is your arm », écrite en code (aucun son extérieur, aucune musique tendance).
// Le son suit le sujet : roulement et éclisses du métro, klaxon, tampon, verrou métallique, caméra motorisée,
// et un fond discret (pulsation de basse, pizzicati pour la rumeur, cuivres pour la révélation) bien en dessous.
// Rendu en boucle : la fin raccorde au début (le roulement de la fin enchaîne sur le klaxon du début).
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

// ── l'ambiance du trajet : le roulement et les éclisses ──
// ride(T) = 1 quand on est dans le tunnel (accroche, fin), 0 ailleurs ; « screen » : le petit écran de la scène caméra
function rideLevel(T) {
  if (T < C.freeze) return 1;
  if (T < C.wipe) return 1 - 0.45 * clamp((T - C.freeze) / 0.25); // v2 : le train roule pendant la rumeur, un peu plus bas
  if (T < C.wipe + 0.3) return 0.55 * (1 - (T - C.wipe) / 0.3);
  if (T >= C.step3 && T < C.back) return 0.32 * clamp((T - C.step3) / 0.6);
  if (T >= C.back) return 1;
  return 0;
}
function ambience() {
  const lp = svf(140, 0.8, 0), lp2 = svf(900, 0.7, 0), hp = svf(40, 0.7, 2);
  let ph1 = 0, ph2 = 0;
  for (let i = 0; i < N; i++) {
    const T = i / SR, g = rideLevel(T);
    // pendant l'arrêt sur image, la bande ralentit (le roulement descend) avant de se taire
    const pitch = 1;
    ph1 += TAU * 52 * pitch / SR; ph2 += TAU * 104.5 * pitch / SR;
    const wob = 1 + 0.25 * Math.sin(TAU * 1.7 * T) + 0.15 * Math.sin(TAU * 0.37 * T);
    const n = wn();
    const rumble = hp(lp(n) * 3.2 * wob + Math.sin(ph1) * 0.22 + Math.sin(ph2) * 0.08) + lp2(n) * 0.05;
    AMB.l[i] += rumble * g * 0.9; AMB.r[i] += rumble * g * 0.9;
  }
  // les éclisses : un « ta-dam » toutes les 0,5 s (deux essieux), là où le train roule
  for (let T = 0; T < DUR; T += 0.5) {
    for (const [dt, pan] of [[0, -0.2], [0.115, 0.2]]) {
      const t0 = T + dt, g = rideLevel(t0);
      if (g < 0.05) continue;
      const bp = svf(1800 + rnd() * 400, 2.5, 1);
      play(AMB, t0, 0.09, (t) => (bp(wn()) * 1.6 * env(t, 0.001, 0.012) + Math.sin(TAU * 170 * t) * env(t, 0.001, 0.03) * 0.6) * g, { pan, gain: 0.55 });
    }
  }
}

// ── les bruitages ──
function horn(T, len, gain = 1) { // klaxon de métro : deux notes de scie, filtrées, un peu désaccordées
  const lp = svf(1700, 0.9, 0); let a = 0, b = 0, c = 0;
  play(SFX, T, len, (t) => {
    a += mtof(61) / SR; b += mtof(64.05) / SR; c += mtof(49) / SR;
    const saw = (p) => 2 * (p % 1) - 1;
    const e = clamp(t / 0.04) * clamp((len - t) / 0.18);
    return lp(saw(a) * 0.5 + saw(b) * 0.45 + saw(c) * 0.3) * e * 0.5;
  }, { gain });
  INFO.cues.push({ T, type: 'horn' });
}
function boom(T, gain = 1, f0 = 90) { // un coup grave qui descend
  let ph = 0;
  play(SFX, T, 0.7, (t) => { ph += TAU * (f0 * Math.exp(-t * 5) + 38) / SR; return Math.sin(ph) * env(t, 0.003, 0.2); }, { gain });
  INFO.cues.push({ T, type: 'boom' });
}
function freeze(T) { // l'image se fige : un « clac » sec puis la bande qui s'étouffe
  const bp = svf(2500, 1.5, 1);
  play(SFX, T, 0.12, (t) => bp(wn()) * env(t, 0.001, 0.02) * 1.4, { gain: 0.7 });
  boom(T, 0.45, 70);
  INFO.cues.push({ T, type: 'freeze' });
}
function stamp(T) { // le tampon FALSE : un coup sourd et le claquement du papier
  boom(T, 0.9, 110);
  const bp = svf(1200, 0.9, 1);
  play(SFX, T, 0.2, (t) => bp(wn()) * env(t, 0.001, 0.035) * 1.6, { gain: 0.8 });
  INFO.cues.push({ T, type: 'stamp' });
}
function whoosh(T, len, up = true, gain = 0.6, pan = 0) { // souffle filtré qui balaie
  const bp = svf(400, 1.4, 1);
  play(SFX, T, len, (t) => {
    const k = t / len; bp.freq(up ? 300 + 3800 * k * k : 4000 - 3600 * k);
    return bp(wn()) * Math.sin(Math.PI * k) ** 1.5 * 1.2;
  }, { gain, pan });
  INFO.cues.push({ T, type: 'whoosh' });
}
function clank(T) { // le wagon se verrouille sur le bras : verrou métallique (partiels inharmoniques) + coup
  const parts = [[523, 1], [1187, 0.6], [1739, 0.45], [2611, 0.3], [3307, 0.2]];
  play(SFX, T, 1.4, (t) => parts.reduce((s, [f, a]) => s + Math.sin(TAU * f * t) * a * env(t, 0.001, 0.22 / (f / 523) ** 0.5), 0) * 0.32, { gain: 1, pan: 0.15 });
  const hp = svf(3000, 0.8, 2);
  play(SFX, T - 0.03, 0.06, (t) => hp(wn()) * env(t, 0.001, 0.008) * 1.2, { gain: 0.6, pan: 0.15 }); // le « clic » du loquet
  boom(T, 0.8, 80);
  INFO.cues.push({ T, type: 'clank' });
}
function blip(T, m, gain = 0.5) { // les étapes : une petite note d'interface
  play(SFX, T, 0.3, (t) => (Math.sin(TAU * mtof(m) * t) + 0.3 * Math.sin(TAU * mtof(m + 12) * t)) * env(t, 0.002, 0.07), { gain });
  INFO.cues.push({ T, type: 'blip' });
}
function servo(T, len) { // la caméra motorisée qui glisse sur son rail
  const bp = svf(900, 3, 1); let ph = 0;
  play(SFX, T, len, (t) => {
    const k = t / len, sp = Math.sin(Math.PI * k);
    ph += TAU * (85 + 60 * sp) / SR;
    return (bp(wn()) * 0.6 + (2 * ((ph / TAU) % 1) - 1) * 0.12) * sp * clamp(t / 0.05);
  }, { gain: 0.35, pan: 0 });
  INFO.cues.push({ T, type: 'servo' });
}
function brass(T, notes, len, gain = 0.5) { // accord de cuivres (scies filtrées, attaque qui s'ouvre)
  const lp = svf(300, 1.1, 0); const ph = notes.map(() => rnd());
  play(SFX, T, len, (t) => {
    lp.freq(300 + 2600 * env(t, 0.06, 0.4));
    let s = 0; notes.forEach((m, k) => { ph[k] += mtof(m) * (1 + 0.002 * k) / SR; s += 2 * (ph[k] % 1) - 1; });
    return lp(s / notes.length) * env(t, 0.02, 0.5) * clamp((len - t) / 0.2) * 1.6;
  }, { gain });
  INFO.cues.push({ T, type: 'brass' });
}
function cues() {
  horn(C.horn, 1.0, 0.9);
  whoosh(C.freeze - 0.05, 0.5, false, 0.4); // v2 : la caméra recule (plus de « clac » d'arrêt sur image)
  stamp(C.stamp);
  whoosh(C.wipe - 0.05, 0.45, true, 0.55);
  brass(C.armor, [50, 54, 57, 62], 1.2, 0.55); boom(C.armor, 0.6, 70);
  whoosh(C.fly - 0.05, C.snap - C.fly + 0.05, true, 0.5, 0.2);
  clank(C.snap);
  blip(C.step1, 81); blip(C.step2, 85); blip(C.step3, 88);
  servo(C.step3, 2.3);
  boom(C.back, 0.8, 85); whoosh(C.back - 0.25, 0.3, true, 0.45);
  brass(C.wear, [50, 54, 57, 62, 66], 1.6, 0.6); boom(C.wear, 0.7, 70);
  horn(C.wear + 0.05, 0.55, 0.45);
}

// ── le fond musical : une pulsation de basse (120 à la noire), dont l'harmonie suit les scènes ──
// accroche : ré mineur ; rumeur : pizzicati moqueurs ; révélation : ré majeur ; caméra : si mineur → sol → la ; fin : ré majeur
const CH = { Dm: [38, 50, 53, 57], D: [38, 50, 54, 57], Bm: [35, 47, 50, 54], G: [31, 43, 47, 50], A: [33, 45, 49, 52] };
function chordAt(T) {
  if (T < C.wipe) return 'Dm';
  if (T < 13.0) return 'D';
  if (T < 14.5) return 'Bm';
  if (T < 16.0) return 'G';
  if (T < C.back) return 'A';
  return 'D';
}
function music() {
  const E = 0.25; // croche
  for (let k = 0; k * E < DUR - 1e-6; k++) {
    const T = k * E, ch = CH[chordAt(T)], quiet = T >= C.freeze && T < C.wipe; // la rumeur : la basse se tait, pizzicati
    if (!quiet) {
      const f = mtof(ch[0] + (k % 4 === 2 ? 12 : 0)), lp = svf(420, 1, 0);
      play(MUS, T, 0.22, (t) => lp(Math.sin(TAU * f * t) + 0.5 * Math.sign(Math.sin(TAU * f * t))) * env(t, 0.004, 0.08), { gain: 0.55 });
    }
  }
  // pizzicati de la rumeur (ré mineur, un motif qui « fait l'innocent »)
  const pizz = [62, 65, 69, 68, 67, 65, 62, 61, 62, 0, 69, 0, 62];
  pizz.forEach((m, j) => { if (!m) return; const T = C.myth + 0.15 + j * 0.25; if (T >= C.stamp - 0.05) return; play(MUS, T, 0.25, (t) => (Math.sin(TAU * mtof(m) * t) + 0.25 * Math.sin(TAU * mtof(m) * 2 * t)) * env(t, 0.002, 0.06), { gain: 1.6, pan: (j % 2 ? 0.25 : -0.25) }); });
  // nappe discrète (accords tenus)
  const lp = svf(900, 0.7, 0); const ph = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const T = i / SR; if (T >= C.freeze && T < C.wipe) { lp(0); continue; }
    const ch = CH[chordAt(T)]; let s = 0;
    for (let k = 0; k < 3; k++) { ph[k] += mtof(ch[k + 1] + 12) / SR; s += 2 * (ph[k] % 1) - 1; }
    const v = lp(s) * 0.12; MUS.l[i] += v; MUS.r[i] += v;
  }
}

export function renderMusic() {
  if (!MUTE.has('amb')) ambience();
  if (!MUTE.has('sfx')) cues();
  if (!MUTE.has('music')) music();
  const out = bus();
  // un peu de salle (tunnel) : deux retards croisés
  const d1 = Math.round(0.071 * SR), d2 = Math.round(0.113 * SR);
  const rl = new Float32Array(N), rr = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { rl[i] = SFX.l[i] * 0.3 + 0.4 * rr[wrap(i - d1)]; rr[i] = SFX.r[i] * 0.3 + 0.4 * rl[wrap(i - d2)]; }
  // la musique reste ~11 dB sous le reste, et s'efface encore sous les gros bruitages
  const MG = 10 ** (-11 / 20); let duck = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.abs(SFX.l[i]) + Math.abs(SFX.r[i]);
    const target = s > 0.2 ? 0.5 : 1;
    duck += (target - duck) * (target < duck ? 0.01 : 0.00008);
    out.l[i] = SFX.l[i] + AMB.l[i] * 0.7 + MUS.l[i] * MG * duck + rl[i] * 0.4;
    out.r[i] = SFX.r[i] + AMB.r[i] * 0.7 + MUS.r[i] * MG * duck + rr[i] * 0.4;
  }
  // rien au-dessus de 16 kHz (évite des crêtes entre les échantillons)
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
