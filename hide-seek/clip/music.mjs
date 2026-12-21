// La bande-son du clip « AI played hide and seek 380 million times » (AI Found a Loophole #1), écrite en code et calée sur plan.js :
// un groove espiègle à 120 BPM (la mineur : Am | F | C | E), qui devient un tic-tac pendant que le chercheur compte,
// et les bruitages tirés du déroulé : pas des agents, caisses et rampe tirées, verrous, FOUND!, HIDDEN, refus du verrou,
// sauts, le surf, le compteur de parties qui roule, la révélation, la phrase de fin.
// Rendu en boucle : tout ce qui dépasse la fin repart au début.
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

const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 56, 59]]; // Am F C E
const LEAD = [[76, 72, 69, 72, 76, 77, 76, 72], [77, 72, 69, 72, 77, 76, 74, 72], [72, 67, 64, 67, 72, 74, 76, 79], [76, 71, 68, 71, 76, 74, 71, 68]];
const counting = (T) => PL.counting(T);
const calm = (T) => T >= K.reveal && T < K.back;
const build = (T) => T >= K.r4 + 0.5 && T < K.surf0;
function music() {
  for (let b = 0; b < Math.round(DUR / B); b++) {
    const T = b * B, bar = Math.floor(b / 4) % 4, bb = b % 4;
    const c = calm(T), ct = counting(T) || counting(T + B / 2);
    // basse sautillante (croches, staccato)
    for (let s = 0; s < 2; s++) {
      const m = CH[bar][0] - 24 + (s ? 7 : 0);
      if (!c) note(T + s * B / 2, B / 4, mtof(m), { wave: 'sq', duty: 0.25, vol: ct ? 0.03 : 0.05, rel: 0.02 });
    }
    if (c) {
      // nappe douce pendant la révélation
      if (bb === 0) for (const m of CH[bar]) note(T, 4 * B - 0.05, mtof(m), { wave: 'tri', vol: 0.022, a: 0.25, rel: 0.4 });
      if (bb === 0) kick(T, 0.45);
      continue;
    }
    if (ct) { tick(T, true); tick(T + B / 2, false); continue; }
    if (build(T)) { kick(T, 0.9); for (let s = 0; s < 4; s++) snare(T + s * B / 4, 0.3 + 0.6 * (T - K.r4) / (K.surf0 - K.r4)); continue; }
    kick(T); if (bb === 2) kick(T + B * 0.75, 0.6);
    if (bb === 1 || bb === 3) snare(T);
    for (let s = 0; s < 2; s++) hat(T + s * B / 2, s ? 0.7 : 1, s ? 0.3 : -0.2);
    // accords en pizz (triangle, court)
    if (bb % 2 === 1) for (const m of CH[bar]) note(T + B / 2, 0.06, mtof(m + 12), { wave: 'tri', vol: 0.018, rel: 0.06, pan: 0.2 });
    // mélodie espiègle (pas pendant le surf : la place est au bruitage)
    if (!PL.surfing(T)) for (let s = 0; s < 2; s++) note(T + s * B / 2, B / 2 - 0.12, mtof(LEAD[bar][(bb * 2 + s) % 8]), { wave: 'sq', duty: 0.25, vol: 0.014, rel: 0.05, vib: 0.003, pan: -0.15 });
  }
}

// ---------- les bruitages ----------
const panOf = (x) => Math.max(-0.7, Math.min(0.7, (x - 5) / 6));
function impact(T, v = 1) { note(T, 0.4, 52, { wave: 'sin', vol: 0.3 * v, slide: -10, rel: 0.3 }); noise(T, 0.5, { vol: 0.14 * v, decay: 8, lp: 0.6, hp: 1 }); noise(T, 0.04, { vol: 0.16 * v, decay: 90, lp: 0.9 }); }
const whoosh = (T, d = 0.3, v = 1) => noise(T, d, { vol: 0.06 * v, decay: 0, lp: 0.25, hp: 1, env: (t) => Math.sin(Math.PI * t / d) ** 2, att: 1 });
function lockClick(T, pan) { noise(T, 0.015, { vol: 0.14, decay: 300, lp: 0.9, hp: 1, pan }); note(T, 0.02, 900, { wave: 'sq', duty: 0.3, vol: 0.04, rel: 0.02, pan }); [84, 91].forEach((m, k) => note(T + 0.04 + k * 0.06, 0.07, mtof(m), { wave: 'sin', vol: 0.06, rel: 0.15, dec: 8, pan })); }
function foundSting(T, big = true) {
  [81, 88].forEach((m, k) => note(T + k * 0.09, 0.09, mtof(m), { wave: 'sq', duty: 0.5, vol: big ? 0.045 : 0.03, rel: 0.05 }));
  if (big) { note(T, 0.25, 70, { wave: 'sin', vol: 0.24, slide: -14, rel: 0.12 }); noise(T, 0.04, { vol: 0.1, decay: 90, lp: 0.8 }); }
}
function hiddenSting(T) { [69, 73, 76, 81].forEach((m, k) => note(T + k * 0.07, 0.12, mtof(m + 12), { wave: 'tri', vol: 0.05, rel: 0.2, dec: 5 })); note(T, 0.4, mtof(57), { wave: 'sin', vol: 0.08, rel: 0.3, dec: 3 }); }
function deny(T) { note(T, 0.16, 98, { wave: 'saw', vol: 0.06, rel: 0.03 }); note(T, 0.16, 104, { wave: 'saw', vol: 0.05, rel: 0.03 }); noise(T, 0.05, { vol: 0.06, decay: 60, lp: 0.4 }); }
function jump(T) { note(T, 0.18, 300, { wave: 'sq', duty: 0.25, vol: 0.035, slide: 24, rel: 0.04 }); }
function land(T, pan) { note(T, 0.1, 80, { wave: 'sin', vol: 0.2, slide: -12, rel: 0.06, pan }); noise(T, 0.05, { vol: 0.07, decay: 60, lp: 0.3, pan }); }
function roll(T, d) {
  // le compteur qui roule : des clics qui accélèrent, de plus en plus aigus
  for (let t = 0; t < d; t += 0.045 - 0.025 * (t / d)) note(T + t, 0.01, 1200 + 1600 * (t / d), { wave: 'sq', duty: 0.3, vol: 0.022, rel: 0.012 });
  note(T + d, 0.12, mtof(88), { wave: 'sq', duty: 0.25, vol: 0.035, rel: 0.12, dec: 6 });
}
function resetFx(T) { whoosh(T, 0.3, 0.7); [76, 72, 67].forEach((m, k) => note(T + k * 0.04, 0.03, mtof(m + 12), { wave: 'sq', duty: 0.25, vol: 0.02, rel: 0.02 })); }

function sfx() {
  // pas : un petit coup toutes les 0,15 s quand un agent court (plus grave pour le chercheur)
  for (const ag of PL.AGENTS) {
    const seek = ag.team === 'seek';
    for (let T = 0; T < DUR; T += 0.15) {
      const p = PL.at(ag.tr, T);
      if (PL.speed(ag.tr, T) > 0.9 && PL.popScale(ag.tr, T) > 0.9 && !(seek && PL.surfing(T)))
        note(T, 0.025, seek ? 260 : 420, { wave: 'tri', vol: 0.03, rel: 0.02, slide: -12, pan: panOf(p.x) });
    }
  }
  // caisses et rampe tirées : frottement
  for (const [a, b, , oi] of PL.GRABS) {
    const o = PL.OBJ.find((x) => x.id === oi), pan = panOf(PL.at(o.tr, (a + b) / 2).x);
    const moving = oi !== 'R' || a < 11; // la rampe verrouillée ne bouge pas (refus à part)
    if (moving) noise(a, b - a, { vol: 0.05, decay: 0, lp: 0.12, att: 400, pan, env: (t) => Math.min(1, (b - a - t) / 0.08) * (0.7 + 0.3 * Math.sin(t * 40)) });
    INFO.cues.push({ T: a, type: `prise ${oi}` });
  }
  for (const [t, id] of PL.LOCK_EVENTS) { lockClick(t, panOf(PL.at(PL.OBJ.find((o) => o.id === id).tr, t).x)); INFO.cues.push({ T: t, type: `verrou ${id}` }); }
  // résultats
  for (const [t, what] of PL.RESULTS) { if (what === 'FOUND') foundSting(t); else hiddenSting(t); INFO.cues.push({ T: t, type: what }); }
  foundSting(K.found1b, false); foundSting(K.found3 + 0.12, false); foundSting(K.found5 + 0.12, false);
  for (const d of PL.DENY) { deny(d); INFO.cues.push({ T: d, type: 'refus (verrouillée)' }); }
  // sauts : la rampe (phase 3), le surf (phase 5)
  jump(8.45); land(8.85, panOf(6.3)); jump(14.0); land(14.4, panOf(3.2)); jump(K.jump5); land(16.85, panOf(6.4));
  // le surf : souffle continu et note qui monte
  noise(K.surf0, K.surf1 - K.surf0 + 0.1, { vol: 0.08, decay: 0, lp: 0.35, hp: 1, att: 2000, env: (t) => Math.sin(Math.PI * Math.min(1, t / (K.surf1 - K.surf0 + 0.1))) ** 0.6 });
  note(K.surf0, K.surf1 - K.surf0, 220, { wave: 'saw', vol: 0.03, slide: 8, a: 0.1, rel: 0.1, vib: 0.01 });
  INFO.cues.push({ T: K.surf0, type: 'surf' });
  // les nouvelles parties : souffle + compteur qui roule
  PL.GAMES.forEach(([t, n], i) => { if (t > 0) { resetFx(t); if (n > 1) roll(t, i === 4 ? 0.9 : 0.6); INFO.cues.push({ T: t, type: `partie → ${n}` }); } });
  // la révélation
  impact(K.reveal + 0.12, 0.85); INFO.cues.push({ T: K.reveal, type: 'OpenAI' });
  note(K.reveal + 0.75, 0.3, mtof(81), { wave: 'sq', duty: 0.25, vol: 0.03, rel: 0.2, dec: 5 });
  [76, 81, 84].forEach((m, k) => note(K.reveal + 1.5 + k * 0.06, 0.1, mtof(m), { wave: 'tri', vol: 0.05, rel: 0.2, dec: 5 }));
  impact(K.reveal + 2.15, 0.5);
  whoosh(K.back - 0.2, 0.6, 0.8);
  // la phrase de fin
  [69, 72, 76, 81].forEach((m, k) => note(K.end2 + k * 0.08, 0.1, mtof(m + 12), { wave: 'sq', duty: 0.25, vol: 0.035, rel: 0.08 }));
  INFO.cues.push({ T: K.end2, type: 'It broke the PHYSICS.' });
  // un fond d'air très bas pour lier
  contNoise((T) => 0.006, { lp: 0.05 });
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
