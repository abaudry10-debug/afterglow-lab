// La bande-son du clip « Every wave, Opus 5.6 makes the next one prettier. », écrite en code : aucun son extérieur.
// Une vague casse sur chaque temps fort (120 BPM, une par seconde) : bruit de console, puis souffle, claquement et écume de plus en plus vrais.
// La grande : la mer se tait, un grondement monte, la lèvre passe au-dessus de nous, puis le son creux de l'intérieur du tube, et le souffle qui recrache tout.
// Outils et instruments repris de every-bomb/clip/sound.mjs.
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
let seed = 77;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wn = () => rnd() * 2 - 1;
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
export const INFO = { cues: [] };
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
const saw = (ph) => 2 * (ph % 1) - 1, tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);
const BAR = 2, E8 = 0.25, T0 = 1; // 120 BPM ; la mesure 0 commence quand la première vague casse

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

function square(b, t0, len, m, g, duty = 0.5, pan = 0) { const f = mtof(m), lp = svf(7000, 0.7, 0); let ph = 0; play(b, t0, len, (t) => { ph += f / SR; return lp((ph % 1) < duty ? 1 : -1) * Math.exp(-t * 2.2); }, { gain: g, pan }); }
function hat(b, t0, g, d = 0.03) { const hp = svf(7000, 0.8, 2); play(b, t0, d * 5, (t) => hp(wn()) * env(t, 0.0005, d), { gain: g, pan: 0.25 }); }
function snare(b, t0, g) { const bp = svf(1900, 0.8, 1); let ph = 0; play(b, t0, 0.25, (t) => { ph += 190 / SR; return bp(wn()) * 1.4 * env(t, 0.0005, 0.07) + Math.sin(TAU * ph) * env(t, 0.001, 0.05) * 0.6; }, { gain: g }); }
function stac(b, t0, m, g, pan = 0) { pluck(b, t0, m, g, pan, 0.16); pad(b, t0, 0.06, [m], g * 0.5, 2600, 0.012); } // cordes piquées
function brass(b, t0, len, ms, g = 0.09) { // cuivres : scies dont le filtre s'ouvre avec l'attaque
  ms.forEach((m, k) => { const lp = svf(400, 0.9, 0), ph = [rnd(), rnd()]; play(b, t0, len + 0.25, (t) => { let v = 0; for (let d = 0; d < 2; d++) { ph[d] += mtof(m) * (1 + (d - 0.5) * 0.006) / SR; v += saw(ph[d]); } lp.freq(350 + 2300 * Math.min(1, t / 0.07) * Math.exp(-t * 0.9)); return Math.tanh(lp(v * 0.6) * 1.4) * adsr(t, len, 0.03, 0.2); }, { gain: g, pan: (k / Math.max(1, ms.length - 1) - 0.5) * 0.6 }); }); }
function taiko(b, t0, g = 0.5, f0 = 78) { let ph = 0; const lp = svf(900, 0.8, 0); play(b, t0, 0.9, (t) => { ph += TAU * f0 * (1 + 0.7 * Math.exp(-t * 28)) / SR; return Math.sin(ph) * env(t, 0.002, 0.24) + lp(wn()) * env(t, 0.001, 0.035) * 0.9; }, { gain: g }); }
function noiseHit(b, t0, len, g, f0, f1, q = 0.9, pan = 0) { const bp = svf(f0, q, 1); play(b, t0, len, (t) => { bp.freq(f0 * Math.pow(f1 / f0, t / len)); return bp(wn()) * Math.sin(Math.PI * Math.min(1, t / len) ** 0.5); }, { gain: g, pan }); }

// ── la musique ── ré majeur ; une couche de plus par vague : bips, basse, batterie, cloches, cordes, cuivres, chœur
const at = (bar, e = 0) => T0 + bar * BAR + e * E8;
const ver = (t) => Math.max(1, Math.min(20, Math.floor(t + 1e-4) + 1));
//            ré               la               si m             sol              ré/fa#           la               si m             sol              la sus → la
const CH = [[50, 57, 62, 66], [49, 57, 61, 64], [50, 54, 59, 62], [50, 55, 59, 62], [54, 57, 62, 66], [52, 57, 61, 64], [54, 59, 62, 66], [55, 59, 62, 67], [57, 62, 64, 69]];
const ROOT = [38, 33, 35, 31, 30, 33, 35, 31, 33];
// le thème : une vague : trois notes qui montent, une qui retombe
const TH = [
  [[0, 74, 1], [1, 78, 1], [2, 81, 2], [4, 78, 1], [5, 81, 1], [6, 86, 2]], [[0, 85, 1], [1, 81, 1], [2, 76, 2], [4, 73, 1], [5, 76, 1], [6, 81, 2]],
  [[0, 74, 1], [1, 78, 1], [2, 83, 2], [4, 81, 1], [5, 83, 1], [6, 86, 2]], [[0, 88, 1], [1, 86, 1], [2, 83, 2], [4, 79, 1], [5, 83, 1], [6, 86, 2]],
  [[0, 81, 1], [1, 86, 1], [2, 90, 2], [4, 88, 1], [5, 86, 1], [6, 81, 2]], [[0, 85, 1], [1, 88, 1], [2, 93, 2], [4, 88, 1], [5, 85, 1], [6, 88, 2]],
  [[0, 86, 1], [1, 90, 1], [2, 95, 2], [4, 93, 1], [5, 90, 1], [6, 86, 2]], [[0, 91, 1], [1, 95, 1], [2, 98, 2], [4, 95, 1], [5, 93, 1], [6, 91, 2]],
  [[0, 93, 1], [1, 90, 1], [2, 88, 1], [3, 86, 1], [4, 88, 1], [5, 90, 1], [6, 93, 1], [7, 97, 1]]];

const CHIP = bus(), MUS = bus(), SFX = bus(), BIG = bus();
function music() {
  square(CHIP, 0, 0.22, 62, 0.11); square(CHIP, 0.25, 0.22, 66, 0.11); square(CHIP, 0.5, 0.22, 69, 0.11); square(CHIP, 0.75, 0.22, 73, 0.11); // la levée
  for (let bar = 0; bar < 9; bar++) {
    for (const [e, m, d] of TH[bar]) { const t = at(bar, e), v = ver(t), len = d * E8; if (t >= PL.CALM) continue; const lo = m > 90 ? 12 : 0;
      if (v <= 8) square(CHIP, t, len * 0.92, m, v <= 5 ? 0.12 : 0.05, v >= 4 ? 0.25 : 0.5);
      if (v >= 6) bell(MUS, t, m - lo, v < 14 ? 0.085 : 0.05, 0.15, 0.7);
      if (v >= 9) pad(MUS, t, len * 0.95, [m - lo], 0.045, 3600, 0.04);
      if (v >= 13) brass(MUS, t, len * 0.9, [m - 12 - lo], 0.075);
      if (v >= 15) choir(MUS, t, len * 0.95, [m - lo], 0.05); }
    for (let e = 0; e < 8; e++) { const t = at(bar, e), v = ver(t), c = CH[bar]; if (t >= PL.CALM) continue;
      if (v >= 2 && v <= 8 && e % 2 === 0) { const f = mtof(ROOT[bar] + 12); let ph = 0; play(CHIP, t, E8 * 1.7, (s) => { ph += f / SR; return tri(ph) * Math.exp(-s * 3); }, { gain: 0.26 }); }
      if (v >= 4 && v <= 9) { square(CHIP, t, 0.11, c[e % 4] + 24, 0.033, 0.125, 0.4); square(CHIP, t + 0.125, 0.11, c[(e + 1) % 4] + 24, 0.028, 0.125, -0.4); }
      if (v >= 5 && e % 4 === 2) { snare(MUS, t, v < 12 ? 0.14 : 0.20); clap(MUS, t, 0.09); } if (v >= 5) { hat(MUS, t + 0.125, 0.045); if (v >= 11) hat(MUS, t, 0.03, 0.02); }
      if (v >= 7) bass(MUS, t, E8 * 0.9, ROOT[bar] + (ROOT[bar] < 32 ? 12 : 0) + (e % 4 === 3 ? 12 : 0), v < 13 ? 0.24 : 0.30);
      if (v >= 8) for (const h of [0, 0.125]) celesta(MUS, t + h, [c[0], c[2], c[1], c[3]][(e * 2 + (h ? 1 : 0)) % 4] + 24, 0.06, h ? 0.5 : -0.5); // des arpèges qui brillent comme l'eau
      if (v >= 12 && [0, 3, 6].includes(e)) taiko(MUS, t, 0.36, 88); if (v >= 16) for (const h of [0, 0.125]) stac(MUS, t + h, c[(e + (h ? 2 : 0)) % 4] + 12, 0.10, h ? 0.4 : -0.4); }
    for (const h of [0, 4]) { const t = at(bar, h), v = ver(t), c = CH[bar]; if (t >= PL.CALM) continue; const len = Math.min(1, PL.CALM - t);
      if (v >= 8) pad(MUS, t, len, c.map((m) => m + 12), 0.022 + 0.002 * (v - 8), 1100 + 150 * (v - 8), 0.08);
      if (v >= 11) choir(MUS, t, len, c.map((m) => m + 12), 0.018 + 0.004 * (v - 11));
      if (v >= 14) brass(MUS, t, 0.4, [ROOT[bar] + 12, ROOT[bar] + 19, c[2]], 0.07); }
  }
  // le calme : trois notes de cloche, un accord suspendu qui enfle
  for (const [t, m] of [[19.25, 86], [19.75, 81], [20.25, 76]]) bell(BIG, t, m, 0.10, 0.1, 1.5);
  pad(BIG, 20.3, PL.BIG - 20.35, [45, 57, 62, 64, 69], 0.030, 1300, 1.3); choir(BIG, 20.9, PL.BIG - 20.95, [57, 62, 64, 69], 0.030); swell(BIG, 20.5, PL.BIG - 20.5, 0.22);
  { let ph = 0; const n = PL.BIG - 20.7; play(BIG, 20.7, n, (t) => { ph += mtof(57) * 2 ** (t / n) / SR; return (saw(ph) * 0.4 + Math.sin(TAU * ph)) * (t / n) ** 1.6; }, { gain: 0.045 }); }
  // la grande : le thème au ralenti, large ; un accord par seconde
  for (const [t, l, c, r, mel] of [[PL.BIG, 1.0, [50, 57, 62, 66], 38, 81], [23.0, 0.95, [54, 59, 62, 66], 35, 86], [PL.LINE1, 0.85, [55, 59, 62, 67], 31, 90], [PL.LINE2, 0.65, [57, 61, 64, 69], 33, 88], [25.4, 1.75, [50, 57, 62, 69], 38, 93]]) {
    pad(BIG, t, l, c.map((m) => m + 12), 0.055, 3000, 0.07); choir(BIG, t, l, [...c.map((m) => m + 12), mel], 0.058); brass(BIG, t, l * 0.95, [r + (r < 34 ? 12 : 0), r + 24, c[1], c[3]], 0.072); bass(BIG, t, l, r + (r < 32 ? 12 : 0), 0.32); pad(BIG, t, l, [mel], 0.055, 4300, 0.05); bell(BIG, t, mel, 0.06, 0.2, 1.4); taiko(BIG, t, 0.5, 70); for (let i = 0; i < Math.floor(l / 0.125); i++) celesta(BIG, t + i * 0.125, c[(i * 3) % 4] + 24 + 12 * (i % 3 === 2), 0.045, i % 2 ? 0.6 : -0.6); }
}
// une vague : la montée (l'air chassé), le claquement de la lèvre, le grondement, puis l'écume qui pétille ; k : 0 (petite) → 1 (grande)
function wave(b, t0, k, g, up = 0.55) {
  const bp = svf(700, 0.8, 1), lp = svf(3000, 0.7, 0), lr = svf(170, 0.8, 0), hp = svf(2600, 0.6, 2), hs = svf(5200, 0.7, 1);
  play(b, t0 - up, up, (t) => { const u = t / up; bp.freq(300 + 1500 * u * u); return bp(wn()) * u ** 2.6; }, { gain: g * (0.30 + 0.15 * k), pan: 0.35 });
  let a = 1, q = 0; const len = 1.0 + 2.2 * k; play(b, t0, len, (t) => { lp.freq(500 + (5200 - 1800 * k) * Math.exp(-t * (5.5 - 3 * k))); if (q++ % 900 === 0) a = 0.72 + 0.5 * rnd(); return lp(wn()) * 1.5 * (1 - Math.exp(-t * 90)) * Math.exp(-t * (4.2 - 2.6 * k)) * a; }, { gain: g * 0.80, pan: 0.1 }); // l'eau qui s'abat
  play(b, t0, len, (t) => lr(wn()) * 2.4 * Math.exp(-t * (3.6 - 2.2 * k)) * (0.75 + 0.25 * Math.sin(TAU * 5.1 * t + 2 * Math.sin(TAU * 1.3 * t))), { gain: g * (0.35 + 0.55 * k) }); // le grondement
  let h = 0, c = 0; play(b, t0 + 0.08, len * 1.15, (t) => { if (c++ % 60 === 0) h = rnd() ** 3 * 1.6; return (hp(wn()) * 0.35 + hs(wn()) * h) * sm(t / 0.12) * Math.exp(-t * (2.6 - 1.4 * k)); }, { gain: g * 0.42, pan: -0.25 }); // l'écume
}
function crackle(b, t0, len, n, g) { for (let i = 0; i < n; i++) { const t = t0 + len * rnd() ** 1.6, f = 1800 + 4200 * rnd(), bp = svf(f, 5, 1); play(b, t, 0.022, (s) => bp(wn()) * Math.exp(-s * 260), { gain: g * (0.3 + 0.7 * rnd()), pan: rnd() * 1.4 - 0.7 }); } }
function bubbles(b, t0, len, n, g) { for (let i = 0; i < n; i++) { const t = t0 + len * rnd() ** 1.4, f = 380 + 1500 * rnd() ** 2; let ph = 0; play(b, t, 0.07, (s) => { ph += f * (1 + 5 * s) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 55); }, { gain: g * (0.4 + 0.6 * rnd()), pan: rnd() * 1.4 - 0.7 }); } }
function squeak(b, t0, g, pan) { let ph = 0; play(b, t0, 0.34, (t) => { ph += (5200 + 2600 * Math.sin(TAU * 4.5 * t + 0.6) + 500 * Math.sin(TAU * 38 * t)) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.34); }, { gain: g, pan }); for (let i = 0; i < 9; i++) { const bp = svf(6500, 3, 1); play(b, t0 + 0.4 + i * (0.05 - 0.003 * i), 0.012, (s) => bp(wn()) * Math.exp(-s * 400), { gain: g * 4, pan }); } } // un dauphin : sifflement, puis clics
function cues() {
  PL.T.forEach((l, i) => { const v = i + 1; INFO.cues.push({ T: l, type: 'vague ' + v });
    if (v <= 5) { let h = 0, k = 0; const hold = [40, 30, 22, 15, 10][i]; play(SFX, l - 0.4, 0.4, (t) => { if (k++ % Math.round(hold * (2.2 - 3 * t)) === 0) h = rnd() < 0.5 ? -1 : 1; return h * (t / 0.4) ** 2.2; }, { gain: 0.12 }); let h2 = 0, k2 = 0; play(SFX, l, 0.7, (t) => { if (k2++ % Math.round(hold * (0.6 + t * 1.6)) === 0) h2 = rnd() < 0.5 ? -1 : 1; return h2 * Math.exp(-t * 6.5); }, { gain: 0.26 }); } // le bruit d'une vieille console : la vague en « pchhh »
    else { const k = (v - 6) / 13; wave(SFX, l, 0.02 + 0.40 * k, 0.40 + 0.24 * k); if (v < 13) kick(SFX, l, 0.45, 110); else { kick(SFX, l, 0.5, 80); taiko(SFX, l, 0.25, 60); } if (v >= 8) bubbles(SFX, l + 0.1, 0.7, 4 + Math.round(14 * k), 0.05); if (v >= 15) crackle(SFX, l + 0.05, 0.8, 26, 0.10); }
    if (v < 19) { let ph = 0; play(SFX, l + 0.02, 0.13, (t) => { ph += (v < 6 ? 380 + 2600 * t : 520 + 900 * t) / SR; return (v < 6 ? ((ph % 1) < 0.5 ? 0.6 : -0.6) : Math.sin(TAU * ph)) * Math.exp(-t * 14); }, { gain: 0.08 }); } // Pixel saute
  });
  squeak(SFX, 17.35, 0.030, -0.4); squeak(SFX, 18.3, 0.028, -0.3);
  // le calme : un clapot, la mer qui se retire, le grondement qui arrive par en dessous
  { const lp = svf(700, 0.6, 0); play(SFX, 19.2, 1.9, (t) => lp(wn()) * (0.4 + 0.6 * Math.sin(TAU * 0.8 * t + 1) ** 2) * sm(t / 0.4) * sm((1.9 - t) / 0.5), { gain: 0.10 }); } bubbles(SFX, 19.4, 1.4, 7, 0.05);
  { let ph = 0; play(SFX, 20.28, 0.24, (t) => { ph += (480 + 900 * t) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.24); }, { gain: 0.07 }); } // « hm ? »
  { const n = 23.0 - 20.2, lp = svf(90, 0.8, 0), bp = svf(300, 0.7, 1); let ph = 0; play(BIG, 20.2, n, (t) => { const u = t / n; ph += (31 + 6 * Math.sin(TAU * 2.1 * t)) / SR; bp.freq(160 + 900 * u * u); lp.freq(80 + 160 * u); return (lp(wn()) * 3 + Math.sin(TAU * ph) * 0.5) * u ** 1.3 + bp(wn()) * 1.5 * u ** 1.8; }, { gain: 0.95 }); }
  // la lèvre passe au-dessus de nous
  { const bp = svf(900, 1.0, 1); play(BIG, 22.05, 1.0, (t) => { bp.freq(2600 * 2 ** (-2.4 * t)); return bp(wn()) * Math.sin(Math.PI * t) ** 1.4; }, { gain: 0.42, pan: 0.2 }); }
  // elle s'abat : le grand choc, puis l'intérieur du tube, creux et sourd
  wave(BIG, 23.0, 1, 0.80, 0.4); boom(BIG, 23.0, 0.55); kick(BIG, PL.BIG, 0.7, 70); INFO.cues.push({ T: 23.0, type: 'LA GRANDE' });
  { const n = 26.2 - 23.05, r = [svf(118, 5, 1), svf(236, 6, 1), svf(391, 7, 1)], lp = svf(1500, 0.7, 0); play(BIG, 23.05, n, (t) => { const x = wn(); return (r[0](x) * 1.6 + r[1](x) + r[2](x) * 0.7) * (0.85 + 0.15 * Math.sin(TAU * 0.9 * t)) + lp(x) * 0.22 * (0.7 + 0.3 * Math.sin(TAU * 2.3 * t)); }, { gain: 0.30 }); }
  crackle(BIG, 23.1, 3.0, 90, 0.09); bubbles(BIG, 23.4, 2.6, 26, 0.035); squeak(BIG, 24.95, 0.040, 0.3); squeak(BIG, 25.75, 0.026, -0.4);
  // le souffle : l'air comprimé recrache un nuage blanc
  { const n = PL.END - 26.1, bp = svf(500, 0.6, 1), hp = svf(3000, 0.6, 2); play(BIG, 26.1, n + 0.1, (t) => { const u = Math.min(1, t / n), x = wn(); bp.freq(350 + 2400 * u * u); return bp(x) * u ** 1.3 + hp(x) * 0.30 * u ** 2.2; }, { gain: 0.62 }); }
  // retour à la console
  square(CHIP, PL.END + 0.08, 0.10, 69, 0.09); square(CHIP, PL.END + 0.20, 0.10, 73, 0.09); square(CHIP, PL.END + 0.32, 0.30, 74, 0.09, 0.25);
  // l'air marin
  const amb = (t0, t1, f, q, g) => { const a = svf(f, q, 1), n = t1 - t0; play(SFX, t0, n, (t) => a(wn()) * sm(t / 0.5) * sm((n - t) / 0.1) * (0.75 + 0.25 * Math.sin(TAU * 0.35 * t)), { gain: g }); };
  amb(9, PL.CALM, 600, 0.6, 0.045); amb(16, PL.CALM, 1500, 1.3, 0.03);
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.24, 1.15); reverb(SFX, 0.12, 1.05); reverb(BIG, 0.22, 1.5);
  const out = bus(); for (let i = 0; i < N; i++) { const t = i / SR; let d = 1; for (const l of PL.T) { const s = t - l; if (s >= 0 && s < 0.6) d = Math.min(d, 1 - 0.38 * Math.exp(-s * 7)); } if (t > PL.CALM) d *= 1 - 0.94 * sm((t - PL.CALM) / 0.15); // la musique s'efface un instant sous chaque vague, et se tait avant la grande
    const e = t > PL.END ? Math.exp(-(t - PL.END) * 16) : 1, early = 1.5 - 0.5 * sm((t - 5) / 2); for (const c of ['l', 'r']) out[c][i] = CHIP[c][i] * early + MUS[c][i] * d + SFX[c][i] * e + BIG[c][i] * e; }
  for (let i = N - 600; i < N; i++) { const g = (N - i) / 600; out.l[i] *= g; out.r[i] *= g; }
  for (const ch of [out.l, out.r]) { const a = svf(16000, 0.7, 0), b = svf(16000, 0.7, 0), h = svf(38, 0.7, 2), lo = svf(105, 0.6, 0); for (let i = 0; i < N; i++) { const x = h(b(a(ch[i]))); ch[i] = x - 0.38 * lo(x); } } // un peu moins de graves : beaucoup écoutent sur un téléphone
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
