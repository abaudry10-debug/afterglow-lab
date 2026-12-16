// La scène, construite en code au chargement : aucun fichier 3D, aucune texture, aucune image.
// Un lac au coucher du soleil, un temple en ruine sur une île, des cyprès, des montagnes, de l'herbe, et Pixel sur son rocher.
// Sortie : un grand maillage (sommets entrelacés + indices) et les brins d'herbe (instances).
// Sommet : position (3), normale (3), couleur (3), matériau (1), vent (1) = 11 flottants.
(function () {
  // ---------- bruit ----------
  function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const fade = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = fade(xf), v = fade(yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm(x, y, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
  function ridged(x, y, o = 6) { let s = 0, a = 0.5, f = 1, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(vnoise(x * f, y * f)); n *= n * w; w = Math.min(1, n * 1.6); s += a * n; f *= 2.07; a *= 0.5; } return s; }
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const smax = (a, b, k) => { const h = clamp(0.5 + 0.5 * (a - b) / k); return mix(b, a, h) + k * h * (1 - h); };

  // ---------- le relief ----------
  const ISLAND = { x: 3, z: -34, r: 15 };
  const TEMPLE = { x: 3.5, y: 3.4, z: -34 };
  function terrainH(x, z) {
    let h = -3.4 + 0.6 * fbm(x * 0.05, z * 0.05, 3);
    // la rive où l'on se tient
    const s = 7 + 4 * fbm(x * 0.035, 3.7, 3) + 0.0025 * x * x;
    const near = (z - s) * 0.22 + 0.5 * fbm(x * 0.09, z * 0.09, 4);
    h = smax(h, Math.min(near, 1.6 + (z - s) * 0.03 + 0.45 * fbm(x * 0.07, z * 0.07, 4)), 1.2);
    // l'île du temple : un plateau aux bords rocheux
    const dx = x - ISLAND.x, dz = (z - ISLAND.z) * 1.15, d = Math.hypot(dx, dz) / (ISLAND.r * (1 + 0.18 * fbm(Math.atan2(dz, dx) * 1.3, 4.1, 3)));
    const isl = 3.4 - 9 * Math.pow(Math.max(0, d - 0.55), 1.6) + (d > 0.62 ? 0.8 * fbm(x * 0.4, z * 0.4, 3) : 0.05 * fbm(x * 0.8, z * 0.8, 2));
    h = smax(h, isl, 0.8);
    // les rives de gauche et de droite, et la rive du fond
    const lx = -32 - 9 * fbm(z * 0.02, 1.3, 3) - x;
    h = smax(h, lx * 0.34 + 5 * fbm(x * 0.03, z * 0.03, 5) - 1, 3);
    const rx = x - (44 + 10 * fbm(z * 0.02, 8.1, 3));
    h = smax(h, rx * 0.3 + 4 * fbm(x * 0.035, z * 0.035, 5) - 1, 3);
    const fz = -(z + 165 + 18 * fbm(x * 0.012, 2.2, 3));
    const low = 1 - 0.85 * Math.exp(-Math.pow((x - 30) / 55, 2));
    h = smax(h, (fz * 0.22 + 14 * fbm(x * 0.012, z * 0.012, 5) * sstep(0, 40, fz)) * low - 1, 4);
    return h;
  }
  function mountainH(x, z) {
    const d = -z - 380;
    const r = ridged(x * 0.0032, z * 0.0032, 7);
    const ridge = 1 - Math.abs(x) / 1400, gap = 1 - 0.93 * Math.exp(-Math.pow((x - 45) / 150, 2));
    return -30 + sstep(0, 220, d) * (30 + 360 * r * r * (0.6 + 0.4 * ridge) * gap) + 30 * fbm(x * 0.004, z * 0.004, 3);
  }

  // ---------- le maillage ----------
  const V = [], I = [];
  let nv = 0;
  function vert(p, n, c, mat, wind = 0) { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], mat, wind); return nv++; }
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  // une grille (u, v) → position ; normales lissées
  function grid(nu, nvv, P, C, mat, wind = 0, closeU = false, flip = false) {
    const base = nv, pts = [];
    for (let j = 0; j <= nvv; j++) for (let i = 0; i <= nu; i++) pts.push(P(i / nu, j / nvv));
    const N = pts.map(() => [0, 0, 0]);
    const W = nu + 1;
    const tri = [];
    for (let j = 0; j < nvv; j++) for (let i = 0; i < nu; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      tri.push([a, c, b], [b, c, d]);
    }
    for (const [a, b, c] of tri) { const n = flip ? cross(sub(pts[b], pts[a]), sub(pts[c], pts[a])) : cross(sub(pts[c], pts[a]), sub(pts[b], pts[a])); for (const k of [a, b, c]) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; } }
    if (closeU) for (let j = 0; j <= nvv; j++) { const a = j * W, b = j * W + nu; const s = [N[a][0] + N[b][0], N[a][1] + N[b][1], N[a][2] + N[b][2]]; N[a] = s; N[b] = s.slice(); }
    for (let k = 0; k < pts.length; k++) { const n = norm(N[k]); const u = (k % W) / nu, v = Math.floor(k / W) / nvv; vert(pts[k], n[1] < -2 ? n : n, C(pts[k], n, u, v), mat, typeof wind === 'function' ? wind(pts[k], u, v) : wind); }
    for (const [a, b, c] of tri) I.push(base + a, base + b, base + c);
  }
  // un pavé, faces plates ; xf : transformation du point
  function box(x0, y0, z0, x1, y1, z1, col, mat, xf = (p) => p) {
    const F = [
      [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]],
      [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
      [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]],
      [[0, -1, 0], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]]],
      [[0, 0, 1], [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]]],
      [[0, 0, -1], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]],
    ];
    for (const [n0, q] of F) {
      const p = q.map(xf), n = norm(sub(xf(n0.map((v, i) => v + [x0, y0, z0][i])), xf([x0, y0, z0])));
      const nn = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      const b = nv; for (const pp of p) vert(pp, nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] > 0 ? nn : nn, col, mat);
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  // un solide de révolution : rayon r(θ, v) le long de la hauteur, axe (ax, ay, az) → direction dir
  function lathe(cx, cy, cz, h, segs, rings, R, col, mat, opt = {}) {
    const tilt = opt.tilt ?? null; // [dx, dy, dz] axe
    const ax = tilt ? norm(tilt) : [0, 1, 0];
    const t1 = norm(Math.abs(ax[1]) > 0.9 ? cross(ax, [1, 0, 0]) : cross(ax, [0, 1, 0])), t2 = cross(ax, t1);
    grid(segs, rings, (u, v) => {
      const th = u * Math.PI * 2, r = R(th, v), y = (opt.top ? opt.top(th, v) : v * h);
      return [cx + ax[0] * y + (t1[0] * Math.cos(th) + t2[0] * Math.sin(th)) * r, cy + ax[1] * y + (t1[1] * Math.cos(th) + t2[1] * Math.sin(th)) * r, cz + ax[2] * y + (t1[2] * Math.cos(th) + t2[2] * Math.sin(th)) * r];
    }, typeof col === 'function' ? col : () => col, mat, opt.wind ?? 0, true);
  }
  // une boule cabossée (rochers, feuillages)
  function blob(cx, cy, cz, sx, sy, sz, nu, nvv, disp, col, mat, wind = 0) {
    grid(nu, nvv, (u, v) => {
      const th = u * Math.PI * 2, ph = v * Math.PI;
      const d = [Math.sin(ph) * Math.cos(th), -Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const k = 1 + disp(d, u, v);
      return [cx + d[0] * sx * k, cy + d[1] * sy * k, cz + d[2] * sz * k];
    }, typeof col === 'function' ? col : () => col, mat, wind, true, true);
  }

  // matériaux (les couleurs fines sont calculées dans le shader à partir de la position)
  const MAT = { TERRAIN: 0, MARBLE: 1, LEAF: 2, BARK: 3, ROCK: 4, DOG: 5, GLOW: 6, MOUNTAIN: 7, GRASS: 8, WATER: 9 };

  // 1. le terrain proche : plus de lignes près de la caméra
  const X0 = -150, X1 = 150, Z0 = 46, Z1 = -330;
  grid(430, 540, (u, v) => { const x = mix(X0, X1, u), z = Z0 + (Z1 - Z0) * Math.pow(v, 1.75); return [x, terrainH(x, z), z]; }, () => [0.5, 0.5, 0.5], MAT.TERRAIN);
  // 2. les montagnes du fond
  grid(320, 130, (u, v) => { const x = mix(-1500, 1500, u), z = -300 - 1000 * Math.pow(v, 1.2); return [x, mountainH(x, z), z]; }, () => [0.5, 0.5, 0.5], MAT.MOUNTAIN);

  // 3. le temple
  const T = TEMPLE, stoneCol = [0.86, 0.79, 0.66];
  for (let s = 0; s < 3; s++) { const e = 1.0 - s * 0.45; box(T.x - 8.4 - e, T.y - 1.1 + s * 0.36, T.z - 5.4 - e, T.x + 8.4 + e, T.y - 0.74 + s * 0.36, T.z + 5.4 + e, stoneCol, MAT.MARBLE); }
  const floorY = T.y - 0.02;
  const colR = 0.5, colH = 6.4;
  const cols = [];
  for (let i = 0; i < 6; i++) { cols.push([T.x - 7 + i * 2.8, T.z + 4.2]); cols.push([T.x - 7 + i * 2.8, T.z - 4.2]); }
  for (const z of [-1.4, 1.4]) { cols.push([T.x - 7, T.z + z]); cols.push([T.x + 7, T.z + z]); }
  // hauteur de chaque colonne : certaines sont brisées
  const broken = { 1: 0.45, 4: 0.7, 7: 0.25, 9: 0.55, 10: 0.0, 13: 0.3, 15: 0.62 };
  cols.forEach(([x, z], k) => {
    const f = broken[k] ?? 1;
    if (f === 0) return;
    const h = colH * f, whole = f === 1;
    const jag = (th) => (whole ? 0 : 0.35 * vnoise(Math.cos(th) * 2 + k * 7, Math.sin(th) * 2) + 0.2 * vnoise(Math.cos(th) * 6 + k, Math.sin(th) * 6 - k));
    lathe(x, floorY, z, h, 48, 14, (th, v) => (colR * (1 - 0.12 * v)) * (1 - 0.045 * Math.pow(Math.abs(Math.sin(th * 10)), 0.6)), stoneCol, MAT.MARBLE,
      { top: (th, v) => v * h + (v === 1 ? jag(th) : 0) });
    lathe(x, floorY - 0.02, z, 0.28, 24, 2, (th, v) => colR * 1.22 - v * 0.12, stoneCol, MAT.MARBLE);
    if (whole) {
      lathe(x, floorY + h, z, 0.32, 24, 3, (th, v) => colR * (0.9 + 0.45 * Math.sin(v * 1.4)), stoneCol, MAT.MARBLE);
      box(x - 0.72, floorY + h + 0.32, z - 0.72, x + 0.72, floorY + h + 0.58, z + 0.72, stoneCol, MAT.MARBLE);
    }
  });
  // l'architrave : seulement au-dessus des colonnes entières de la façade avant et du côté droit
  const top = floorY + colH + 0.58;
  box(T.x + 0.95, top, T.z + 3.55, T.x + 7.75, top + 0.9, T.z + 4.85, stoneCol, MAT.MARBLE);
  box(T.x + 0.95, top + 0.9, T.z + 3.45, T.x + 7.75, top + 1.15, T.z + 4.95, stoneCol, MAT.MARBLE);
  box(T.x - 7.7, top, T.z - 4.85, T.x - 3.25, top + 0.9, T.z - 3.55, stoneCol, MAT.MARBLE);
  box(T.x + 6.4, top, T.z - 4.85, T.x + 7.6, top + 0.9, T.z + 4.85, stoneCol, MAT.MARBLE);
  // un bloc de l'architrave tombé, en biais
  const rotXf = (cx, cy, cz, a, b) => (p) => { let x = p[0] - cx, y = p[1] - cy, z = p[2] - cz; let x2 = x * Math.cos(a) - y * Math.sin(a), y2 = x * Math.sin(a) + y * Math.cos(a); let x3 = x2 * Math.cos(b) - z * Math.sin(b), z3 = x2 * Math.sin(b) + z * Math.cos(b); return [x3 + cx, y2 + cy, z3 + cz]; };
  box(T.x - 3.6, floorY, T.z + 5.6, T.x - 0.4, floorY + 0.9, T.z + 6.9, stoneCol, MAT.MARBLE, rotXf(T.x - 2, floorY, T.z + 6.2, 0.18, 0.35));
  // tambours de colonnes tombés (l'un roule jusque dans l'eau)
  for (const [x, y, z, a, len] of [[T.x - 10.5, T.y - 1.0, T.z + 3, 0.5, 1.6], [T.x - 12.8, T.y - 2.2, T.z + 7.5, 1.1, 1.3], [T.x + 9.5, T.y - 0.9, T.z + 6.5, -0.3, 1.5], [T.x - 1, T.y - 0.75, T.z + 1, 0.2, 1.2]]) {
    lathe(x, y + colR * 0.9, z, len, 40, 3, (th) => colR * 0.95 * (1 - 0.045 * Math.pow(Math.abs(Math.sin(th * 10)), 0.6)), stoneCol, MAT.MARBLE, { tilt: [Math.cos(a), 0.02, Math.sin(a)] });
  }
  // la cella : murets en blocs
  for (let i = 0; i < 9; i++) {
    const x = T.x - 4.2 + i * 1.05, rows = Math.max(0, Math.round(3 - Math.abs(i - 2) * 0.7 + (i > 5 ? -1 : 0)));
    for (let r = 0; r < rows; r++) { const o = (r % 2) * 0.5; box(x + o, floorY + r * 0.55, T.z - 2.3, x + o + 1.0, floorY + r * 0.55 + 0.52, T.z - 1.5, stoneCol, MAT.MARBLE); }
  }

  // 4. les rochers
  function rock(x, z, s, sy = 0.7, sink = 0.35) {
    const y = terrainH(x, z) - s * sy * sink, o = rnd() * 100;
    blob(x, y, z, s, s * sy, s * (0.8 + rnd() * 0.4), 26, 16, (d) => { const f = Math.round(vnoise(d[0] * 1.6 + o, d[2] * 1.6 + d[1] * 1.3) * 4) / 4; return 0.28 * f + 0.1 * vnoise(d[0] * 5 + o, d[1] * 5 - d[2] * 3) + 0.04 * vnoise(d[0] * 13 - o, d[1] * 13 + d[2] * 7) - 0.3 * Math.max(0, d[1] - 0.5); }, [0.5, 0.5, 0.5], MAT.ROCK);
  }
  for (let k = 0; k < 22; k++) { const a = rnd() * Math.PI * 2; const r = ISLAND.r * (0.75 + rnd() * 0.3); rock(ISLAND.x + Math.cos(a) * r, ISLAND.z + Math.sin(a) * r / 1.15, 1.2 + rnd() * 2.2, 0.45 + rnd() * 0.2); }
  for (let k = 0; k < 40; k++) { const x = -40 + rnd() * 90, z = 4 + rnd() * 9; if (terrainH(x, z) > -2.5 && terrainH(x, z) < 1) rock(x, z, 0.5 + rnd() * 1.4); }
  // le rocher de Pixel
  const DOGROCK = { x: 3.2, z: 17.6 };
  blob(DOGROCK.x, terrainH(DOGROCK.x, DOGROCK.z) - 0.35, DOGROCK.z, 1.35, 0.95, 1.1, 40, 26, (d) => 0.16 * vnoise(d[0] * 2.5 + 3, d[2] * 2.5 + d[1] * 2) + 0.05 * vnoise(d[0] * 9, d[1] * 9 + d[2] * 4) - 0.4 * Math.max(0, d[1] - 0.55), [0.5, 0.5, 0.5], MAT.ROCK);
  blob(DOGROCK.x + 1.8, terrainH(DOGROCK.x + 1.8, DOGROCK.z + 0.8) - 0.2, DOGROCK.z + 0.8, 0.8, 0.5, 0.7, 26, 16, (d) => 0.2 * vnoise(d[0] * 3 + 9, d[2] * 3 + d[1] * 2), [0.5, 0.5, 0.5], MAT.ROCK);

  // 5. les arbres
  const leafCols = [[0.13, 0.2, 0.08], [0.16, 0.24, 0.09], [0.1, 0.17, 0.08], [0.19, 0.25, 0.1]];
  function cypress(x, z, h, w = 1) {
    const y = terrainH(x, z) - 0.2, o = rnd() * 50, lc = leafCols[(rnd() * 4) | 0];
    lathe(x, y, z, h * 0.12, 8, 2, () => 0.16 * w, [0.3, 0.22, 0.16], MAT.BARK);
    lathe(x, y + h * 0.08, z, h, 16, 22, (th, v) => w * h * 0.105 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.02)), 0.8) * (1 - 0.35 * v) * (1 + 0.25 * vnoise(Math.cos(th) * 1.5 + o, v * 9) + 0.12 * vnoise(Math.cos(th) * 4 - o, v * 22)) + 0.02, lc, MAT.LEAF, { wind: (p, u, v) => v * v * 0.5 });
  }
  function pine(x, z, h, s = 1) {
    const y = terrainH(x, z) - 0.2, o = rnd() * 50, lean = (rnd() - 0.5) * 0.3;
    lathe(x, y, z, h, 10, 8, (th, v) => 0.24 * s * (1 - 0.5 * v), [0.33, 0.24, 0.18], MAT.BARK, { tilt: [lean, 1, 0.1] });
    const tx = x + lean * h, tz = z + 0.1 * h;
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + o, r = k === 0 ? 0 : 2.6 * s * Math.sqrt(k / 9);
      const sz = (1.35 - 0.25 * Math.sqrt(k / 9)) * s;
      blob(tx + Math.cos(a) * r, y + h + 0.5 * s - r * 0.18 + (rnd() - 0.5) * 0.3 * s, tz + Math.sin(a) * r, sz * 1.25, sz * 0.62, sz * 1.25, 16, 9, (d) => 0.32 * vnoise(d[0] * 3 + o + k, d[2] * 3 + d[1]) + 0.14 * vnoise(d[0] * 9 + k, d[2] * 9 - o) - 0.3 * Math.max(0, -d[1] - 0.2), leafCols[(k + 1) % 4], MAT.LEAF, 0.6);
    }
  }
  function oak(x, z, h, s = 1) {
    const y = terrainH(x, z) - 0.2, o = rnd() * 50;
    lathe(x, y, z, h * 0.55, 8, 4, (th, v) => 0.3 * s * (1 - 0.4 * v), [0.3, 0.23, 0.17], MAT.BARK);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + o, r = k === 0 ? 0 : 1.7 * s;
      const sz = (k === 0 ? 2.3 : 1.6) * s;
      blob(x + Math.cos(a) * r, y + h * 0.62 + (k === 0 ? 1.0 * s : (rnd() - 0.2) * 1.2 * s), z + Math.sin(a) * r, sz, sz * 0.85, sz, 16, 10, (d) => 0.28 * vnoise(d[0] * 3 + o + k, d[2] * 3 + d[1] * 2) + 0.12 * vnoise(d[0] * 8 + k, d[2] * 8 - d[1] * 5), leafCols[(k + 2) % 4], MAT.LEAF, 0.5);
    }
  }
  function bush(x, z, s) {
    const y = terrainH(x, z), o = rnd() * 50;
    blob(x, y + s * 0.3, z, s * 1.3, s * 0.8, s * 1.2, 18, 10, (d) => 0.3 * vnoise(d[0] * 3 + o, d[2] * 3 + d[1] * 2) + 0.15 * vnoise(d[0] * 7 + o, d[2] * 7 - d[1] * 5), leafCols[(rnd() * 4) | 0], MAT.LEAF, 0.3);
  }
  // sur l'île
  cypress(ISLAND.x - 10.5, ISLAND.z - 4.5, 12.5); cypress(ISLAND.x - 12.2, ISLAND.z - 1.5, 10); cypress(ISLAND.x + 12.4, ISLAND.z - 5, 13.5, 1.1); cypress(ISLAND.x + 10.8, ISLAND.z - 8, 9.5);
  pine(ISLAND.x - 6, ISLAND.z - 9.5, 8.5, 1.2);
  for (let k = 0; k < 10; k++) { const a = rnd() * Math.PI * 2, r = ISLAND.r * (0.55 + rnd() * 0.25); bush(ISLAND.x + Math.cos(a) * r, ISLAND.z + Math.sin(a) * r / 1.15, 0.7 + rnd() * 0.8); }
  // la forêt des rives
  for (let k = 0; k < 900; k++) {
    const x = -150 + rnd() * 300, z = -320 + rnd() * 330, h = terrainH(x, z);
    if (h < 1.2 || (Math.abs(x - ISLAND.x) < 22 && Math.abs(z - ISLAND.z) < 20) || (z > 0 && x > -30 && x < 30)) continue;
    if (z < -60 && rnd() < 0.35) continue;
    if (z < -90 && Math.abs(x - 30) < 50 + rnd() * 25) continue;
    const d = Math.hypot(x - 4, z - 26), sc = 1 + d * 0.004;
    const r = rnd();
    if (r < 0.55) cypress(x, z, (8 + rnd() * 7) * sc, 1 + rnd() * 0.2); else if (r < 0.62) pine(x, z, (6 + rnd() * 3) * sc, sc); else if (r < 0.85) oak(x, z, (5 + rnd() * 3) * sc, sc * (0.9 + rnd() * 0.3)); else bush(x, z, (1.5 + rnd() * 2) * sc);
  }
  // quelques buissons sur la rive proche, hors du chemin de la caméra
  for (const [x, z, s] of [[-9, 12, 1.4], [-13, 17, 1.8], [-6.5, 9.5, 0.9], [15, 12, 1.5], [19, 16, 2], [12.5, 9, 0.9]]) bush(x, z, s);
  cypress(-17, 21, 11); cypress(-20.5, 17.5, 13); pine(23, 22, 7.5, 1.1);

  // 6. Pixel, en voxels : son vrai sprite (16 × 16), chaque pixel devient un petit cube
  const DOG = window.PIXEL_DOG;
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const vs = 0.05, dogY = terrainH(DOGROCK.x, DOGROCK.z) - 0.35 + 0.95 * 0.9;
  const heading = -2.75; // le museau vers le lac et le soleil
  const dogXf = (p) => { const x = p[0], z = p[2]; return [DOGROCK.x - 0.1 + x * Math.cos(heading) - z * Math.sin(heading), dogY + p[1], DOGROCK.z + x * Math.sin(heading) + z * Math.cos(heading)]; };
  DOG.rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const col = hex(ch === 'a' ? '#2a2d3a' : DOG.pal[ch]);
      const y = (13 - r) * vs, x = (c - 8) * vs;
      // l'épaisseur dépend de la partie : corps large, oreilles et pattes fines
      let d = 3;
      if (r >= 7 && r <= 11) d = 4; if (r >= 12) d = 1.5; if (r <= 1) d = 0.7;
      if (r >= 12) { for (const zz of [-2.4, 1.4]) box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, ch === 'f' ? MAT.GLOW : MAT.DOG, dogXf); return; }
      if (ch === 'f') { for (const zz of [-d - 0.15, d - 0.85]) box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, MAT.GLOW, dogXf); }
      box(x, y, -d * vs, x + vs, y + vs, d * vs, col, MAT.DOG, dogXf);
    });
  });

  // 7. l'herbe et les fleurs : un brin = 5 triangles, posé des milliers de fois (instances)
  const blade = { v: [], i: [] };
  const SEG = 3;
  for (let s = 0; s <= SEG; s++) { const v = s / SEG, w = 1 - v * 0.85; if (s < SEG) blade.v.push(-0.5 * w, v, 0.5 * w, v); else blade.v.push(0, 1); }
  for (let s = 0; s < SEG - 1; s++) { const a = s * 2; blade.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  { const a = (SEG - 1) * 2; blade.i.push(a, a + 1, a + 2); }
  const grass = [];
  let nGrass = 0;
  for (let k = 0; k < 260000 && nGrass < 150000; k++) {
    const x = -26 + rnd() * 54, z = 5 + Math.pow(rnd(), 0.8) * 24;
    const h = terrainH(x, z);
    if (h < 0.15) continue;
    const near = Math.hypot(x - 4, z - 26);
    if (near > 16 && rnd() < 0.45) continue;
    if (Math.hypot(x - DOGROCK.x, (z - DOGROCK.z) * 1.1) < 1.35) continue;
    const patch = 0.5 + 0.5 * fbm(x * 0.15, z * 0.15, 3);
    const tall = (0.14 + rnd() * 0.3) * (0.55 + patch * 0.8);
    grass.push(x, h - 0.03, z, rnd() * Math.PI * 2, tall, 0.035 + rnd() * 0.03, (rnd() - 0.3) * 0.5, patch * 0.7 + rnd() * 0.3);
    nGrass++;
  }
  // fleurs : un petit losange coloré au bout d'une tige
  const flowers = [];
  for (let k = 0; k < 5000; k++) {
    const x = -24 + rnd() * 50, z = 6 + rnd() * 22, h = terrainH(x, z);
    if (h < 0.3 || fbm(x * 0.2 + 9, z * 0.2, 2) < 0.05) continue;
    flowers.push(x, h - 0.03, z, rnd() * Math.PI * 2, 0.25 + rnd() * 0.3, 0.06, (rnd() - 0.3) * 0.3, rnd() < 0.55 ? 2 + rnd() * 0.5 : 3 + rnd() * 0.5);
  }

  const verts = new Float32Array(V), idx = new Uint32Array(I);
  window.SCENE = {
    verts, idx, MAT, terrainH, TEMPLE, ISLAND, DOGROCK,
    blade: { v: new Float32Array(blade.v), i: new Uint16Array(blade.i), n: blade.i.length / 3 },
    grass: new Float32Array(grass), nGrass, flowers: new Float32Array(flowers), nFlowers: flowers.length / 8,
    triangles: idx.length / 3 + nGrass * (blade.i.length / 3) + (flowers.length / 8) * (blade.i.length / 3),
  };
})();
