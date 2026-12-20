// La bande-son du clip « 8 enemies. Only 2 can shoot you. » (Games Are Cheating #1), écrite en code et calée sur plan.js :
// un groove d'action à 120 BPM (ré mineur : Dm | B♭ | C | A), et les bruitages tirés de la simulation :
// chaque tir ennemi (panoramique selon la position du tireur), chaque balle qui siffle à côté, chaque touche,
// les tirs du joueur, les morts, le jeton qui s'envole (carillon) et se pose (ding), les bulles (« FLANKING! »),
// les renforts qui arrivent, le déluge, YOU DIED, le rembobinage, le tampon HALF-LIFE, la frappe du code.
// Rendu en boucle : tout ce qui dépasse la fin repart au début.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');

export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const B = PL.BEAT, K = PL.K, S = PL.S;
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
// bruit filtré ; env(t) optionnelle (0 … 1) multiplie l'enveloppe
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
const snare = (T, v = 1) => { noise(T, 0.14, { vol: 0.12 * v, decay: 28, lp: 0.75, hp: 1 }); note(T, 0.03, 220, { wave: 'tri', vol: 0.06 * v, slide: -20, rel: 0.04 }); };
const hat = (T, v = 1, pan = 0.25) => noise(T, 0.025, { vol: 0.05 * v, decay: 180, lp: 0.95, hp: 1, pan });

const CH = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]]; // Dm B♭ C A
const LEAD = [[74, 72, 69, 72, 74, 77, 76, 74], [74, 70, 65, 70, 74, 72, 70, 69], [72, 67, 64, 67, 72, 74, 76, 72], [69, 73, 76, 73, 69, 64, 67, 69]];
// les moments : plein, montée (13 → 14,3), silence de musique (déluge, mort, rembobinage), calme (révélation)
const drop = (T) => T >= K.fire - 0.05 && T < K.reveal;
const calm = (T) => T >= K.reveal && T < K.back0;
function music() {
  for (let b = 0; b < 44; b++) {
    const T = b * B, bar = Math.floor(b / 4) % 4, bb = b % 4;
    if (drop(T)) continue;
    const c = calm(T), build = T >= K.what && T < K.fire, v = c ? 0.6 : 1;
    for (let s = 0; s < 4; s++) note(T + s * B / 4, B / 4 - 0.02, mtof(CH[bar][0] - 24 + (s === 2 ? 12 : 0)), { wave: 'sq', duty: 0.25, vol: (c ? 0.03 : 0.045), rel: 0.02 });
    if (c) { if (bb === 0) kick(T, 0.55); }
    else if (build) { kick(T, 0.9); for (let s = 0; s < 4; s++) snare(T + s * B / 4, 0.35 + 0.6 * (T - K.what) / (K.fire - K.what)); }
    else { kick(T); if (bb === 2) kick(T + B / 2, 0.7); if (bb === 1 || bb === 3) snare(T); }
    for (let s = 0; s < 2; s++) hat(T + s * B / 2, (c ? 0.5 : 0.9) * (s ? 0.7 : 1), s ? 0.3 : -0.2);
    for (let s = 0; s < 4; s++) note(T + s * B / 4, B / 4, mtof(CH[bar][s % 3] + 12), { wave: 'tri', vol: 0.02 * v, rel: 0.05, pan: (s % 2 ? 0.35 : -0.35) });
    if (!c && !build && T >= K.acting) for (let s = 0; s < 2; s++) note(T + s * B / 2, B / 2 - 0.05, mtof(LEAD[bar][(bb * 2 + s) % 8]), { wave: 'sq', duty: 0.5, vol: 0.016, rel: 0.04, vib: 0.004 });
  }
}

// ---------- les bruitages ----------
const panOf = (x) => Math.max(-0.8, Math.min(0.8, (x - PL.PLAYER.x) / 700));
function gunshot(T, pan, v = 1, bright = false) {
  noise(T, 0.09, { vol: 0.16 * v, decay: 45, lp: bright ? 0.85 : 0.6, hp: 1, pan });
  note(T, 0.05, bright ? 160 : 110, { wave: 'sin', vol: 0.2 * v, slide: -30, rel: 0.04, pan });
  noise(T, 0.006, { vol: 0.12 * v, decay: 400, lp: 0.95, pan });
}
const whiz = (T, pan, v = 1) => note(T, 0.12, 2600, { wave: 'sin', vol: 0.03 * v, slide: -18, a: 0.02, rel: 0.03, pan });
function thud(T, v = 1) { note(T, 0.12, 70, { wave: 'sin', vol: 0.22 * v, slide: -12, rel: 0.06 }); noise(T, 0.05, { vol: 0.08 * v, decay: 60, lp: 0.3 }); }
function kill(T, pan) { note(T, 0.25, 60, { wave: 'sin', vol: 0.3, slide: -14, rel: 0.15, pan }); noise(T, 0.25, { vol: 0.12, decay: 18, lp: 0.5, pan }); note(T + 0.02, 0.06, 330, { wave: 'sq', duty: 0.3, vol: 0.03, slide: -24, rel: 0.03, pan }); }
function chime(T, pan) { [81, 84, 88].forEach((m, k) => note(T + k * 0.05, 0.08, mtof(m), { wave: 'sq', duty: 0.25, vol: 0.035, rel: 0.12, pan, dec: 6 })); }
function ding(T, pan) { note(T, 0.35, mtof(93), { wave: 'sin', vol: 0.09, rel: 0.25, dec: 5, pan }); note(T, 0.25, mtof(100), { wave: 'sin', vol: 0.04, rel: 0.2, dec: 7, pan }); }
function blip(T, pan) { note(T, 0.05, 520, { wave: 'sq', duty: 0.3, vol: 0.025, rel: 0.02, pan }); note(T + 0.06, 0.06, 390, { wave: 'sq', duty: 0.3, vol: 0.025, rel: 0.03, pan }); }
function impact(T, v = 1) { note(T, 0.45, 50, { wave: 'sin', vol: 0.32 * v, slide: -10, rel: 0.35 }); noise(T, 0.7, { vol: 0.18 * v, decay: 6, lp: 0.6, hp: 1 }); noise(T, 0.05, { vol: 0.2 * v, decay: 80, lp: 0.9 }); }
const whoosh = (T, d = 0.3, v = 1) => noise(T, d, { vol: 0.06 * v, decay: 0, lp: 0.25, hp: 1, env: (t) => Math.sin(Math.PI * t / d) ** 2, att: 1 });

function sfx() {
  // tirs ennemis : au plus un toutes les 12 ms (le déluge), plus faibles quand ils sont nombreux
  let last = -1;
  for (const sh of PL.enemyShots()) {
    const p = PL.pos(S[sh.from], sh.T), pan = panOf(p.x);
    if (sh.flood) { if (sh.T - last < 0.012) continue; last = sh.T; gunshot(sh.T, pan, 0.45); }
    else { gunshot(sh.T, pan, 0.75); if (!sh.hit) whiz(sh.T + PL.TRAVEL * 0.8, pan, 0.8); }
    if (sh.hit && (!PL.deathT() || sh.T + PL.TRAVEL < PL.deathT())) thud(sh.T + PL.TRAVEL, sh.flood ? 0.5 : 0.8);
  }
  INFO.cues.push({ T: K.fire, type: 'déluge' });
  // tirs du joueur, morts, jetons
  for (const sh of PL.playerShots()) gunshot(sh.T, 0, 0.9, true);
  for (const [t, from, to] of PL.PASS) {
    const a = PL.pos(S[from], t), b = PL.pos(S[to], t + PL.FLY);
    kill(t, panOf(a.x)); chime(t + 0.03, panOf(a.x)); ding(t + PL.FLY, panOf(b.x));
    INFO.cues.push({ T: t, type: 'mort + jeton qui part' }, { T: t + PL.FLY, type: 'jeton posé' });
  }
  // bulles
  for (const o of S) for (const [bt] of o.bubbles) blip(bt, panOf(PL.pos(o, bt).x));
  // renforts : pas de course (petits bruits sourds) pendant leur arrivée et leur départ
  for (const o of S) if (o.extra) {
    for (const [a, b] of [[o.keys[0][0], o.keys[1][0]], [o.keys[2][0], o.keys[3][0]]]) for (let t = a; t < b; t += 0.16) noise(t, 0.03, { vol: 0.012, decay: 90, lp: 0.15, pan: panOf(PL.pos(o, t).x) });
  }
  whoosh(K.wave1, 0.5, 0.8); whoosh(K.wave2, 0.5, 0.8);
  // un jeton pour tous : une pluie de carillons
  for (const o of S) if (PL.alive(o, K.all + 0.5) && !PL.holders(K.all).has(o.id)) note(K.all + PL.allOrder(o), 0.05, mtof(84 + (o.id % 5) * 2), { wave: 'sq', duty: 0.25, vol: 0.012, rel: 0.05, pan: panOf(PL.pos(o, K.all).x) });
  INFO.cues.push({ T: K.all, type: 'jetons pour tous' });
  // YOU DIED
  const d = PL.deathT(); impact(d, 1.1); note(d + 0.05, 0.9, 220, { wave: 'saw', vol: 0.04, slide: -14, rel: 0.3 }); INFO.cues.push({ T: d, type: 'YOU DIED' });
  // le rembobinage
  for (let k = 0; k < 12; k++) note(K.rw0 + k * 0.045, 0.04, 600 + k * 90, { wave: 'sq', duty: 0.3, vol: 0.025, rel: 0.01, slide: 20 });
  noise(K.rw0, K.rw1 - K.rw0 + 0.1, { vol: 0.1, decay: 0, lp: 0.5, hp: 1, att: 1, env: (t) => Math.sin(Math.PI * t / 0.7) * (0.6 + 0.4 * Math.sin(t * 90)) });
  note(K.rw0, 0.6, 180, { wave: 'saw', vol: 0.05, slide: 30, a: 0.05, rel: 0.1 });
  INFO.cues.push({ T: K.rw0, type: 'rembobinage' });
  // la révélation : tampon HALF-LIFE, frappe du code, les deux tampons
  impact(K.reveal, 0.9); INFO.cues.push({ T: K.reveal, type: 'HALF-LIFE' });
  const LEN = '#define bits_SLOT_HGRUNT_ENGAGE1 ( 1 << 0 )'.length;
  for (const n of [0, 1]) for (let c = 0; c < LEN; c += 2) note(K.reveal + 0.55 + n * 0.35 + 0.3 * c / LEN, 0.008, 2400 + 300 * ((c * 7) % 3), { wave: 'sq', vol: 0.012, rel: 0.01 });
  note(K.reveal + 1.4, 0.3, mtof(86), { wave: 'sq', duty: 0.25, vol: 0.03, rel: 0.2, dec: 5 });
  impact(K.others, 0.55); impact(K.others + 0.5, 0.55);
  // le retour, la phrase de fin
  whoosh(K.back0, 0.7, 0.8);
  [74, 77, 81, 86].forEach((m, k) => note(K.last + 0.45 + k * 0.08, 0.08, mtof(m), { wave: 'sq', duty: 0.25, vol: 0.04, rel: 0.06 }));
  INFO.cues.push({ T: K.last, type: 'They take TURNS.' });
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
