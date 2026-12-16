// « Pick a bird » : le jeu (un oiseau, des portes, un seul bouton), le petit réseau de neurones de chaque oiseau
// et l'algorithme génétique qui les entraîne. Partagé tel quel par la page (window.FLIGHT) et par Node (train.mjs, clip/).
//
// Le jeu est à nous : des oiseaux de lumière passent entre des colonnes de cristal, la nuit. Même mécanique que le
// genre « un bouton pour battre des ailes », rien d'autre de repris.
// Rien n'est écrit à la main dans les vols : chaque oiseau est piloté par son réseau, et les réseaux montrés sont ceux
// qu'a produits l'entraînement (trained.json). La simulation n'utilise que + − × ÷, abs, floor, min, max : elle tombe
// juste au bit près dans Node et dans Chromium, donc la page refait les vrais vols à partir des poids.
//
// Unités : pixels de l'écran 1080×1920, secondes. x vers la droite, y vers le BAS. Le monde défile, l'oiseau reste en BX.
(function (root) {
  const S = {};
  S.DT = 1 / 120;
  S.TOP = 330; S.BOTTOM = 1600;   // le plafond et le sol : mortels
  S.BX = 300; S.R = 20;           // l'oiseau : x fixe à l'écran, rayon de collision
  S.V = 540;                      // vitesse de défilement (px/s)
  S.GW = 150; S.GAP = 250;        // largeur d'une porte, hauteur de l'ouverture
  S.SP = 560;                     // distance entre deux portes : un peu plus d'une par seconde
  S.X0 = 960;                     // bord gauche de la 1re porte au départ (monde)
  S.NG = 50;                      // l'arrivée : après la 50e porte
  S.G = 2800; S.FLAP = -950; S.VMAX = 1400; S.COOL = 0.18; // gravité, battement d'ailes, chute max, un battement toutes les 0,18 s au plus
  S.JUMP = 620;                   // écart max entre deux ouvertures voisines

  // ---------- le parcours (le même pour tous, tiré une fois pour toutes) ----------
  S.rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  S.COURSE_SEED = 7;
  S.course = (seed = S.COURSE_SEED) => {
    const r = S.rng(seed), lo = S.TOP + S.GAP / 2 + 70, hi = S.BOTTOM - S.GAP / 2 - 70;
    const gates = []; let c = (S.TOP + S.BOTTOM) / 2;
    for (let i = 0; i < S.NG; i++) {
      if (i > 0) c = Math.min(hi, Math.max(lo, c + (r() * 2 - 1) * S.JUMP));
      c = Math.round(c);
      gates.push({ x: S.X0 + i * S.SP, c });
    }
    return gates;
  };
  S.GATES = S.course();
  S.FINISH_X = S.GATES[S.NG - 1].x + S.GW + S.R; // passée quand le monde a défilé jusque-là

  // ---------- les yeux et le cerveau ----------
  // 2 nombres : la distance jusqu'à la sortie de la prochaine porte, et la hauteur de son ouverture par rapport à l'oiseau
  S.NI = 3; S.NH = 4;             // 2 entrées + 1 constante, 4 neurones cachés, 1 sortie (battre ou non)
  S.NGENES = S.NH * S.NI + S.NH + 1;
  S.nextGate = (wx) => { // wx : position de l'oiseau dans le monde
    for (let i = 0; i < S.NG; i++) if (S.GATES[i].x + S.GW > wx - S.R) return i;
    return -1;
  };
  S.inputs = (wx, y, inp) => {
    const i = S.nextGate(wx);
    if (i < 0) { inp[0] = 1; inp[1] = 0; inp[2] = 1; return i; }
    const g = S.GATES[i];
    inp[0] = (g.x + S.GW - wx) / S.SP;
    inp[1] = (g.c - y) / 400;
    inp[2] = 1;
    return i;
  };
  const softsign = (s) => s / (1 + Math.abs(s));
  S.think = (w, inp) => {
    let o = w[S.NH * S.NI + S.NH];
    for (let j = 0; j < S.NH; j++) {
      let s = 0;
      for (let i = 0; i < S.NI; i++) s += w[j * S.NI + i] * inp[i];
      o += w[S.NH * S.NI + j] * softsign(s);
    }
    return o; // > 0 : battre des ailes
  };

  // ---------- un vol ----------
  // chaque oiseau part d'une hauteur à lui (les 100 en éventail sur 500 px), toujours la même pour la même place dans la génération
  S.startY = (i) => (S.TOP + S.BOTTOM) / 2 + (((i * 37) % 100) - 49.5) * 5;
  S.newBird = (i = 0) => ({ wx: S.BX, y: S.startY(i), vy: 0, cool: 0, alive: true, done: false, t: 0, gates: 0, flaps: 0, cause: null, at: -1 });
  const inp = new Float64Array(3);
  // un pas de 1/120 s ; ev(type, data) reçoit les événements (battement, porte passée, crash, arrivée)
  S.step = (b, w, ev) => {
    if (!b.alive || b.done) return;
    S.inputs(b.wx, b.y, inp);
    b.cool -= S.DT;
    if (b.cool <= 0 && S.think(w, inp) > 0) { b.vy = S.FLAP; b.cool = S.COOL; b.flaps++; if (ev) ev('flap'); }
    b.vy = Math.min(S.VMAX, b.vy + S.G * S.DT);
    b.y += b.vy * S.DT;
    b.wx += S.V * S.DT; b.t += S.DT;
    // portes passées
    while (b.gates < S.NG && S.GATES[b.gates].x + S.GW < b.wx - S.R) { b.gates++; if (ev) ev('gate', { i: b.gates }); }
    if (b.gates >= S.NG) { b.done = true; b.at = b.t; b.cause = 'finish'; if (ev) ev('finish'); return; }
    // collisions
    let hit = null;
    if (b.y - S.R < S.TOP) hit = 'ceiling';
    else if (b.y + S.R > S.BOTTOM) hit = 'ground';
    else {
      const g = S.GATES[b.gates];
      const nx = Math.max(g.x, Math.min(b.wx, g.x + S.GW));
      const top = g.c - S.GAP / 2, bot = g.c + S.GAP / 2;
      // le coin ou le flanc de la colonne du haut ou du bas le plus proche
      for (const [y0, y1] of [[S.TOP - 1e4, top], [bot, S.BOTTOM + 1e4]]) {
        const ny = Math.max(y0, Math.min(b.y, y1)), dx = b.wx - nx, dy = b.y - ny;
        if (dx * dx + dy * dy < S.R * S.R) { hit = y1 === top ? 'top' : 'bottom'; break; }
      }
    }
    if (hit) { b.alive = false; b.at = b.t; b.cause = hit; if (ev) ev('crash', { cause: hit, gate: b.gates }); }
  };
  S.T_MAX = (S.FINISH_X - S.BX) / S.V + 1;
  S.STEPS = Math.ceil(S.T_MAX / S.DT);
  S.fly = (w, i = 0) => { const b = S.newBird(i); for (let k = 0; k < S.STEPS && b.alive && !b.done; k++) S.step(b, w, null); return b; };
  // la note d'un oiseau : la distance parcourue (et un petit bonus s'il meurt près du centre de l'ouverture)
  S.fitness = (b) => b.wx + (b.done ? 1000 : 0);

  // ---------- l'algorithme génétique (celui d'« AI learns to jump » et d'« AI cheats ») ----------
  const gauss = (rnd) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  const Q = 256;
  const quant = (x) => Math.round(Math.max(-8, Math.min(8, x)) * Q) / Q;
  S.GA = { pop: 100, elite: 4, tour: 3, cross: 0.5, pm: 0.15, sigma: 0.4, reset: 0.01 };
  S.evolve = (gens, seed, onGen, opt = {}) => {
    const P = { ...S.GA, ...opt }, rnd = S.rng(seed);
    let pop = Array.from({ length: P.pop }, () => Array.from({ length: S.NGENES }, () => quant(gauss(rnd))));
    for (let g = 0; g < gens; g++) {
      const birds = pop.map((w, i) => S.fly(w, i)), fit = birds.map(S.fitness);
      if (onGen && onGen(g, pop, birds, fit) === false) break;
      const order = pop.map((_, i) => i).sort((a, b) => fit[b] - fit[a] || a - b);
      const pick = () => {
        let best = Math.floor(rnd() * P.pop);
        for (let t = 1; t < P.tour; t++) { const c = Math.floor(rnd() * P.pop); if (fit[c] > fit[best]) best = c; }
        return pop[best];
      };
      const next = order.slice(0, P.elite).map((i) => pop[i].slice());
      while (next.length < P.pop) {
        const A = pick(), B = pick(), child = new Array(S.NGENES), mix = rnd() < P.cross;
        for (let q = 0; q < S.NGENES; q++) {
          let w = mix && rnd() < 0.5 ? B[q] : A[q];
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

  root.FLIGHT = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
