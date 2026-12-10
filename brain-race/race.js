// La course : un parcours en zigzag, des obstacles qui bougent, quatre « cerveaux » qui pilotent une bille.
// Tout est déterministe (pas de hasard non contrôlé) : l'image, le son et l'entraînement retombent pareil.
const GENE = 0.2, DT = 1 / 120, R = 14, THRUST = 950, DAMP = 1.7, TMAX = 16;
const BOX = { x0: 70, y0: 330, x1: 1010, y1: 1430 };
const START = [540, 1385], FINISH_Y = 420;
const WALLS = [ // [x0, y0, x1, y1]
  [70, 1168, 760, 1192], [320, 948, 1010, 972], [70, 728, 760, 752], [320, 508, 1010, 532],
];
// obstacles mobiles (fonctions du temps) : une barre qui tourne, un bloc qui glisse, une seconde barre
const BARS = [
  { cx: 195, cy: 960, len: 118, w: 2.4, ph: 0 },
  { cx: 885, cy: 520, len: 118, w: -2.1, ph: 1 },
];
const SLIDERS = [{ y: 740, x0: 770, x1: 1000, w: 80, h: 24, period: 2.2 }];
function sliderX(s, t) { const u = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / s.period); return s.x0 + (s.x1 - s.x0 - s.w) * u; }
function barEnds(b, t) { const a = b.ph + b.w * t, dx = Math.cos(a) * b.len, dy = Math.sin(a) * b.len; return [b.cx - dx, b.cy - dy, b.cx + dx, b.cy + dy]; }
function rng(s) { return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- la carte en cases (20 px) : distance à l'arrivée, et le chemin le plus court (A*) ----------
const GC = 20, GW = Math.ceil(1080 / GC), GH = Math.ceil(1920 / GC);
function blockedCell(cx, cy, pad) {
  const x = cx * GC + GC / 2, y = cy * GC + GC / 2;
  if (x < BOX.x0 + pad || x > BOX.x1 - pad || y < BOX.y0 + pad || y > BOX.y1 - pad) return true;
  return WALLS.some(([a, b, c, d]) => x > a - pad && x < c + pad && y > b - pad && y < d + pad);
}
const DIST = (() => {
  const d = new Float32Array(GW * GH).fill(Infinity), q = [];
  for (let cx = 0; cx < GW; cx++) for (let cy = 0; cy < GH; cy++) if (cy * GC + GC / 2 < FINISH_Y && !blockedCell(cx, cy, R)) (d[cy * GW + cx] = 0), q.push(cy * GW + cx);
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % GW, y = (i / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy, j = Y * GW + X;
      if (X < 0 || Y < 0 || X >= GW || Y >= GH || d[j] !== Infinity || blockedCell(X, Y, R + 4)) continue;
      d[j] = d[i] + 1; q.push(j);
    }
  }
  return d;
})();
function distAt(x, y) { const i = Math.floor(y / GC) * GW + Math.floor(x / GC); const v = DIST[i]; return v === undefined || v === Infinity ? 999 : v; }
function astarPath() {
  const S = Math.floor(START[1] / GC) * GW + Math.floor(START[0] / GC);
  const h = (i) => Math.max(0, ((i / GW) | 0) - Math.floor(FINISH_Y / GC) + 1);
  const g = new Map([[S, 0]]), par = new Map([[S, -1]]), open = [[S, h(S)]], done = new Set();
  let end = -1;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][1] < open[bi][1]) bi = k;
    const [i] = open.splice(bi, 1)[0];
    if (done.has(i)) continue; done.add(i);
    if ((((i / GW) | 0) * GC + GC / 2) < FINISH_Y) { end = i; break; }
    const x = i % GW, y = (i / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const X = x + dx, Y = y + dy, j = Y * GW + X;
      if (blockedCell(X, Y, R + 10) || done.has(j)) continue;
      const ng = g.get(i) + Math.hypot(dx, dy);
      if (!g.has(j) || ng < g.get(j)) { g.set(j, ng); par.set(j, i); open.push([j, ng + h(j)]); }
    }
  }
  const path = [];
  for (let i = end; i !== -1; i = par.get(i)) path.unshift([(i % GW) * GC + GC / 2, ((i / GW) | 0) * GC + GC / 2]);
  return path;
}
const APATH = astarPath();

// ---------- la physique ----------
function collide(b, t) {
  // bords
  if (b.x < BOX.x0 + R) (b.x = BOX.x0 + R), (b.vx = Math.abs(b.vx) * 0.5);
  if (b.x > BOX.x1 - R) (b.x = BOX.x1 - R), (b.vx = -Math.abs(b.vx) * 0.5);
  if (b.y > BOX.y1 - R) (b.y = BOX.y1 - R), (b.vy = -Math.abs(b.vy) * 0.5);
  if (b.y < BOX.y0 + R) (b.y = BOX.y0 + R), (b.vy = Math.abs(b.vy) * 0.5);
  const rects = WALLS.concat(SLIDERS.map((s) => { const x = sliderX(s, t); return [x, s.y - s.h / 2, x + s.w, s.y + s.h / 2, s]; }));
  for (const [a, c, e, f, s] of rects) {
    const px = Math.max(a, Math.min(e, b.x)), py = Math.max(c, Math.min(f, b.y)), dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d < R && d > 1e-6) {
      const nx = dx / d, ny = dy / d; b.x = px + nx * R; b.y = py + ny * R;
      let svx = 0; if (s) svx = (sliderX(s, t + 0.001) - sliderX(s, t)) / 0.001;
      const vn = (b.vx - svx) * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; b.hit = t; }
      if (s) { b.vx += nx * Math.abs(svx) * 0.8; b.hit = t; }
    }
  }
  for (const bar of BARS) {
    const [x0, y0, x1, y1] = barEnds(bar, t), ex = x1 - x0, ey = y1 - y0, L2 = ex * ex + ey * ey;
    const u = Math.max(0, Math.min(1, ((b.x - x0) * ex + (b.y - y0) * ey) / L2)), px = x0 + ex * u, py = y0 + ey * u;
    const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), rr = R + 7;
    if (d < rr && d > 1e-6) {
      const nx = dx / d, ny = dy / d; b.x = px + nx * rr; b.y = py + ny * rr;
      // vitesse de la barre au point touché
      const rx = px - bar.cx, ry = py - bar.cy, bvx = -bar.w * ry, bvy = bar.w * rx;
      const vn = (b.vx - bvx) * nx + (b.vy - bvy) * ny;
      if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; b.hit = t; }
    }
  }
}
function stepBall(b, ang, t) {
  if (b.done) return;
  if (ang != null) { b.vx += Math.cos(ang) * THRUST * DT; b.vy += Math.sin(ang) * THRUST * DT; }
  b.vx *= 1 - DAMP * DT; b.vy *= 1 - DAMP * DT;
  b.x += b.vx * DT; b.y += b.vy * DT;
  collide(b, t);
  if (b.y < FINISH_Y) { b.done = t; }
}
const newBall = () => ({ x: START[0], y: START[1], vx: 0, vy: 0, done: 0, hit: -9 });

// ---------- les cerveaux ----------
const BRAINS = {
  random: () => { const r = rng(7); let a = -Math.PI / 2, next = 0; return (b, t) => { if (t >= next) { a = r() * Math.PI * 2; next = t + 0.35; } return a; }; },
  greedy: () => (b) => Math.atan2(FINISH_Y - 40 - b.y, 540 - b.x), // tout droit vers l'arrivée
  astar: () => { let k = 0; return (b) => {
      // le point du chemin le plus avancé qu'on peut viser (2 cases plus loin que le plus proche)
      let best = k, bd = Infinity;
      for (let j = k; j < Math.min(APATH.length, k + 30); j++) { const d = Math.hypot(APATH[j][0] - b.x, APATH[j][1] - b.y); if (d < bd) (bd = d), (best = j); }
      k = best; const [tx, ty] = APATH[Math.min(APATH.length - 1, k + 3)];
      return Math.atan2(ty - b.y, tx - b.x);
    }; },
  genome: (g) => (b, t) => g[Math.min(g.length - 1, Math.floor(t / GENE))],
};
function run(brain, tmax = TMAX, trace = null) {
  const b = newBall(); b.best = 999; b.bestT = 0;
  for (let n = 0, t = 0; t < tmax && !b.done; n++, t = n * DT) {
    stepBall(b, brain(b, t), t);
    if (n % 6 === 0) { const d = distAt(b.x, b.y); if (d < b.best) (b.best = d), (b.bestT = t); }
    if (trace && n % 4 === 0) trace.push([b.x, b.y, b.hit === t ? 1 : 0]);
  }
  return b;
}
// ---------- l'apprentissage : un algorithme génétique ----------
// chaque individu = une suite de directions (une toutes les 0,1 s) ; on garde les meilleurs, on mélange, on mute
function fitness(b) { return b.done ? 2000 + (TMAX - b.done) * 100 : -b.best * 10 - b.bestT; }
function evolve(gens = 60, pop = 70, seed = 3, onGen) {
  const r = rng(seed), N = Math.ceil(TMAX / GENE);
  let P = Array.from({ length: pop }, () => Array.from({ length: N }, () => r() * Math.PI * 2));
  const hist = [];
  for (let g = 0; g < gens; g++) {
    const scored = P.map((gen) => { const b = run(BRAINS.genome(gen)); return { gen, b, f: fitness(b) }; }).sort((a, b) => b.f - a.f);
    hist.push({ best: scored[0].f, done: scored.filter((s) => s.b.done).length, time: scored[0].b.done });
    onGen?.(g, scored);
    const elite = scored.slice(0, Math.max(2, pop / 7 | 0)).map((s) => s.gen);
    const next = elite.map((e) => e.slice());
    while (next.length < pop) {
      const a = elite[Math.floor(r() * elite.length)], c = elite[Math.floor(r() * elite.length)], cut = Math.floor(r() * N);
      const child = a.slice(0, cut).concat(c.slice(cut));
      const fine = r() < 0.5; // la moitié des enfants : de petites retouches ; l'autre : de grands sauts
      for (let i = 0; i < N; i++) if (r() < (fine ? 0.15 : 0.08)) child[i] += (r() - 0.5) * (fine ? 0.6 : 3);
      next.push(child);
    }
    P = next;
  }
  return { P, hist };
}
if (typeof module !== 'undefined') module.exports = { DT, R, TMAX, BOX, START, FINISH_Y, WALLS, BARS, SLIDERS, sliderX, barEnds, APATH, BRAINS, run, evolve, fitness, distAt, rng };
