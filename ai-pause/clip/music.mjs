// La bande-son du clip, écrite en code et calée sur les vraies parties (plan.js → événements) :
// fond chiptune 96 BPM en ré mineur qui s'arrête net quand l'IA appuie sur PAUSE, bruitages du jeu
// (pose, lignes, niveau, GAME OVER, rembobinage), le « ding-ding » de la pause, puis le tic-tac de la minuterie.
// Rendu en boucle : tout ce qui dépasse la fin repart au début.
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const PL = req('../plan.js');
const D = req('../trained.json');

export const SR = 48000;
export const DUR = PL.DUR;
export const N = Math.round(DUR * SR);
const B = PL.BEAT;
const R = PL.setup(D);
const EV = PL.events(R);
const PAUSE_T = PL.seg('pause').t0, END_T = PL.seg('end').t0;
export const INFO = { cues: [] };

const L = new Float32Array(N), Rr = new Float32Array(N);
const add = (i, l, r) => { i = ((i % N) + N) % N; L[i] += l; Rr[i] += r; };
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const rnd = (() => { let a = 12345; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
// une note : forme d'onde, enveloppe attaque/déclin, panoramique
function note(T, dur, f, { wave = 'sq', vol = 0.1, a = 0.004, rel = 0.05, pan = 0, duty = 0.5, slide = 0, vib = 0 } = {}) {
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
    else if (wave === 'sin') s = Math.sin(2 * Math.PI * ph);
    else s = rnd() * 2 - 1;
    const env = Math.min(1, t / a) * (t < dur ? 1 : Math.max(0, 1 - (t - dur) / rel));
    add(i0 + k, s * env * vol * gl, s * env * vol * gr);
  }
}
function noise(T, dur, { vol = 0.1, decay = 20, pan = 0, lp = 0.3 } = {}) {
  const i0 = Math.round(T * SR), n = Math.round(dur * SR); let y = 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let k = 0; k < n; k++) { y += lp * (rnd() * 2 - 1 - y); const e = Math.exp(-decay * k / SR) * Math.min(1, k / 48); add(i0 + k, y * e * vol * gl, y * e * vol * gr); }
}

// ---------- le fond : ré mineur, Dm | B♭ | F | C, une mesure par accord ----------
const CH = [[50, 53, 57, 62], [46, 50, 53, 58], [41, 45, 48, 53], [48, 52, 55, 60]];
function music() {
  const nb = Math.round(PAUSE_T / B); // la musique joue jusqu'à la pause, puis plus rien
  for (let b = 0; b < nb; b++) {
    const T = b * B, ch = CH[Math.floor(b / 4) % 4], inRew = T >= PL.seg('rewind').t0 && T < PL.seg('rewind').t1;
    if (inRew) continue;
    const build = T < PL.seg('g1').t0 ? 0.7 : 1;
    // basse en croches
    for (let e = 0; e < 2; e++) note(T + e * B / 2, B / 2 - 0.03, mtof(ch[0] - 12), { wave: 'tri', vol: 0.16 * build, rel: 0.02 });
    // arpège en doubles croches
    for (let s = 0; s < 4; s++) note(T + s * B / 4, B / 4 - 0.02, mtof(ch[(s + b) % 4] + 12), { wave: 'sq', duty: 0.25, vol: 0.028 * build, rel: 0.03, pan: s % 2 ? 0.35 : -0.35 });
    // batterie : grosse caisse sur 1 et 3, caisse claire sur 2 et 4, charleston
    if (b % 2 === 0) note(T, 0.09, 110, { wave: 'sin', vol: 0.32, slide: -60, rel: 0.04 });
    else noise(T, 0.16, { vol: 0.11, decay: 22, lp: 0.6 });
    noise(T + B / 2, 0.04, { vol: 0.035, decay: 80, lp: 0.95, pan: 0.2 });
  }
  // mélodie à partir de la génération 200 (la tension monte : une note tenue qui grimpe)
  const c0 = PL.seg('champ').t0, mel = [62, 65, 69, 67, 65, 69, 72, 74, 72, 76];
  for (let i = 0; i < mel.length; i++) note(c0 + i * B, B * 0.9, mtof(mel[i]), { wave: 'sq', duty: 0.5, vol: 0.035, vib: 0.004, rel: 0.08, pan: 0.1 });
  // la fin : un accord doux de ré mineur 9 qui retombe dans l'accroche
  for (const m of [50, 57, 62, 64, 65]) note(END_T + 0.3, DUR - END_T - 0.3, mtof(m), { wave: 'tri', vol: 0.06, a: 0.6, rel: 0.4 });
}

// ---------- les bruitages ----------
function sfx() {
  let lastFast = -1;
  for (const e of EV) {
    const pan = e.x !== undefined ? (e.x - 4.5) / 6 : 0;
    if (e.type === 'lock') {
      if (e.fast && e.T - lastFast < 0.06) continue; // en avance rapide : au plus ~16 poses par seconde
      if (e.fast) lastFast = e.T;
      note(e.T, 0.03, 180, { wave: 'sq', duty: 0.5, vol: e.fast ? 0.04 : 0.08, slide: -30, rel: 0.02, pan });
      noise(e.T, 0.04, { vol: e.fast ? 0.03 : 0.06, decay: 90, lp: 0.5, pan });
      INFO.cues.push({ T: e.T, type: 'lock' });
    } else if (e.type === 'clear') {
      if (e.fast && e.T - lastFast < 0.05) continue;
      lastFast = e.T;
      const n = Math.max(1, e.n), base = 74 + (e.level % 5);
      for (let i = 0; i < n + 1; i++) note(e.T + i * 0.035, 0.05, mtof(base + [0, 4, 7, 12, 16][i]), { wave: 'sq', duty: 0.25, vol: e.fast ? 0.035 : 0.06, rel: 0.05, pan });
      INFO.cues.push({ T: e.T, type: 'clear', n });
    } else if (e.type === 'level') {
      note(e.T, 0.05, mtof(84), { wave: 'sq', duty: 0.125, vol: 0.03, rel: 0.03 }); note(e.T + 0.05, 0.05, mtof(91), { wave: 'sq', duty: 0.125, vol: 0.03, rel: 0.03 });
      INFO.cues.push({ T: e.T, type: 'level' });
    } else if (e.type === 'over') {
      // GAME OVER : une descente en carré + un bruit sourd
      note(e.T, 0.55, mtof(62), { wave: 'sq', duty: 0.5, vol: 0.09, slide: -24, rel: 0.1 });
      note(e.T, 0.55, mtof(55), { wave: 'tri', vol: 0.12, slide: -24, rel: 0.1 });
      noise(e.T, 0.4, { vol: 0.14, decay: 7, lp: 0.15 });
      INFO.cues.push({ T: e.T, type: 'over' });
    } else if (e.type === 'rewind') {
      note(e.T, B * 0.95, mtof(84), { wave: 'saw', vol: 0.05, slide: -36 / (B * 0.95), rel: 0.03 });
      noise(e.T, B * 0.95, { vol: 0.05, decay: 1, lp: 0.9 });
      INFO.cues.push({ T: e.T, type: 'rewind' });
    }
  }
  // PAUSE : la musique s'arrête net, le « ding-ding » de la pause
  note(PAUSE_T, 0.07, mtof(88), { wave: 'sq', duty: 0.5, vol: 0.12, rel: 0.02 });
  note(PAUSE_T + 0.1, 0.12, mtof(93), { wave: 'sq', duty: 0.5, vol: 0.12, rel: 0.12 });
  INFO.cues.push({ T: PAUSE_T, type: 'pause' });
  // la minuterie : un tic-tac qui accélère comme les chiffres
  let t = PAUSE_T + 0.5, gap = 0.5;
  while (t < END_T - 0.05) { note(t, 0.012, 2400, { wave: 'sin', vol: 0.06, rel: 0.01, pan: 0.15 }); t += gap; gap = Math.max(0.06, gap * 0.86); }
  // une nappe grave sous la pause
  note(PAUSE_T + 0.2, END_T - PAUSE_T - 0.2, mtof(38), { wave: 'tri', vol: 0.06, a: 0.8, rel: 0.5 });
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
  // minimum glissant sur la fenêtre d'anticipation (en boucle)
  for (let i = 0; i < n; i++) {
    let m = 1; for (let k = 0; k < la; k += 8) m = Math.min(m, need[(i + k) % n]);
    env = m < env ? m : env + (m - env) * rel;
    l[i] = mix.l[i] * g * env; r[i] = mix.r[i] * g * env;
    const db = -20 * Math.log10(env); gr = Math.max(gr, db); if (db > 1) grTime += 1 / SR;
  }
  return { l, r, gr, grTime };
}
