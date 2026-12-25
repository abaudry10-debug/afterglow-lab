// La géométrie des versions 6 à 20, construite en code : le relief autour du lac, la forêt, le décor en polygones, Pixel, la bombe, les boules de feu.
// Sommet : position (3), normale (3), couleur (3), matière (1), ombre interne (1) = 11 flottants.
(function () {
  const P = window.PLAN, { clamp, sm, lerp } = P, TAU = Math.PI * 2;
  const M = { PLAIN: 0, SNOW: 1, NEEDLE: 2, BARK: 3, DOG: 4, EYE: 5, BOMB: 6, FUSE: 7, BALL: 8, CHUNK: 9, ICE: 10 };
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  // le même bruit que fire/relief.cpp : le rivage doit tomber au même endroit
  const hs = (x, y) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); const p = lerp(hs(i, j), hs(i + 1, j), a), q = lerp(hs(i, j + 1), hs(i + 1, j + 1), a); return p + (q - p) * b; };
  const fbm = (x, y, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y); const X = 1.6 * x + 1.2 * y + 3.1; y = -1.2 * x + 1.6 * y + 7.7; x = X; a *= 0.5; } return s; };
  const Rl = (a) => 162 + 26 * Math.sin(a * 2 + 0.6) + 15 * Math.sin(a * 3 + 2.1) + 9 * Math.sin(a * 5 + 1), A0 = Math.atan2(60, -152), DR = Math.hypot(152, 60) - Rl(A0);
  // un îlot avec quelques sapins, à gauche de l'image de fin
  const ISLE = [22.5, -15.5, 4.6];
  const lake = (x, z) => { const dx = x - 152, dz = z + 60; return Math.max(ISLE[2] - Math.hypot(x - ISLE[0], (z - ISLE[1]) * 1.25), Math.hypot(dx, dz) - Rl(Math.atan2(dz, dx)) - 14 * (fbm(x * 0.02 + 9, z * 0.02, 3) - 0.45) - DR * Math.exp(-(x * x + z * z) / 8100)); };
  const HN = 2048, HC = 2.5, HX = -1500, HZ = -3300; let HM = null;
  const map = (x, z) => { const u = clamp((x - HX) / HC, 0, HN - 2), v = clamp((z - HZ) / HC, 0, HN - 2), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = i + HN * j; return lerp(lerp(HM[q], HM[q + 1], a), lerp(HM[q + HN], HM[q + HN + 1], a), b); };
  function height(x, z) { // près du rivage : la formule, sans l'escalier de la carte
    const d = lake(x, z); if (d < -1.5) return -0.6; const e = Math.max(0, d);
    const bump = 0.10 * (fbm(x * 0.55, z * 0.55, 3) - 0.45) + 0.42 * (fbm(x * 0.13 + 5, z * 0.13, 3) - 0.45), near = Math.exp(-(x * x + z * z) / 5);
    const shore = lerp(-0.6, 0, sm((d + 1.5) / 1.5)) + 0.10 * sm(e / 0.9) + bump * sm(e / 5) * (1 - near) + 1.5 * sm((e - 3) / 30) + e * 0.02;
    return d > 45 ? map(x, z) : lerp(shore, map(x, z), sm((d - 18) / 27));
  }

  function mesh() { const V = [], I = []; return { V, I, v: (p, n, c, m, ao = 1) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, ao); return V.length / 11 - 1; }, t: (a, b, c) => I.push(a, b, c) }; }
  const pack = (m) => ({ verts: new Float32Array(m.V), idx: new Uint32Array(m.I) });
  function box(m, a, b, col, mat, top = col, ao = 1) {
    const [x0, y0, z0] = a, [x1, y1, z1] = b, f = (p, q, r, s, n, c) => { const k = [p, q, r, s].map((e) => m.v(e, n, c, mat, ao))[0]; m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); };
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col); f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col); f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], top); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col);
  }
  function cone(m, x, y, z, r, h, seg, c, mat = M.PLAIN, tw = 0) { // facettes plates
    for (let i = 0; i < seg; i++) { const a = (i + tw) / seg * TAU, b = (i + 1 + tw) / seg * TAU, A = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], B = [x + Math.cos(b) * r, y, z + Math.sin(b) * r], C = [x, y + h, z], n = norm([Math.cos((a + b) / 2) * h, r, Math.sin((a + b) / 2) * h]); const k = m.v(A, n, c, mat); m.v(B, n, c, mat); m.v(C, n, c, mat); m.t(k, k + 1, k + 2); }
  }
  // ---------- 6 à 8 : le décor en polygones ----------
  const toy = mesh(); { const SN = hex('#eef4fb'), SN2 = hex('#d6e4f4');
    box(toy, [-400, -4, -900], [900, 0, 200], SN, M.PLAIN, SN); box(toy, [-14, 0, -7], [1.4, 0.10, 7], SN2, M.PLAIN, SN);
    for (let i = 0; i < 30; i++) { const a = -0.45 + i * 0.083 + rnd() * 0.04, d = 300 + rnd() * 200, x = Math.sin(a) * d, z = -Math.cos(a) * d, h = 70 + rnd() * 110, r = h * (0.75 + 0.2 * rnd()), c = hex(['#7d97c9', '#8ca5d4', '#6f8abf'][i % 3]); cone(toy, x, -2, z, r, h, 6, c, M.PLAIN, rnd()); cone(toy, x, -2 + h * 0.60, z, r * 0.42, h * 0.415, 6, hex('#ffffff'), M.PLAIN, rnd()); }
    for (let i = 0; i < 260; i++) { const a = -0.5 + rnd() * 2.6, d = 34 + Math.pow(rnd(), 0.7) * 190, x = Math.sin(a) * d, z = -Math.cos(a) * d, s = 3.4 + rnd() * 3.6; if (Math.abs(z) < 16 && x > -3) continue; box(toy, [x - 0.35, 0, z - 0.35], [x + 0.35, s * 0.5, z + 0.35], hex('#6b4a34'), M.PLAIN); for (let j = 0; j < 3; j++) { const g = hex(i % 3 ? '#2f7d5b' : '#3a8f68'), y = s * (0.38 + j * 0.60), r = s * (0.60 - j * 0.14); cone(toy, x, y, z, r, s * 0.92, 7, g, M.PLAIN, j * 0.4); cone(toy, x, y + s * 0.46, z, r * 0.52, s * 0.47, 7, SN, M.PLAIN, j * 0.4); } }
    for (let i = 0; i < 16; i++) { const a = -0.4 + i * 0.16 + rnd() * 0.1, d = 260, x = Math.sin(a) * d, z = -Math.cos(a) * d, y = 95 + rnd() * 90, s = 8 + rnd() * 8; box(toy, [x - s * 1.7, y, z - s], [x + s * 1.7, y + s * 0.6, z + s], [1, 1, 1], M.PLAIN); box(toy, [x - s, y + s * 0.6, z - s * 0.7], [x + s * 0.8, y + s * 1.1, z + s * 0.7], [1, 1, 1], M.PLAIN); } }

  // ---------- 9 : le vrai relief, en éventail devant la caméra ----------
  const terrain = {}, tex = {};
  function buildTerrain(buf) {
    const raw = new Uint16Array(buf); HM = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) HM[i] = raw[i] / 65.535 - 5;
    const NA = 1400, NR = 420, a0 = -0.95, a1 = 2.65, V = new Float32Array((NA + 1) * NR * 11), I = new Uint32Array(NA * (NR - 1) * 6), HH = new Float32Array((NA + 1) * NR); let q = 0, o = 0;
    for (let j = 0; j < NR; j++) { const r = 0.4 * Math.pow(3000 / 0.4, j / (NR - 1)); for (let i = 0; i <= NA; i++) { const a = lerp(a0, a1, i / NA), x = -13 + Math.sin(a) * r, z = 11 - Math.cos(a) * r, k = j * (NA + 1) + i; HH[k] = height(x, z); V[o] = x; V[o + 1] = HH[k]; V[o + 2] = z; V[o + 4] = 1; V[o + 9] = M.SNOW; V[o + 10] = 1; o += 11; } }
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NA; i++) { const k = j * (NA + 1) + i, g = (a, b) => [V[b * 11] - V[a * 11], V[b * 11 + 1] - V[a * 11 + 1], V[b * 11 + 2] - V[a * 11 + 2]], L = i ? k - 1 : k, R = i < NA ? k + 1 : k, U = j < NR - 1 ? k + NA + 1 : k, D = j ? k - NA - 1 : k; let n = norm(cross(g(L, R), g(D, U))); if (n[1] < 0) n = n.map((e) => -e); V[k * 11 + 3] = n[0]; V[k * 11 + 4] = n[1]; V[k * 11 + 5] = n[2]; }
    const cols = new Uint32Array(NA + 1); for (let i = 0; i < NA; i++) { cols[i] = q; for (let j = 0; j < NR - 1; j++) { const a = j * (NA + 1) + i, b = a + NA + 1; if (HH[a] < -0.55 && HH[b] < -0.55 && HH[a + 1] < -0.55 && HH[b + 1] < -0.55) continue; I[q] = a; I[q + 1] = b; I[q + 2] = a + 1; I[q + 3] = a + 1; I[q + 4] = b; I[q + 5] = b + 1; q += 6; } } cols[NA] = q; // par colonnes : on ne dessine que l'éventail visible
    Object.assign(terrain, { NA, cols, a0, a1 }); terrain.verts = V; terrain.idx = I.subarray(0, q);
    // carte des pentes et des hauteurs, pour les normales par pixel : RVBA = pente x, pente z, hauteur, creux
    const T = new Float32Array(HN * HN * 4); for (let j = 1; j < HN - 1; j++) for (let i = 1; i < HN - 1; i++) { const k = i + HN * j, h = HM[k]; T[k * 4] = (HM[k + 1] - HM[k - 1]) / (2 * HC); T[k * 4 + 1] = (HM[k + HN] - HM[k - HN]) / (2 * HC); T[k * 4 + 2] = h; const R = 5; T[k * 4 + 3] = i > R && j > R && i < HN - R && j < HN - R ? (HM[k + R] + HM[k - R] + HM[k + HN * R] + HM[k - HN * R]) / 4 - h : 0; }
    tex.rel = T; plant();
  }
  // ---------- 11 : la forêt ----------
  const near = [], mid = [], far = [];
  function plant() {
    seed = 5; const add = (x, z, s) => near.push([x, height(x, z) - 0.15, z, s, rnd() * TAU, rnd()]);
    // les arbres placés à la main : ils cadrent l'image de fin et le bord gauche des vues de côté
    for (const [x, z, s] of [[-2.0, -9.5, 0.62], [3.5, -15.5, 0.50], [-6.5, -14, 0.74], [-9, -8.5, 0.55], [9, 13.5, 0.60], [5.0, 10.2, 0.46], [16, 20.5, 0.72], [24, 26, 0.66], [1.0, -21, 0.70], [-12, -20, 0.8], [35, 34, 0.8], [12, 25, 0.8], [1.5, 15.5, 0.70], [-13, -3.5, 0.62], [-15, -12, 0.7], [-4, -25, 0.85], [47, 44, 0.8], [28, 38, 0.9], [21.4, -15.9, 0.50], [23.6, -14.4, 0.36], [24.6, -16.9, 0.43], [20.2, -14.0, 0.25]]) { if (lake(x, z) > 1.2) add(x, z, s); else { let zz = z; for (let i = 0; i < 60 && lake(x, zz) < 1.6; i++) zz += Math.sign(z) * 0.5; if (lake(x, zz) > 1) add(x, zz, s); } }
    const taken = new Map(), key = (x, z) => Math.floor(x / 3.2) * 100003 + Math.floor(z / 3.2);
    for (let i = 0; i < 700000 && mid.length + far.length < 60000; i++) {
      const a = -0.75 + rnd() * 3.2, r = 14 * Math.pow(1700 / 14, Math.pow(rnd(), 0.62)), x = -5 + Math.sin(a) * r, z = 5 - Math.cos(a) * r, d = lake(x, z); if (d < 5 || (Math.hypot(x, z) < 26)) continue; const k = key(x, z); if (taken.has(k)) continue; const h = height(x, z);
      const sl = Math.hypot(height(x + 3, z) - h, height(x, z + 3) - h) / 3, den = fbm(x * 0.011 + 3, z * 0.011, 3); if (sl > 0.72 || h > 150 + 60 * rnd() || den < 0.33 + 0.10 * rnd() * (d < 40 ? 0 : 1) + h * 0.0009) continue; taken.set(k, 1);
      const e = [x, h - 0.3, z, (0.55 + 0.45 * rnd()) * (1 - 0.3 * clamp(h / 200)) * (d < 14 ? 0.8 : 1), rnd() * TAU, rnd()], R = Math.hypot(x, z); (R < 330 ? mid : far).push(e);
    }
  }
  const PINE = window.PINES.LOD.map((l) => { const n = l.verts.length / 10, v = new Float32Array(n * 11); for (let i = 0; i < n; i++) { const s = i * 10, k = l.verts[s + 8]; v.set([l.verts[s], l.verts[s + 1], l.verts[s + 2], l.verts[s + 3], l.verts[s + 4], l.verts[s + 5], l.verts[s + 6], l.verts[s + 7], 0, k ? M.NEEDLE : M.BARK, l.verts[s + 9]], i * 11); if (!k) v.set([0.07, 0.045, 0.032], i * 11 + 6); } return { verts: v, idx: l.idx }; });

  // ---------- la glace : une grande nappe à y = 0 ----------
  const ice = mesh(); { const NA = 120, NR = 60; for (let j = 0; j < NR; j++) { const r = 0.5 * Math.pow(420 / 0.5, j / (NR - 1)); for (let i = 0; i <= NA; i++) { const a = i / NA * TAU; ice.v([Math.cos(a) * r, 0, Math.sin(a) * r], [0, 1, 0], [0, 0, 0], M.ICE); } } for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; ice.t(a, b, a + 1); ice.t(a + 1, b, b + 1); } }

  // ---------- des boules (icosphères) : à facettes pour la 3D des débuts, lisses ensuite ----------
  function ico(n, flat) { const t = (1 + Math.sqrt(5)) / 2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let s = 0; s < n; s++) { const c = {}, md = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; return c[k] ??= V.push(norm([0, 1, 2].map((i) => (V[a][i] + V[b][i]) / 2))) - 1; }; F = F.flatMap(([a, b, d]) => { const x = md(a, b), y = md(b, d), z = md(d, a); return [[a, x, z], [b, y, x], [d, z, y], [x, y, z]]; }); }
    const m = mesh(); if (flat) for (const f of F) { const n0 = norm([0, 1, 2].map((i) => V[f[0]][i] + V[f[1]][i] + V[f[2]][i])); const k = f.map((i) => m.v(V[i], n0, [1, 1, 1], M.BALL))[0]; m.t(k, k + 1, k + 2); } else { V.forEach((p) => m.v(p, p, [1, 1, 1], M.BALL)); F.forEach((f) => m.t(...f)); } return pack(m); }
  const chunk = mesh(); { const c = [1, 1, 1], p = [[-1, -0.7, -0.8], [0.9, -0.9, -0.7], [1, -0.6, 0.8], [-0.8, -1, 0.9], [-0.7, 0.8, -0.9], [0.8, 0.6, -1], [0.7, 1, 0.7], [-1, 0.7, 0.8]]; for (const [a, b, d, e] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]) { let n = norm(cross(p[b].map((x, i) => x - p[a][i]), p[d].map((x, i) => x - p[a][i]))); if (n[0] * p[a][0] + n[1] * p[a][1] + n[2] * p[a][2] < 0) n = n.map((x) => -x); const k = [a, b, d, e].map((i) => m2(p[i], n))[0]; chunk.t(k, k + 1, k + 2); chunk.t(k, k + 2, k + 3); } function m2(q, n) { return chunk.v(q, n, c, M.CHUNK); } }

  // ---------- la bombe : ronde, noire, un col et une mèche ----------
  const bomb = mesh(); { const lathe = (prof, seg, c, mat) => { const v0 = bomb.V.length / 11; prof.forEach(([r, y], j) => { const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)], n = norm([q[1] - p[1], -(q[0] - p[0]), 0]); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; bomb.v([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * Math.abs(n[0]), n[1] * Math.sign(n[0] || 1), Math.sin(a) * Math.abs(n[0])], c, mat); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; bomb.t(a, b, a + 1); bomb.t(a + 1, b, b + 1); } };
    const S = []; for (let i = 0; i <= 18; i++) { const a = -Math.PI / 2 + i / 18 * Math.PI * 0.93; S.push([0.28 * Math.cos(a), 0.28 * Math.sin(a)]); } lathe(S, 28, hex('#23262f'), M.BOMB); lathe([[0.10, 0.25], [0.10, 0.34], [0.07, 0.345], [0.001, 0.345]], 18, hex('#5a616e'), M.BOMB);
    let v0 = null; for (let j = 0; j <= 8; j++) { const u = j / 8, c = [0.10 * u * u, 0.34 + 0.17 * u - 0.05 * u * u, 0]; const k = bomb.V.length / 11; for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU; bomb.v([c[0] + 0.016 * Math.cos(a), c[1], 0.016 * Math.sin(a)], [Math.cos(a), 0.2, Math.sin(a)], hex('#c9b48a'), M.FUSE); } if (v0 !== null) for (let i = 0; i < 6; i++) { bomb.t(v0 + i, k + i, v0 + i + 1); bomb.t(v0 + i + 1, k + i, k + i + 1); } v0 = k; } }
  const FUSE_TIP = [0.10, 0.46, 0];

  // ---------- Pixel en voxels : corps, tête, oreilles, queue, 4 pattes ----------
  const DOG = window.PIXEL_DOG, vs = 0.084, parts = {}, dm = mesh();
  for (const part of ['body', 'head', 'earl', 'earr', 'tail', 'fl', 'fr', 'bl', 'br']) {
    const i0 = dm.I.length;
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return; const leg = r >= 12, tail = !leg && c <= 2, ear = r <= 1, head = !ear && r <= 6 && c >= 9, w = leg ? (r, c >= 8 ? 'f' : 'b') : tail ? 'tail' : ear ? (c <= 11 ? 'earl' : 'earr') : head ? 'head' : 'body';
      if (leg ? part.length !== 2 || part[0] !== w : part !== w) return;
      const col = hex(ch === 'a' ? '#262a38' : DOG.pal[ch]), y = (13 - r) * vs, x = (c - 8) * vs, bx = (z0, z1, mt = ch === 'f' ? M.EYE : M.DOG) => box(dm, [x, y, z0 * vs], [x + vs, y + vs, z1 * vs], col, mt);
      if (leg) return part[1] === 'l' ? bx(-3, -1) : bx(1, 3); if (tail) return bx(-0.7, 0.7); if (ear) { if (c <= 11) bx(-2.6, -1.4); else bx(1.4, 2.6); return; }
      let d = 3; if (r >= 7 && r <= 11) d = 3.6; bx(-d, d); if (ch === 'f') bx(d - 0.7, d + 0.15);
    }));
    parts[part] = [i0, dm.I.length - i0];
  }
  window.WORLD = { M, hex, rnd, lake, height, fbm, vn, buildTerrain, terrain, tex, HN, HC, HX, HZ, near, mid, far, toy: pack(toy), ice: pack(ice), ballF: ico(1, 1), ballS: ico(4, 0), chunk: pack(chunk), bomb: pack(bomb), FUSE_TIP, PINE, dog: { ...pack(dm), parts, vs } };
})();
