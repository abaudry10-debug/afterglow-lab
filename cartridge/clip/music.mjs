// La bande-son du clip « Blowing in the cartridge NEVER fixed it. », écrite en code et calée sur plan.js :
// un petit groove chiptune à 120 BPM (la mineur : Am | F | C | G), et les bruitages de l'histoire :
// le souffle, la cartouche qui glisse et s'enclenche, les parasites de la télé, le démarrage du jeu,
// le balayage des 36 contacts (bip aigu = touche, bourdon = rate), le rembobinage, les 300 souffles, le tampon final.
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
const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const LEAD = [[76, 72, 69, 72, 74, 72, 69, 67], [69, 72, 77, 76, 72, 69, 72, 74], [76, 79, 76, 72, 67, 72, 76, 79], [74, 71, 67, 71, 74, 79, 78, 74]];
// les passages calmes (la musique s'efface pour l'explication) et les silences (le tampon)
const calm = (T) => (T >= K.xray0 && T < K.xray0 + 1.5) || (T >= K.pull3 && T < K.push3) ;
const hole = (T) => T >= K.stamp - 0.32 && T < K.stamp + 0.75;
function music() {
  for (let b = 0; b < 44; b++) {
    const T = b * B, bar = Math.floor(b / 4) % 4, bb = b % 4;
    if (hole(T)) continue;
    const c = calm(T), v = c ? 0.7 : 1;
    // basse carrée en croches
    for (let s = 0; s < 2; s++) note(T + s * B / 2, B / 2 - 0.03, mtof(CH[bar][0] - 24 + (s ? 12 : 0)), { wave: 'sq', duty: 0.25, vol: 0.05 * v, rel: 0.02 });
    // batterie
    if (!c) { if (bb === 0 || bb === 2) kick(T); if (bb === 1 || bb === 3) snare(T); }
    else if (bb === 0) kick(T, 0.6);
    for (let s = 0; s < 2; s++) hat(T + s * B / 2, (c ? 0.6 : 1) * (s ? 0.7 : 1), s ? 0.3 : -0.2);
    // accord en arpège (triangle)
    for (let s = 0; s < 4; s++) note(T + s * B / 4, B / 4, mtof(CH[bar][s % 3] + 12), { wave: 'tri', vol: 0.022 * v, rel: 0.05, pan: (s % 2 ? 0.35 : -0.35) });
    // mélodie (pas pendant les passages calmes)
    if (!c) for (let s = 0; s < 2; s++) note(T + s * B / 2, B / 2 - 0.05, mtof(LEAD[bar][(bb * 2 + s) % 8]), { wave: 'sq', duty: 0.5, vol: 0.022, rel: 0.04, vib: 0.004 });
  }
}

// ---------- les bruitages ----------
const click = (T, v = 1) => note(T, 0.012, 1800, { wave: 'sq', vol: 0.05 * v, rel: 0.01 });
const whoosh = (T, d = 0.3, v = 1, up = true) => noise(T, d, { vol: 0.07 * v, decay: 0, lp: 0.25, hp: 1, env: (t) => Math.sin(Math.PI * t / d) ** 2, att: 1 });
// la cartouche qui s'enfonce : un glissement plastique puis un « clac » grave
function seat(T, v = 1) {
  noise(T - 0.22, 0.22, { vol: 0.05 * v, decay: 0, lp: 0.12, env: (t) => t / 0.22, att: 1 });
  note(T, 0.06, 95, { wave: 'sin', vol: 0.3 * v, slide: -24, rel: 0.08 }); noise(T, 0.06, { vol: 0.13 * v, decay: 60, lp: 0.45 }); click(T + 0.005, 1.4 * v);
}
// la cartouche qu'on retire : « clic » plus aigu et glissement
function unseat(T, v = 1) { click(T, 1.2 * v); note(T, 0.04, 240, { wave: 'sin', vol: 0.12 * v, slide: 12, rel: 0.04 }); noise(T + 0.02, 0.2, { vol: 0.04 * v, decay: 0, lp: 0.15, env: (t) => 1 - t / 0.2, att: 1 }); }
// le jeu qui démarre : petit arpège montant (do mi sol do)
function boot(T, v = 1) { [72, 76, 79, 84].forEach((m, k) => note(T + k * 0.07, 0.08, mtof(m), { wave: 'sq', duty: 0.25, vol: 0.06 * v, rel: 0.06 })); note(T + 0.28, 0.25, mtof(88), { wave: 'sq', duty: 0.25, vol: 0.05 * v, rel: 0.2, dec: 4 }); }
// erreur : bourdon grave
function buzz(T, d = 0.35, v = 1) { note(T, d, 82, { wave: 'saw', vol: 0.06 * v, rel: 0.04 }); note(T, d, 87, { wave: 'sq', duty: 0.3, vol: 0.035 * v, rel: 0.04 }); }
function impact(T, v = 1) { note(T, 0.45, 52, { wave: 'sin', vol: 0.32 * v, slide: -10, rel: 0.35 }); noise(T, 0.7, { vol: 0.2 * v, decay: 6, lp: 0.6, hp: 1 }); noise(T, 0.05, { vol: 0.2 * v, decay: 80, lp: 0.9 }); }

function sfx() {
  // le souffle : un bruit doux qui suit PL.breath(T) (image 0, 1er souffle, boucle) ; lissé sur 10 ms
  let sv = 0.09 * 0.75;
  contNoise((T) => { const k = (T >= K.blow3[0] && T < K.blow3[1] + 0.2) ? 0 : PL.breath(T); sv += (0.09 * k * (0.75 + 0.25 * Math.sin(T * 19)) - sv) * 0.2; return sv; }, { lp: 0.18, hp: 1 });
  INFO.cues.push({ T: 0, type: 'souffle (image 0)' });
  // les 300 souffles : un « pff » court par souffle, au plus un toutes les 70 ms
  let last = -1;
  for (const b of PL.blowTimes()) {
    if (b.T - last < 0.07) continue; last = b.T;
    const d = Math.min(0.22, 0.06 + 0.16 * (1 - b.n / 300));
    noise(b.T, d, { vol: 0.16, decay: 0, lp: 0.2, hp: 1, att: 1, env: (t) => Math.sin(Math.PI * t / d) });
  }
  INFO.cues.push({ T: K.blow3[0], type: '300 souffles' });
  // les mises en place, et ce qui sort
  for (const s of PL.SEATS) { seat(s); INFO.cues.push({ T: s, type: 'enclenchée' }); }
  for (const t of [K.rw0 + 0.05, K.pull1, K.pull2, K.pull3, K.up0]) { unseat(t); INFO.cues.push({ T: t, type: 'retirée' }); }
  // balayage des contacts après chaque mise en place (pas la toute première : on est encore en plan large)
  for (const s of PL.SEATS.slice(1)) {
    const c = PL.cart(s + 0.01), corr = PL.corr(s + 0.01);
    for (let i = 0; i < PL.NF; i += 2) {
      const t = s + (i / PL.NF) * 0.4, ok = PL.touch(i, c, corr) && PL.touch(Math.min(i + 1, PL.NF - 1), c, corr);
      if (ok) note(t, 0.018, mtof(91 + (i % 4)), { wave: 'sq', duty: 0.25, vol: 0.03, rel: 0.02, pan: -0.6 + 1.2 * i / PL.NF });
      else note(t, 0.03, 110, { wave: 'saw', vol: 0.05, rel: 0.02, pan: -0.6 + 1.2 * i / PL.NF });
    }
    const n = PL.count(c, corr);
    if (n < 72) { buzz(s + 0.42); INFO.cues.push({ T: s + 0.42, type: `rate (${n}/72)` }); }
    else { boot(s + 0.42, 0.8); INFO.cues.push({ T: s + 0.42, type: '72/72' }); }
  }
  boot(K.boot); INFO.cues.push({ T: K.boot, type: 'ça démarre' });
  // les parasites de la télé (plein écran au début et à la fin, en petit pendant le zoom)
  let gv = 0;
  contNoise((T) => { const on = PL.tv(T) === 'garbage' ? (PL.cam(T).s > 1.5 ? 0.45 : 1) : 0; gv += (0.028 * on * (0.7 + 0.3 * Math.sin(T * 47)) - gv) * 0.3; return gv; }, { lp: 0.9, hp: 1 });
  for (let T = 0; T < DUR; T += 0.1) if (PL.tv(T) === 'garbage') note(T, 0.015, 60 + 40 * ((T * 7) % 1), { wave: 'sq', vol: 0.012 * (PL.cam(T).s > 1.5 ? 0.45 : 1), rel: 0.01 });
  // les rayons X : balayage montant
  note(K.xray0, 0.9, 300, { wave: 'saw', vol: 0.03, a: 0.3, rel: 0.2, slide: 24 }); whoosh(K.xray0, 0.9, 0.8);
  INFO.cues.push({ T: K.xray0, type: 'rayons X' });
  // le rembobinage : gazouillis montant
  for (let k = 0; k < 10; k++) note(K.rw0 + k * 0.045, 0.04, 600 + k * 90, { wave: 'sq', duty: 0.3, vol: 0.025, rel: 0.01, slide: 20 });
  INFO.cues.push({ T: K.rw0, type: 'rembobinage' });
  // les « mots » qui tombent
  whoosh(K.blow1[0] - 0.05, 0.25, 0.7); whoosh(11.0 - 0.1, 0.25, 0.7); whoosh(K.pull3 - 0.05, 0.25, 0.6);
  // le tampon
  const st = K.stamp - 0.3 + 0.18;
  impact(st, 1); INFO.cues.push({ T: st, type: 'tampon' });
  // la fin : la cartouche remonte, petite chute de notes sur « Admit it. »
  whoosh(K.up0, 0.8, 0.8);
  [79, 76, 72, 67].forEach((m, k) => note(K.last + k * 0.09, 0.08, mtof(m), { wave: 'sq', duty: 0.25, vol: 0.05, rel: 0.06 }));
  INFO.cues.push({ T: K.last, type: 'Admit it.' });
}

export function renderMusic() {
  L.fill(0); Rr.fill(0); INFO.cues.length = 0;
  music(); sfx();
  // filtre passe-bas doux à ~16 kHz sur le mélange (les bruits blancs gonflent la crête vraie)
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
