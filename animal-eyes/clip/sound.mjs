// La bande-son du clip « Your dog sees this game like THIS. », écrite en code : aucun son extérieur.
// Un seul thème, comme il n'y a qu'un seul monde : chaque animal le rejoue avec ses instruments.
// toi : fanfare claire · chien : pizzicati étouffés · aigle : chœur et cordes larges · abeille : trilles et bourdonnement
// nuit : plus rien que le cœur des lapins · serpent : basse et cascabelle · crevette-mante : carillon à toute vitesse, puis désaccordé · toi : retour du thème
// Outils et instruments repris de hold-b/clip/sound.mjs.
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
// ré → si mineur → sol → la : [basse, accord]
const CH = [[38, [62, 66, 69, 74]], [35, [62, 66, 71, 74]], [31, [59, 62, 67, 71]], [33, [61, 64, 69, 73]]];
const MEL = [[78, 0, 81, 0, 86, 0, 85, 81], [83, 0, 78, 0, 74, 0, 78, 0], [79, 0, 83, 0, 86, 0, 88, 86], [85, 0, 81, 0, 76, 0, 81, 0]];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
function brass(b, t0, m, len, g, pan = 0) { const lp = svf(900, 0.9, 0); let p1 = rnd(), p2 = rnd(); play(b, t0, len + 0.12, (t) => { p1 += mtof(m) * 1.003 / SR; p2 += mtof(m) * 0.997 / SR; lp.freq(700 + 2600 * Math.min(1, t / 0.05) * Math.exp(-t * 2.2)); return lp(saw(p1) + saw(p2)) * 0.5 * adsr(t, len, 0.018, 0.1); }, { gain: g, pan }); }
function flute(b, t0, m, len, g, pan = 0) { const n = svf(mtof(m) * 2, 3, 1); let ph = 0; play(b, t0, len + 0.1, (t) => { ph += mtof(m) * (1 + 0.005 * Math.sin(TAU * 5.5 * t) * Math.min(1, t * 5)) / SR; return (Math.sin(TAU * ph) + 0.18 * Math.sin(TAU * 2 * ph) + 0.12 * n(wn())) * adsr(t, len, 0.03, 0.1); }, { gain: g, pan }); }
function music() {
  for (let e = 0; e < DUR / E8; e++) {
    const t = e * E8, i = Math.floor(t / 2) % 4, [root, c] = CH[i], k = e % 8, m = MEL[i][k], pl = c[ARP[k]], pan = k % 2 ? 0.4 : -0.4;
    if (t < 2 || t >= 22) { // toi : tout l'orchestre
      if (m) { brass(MUS, t, m - 12, m && !MEL[i][(k + 1) % 8] ? 0.42 : 0.2, 0.13, 0.1); celesta(MUS, t, m, 0.10, 0.2); } pluck(MUS, t, pl + 12, 0.10, pan); if (k % 2 === 0) kick(MUS, t, 0.5, 110); if (k % 4 === 2) snare(MUS, t, 0.20); hat(MUS, t + 0.125, 0.05); bass(MUS, t, 0.22, root + (k % 4 === 3 ? 12 : 0), 0.32);
    } else if (t < 5.5) { // le chien : le même air, étouffé, à la bonne franquette
      if (m) pluck(MUS, t, m - 12, 0.24, 0.05, 0.35); if (k % 2) pluck(MUS, t, pl, 0.10, pan, 0.25); if (k % 2 === 0) { bass(MUS, t, 0.2, root + 12, 0.24); tom(MUS, t, 0.16, 120); } else hat(MUS, t, 0.03);
    } else if (t < 10) { // l'aigle : très large
      if (t >= 6 && m && k % 2 === 0) flute(MUS, t, m, 0.46, 0.10, 0.15); pluck(MUS, t, pl + 12, t < 8.5 ? 0.05 : 0.09, pan); if (k === 0 && t >= 6) tom(MUS, t, 0.4, 70); if (t >= 8.5 && k % 2 === 0) kick(MUS, t, 0.35, 90);
    } else if (t < 13.3) { // l'abeille : trilles
      for (let q = 0; q < 2; q++) celesta(MUS, t + q * 0.125, c[(k + q * 2) % 4] + 24 + (q ? 2 : 0) * (k % 2), 0.055, Math.sin(t * 5) * 0.6); if (m) bell(MUS, t, m, 0.07, 0.2, 0.5); if (k % 2 === 0) { bass(MUS, t, 0.2, root + 12, 0.2); hat(MUS, t, 0.04); } hat(MUS, t + 0.125, 0.045);
    } else if (t < 14.5) { /* le silence */ } else if (t < 17.5) { // le serpent
      if (k % 4 === 0) bass(MUS, t, 0.7, 26 + (Math.floor(t) % 2 ? 1 : 0), 0.42); if (t >= 15 && k % 2 === 1) pluck(MUS, t, [50, 53, 51, 56][(e >> 1) % 4], 0.12, pan, 0.4); if (t >= 16.25) { tom(MUS, t, 0.14 + (t - 16.25) * 0.12, 90 + (t - 16) * 40); tom(MUS, t + 0.125, 0.10 + (t - 16.25) * 0.10, 100); }
    } else if (t < 19.5) { // la crevette : douze notes, tout le carillon
      for (let q = 0; q < 4; q++) celesta(MUS, t + q * 0.0625, 62 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 24, 19, 12][(e * 4 + q) % 12] + (i % 2 ? 2 : 0), 0.075, ((q / 3) * 2 - 1) * 0.7); if (k % 2 === 0) { kick(MUS, t, 0.5, 110); bass(MUS, t, 0.22, 38, 0.3); } if (k % 4 === 2) clap(MUS, t, 0.18); hat(MUS, t + 0.125, 0.05);
    } else if (t < 22) { // … mais tout sonne presque pareil : deux notes, l'air se tasse
      const mm = m ? 74 + (m > 81 ? 1 : 0) : 0; if (mm) { let ph = 0; play(MUS, t, 0.2, (s) => { ph += mtof(mm - 12) / SR; return ((ph % 1) < 0.5 ? 1 : -1) * env(s, 0.002, 0.07); }, { gain: 0.09 }); } if (k % 2 === 0) { bass(MUS, t, 0.2, 38, 0.28); kick(MUS, t, 0.32, 95); } else hat(MUS, t, 0.035);
    }
  }
  pad(MUS, 0, 1.9, CH[0][1], 0.04, 2200, 0.02); pad(MUS, 5.6, 2.3, [50, 57, 62, 66, 69], 0.06, 2000, 0.4); pad(MUS, 8, 1.95, [50, 57, 62, 66, 74], 0.07, 3400, 0.4); choir(MUS, 6.2, 1.7, [62, 66, 69, 74], 0.05); choir(MUS, 8.5, 1.4, [66, 69, 74, 78], 0.06); pad(MUS, 10, 3.2, [62, 69, 74], 0.022, 1800, 0.3);
  pad(MUS, 14.5, 2.9, [38, 45, 51], 0.07, 500, 0.5); choir(MUS, 17.5, 1.9, [62, 69, 74, 78, 81], 0.045); pad(MUS, 17.5, 1.9, [50, 62, 66, 69, 74], 0.06, 3600, 0.03); pad(MUS, 22, 1.95, CH[3][1], 0.05, 2600, 0.02); choir(MUS, 22, 1.7, [69, 73, 76], 0.035);
  swell(MUS, 16.4, 1.1, 0.16); swell(MUS, 21.3, 0.7, 0.10); swell(MUS, 23.2, 0.78, 0.08);
}
const whoosh = (t0, len, f0, f1, g, pan = 0, q = 1.4) => { const bp = svf(f0, q, 1); play(SFX, t0, len, (t) => { const u = t / len; bp.freq(f0 * (f1 / f0) ** u); return bp(wn()) * Math.sin(Math.PI * u); }, { gain: g, pan }); };
const chirp = (t0, f0, f1, l, g, pan = 0, wave = tri) => { let ph = 0; play(SFX, t0, l, (t) => { ph += f0 * (f1 / f0) ** (t / l) / SR; return wave(ph) * Math.sin(Math.PI * Math.min(1, t / l)); }, { gain: g, pan }); };
const cue = (T0, type) => INFO.cues.push({ T: T0, type });
function cues() {
  // les pièces, les sauts et les rebonds de la balle, quand la caméra est avec Pixel
  const along = (t) => t < 5.6 || t > 16.2; let k0 = null;
  for (let f = 0; f < DUR * 240; f++) { const t = f / 240; if (!along(t)) { k0 = null; continue; } const k = Math.ceil((PL.dogX(t) + 0.35) / 2.5); if (k0 !== null && k !== k0) { const s = [0, 4, 7, 12][((k0 % 4) + 4) % 4], g = t > 14 && t < 17.5 ? 0.04 : 0.085; celesta(SFX, t, 86 + s, g, 0.15); celesta(SFX, t + 0.06, 90 + s, g, 0.15); } k0 = k; }
  for (let j = 0; j < 12; j++) { const t = 1 + j * 2 - 0.36; if (along(t) && t < 23.6) { chirp(t, 260, 620, 0.16, 0.10, -0.1); const l = t + 0.72; const lp = svf(500, 0.8, 0); play(SFX, l, 0.12, (x) => lp(wn()) * env(x, 0.001, 0.025), { gain: 0.4 }); } }
  for (let t = 0; t < 24; t += 0.5) if (along(t)) { let ph = 0; play(SFX, t, 0.14, (x) => { ph += (230 + 260 * x) / SR; return Math.sin(TAU * ph) * env(x, 0.001, 0.04); }, { gain: t > 2 ? 0.13 : 0.16, pan: 0.2 }); if (t >= 18.5 && t < 22.5) { let p2 = 0; play(SFX, t + 0.25, 0.14, (x) => { p2 += (250 + 260 * x) / SR; return Math.sin(TAU * p2) * env(x, 0.001, 0.04); }, { gain: 0.13, pan: 0.4 }); } }
  // la ligne qui balaie l'écran, et la trouvaille : deux jappements inventés
  whoosh(T.sweep, 0.9, 3500, 300, 0.30, 0.2); for (const [o, f] of [[0.05, 420], [0.24, 470]]) { const bp = svf(1100, 2, 1); let ph = 0; play(SFX, T.dog + o, 0.13, (t) => { ph += f * (1.5 - 3.5 * t) / SR; return bp(saw(ph) * 1.2 + wn() * 0.35) * env(t, 0.006, 0.05); }, { gain: 0.42 }); } cue(T.dog, 'chien');
  celesta(SFX, T.found, 81, 0.15); celesta(SFX, T.found + 0.09, 86, 0.15); cue(T.found, 'balle');
  // l'aigle : l'envol, le cri, le zoom, la netteté, le piqué
  whoosh(T.eagle - 0.05, 1.8, 250, 1800, 0.42, 0, 0.9); for (const [o, g] of [[0.55, 0.12], [0.95, 0.08]]) chirp(T.eagle + o, 2900, 1750, 0.33, g, 0.3, (p) => tri(p) * 0.7 + 0.3 * saw(p)); { const a = svf(500, 0.7, 1); play(SFX, 6.2, 3.9, (t) => { a.freq(420 + 180 * Math.sin(t * 2)); return a(wn()) * sm(t) * sm((3.9 - t) * 2); }, { gain: 0.12 }); } cue(T.eagle, 'aigle');
  whoosh(T.zoom, 1.1, 500, 3000, 0.16, 0, 3); bell(SFX, T.sharp, 86, 0.16, 0, 1.2); bell(SFX, T.sharp + 0.02, 93, 0.10, 0, 1.2); kick(SFX, T.sharp, 0.5, 120); cue(T.sharp, 'net'); whoosh(9.7, 1.0, 3800, 260, 0.40, 0, 1);
  // l'abeille : un bourdonnement qui tourne autour, les facettes qui claquent
  { let ph = 0, p2 = 0; const lp = svf(1500, 1, 0); play(SFX, 10.1, 3.3, (t) => { const f = 205 * (1 + 0.07 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 11)); ph += f / SR; p2 += f * 1.01 / SR; return lp(saw(ph) + saw(p2)) * 0.5 * sm(t / 0.5) * sm((3.3 - t) / 0.3) * (0.75 + 0.25 * Math.sin(t * 5)); }, { gain: 0.11, pan: -0.15 }); } for (let i = 0; i < 26; i++) celesta(SFX, T.bee + 0.02 + i * 0.024, 88 + (i * 5) % 17, 0.022, rnd() * 1.4 - 0.7); cue(T.bee, 'abeille');
  for (let i = 0; i < 3; i++) bell(SFX, T.guide + i * 0.1, 81 + i * 5, 0.09, 0, 0.7); cue(T.guide, 'cible');
  // la nuit : tout tombe, un cœur bat ; puis la fente s'ouvre
  whoosh(T.night - 0.05, 0.7, 2400, 90, 0.36); kick(SFX, T.night + 0.05, 0.55, 70); for (const t of [13.8, 14.3, 14.8, 15.3, 15.8]) { kick(SFX, t, 0.42, 62); kick(SFX, t + 0.15, 0.30, 58); } cue(T.night, 'nuit');
  { const hp = svf(5200, 1.2, 1); play(SFX, T.heat - 0.05, 2.6, (t) => hp(wn()) * (0.25 + 0.75 * Math.max(0, Math.sin(TAU * 21 * t))) * Math.min(1, t * 6) * Math.exp(-t * 0.9), { gain: 0.20, pan: -0.35 }); const hs = svf(6500, 0.8, 1); play(SFX, T.heat, 0.9, (t) => hs(wn()) * Math.sin(Math.PI * t / 0.9), { gain: 0.14 }); boom(SFX, T.heat, 0.4); } cue(T.heat, 'serpent');
  for (const o of [0, 0.09, 0.18]) chirp(16.25 + o, 1500, 2300, 0.07, 0.08, -0.4); whoosh(16.3, 0.5, 700, 2600, 0.18, -0.4);
  // la crevette-mante : douze bandes, douze notes ; puis le retournement
  for (let i = 0; i < 12; i++) bell(SFX, T.shrimp + i * 0.05, 62 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][i], 0.085, i / 5.5 - 1, 0.9); boom(SFX, T.shrimp, 0.6); cue(T.shrimp, 'crevette');
  boom(SFX, T.truth, 0.55); chirp(T.truth + 0.05, 520, 190, 0.5, 0.13, 0, (p) => ((p % 1) < 0.5 ? 1 : -1) * 0.7); cue(T.truth, 'pire'); kick(SFX, 20.5, 0.4, 110); kick(SFX, 21, 0.4, 110); cue(20.5, 'deux balles');
  whoosh(T.human - 0.1, 0.7, 400, 4200, 0.28); [74, 78, 81, 86].forEach((m, i) => bell(SFX, T.human + i * 0.05, m, 0.08, (i - 1.5) * 0.3, 1.2)); kick(SFX, T.human, 0.5, 120); cue(T.human, 'toi'); whoosh(T.split, 0.95, 500, 2600, 0.16, 0.4);
  { const a = svf(700, 0.6, 1); play(SFX, 0, DUR, (t) => a(wn()) * (0.7 + 0.3 * Math.sin(TAU * t / 6)) * (t > 13.3 && t < 14.5 ? 0.5 : 1), { gain: 0.022 }); }
}
export function renderMusic() {
  music(); cues(); reverb(MUS, 0.28, 1.3); reverb(SFX, 0.16, 1);
  const out = bus(); for (let i = 0; i < N; i++) { out.l[i] = MUS.l[i] + SFX.l[i]; out.r[i] = MUS.r[i] + SFX.r[i]; }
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
