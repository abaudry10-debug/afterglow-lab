// La bande-son du clip « Don't look away from the dog. », écrite en code : aucun son extérieur.
// Elle fait la même chose que l'image : la mélodie (Pixel) reste belle, l'orchestre autour se change peu à peu en bips.
// Puis : « 10 jumps », le silence des cubes, le chat qui miaule, l'orchestre qui revient dans le disque net, et tout repasse à l'envers.
// Outils et instruments repris de animal-eyes/clip/sound.mjs.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');
export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
let seed = 1224;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
const saw = (ph) => 2 * (ph % 1) - 1, tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);
const E8 = 0.25, T = PL.T; // 120 BPM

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
function play(dest, t0, len, gen, { pan = 0, gain = 1 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(len * SR), fo = Math.min(240, n >> 1);
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  for (let i = 0; i < n; i++) {
    const j = i0 + i; if (j < 0) continue; if (j >= N) break;
    let v = gen(i / SR);
    if (i < 24) v *= i / 24; else if (i > n - fo) v *= (n - i) / fo;
    dest.l[j] += v * gl; dest.r[j] += v * gr;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, len, a, r) => (t < a ? t / a : t < len ? 1 : Math.max(0, 1 - (t - len) / r));

function reverb(b, mix, size = 1) { // réverbération de Schroeder (4 peignes + 2 passe-tout)
  const D = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size * SR / 44100)), A = [225, 556];
  for (const ch of [b.l, b.r]) {
    const out = new Float32Array(N);
    for (const d of D) { const buf = new Float32Array(N); const fb = 0.85; let lp = 0; for (let i = 0; i < N; i++) { const y = i >= d ? buf[i - d] : 0; lp = y * 0.65 + lp * 0.35; buf[i] = ch[i] + lp * fb; out[i] += y * 0.25; } }
    let x = out;
    for (const a of A) { const y = new Float32Array(N); for (let i = 0; i < N; i++) { const v = x[i] + 0.5 * (i >= a ? y[i - a] : 0); y[i] = -0.5 * v + (i >= a ? x[i - a] : 0); } x = y; }
    for (let i = 0; i < N; i++) ch[i] = ch[i] * (1 - mix * 0.35) + x[i] * mix;
  }
}

// ── les instruments ──
function bell(b, t0, m, g = 0.2, pan = 0, dec = 1.1) { // cloche FM (porteuse + modulante ×3,5 qui s'éteint)
  const f = mtof(m);
  play(b, t0, dec * 3.2, (t) => {
    const I = 2.2 * Math.exp(-t * 5);
    return (Math.sin(TAU * f * t + I * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.0015, dec) + 0.25 * Math.sin(TAU * f * 2.76 * t) * env(t, 0.001, dec * 0.25));
  }, { gain: g, pan });
}
function celesta(b, t0, m, g = 0.15, pan = 0) {
  const f = mtof(m);
  play(b, t0, 1.6, (t) => (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 18) + 0.12 * Math.sin(TAU * f * 2 * t)) * env(t, 0.002, 0.42), { gain: g, pan });
}
function pluck(b, t0, m, g = 0.2, pan = 0, len = 0.5) { // pizzicato : scie filtrée qui se ferme vite
  const f = mtof(m), lp = svf(3000, 1.1, 0); let ph = rnd();
  play(b, t0, len, (t) => { ph += f / SR; lp.freq(300 + 3200 * Math.exp(-t * 22)); return lp(saw(ph) * 0.6 + tri(ph) * 0.4) * env(t, 0.002, 0.16); }, { gain: g, pan });
}
function pad(b, t0, len, ms, g = 0.06, cut = 1400, att = 0.3) { // cordes (scies désaccordées)
  ms.forEach((m, k) => {
    const lp = svf(cut, 0.7, 0), ph = [rnd(), rnd(), rnd()];
    play(b, t0, len + 0.6, (t) => { let v = 0; for (let d = 0; d < 3; d++) { ph[d] += mtof(m) * (1 + (d - 1) * 0.005 + 0.002 * Math.sin(TAU * 5 * t + k)) / SR; v += saw(ph[d]); } return lp(v / 3) * adsr(t, len, att, 0.5); }, { gain: g, pan: (k / Math.max(1, ms.length - 1) - 0.5) * 0.8 });
  });
}
function choir(b, t0, len, ms, g = 0.05) { // « aah » : scies à travers 3 formants
  ms.forEach((m, k) => {
    const f1 = svf(750, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2700, 8, 1); let ph = rnd();
    play(b, t0, len + 0.6, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5.2 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.22 * f3(x)) * adsr(t, len, 0.25, 0.55); }, { gain: g, pan: (k % 3 - 1) * 0.45 });
  });
}
function bass(b, t0, len, m, g = 0.4) { const f = mtof(m); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.06, 0.008, 0.08); }, { gain: g }); }
function kick(b, t0, g = 0.7, f0 = 100) { let ph = 0; play(b, t0, 0.55, (t) => { ph += TAU * (f0 * Math.exp(-t * 22) + 42) / SR; return Math.sin(ph) * env(t, 0.002, 0.22); }, { gain: g }); }
function tom(b, t0, g = 0.4, f0 = 140) { let ph = 0; play(b, t0, 0.5, (t) => { ph += TAU * (f0 * (1 + 0.6 * Math.exp(-t * 30))) / SR; return Math.sin(ph) * env(t, 0.002, 0.16); }, { gain: g }); }
function clap(b, t0, g = 0.25) { const hp = svf(1400, 0.9, 1); for (const o of [0, 0.009, 0.019]) play(b, t0 + o, 0.2, (t) => hp(wn()) * env(t, 0.0005, o > 0.015 ? 0.07 : 0.012), { gain: g }); }
function jingle(b, t0, g = 0.07, pan = 0.3) { // grelots : petites cloches métalliques bruitées
  const bp = svf(7500, 2.5, 1), bp2 = svf(5200, 3, 1);
  play(b, t0, 0.22, (t) => { const n = wn(); return (bp(n) + 0.6 * bp2(n)) * env(t, 0.003, 0.05) * (1 + 0.5 * Math.sin(TAU * 31 * t)); }, { gain: g, pan });
}
function swell(b, t0, len, g = 0.12, up = true) { // cymbale qui enfle (bruit filtré)
  const hp = svf(3000, 0.7, 2);
  play(b, t0, len, (t) => { const k = t / len, a = up ? k ** 2.2 : (1 - k) ** 2; return hp(wn()) * a; }, { gain: g });
}
function boom(b, t0, g = 0.8) { kick(b, t0, g, 70); const lp = svf(200, 0.7, 0); play(b, t0, 2.5, (t) => { lp.freq(120 + 900 * Math.exp(-t * 3)); return lp(wn()) * Math.exp(-t * 1.7); }, { gain: g * 0.5 }); }
function sweep(b, t0, len, g = 0.12, down = true) { // le balayage de la carte de chaleur : un bruit filtré qui glisse
  const bp = svf(2000, 4, 1); let ph = 0;
  play(b, t0, len, (t) => { const k = t / len, f = 300 * 2 ** (4.5 * (down ? 1 - k : k)); bp.freq(f); ph += f * 0.5 / SR; return (bp(wn()) * 1.2 + 0.15 * Math.sin(TAU * ph * 4)) * Math.sin(Math.PI * k) ** 0.7; }, { gain: g, pan: down ? -0.2 : 0.2 });
}

function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }



const MUS = bus(), SFX = bus();
// do → sol → la mineur → fa : [basse, accord]
const CH = [[36, [60, 64, 67, 72]], [43, [59, 62, 67, 71]], [45, [60, 64, 69, 72]], [41, [60, 65, 69, 72]]];
const MEL = [[76, 0, 79, 76, 84, 0, 83, 79], [74, 0, 79, 0, 83, 0, 86, 83], [84, 0, 81, 0, 76, 0, 81, 84], [81, 0, 77, 81, 84, 0, 86, 83]];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
function flute(b, t0, m, len, g, pan = 0) { const n = svf(mtof(m) * 2, 3, 1); let ph = 0; play(b, t0, len + 0.1, (t) => { ph += mtof(m) * (1 + 0.005 * Math.sin(TAU * 5.5 * t) * Math.min(1, t * 5)) / SR; return (Math.sin(TAU * ph) + 0.18 * Math.sin(TAU * 2 * ph) + 0.12 * n(wn())) * adsr(t, len, 0.03, 0.1); }, { gain: g, pan }); }
function bip(b, t0, m, len, g, pan = 0) { let ph = 0; play(b, t0, len, (t) => { ph += mtof(m) / SR; return (ph % 1 < 0.5 ? 1 : -1) * Math.round(adsr(t, len * 0.7, 0.002, len * 0.3) * 4) / 4; }, { gain: g, pan }); }
function crunch(b, t0, len, g) { let v = 0, n = 0; play(b, t0, len, (t) => { if (n++ % 9 === 0) v = wn(); return v * env(t, 0.001, len * 0.3); }, { gain: g }); }
const loss = (t) => sm((t - 3) / 9.5); // part de l'orchestre devenue bips
function music() {
  for (let e = 0; e < 21 / E8; e++) {
    const t = e * E8, i = Math.floor(t / 2) % 4, [root, c] = CH[i], k = e % 8, m = MEL[i][k], pl = c[ARP[k]], pan = k % 2 ? 0.4 : -0.4, full = t >= 18;
    if (t < T.brake || full) {
      const d = full ? 0 : loss(t), h = 1 - d;
      if (m) { celesta(MUS, t, m, 0.12, 0.05); flute(MUS, t, m, MEL[i][(k + 1) % 8] ? 0.2 : 0.42, 0.075, -0.05); }
      if (h > 0.02) { pluck(MUS, t, pl, 0.15 * h, pan); pluck(MUS, t + 0.125, pl + 12, 0.05 * h, -pan); bass(MUS, t, 0.22, root + (k % 4 === 3 ? 12 : 0), 0.30 * h); if (k % 2 === 0) kick(MUS, t, 0.42 * h, 110); if (k % 4 === 2) snare(MUS, t, 0.17 * h); hat(MUS, t + 0.125, 0.045 * h); }
      if (d > 0.02) { bip(MUS, t, pl, 0.11, 0.030 * d, pan); bip(MUS, t, root + 12, 0.16, 0.050 * d); if (k % 2 === 0) crunch(MUS, t, 0.05, 0.06 * d); if (k % 4 === 2) crunch(MUS, t, 0.12, 0.09 * d); }
    } else if (t >= 15 && k % 2 === 0) { bip(MUS, t, [48, 43, 45, 41][(k >> 1) % 4], 0.12, 0.05); crunch(MUS, t + 0.25, 0.05, 0.045); } // le monde de cubes : presque plus rien
  }
  for (let i = 0; i < 7; i++) { const t = i * 2, len = Math.min(1.9, T.brake - t), h = 1 - loss(t + 1); if (h > 0.03) pad(MUS, t, len, CH[i % 4][1], 0.05 * h, 2400, t ? 0.15 : 0.02); }
  for (const t of [18, 20]) { const ch = CH[(t / 2) % 4][1]; pad(MUS, t, t === 20 ? 0.95 : 1.9, ch, 0.06, 3000, 0.08); choir(MUS, t, t === 20 ? 0.8 : 1.7, ch, 0.04); }
  [60, 64, 67, 72, 76].forEach((m, i) => bell(MUS, T.answer + i * 0.03, m + 12, 0.09, (i - 2) * 0.25, 0.9)); bass(MUS, T.answer, 0.8, 36, 0.34);
}
const whoosh = (t0, len, f0, f1, g, pan = 0, q = 1.4) => { const bp = svf(f0, q, 1); play(SFX, t0, len, (t) => { const u = t / len; bp.freq(f0 * (f1 / f0) ** u); return bp(wn()) * Math.sin(Math.PI * u); }, { gain: g, pan }); };
const chirp = (t0, f0, f1, l, g, pan = 0, wave = tri) => { let ph = 0; play(SFX, t0, l, (t) => { ph += f0 * (f1 / f0) ** (t / l) / SR; return wave(ph) * Math.sin(Math.PI * Math.min(1, t / l)); }, { gain: g, pan }); };
const cue = (T0, type) => INFO.cues.push({ T: T0, type });
function meow(t0, len, g, f = 330) { // « miaou » : une voix à travers deux formants qui s'ouvrent puis se ferment
  const a = svf(500, 5, 1), b = svf(1400, 6, 1), c = svf(2800, 7, 1); let ph = 0;
  play(SFX, t0, len, (t) => { const u = t / len, o = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8; ph += f * (0.82 + 0.42 * Math.sin(Math.PI * u ** 0.75) - 0.12 * u) * (1 + 0.012 * Math.sin(TAU * 6 * t)) / SR; a.freq(380 + 620 * o); b.freq(2100 - 850 * o + 200 * u); c.freq(2900); const x = saw(ph) + 0.05 * wn(); return (a(x) + 0.75 * b(x) + 0.25 * c(x)) * Math.min(1, t * 14) * sm((1 - u) * 3.5); }, { gain: g });
}
function cues() {
  // les sauts : élan, pièce au sommet (elle monte à chaque saut), pattes à l'arrivée
  PL.JUMPS.forEach((j, i) => { chirp(j - PL.JUMP / 2, 260, 640, 0.17, 0.13, -0.05); const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i]; celesta(SFX, j, 79 + s, 0.10, 0.1); celesta(SFX, j + 0.06, 84 + s, 0.10, 0.1); const l = j + PL.JUMP / 2, lp = svf(500, 0.8, 0); play(SFX, l, 0.12, (x) => lp(wn()) * env(x, 0.001, 0.025), { gain: 0.45 }); cue(j, 'saut'); });
  whoosh(T.brake, 0.9, 1800, 300, 0.16);
  // « Did you notice » : la caméra recule, tout s'éteint
  boom(SFX, T.wide, 0.6); whoosh(T.wide, 1.2, 2600, 160, 0.30, 0, 1); cue(T.wide, 'recul');
  // le chat
  crunch(SFX, T.wink, 0.09, 0.2); meow(T.wink + 0.05, 0.95, 0.25); cue(T.wink, 'miaou');
  // le disque net se promène
  whoosh(T.vr - 0.2, 0.75, 500, 2400, 0.16, -0.4, 2.5); whoosh(T.vr + 0.55, 0.8, 700, 3200, 0.16, 0, 2.5); whoosh(T.vr + 2.0, 0.6, 2800, 900, 0.14, 0.4, 2.5); [84, 88, 91, 96].forEach((m, i) => bell(SFX, T.vr + 1.3 + i * 0.05, m, 0.06, (i - 1.5) * 0.3, 1.1)); cue(T.vr, 'disque');
  { const a = svf(700, 0.6, 1); play(SFX, 0, 21, (t) => a(wn()) * (0.7 + 0.3 * Math.sin(TAU * t / 6)) * (t > 14.75 && t < 18 ? 0.35 : 1), { gain: 0.022 }); }
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.28, 1.3); reverb(SFX, 0.16, 1);
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = MUS.l[i] + SFX.l[i]; out.r[i] = MUS.r[i] + SFX.r[i]; }
  // le rembobinage : la bande déjà jouée, relue à l'envers à la vitesse de l'image
  const R0 = Math.round(T.rewind * SR), OV = 480; const src = { l: out.l.slice(), r: out.r.slice() };
  for (const ch of ['l', 'r']) { const x = src[ch], hp = svf(180, 0.7, 2), lp = svf(9000, 0.7, 0);
    for (let i = R0; i < N; i++) { const t = i / SR, p0 = PL.world(t), v = Math.abs(PL.world(t + 0.002) - p0) / 0.002, n = 12; let a = 0; for (let q = 0; q < n; q++) { const p = (p0 - q / n * v / SR) * SR, f = Math.max(0, Math.min(R0 - 2, Math.floor(p))); a += x[f] + (x[f + 1] - x[f]) * clamp(p - f); }
      const y = lp(hp(a / n)) * 0.95 * sm((i - R0) / OV), k = clamp((i - R0) / 4800); out[ch][i] = y + src[ch][i] * (1 - k); } }
  { const w = bus(), bp = svf(600, 1.2, 1); play(w, T.rewind, DUR - T.rewind, (t) => { const u = t / 2; bp.freq(500 * 2 ** (3 * Math.sin(Math.PI * u))); return bp(wn()) * Math.sin(Math.PI * u); }, { gain: 0.10 }); for (let i = R0; i < N; i++) { out.l[i] += w.l[i]; out.r[i] += w.r[i]; } }
  for (let i = N - 1200; i < N; i++) { const g = (N - i) / 1200; out.l[i] *= g; out.r[i] *= g; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0), h = svf(30, 0.7, 2); for (let i = 0; i < N; i++) ch[i] = h(b(a(ch[i]))); }
  return out;
}
export function master(mix, gainDb, ceil = 10 ** (-2.2 / 20)) {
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
