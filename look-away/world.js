// La géométrie du clip, construite en code, en deux versions du même endroit : la belle (vallée, cerisiers, château, village, montgolfières)
// et la grossière (des cubes gris-box, et un chat géant à la place du château).
// Outils, vallée, arbres, fleurs, village et Pixel repris de animal-eyes/world.js ; château de every-jump/world.js.
// Sommet : position (3), normale (3), couleur (3), matière (1), ombre interne (1) = 11 flottants.
(function () {
  const P = window.PLAN, { clamp, sm } = P, TAU = Math.PI * 2;
  const M = { PLAIN: 0, GROUND: 2, LEAF: 4, BARK: 5, DOG: 6, GLOW: 7, NEEDLE: 8, GOLD: 9, CLOTH: 10, BLADE: 11, FLOWER: 12, CUBE: 13, EYE: 14, WALL: 15 };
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
  const HILL = [4, -262], WY = -2.6, riverZ = (x) => -62 + 26 * Math.sin(x * 0.017 + 0.8) + 9 * Math.sin(x * 0.041);
  function groundH(x, z) {
    const near = sm((Math.abs(z) - 5) / 30); let h = 0.35 * Math.sin(x * TAU / 60) * (1 - near * 0.5) + near * 2.4 * (fbm(x * 0.022 + 5, 2, z * 0.022, 4) - 0.45);
    const r = Math.abs(z - riverZ(x)); h += (-5.4 - h) * (1 - sm((r - 6) / 13));
    const far = Math.hypot(x - 40, (z + 20) * 1.15), e = Math.max(0, far - 330); if (e > 0) { let q = 0, a = 0.5, f = 0.0042, w = 1; for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(2 * n3(x * f + i * 13.7, i * 5.1, z * f + i * 9.2) - 1); n = n * n * w; q += a * n; w = clamp(n * 1.8); f *= 2.07; a *= 0.5; } h += sm(e / 760) * (18 + 300 * Math.pow(q, 1.35)) + sm(e / 160) * 9 * fbm(x * 0.012, 7, z * 0.012, 3); }
    h += 24 * Math.exp(-((x - HILL[0]) ** 2 + (z - HILL[1]) ** 2) / 2600); return h;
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
  for (let k = 0; k < 30; k++) { const x = -84 + k * 6 + rnd() * 3.4, z = -(7.5 + rnd() * 8); mapleN.push([x, groundH(x, z) - 0.05, z, 1.0 + rnd() * 0.45, rnd() * TAU, rnd()]); }
  for (let i = 0; i < 30000 && mapleF.length < 1500; i++) { const x = -260 + rnd() * 620, z = -270 + rnd() * 540; if ((z > -17 && z < 40) || field(x, z)) continue; const h = groundH(x, z); if (h < WY + 0.7 || h > 40) continue; mapleF.push([x, h - 0.1, z, 1.2 + rnd() * 1.1, rnd() * TAU, rnd()]); }
  for (let i = 0; i < 60000 && pineF.length < 15000; i++) { const a = rnd() * TAU, r = 330 + Math.pow(rnd(), 1.4) * 800, x = 40 + Math.cos(a) * r, z = -20 + Math.sin(a) * r / 1.15, h = groundH(x, z); if (h > 100 || fbm(x * 0.015, 9, z * 0.015, 3) < 0.42) continue; pineF.push([x, h - 0.3, z, 0.5 + 0.5 * rnd(), rnd() * TAU, rnd()]); }

  // ---------- l'herbe et les fleurs sauvages le long de la course ----------
  const grass = [], FL = [[], [], []], near = () => 9;
  for (let i = 0; i < 400000; i++) { const x = -68 + rnd() * 128, z = (rnd() * 2 - 1); const zz = 14 * Math.sign(z) * Math.pow(Math.abs(z), 1.25), path = Math.exp(-zz * zz * 1.6); if (rnd() < path * 0.62) continue; 
    grass.push([x, groundH(x, zz) - 0.03, zz, (0.14 + 0.2 * rnd() + 0.26 * n3(x * 0.7, 4, zz * 0.7)) * (1 - 0.72 * path), rnd() * TAU, rnd()]); }
  for (let i = 0; i < 90000; i++) { const x = -68 + rnd() * 190, z = (rnd() * 2 - 1) * 16, az = Math.abs(z); if (az < 0.95 || (z > 0 && z < 2.1)) continue; const q = near(x, z), p = n3(x * 0.16, 2, z * 0.16), y = groundH(x, z) - 0.03, e = (h) => [x, y, z, h, rnd() * TAU, rnd()];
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

  const coin = mesh(); lathe(coin, [0, 0, 0], [[0.001, 0.06], [0.2, 0.06], [0.24, 0.045], [0.29, 0.06], [0.31, 0.03], [0.31, -0.03], [0.29, -0.06], [0.24, -0.045], [0.2, -0.06], [0.001, -0.06]], 26, () => hex('#ffc628'), M.GOLD);
  const log = mesh(); { lathe(log, [0, 0, 0], [[0.001, -1.25], [0.2, -1.25], [0.27, -1.24], [0.29, -1.2], [0.28, -0.4], [0.3, 0.5], [0.28, 1.2], [0.27, 1.24], [0.2, 1.25], [0.001, 1.25]], 22, (u, w) => (w < 0.08 || w > 0.92 ? hex('#d9a86a') : hex('#6b4630')), M.BARK); for (let k = 0; k < log.V.length; k += 11) { for (const o of [0, 3]) { const y = log.V[k + o + 1]; log.V[k + o + 1] = -log.V[k + o + 2]; log.V[k + o + 2] = y; } log.V[k + 1] += 0.22; } }
  // ---------- le village et son moulin, les montgolfières ----------
  const HOUSES = [], town = mesh(), sails = mesh(), MILL = [28, -92], WALL = hex('#efe2cc'), ROOF = hex('#c23326'), WOOD = hex('#6d4a33');
  const house = (x, z, w, d, h, ry, rf = ROOF) => { const y = groundH(x, z) - 0.4, c = Math.cos(ry), s = Math.sin(ry), v0 = town.V.length; box(town, [-w, 0, -d], [w, h, d], WALL, M.PLAIN);
    for (const sg of [-1, 1]) { const n = norm([0, d, sg * h * 0.62]), k = town.v([-w - 0.35, h - 0.25, sg * (d + 0.4)], n, rf, M.PLAIN); town.v([w + 0.35, h - 0.25, sg * (d + 0.4)], n, rf, M.PLAIN); town.v([w + 0.35, h * 1.62, 0], n, rf, M.PLAIN); town.v([-w - 0.35, h * 1.62, 0], n, rf, M.PLAIN); town.t(k, k + 1, k + 2); town.t(k, k + 2, k + 3); const g = town.v([sg * w, h, -d], [sg, 0, 0], WALL, M.PLAIN); town.v([sg * w, h, d], [sg, 0, 0], WALL, M.PLAIN); town.v([sg * w, h * 1.58, 0], [sg, 0, 0], WALL, M.PLAIN); town.t(g, g + 1, g + 2); }
    for (const sg of [-1, 1]) for (const q of [-0.5, 0.5]) box(town, [w * q - 0.4, h * 0.4, sg > 0 ? d : -d - 0.05], [w * q + 0.4, h * 0.75, sg > 0 ? d + 0.05 : -d], hex('#3d5a78'), M.PLAIN); box(town, [w * 0.4, h * 1.1, -0.4], [w * 0.4 + 0.8, h * 1.9, 0.4], hex('#b08a70'), M.PLAIN);
    for (let k = v0; k < town.V.length; k += 11) for (const o of [0, 3]) { const a = town.V[k + o], b = town.V[k + o + 2]; town.V[k + o] = c * a + s * b + (o ? 0 : x); town.V[k + o + 2] = -s * a + c * b + (o ? 0 : z); if (!o) town.V[k + 1] += y; } };
  [[-52, -96, 0.3], [-43, -104, 1.2], [-33, -98, 0.1], [-24, -108, 0.9], [-62, -106, 1.5], [44, -100, 0.5], [54, -108, 0.2], [63, -98, 1.1], [73, -106, 0.5], [36, -110, 1.0]].forEach(([x, z, r], i) => { if (Math.abs(z - riverZ(x)) > 14) { HOUSES.push([x, z, 2.7 + (i % 2) * 0.8, i % 4 === 3 ? hex('#b5532a') : ROOF]); house(x, z, 2.6 + (i % 3) * 0.6, 2.1, 2.7 + (i % 2) * 0.8, r, i % 4 === 3 ? hex('#b5532a') : ROOF); } });
  { const y = groundH(...MILL) - 0.4; lathe(town, [MILL[0], y, MILL[1]], [[3.4, 0], [2.9, 3], [2.4, 7], [2.1, 10.4]], 28, () => WALL, M.PLAIN); lathe(town, [MILL[0], y + 10.2, MILL[1]], [[2.6, 0], [2.3, 0.9], [1.3, 2.6], [0.01, 3.4]], 28, () => ROOF, M.PLAIN); MILL.push(y + 10.8);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4, c = Math.cos(a), s = Math.sin(a), v0 = sails.V.length; box(sails, [-0.1, 0, -0.12], [0.1, 8.6, 0.12], WOOD, M.PLAIN); box(sails, [-0.04, 1.6, 0.12], [0.04, 8.4, 1.9], hex('#fff3dc'), M.PLAIN); for (let j = 0; j < 7; j++) box(sails, [-0.07, 1.6 + j * 1.1, 0.1], [0.07, 1.72 + j * 1.1, 1.95], WOOD, M.PLAIN); for (let k = v0; k < sails.V.length; k += 11) for (const o of [0, 3]) { const p = sails.V[k + o + 1], q = sails.V[k + o + 2]; sails.V[k + o + 1] = c * p - s * q; sails.V[k + o + 2] = s * p + c * q; } } }
  const BALLOONS = [[-52, 27, -78, 5, 0], [-14, 40, -120, 6, 1], [52, 29, -90, 5, 2], [66, 46, -130, 7, 3], [-84, 52, -150, 7, 2], [22, 78, -190, 8, 0]];
  const balloon = mesh(); { const prof = [[0.16, -1.32], [0.3, -1.12], [0.62, -0.7], [0.9, -0.2], [1.0, 0.2], [0.93, 0.56], [0.7, 0.86], [0.38, 1.02], [0.001, 1.08]]; lathe(balloon, [0, 0, 0], prof, 32, (u, w) => [u, w, 0], M.CLOTH); box(balloon, [-0.14, -1.78, -0.14], [0.14, -1.55, 0.14], hex('#7a5230'), M.PLAIN); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(balloon, [a * 0.13 - 0.008, -1.56, b * 0.13 - 0.008], [a * 0.13 + 0.008, -1.25, b * 0.13 + 0.008], WOOD, M.PLAIN); }
  // ---------- le château, sur sa colline ----------
  const castle = mesh(), HY = groundH(...HILL);
  {
    const [cx, cz] = HILL, cy = HY + 1, ST = hex('#e6d9c8'), RF = hex('#3a5fc0'), Q = 2.05;
    const tower = (x, z, r, h) => { x = cx + x * Q; z = cz + z * Q; r *= Q; h *= Q; lathe(castle, [x, cy - 6, z], [[r * 1.12, 0], [r, 5], [r, h], [r * 1.22, h + 1], [r * 1.22, h + 3], [r * 1.05, h + 3]], 18, () => ST, M.WALL); lathe(castle, [x, cy - 6 + h + 2.8, z], [[r * 1.4, 0], [r * 0.7, r * 1.7], [0.02, r * 3.6]], 18, () => RF, M.PLAIN); };
    const wall = (x0, z0, x1, z1, h) => box(castle, [cx + x0 * Q - 1.2, cy - 6, cz + z0 * Q - 1.2], [cx + x1 * Q + 1.2, cy - 6 + h * Q, cz + z1 * Q + 1.2], ST, M.WALL);
    wall(-11, -9, -11, 9, 8); wall(11, -9, 11, 9, 8); wall(-11, -9, 11, -9, 8); wall(-11, 9, 11, 9, 8); wall(-6, -5, 6, 5, 15);
    tower(-11, -9, 2.4, 13); tower(-11, 9, 2.4, 14); tower(11, -9, 2.4, 15); tower(11, 9, 2.4, 13); tower(-6, -4, 2.0, 21); tower(-5, 5, 1.7, 25); tower(4, 0, 3.3, 31); tower(3, -5.5, 1.5, 24); tower(7, 5, 1.8, 19);
  }
  // ---------- le chat géant qui le remplace : assis, de face (+z), unité = 1/16 de sa hauteur ----------
  const cat = mesh(), lids = mesh(), eyes = mesh(), paw = mesh();
  {
    const O = hex('#e08a34'), D = hex('#b05f1c'), W = hex('#f6ead8'), K = hex('#15121a'), P = hex('#e78a94'), b = (m, x0, y0, z0, x1, y1, z1, c, mt = M.PLAIN) => box(m, [x0, y0, z0], [x1, y1, z1], c, mt);
    b(cat, -3.2, 0, -2.6, 3.2, 5.2, 2.4, O); b(cat, -2.6, 5.2, -2.0, 2.6, 7.6, 1.9, O); b(cat, -1.5, 1.2, 2.4, 1.5, 6.4, 2.75, W); // corps, plastron
    b(cat, -4.1, 0, -2.0, -2.6, 3.0, 2.8, O); b(cat, 2.6, 0, -2.0, 4.1, 3.0, 2.8, O); b(cat, 0.35, 0, 2.2, 2.2, 1.2, 4.2, W); // cuisses, une patte
    b(cat, -3.9, 7.2, -2.4, 3.9, 13.0, 2.6, O); // tête
    for (const s of [-1, 1]) { const f = (x0, y0, z0, x1, y1, z1, c) => b(cat, s > 0 ? x0 : -x1, y0, z0, s > 0 ? x1 : -x0, y1, z1, c); f(1.7, 13.0, -0.8, 3.9, 14.3, 0.8, O); f(2.3, 14.3, -0.8, 3.9, 15.3, 0.8, O); f(3.0, 15.3, -0.8, 3.9, 16, 0.8, D); f(2.3, 13.0, 0.8, 3.4, 14.2, 0.95, P);
      f(3.9, 10.4, -1.5, 4.0, 11.0, 2.0, D); f(3.9, 9.0, -1.5, 4.0, 9.6, 2.0, D); f(3.2, 1.2, -1.2, 4.18, 1.8, 2.0, D); f(3.2, 3.6, -2, 3.3, 4.2, 1.6, D); f(4.2, 8.4, 2.3, 6.2, 8.55, 2.45, W); f(4.2, 9.2, 2.3, 6.2, 9.35, 2.45, W); }
    b(cat, -0.4, 11.6, 2.6, 0.4, 13.02, 2.72, D); b(cat, -1.6, 12.0, 2.6, -0.95, 13.02, 2.72, D); b(cat, 0.95, 12.0, 2.6, 1.6, 13.02, 2.72, D); // rayures du front
    b(cat, -1.7, 7.5, 2.6, 1.7, 9.4, 3.3, W); b(cat, -0.55, 9.0, 3.3, 0.55, 9.6, 3.45, P); b(cat, -0.12, 8.3, 3.3, 0.12, 9.0, 3.4, K); b(cat, -1.0, 8.05, 3.3, 1.0, 8.3, 3.4, K);
    b(cat, 3.2, 0, -3.4, 6.6, 1.3, -2.0, O); b(cat, 5.4, 1.3, -3.4, 6.6, 6.0, -2.0, O); b(cat, 5.4, 6.0, -3.4, 7.4, 7.2, -2.0, D); // queue
    b(paw, -0.95, -0.9, -0.2, 0.95, 0.5, 1.5, W); b(paw, -0.95, -4.6, -0.6, 0.95, -0.9, 0.9, O);
    for (const s of [-1, 1]) { b(lids, s * 2.05 - 0.95, 10.25, 2.6, s * 2.05 + 0.95, 10.55, 2.75, K); const x = s * 2.05; b(eyes, x - 1.05, 9.75, 2.6, x + 1.05, 11.55, 2.8, hex('#c8ff2e'), M.EYE); b(eyes, x - 0.26, 9.75, 2.8, x + 0.26, 11.55, 2.86, K); }
  }
  // ---------- le monde grossier : tout en cubes, sans texture ----------
  const LO = {};
  {
    const m = mesh(), G0 = hex('#75943f'), avg = (x, z) => { const f = field(x, z); if (Math.abs(z) < 1.2) return hex('#a88a5c'); if (!f) return G0.map((c, i) => c * (0.9 + 0.2 * h3(Math.round(x), i * 0, Math.round(z)))); return f[0].map((c, i) => KG[i] * 0.35 + c * 0.52); };
    const flat = (x0, z0, x1, z1) => { const P4 = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [x, groundH(x, z) + (Math.abs(z) < 14 ? 0.03 : 0), z]), n = norm(cross([P4[1][0] - P4[0][0], P4[1][1] - P4[0][1], P4[1][2] - P4[0][2]], [P4[2][0] - P4[0][0], P4[2][1] - P4[0][1], P4[2][2] - P4[0][2]])), c = avg((x0 + x1) / 2, (z0 + z1) / 2), k = P4.map((p) => m.v(p, n, c, M.PLAIN))[0]; m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); };
    for (let x = -110; x < 130; x += 6) for (const [a, b] of [[-14, -8], [-8, -3], [-3, -1.2], [-1.2, 1.2], [1.2, 5], [5, 14], [14, 40]]) flat(x, a, x + 6, b);
    for (let x = -420; x < 480; x += 15) for (let z = -344; z < -14; z += 15) flat(x, z, x + 15, z + 15);
    for (let x = -1100; x < 1200; x += 38) for (let z = -1100; z < -330; z += 38) { const h = groundH(x + 19, z + 19); box(m, [x, -30, z], [x + 38, Math.round(h / 16) * 16, z + 38], h > 110 ? hex('#dcdde6') : hex('#8d8790'), M.PLAIN, h > 110 ? hex('#f4f4fa') : hex('#7d9a56')); }
    LO.terrain = pack(m);
    const w = mesh(); { const k = [[-900, -330], [900, -330], [900, 20], [-900, 20]].map(([x, z]) => w.v([x, WY, z], [0, 1, 0], hex('#5fa6d8'), M.PLAIN))[0]; w.t(k, k + 1, k + 2); w.t(k, k + 2, k + 3); } LO.water = pack(w);
    const t = mesh(); box(t, [-0.16, -0.3, -0.16], [0.16, 1.5, 0.16], hex('#5a4038'), M.PLAIN); box(t, [-1.15, 1.35, -1.15], [1.15, 3.25, 1.15], [1, 0, 0], M.CUBE); LO.tree = pack(t);
    const q = mesh(); box(q, [-1.3, 0, -1.3], [1.3, 7.5, 1.3], [0, 1, 0], M.CUBE); LO.pine = pack(q);
    const h = mesh(); for (const [x, z, hh, c] of HOUSES) { const y = groundH(x, z) - 0.4; box(h, [x - 3, y, z - 2.4], [x + 3, y + hh * 1.5, z + 2.4], WALL, M.PLAIN, c); } { const y = groundH(MILL[0], MILL[1]); box(h, [MILL[0] - 2.6, y, MILL[1] - 2.6], [MILL[0] + 2.6, y + 13, MILL[1] + 2.6], WALL, M.PLAIN); } LO.town = pack(h);
    const bl = mesh(); box(bl, [-0.85, -0.9, -0.85], [0.85, 1, 0.85], [0, 0, 1], M.CUBE); LO.balloon = pack(bl);
    const lg = mesh(); box(lg, [-0.27, 0, -1.25], [0.27, 0.5, 1.25], hex('#6b4630'), M.PLAIN); LO.log = pack(lg);
    const co = mesh(); box(co, [-0.27, -0.06, -0.27], [0.27, 0.06, 0.27], hex('#ffc628'), M.PLAIN); LO.coin = pack(co);
    const cl = mesh(); for (const [x, y, z, a] of [[-120, 175, -420, 1], [60, 215, -470, 1.3], [150, 150, -400, 0.8], [-40, 270, -480, 1.1], [230, 240, -470, 1.2], [-230, 230, -480, 1.4]]) { box(cl, [x - 38 * a, y, z - 20], [x + 38 * a, y + 14 * a, z + 20], [0.80, 0.84, 0.92], M.PLAIN); box(cl, [x - 16 * a, y + 14 * a, z - 16], [x + 22 * a, y + 27 * a, z + 16], [0.80, 0.84, 0.92], M.PLAIN); } LO.clouds = pack(cl);
  }
  // les sapins, au même format que le reste
  const PINE = window.PINES.LOD.map((l) => { const n = l.verts.length / 10, v = new Float32Array(n * 11); for (let i = 0; i < n; i++) { const s = i * 10, k = l.verts[s + 8]; v.set([l.verts[s], l.verts[s + 1], l.verts[s + 2], l.verts[s + 3], l.verts[s + 4], l.verts[s + 5], l.verts[s + 6], l.verts[s + 7], 0, k ? M.NEEDLE : M.BARK, l.verts[s + 9]], i * 11); if (!k) v.set([0.08, 0.045, 0.03], i * 11 + 6); } return { verts: v, idx: l.idx }; });

  window.WORLD = { M, WY, MAP, terrain, water: pack(water), MAPLE, MAPLE_F, mapleN, mapleF, pineF, PINE, grass, FL, FLOWERS, BLADE, dog: { ...pack(dm), parts, vs }, castle: pack(castle), cat: pack(cat), lids: pack(lids), eyes: pack(eyes), paw: pack(paw), LO, HILL, HY, coin: pack(coin), log: pack(log), town: pack(town), sails: pack(sails), MILL, balloon: pack(balloon), BALLOONS, groundH, rnd };
})();
