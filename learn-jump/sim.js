// « AI learns to jump » : le parcours, la physique de Pixel, ses yeux (5 rayons), son cerveau (un petit réseau de
// neurones) et l'algorithme génétique qui l'entraîne. Partagé tel quel par la page (window.JUMP) et par Node
// (train.mjs : l'entraînement ; clip/ : le son et les contrôles).
//
// Rien n'est écrit à la main dans les courses : chaque Pixel est piloté par son réseau, et les réseaux montrés dans le
// clip sont ceux qu'a produits l'entraînement (trained.json). La page refait les courses avec les mêmes poids : la
// simulation n'utilise que + − × ÷, abs, floor, min, max, donc elle tombe juste au bit près dans Node et dans Chromium.
//
// Unités : pixels de jeu (1 case = 16 px), pas de 1/60 s. x vers la droite, y vers le BAS.
(function (root) {
  const S = {};
  const T = 16;
  S.T = T;
  S.DT = 1 / 60;
  S.RUN = 96;          // vitesse de course (px/s)
  S.ACC = 1200;        // accélération au sol comme en l'air (px/s²)
  S.G = 781;           // gravité (px/s²)
  S.JUMP_V = 250;      // vitesse au départ du saut : 40 px de haut si on garde la touche
  S.CUT = 90;          // touche lâchée en montant : la vitesse vers le haut est ramenée à 90 px/s (petit saut)
  S.MAX_FALL = 360;
  S.MAX_STEPS = 16 * 60;   // une génération dure au plus 16 s
  S.STALL = 120;           // 2 s sans avancer : éliminé
  S.BODY = { x0: -6, x1: 6, y0: -12, y1: 0 };   // contre le décor (relatif aux pieds)
  S.HURT = { x0: -5, x1: 5, y0: -11, y1: 0 };   // contre les piques

  // ---------- le parcours ----------
  // 3 étages de 7 cases : 4 cases d'air, 3 de sol. On descend de puits en puits : → puis ← puis →, jusqu'à l'os.
  // # roche   ^ pique   v pique au plafond   B l'os (l'arrivée)   . vide
  S.MAP = [
    '#..............#', //  0  étage 1 (dehors)
    '#..............#', //  1
    '#..............#', //  2
    '#.......^..#...#', //  3  pique, marche
    '####..#######..#', //  4  sol ; trou ; puits
    '####^^#######..#', //  5
    '#############..#', //  6
    '#....####......#', //  7  étage 2 (grotte) : plafond bas
    '#....vvvv......#', //  8  piques au plafond
    '#..............#', //  9
    '#.....^........#', // 10  pique sous le plafond
    '#..#######...###', // 11  puits ; grand trou
    '#..#######^^^###', // 12
    '#..#############', // 13
    '#..............#', // 14 étage 3
    '#..............#', // 15
    '#..............#', // 16
    '#...^^.......B.#', // 17 double pique ; l'os
    '#######..#..####', // 18 trou, îlot, trou
    '#######^^#^^####', // 19
    '################', // 20
  ];
  const COLS = S.MAP[0].length, ROWS = S.MAP.length;
  S.COLS = COLS; S.ROWS = ROWS;
  const CODE = { '.': 0, '#': 1, '^': 2, v: 3, B: 4 };
  const grid = new Uint8Array(COLS * ROWS);
  S.MAP.forEach((row, r) => [...row].forEach((ch, c) => (grid[r * COLS + c] = CODE[ch])));
  const cell = (c, r) => {
    if (c < 0 || c >= COLS) return 1;
    if (r < 0) return c === 0 || c === COLS - 1 ? 1 : 0;
    if (r >= ROWS) return 1;
    return grid[r * COLS + c];
  };
  S.cell = cell;
  S.FLOOR = [64, 176, 288];                 // le dessus du sol de chaque étage
  S.bandOf = (y) => (y <= 112 ? 0 : y <= 224 ? 1 : 2);
  S.DIR = [1, -1, 1];                        // le sens du parcours à chaque étage
  // la position le long du parcours (px) : 0 au mur de départ, 584 à l'os
  S.PATH_LEN = 584;
  S.pathPos = (x, y) => {
    const b = S.bandOf(y);
    return b === 0 ? x - 16 : b === 1 ? 208 + (224 - x) : 400 + (x - 32);
  };
  // le départ : les 100 Pixel sont posés côte à côte sur la plate-forme de départ (cases 1 à 3)
  S.spawnX = (i) => 22 + ((i * 37) % 100) * 0.3;
  S.GOAL_X = 13 * T + 3;                     // l'os, case 13 de l'étage 3

  // les piques : leur boîte dans la case (plus petite que la case, comme le dessin)
  const spikeBox = (c, r, v) => (v === 2 ? [c * T + 3, r * T + 6, c * T + 13, r * T + 16] : [c * T + 3, r * T, c * T + 13, r * T + 10]);
  S.spikeBox = spikeBox;

  // ---------- les yeux : 5 rayons vers l'avant ----------
  // directions (vers l'avant, y vers le bas) : droit devant, un peu vers le bas, vers le sol, un peu vers le haut, vers le haut
  S.RAYS = [[1, 0], [0.92388, 0.38268], [0.6, 0.8], [0.92388, -0.38268], [0.6, -0.8]];
  S.RAY_LEN = 72;
  S.EYE = [3, -9];
  // lancer d'un rayon dans la grille (Amanatides-Woo) : distance de la première case non vide, et ce qu'elle contient
  const hit = { d: 0, v: 0 };
  function cast(x0, y0, dx, dy, L) {
    let c = Math.floor(x0 / T), r = Math.floor(y0 / T);
    const sc = dx > 0 ? 1 : dx < 0 ? -1 : 0, sr = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const tdx = sc ? T / Math.abs(dx) : Infinity, tdy = sr ? T / Math.abs(dy) : Infinity;
    let tx = sc > 0 ? ((c + 1) * T - x0) / dx : sc < 0 ? (c * T - x0) / dx : Infinity;
    let ty = sr > 0 ? ((r + 1) * T - y0) / dy : sr < 0 ? (r * T - y0) / dy : Infinity;
    let t = 0;
    for (;;) {
      const v = cell(c, r);
      if (v === 1 || v === 2 || v === 3) { hit.d = t; hit.v = v; return hit; }
      if (tx < ty) { t = tx; tx += tdx; c += sc; } else { t = ty; ty += tdy; r += sr; }
      if (t >= L) { hit.d = L; hit.v = 0; return hit; }
    }
  }
  S.cast = (x0, y0, dx, dy, L) => { const h = cast(x0, y0, dx, dy, L); return { d: h.d, v: h.v }; };

  // ---------- le cerveau ----------
  // entrées : pour chaque rayon, « roche proche » et « pique proche » (0 = rien, 1 = collé), puis « au sol », et une
  // entrée fixe à 1. 8 neurones cachés, 2 sorties : courir (avant / rien / arrière) et sauter.
  S.NI = 12; S.NH = 8; S.NO = 2;
  S.NGENES = S.NH * S.NI + S.NO * (S.NH + 1);
  const NI = S.NI, NH = S.NH;
  function sense(a, inp) {
    const dir = S.DIR[S.bandOf(a.y)];
    const ex = a.x + dir * S.EYE[0], ey = a.y + S.EYE[1];
    for (let k = 0; k < 5; k++) {
      const h = cast(ex, ey, dir * S.RAYS[k][0], S.RAYS[k][1], S.RAY_LEN);
      const p = 1 - h.d / S.RAY_LEN;
      inp[2 * k] = h.v === 1 ? p : 0;
      inp[2 * k + 1] = h.v === 2 || h.v === 3 ? p : 0;
    }
    inp[10] = a.ground ? 1 : 0;
    inp[11] = 1;
    return dir;
  }
  const softsign = (s) => s / (1 + Math.abs(s));
  function think(w, inp, hid, out) {
    for (let j = 0; j < NH; j++) {
      let s = 0;
      const o = j * NI;
      for (let i = 0; i < NI; i++) s += w[o + i] * inp[i];
      hid[j] = softsign(s);
    }
    const o2 = NH * NI;
    for (let k = 0; k < S.NO; k++) {
      const o = o2 + k * (NH + 1);
      let s = w[o + NH];
      for (let j = 0; j < NH; j++) s += w[o + j] * hid[j];
      out[k] = softsign(s);
    }
  }
  S.sense = sense;
  S.think = think;

  // ---------- un pas de physique ----------
  S.newAgent = (x) => ({ x, y: S.FLOOR[0], vx: 0, vy: 0, ground: true, alive: true, done: false, end: -1, cause: null,
    best: S.pathPos(x, S.FLOOR[0]), lastImp: 0, jumps: 0, hit: null });
  const B = S.BODY, Hb = S.HURT, EPS = 1e-6;
  const solid = (c, r) => cell(c, r) === 1;
  // move : -1, 0, 1 dans le sens du monde ; jump : touche enfoncée ; ev(type) : les événements (son, image)
  function step(a, move, jump, ev) {
    // courir
    const target = move * S.RUN, dv = S.ACC * S.DT;
    a.vx = a.vx < target ? Math.min(target, a.vx + dv) : Math.max(target, a.vx - dv);
    // sauter (touche gardée : grand saut ; lâchée en montant : petit saut)
    if (jump && a.ground) { a.vy = -S.JUMP_V; a.ground = false; a.jumps++; ev && ev('jump'); }
    if (!jump && a.vy < -S.CUT) a.vy = -S.CUT;
    // horizontal
    a.x += a.vx * S.DT;
    {
      const r0 = Math.floor((a.y + B.y0) / T), r1 = Math.floor((a.y + B.y1 - EPS) / T);
      if (a.vx > 0) {
        const c = Math.floor((a.x + B.x1 - EPS) / T);
        for (let r = r0; r <= r1; r++) if (solid(c, r)) { a.x = c * T - B.x1; a.vx = 0; break; }
      } else if (a.vx < 0) {
        const c = Math.floor((a.x + B.x0) / T);
        for (let r = r0; r <= r1; r++) if (solid(c, r)) { a.x = (c + 1) * T - B.x0; a.vx = 0; break; }
      }
    }
    // vertical
    const was = a.ground;
    a.vy = Math.min(S.MAX_FALL, a.vy + S.G * S.DT);
    a.y += a.vy * S.DT;
    a.ground = false;
    {
      const c0 = Math.floor((a.x + B.x0) / T), c1 = Math.floor((a.x + B.x1 - EPS) / T);
      if (a.vy > 0) {
        const r = Math.floor((a.y - EPS) / T);
        for (let c = c0; c <= c1; c++) if (solid(c, r)) { a.y = r * T; a.vy = 0; a.ground = true; break; }
      } else if (a.vy < 0) {
        const r = Math.floor((a.y + B.y0) / T);
        for (let c = c0; c <= c1; c++) if (solid(c, r)) { a.y = (r + 1) * T - B.y0; a.vy = 0; ev && ev('bonk'); break; }
      }
    }
    if (a.ground && !was) ev && ev('land');
    // les piques et l'os
    const hx0 = a.x + Hb.x0, hx1 = a.x + Hb.x1, hy0 = a.y + Hb.y0, hy1 = a.y + Hb.y1;
    for (let c = Math.floor(hx0 / T); c <= Math.floor(hx1 / T); c++)
      for (let r = Math.floor(hy0 / T); r <= Math.floor(hy1 / T); r++) {
        const v = cell(c, r);
        if (v === 2 || v === 3) {
          const b = spikeBox(c, r, v);
          if (hx0 < b[2] && b[0] < hx1 && hy0 < b[3] && b[1] < hy1) { a.hit = [c, r, v]; return 'spike'; }
        }
      }
    // l'arrivée : toucher la colonne de l'os, à n'importe quelle hauteur (on ne peut pas passer par-dessus)
    if (a.y > 224 && hx1 > S.GOAL_X) return 'bone';
    return null;
  }
  S.step = step;

  // ---------- une génération : chaque Pixel court avec son réseau ----------
  // genomes : tableaux de S.NGENES poids. record : garde chaque pas (pour la page) et les événements.
  S.runGeneration = (genomes, record = false) => {
    const n = genomes.length;
    const agents = genomes.map((_, i) => S.newAgent(S.spawnX(i)));
    const inp = new Float64Array(NI), hid = new Float64Array(NH), out = new Float64Array(S.NO);
    const rec = record ? { x: [], y: [], vx: [], ground: [], ev: [], out: [], inp: [] } : null;
    const save = (k) => {
      if (!rec) return;
      const X = new Float32Array(n), Y = new Float32Array(n), V = new Float32Array(n), G = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const a = agents[i]; X[i] = a.x; Y[i] = a.y; V[i] = a.vx; G[i] = a.ground ? 1 : 0; }
      rec.x.push(X); rec.y.push(Y); rec.vx.push(V); rec.ground.push(G);
    };
    save(0);
    let alive = n, k = 0;
    for (k = 0; k < S.MAX_STEPS && alive > 0; k++) {
      const O = rec ? new Float32Array(n * 2) : null;
      const I = rec ? new Float32Array(n * NI) : null;
      for (let i = 0; i < n; i++) {
        const a = agents[i];
        if (!a.alive) continue;
        const dir = sense(a, inp);
        think(genomes[i], inp, hid, out);
        if (rec) { O[2 * i] = out[0]; O[2 * i + 1] = out[1]; for (let q = 0; q < NI; q++) I[i * NI + q] = inp[q]; }
        const move = out[0] > 0.3 ? 1 : out[0] < -0.3 ? -1 : 0;
        const jump = out[1] > 0;
        const ev = rec ? (type) => rec.ev.push({ k: k + 1, i, type }) : null;
        const res = step(a, move * dir, jump, ev);
        const p = S.pathPos(a.x, a.y);
        if (p > a.best + 1) { a.best = p; a.lastImp = k + 1; } else if (p > a.best) a.best = p;
        if (res === 'spike') { a.alive = false; a.cause = 'spike'; a.end = k + 1; alive--; ev && ev('die'); }
        else if (res === 'bone') { a.alive = false; a.done = true; a.cause = 'bone'; a.end = k + 1; alive--; a.best = S.PATH_LEN; ev && ev('bone'); }
        else if (k + 1 - a.lastImp > S.STALL) { a.alive = false; a.cause = 'stall'; a.end = k + 1; alive--; ev && ev('stall'); }
      }
      if (rec) { rec.out.push(O); rec.inp.push(I); }
      save(k + 1);
    }
    for (const a of agents) if (a.alive) { a.alive = false; a.cause = 'time'; a.end = k; }
    const fitness = agents.map((a) => a.best + (a.done ? 1000 + (100 * (S.MAX_STEPS - a.end)) / 60 - 2 * a.jumps : 0));
    return { agents, fitness, steps: k, rec };
  };

  // ---------- l'algorithme génétique ----------
  // hasard reproductible (mulberry32) : le même germe redonne exactement le même entraînement
  S.rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (rnd) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  const Q = 256; // les poids sont des multiples de 1/256 : courts à écrire, exacts à relire
  const quant = (x) => Math.round(Math.max(-8, Math.min(8, x)) * Q) / Q;
  S.GA = { pop: 100, elite: 4, tour: 3, cross: 0.5, pm: 0.1, sigma: 0.4, reset: 0.01 };
  // gens : nombre de générations ; onGen(g, genomes, res) après chaque génération (g = 0 pour la 1re)
  S.evolve = (gens, seed, onGen, opt = {}) => {
    const P = { ...S.GA, ...opt }, rnd = S.rng(seed);
    let pop = Array.from({ length: P.pop }, () => Array.from({ length: S.NGENES }, () => quant(gauss(rnd))));
    for (let g = 0; g < gens; g++) {
      const res = S.runGeneration(pop);
      if (onGen && onGen(g, pop, res) === false) break;
      const order = pop.map((_, i) => i).sort((a, b) => res.fitness[b] - res.fitness[a] || a - b);
      const pick = () => {
        let best = Math.floor(rnd() * P.pop);
        for (let t = 1; t < P.tour; t++) { const c = Math.floor(rnd() * P.pop); if (res.fitness[c] > res.fitness[best]) best = c; }
        return pop[best];
      };
      const next = order.slice(0, P.elite).map((i) => pop[i].slice());
      while (next.length < P.pop) {
        const A = pick(), Bp = pick();
        const child = new Array(S.NGENES);
        const mix = rnd() < P.cross;
        for (let q = 0; q < S.NGENES; q++) {
          let w = mix && rnd() < 0.5 ? Bp[q] : A[q];
          if (rnd() < P.pm) w += gauss(rnd) * P.sigma;
          if (rnd() < P.reset * 0.1) w = gauss(rnd);
          child[q] = quant(w);
        }
        next.push(child);
      }
      pop = next;
    }
    return pop;
  };

  root.JUMP = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
