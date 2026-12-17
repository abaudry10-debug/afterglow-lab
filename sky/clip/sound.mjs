// La bande-son du clip « Fly up until the sky turns BLACK. », écrite en code : aucun son extérieur.
// Elle monte avec la caméra : une couche d'instruments de plus à chaque étape (96 BPM, une mesure par étape), le filtre s'ouvre.
// Le vent suit la densité de l'air : fort au ras de la mer, il s'éteint en montant, et dans l'espace il n'y a plus de vent du tout
// (le son a besoin d'air) ; la batterie s'arrête aussi au passage des 100 km. La plongée finale ramène le vent, puis l'accroche.
// Outils (filtre, lecture en boucle, réverbération, limiteur) repris de ocean/clip/sound.mjs.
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
let seed = 2026;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
const saw = (ph) => 2 * (ph % 1) - 1, sq = (ph, w = 0.5) => ((ph % 1) < w ? 1 : -1), tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);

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
    let v = gen(i / SR);
    if (i < 24) v *= i / 24; else if (i > n - fo) v *= (n - i) / fo;
    const j = wrap(i0 + i); dest.l[j] += v * gl; dest.r[j] += v * gr;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, len, a, r) => (t < a ? t / a : t < len ? 1 : Math.max(0, 1 - (t - len) / r));

function reverb(b, mix, size = 1) { // réverbération de Schroeder (4 peignes + 2 passe-tout), en boucle
  const D = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size * SR / 44100)), A = [225, 556];
  for (const ch of [b.l, b.r]) {
    const out = new Float32Array(N);
    for (const [k, d] of D.entries()) { const buf = new Float32Array(N); const fb = 0.84; let lp = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const y = buf[wrap(i - d)]; lp = y * 0.7 + lp * 0.3; buf[i] = ch[i] + lp * fb; if (pass) out[i] += y * 0.25; } }
    let x = out;
    for (const a of A) { const y = new Float32Array(N); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const v = x[i] + 0.5 * y[wrap(i - a)]; y[i] = -0.5 * v + x[wrap(i - a)] + 0 * v; } x = y; }
    for (let i = 0; i < N; i++) ch[i] = ch[i] * (1 - mix * 0.4) + x[i] * mix;
  }
}

function kick(b, T, g = 1, f0 = 110) { let ph = 0; play(b, T, 0.5, (t) => { ph += TAU * (f0 * Math.exp(-t * 24) + 44) / SR; return Math.sin(ph) * env(t, 0.002, 0.2); }, { gain: g }); }
function snare(b, T, g = 0.5, tone = 190) { const hp = svf(1300, 0.7, 2); play(b, T, 0.35, (t) => (hp(wn()) * env(t, 0.001, 0.1) + Math.sin(TAU * tone * t) * env(t, 0.001, 0.06) * 0.6), { gain: g }); }
function hat(b, T, g = 0.12, pan = 0.25) { const hp = svf(8500, 0.7, 2); play(b, T, 0.07, (t) => hp(wn()) * env(t, 0.0005, 0.02), { gain: g, pan }); }

// ── l'harmonie (lumineuse, 96 BPM) : Emaj9 – C#m9 – Amaj9 – Bsus, une mesure (2,5 s) chacun ──
const BEAT = 60 / PL.BPM, E8 = BEAT / 2, E16 = BEAT / 4, BAR = PL.BAR, NBAR = Math.round(DUR / BAR);
const ROOT = [40, 37, 33, 35];
const CH = [[56, 59, 63, 66, 71], [52, 56, 59, 63, 66], [57, 61, 64, 68, 71], [54, 59, 61, 64, 68]];
const MEL = [[78, null, 76, 75, null, 71, 73, null], [75, null, null, 71, 73, null, 75, 78], [76, null, 73, 71, null, 68, 71, null], [73, null, 71, 68, null, null, 66, null]];
const notesOf = (b) => { const m = MEL[b % 4], out = []; m.forEach((n, k) => { if (n === null) return; let d = 1; while (k + d < 8 && m[k + d] === null) d++; out.push([k, n, d]); }); return out; };

const LAY = Array.from({ length: 8 }, () => bus());
function l0(b) { // une nappe chaude (scies désaccordées, filtrées)
  for (let bar = 0; bar < NBAR; bar++) CH[bar % 4].slice(0, 4).forEach((m, k) => {
    const lp = svf(900, 0.7, 0), ph = [0, 0.37, 0.71];
    play(b, bar * BAR, BAR + 0.4, (t) => { let v = 0; for (let d = 0; d < 3; d++) { ph[d] += mtof(m) * (1 + (d - 1) * 0.006) / SR; v += saw(ph[d]); } return lp(v / 3) * adsr(t, BAR - 0.05, 0.35, 0.4); }, { gain: 0.1, pan: (k - 1.5) * 0.35 });
  });
}
function l1(b) { // l'arpège qui monte (croches), doux : présent dès l'accroche
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (let s = 0; s < 8; s++) {
      const m = c[[0, 1, 2, 3, 4, 3, 2, 1][s]] + 12, lp = svf(2400, 1.0, 0); let ph = 0;
      play(b, bar * BAR + s * E8, 0.5, (t) => { ph += mtof(m) / SR; lp.freq(700 + 3000 * Math.exp(-t * 14)); return lp(tri(ph) * 0.7 + sq(ph, 0.3) * 0.3) * env(t, 0.003, 0.22); }, { gain: 0.3, pan: s % 2 ? 0.35 : -0.35 });
    }
  }
}
function l2(b) { // la basse et la grosse caisse sur le 1
  for (let bar = 0; bar < NBAR; bar++) {
    const f = mtof(ROOT[bar % 4]);
    for (const [s, len] of [[0, 1.5], [5, 0.3], [6, 0.6]]) { let ph = 0; play(b, bar * BAR + s * E8, len, (t) => { ph += f / SR; return (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * 2 * ph)) * adsr(t, len - 0.08, 0.01, 0.1); }, { gain: 0.5 }); }
    kick(b, bar * BAR, 0.5, 95);
  }
}
function l3(b) { // charleston, grosse caisse sur 3, mélodie en cloche (FM)
  for (let bar = 0; bar < NBAR; bar++) {
    for (let s = 0; s < 8; s++) hat(b, bar * BAR + s * E8, s % 2 ? 0.09 : 0.05, s % 2 ? 0.3 : -0.2);
    kick(b, bar * BAR + 2 * BEAT, 0.42, 95);
    for (const [s, m, d] of notesOf(bar)) { const f = mtof(m); play(b, bar * BAR + s * E8, d * E8 + 1.3, (t) => Math.sin(TAU * f * t + 1.4 * Math.exp(-t * 3) * Math.sin(TAU * f * 3.5 * t)) * env(t, 0.002, 0.75), { gain: 0.11, pan: 0.12 }); }
  }
}
function l4(b) { // claquement sur 2 et 4, basse plus ronde
  for (let bar = 0; bar < NBAR; bar++) {
    for (const s of [1, 3]) { snare(b, bar * BAR + s * BEAT, 0.26, 210); const hp = svf(1800, 0.8, 1); for (const o of [0, 0.011, 0.023]) play(b, bar * BAR + s * BEAT + o, 0.12, (t) => hp(wn()) * env(t, 0.0005, 0.02), { gain: 0.11 }); }
    const f = mtof(ROOT[bar % 4] + 12); let ph = 0; const lp = svf(500, 1.5, 0);
    play(b, bar * BAR + 2 * E8, BAR - 2 * E8, (t) => { ph += f / SR; return lp(saw(ph)) * adsr(t, BAR - 2 * E8 - 0.1, 0.02, 0.1); }, { gain: 0.1 });
  }
}
function l5(b) { // des cordes aiguës qui brillent
  for (let bar = 0; bar < NBAR; bar++) for (const m of CH[bar % 4].slice(2).map((x) => x + 12)) {
    const lp = svf(3600, 0.7, 0); let ph = 0;
    play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.003 * Math.sin(TAU * 5.5 * t + m)) / SR; return lp(saw(ph)) * adsr(t, BAR - 0.1, 0.5, 0.5); }, { gain: 0.055, pan: (m % 3 - 1) * 0.5 });
  }
}
function l6(b) { // l'espace : un piano lointain, avec un long écho
  const dry = bus();
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const [s, k] of [[0, 4], [3, 3], [5, 2], [7, 1]]) { const f = mtof(c[k] + 12); play(dry, bar * BAR + s * E8, 1.6, (t) => [1, 2, 3].reduce((a, h) => a + Math.sin(TAU * f * h * t) * env(t, 0.003, 0.9 / h) / h ** 1.7, 0), { gain: 0.12, pan: -0.25 }); }
  }
  const d = Math.round(3 * E8 * SR);
  for (const [src, dst, pan] of [[dry.l, b.l, 0], [dry.r, b.r, 1]]) {
    const y = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) y[i] = src[i] + 0.5 * y[wrap(i - d)];
    for (let i = 0; i < N; i++) dst[i] += src[i] + (y[i] - src[i]) * (pan ? 0.85 : 0.55);
  }
}
function l7(b) { // un chœur large et la basse très grave : la Terre vue d'en haut
  for (let bar = 0; bar < NBAR; bar++) {
    const c = CH[bar % 4];
    for (const m of [c[1], c[2], c[4], c[2] + 12]) {
      const f1 = svf(700, 6, 1), f2 = svf(1150, 7, 1), f3 = svf(2600, 8, 1); let ph = 0;
      play(b, bar * BAR, BAR + 0.5, (t) => { ph += mtof(m) * (1 + 0.004 * Math.sin(TAU * 5 * t + m)) / SR; const x = saw(ph); return (f1(x) + 0.6 * f2(x) + 0.25 * f3(x)) * adsr(t, BAR - 0.1, 0.6, 0.6); }, { gain: 0.05, pan: (m % 3 - 1) * 0.4 });
    }
    const f = mtof(ROOT[bar % 4] - 12); let ph = 0;
    play(b, bar * BAR, BAR, (t) => { ph += f / SR; return Math.sin(TAU * ph) * adsr(t, BAR - 0.1, 0.05, 0.2); }, { gain: 0.2 });
  }
}
const LFN = [l0, l1, l2, l3, l4, l5, l6, l7];

// ── le vent : un bruit filtré dont le niveau suit la densité de l'air autour de la caméra et sa vitesse ──
const WIND = bus();
function wind() {
  const alt = (T) => PL.altAt(T);
  for (const [ch, s0] of [[WIND.l, 0], [WIND.r, 1]]) {
    const lp = svf(600, 0.6, 0), bp = svf(1200, 1.5, 1);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const T = i / SR, h = alt(T);
      const rho = Math.exp(-h / 8); // densité de l'air (relative)
      const v = Math.abs(Math.log(alt(T + 0.02) / alt(T - 0.02))) / 0.04; // vitesse de montée (log)
      const inCloud = h > 1.5 && h < 4.6 ? Math.sin(Math.PI * (h - 1.5) / 3.1) : 0;
      const gust = 0.6 + 0.4 * Math.sin(TAU * 5 * T / DUR + s0) * Math.sin(TAU * 9 * T / DUR + 1.1);
      lp.freq(250 + 700 * gust + 900 * Math.min(1, v * 0.5));
      bp.freq(900 + 1400 * gust);
      const n = wn();
      const a = Math.min(1.2, rho * (0.35 + 0.65 * Math.min(1.5, v * 0.6)) * (1 + 1.5 * inCloud));
      const y = (lp(n) * 1.0 + bp(n) * 0.25) * a * gust;
      if (pass) ch[i] = y;
    }
  }
}

// ── les bruitages ──
const SFX = bus();
function step(T, k, gain = 0.16) { // chaque étape : une cloche, une note plus haut à chaque fois
  const m = [76, 78, 80, 83, 85, 87, 88][k - 1], f = mtof(m);
  const bp = svf(3500, 3, 1); play(SFX, T, 0.03, (t) => bp(wn()) * env(t, 0.0003, 0.004) * 3, { gain: 0.2 });
  play(SFX, T, 1.8, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 6) + 0.2 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.5), { gain, pan: 0.15 });
  INFO.cues.push({ T, type: 'step' + k });
}
function whoosh(T, len, gain = 0.3, up = true) { // un souffle qui passe (nuage, plongée)
  const bp = svf(400, 1.0, 1); play(SFX, T, len, (t) => { const k = t / len; bp.freq(300 * 2 ** (3.2 * (up ? k : 1 - k))); return bp(wn()) * Math.sin(Math.PI * k) ** 1.4 * 1.4; }, { gain, pan: up ? 0.2 : -0.2 });
  INFO.cues.push({ T, type: 'whoosh' });
}
function space(T) { // 100 km : un grand coup grave et un scintillement, le vent s'est tu
  kick(SFX, T, 0.6, 55);
  const lp = svf(300, 0.7, 0); play(SFX, T, 3.2, (t) => { lp.freq(300 + 6000 * Math.exp(-t * 1.4)); return lp(wn()) * Math.exp(-t * 1.6); }, { gain: 0.08 });
  CH[(Math.floor(T / BAR)) % 4].forEach((m, k) => { const f = mtof(m + 24); play(SFX, T + k * 0.07, 3, (t) => Math.sin(TAU * f * t) * env(t, 0.004, 1.3), { gain: 0.04, pan: (k - 2) * 0.3 }); });
  INFO.cues.push({ T, type: 'space' });
}
function sunset(T, len) { // le soleil passe derrière la Terre : un accord qui s'ouvre lentement
  CH[0].forEach((m, k) => { const lp = svf(400, 0.8, 0); let ph = 0; play(SFX, T, len, (t) => { ph += mtof(m) / SR; lp.freq(300 + 2500 * Math.sin(Math.PI * t / len)); return lp(saw(ph)) * Math.sin(Math.PI * t / len) ** 2; }, { gain: 0.05, pan: (k - 2) * 0.35 }); });
  INFO.cues.push({ T, type: 'sunset' });
}
function bloom(T) { // « Sunlight + air. » : un coup et une pluie de notes aiguës
  kick(SFX, T, 0.5, 65);
  CH[(Math.floor(T / BAR)) % 4].forEach((m, k) => { const f = mtof(m + 24); play(SFX, T + k * 0.05, 3, (t) => Math.sin(TAU * f * t) * env(t, 0.004, 1.2), { gain: 0.045, pan: (k - 2) * 0.3 }); });
  INFO.cues.push({ T, type: 'bloom' });
}
function cues() {
  for (const S of PL.STEPS) step(PL.S0(S.k), S.k);
  whoosh(PL.CUE.clouds_in - 0.4, PL.CUE.clouds_out - PL.CUE.clouds_in + 0.8, 0.32, true);
  space(PL.S0(6));
  sunset(PL.CUE.sunset, 4.5);
  bloom(PL.LINE2);
  whoosh(PL.DIVE, 2.4, 0.4, false); // la plongée
}

// le volume de chaque couche : l'accroche a la nappe et l'arpège ; une couche de plus par étape ;
// la batterie et la basse s'arrêtent dans l'espace ; la plongée ne garde que la nappe ; l'accroche revient
function gate(k, T) {
  if (k <= 1) return k === 1 ? 1 - 0.6 * sm((T - PL.LINE1) / 0.5) * (1 - sm((T - PL.BACK) / 0.3)) : 1;
  let open = sm((T - PL.S0(k) + 0.03) / 0.1);
  if (k === 2) open = Math.max(open, 0.7); // la basse est là dès l'accroche
  const drums = k >= 2 && k <= 4 ? 1 - sm((T - PL.S0(6) + 0.02) / 0.15) : 1;
  const dive = 1 - sm((T - PL.DIVE) / 0.8);
  if (k === 2 && T > PL.DIVE) return Math.max(dive, 0.7 * sm((T - PL.BACK) / 0.3)); // revient avec l'accroche (raccord de boucle)
  return open * drums * dive;
}
// le filtre suit la montée : sourd au ras de l'eau, grand ouvert en orbite, se referme dans la plongée
function cutoff(T) {
  const h = PL.altAt(T), u = Math.log(h / 0.22) / Math.log(440 / 0.22);
  return 2600 * 2 ** (u * 2.6);
}
export function renderMusic() {
  for (let k = 0; k <= 7; k++) if (!MUTE.has('l' + k)) LFN[k](LAY[k]);
  if (!MUTE.has('wind')) wind();
  if (!MUTE.has('sfx')) cues();
  const raw = bus();
  for (let k = 0; k <= 7; k++) for (let i = 0; i < N; i++) { const g = gate(k, i / SR); raw.l[i] += LAY[k].l[i] * g; raw.r[i] += LAY[k].r[i] * g; }
  const mus = bus();
  const fl = svf(2000, 0.7, 0), fr = svf(2000, 0.7, 0);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const c = cutoff(i / SR); fl.freq(c); fr.freq(c); const L = fl(raw.l[i]), R = fr(raw.r[i]); if (pass) { mus.l[i] = L; mus.r[i] = R; } }
  reverb(mus, 0.26, 1.2);
  const out = bus();
  for (let i = 0; i < N; i++) { out.l[i] = mus.l[i] + SFX.l[i] + WIND.l[i] * 0.42; out.r[i] = mus.r[i] + SFX.r[i] + WIND.r[i] * 0.42; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0); for (let i = 0; i < N; i++) ch[i] = b(a(ch[i])); }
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
