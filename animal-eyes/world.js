// La géométrie du clip, construite en code : la vallée et ses champs rayés, la rivière, les érables rouges, les fleurs, le village, les montgolfières, Pixel, les lapins.
// Outils (maillage, bruit, surfaces de révolution), érable (ancien cerisier) et Pixel repris de hold-b/world.js et every-jump/world.js.
// Sommet : position (3), normale (3), couleur (3), matière (1), ombre interne (1) = 11 flottants.
(function () {
  const P = window.PLAN, { clamp, sm } = P, TAU = Math.PI * 2;
  const M = { PLAIN: 0, GROUND: 2, LEAF: 4, BARK: 5, DOG: 6, GLOW: 7, NEEDLE: 8, GOLD: 9, CLOTH: 10, BLADE: 11, FLOWER: 12, BALL: 13, FUR: 14 };
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  // bruit
  const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
    const l = (p, q, u) => p + (q - p) * u; return l(l(l(h3(i, j, k), h3(i + 1, j, k), a), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); }
  const fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; z = z * 2.03 + 1.7; a *= 0.5; } return s; };

  function mesh() {
    const V = [], I = [];
    return { V, I, v: (p, n, c, m, ao = 1) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, ao); return V.length / 11 - 1; }, t: (a, b, c) => I.push(a, b, c) };
  }
  const pack = (m) => ({ verts: new Float32Array(m.V), idx: new Uint32Array(m.I) });
  function box(m, a, b, col, mat, top = col, ao = 1) {
    const [x0, y0, z0] = a, [x1, y1, z1] = b;
    const f = (p, q, r, s, n, c) => { const k = [p, q, r, s].map((e) => m.v(e, n, c, mat, ao))[0]; m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); };
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col);
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
    f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], top); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col);
  }
  // calcule des normales lisses pour les sommets [v0, fin[
  function smooth(m, v0, i0) {
    const V = m.V, N = new Float32Array(V.length / 11 * 3 - v0 * 3);
    for (let i = i0; i < m.I.length; i += 3) { const [a, b, c] = [m.I[i], m.I[i + 1], m.I[i + 2]], g = (k) => [V[k * 11], V[k * 11 + 1], V[k * 11 + 2]], A = g(a), B = g(b), C = g(c);
      const n = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]); for (const k of [a, b, c]) for (let j = 0; j < 3; j++) N[(k - v0) * 3 + j] += n[j]; }
    for (let k = v0; k < V.length / 11; k++) { const n = norm([N[(k - v0) * 3], N[(k - v0) * 3 + 1], N[(k - v0) * 3 + 2]]); V[k * 11 + 3] = n[0]; V[k * 11 + 4] = n[1]; V[k * 11 + 5] = n[2]; }
  }
  function lathe(m, c, prof, seg, colf, mat, ao = 1) { // surface de révolution : prof = [[r, y], …]
    const v0 = m.V.length / 11, i0 = m.I.length;
    prof.forEach(([r, y], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; m.v([c[0] + Math.cos(a) * r, c[1] + y, c[2] + Math.sin(a) * r], [0, 1, 0], colf(i / seg, j / (prof.length - 1)), mat, ao); } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
    smooth(m, v0, i0);
  }

  // ---------- la vallée : plate autour de la course, une rivière, des collines, des montagnes ----------
  const WY = -2.6, riverZ = (x) => -62 + 26 * Math.sin(x * 0.017 + 0.8) + 9 * Math.sin(x * 0.041);
  function groundH(x, z) {
    const near = sm((Math.abs(z) - 5) / 30); let h = 0.35 * Math.sin(x * TAU / 60) * (1 - near * 0.5) + near * 2.4 * (fbm(x * 0.022 + 5, 2, z * 0.022, 4) - 0.45);
    const r = Math.abs(z - riverZ(x)); h += (-5.4 - h) * (1 - sm((r - 6) / 13));
    const far = Math.hypot(x - 40, (z + 20) * 1.15), e = Math.max(0, far - 330); if (e > 0) { let q = 0, a = 0.5, f = 0.0042, w = 1; for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(2 * n3(x * f + i * 13.7, i * 5.1, z * f + i * 9.2) - 1); n = n * n * w; q += a * n; w = clamp(n * 1.8); f *= 2.07; a *= 0.5; } h += sm(e / 760) * (18 + 300 * Math.pow(q, 1.35)) + sm(e / 160) * 9 * fbm(x * 0.012, 7, z * 0.012, 3); }
    return h;
  }
  const terrain = {};
  {
    const NA = 760, NR = 330, V = new Float32Array((NA + 1) * NR * 11), I = new Uint32Array(NA * (NR - 1) * 6), cx = -20; let o = 0, q = 0;
    for (let j = 0; j < NR; j++) { const r = j ? 0.8 * Math.pow(3400 / 0.8, Math.pow((j - 1) / (NR - 2), 0.82)) : 0; for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * TAU, x = cx + Math.cos(a) * r, z = Math.sin(a) * r, d = Math.max(0.15, r * 0.010), n = norm([groundH(x - d, z) - groundH(x + d, z), 2 * d, groundH(x, z - d) - groundH(x, z + d)]); V.set([x, groundH(x, z), z, n[0], n[1], n[2], 0, 0, 0, M.GROUND, 1], o); o += 11; } }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    terrain.verts = V; terrain.idx = I;
  }
  const water = mesh(); { const k = [[-900, -260], [900, -260], [900, 160], [-900, 160]].map(([x, z]) => water.v([x, WY, z], [0, 1, 0], [0, 0, 0], 0))[0]; water.t(k, k + 1, k + 2); water.t(k, k + 2, k + 3); }

  // ---------- les champs : un damier de parcelles rayées (coquelicots, lavande, colza, blé, tulipes orange), lu par le sol ----------
  const MAP = { x0: -300, z0: -300, w: 700, n: 1536 };
  const CROPS = ['#d3141c', '#6a4fd0', '#f2c21a', '#d3141c', '#d9a24a', '#f0641a', '#4e8a2c', '#8a5be0', '#e8334a'].map(hex), KG = hex('#4f8a2a');
  function field(x, z) { // → [r, g, b, densité, type]
    const az = Math.abs(z); if (az < 15) return null; const wx = x + 9 * (n3(x * 0.03, 1, z * 0.03) - 0.5), wz = z + 9 * (n3(x * 0.03, 6, z * 0.03) - 0.5);
    const i = Math.floor((wx + 0.25 * wz) / 52), j = Math.floor((wz - 0.12 * wx) / 34), h = h3(i, 5, j), fx = ((wx + 0.25 * wz) / 52 - i) * 52, fz = ((wz - 0.12 * wx) / 34 - j) * 34, edge = Math.min(fx, 52 - fx, fz, 34 - fz);
    if (edge < 1.6 || Math.abs(z - riverZ(x)) < 15 || Math.hypot(x - 40, (z + 20) * 1.15) > 325) return null;
    const c = Math.floor(h * CROPS.length), row = h3(i, 9, j) < 0.5 ? wx + 0.25 * wz : wz - 0.12 * wx, stripe = 0.5 + 0.5 * Math.sin(row * TAU / 2.6); return [CROPS[c], stripe, c];
  }
  { const n = MAP.n, a = new Uint8Array(n * n * 4), s = MAP.w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = MAP.x0 + (i + 0.5) * s, z = MAP.z0 + (j + 0.5) * s, f = field(x, z), k = (j * n + i) * 4; if (!f) continue; const d = 0.55 + 0.45 * f[1]; for (let c = 0; c < 3; c++) a[k + c] = Math.round(255 * Math.sqrt(KG[c] * 0.6 * (1 - d) + f[0][c] * d)); a[k + 3] = 255; } MAP.data = a; }

  // ---------- les arbres : érables rouges, orange et dorés ; sapins au loin ----------
  function maple(leaves, size) {
    const m = mesh(), tips = [], bc = hex('#5a4038');
    const limb = (p, d, len, r, depth) => {
      const segs = 4; let q = p, dir = d; const v0 = m.V.length / 11, side = 7; const i0 = m.I.length;
      for (let s = 0; s <= segs; s++) { const u = s / segs, rr = r * (1 - 0.42 * u), a = norm(cross(dir, [0.3, 0.1, 0.9])), b = cross(dir, a); for (let i = 0; i <= side; i++) { const t = i / side * TAU, n = [0, 1, 2].map((c) => a[c] * Math.cos(t) + b[c] * Math.sin(t)); m.v([q[0] + n[0] * rr, q[1] + n[1] * rr, q[2] + n[2] * rr], n, bc, M.BARK, depth ? 0.7 : 0.55 + 0.4 * u); }
        if (s < segs) { q = q.map((c, k) => c + dir[k] * len / segs); dir = norm([dir[0] + (rnd() - 0.5) * 0.35, dir[1] + (rnd() - 0.4) * 0.22, dir[2] + (rnd() - 0.5) * 0.35]); } }
      for (let s = 0; s < segs; s++) for (let i = 0; i < side; i++) { const a = v0 + s * (side + 1) + i, b = a + side + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
      if (depth >= 1) tips.push([q, 0.30 + 0.12 * depth]); if (depth === 3) return;
      const n = depth === 0 ? 4 : 3; for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.7) / n * TAU, sp = depth === 0 ? 0.85 : 0.8; limb(q, norm([dir[0] * 0.6 + Math.cos(t) * sp, dir[1] * 0.7 + 0.22, dir[2] * 0.6 + Math.sin(t) * sp]), len * (0.62 + 0.14 * rnd()), r * 0.52, depth + 1); }
    };
    limb([0, -0.15, 0], norm([0.12, 1, 0.05]), 1.25, 0.15, 0);
    const C = [0, 2.3, 0];
    for (const [c, R] of tips) for (let i = 0, n = leaves; i < n; i++) {
      const d = norm([rnd() - 0.5, rnd() - 0.42, rnd() - 0.5]), r = R * 1.25 * Math.pow(rnd(), 0.45), p = [c[0] + d[0] * r * 1.15, c[1] + d[1] * r * 0.8, c[2] + d[2] * r * 1.15];
      const nn = norm([d[0] * 0.8 + (p[0] - C[0]) * 0.35, d[1] * 0.8 + 0.3 + (p[1] - C[1]) * 0.3, d[2] * 0.8 + (p[2] - C[2]) * 0.35]), f = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), a = norm(cross(f, [0.2, 0.9, 0.4])), b = cross(f, a), s = (0.055 + 0.035 * rnd()) * size;
      const ao = clamp(0.35 + 0.65 * Math.hypot(p[0], (p[1] - 1.6) * 0.8, p[2]) / 1.7), hue = rnd();
      const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => m.v([0, 1, 2].map((q) => p[q] + (a[q] * u + b[q] * w) * s), nn, [u, w, hue], M.LEAF, ao))[0]; m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3);
    }
    return pack(m);
  }
  const MAPLE = maple(74, 1.05), MAPLE_F = maple(9, 2.7), mapleN = [], mapleF = [], pineF = [];
  for (let k = 0; k < 40; k++) { const x = -78 + k * 5.2 + rnd() * 3, side = k % 2 ? 1 : -1, z = side * (7.2 + rnd() * 4.5); if (Math.hypot(x + 40, z + 3) < 7) continue; mapleN.push([x, groundH(x, z) - 0.05, z, 1.7 + rnd() * 1.0, rnd() * TAU, rnd()]); }
  for (let i = 0; i < 30000 && mapleF.length < 1500; i++) { const x = -260 + rnd() * 620, z = -270 + rnd() * 540; if (Math.abs(z) < 17 || field(x, z)) continue; const h = groundH(x, z); if (h < WY + 0.7 || h > 40) continue; mapleF.push([x, h - 0.1, z, 1.6 + rnd() * 1.6, rnd() * TAU, rnd()]); }
  for (let i = 0; i < 60000 && pineF.length < 15000; i++) { const a = rnd() * TAU, r = 330 + Math.pow(rnd(), 1.4) * 800, x = 40 + Math.cos(a) * r, z = -20 + Math.sin(a) * r / 1.15, h = groundH(x, z); if (h > 100 || fbm(x * 0.015, 9, z * 0.015, 3) < 0.42) continue; pineF.push([x, h - 0.3, z, 0.5 + 0.5 * rnd(), rnd() * TAU, rnd()]); }

  // ---------- l'herbe et les fleurs sauvages le long de la course ----------
  const grass = [], FL = [[], [], []], clear = (x, z) => { let d = 9; for (const r of P.RABBITS) d = Math.min(d, Math.hypot(x - r.x, z - r.z) / r.s); return d; };
  const near = (x, z) => Math.hypot((x - P.FLOWERS[0]) / 2.8, (z - P.FLOWERS[1]) / 2.3), lane = (x, z) => { const [[a, b], [c, d]] = P.LANE, u = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)); return Math.hypot(x - a - u * (c - a), z - b - u * (d - b)); }; // l'allée du serpent : herbe rase
  for (let i = 0; i < 400000; i++) { const x = -68 + rnd() * 128, z = (rnd() * 2 - 1); const zz = 14 * Math.sign(z) * Math.pow(Math.abs(z), 1.25), path = Math.exp(-zz * zz * 1.6); if (rnd() < path * 0.62) continue; const c = clear(x, zz); if (c < 0.2) continue;
    grass.push([x, groundH(x, zz) - 0.03, zz, (0.14 + 0.2 * rnd() + 0.26 * n3(x * 0.7, 4, zz * 0.7)) * (1 - 0.72 * path) * (0.38 + 0.62 * sm((c - 0.3) / 1.1)) * (0.30 + 0.70 * sm((lane(x, zz) - 0.45) / 0.8)), rnd() * TAU, rnd()]); }
  for (let i = 0; i < 90000; i++) { const x = -68 + rnd() * 190, z = (rnd() * 2 - 1) * 16, az = Math.abs(z); if (az < 0.95 || clear(x, z) < 0.62 || lane(x, z) < 0.75) continue; const q = near(x, z), p = n3(x * 0.16, 2, z * 0.16), y = groundH(x, z) - 0.03, e = (h) => [x, y, z, h, rnd() * TAU, rnd()];
    if (q < 1) { if (rnd() < 0.80 * (1 - 0.6 * q)) FL[rnd() < 0.70 ? 1 : rnd() < 0.6 ? 2 : 0].push(e(0.34 + 0.24 * rnd())); continue; }
    const v = rnd(); if (v < 0.42 * sm((p - 0.36) / 0.2)) FL[0].push(e(0.34 + 0.26 * rnd())); else if (v < 0.42 * sm((p - 0.36) / 0.2) + 0.13 * sm((0.52 - p) / 0.2)) FL[1].push(e(0.28 + 0.2 * rnd())); else if (v > 0.93) FL[2].push(e(0.30 + 0.2 * rnd())); }
  function flower(kind, n, half, R, lift, heart) { // couleur = (partie : 0 tige, 1 pétale, 2 cœur ; distance au centre ; espèce)
    const m = mesh(); const k = m.v([-0.02, 0, 0], [0, 1, 0], [0, 0, kind], M.FLOWER, 0.4); m.v([0.02, 0, 0], [0, 1, 0], [0, 0, kind], M.FLOWER, 0.4); m.v([0.014, 0.98, 0], [0, 1, 0], [0, 0, kind], M.FLOWER, 0.9); m.v([-0.014, 0.98, 0], [0, 1, 0], [0, 0, kind], M.FLOWER, 0.9); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3);
    for (let i = 0; i < n; i++) { const a = i / n * TAU, up = lift * (i % 2 ? 1 : 0.7), S = [[0.10, 0.45], [0.45, 0.95], [0.80, 1], [1, 0.35]], b0 = m.V.length / 11; S.forEach(([r, w]) => { const rr = r * R, y = 1 + up * Math.pow(r, kind ? 1.6 : 0.9); for (const s of [-1, 1]) { const ca = Math.cos(a), sa = Math.sin(a), ww = half * R * w * s; m.v([ca * rr - sa * ww, y + (kind ? 0 : 0.02 * s), sa * rr + ca * ww], norm([-ca * lift * 1.6 / R * 0.3 - sa * s * 0.25, 1, -sa * lift * 1.6 / R * 0.3 + ca * s * 0.25]), [1, r, kind], M.FLOWER, 0.65 + 0.35 * r); } }); for (let j = 0; j < 3; j++) { const q = b0 + j * 2; m.t(q, q + 1, q + 2); m.t(q + 1, q + 3, q + 2); } }
    const c = m.v([0, 1 + heart * 0.7, 0], [0, 1, 0], [2, 0, kind], M.FLOWER, 1); for (let j = 1; j <= 2; j++) for (let i = 0; i <= 9; i++) { const a = i / 9 * TAU, r = heart * (j === 1 ? 0.7 : 1); m.v([Math.cos(a) * r, 1 + heart * (j === 1 ? 0.5 : 0.05), Math.sin(a) * r], norm([Math.cos(a) * j, 1, Math.sin(a) * j]), [2, j / 2, kind], M.FLOWER, 1 - 0.3 * (j - 1)); }
    for (let i = 0; i < 9; i++) { m.t(c, c + 1 + i, c + 2 + i); m.t(c + 1 + i, c + 11 + i, c + 2 + i); m.t(c + 2 + i, c + 11 + i, c + 12 + i); } return pack(m); }
  const FLOWERS = [flower(0, 5, 0.72, 0.26, 0.20, 0.05), flower(1, 13, 0.21, 0.36, 0.05, 0.10), flower(2, 11, 0.20, 0.24, 0.13, 0.055)];
  const BLADE = (() => { const m = mesh(); for (let j = 0; j < 4; j++) { const u = j / 3, w = 0.5 * (1 - u * u * 0.95); m.v([-w, u, 0], [0, 0.6, 0.8], [u, 0, 0], M.BLADE, 0.25 + 0.75 * u); m.v([w, u, 0], [0, 0.6, 0.8], [u, 1, 0], M.BLADE, 0.25 + 0.75 * u); } for (let j = 0; j < 3; j++) { const a = j * 2; m.t(a, a + 1, a + 2); m.t(a + 1, a + 3, a + 2); } return pack(m); })();
  // ---------- Pixel en voxels : le corps, la queue, 4 pattes ----------
  const DOG = window.PIXEL_DOG, vs = 0.084, parts = {}, dm = mesh();
  for (const part of ['body', 'tail', 'fl', 'fr', 'bl', 'br']) {
    const i0 = dm.I.length;
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return; const leg = r >= 12, tail = !leg && c <= 2;
      if (leg !== (part.length === 2) || tail !== (part === 'tail')) return; if (leg && (part[0] === 'f') !== (c >= 8)) return;
      const col = hex(ch === 'a' ? '#262a38' : DOG.pal[ch]), y = (13 - r) * vs, x = (c - 8) * vs, bx = (z0, z1, mt = ch === 'f' ? M.GLOW : M.DOG) => box(dm, [x, y, z0 * vs], [x + vs, y + vs, z1 * vs], col, mt);
      if (leg) return part[1] === 'l' ? bx(-3, -1) : bx(1, 3); if (tail) return bx(-0.7, 0.7);
      let d = 3; if (r >= 7 && r <= 11) d = 3.6; if (r <= 1) { if (c <= 11) bx(-2.6, -1.4); else bx(1.4, 2.6); return; }
      bx(-d, d); if (ch === 'f') bx(d - 0.7, d + 0.15);
    }));
    parts[part] = [i0, dm.I.length - i0];
  }

  // ---------- les lapins, en voxels comme Pixel : corps, oreilles ----------
  const rab = mesh(), ears = mesh(), F1 = hex('#a5713f'), F2 = hex('#8a5a30'), F3 = hex('#f1dfc4'), DK = [0.01, 0.01, 0.015];
  { const v = 0.05, b = (x0, y0, z0, x1, y1, z1, c, m = rab, mt = M.FUR) => box(m, [x0 * v, y0 * v, z0 * v], [x1 * v, y1 * v, z1 * v], c, mt);
    b(-6, 0.6, -3, 2, 6, 3, F1); b(-5, 6, -2.4, 1, 7.4, 2.4, F1); b(-7, 1.2, -2.3, -6, 5, 2.3, F2); b(-8.6, 2, -1.2, -7, 4, 1.2, F3); b(-5.6, 0, -3.8, -1, 1.2, -1.6, F2); b(-5.6, 0, 1.6, -1, 1.2, 3.8, F2); b(-5, 1, -3.6, -1.6, 4.4, 3.6, F2); b(0.6, 0, -2.4, 2.8, 2, -0.8, F3); b(0.6, 0, 0.8, 2.8, 2, 2.4, F3);
    b(1, 5, -2.3, 6, 9.6, 2.3, F1); b(5.6, 5.2, -1.6, 7, 7.6, 1.6, F3); b(6.6, 6.7, -0.5, 7.25, 7.4, 0.5, hex('#e88a90')); for (const s of [-1, 1]) { b(4, 7.4, s > 0 ? 2.2 : -2.5, 5.4, 8.9, s > 0 ? 2.5 : -2.2, DK); b(1.6, 9.4, s > 0 ? 0.5 : -1.9, 3.0, 15.2, s > 0 ? 1.9 : -0.5, F1, ears); b(2.95, 10, s > 0 ? 0.8 : -1.6, 3.12, 14.4, s > 0 ? 1.6 : -0.8, hex('#e6a08c'), ears); } b(1.5, 1.6, -1.6, 2.3, 5, 1.6, F3); }
  // ---------- la balle, la pièce, le tronc ----------
  const ball = mesh(); { const pr = []; for (let j = 0; j <= 26; j++) { const a = j / 26 * Math.PI; pr.push([Math.max(0.001, Math.sin(a)) * 0.40, -Math.cos(a) * 0.40]); } lathe(ball, [0, 0, 0], pr, 44, () => [1, 1, 1], M.BALL); }
  const coin = mesh(); lathe(coin, [0, 0, 0], [[0.001, 0.06], [0.2, 0.06], [0.24, 0.045], [0.29, 0.06], [0.31, 0.03], [0.31, -0.03], [0.29, -0.06], [0.24, -0.045], [0.2, -0.06], [0.001, -0.06]], 26, () => hex('#ffc628'), M.GOLD);
  const log = mesh(); { lathe(log, [0, 0, 0], [[0.001, -1.25], [0.2, -1.25], [0.27, -1.24], [0.29, -1.2], [0.28, -0.4], [0.3, 0.5], [0.28, 1.2], [0.27, 1.24], [0.2, 1.25], [0.001, 1.25]], 22, (u, w) => (w < 0.08 || w > 0.92 ? hex('#d9a86a') : hex('#6b4630')), M.BARK); for (let k = 0; k < log.V.length; k += 11) { for (const o of [0, 3]) { const y = log.V[k + o + 1]; log.V[k + o + 1] = -log.V[k + o + 2]; log.V[k + o + 2] = y; } log.V[k + 1] += 0.22; } }
  // ---------- le village et son moulin, les montgolfières ----------
  const town = mesh(), sails = mesh(), MILL = [108, -27], WALL = hex('#efe2cc'), ROOF = hex('#c23326'), WOOD = hex('#6d4a33');
  const house = (x, z, w, d, h, ry, rf = ROOF) => { const y = groundH(x, z) - 0.4, c = Math.cos(ry), s = Math.sin(ry), v0 = town.V.length; box(town, [-w, 0, -d], [w, h, d], WALL, M.PLAIN);
    for (const sg of [-1, 1]) { const n = norm([0, d, sg * h * 0.62]), k = town.v([-w - 0.35, h - 0.25, sg * (d + 0.4)], n, rf, M.PLAIN); town.v([w + 0.35, h - 0.25, sg * (d + 0.4)], n, rf, M.PLAIN); town.v([w + 0.35, h * 1.62, 0], n, rf, M.PLAIN); town.v([-w - 0.35, h * 1.62, 0], n, rf, M.PLAIN); town.t(k, k + 1, k + 2); town.t(k, k + 2, k + 3); const g = town.v([sg * w, h, -d], [sg, 0, 0], WALL, M.PLAIN); town.v([sg * w, h, d], [sg, 0, 0], WALL, M.PLAIN); town.v([sg * w, h * 1.58, 0], [sg, 0, 0], WALL, M.PLAIN); town.t(g, g + 1, g + 2); }
    for (const sg of [-1, 1]) for (const q of [-0.5, 0.5]) box(town, [w * q - 0.4, h * 0.4, sg > 0 ? d : -d - 0.05], [w * q + 0.4, h * 0.75, sg > 0 ? d + 0.05 : -d], hex('#3d5a78'), M.PLAIN); box(town, [w * 0.4, h * 1.1, -0.4], [w * 0.4 + 0.8, h * 1.9, 0.4], hex('#b08a70'), M.PLAIN);
    for (let k = v0; k < town.V.length; k += 11) for (const o of [0, 3]) { const a = town.V[k + o], b = town.V[k + o + 2]; town.V[k + o] = c * a + s * b + (o ? 0 : x); town.V[k + o + 2] = -s * a + c * b + (o ? 0 : z); if (!o) town.V[k + 1] += y; } };
  [[92, -30, 0.3], [98, -40, 1.2], [118, -36, 0.1], [126, -28, 0.9], [84, -38, 1.5], [132, -40, 0.5], [104, 26, 0.2], [116, 31, 1.1], [128, 25, 0.5], [146, -24, 1.0], [150, 34, 0.7], [-96, 34, 0.4], [-88, 41, 1.2]].forEach(([x, z, r], i) => { if (Math.abs(z - riverZ(x)) > 14) house(x, z, 2.6 + (i % 3) * 0.6, 2.1, 2.7 + (i % 2) * 0.8, r, i % 4 === 3 ? hex('#b5532a') : ROOF); });
  { const y = groundH(...MILL) - 0.4; lathe(town, [MILL[0], y, MILL[1]], [[3.4, 0], [2.9, 3], [2.4, 7], [2.1, 10.4]], 28, () => WALL, M.PLAIN); lathe(town, [MILL[0], y + 10.2, MILL[1]], [[2.6, 0], [2.3, 0.9], [1.3, 2.6], [0.01, 3.4]], 28, () => ROOF, M.PLAIN); MILL.push(y + 10.8);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4, c = Math.cos(a), s = Math.sin(a), v0 = sails.V.length; box(sails, [-0.1, 0, -0.12], [0.1, 8.6, 0.12], WOOD, M.PLAIN); box(sails, [-0.04, 1.6, 0.12], [0.04, 8.4, 1.9], hex('#fff3dc'), M.PLAIN); for (let j = 0; j < 7; j++) box(sails, [-0.07, 1.6 + j * 1.1, 0.1], [0.07, 1.72 + j * 1.1, 1.95], WOOD, M.PLAIN); for (let k = v0; k < sails.V.length; k += 11) for (const o of [0, 3]) { const p = sails.V[k + o + 1], q = sails.V[k + o + 2]; sails.V[k + o + 1] = c * p - s * q; sails.V[k + o + 2] = s * p + c * q; } } }
  const BALLOONS = [[78, 21, -17, 4.4, 0], [128, 40, -34, 5.0, 1], [116, 24, 9, 4.0, 2], [190, 52, -4, 6, 0], [230, 38, -60, 6, 3], [60, 60, -110, 6, 1], [10, 48, 70, 5, 0], [250, 80, 40, 7, 2]];
  const balloon = mesh(); { const prof = [[0.16, -1.32], [0.3, -1.12], [0.62, -0.7], [0.9, -0.2], [1.0, 0.2], [0.93, 0.56], [0.7, 0.86], [0.38, 1.02], [0.001, 1.08]]; lathe(balloon, [0, 0, 0], prof, 32, (u, w) => [u, w, 0], M.CLOTH); box(balloon, [-0.14, -1.78, -0.14], [0.14, -1.55, 0.14], hex('#7a5230'), M.PLAIN); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(balloon, [a * 0.13 - 0.008, -1.56, b * 0.13 - 0.008], [a * 0.13 + 0.008, -1.25, b * 0.13 + 0.008], WOOD, M.PLAIN); }
  // les sapins, au même format que le reste
  const PINE = window.PINES.LOD.map((l) => { const n = l.verts.length / 10, v = new Float32Array(n * 11); for (let i = 0; i < n; i++) { const s = i * 10, k = l.verts[s + 8]; v.set([l.verts[s], l.verts[s + 1], l.verts[s + 2], l.verts[s + 3], l.verts[s + 4], l.verts[s + 5], l.verts[s + 6], l.verts[s + 7], 0, k ? M.NEEDLE : M.BARK, l.verts[s + 9]], i * 11); if (!k) v.set([0.08, 0.045, 0.03], i * 11 + 6); } return { verts: v, idx: l.idx }; });

  window.WORLD = { M, WY, MAP, terrain, water: pack(water), MAPLE, MAPLE_F, mapleN, mapleF, pineF, PINE, grass, FL, FLOWERS, BLADE, dog: { ...pack(dm), parts, vs }, rab: pack(rab), ears: pack(ears), ball: pack(ball), coin: pack(coin), log: pack(log), town: pack(town), sails: pack(sails), MILL, balloon: pack(balloon), BALLOONS, groundH, rnd };
})();
