// La bande-son du clip « Same game. 6 lines of code apart. », écrite en code (aucun fichier son).
// Même moteur que les triches (game-cheats-2/clip/music.mjs) : mêmes instruments, mêmes effets, même limiteur.
//  - Les bruitages ne sortent QUE du panneau du bas, et seulement quand la ligne 3 (play(type);) y tourne : ce sont
//    les sons que cette ligne joue (sim.js : S.JUICE[…].sounds, le même calcul que l'image et que le haut-parleur
//    qui s'allume à côté de JUICE ON). En haut (JUICE OFF) le jeu est muet ; pendant les lignes 1 et 2, le bas aussi.
//    Au ralenti, ils deviennent plus graves et plus longs.
//  - La musique se construit comme le juice : l'accroche a tout ; puis on repart du piano et de la basse, et chaque
//    ligne ajoute un instrument (charleston avec la poussière, grosse caisse avec le son, caisse claire avec le
//    tremblement, arpège avec les débris) ; tout ensemble à la fin, et une petite phrase qui retombe sur l'accroche.
//    96 à la noire, Cmaj9 G6/B | Am9 Fmaj9 (I V vi IV en do), ~7 dB sous le jeu, étouffée pendant les ralentis,
//    et qui s'efface sous chaque bruitage du jeu (decisions.md, règle « Son »).
//  - L'interface (pas le jeu) : la ligne qui s'écrit (cliquetis de clavier), la pastille qui s'allume (une note, un cran
//    plus haut à chaque ligne), les 6 étiquettes du final (les mêmes notes d'affilée), les glissements, les ralentis.
// Rendu en boucle : ce qui dépasse 25 s revient au début (queues d'écho comprises), le clip boucle sans coupure.
//   import { renderMusic, master, SR, N, DUR } from './music.mjs'
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../sim.js');

export const SR = 48000;
export const DUR = S.DUR;
export const N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
const BEAT = 60 / S.BPM; // 0,625 s
const BAR = S.BAR; // 2,5 s
const S16 = BEAT / 4;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// hasard reproductible : le même son à chaque rendu
let seed = 20261215;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wn = () => rnd() * 2 - 1;

// ---------- pistes ----------
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) });
const MUS = bus(); // la musique (sèche)
const GAME = bus(); // les bruitages du jeu (la musique s'efface sous eux)
const UI = bus(); // l'interface (le clavier, les notes des pastilles…) : la musique ne s'efface pas
const FX = { mEcho: bus(), mRoom: bus(), gRoom: bus(), gEcho: bus() };
// pour vérifier l'équilibre sans écouter : MUTE=music node …  (parties : drums bass keys arp lead | game ui)
const MUTE = new Set((process.env.MUTE ?? '').split(',').filter(Boolean));
let PART = 'drums';
let BARG = 1; // le gain de la mesure en cours (la musique seulement)
// l'équilibre de chaque partie (dB) : celui des triches (mêmes instruments, voicings de même hauteur), réglé en
// mesurant chaque partie seule ; la musique entière ≈ -20 LUFS, 5 dB sous les bruitages, et 7 dB de moins sous chacun
const LEVEL = { drums: -4.7, bass: -9.6, keys: -3.9, arp: 5.5, lead: 2.3, game: 0, ui: 0 };
const GROUP = { drums: 'music', bass: 'music', keys: 'music', arp: 'music', lead: 'music', game: 'sfx', ui: 'sfx' };

// écrit une voix (générateur mono appelé une fois par échantillon, dans l'ordre) dans une piste
function play(dest, t0, len, gen, o = {}) {
  if (MUTE.has(PART) || MUTE.has(GROUP[PART])) return;
  const { pan = 0, echo = 0, room = 0, dry = 1 } = o, gain = (o.gain ?? 1) * 10 ** ((LEVEL[PART] ?? 0) / 20) * (dest === MUS ? BARG : 1);
  const i0 = Math.round(t0 * SR), n = Math.max(0, Math.round(len * SR));
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  const fo = Math.min(240, n >> 1);
  const isMus = dest === MUS, E = isMus ? FX.mEcho : FX.gEcho, Rm = isMus ? FX.mRoom : FX.gRoom;
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (s === 0) continue;
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo; // ni clic d'attaque, ni clic de fin
    const j = wrap(i0 + k), l = s * gl, r = s * gr;
    if (dry) { dest.l[j] += l * dry; dest.r[j] += r * dry; }
    if (echo) { E.l[j] += l * echo; E.r[j] += r * echo; }
    if (room) { Rm.l[j] += l * room; Rm.r[j] += r * room; }
  }
}

// ---------- oscillateurs (repris du clip « 50 years ») ----------
const fnOf = (f) => (typeof f === 'function' ? f : () => f);
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
function pulse(f, duty = 0.5) {
  const F = fnOf(f), D = fnOf(duty); let ph = 0;
  return (t) => {
    const dt = F(t) / SR, d = D(t), dc = 2 * d - 1;
    let v = ph < d ? 1 : -1;
    v += blep(ph, dt);
    let p2 = ph - d; if (p2 < 0) p2 += 1;
    v -= blep(p2, dt);
    ph += dt; if (ph >= 1) ph -= 1;
    return v - dc;
  };
}
function sine(f, ph0 = 0) {
  const F = fnOf(f); let ph = ph0;
  return (t) => { const v = Math.sin(TAU * ph); ph += F(t) / SR; if (ph >= 1) ph -= 1; return v; };
}
function tri4(f) { // le triangle en 16 marches des consoles 8 bits
  const F = fnOf(f); let ph = 0;
  return (t) => { const v = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; ph += F(t) / SR; if (ph >= 1) ph -= 1; return Math.round((v + 1) * 7.5) / 7.5 - 1; };
}
// filtre à variables d'état (passe-bas 0, passe-bande 1, passe-haut 2), fréquence modulable
function svf() {
  let ic1 = 0, ic2 = 0;
  return (x, f, q, mode) => {
    const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
}
function svfF(f, q, mode) { // même filtre, fréquence fixe (plus rapide)
  const g = Math.tan((Math.PI * Math.min(f, 0.45 * SR)) / SR), k = 1 / q;
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  let ic1 = 0, ic2 = 0;
  return (x) => {
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - k * v1 - v2;
  };
}
function fm2(fc, ratio, index) { // deux opérateurs ; fc peut varier dans le temps
  const F = fnOf(fc); let pc = rnd(), pm = 0;
  return (t) => {
    const f = F(t), v = Math.sin(TAU * pc + index(t) * Math.sin(TAU * pm));
    pc += f / SR; pm += (f * ratio) / SR; if (pc >= 1) pc -= 1; if (pm >= 1) pm -= 1;
    return v;
  };
}

// ======================================================================
// LA MUSIQUE
// ======================================================================
// une mesure A (Cmaj9 → G6/B) puis une mesure B (Am9 → Fmaj9) : I V vi IV en do, la basse descend do si la fa.
// Fmaj9 revient sur Cmaj9 (IV → I) : la fin retombe sur l'accroche. Les voicings bougent d'une note à la fois.
const CH = {
  C: { root: 48, v: [59, 62, 64, 67] }, // Cmaj9 : si ré mi sol, do à la basse
  G: { root: 47, v: [59, 62, 64, 69] }, // G6/9 : si ré mi la, si à la basse (G/B)
  Am: { root: 45, v: [59, 60, 64, 67] }, // Am9 : si do mi sol, la à la basse
  F: { root: 41, v: [57, 60, 64, 67] }, // Fmaj9 : la do mi sol, fa à la basse
};
const isB = (bar) => bar % 2 === 1;
const chordOf = (bar, half) => CH[isB(bar) ? ['Am', 'F'][half] : ['C', 'G'][half]];
// ce qui joue à chaque mesure (0 accroche, 1-6 les lignes, 7-8 tout ensemble, 9 la fin)
const ALL = ['keys', 'bass', 'hats', 'kick', 'snare', 'arp'];
const LAYERS = [ALL, ['keys', 'bass'], ['keys', 'bass', 'hats'], ['keys', 'bass', 'hats', 'kick'], ['keys', 'bass', 'hats', 'kick', 'snare'],
  ['keys', 'bass', 'hats', 'kick', 'snare'], ALL, ALL, ALL, ALL].map((l) => new Set(l));
// et un peu plus doux au début de la construction (piano et basse seuls : la remise à zéro après l'accroche)
const BAR_DB = [1, -2.5, -1.5, 0, 0, 0, 0, 0, 0, -1.5]; // l'accroche un peu au-dessus, la fin un peu en dessous : elle retombe sur l'accroche

// batterie lo-fi
function kick(t0, { gain = 0.38, f0 = 120, f1 = 46 } = {}) {
  const s = sine((t) => f1 + (f0 - f1) * Math.exp(-t / 0.03));
  play(MUS, t0, 0.5, (t) => Math.tanh(1.5 * (s(t) * Math.exp(-t / 0.16) + (t < 0.003 ? 0.1 * wn() * (1 - t / 0.003) : 0))) / 1.2, { gain });
}
function snare(t0, { gain = 0.2, pan = 0 } = {}) {
  const f = svfF(1700, 0.7, 1), s = sine((t) => 185 * (1 + 0.25 * Math.exp(-t / 0.01)));
  play(MUS, t0, 0.45, (t) => f(wn()) * 2.4 * Math.exp(-t / 0.075) + 0.5 * s(t) * Math.exp(-t / 0.045), { gain, pan, room: 0.6 });
}
function hat(t0, { gain = 0.045, td = 0.02, pan = 0.15 } = {}) {
  const f = svfF(7800, 0.7, 2);
  play(MUS, t0, td * 7, (t) => f(wn()) * Math.exp(-t / td), { gain, pan });
}
// piano électrique (FM : la porteuse et son modulateur au même rapport, la « dent » au départ ; deux voix un peu désaccordées)
function ep(m, len, { vel = 1 } = {}) {
  const f = mtof(m), voices = [-4, 4].map((c) => {
    const fc = f * 2 ** (c / 1200);
    return { o: fm2(fc, 1, (t) => 0.3 + 1.6 * vel * Math.exp(-t / 0.25)), tine: fm2(fc * 2, 7, (t) => 1.2 * Math.exp(-t / 0.012)) };
  });
  const lp = svfF(Math.min(9000, 2200 + f * 3), 0.6, 0);
  return (t) => {
    let s = 0;
    for (const v of voices) s += v.o(t) + 0.18 * v.tine(t) * Math.exp(-t / 0.05);
    const env = Math.exp(-t / 1.4) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.18));
    return lp(s * 0.5 * env * vel);
  };
}
function bassNote(t0, len, m, vel = 1) {
  const f = mtof(m), s = sine(f), tr = tri4(f), lp = svfF(700, 0.7, 0);
  play(MUS, t0, len + 0.12, (t) => {
    const env = (t < 0.006 ? t / 0.006 : 1) * Math.exp(-t / 0.9) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.1));
    return lp(Math.tanh(1.6 * (s(t) + 0.22 * tr(t)))) * env * vel;
  }, { gain: 0.32 });
}

function music(list) {
  const swing = 0.14 * S16;
  // quand une caisse ou un atterrissage tombe sur un temps, c'est le jeu qui joue ce coup : la grosse caisse ou la caisse
  // claire se tait (les deux coups ne s'empilent pas, et on entend le jeu prendre la place de la batterie)
  const hits = list.filter((c) => c.type === 'smash' || c.type === 'land').map((c) => c.T);
  const free = (t) => !hits.some((T) => { const d = Math.abs(T - t) % DUR; return Math.min(d, DUR - d) < 0.06; });
  for (let bar = 0; bar < 10; bar++) {
    const t0 = bar * BAR, B = isB(bar), L = LAYERS[bar];
    BARG = 10 ** (BAR_DB[bar] / 20);
    // --- batterie : grosse caisse 1 et 3 (+ une note fantôme), caisse claire 2 et 4, charleston en doubles croches balancées
    PART = 'drums';
    if (L.has('kick')) { for (const t of [t0, t0 + 2 * BEAT]) if (free(t)) kick(t); kick(t0 + (B ? 1.5 : 2.75) * BEAT, { gain: 0.27 }); }
    if (L.has('snare')) for (const t of [t0 + BEAT, t0 + 3 * BEAT]) if (free(t)) snare(t);
    if (L.has('hats')) for (let k = 0; k < 16; k++) hat(t0 + k * S16 + (k % 2 ? swing : 0), { gain: 0.045 * [1, 0.35, 0.65, 0.4][k % 4], pan: 0.18 });
    // la relance : avant « tout ensemble » et avant l'accroche (la boucle)
    if (bar === 6 || bar === 9) [13, 14, 15].forEach((k, i) => snare(t0 + k * S16 + (k % 2 ? swing : 0), { gain: 0.05 + 0.03 * i, pan: -0.1 }));
    // --- basse : la fondamentale, puis l'octave juste avant l'accord suivant
    PART = 'bass';
    for (let h = 0; h < 2; h++) {
      const c = chordOf(bar, h), th = t0 + h * 2 * BEAT;
      bassNote(th, 1.35 * BEAT, c.root);
      bassNote(th + 1.5 * BEAT, 0.4 * BEAT, c.root + 12, 0.7);
    }
    // --- piano électrique : l'accord sur le temps, rappelé à contretemps
    PART = 'keys';
    for (let h = 0; h < 2; h++) {
      const c = chordOf(bar, h), th = t0 + h * 2 * BEAT;
      c.v.forEach((m, i) => {
        play(MUS, th + i * 0.009, 1.5 * BEAT, ep(m, 1.35 * BEAT, { vel: 0.9 }), { gain: 0.11, pan: (i - 1.5) * 0.18, room: 0.35 });
        play(MUS, th + 1.5 * BEAT + i * 0.006, 0.7 * BEAT, ep(m, 0.38 * BEAT, { vel: 0.55 }), { gain: 0.11, pan: (i - 1.5) * 0.18, room: 0.35 });
      });
    }
    // --- arpège discret (onde carrée fine, écho ping-pong à la croche pointée)
    PART = 'arp';
    if (L.has('arp')) for (let h = 0; h < 2; h++) {
      const c = chordOf(bar, h), th = t0 + h * 2 * BEAT, pat = [0, 1, 2, 3, 2, 1, 2, 3];
      pat.forEach((ix, k) => {
        const m = c.v[ix] + 12, o = pulse(mtof(m), 0.25), lp = svfF(3200, 0.7, 0);
        play(MUS, th + k * S16 + (k % 2 ? swing : 0), S16 * 0.9, (t) => lp(o(t)) * Math.exp(-t / 0.07), { gain: 0.035 * (k % 2 ? 0.7 : 1), pan: k % 2 ? 0.3 : -0.3, echo: 0.5 });
      });
    }
  }
  BARG = 1;
  // --- la petite phrase de fin (mesure 9) : elle monte sur Am9, redescend sur Fmaj9 et se pose sur le do de Cmaj9,
  //     le premier temps de l'accroche
  PART = 'lead';
  const t9 = 9 * BAR, E8 = BEAT / 2;
  const phrase = [[0, 1, 76], [1, 1, 79], [2, 2, 83], [4, 1, 81], [5, 1, 79], [6, 1, 76], [7, 1, 74], [8, 3, 72]];
  for (const [k, l, m] of phrase) {
    const f = mtof(m), o = pulse((t) => f * 2 ** ((t > 0.12 ? 9 * Math.sin(TAU * 5.5 * t) : 0) / 1200), 0.125), lp = svfF(2600, 0.7, 0);
    const len = l * E8 * 0.85;
    play(MUS, t9 + k * E8, len + 0.1, (t) => lp(o(t)) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.08)) * (0.75 + 0.25 * Math.exp(-t / 0.1)), { gain: 0.05, echo: 0.6, room: 0.2 });
  }
}

// ======================================================================
// LES BRUITAGES
// ======================================================================
const DU = 0.0005;
// les instants du clip (dans un segment) où l'horloge du panneau passe r en avançant
function crossings(seg, r) {
  const out = [], dur = seg.t1 - seg.t0;
  let prev = seg.warp(0);
  for (let k = 1; k * DU <= dur + 1e-9; k++) {
    const u = k * DU, cur = seg.warp(u);
    if (prev < r && cur >= r) out.push(u - DU + (DU * (r - prev)) / (cur - prev));
    prev = cur;
  }
  return out;
}
// les sons « du jeu » ralentissent avec lui ; ceux de l'interface gardent leur vitesse
const WORLD = new Set(['jump', 'smash', 'land']);
// les notes des pastilles (ligne 1 → 6) et des étiquettes du final : la gamme pentatonique de do, en montant
const NOTES = [72, 74, 76, 79, 81, 84];
// les étiquettes du final (index.html : FIN_LABELS, d = délai après l'arrêt sur image de la 1re caisse)
const FIN_D = [0.04, 0.12, 0.2, 0.28, 0.48, 0.62];

function cues() {
  const list = [];
  const push = (c) => list.push({ v: 1, ...c });
  for (const seg of S.SEG) {
    // le jeu : les sons que joue la ligne play(type) dans le panneau du bas
    for (const snd of S.JUICE[seg.scen].sounds) for (const u of crossings(seg, snd.r)) push({ T: seg.t0 + u, u, seg, type: snd.name, v: S.speedAt(seg, u) });
    if (seg.n) {
      // la ligne qui s'écrit (index.html : de u = 0,08 à 0,5, un caractère après l'autre) : un cliquetis de clavier,
      // une touche au plus toutes les 45 ms, puis la touche Entrée et la note de la pastille qui s'allume
      const code = S.LINES[seg.n - 1].code;
      let last = -1;
      for (let k = 1; k <= code.length; k++) {
        const u = 0.08 + (0.42 * k) / code.length;
        if (code[k - 1] === ' ' || u - last < 0.045 || k === code.length) continue;
        last = u;
        push({ T: seg.t0 + u, type: 'type', side: 'ui', var: rnd() });
      }
      push({ T: seg.t0 + 0.5, type: 'enter', side: 'ui' });
      push({ T: seg.t0 + 0.5, type: 'note', side: 'ui', m: NOTES[seg.n - 1] });
    }
    if (seg.id === 'final') {
      const f0 = S.JUICE.final.freezes[0], uA = crossings(seg, f0.r0)[0];
      FIN_D.forEach((d, i) => push({ T: seg.t0 + uA + d, type: 'label', side: 'ui', m: NOTES[i] + 12 }));
    }
  }
  // les glissements d'une scène à l'autre (la fin raccorde à l'accroche sans glissement)
  for (let i = 1; i < S.SEG.length; i++) if (S.SEG[i].scen !== S.SEG[i - 1].scen) push({ T: S.SEG[i].t0, type: 'whoosh', side: 'ui' });
  // entrée et sortie des ralentis (le badge SLOW-MO)
  for (const seg of S.SEG) {
    let prev = false;
    for (let u = 0; u <= seg.t1 - seg.t0; u += 0.001) {
      const v = S.speedAt(seg, u), slow = v >= 0 && v < 0.45;
      if (slow && !prev) push({ T: seg.t0 + u, type: 'slowIn', side: 'ui', v });
      if (!slow && prev) push({ T: seg.t0 + u, type: 'slowOut', side: 'ui', v });
      prev = slow;
    }
  }
  list.sort((a, b) => a.T - b.T);
  for (const c of list) c.side ??= 'game';
  return list;
}

// --- les voix des bruitages ; p = facteur de ralenti (fréquences × p, durées ÷ p)
//     (jump, land, key → enter, whoosh, slowIn, slowOut : repris des triches)
export const VOICE = {
  jump(p) { // le « bwip » : carrée qui monte vite
    const f = (t) => p * 250 * 2 ** (1.5 * (1 - Math.exp(-(t * p) / 0.045))), o = pulse(f, (t) => 0.25 + 0.2 * Math.min(1, t * p / 0.1)), lp = svfF(5200 * p, 0.7, 0);
    return [0.2 / p, (t) => { const x = t * p; return lp(o(t)) * 0.42 * Math.exp(-x / 0.065) * (x < 0.003 ? x / 0.003 : 1); }];
  },
  land(p) { // le « tchok » : un coup sourd et un peu de poussière
    const s = sine((t) => p * (55 + 110 * Math.exp(-(t * p) / 0.018))), n = svfF(1100 * p, 0.8, 0);
    return [0.22 / p, (t) => { const x = t * p; return Math.tanh(1.4 * (s(t) * 0.75 * Math.exp(-x / 0.055) + n(wn()) * 0.55 * Math.exp(-x / 0.03))) / 1.4; }];
  },
  smash(p) { // la caisse écrasée : le coup sourd, le bois qui craque (claquement sec et « toc » creux), les échardes qui crépitent
    const body = sine((t) => p * (52 + 150 * Math.exp(-(t * p) / 0.022)));
    const knock = fm2((t) => p * (310 - 60 * Math.min(1, (t * p) / 0.05)), 1.41, (t) => 0.5 + 2.4 * Math.exp(-(t * p) / 0.02));
    const crack = svfF(2300 * p, 1.4, 1), crackLo = svfF(850 * p, 1.4, 1), chip = svfF(3600 * p, 2.2, 1);
    const sub = svfF(50, 0.7, 2), air = svfF(8500 * p, 0.7, 0); // ni sous 50 Hz (inaudible sur un téléphone), ni souffle au-dessus de 8,5 kHz
    return [0.55 / p, (t) => {
      const x = t * p;
      const thump = body(t) * 0.75 * Math.exp(-x / 0.1);
      const wood = knock(t) * 0.4 * Math.exp(-x / 0.06);
      const snap = (crack(wn()) * 1.5 + crackLo(wn()) * 0.9) * Math.exp(-x / 0.022);
      // les échardes : des petits craquements isolés (pas un souffle continu)
      const splinter = x > 0.015 ? chip(rnd() < 0.045 * p ? wn() * 5 : 0) * 0.5 * Math.exp(-(x - 0.015) / 0.14) : 0;
      return air(sub(Math.tanh(1.7 * (thump + wood + snap + splinter)) / 1.7));
    }];
  },
  type(p, c) { // une touche du clavier, légère (la ligne qui s'écrit) ; chaque touche un peu différente
    const v = c.var ?? 0.5, bp = svfF(2800 + 1800 * v, 1.5, 1), b = sine((t) => (1300 + 700 * v) * (1 + 0.3 * Math.exp(-t / 0.003)));
    return [0.05, (t) => Math.tanh(2 * (bp(wn()) * 0.5 * Math.exp(-t / 0.006) + b(t) * 0.14 * Math.exp(-t / 0.012))) / 2];
  },
  enter() { // la touche Entrée : le clic mécanique (bruit dans le médium, petit corps, un peu de grave)
    const bp = svfF(2600, 1.4, 1), b = sine((t) => 1250 * (1 + 0.3 * Math.exp(-t / 0.004))), lo = sine((t) => 180 * (1 + Math.exp(-t / 0.006)));
    return [0.1, (t) => Math.tanh(2 * (bp(wn()) * 0.55 * Math.exp(-t / 0.012) + b(t) * 0.2 * Math.exp(-t / 0.025) + lo(t) * 0.3 * Math.exp(-t / 0.03))) / 2];
  },
  note(p, c) { // la pastille qui s'allume : une note ronde (FM douce), un petit glissé vers le haut au départ
    const f = mtof(c.m), o = fm2((t) => f * (1 - 0.04 * Math.exp(-t / 0.012)), 2, (t) => 0.9 * Math.exp(-t / 0.07));
    return [0.6, (t) => o(t) * Math.min(1, t / 0.002) * Math.exp(-t / 0.18)];
  },
  label(p, c) { // une étiquette du final : la même note, une octave plus haut, plus courte
    const f = mtof(c.m), o = fm2((t) => f * (1 - 0.04 * Math.exp(-t / 0.01)), 2, (t) => 0.7 * Math.exp(-t / 0.05));
    return [0.4, (t) => o(t) * Math.min(1, t / 0.002) * Math.exp(-t / 0.11)];
  },
  whoosh() { // glissement des panneaux (de droite à gauche)
    const f = svf();
    return [0.42, (t) => { const x = t / 0.42; return f(wn(), 350 + 2600 * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 2, 1.3, 1) * 0.55 * Math.sin(Math.PI * x) ** 1.5; }];
  },
  slowIn() { // le temps ralentit : une onde grave qui tombe, un souffle qui se ferme
    const s = sine((t) => 40 + 130 * Math.exp(-t / 0.18)), f = svf();
    return [0.7, (t) => s(t) * 0.5 * Math.exp(-t / 0.22) * Math.min(1, t / 0.01) + f(wn(), 2400 * Math.exp(-t / 0.15) + 200, 0.9, 0) * 0.25 * Math.exp(-t / 0.2)];
  },
  slowOut() { // le temps repart : un souffle qui monte jusqu'à la vitesse normale (posé pour finir à l'instant de sortie)
    const f = svf(), s = sine((t) => 50 + 120 * (t / 0.4) ** 2);
    return [0.42, (t) => { const x = t / 0.4; return (f(wn(), 300 + 3200 * x * x, 1.1, 1) * 0.4 + s(t) * 0.18) * (x < 1 ? x ** 2 : Math.max(0, 1 - (t - 0.4) / 0.02)); }];
  },
};
// niveau (dB) de chaque bruitage, réglé en mesurant chacun seul (clip/levels.mjs : fenêtre de 100 ms, pondération K) :
// la caisse au niveau des plus gros chocs des triches (-13), le saut et l'atterrissage comme avant (-16, -17),
// le clavier discret (-27), les notes des pastilles au niveau d'une étiquette (-21)
export const SFX_DB = { jump: -6, land: -6.5, smash: -6.4, type: -3, enter: -3.4, note: -17.6, label: -18.5, whoosh: -11.2, slowIn: -11.8, slowOut: -8.9 };
// → caisse -15 (au ralenti -15,6), saut -17, atterrissage -18, clavier -27, Entrée -21, note -20, étiquette -21.
// (2 dB sous les triches : ici les coups tombent à chaque temps, et à -13 le limiteur les écrasait de 6 à 8 dB)

function sfx(list) {
  for (const c of list) {
    const world = WORLD.has(c.type);
    PART = world ? 'game' : 'ui';
    const p = world ? clamp(c.v ** 0.33, 0.45, 1) : 1;
    const [len, gen] = VOICE[c.type](p, c);
    const t0 = c.type === 'slowOut' ? c.T - 0.4 : c.type === 'enter' ? c.T - 0.012 : c.T; // la touche précède d'une image ce qu'elle fait
    const gain = 10 ** ((SFX_DB[c.type] + (c.att ?? 0)) / 20);
    if (c.type === 'whoosh') { // le souffle suit les panneaux : de droite à gauche
      const n = Math.round(len * SR), i0 = Math.round(t0 * SR);
      if (!MUTE.has('ui') && !MUTE.has('sfx')) for (let k = 0; k < n; k++) {
        const x = k / n, v = gen(k / SR) * gain, pp = 0.6 - 1.2 * x, j = wrap(i0 + k);
        UI.l[j] += v * Math.min(1, 1 - pp); UI.r[j] += v * Math.min(1, 1 + pp);
      }
      continue;
    }
    const echo = c.type === 'note' || c.type === 'label' ? 0.3 : 0;
    play(world ? GAME : UI, t0, len, gen, { pan: c.type === 'type' ? (c.var - 0.5) * 0.3 : 0, gain, room: world ? 0.25 : 0.1, echo });
  }
  return list;
}

// ---------- effets (rendus en boucle : on fait plusieurs tours et on garde le dernier) ----------
function filterBus(s, hp, lp) {
  for (const ch of [s.l, s.r]) {
    const fh = hp ? svfF(hp, 0.707, 2) : null, fl = lp ? svfF(lp, 0.707, 0) : null, out = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { let x = ch[i]; if (fh) x = fh(x); if (fl) x = fl(x); if (pass) out[i] = x; }
    ch.set(out);
  }
}
function pingpong(src, time, fb, lp) { // écho : gauche, droite, gauche… chaque retour plus doux et plus sourd
  const D = Math.round(time * SR), bl = new Float32Array(D), br = new Float32Array(D), fl = svfF(lp, 0.7, 0), fr = svfF(lp, 0.7, 0), out = bus();
  let w = 0;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const dl = bl[w], dr = br[w];
    bl[w] = (src.l[i] + src.r[i]) * 0.5 + fb * fr(dr);
    br[w] = fb * fl(dl);
    if (++w >= D) w = 0;
    if (pass === 2) { out.l[i] = dl; out.r[i] = dr; }
  }
  return out;
}
function freeverb(src, { size = 1, fb = 0.84, damp = 0.3, pre = 0, wet = 3 } = {}) { // la réverbération « Freeverb »
  const sc = (SR / 44100) * size, sp = Math.round(23 * sc);
  const CL = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((x) => Math.round(x * sc));
  const AL = [556, 441, 341, 225].map((x) => Math.round((x * SR) / 44100));
  const mk = (lens) => lens.map((n) => ({ b: new Float32Array(n), i: 0, s: 0 }));
  const cL = mk(CL), cR = mk(CL.map((x) => x + sp)), aL = mk(AL), aR = mk(AL.map((x) => x + sp));
  const P = Math.round(pre * SR), out = bus();
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) {
    const j = wrap(i - P), x = (src.l[j] + src.r[j]) * 0.015;
    let l = 0, r = 0;
    for (const c of cL) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; l += y; }
    for (const c of cR) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; r += y; }
    for (const a of aL) { const y = a.b[a.i]; a.b[a.i] = l + y * 0.5; if (++a.i >= a.b.length) a.i = 0; l = y - l; }
    for (const a of aR) { const y = a.b[a.i]; a.b[a.i] = r + y * 0.5; if (++a.i >= a.b.length) a.i = 0; r = y - r; }
    if (pass === 2) { out.l[i] = l * wet; out.r[i] = r * wet; }
  }
  return out;
}

// ---------- la vitesse du temps à chaque instant (1 = normal, < 1 ralenti) ----------
function speedCurve() {
  const M = Math.round(DUR * 1000), v = new Float32Array(M);
  for (let k = 0; k < M; k++) { const { seg, u } = S.segAt(k / 1000); v[k] = S.speedAt(seg, u); }
  return (i) => v[Math.min(M - 1, Math.floor((i / SR) * 1000))];
}

// le ralenti étouffe la musique : passe-bas qui suit la vitesse (≈ 600 Hz au plus lent), et ~5 dB de moins
const slowMix = (v) => (v < 0 ? 0 : smooth((v - 0.12) / (0.9 - 0.12)));
function slowFilter(m, spd) {
  const fl = svf(), fr = svf(), ol = new Float32Array(N), or = new Float32Array(N);
  let w = 1;
  const a = 1 - Math.exp(-1 / (0.03 * SR)); // lissage 30 ms
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    w += (slowMix(spd(i)) - w) * a;
    const fc = 600 * (18000 / 600) ** w, g = 10 ** ((-5 * (1 - w)) / 20);
    const l = fl(m.l[i], fc, 0.75, 0) * g, r = fr(m.r[i], fc, 0.75, 0) * g;
    if (pass) { ol[i] = l; or[i] = r; }
  }
  m.l.set(ol); m.r.set(or);
}

// la musique s'efface sous les bruitages du jeu, sur les bruitages secs (pas la queue de la salle) : attaque 3 ms, retour
// 140 ms (ici les coups tombent à chaque temps : avec un retour plus long, la musique de l'accroche restait baissée),
// et 8 ms d'avance (le rendu n'est pas en direct) : la musique est déjà baissée quand le coup arrive, leurs crêtes
// ne s'additionnent pas
const DUCK_DB = 7;
function duck(m, g) {
  const env = new Float32Array(N), A = Math.exp(-1 / (0.003 * SR)), Rl = Math.exp(-1 / (0.14 * SR)), AHEAD = Math.round(0.008 * SR);
  let e = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    const j = wrap(i + AHEAD), x = Math.max(Math.abs(g.l[j]), Math.abs(g.r[j]));
    e = x > e ? x + (e - x) * A : x + (e - x) * Rl;
    if (pass) env[i] = e;
  }
  const E0 = 0.05; // au-delà (amplitude), la musique est baissée de tout DUCK_DB
  for (let i = 0; i < N; i++) { const k = 10 ** ((-DUCK_DB * Math.min(1, env[i] / E0)) / 20); m.l[i] *= k; m.r[i] *= k; }
}

// ---------- tout assembler ----------
export const INFO = {};
export function renderMusic() {
  const list = cues();
  music(list);
  INFO.cues = sfx(list);
  // la musique : écho de l'arpège et de la phrase, petite salle, bande passante « lo-fi »
  const echo = pingpong(FX.mEcho, 0.46875, 0.36, 2800);
  const room = freeverb(FX.mRoom, { size: 0.8, fb: 0.78, damp: 0.5, pre: 0.01 });
  for (let i = 0; i < N; i++) { MUS.l[i] += echo.l[i] + room.l[i]; MUS.r[i] += echo.r[i] + room.r[i]; }
  filterBus(MUS, 35, 9500);
  slowFilter(MUS, speedCurve());
  // le jeu et l'interface : une petite pièce, un écho pour les notes
  const gRoom = freeverb(FX.gRoom, { size: 0.6, fb: 0.7, damp: 0.45, pre: 0.006, wet: 2 });
  const gEcho = pingpong(FX.gEcho, 0.15625, 0.3, 4000);
  duck(MUS, GAME); // sur les bruitages secs : la queue de la salle ne garde pas la musique baissée
  for (let i = 0; i < N; i++) { GAME.l[i] += gRoom.l[i]; GAME.r[i] += gRoom.r[i]; UI.l[i] += gEcho.l[i]; UI.r[i] += gEcho.r[i]; }
  filterBus(GAME, 30, 0);
  const mix = bus();
  for (let i = 0; i < N; i++) { mix.l[i] = MUS.l[i] + GAME.l[i] + UI.l[i]; mix.r[i] = MUS.r[i] + GAME.r[i] + UI.r[i]; }
  filterBus(mix, 20, 0);
  return mix;
}

// limiteur à anticipation, en boucle : aucune crête au-dessus de « ceil », gain lissé, raccord 25 → 0 sans saute
export function master(mix, gainDb = 0, ceil = 0.76) {
  const g = 10 ** (gainDb / 20), A = 240, R = Math.exp(-1 / (0.09 * SR));
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.l[i]), Math.abs(mix.r[i])) * g; need[i] = p > ceil ? ceil / p : 1; }
  const ahead = new Float32Array(N), q = new Int32Array(N + A + 1);
  let h = 0, tl = 0;
  for (let k = 0; k < N + A; k++) {
    const v = need[k % N];
    while (tl > h && need[q[tl - 1] % N] >= v) tl--;
    q[tl++] = k;
    if (k >= A) { while (q[h] < k - A) h++; ahead[(k - A) % N] = need[q[h] % N]; }
  }
  const env = new Float32Array(N); let e = 1;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const t = ahead[i]; e = t < e ? t : t + (e - t) * R; env[i] = e; }
  const out = { l: new Float32Array(N), r: new Float32Array(N), red: new Float32Array(N), gr: 0, grTime: 0 };
  let acc = 0; for (let k = N - A; k < N; k++) acc += env[k];
  for (let i = 0; i < N; i++) {
    acc += env[i] - env[wrap(i - A)];
    const gg = (acc / A) * g;
    out.l[i] = mix.l[i] * gg; out.r[i] = mix.r[i] * gg;
    const red = (out.red[i] = -20 * Math.log10(acc / A)); // réduction du limiteur (dB)
    if (red > out.gr) out.gr = red;
    if (red > 1) out.grTime += 1 / SR;
  }
  return out;
}
