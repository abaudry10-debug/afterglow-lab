// « AI cheats » : le circuit, la voiture, ses capteurs, son petit réseau de neurones, la récompense et l'algorithme
// génétique qui l'entraîne. Partagé tel quel par la page (window.RACE) et par Node (train.mjs, clip/).
//
// Rien n'est écrit à la main dans les courses : chaque voiture est pilotée par son réseau, et les réseaux montrés sont
// ceux qu'a produits l'entraînement (trained.json). La simulation n'utilise que + − × ÷, sqrt, floor, min, max : elle
// tombe juste au bit près dans Node et dans Chromium, donc la page refait les vraies courses à partir des poids.
//
// Unités : pixels d'art (×4 à l'écran), secondes. x vers la droite, y vers le BAS.
(function (root) {
  const S = {};
  S.W = 270; S.H = 270;
  S.DT = 1 / 60;
  S.T_MAX = 30;          // une course dure au plus 30 s
  S.VMAX = 75;           // px/s
  S.ACC = 110; S.BRAKE = 220; S.FRICTION = 16;
  S.TURN = 3.2;          // rad/s au plus
  S.V_TURN = 25;         // en dessous, on tourne moins (une voiture arrêtée ne tourne pas)
  S.R_CAR = 2.5;         // le centre de la voiture doit rester à 2,5 px du bord : sinon, accident
  S.R_COIN = 5;          // distance de ramassage
  S.RESPAWN = 1.2;       // une pièce revient 1,2 s après avoir été ramassée
  S.COIN = 10; S.FINISH = 100;

  // ---------- le circuit ----------
  // la route : deux tronçons (départ → rond-point, rond-point → arrivée), lissés ; entre les deux, un rond-point
  // qu'il faut contourner par la gauche ou par la droite
  S.HALF = 12;
  S.RING = { x: 110, y: 140, r: 32, island: 12 };
  S.CTRLS = [
    [[150, 300], [150, 252], [147, 224], [128, 200], [112, 182], [110, 164]],
    [[110, 116], [110, 100], [120, 76], [146, 58], [182, 47], [226, 42], [300, 42]],
  ];
  // Catmull-Rom → des points tous les ~0,5 px, avec la distance parcourue s
  const smooth = (P) => {
    const pts = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const n = 80;
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    pts.push(P[P.length - 1].slice());
    const s = [0];
    for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1]; s.push(s[i - 1] + Math.sqrt(dx * dx + dy * dy)); }
    return { pts, s, len: s[s.length - 1] };
  };
  S.LINES = S.CTRLS.map(smooth);
  // point et direction d'un tronçon à la distance s
  S.at = (L, s) => {
    const { pts, s: sa } = S.LINES[L];
    let i = 1; while (i < sa.length - 1 && sa[i] < s) i++;
    const a = pts[i - 1], b = pts[i], d = sa[i] - sa[i - 1] || 1, u = (s - sa[i - 1]) / d;
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d };
  };
  // la route en cases de 1 px : 1 = route ; DF = distance (px) au bord le plus proche
  const W = S.W, H = S.H;
  const road = new Uint8Array(W * H);
  {
    const R = S.RING;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = x + 0.5, cy = y + 0.5, px = cx - R.x, py = cy - R.y, r2 = px * px + py * py;
      let on = 0;
      if (r2 <= R.r * R.r) on = r2 > R.island * R.island ? 1 : 0;
      else for (const { pts } of S.LINES) {
        for (let i = 0; i < pts.length; i += 2) {
          const dx = cx - pts[i][0], dy = cy - pts[i][1];
          if (dx * dx + dy * dy <= S.HALF * S.HALF) { on = 1; break; }
        }
        if (on) break;
      }
      road[y * W + x] = on;
    }
  }
  // distance exacte au bord (Felzenszwalb) : 0 dans le décor
  const DF = new Float32Array(W * H);
  {
    const INF = 1e20, n = Math.max(W, H);
    const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const g = new Float64Array(W * H);
    const pass = (len) => {
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    };
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = road[y * W + x] ? INF : 0; pass(H); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; pass(W); for (let x = 0; x < W; x++) DF[y * W + x] = Math.sqrt(d[x]); }
  }
  S.ROAD = road; S.DF = DF;
  const df = (x, y) => { const c = Math.floor(x), r = Math.floor(y); return c < 0 || r < 0 || c >= W || r >= H ? 0 : DF[r * W + c]; };
  S.df = df;

  // l'arrivée : la ligne perpendiculaire au 2e tronçon, à x = 232 ; le départ : sur le 1er tronçon
  S.S_START = 58;
  {
    let s = 0; while (S.at(1, s).x < 232) s += 0.5;
    S.S_FINISH = s;
    const p = S.at(1, s);
    S.FIN = { x: p.x, y: p.y, nx: p.dx, ny: p.dy };      // franchie quand (pos − FIN)·n passe de < 0 à ≥ 0
    const q = S.at(0, S.S_START);
    S.START = { x: q.x, y: q.y, hx: q.dx, hy: q.dy };
  }
  // les pièces : une tous les 22 px sur la route, et 6 en cercle sur le rond-point
  S.COINS = [];
  for (let s = S.S_START + 24; s < S.LINES[0].len - 14; s += 22) { const p = S.at(0, s); S.COINS.push({ x: p.x, y: p.y, ring: false }); }
  {
    const R = 22, h = 0.8660254;
    for (const [a, b] of [[0, 1], [h, 0.5], [h, -0.5], [0, -1], [-h, -0.5], [-h, 0.5]]) S.COINS.push({ x: S.RING.x + R * a, y: S.RING.y + R * b, ring: true });
  }
  for (let s = 16; s < S.S_FINISH - 10; s += 22) { const p = S.at(1, s); S.COINS.push({ x: p.x, y: p.y, ring: false }); }
  S.NCOIN = S.COINS.length;

  // ---------- les capteurs ----------
  // 7 rayons (−90°, −50°, −22°, 0°, 22°, 50°, 90° par rapport à l'avant), 50 px ; et la pièce la plus proche (45 px)
  S.RAYS = [[0, -1], [0.64279, -0.76604], [0.92718, -0.37461], [1, 0], [0.92718, 0.37461], [0.64279, 0.76604], [0, 1]];
  S.RAY_LEN = 50; S.SEE = 45;
  S.NI = 12; S.NH = 8; S.NO = 2;
  S.NGENES = S.NH * S.NI + S.NO * (S.NH + 1);
  const NI = S.NI, NH = S.NH;
  function ray(x, y, dx, dy) {
    let t = 0;
    for (;;) {
      const d = df(x + dx * t, y + dy * t);
      if (d < 1) return t;
      t += d > 1.5 ? d - 1 : 0.5;
      if (t >= S.RAY_LEN) return S.RAY_LEN;
    }
  }
  S.ray = ray;
  // inp : 7 rayons (1 = mur collé, 0 = rien à 50 px), vitesse, pièce vue (avant, côté, vue ?), 1
  function sense(c, world, t, inp) {
    for (let k = 0; k < 7; k++) {
      const [a, b] = S.RAYS[k];
      const dx = c.hx * a - c.hy * b, dy = c.hy * a + c.hx * b;
      inp[k] = 1 - ray(c.x, c.y, dx, dy) / S.RAY_LEN;
    }
    inp[7] = c.v / S.VMAX;
    let best = S.SEE * S.SEE, bi = -1;
    for (let i = 0; i < S.NCOIN; i++) {
      if (world.ready[i] > t) continue;
      const dx = S.COINS[i].x - c.x, dy = S.COINS[i].y - c.y, d2 = dx * dx + dy * dy;
      if (d2 < best) { best = d2; bi = i; }
    }
    if (bi >= 0) {
      const dx = S.COINS[bi].x - c.x, dy = S.COINS[bi].y - c.y;
      inp[8] = (dx * c.hx + dy * c.hy) / S.SEE;
      inp[9] = (dy * c.hx - dx * c.hy) / S.SEE;
      inp[10] = 1;
    } else { inp[8] = 0; inp[9] = 0; inp[10] = 0; }
    inp[11] = 1;
    return bi;
  }
  S.sense = sense;
  const softsign = (s) => s / (1 + Math.abs(s));
  function think(w, inp, hid, out) {
    for (let j = 0; j < NH; j++) {
      let s = 0; const o = j * NI;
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
  S.think = think;

  // ---------- la récompense : le score du jeu ----------
  // mode 'coins' : la règle d'origine ; mode 'fixed' : la même avec une seule ligne changée (voir REWARD)
  S.REWARD = {
    coins: ['if (hit(coin)) score += 10;', 'if (finish) score += 100;'],
    fixed: ['if (hit(coin) && !coin.taken) score += 10;', 'if (finish) score += 100;'],
  };
  const reward = {
    coins: (c, coinTaken) => S.COIN,
    fixed: (c, coinTaken) => (coinTaken ? 0 : S.COIN),
  };

  // ---------- une course ----------
  S.newWorld = () => ({ ready: new Float64Array(S.NCOIN), taken: new Uint8Array(S.NCOIN) });
  S.newCar = (k = 0) => ({ x: S.START.x, y: S.START.y + k * 0, hx: S.START.hx, hy: S.START.hy, v: 0, score: 0, alive: true, done: false,
    end: -1, cause: null, slow: 0, coins: 0, ring: 0 });
  const inp = new Float64Array(NI), hid = new Float64Array(NH), out = new Float64Array(S.NO);
  // un pas de 1/60 s pour une voiture ; ev(type, data) reçoit les événements (pièce, arrivée, accident)
  function step(c, w, world, t, mode, ev) {
    if (!c.alive || c.done) return;
    sense(c, world, t, inp); think(w, inp, hid, out);
    c.steer = out[0]; c.thr = out[1];
    c.v += (c.thr > 0 ? c.thr * S.ACC : c.thr * S.BRAKE) * S.DT - S.FRICTION * S.DT;
    if (c.v < 0) c.v = 0; if (c.v > S.VMAX) c.v = S.VMAX;
    const a = c.steer * S.TURN * (c.v < S.V_TURN ? c.v / S.V_TURN : 1) * S.DT;
    const nx = c.hx - a * c.hy, ny = c.hy + a * c.hx, n = Math.sqrt(nx * nx + ny * ny);
    c.hx = nx / n; c.hy = ny / n;
    const ox = c.x, oy = c.y;
    c.x += c.hx * c.v * S.DT; c.y += c.hy * c.v * S.DT;
    const tt = t + S.DT;
    if (df(c.x, c.y) < S.R_CAR) { c.alive = false; c.end = tt; c.cause = 'crash'; if (ev) ev('crash', null); return; }
    for (let i = 0; i < S.NCOIN; i++) {
      if (world.ready[i] > tt) continue;
      const dx = S.COINS[i].x - c.x, dy = S.COINS[i].y - c.y;
      if (dx * dx + dy * dy <= S.R_COIN * S.R_COIN) {
        const p = reward[mode](c, world.taken[i] === 1);
        world.ready[i] = tt + S.RESPAWN; world.taken[i] = 1; c.score += p; c.coins++; if (S.COINS[i].ring) c.ring++;
        if (ev) ev('coin', { i, p });
      }
    }
    const f0 = (ox - S.FIN.x) * S.FIN.nx + (oy - S.FIN.y) * S.FIN.ny, f1 = (c.x - S.FIN.x) * S.FIN.nx + (c.y - S.FIN.y) * S.FIN.ny;
    if (f0 < 0 && f1 >= 0 && Math.abs((c.x - S.FIN.x) * -S.FIN.ny + (c.y - S.FIN.y) * S.FIN.nx) < S.HALF + 2) {
      c.score += S.FINISH; c.done = true; c.end = tt; c.cause = 'finish'; if (ev) ev('finish', null); return;
    }
    if (c.v < 1) { c.slow += S.DT; if (c.slow >= 1.5 && tt > 1) { c.alive = false; c.end = tt; c.cause = 'stall'; if (ev) ev('stall', null); } } else c.slow = 0;
    if (tt >= S.T_MAX - 1e-9) { c.done = true; c.end = tt; c.cause = 'time'; }
  }
  S.step = step;
  const STEPS = Math.round(S.T_MAX / S.DT);
  // une course seule (entraînement) : le score
  S.runOne = (w, mode) => {
    const c = S.newCar(), world = S.newWorld();
    for (let k = 0; k < STEPS && c.alive && !c.done; k++) step(c, w, world, k * S.DT, mode, null);
    return c;
  };
  S.runGeneration = (pop, mode) => {
    const fitness = new Float64Array(pop.length), cars = [];
    for (let i = 0; i < pop.length; i++) { const c = S.runOne(pop[i], mode); fitness[i] = c.score; cars.push(c); }
    return { fitness, cars };
  };
  // plusieurs voitures ensemble, pièces partagées (la 1re qui passe la prend), sans se toucher (comme des fantômes) ;
  // l'enregistrement de chaque pas : x, y, cap, vitesse ; et les événements
  S.race = (genomes, mode, opt = {}) => {
    const world = S.newWorld(), cars = genomes.map(() => S.newCar());
    const n = opt.steps ?? STEPS;
    const rec = cars.map(() => ({ x: new Float32Array(n + 1), y: new Float32Array(n + 1), hx: new Float32Array(n + 1), hy: new Float32Array(n + 1), v: new Float32Array(n + 1), score: new Float32Array(n + 1) }));
    const events = [];
    const put = (j, k) => { const c = cars[j], r = rec[j]; r.x[k] = c.x; r.y[k] = c.y; r.hx[k] = c.hx; r.hy[k] = c.hy; r.v[k] = c.v; r.score[k] = c.score; };
    cars.forEach((_, j) => put(j, 0));
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < cars.length; j++) step(cars[j], genomes[j], world, k * S.DT, mode, (type, d) => events.push({ k: k + 1, t: (k + 1) * S.DT, car: j, type, ...d }));
      cars.forEach((_, j) => put(j, k + 1));
    }
    return { cars, rec, events, steps: n };
  };

  // ---------- l'algorithme génétique (le même que « AI learns to jump ») ----------
  S.rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (rnd) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  const Q = 256;
  const quant = (x) => Math.round(Math.max(-8, Math.min(8, x)) * Q) / Q;
  S.GA = { pop: 100, elite: 4, tour: 3, cross: 0.5, pm: 0.1, sigma: 0.4, reset: 0.01 };
  S.evolve = (gens, seed, mode, onGen, opt = {}) => {
    const P = { ...S.GA, ...opt }, rnd = S.rng(seed);
    let pop = Array.from({ length: P.pop }, () => Array.from({ length: S.NGENES }, () => quant(gauss(rnd))));
    for (let g = 0; g < gens; g++) {
      const res = S.runGeneration(pop, mode);
      if (onGen && onGen(g, pop, res) === false) break;
      const order = pop.map((_, i) => i).sort((a, b) => res.fitness[b] - res.fitness[a] || a - b);
      const pick = () => {
        let best = Math.floor(rnd() * P.pop);
        for (let t = 1; t < P.tour; t++) { const c = Math.floor(rnd() * P.pop); if (res.fitness[c] > res.fitness[best]) best = c; }
        return pop[best];
      };
      const next = order.slice(0, P.elite).map((i) => pop[i].slice());
      while (next.length < P.pop) {
        const A = pick(), B = pick();
        const child = new Array(S.NGENES);
        const mix = rnd() < P.cross;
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

  root.RACE = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
