// La géométrie des versions 6 à 20, construite en code : plateformes, relief, îlots, arbres, herbe, fleurs, îles volantes, vie.
// Sommet : position (3), normale (3), couleur (3), matière (1), ombre interne (1) = 11 flottants.
(function () {
  const P = window.PLAN, { PF, clamp, sm } = P, TAU = Math.PI * 2, WY = -5;
  const M = { PLAIN: 0, ROCK: 1, GROUND: 2, TERRAIN: 3, LEAF: 4, BARK: 5, DOG: 6, GLOW: 7, NEEDLE: 8, GOLD: 9, CLOTH: 10, BLADE: 11, FLOWER: 12, FALL: 13, PUFF: 14, WALL: 15 };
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

  // ---------- 6. la 3D : des boîtes, et le décor de la version 5 en volumes simples ----------
  const boxes = mesh(), toy = mesh();
  const G = hex('#3fae4a'), G2 = hex('#79d862'), D1 = hex('#9a6542'), D2 = hex('#8a5a3c');
  for (const p of PF) { box(boxes, [p.x0, -14, -p.w], [p.x1, p.h - 0.45, p.w], D1, M.PLAIN, D2); box(boxes, [p.x0 - 0.06, p.h - 0.5, -p.w - 0.06], [p.x1 + 0.06, p.h, p.w + 0.06], G, M.PLAIN, G2); }
  {
    const cone = (x, y, z, r, h, seg, c, m = toy) => lathe(m, [x, y, z], [[r, 0], [r * 0.5, h * 0.5], [0.001, h]], seg, () => c, M.PLAIN);
    box(toy, [-300, -15, -700], [500, -14, 200], hex('#4fb765'), M.PLAIN);
    for (let i = 0; i < 26; i++) { const x = -120 + i * 19 + rnd() * 12, z = -130 - rnd() * 130, h = 26 + rnd() * 40, r = h * 0.8; cone(x, -14, z, r, h, 7, hex(i % 2 ? '#7f9fd4' : '#6f8fc6')); cone(x, -14 + h * 0.68, z, r * 0.335, h * 0.33, 7, hex('#f4fbff')); }
    for (let i = 0; i < 240; i++) { const x = -40 + rnd() * 190, z = -14 - rnd() * 95, s = 2.6 + rnd() * 2.6; box(toy, [x - 0.3, -14, z - 0.3], [x + 0.3, -14 + s * 0.5, z + 0.3], hex('#6b4229'), M.PLAIN); for (let j = 0; j < 3; j++) cone(x, -14 + s * (0.4 + j * 0.62), z, s * (0.62 - j * 0.15), s * 0.95, 7, hex(i % 3 ? '#2b8f58' : '#38a566')); }
    for (let i = 0; i < 22; i++) { const x = -60 + i * 15 + rnd() * 9, y = 24 + rnd() * 34, z = -80 - rnd() * 50, s = 3 + rnd() * 3; box(toy, [x - s * 1.6, y, z - s], [x + s * 1.6, y + s * 0.6, z + s], [1, 1, 1], M.PLAIN); box(toy, [x - s, y + s * 0.6, z - s * 0.7], [x + s * 0.8, y + s * 1.1, z + s * 0.7], [1, 1, 1], M.PLAIN); }
  }

  // ---------- 9. le relief : une vallée glaciaire le long de la course, un lac au fond ----------
  function terrainH(x, z) {
    const bend = 40 * Math.sin(x * 0.004 + 0.6) + 26 * (fbm(x * 0.012, 3.3, z * 0.012, 3) - 0.45);
    const az = Math.abs(z - 8) - 84 - bend - Math.max(0, x - 900) * -0.05;
    const end = Math.max(0, x - 1500) * 0.10 + Math.max(0, -x - 260) * 0.2;
    const d = az + end; if (d < -40) return WY - 9;
    const e = Math.max(0, d); let r = 0, a = 0.5, f = 0.0042, w = 1;
    for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(2 * n3(x * f + i * 13.7, i * 5.1, z * f + i * 9.2) - 1); n = n * n * w; r += a * n; w = clamp(n * 1.8, 0, 1); f *= 2.07; a *= 0.5; }
    const k = sm(e / 900), foot = Math.min(e, 110) * 0.15 * (0.5 + fbm(x * 0.02, 1, z * 0.02, 3));
    return WY - 9 + sm((d + 40) / 48) * 10 + foot + k * (30 + 330 * Math.pow(r, 1.4)) * (x > 1200 ? 1 - 0.7 * sm((x - 1200) / 800) : 1);
  }
  const terrain = { };
  {
    const NA = 960, NR = 300, cx = 70, cz = 0, V = new Float32Array((NA + 1) * NR * 11), I = new Uint32Array(NA * (NR - 1) * 6); let o = 0, q = 0;
    const HH = new Float32Array((NA + 1) * NR), XZ = new Float32Array((NA + 1) * NR * 2);
    for (let j = 0; j < NR; j++) { const r = 26 * Math.pow(3000 / 26, j / (NR - 1)); for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, k = j * (NA + 1) + i; XZ[k * 2] = x; XZ[k * 2 + 1] = z; HH[k] = terrainH(x, z); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NA; i++) {
      const k = j * (NA + 1) + i, L = j * (NA + 1) + (i + NA - 1) % NA, R = j * (NA + 1) + (i + 1) % NA, U = Math.min(NR - 1, j + 1) * (NA + 1) + i, B = Math.max(0, j - 1) * (NA + 1) + i;
      const g = (a, b) => [XZ[b * 2] - XZ[a * 2], HH[b] - HH[a], XZ[b * 2 + 1] - XZ[a * 2 + 1]]; let n = norm(cross(g(L, R), g(B, U))); if (n[1] < 0) n = n.map((v) => -v);
      const curv = (HH[L] + HH[R] + HH[U] + HH[B]) / 4 - HH[k], sp = Math.hypot(XZ[R * 2] - XZ[L * 2], XZ[R * 2 + 1] - XZ[L * 2 + 1]);
      V.set([XZ[k * 2], HH[k], XZ[k * 2 + 1], n[0], n[1], n[2], 0, 0, 0, M.TERRAIN, clamp(1 - 2.2 * curv / sp, 0.35, 1.15)], o); o += 11;
    }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    terrain.verts = V; terrain.idx = I;
  }

  // ---------- 10. la vraie roche : piliers et îlots sculptés par du bruit ----------
  const rocks = mesh(), isles = mesh(), STACKS = [];
  function stack(m, o) { // o : x, z, hx, hz, top, bot, seg, rows, seed, prof(u) → élargissement
    const { x, z, hx, hz, top, bot, seg = 72, rows = 46, sd = 0, rough = 1 } = o, v0 = m.V.length / 11, i0 = m.I.length, n = o.pow ?? 4;
    const rim = (a) => { const c = Math.cos(a), s = Math.sin(a); const r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); return [c * r * hx, s * r * hz]; };
    const R = Math.min(hx, hz), ring = (j, u, y, k, mat, ao) => { for (let i = 0; i <= seg; i++) { const a = (i % seg) / seg * TAU, [rx, rz] = rim(a); const p = k(rx, rz, a); m.v([x + p[0], p[1], z + p[1 + 1]], [0, 1, 0], [p[3] ?? 0, 0, 0], mat, ao); } };
    const wob = (rx, rz, y) => 1 + rough * (0.34 * (fbm((x + rx) * 0.55 + sd, y * 0.22, (z + rz) * 0.55, 4) - 0.47) + 0.10 * (n3((x + rx) * 1.7, y * 1.5 + sd, (z + rz) * 1.7) - 0.5) + 0.05 * Math.sin(y * 3.1 + 3 * n3(x + rx, y * 0.2, z + rz)));
    const CR = o.cap ?? 9, prof = o.prof ?? ((u) => 1 - 0.10 * Math.sin(Math.min(1, u * 3) * Math.PI) + 0.34 * u * u);
    for (let j = 0; j <= CR; j++) { const s = j / CR; ring(j, 0, 0, (rx, rz) => { const w = 1 + (wob(rx, rz, top - 0.15) - 1) * s; return [rx * s * w, top - 0.16 * Math.pow(s, 8) + (o.dome ?? 0) * (1 - s * s) + 0.05 * (n3((x + rx * s) * 1.3, sd, (z + rz * s) * 1.3) - 0.5) * (1 - s), rz * s * w, 0]; }, M.GROUND, 1); }
    for (let j = 1; j <= rows; j++) { const u = j / rows, y = top - 0.16 + (bot - top + 0.16) * Math.pow(u, 1.25); ring(j, u, y, (rx, rz) => { const w = wob(rx, rz, y) * prof(u); return [rx * w, y, rz * w, clamp((top - y) / 3)]; }, M.ROCK, clamp(0.62 + 0.38 * Math.exp(-(top - y) * 0.35))); }
    const T = CR + rows; for (let j = 0; j < T; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; m.t(a, a + 1, b); m.t(a + 1, b + 1, b); }
    smooth(m, v0, i0);
    // raccord des normales au tour complet
    for (let j = 0; j <= T; j++) { const a = (v0 + j * (seg + 1)) * 11, b = a + seg * 11; for (let c = 3; c < 6; c++) { const s = (m.V[a + c] + m.V[b + c]) / 2; m.V[a + c] = m.V[b + c] = s; } }
    if (bot < WY) STACKS.push({ x, z, hx: hx * 1.1, hz: hz * 1.1, top });
  }
  for (const p of PF) stack(rocks, { x: (p.x0 + p.x1) / 2, z: 0, hx: (p.x1 - p.x0) / 2 + 0.1, hz: p.w, top: p.h, bot: -13, sd: p.k * 3.7, seg: p.k === 18 ? 150 : 84, rows: p.k === 18 ? 60 : 50, cap: p.k === 18 ? 18 : 9 });
  // les îlots du lac
  const LAKE = [];
  for (let i = 0; i < 46; i++) {
    const side = i % 4 === 3 ? 1 : -1, x = 25 + (i / 46) * 175 + rnd() * 6, z = side * (13 + Math.pow(rnd(), 1.4) * 48) , r = 1.6 + rnd() * 3.6 + Math.abs(z) * 0.05;
    if (side > 0 && x < 108) continue; if (x > 100 && Math.abs(z) < 9 + (x - 100) * 0.10) continue;
    if (LAKE.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + r + 2)) continue;
    const top = -2.8 + rnd() * 5.5 + Math.abs(z) * 0.06; LAKE.push({ x, z, r, top });
    stack(rocks, { x, z, hx: r, hz: r * (0.7 + rnd() * 0.4), top, bot: -12, sd: i * 9.1, seg: 64, rows: 34, pow: 2.1, dome: 0.7, cap: 6, rough: 1.9, prof: i % 3 ? undefined : (u) => 0.86 + 0.55 * u });
  }

  // ---------- 12. les arbres ----------
  const pineInst = [], pineFar = [];
  for (let i = 0; i < 150000 && pineFar.length < 36000; i++) {
    const a = rnd() * TAU, r = 80 * Math.pow(1500 / 80, rnd()), x = 70 + Math.cos(a) * r, z = Math.sin(a) * r, h = terrainH(x, z); if (h < WY + 1.2) continue;
    const s = Math.hypot(terrainH(x + 3, z) - h, terrainH(x, z + 3) - h) / 3; if (s > 0.85 || h > 95 + 30 * rnd()) continue; if (fbm(x * 0.02, 9, z * 0.02, 3) < 0.36) continue;
    pineFar.push([x, h - 0.3, z, (0.42 + 0.4 * rnd()) * (1 - 0.35 * clamp(h / 120)), rnd() * TAU, rnd()]);
  }
  // le cerisier : un tronc qui se divise, des bouquets de pétales au bout des branches
  function cherry() {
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
    for (const [c, R] of tips) for (let i = 0, n = 70; i < n; i++) {
      const d = norm([rnd() - 0.5, rnd() - 0.42, rnd() - 0.5]), r = R * 1.25 * Math.pow(rnd(), 0.45), p = [c[0] + d[0] * r * 1.15, c[1] + d[1] * r * 0.8, c[2] + d[2] * r * 1.15];
      const nn = norm([d[0] * 0.8 + (p[0] - C[0]) * 0.35, d[1] * 0.8 + 0.3 + (p[1] - C[1]) * 0.3, d[2] * 0.8 + (p[2] - C[2]) * 0.35]), f = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), a = norm(cross(f, [0.2, 0.9, 0.4])), b = cross(f, a), s = 0.055 + 0.035 * rnd();
      const ao = clamp(0.35 + 0.65 * Math.hypot(p[0], (p[1] - 1.6) * 0.8, p[2]) / 1.7), hue = rnd();
      const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => m.v([0, 1, 2].map((q) => p[q] + (a[q] * u + b[q] * w) * s), nn, [u, w, hue], M.LEAF, ao))[0]; m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3);
    }
    return pack(m);
  }
  const CHERRY = cherry(), cherryInst = [];
  for (const p of PF) { if ([8, 10, 12, 13, 15, 17].includes(p.k)) cherryInst.push([p.x0 + 1.0 + rnd() * 0.9, p.h - 0.02, -p.w * 0.68, 0.92 + rnd() * 0.25, rnd() * TAU, rnd()]); }
  const F = PF.find((p) => p.k === 18), FX = (F.x0 + F.x1) / 2;
  cherryInst.push([F.x0 + 1.6, F.h, -3.2, 1.45, 0.6, 0.2], [F.x1 - 1.4, F.h, -3.5, 1.15, 2.2, 0.5], [F.x1 - 1.9, F.h, 3.9, 1.0, 4.0, 0.8]);
  for (const l of LAKE) { const n = Math.floor(l.r * 1.3); for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = l.r * 0.62 * Math.sqrt(rnd()), e = [l.x + Math.cos(a) * r, l.top + 0.35, l.z + Math.sin(a) * r * 0.8]; if (rnd() < 0.36) cherryInst.push([...e, 1.0 + rnd() * 0.8, rnd() * TAU, rnd()]); else pineInst.push([...e, 0.16 + rnd() * 0.22, rnd() * TAU, rnd()]); } }

  // ---------- 13. l'herbe   17. les fleurs ----------
  const grass = [], flowers = [];
  const spots = (p, n, f) => { const hx = (p.x1 - p.x0) / 2, cx = (p.x0 + p.x1) / 2; for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, w = rnd() * 2 - 1; if (Math.pow(Math.abs(u), 4) + Math.pow(Math.abs(w), 4) > 0.86) continue; f(cx + u * hx, w * p.w); } };
  for (const p of PF) if (p.k >= 7) {
    spots(p, p.k === 18 ? 46000 : 9500, (x, z) => { const path = Math.exp(-z * z * 3.2), h = (0.17 + 0.2 * rnd() + 0.16 * n3(x * 1.1, 4, z * 1.1)) * (1 - 0.62 * path) * (p.k === 18 ? 1.12 : 1); grass.push([x, p.h - 0.05, z, h, rnd() * TAU, rnd()]); });
    spots(p, p.k === 18 ? 1500 : 210, (x, z) => { if (Math.abs(z) < 0.45 || n3(x * 0.9, 8, z * 0.9) < 0.42) return; flowers.push([x, p.h - 0.04, z, 0.24 + 0.2 * rnd(), rnd() * TAU, rnd()]); });
  }
  const BLADE = (() => { const m = mesh(); for (let j = 0; j < 4; j++) { const u = j / 3, w = 0.5 * (1 - u * u * 0.95); m.v([-w, u, 0], [0, 0.6, 0.8], [u, 0, 0], M.BLADE, 0.25 + 0.75 * u); m.v([w, u, 0], [0, 0.6, 0.8], [u, 1, 0], M.BLADE, 0.25 + 0.75 * u); } for (let j = 0; j < 3; j++) { const a = j * 2; m.t(a, a + 1, a + 2); m.t(a + 1, a + 3, a + 2); } return pack(m); })();
  const FLOWER = (() => { const m = mesh(); // tige, puis 6 pétales et un cœur
    for (const s of [[-0.02, 0], [0, 0.02]]) { const k = m.v([-0.02, 0, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.4); m.v([0.02, 0, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.4); m.v([0.015, 0.97, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.9); m.v([-0.015, 0.97, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.9); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); break; }
    const R = 0.21, c = [0, 1, 0]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = 0.42, p = (t, r, y) => [Math.cos(t) * r, 1 + y, Math.sin(t) * r + 0.0]; const k = m.v(c, [0, 1, 0], [1, 0.2, 0], M.FLOWER, 0.8); m.v(p(a - d, R * 0.72, 0.06), [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], [1, 0.8, 0], M.FLOWER, 1); m.v(p(a, R, 0.10), [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], [1, 1, 0], M.FLOWER, 1); m.v(p(a + d, R * 0.72, 0.06), [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], [1, 0.8, 0], M.FLOWER, 1); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); }
    const k = m.v([0, 1.05, 0], [0, 1, 0], [2, 0, 0], M.FLOWER, 1); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU; m.v([Math.cos(a) * 0.06, 1.02, Math.sin(a) * 0.06], [0, 1, 0], [2, 0, 0], M.FLOWER, 1); if (i) m.t(k, k + i, k + i + 1); } return pack(m); })();

  // ---------- 18. les îles volantes et leurs cascades ----------
  const falls = mesh(), islesPine = [], islesCherry = [];
  const FLY = [ // x, altitude du dessus, z, rayon
    [118, 13, -40, 8], [104, 27, -74, 11], [139, 30, -62, 9], [150, 11, -21, 5.5], [86, 40, -120, 15], [150, 44, -118, 17],
    [300, 46, -44, 31], [205, 25, 41, 10], [255, 66, 58, 14], [182, 40, -26, 6.5], [420, 95, -120, 34], [400, 60, 96, 24]];
  FLY.forEach(([x, y, z, r], i) => {
    stack(isles, { x, z, hx: r, hz: r * 0.82, top: y, bot: y - r * 1.55, sd: 50 + i * 5.3, seg: 80, rows: 40, pow: 2.3, dome: r * 0.07, cap: 8, rough: 1.5, prof: (u) => Math.pow(1 - u, 0.72) * (1 + 0.12 * Math.sin(u * 9)) + 0.02 });
    const n = Math.floor(r * 3.4); for (let j = 0; j < n; j++) { const a = rnd() * TAU, q = r * 0.8 * Math.sqrt(rnd()); if (i === 6 && q < r * 0.5) continue; const e = [x + Math.cos(a) * q, y + r * 0.05 * (1 - q * q / r / r), z + Math.sin(a) * q * 0.8]; if (rnd() < 0.3) islesCherry.push([...e, 1.1 + r * 0.05, rnd() * TAU, rnd()]); else islesPine.push([...e, 0.17 + 0.012 * r * rnd() + 0.05, rnd() * TAU, rnd()]); }
    // la cascade : une nappe qui tombe du bord jusqu'au lac
    const fx = i % 3 === 1 ? 0.35 : -0.3, a = z < 0 ? Math.PI / 2 + fx : (i % 2 ? Math.PI + 0.3 : -Math.PI / 2 - 0.5); const ang = x > 160 ? Math.PI + (i % 2 ? 0.35 : -0.35) : a;
    const ex = x + Math.cos(ang) * r * 0.93, ez = z + Math.sin(ang) * r * 0.8, w = r * 0.13 + 0.25, tx = -Math.sin(ang), tz = Math.cos(ang), N = 26, k0 = falls.V.length / 11;
    for (let j = 0; j <= N; j++) { const u = j / N, yy = y + 0.1 + (WY - y) * u, out = r * 0.12 * (1 - Math.exp(-u * 9)), ww = w * (1 + 0.9 * u); for (const s of [-1, 1]) falls.v([ex + Math.cos(ang) * out + tx * ww * s, yy, ez + Math.sin(ang) * out + tz * ww * s], [Math.cos(ang), 0, Math.sin(ang)], [s, (y - yy) / w, u], M.FALL, i / 12); }
    for (let j = 0; j < N; j++) { const q = k0 + j * 2; falls.t(q, q + 1, q + 2); falls.t(q + 1, q + 3, q + 2); }
    for (let j = 0; j < 9; j++) { const c = [ex + Math.cos(ang) * r * 0.12 + (rnd() - 0.5) * w * 5, WY + rnd() * w * 1.6, ez + Math.sin(ang) * r * 0.12 + (rnd() - 0.5) * w * 5], s = w * (2.2 + rnd() * 2.2); const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => falls.v(c, [u, v, s], [u, v, rnd()], M.PUFF, i / 12))[0]; falls.t(k, k + 1, k + 2); falls.t(k, k + 2, k + 3); }
  });

  // ---------- 19. la vie : un château, des montgolfières, des oiseaux ----------
  const life = mesh();
  {
    const [cx, cy, cz] = [300, 47.6, -44], ST = hex('#cfc3b4'), RF = hex('#7a3f5c'), S = 0.92;
    const tower = (x, z, r, h, roof = 1) => { x = cx + x * S; z = cz + z * S; r *= S; h *= S; lathe(life, [x, cy - 2, z], [[r * 1.12, 0], [r, 3], [r, h], [r * 1.22, h + 0.5], [r * 1.22, h + 1.6], [r * 1.05, h + 1.6]], 18, () => ST, M.WALL); if (roof) lathe(life, [x, cy - 2 + h + 1.5, z], [[r * 1.4, 0], [r * 0.7, r * 1.7], [0.02, r * 3.6]], 18, () => RF, M.PLAIN); };
    const wall = (x0, z0, x1, z1, h) => { box(life, [cx + Math.min(x0, x1) * S - 0.6, cy - 2, cz + Math.min(z0, z1) * S - 0.6], [cx + Math.max(x0, x1) * S + 0.6, cy - 2 + h * S, cz + Math.max(z0, z1) * S + 0.6], ST, M.WALL); };
    wall(-11, -9, -11, 9, 8); wall(11, -9, 11, 9, 8); wall(-11, -9, 11, -9, 8); wall(-11, 9, 11, 9, 8); box(life, [cx - 6, cy - 2, cz - 5], [cx + 6, cy + 13, cz + 5], ST, M.WALL);
    tower(-11, -9, 2.4, 13); tower(-11, 9, 2.4, 14); tower(11, -9, 2.4, 15); tower(11, 9, 2.4, 13); tower(-6, -4, 2.0, 21); tower(-5, 5, 1.7, 25); tower(4, 0, 3.3, 31); tower(3, -5.5, 1.5, 24); tower(7, 5, 1.8, 19);
  }
  const BALLOONS = [[122, 17, -30, 2.6, 0], [131, 25, -48, 3.0, 1], [112, 12, -22, 1.6, 2], [168, 20, 15, 3.0, 3], [196, 38, -8, 3.4, 1], [228, 30, 24, 3.4, 0], [275, 74, 5, 5, 2], [190, 16, -16, 2.2, 3]];
  const balloon = mesh(); {
    const prof = [[0.16, -1.32], [0.3, -1.12], [0.62, -0.7], [0.9, -0.2], [1.0, 0.2], [0.93, 0.56], [0.7, 0.86], [0.38, 1.02], [0.001, 1.08]];
    lathe(balloon, [0, 0, 0], prof, 32, (u, w) => [u, w, 0], M.CLOTH); box(balloon, [-0.14, -1.78, -0.14], [0.14, -1.55, 0.14], hex('#7a5230'), M.PLAIN);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(balloon, [a * 0.13 - 0.008, -1.56, b * 0.13 - 0.008], [a * 0.13 + 0.008, -1.25, b * 0.13 + 0.008], hex('#4a3524'), M.PLAIN);
  }
  const BIRDS = []; for (let i = 0; i < 26; i++) { const f = i < 13 ? 0 : 1, j = i % 13, s = j % 2 ? 1 : -1, r = Math.ceil(j / 2); BIRDS.push({ f, x: -r * 1.5 - rnd() * 0.5, z: s * r * 1.2 + rnd() * 0.4, y: rnd() * 0.5, ph: rnd() * TAU }); }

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
  const coin = mesh(); lathe(coin, [0, 0, 0], [[0.001, 0.06], [0.2, 0.06], [0.24, 0.045], [0.29, 0.06], [0.31, 0.03], [0.31, -0.03], [0.29, -0.06], [0.24, -0.045], [0.2, -0.06], [0.001, -0.06]], 30, () => hex('#ffc628'), M.GOLD);

  // la carte des rives : la distance de chaque point du lac au rocher le plus proche (pour l'écume)
  const SH = { x0: -20, z0: -90, w: 512, h: 384, s: 0.5 }; { const a = new Uint8Array(SH.w * SH.h); for (let j = 0; j < SH.h; j++) for (let i = 0; i < SH.w; i++) { const x = SH.x0 + i * SH.s, z = SH.z0 + j * SH.s; let d = 9; for (const s of STACKS) { if (Math.abs(x - s.x) > s.hx + 9 || Math.abs(z - s.z) > s.hz + 9) continue; const kx = (x - s.x) / s.hx, kz = (z - s.z) / s.hz, q = Math.pow(kx ** 4 + kz ** 4, 0.25); d = Math.min(d, Math.max(0, (q - 1.32) * Math.min(s.hx, s.hz))); } a[j * SH.w + i] = Math.min(255, d / 6 * 255); } SH.data = a; }
  // l'eau : un grand disque
  const water = mesh(); { const NA = 96, NR = 40; for (let j = 0; j < NR; j++) { const r = j ? 4 * Math.pow(4000 / 4, (j - 1) / (NR - 2)) : 0; for (let i = 0; i <= NA; i++) { const a = i / NA * TAU; water.v([90 + Math.cos(a) * r, WY, Math.sin(a) * r], [0, 1, 0], [0, 0, 0], 0); } } for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; water.t(a, b, a + 1); water.t(a + 1, b, b + 1); } }
  // les sapins, au même format que le reste
  const PINE = window.PINES.LOD.map((l) => { const n = l.verts.length / 10, v = new Float32Array(n * 11); for (let i = 0; i < n; i++) { const s = i * 10, k = l.verts[s + 8]; v.set([l.verts[s], l.verts[s + 1], l.verts[s + 2], l.verts[s + 3], l.verts[s + 4], l.verts[s + 5], l.verts[s + 6], l.verts[s + 7], 0, k ? M.NEEDLE : M.BARK, l.verts[s + 9]], i * 11); if (!k) v.set([0.08, 0.045, 0.03], i * 11 + 6); } return { verts: v, idx: l.idx }; });

  window.WORLD = { M, WY, boxes: pack(boxes), toy: pack(toy), terrain, rocks: pack(rocks), isles: pack(isles), falls: pack(falls), life: pack(life), balloon: pack(balloon), BALLOONS, BIRDS, dog: { ...pack(dm), parts, vs }, coin: pack(coin), water: pack(water), SH,
    PINE, CHERRY, BLADE, FLOWER, pineInst, pineFar, cherryInst, islesPine, islesCherry, grass, flowers, terrainH, rnd };
})();
