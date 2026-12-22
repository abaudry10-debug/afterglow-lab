// La bande-son du clip « We told AI to run. It did THIS. » (AI Found a Loophole #2), écrite en code et calée sur plan.js :
// une fanfare de stade sautillante (120 BPM, do majeur : C | Am | F | G) et les bruitages tirés de la physique :
// chaque choc au sol a le poids et la vitesse du vrai bloc, la foule réagit, un sifflet pour chaque chute.
// Rendu en boucle : tout ce qui dépasse la fin repart au début. Moteur repris de hide-seek/clip/music.mjs.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');

export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const B = PL.BEAT, K = PL.K;
export const INFO = { cues: [] };

const L = new Float32Array(N), Rr = new Float32Array(N);
const add = (i, l, r) => { i = ((i % N) + N) % N; L[i] += l; Rr[i] += r; };
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const rnd = (() => { let a = 12345; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
function note(T, dur, f, { wave = 'sq', vol = 0.1, a = 0.004, rel = 0.05, pan = 0, duty = 0.5, slide = 0, vib = 0, dec = 0 } = {}) {
  const i0 = Math.round(T * SR), n = Math.round((dur + rel) * SR);
  let ph = 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let k = 0; k < n; k++) {
    const t = k / SR, ff = f * 2 ** ((slide * t) / 12) * (1 + vib * Math.sin(2 * Math.PI * 5.5 * t));
    ph += ff / SR; ph -= Math.floor(ph);
    let s;
    if (wave === 'sq') s = ph < duty ? 1 : -1;
    else if (wave === 'tri') s = 4 * Math.abs(ph - 0.5) - 1;
    else if (wave === 'saw') s = 2 * ph - 1;
    else s = Math.sin(2 * Math.PI * ph);
    const env = Math.min(1, t / a) * (t < dur ? 1 : Math.max(0, 1 - (t - dur) / rel)) * (dec ? Math.exp(-dec * t) : 1);
    add(i0 + k, s * env * vol * gl, s * env * vol * gr);
  }
}
function noise(T, dur, { vol = 0.1, decay = 20, pan = 0, lp = 0.3, hp = 0, env = null, att = 48 } = {}) {
  const i0 = Math.round(T * SR), n = Math.round(dur * SR); let y = 0, z = 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let k = 0; k < n; k++) {
    y += lp * (rnd() * 2 - 1 - y); z += 0.05 * (y - z); const s = hp ? y - z : y;
    const e = Math.exp(-decay * k / SR) * Math.min(1, k / att) * (env ? env(k / SR) : 1);
    add(i0 + k, s * e * vol * gl, s * e * vol * gr);
  }
}
// bruit continu sur tout le clip, volume donné par vol(T) (sans raccords entre morceaux)
function contNoise(vol, { lp = 0.3, hp = 0, pan = 0 } = {}) {
  let y = 0, z = 0, v = 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < N; i++) {
    if (i % 48 === 0) v = vol(i / SR);
    y += lp * (rnd() * 2 - 1 - y); z += 0.05 * (y - z); const s = (hp ? y - z : y) * v;
    add(i, s * gl, s * gr);
  }
}

// ---------- le groove ----------
const kick = (T, v = 1) => { note(T, 0.1, 130, { wave: 'sin', vol: 0.26 * v, slide: -50, rel: 0.05 }); noise(T, 0.01, { vol: 0.08 * v, decay: 300, lp: 0.9 }); };
const snare = (T, v = 1) => { noise(T, 0.12, { vol: 0.11 * v, decay: 30, lp: 0.75, hp: 1 }); note(T, 0.03, 240, { wave: 'tri', vol: 0.05 * v, slide: -20, rel: 0.04 }); };
const hat = (T, v = 1, pan = 0.25) => noise(T, 0.02, { vol: 0.045 * v, decay: 200, lp: 0.95, hp: 1, pan });
const tick = (T, hi) => { note(T, 0.012, hi ? 1900 : 1400, { wave: 'sin', vol: 0.07, rel: 0.03, dec: 60 }); noise(T, 0.01, { vol: 0.03, decay: 400, lp: 0.9, hp: 1 }); };


const CH = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]]; // C Am F G
const LEAD = [[72, 76, 79, 76, 84, 79, 76, 79], [69, 72, 76, 72, 81, 76, 72, 76], [77, 81, 84, 81, 77, 72, 77, 81], [79, 83, 86, 83, 79, 74, 79, 83]];
const calm = (T) => T >= K.reveal && T < 15.5, hush = (T) => (T >= 15.5 && T < 17) || (T >= 18.5 && T < 19); // le suspense avant les deux « sauts »
function brass(T, d, m, v = 1, pan = 0) { note(T, d, mtof(m), { wave: 'saw', vol: 0.022 * v, a: 0.015, rel: 0.05, pan }); note(T, d, mtof(m) * 1.004, { wave: 'sq', duty: 0.4, vol: 0.012 * v, a: 0.02, rel: 0.05, pan: -pan }); }
function music() {
  for (let b = 0; b < DUR / B; b++) {
    const T = b * B, bar = Math.floor(b / 4) % 4, bb = b % 4, c = CH[bar];
    if (hush(T)) { for (let s = 0; s < 4; s++) snare(T + s * B / 4, 0.16 + 0.05 * s); if (bb === 0) kick(T, 0.5); continue; } // roulement
    for (let s = 0; s < 2; s++) note(T + s * B / 2, B / 4, mtof(c[0] - 12 + (s ? 7 : 0)), { wave: 'tri', vol: calm(T) ? 0.06 : 0.11, rel: 0.03 }); // tuba
    if (calm(T)) { if (bb % 2 === 0) kick(T, 0.5); for (const m of c) note(T + B / 2, 0.08, mtof(m + 12), { wave: 'tri', vol: 0.03, rel: 0.08 }); continue; }
    kick(T); if (bb % 2) snare(T); for (let s = 0; s < 2; s++) hat(T + s * B / 2, s ? 0.8 : 0.5);
    for (const m of c) brass(T + B / 2, 0.07, m + 12, 0.55, 0.3);
    for (let s = 0; s < 2; s++) note(T + s * B / 2, 0.13, mtof(LEAD[bar][bb * 2 + s]), { wave: 'sq', duty: 0.25, vol: 0.017, rel: 0.05, pan: -0.2 });
  }
}

// ---------- les bruitages ----------
function impact(T, v = 1) { note(T, 0.4, 52, { wave: 'sin', vol: 0.3 * v, slide: -10, rel: 0.3 }); noise(T, 0.5, { vol: 0.14 * v, decay: 8, lp: 0.6, hp: 1 }); noise(T, 0.04, { vol: 0.16 * v, decay: 90, lp: 0.9 }); }
const whoosh = (T, d = 0.3, v = 1) => noise(T, d, { vol: 0.06 * v, decay: 0, lp: 0.25, hp: 1, env: (t) => Math.sin(Math.PI * t / d) ** 2, att: 1 });

const panAt = (s, T, x) => Math.max(-0.6, Math.min(0.6, (x - PL.pose(s, PL.simT(s, T)).x) / 8));
// le sifflet qui descend pendant la chute, jusqu'au premier grand choc
function whistle(T0, T1, v = 1) { const d = T1 - T0; note(T0, d - 0.02, 1500, { wave: 'sin', vol: 0.045 * v, slide: -20 / d, a: 0.05, rel: 0.02, vib: 0.012 }); }
const wood = (T, m, v, pan) => { note(T, 0.03, m, { wave: 'tri', vol: 0.11 * v, slide: -30, rel: 0.05, pan }); noise(T, 0.03, { vol: 0.07 * v, decay: 110, lp: 0.6, pan }); };
function crowdPop(T, v) { for (let k = 0; k < 14; k++) { const f = 280 + rnd() * 420; note(T + rnd() * 0.18, 0.25 + rnd() * 0.4, f, { wave: 'saw', vol: 0.0042 * v, a: 0.08, rel: 0.35, slide: 5, vib: 0.02, pan: rnd() * 1.4 - 0.7 }); } }
const ding = (T, m, v = 1) => { note(T, 0.05, mtof(m), { wave: 'sin', vol: 0.08 * v, rel: 0.35, dec: 7 }); note(T, 0.03, mtof(m + 12), { wave: 'sin', vol: 0.03 * v, rel: 0.2, dec: 12 }); };
function sfx() {
  // chocs : élan du vrai bloc → force et gravité du son
  for (const h of PL.HITS) { const s = PL.SEGS[h.i], pan = panAt(s, h.T, h.x), v = Math.min(1, h.e / 26);
    if (h.e > 9) { impact(h.T, 0.45 + 0.55 * v); crowdPop(h.T + 0.08, 0.7 + v); } wood(h.T, 520 - 330 * v, 0.45 + 0.55 * v, pan);
    INFO.cues.push({ T: h.T, type: `choc ${s.id} (${h.e.toFixed(0)})` }); }
  // chutes sifflées
  PL.SEGS.forEach((s, i) => { const big = PL.HITS.find((h) => h.i === i && h.e > 4); if (big) whistle(Math.max(s.go + 0.05, big.T - 0.95), big.T, i ? 1 : 0.8); });
  // nouvelle génération : souffle et montée
  PL.SEGS.slice(1).forEach((s) => { whoosh(s.a, 0.32, 0.9); [67, 72, 76].forEach((m, k) => note(s.a + 0.16 + k * 0.045, 0.04, mtof(m), { wave: 'sq', duty: 0.25, vol: 0.026, rel: 0.03 })); });
  // drapeaux des records
  PL.FLAGS.forEach((f, i) => { if (f.T < 13) { ding(f.T, 79 + 2 * i); ding(f.T + 0.07, 84 + 2 * i, 0.8); } });
  // 1994, la règle
  [60, 64, 67, 72].forEach((m, k) => brass(K.reveal + k * 0.07, 0.5 - k * 0.07, m + 7, 1.2)); ding(K.reveal, 91);
  impact(K.rule, 0.35); ding(K.rule + 0.6, 76); ding(K.rule + 0.7, 71);
  // saut 1 : la mesure monte, puis la réponse
  for (let k = 0; k < 9; k++) note(K.meter - 0.35 + k * 0.05, 0.03, mtof(72 + 2 * k), { wave: 'sq', duty: 0.3, vol: 0.03, rel: 0.02 }); ding(K.meter + 0.12, 91, 1.2);
  // saut 2 : le pied monte, une note qui le suit
  { const s = PL.SEGS[6], i0 = Math.round(s.go * SR), n = Math.round((21.7 - s.go) * SR); let ph = 0, y = 0;
    for (let k = 0; k < n; k++) { if (k % 480 === 0) y = PL.score(s.go + k / SR); const f = 220 * 2 ** (y / 4.5); ph += f / SR; const e = 0.045 * Math.min(1, y / 1.5) * Math.min(1, (n - k) / 4000); const v = e * (Math.sin(6.2832 * ph) + 0.3 * Math.sin(12.566 * ph)); add(i0 + k, v, v); } ding(21.7, 88, 1.2); crowdPop(21.7, 1.6); }
  // la phrase de fin : ta-da
  [[0, 67], [0.12, 67], [0.25, 72]].forEach(([d, m]) => [0, 4, 7].forEach((x) => brass(K.end2 + d, d === 0.25 ? 0.45 : 0.08, m + x, 1.1)));
  // la foule, au fond, et qui monte après chaque grand choc
  contNoise((T) => { let a = 0; for (const h of PL.HITS) for (const o of [0, DUR]) if (h.e > 6 && T + o > h.T && T + o < h.T + 1.6) a = Math.max(a, Math.min(1, (T + o - h.T) / 0.12) * (1 - (T + o - h.T) / 1.6) * Math.min(1, h.e / 25)); return 0.02 + 0.075 * a; }, { lp: 0.14, hp: 1 });
}

export function renderMusic() {
  L.fill(0); Rr.fill(0); INFO.cues.length = 0;
  music(); sfx();
  const a = Math.exp(-2 * Math.PI * 16000 / SR); let yl = 0, yr = 0;
  const l = L.slice(), r = Rr.slice();
  for (let i = 0; i < N; i++) { yl = (1 - a) * l[i] + a * yl; yr = (1 - a) * r[i] + a * yr; l[i] = yl; r[i] = yr; }
  return { l, r };
}
// gain puis limiteur doux (anticipation 5 ms, retour 80 ms) sous `ceil` dB
export function master(mix, gainDb, ceilDb = -2.8) {
  const g = 10 ** (gainDb / 20), c = 10 ** (ceilDb / 20), n = mix.l.length, la = Math.round(0.005 * SR);
  const l = new Float32Array(n), r = new Float32Array(n), need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > c ? c / p : 1; }
  let env = 1, gr = 0, grTime = 0; const rel = 1 - Math.exp(-1 / (0.08 * SR));
  for (let i = 0; i < n; i++) {
    let m = 1; for (let k = 0; k < la; k += 8) m = Math.min(m, need[(i + k) % n]);
    env = m < env ? m : env + (m - env) * rel;
    l[i] = mix.l[i] * g * env; r[i] = mix.r[i] * g * env;
    const db = -20 * Math.log10(env); gr = Math.max(gr, db); if (db > 1) grTime += 1 / SR;
  }
  return { l, r, gr, grTime };
}
