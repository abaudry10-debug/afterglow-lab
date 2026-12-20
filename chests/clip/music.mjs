// La bande-son du clip « Always SWITCH chests. », écrite en code et calée sur les vraies parties (plan.js) :
// un beat « phonk » à 120 BPM en fa mineur (808, charleston, cloche), qui se coupe sur « Wait… », revient quand SWITCH
// passe devant, s'éclaircit pendant l'explication, monte vers les 1 000 parties et frappe sur le résultat.
// Bruitages de chaque partie : choix, coffre vide qui s'ouvre, saut de la flèche, pièces ou coffre vide.
// Rendu en boucle : tout ce qui dépasse la fin repart au début.
import { createRequire } from 'node:module';
const PL = createRequire(import.meta.url)('../plan.js');

export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const B = PL.BEAT;
const G = PL.games(PL.SEED);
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
function noise(T, dur, { vol = 0.1, decay = 20, pan = 0, lp = 0.3, hp = 0 } = {}) {
  const i0 = Math.round(T * SR), n = Math.round(dur * SR); let y = 0, z = 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let k = 0; k < n; k++) { y += lp * (rnd() * 2 - 1 - y); z += 0.05 * (y - z); const s = hp ? y - z : y;
    const e = Math.exp(-decay * k / SR) * Math.min(1, k / 48); add(i0 + k, s * e * vol * gl, s * e * vol * gr); }
}
// la cloche du phonk : deux carrés désaccordés, filtrés par le déclin
const cowbell = (T, m, vol = 0.05) => { note(T, 0.02, mtof(m), { wave: 'sq', vol, rel: 0.18, dec: 9, pan: 0.15 }); note(T, 0.02, mtof(m) * 1.48, { wave: 'sq', vol: vol * 0.6, rel: 0.18, dec: 9, pan: -0.15 }); };
const kick = (T, v = 1) => { note(T, 0.11, 140, { wave: 'sin', vol: 0.3 * v, slide: -55, rel: 0.05 }); noise(T, 0.012, { vol: 0.12 * v, decay: 300, lp: 0.9 }); };
const b808 = (T, dur, m, v = 1) => note(T, dur, mtof(m), { wave: 'sin', vol: 0.2 * v, a: 0.006, rel: 0.08, slide: -0.4 });
const hat = (T, v = 1, pan = 0.25) => noise(T, 0.03, { vol: 0.07 * v, decay: 160, lp: 0.95, hp: 1, pan });
const clap = (T, v = 1) => { for (let k = 0; k < 3; k++) noise(T + k * 0.009, 0.12, { vol: 0.16 * v, decay: 32, lp: 0.7, hp: 1 }); };

// fa mineur : Fm | D♭ | E♭ | C (une mesure par accord), basse 808 et cloche
const ROOT = [41, 37, 39, 36];
const BELL = [[77, 80, 77, 84, 82, 80, 77, 75], [77, 80, 77, 85, 84, 80, 77, 73], [75, 79, 75, 82, 80, 79, 75, 72], [76, 79, 76, 84, 82, 79, 76, 72]];
const T_WAIT = 5.0, T_LEAD = 8.45, [T_TEACH0, T_TEACH1] = PL.TEACH, T_FIN = PL.FINAL;
function music() {
  for (let b = 0; b < 48; b++) {
    const T = b * B, bar = Math.floor(b / 4) % 4, bb = b % 4;
    const wait = T >= T_WAIT && T < T_LEAD - 0.01, teach = T >= T_TEACH0 && T < T_TEACH1, build = T >= T_TEACH1 && T < T_FIN;
    // 808 : une note longue par demi-mesure
    if (bb % 2 === 0 && !teach) b808(T, 2 * B - 0.06, ROOT[bar] - 12 + (bb === 2 && bar === 3 ? 3 : 0), wait ? 0.6 : 1);
    if (teach && bb === 0) b808(T, 4 * B - 0.1, ROOT[bar] - 12, 0.55);
    // grosse caisse : 1, le « et » de 2, 3 (motif trap)
    if (!wait && !teach) { if (bb === 0 || bb === 2) kick(T); if (bb === 1) kick(T + B / 2, 0.8); }
    if (teach && bb === 0) kick(T, 0.8);
    // caisse claire (clap) sur 2 et 4
    if (!wait && !teach && (bb === 1 || bb === 3)) clap(T);
    // charleston en croches, roulements en triples croches à la fin de chaque 2e mesure et pendant la montée
    const roll = (bb === 3 && bar % 2 === 1) || (build && T > 20);
    const div = wait ? 2 : teach ? 2 : roll ? 6 : 2;
    for (let s = 0; s < div; s++) hat(T + (s * B) / div, (wait ? 0.8 : teach ? 0.5 : 1) * (s % 2 ? 0.7 : 1), s % 2 ? 0.3 : -0.2);
    // la cloche : la mélodie en croches (pas pendant l'attente ni l'explication)
    if (!wait && !teach) for (let s = 0; s < 2; s++) cowbell(T + (s * B) / 2, BELL[bar][(bb * 2 + s) % 8], T >= T_FIN ? 0.06 : 0.045);
    // pendant l'explication : une nappe douce
    if (teach && bb === 0) for (const d of [0, 3, 7]) note(T, 4 * B - 0.1, mtof(ROOT[bar] + 24 + d + (bar === 3 && d === 3 ? 1 : 0)), { wave: 'tri', vol: 0.05, a: 0.15, rel: 0.3, pan: d ? 0.3 : -0.3 });
  }
  // la montée vers les 1 000 parties : bruit qui monte et note qui glisse
  for (let k = 0; k < 60; k++) { const t = T_TEACH1 + k * 0.05; noise(t, 0.05, { vol: 0.012 + 0.05 * (k / 60) ** 2, decay: 0, lp: 0.2 + 0.7 * (k / 60), hp: 1 }); }
  note(T_TEACH1, T_FIN - T_TEACH1, mtof(53), { wave: 'saw', vol: 0.035, a: 2, rel: 0.02, slide: 4 });
  // « Wait… » : disque rayé + basse qui tombe
  note(T_WAIT - 0.02, 0.25, 900, { wave: 'saw', vol: 0.07, slide: -40, rel: 0.05 }); noise(T_WAIT, 0.2, { vol: 0.08, decay: 12, lp: 0.5 });
  INFO.cues.push({ T: T_WAIT, type: 'wait' });
  // SWITCH passe devant : retour du beat avec un coup
  impact(T_LEAD, 0.6); INFO.cues.push({ T: T_LEAD, type: 'lead' });
  // le résultat
  impact(T_FIN, 1); INFO.cues.push({ T: T_FIN, type: 'final' });
  for (let k = 0; k < 14; k++) coin(T_FIN + 0.05 + k * 0.07, 88 + (k % 4) * 2, 0.5, (k % 2 ? 1 : -1) * 0.4);
}
function impact(T, v) { note(T, 0.5, 55, { wave: 'sin', vol: 0.3 * v, slide: -12, rel: 0.4 }); noise(T, 0.9, { vol: 0.2 * v, decay: 5, lp: 0.6, hp: 1 }); }
// une pièce : « ka-ching » (deux notes carrées rapides)
function coin(T, m, v = 1, pan = 0) { note(T, 0.05, mtof(m), { wave: 'sq', duty: 0.5, vol: 0.06 * v, rel: 0.02, pan }); note(T + 0.06, 0.18, mtof(m + 5), { wave: 'sq', duty: 0.5, vol: 0.06 * v, rel: 0.15, pan, dec: 6 }); }
const creak = (T, v = 1) => { note(T, 0.16, 180, { wave: 'saw', vol: 0.05 * v, slide: 10, vib: 0.03, rel: 0.04 }); noise(T + 0.1, 0.25, { vol: 0.08 * v, decay: 14, lp: 0.15 }); };
const thud = (T, v = 1) => { note(T, 0.12, 90, { wave: 'sin', vol: 0.22 * v, slide: -20, rel: 0.06 }); noise(T, 0.1, { vol: 0.07 * v, decay: 40, lp: 0.2 }); };
const click = (T, v = 1) => note(T, 0.012, 1800, { wave: 'sq', vol: 0.05 * v, rel: 0.01 });
const whoosh = (T, v = 1) => { for (let k = 0; k < 6; k++) noise(T + k * 0.025, 0.05, { vol: 0.03 * v * Math.sin(Math.PI * (k + 0.5) / 6), decay: 0, lp: 0.15 + k * 0.12, hp: 1 }); };

function sfx() {
  const PH = PL.PH;
  let lastTick = -1;
  for (const g of G) {
    const t0 = PL.startOf(g.i), t1 = PL.startOf(g.i + 1), dur = t1 - t0;
    if (t0 >= T_FIN) break;
    const inTeach = t0 >= T_TEACH0 - 0.05 && t0 < T_TEACH1;
    if (dur >= 0.3 && !inTeach) {
      click(t0 + 0.02); creak(t0 + PH.host * dur); whoosh(t0 + PH.decide * dur);
      const tr = t0 + PH.reveal * dur;
      if (g.stayWins) { coin(tr, 84, 1, -0.2); thud(tr + 0.02, 0.5); } else { coin(tr, 91, 1, 0.2); thud(tr + 0.02, 0.5); }
      INFO.cues.push({ T: tr, type: g.stayWins ? 'stay' : 'switch', n: 1 });
    } else if (!inTeach) {
      // à grande vitesse : un tic par partie, au plus un toutes les 40 ms ; plus aigu quand SWITCH gagne
      const tr = t0 + PH.reveal * dur;
      if (tr - lastTick >= 0.04) { note(tr, 0.02, mtof(g.stayWins ? 84 : 91), { wave: 'sq', vol: 0.035, rel: 0.03, pan: g.stayWins ? -0.3 : 0.3 }); lastTick = tr; }
    }
  }
  // l'explication
  const u0 = T_TEACH0;
  coin(u0 + 0.1, 84, 0.7, -0.3); INFO.cues.push({ T: u0 + 0.1, type: '1/3' });
  coin(u0 + 1.0, 91, 0.7, 0.3); whoosh(u0 + 0.95); INFO.cues.push({ T: u0 + 1.0, type: '2/3' });
  creak(u0 + 2.0); thud(u0 + 2.12, 0.6); INFO.cues.push({ T: u0 + 2.0, type: 'host' });
  whoosh(u0 + 2.45, 1.4); INFO.cues.push({ T: u0 + 2.45, type: 'slide' });
  for (let k = 0; k < 5; k++) coin(u0 + 3.35 + k * 0.08, 88 + k * 2, 0.7, 0.4); INFO.cues.push({ T: u0 + 3.35, type: 'gold' });
}

export function renderMusic() {
  L.fill(0); Rr.fill(0); INFO.cues.length = 0;
  music(); sfx();
  return { l: L.slice(), r: Rr.slice() };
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
