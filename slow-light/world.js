// La géométrie du clip « What if light was SLOW? », construite en code : une baie, son village blanc en terrasses, une digue à arches, la lampe, le miroir, Pixel.
// Le décor est fixe : un seul maillage, donc ses ombres (lampe et soleil) sont calculées une seule fois.
// Tout est découpé en petits morceaux : pendant la course, chaque sommet est déplacé par l'aberration de la lumière.
// Sommet : position (3), normale (3), couleur (3), matière (1), ombre interne (1) = 11 flottants. Outils repris de animal-eyes/world.js.
(function () {
  const P = window.PLAN, { clamp, sm, FLOOR, LAMP, BTN, LANE, MIRROR } = P, TAU = Math.PI * 2;
  const M = { PLAIN: 0, WALL: 1, GROUND: 2, STONE: 3, LEAF: 4, CYPRESS: 5, DOG: 6, EYE: 7, GLOBE: 8, MIRROR: 9, BUTTON: 10, CLOTH: 11, GLASS: 12 };
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const l = (p, q, u) => p + (q - p) * u; return l(l(h2(i, j), h2(i + 1, j), a), l(h2(i, j + 1), h2(i + 1, j + 1), a), b); };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; a *= 0.5; } return s; };

  function mesh() { const V = [], I = []; return { V, I, v: (p, n, c, m, ao = 1) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, ao); return V.length / 11 - 1; }, t: (a, b, c) => I.push(a, b, c) }; }
  const pack = (m) => ({ verts: new Float32Array(m.V), idx: new Uint32Array(m.I) });
  function face(m, o, u, v, n, col, mat, sub, ao0 = 1, ao1 = 1) { // un rectangle, découpé en carreaux de `sub` mètres
    const nu = Math.max(1, Math.ceil(Math.hypot(...u) / sub)), nv = Math.max(1, Math.ceil(Math.hypot(...v) / sub)), k = m.V.length / 11;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) m.v([0, 1, 2].map((c) => o[c] + u[c] * i / nu + v[c] * j / nv), n, col, mat, ao0 + (ao1 - ao0) * j / nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i, b = a + nu + 1; m.t(a, a + 1, b); m.t(a + 1, b + 1, b); }
  }
  function box(m, a, b, col, mat, o = {}) { // o : ry et pos (placement), top, sub, ao (ombre au pied)
    const { ry = 0, pos = [0, 0, 0], top = col, sub = 2.5, ao = 1, topMat = mat } = o, c = Math.cos(ry), s = Math.sin(ry), R = (p) => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]], X = (p) => R(p).map((e, i) => e + pos[i]);
    const [x0, y0, z0] = a, [x1, y1, z1] = b, w = x1 - x0, h = y1 - y0, d = z1 - z0, f = (p, u, v, n, cl, mt, a0, a1) => face(m, X(p), R(u), R(v), R(n), cl, mt, sub, a0, a1);
    f([x0, y0, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], col, mat, ao, 1); f([x1, y0, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], col, mat, ao, 1); f([x1, y0, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], col, mat, ao, 1); f([x0, y0, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], col, mat, ao, 1);
    f([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], top, topMat, 1, 1); f([x0, y0, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], col, mat, 0.5, 0.5);
  }
  function lathe(m, c, prof, seg, col, mat, a0 = 0, a1 = TAU, ao = 1) { // surface de révolution : prof = [[r, y], …]
    const v0 = m.V.length / 11, n = prof.length; prof.forEach(([r, y], j) => { const p = prof[Math.max(0, j - 1)], q = prof[Math.min(n - 1, j + 1)], nr = q[1] - p[1], ny = p[0] - q[0]; for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, k = norm([Math.cos(a) * nr, ny, Math.sin(a) * nr]); m.v([c[0] + Math.cos(a) * r, c[1] + y, c[2] + Math.sin(a) * r], k, col, mat, ao); } });
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
  }

  // ---------- la baie : des collines en terrasses au nord, plus basses au sud, une île au bout de la digue, des montagnes au loin ----------
  const STEP = 3.4;
  function rise(x, z) {
    const n = -z - 17 - 3.5 * Math.sin(x * 0.075 + 1) - 2 * Math.sin(x * 0.19), N = n > 0 ? 50 * (1 - Math.exp(-n / 44)) * (1 - 0.9 * sm((x - 62) / 50)) : n * 0.3;
    const s = z - 33 - 4 * Math.sin(x * 0.06), S = s > 0 ? 17 * (1 - Math.exp(-s / 30)) * (1 - 0.85 * sm((x - 70) / 40)) : s * 0.3;
    const w = -x - 38 - 3 * Math.sin(z * 0.1), Wt = w > 0 ? 40 * (1 - Math.exp(-w / 40)) : w * 0.3, e = 27 - Math.hypot((x - 143) * 0.95, z - 2), E = e > 0 ? 19 * (1 - Math.exp(-e / 14)) : e * 0.3;
    return Math.max(N, S, Wt, E);
  }
  function groundH(x, z) {
    let h = rise(x, z); if (h > 0.6) { h += 2.4 * (fbm(x * 0.05, z * 0.05, 3) - 0.45); const q = h / STEP, i = Math.floor(q), f = q - i; h = STEP * (i + 0.12 * f + 0.88 * sm((f - 0.66) / 0.28)) + 0.5; }
    const far = Math.hypot(x - 30, z), e = far - 260; if (e > 0) { let q = 0, a = 0.5, f = 0.0045; for (let k = 0; k < 6; k++) { const v = 1 - Math.abs(2 * n2(x * f + k * 13.7, z * f + k * 5.1) - 1); q += a * v * v; f *= 2.05; a *= 0.5; } h = Math.max(h * (1 - sm(e / 120)), 0) + sm(e / 500) * (150 * Math.pow(q, 1.4)) * (1 - 0.75 * sm((x / far - 0.55) / 0.3)); h -= 3 * (1 - sm(e / 160)); }
    return Math.max(h, -4);
  }
  const m = mesh(), terrain = {};
  { const NA = 720, NR = 330, V = new Float32Array((NA + 1) * NR * 11), I = new Uint32Array(NA * (NR - 1) * 6), cx = 30; let o = 0, q = 0;
    for (let j = 0; j < NR; j++) { const r = j < 250 ? 14 + j * 0.62 : 169 * Math.pow(1600 / 169, (j - 249) / (NR - 250)); for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * TAU, x = cx + Math.cos(a) * r, z = Math.sin(a) * r, d = Math.max(0.22, r * 0.004), n = norm([groundH(x - d, z) - groundH(x + d, z), 2 * d, groundH(x, z - d) - groundH(x, z + d)]); V.set([x, groundH(x, z), z, n[0], n[1], n[2], 0, 0, 0, M.GROUND, 1], o); o += 11; } }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    terrain.verts = V; terrain.idx = I; }
  const water = mesh(); { const ax = (a, b, s) => { const L = []; for (let v = a; v <= b; v += s) L.push(v); let d = s; let lo = a, hi = b; while (hi < 2400) { d *= 1.25; hi += d; lo -= d; L.push(hi); L.unshift(lo); } return L; }, X = ax(-30, 130, 1.3), Z = ax(-16, 22, 1.3); for (const z of Z) for (const x of X) water.v([x, 0, z], [0, 1, 0], [0, 0, 0], 0); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = j * X.length + i, b = a + X.length; water.t(a, b, a + 1); water.t(a + 1, b, b + 1); } }

  // ---------- la digue, ses arches et ses fanions ----------
  const STO = hex('#d8cdb8'), WH = hex('#f3efe6'), BLUE = hex('#1f63c4'), WOOD = hex('#6b4a32'), DARK = hex('#101a33'), X0 = -11, X1 = 121, ZA = LANE - 3, ZB = LANE + 3;
  box(m, [X0, -2, ZA], [X1, FLOOR, ZB], STO, M.STONE, { sub: 0.9, ao: 0.4 });
  lathe(m, [0, 0, -1.6], [[5.0, -2], [5.0, FLOOR - 0.25], [5.15, FLOOR - 0.2], [5.15, FLOOR - 0.01], [0.01, FLOOR - 0.01]], 60, STO, M.STONE); face(m, [-5, FLOOR + 0.004, 0.6], [10, 0, 0], [0, 0, -4.4], [0, 1, 0], STO, M.STONE, 1);
  const wallEdge = (z) => { for (let x = X0; x < X1; x += 2) { if (z < LANE && x > -6 && x < 5) continue; box(m, [x, FLOOR, z - 0.14], [x + 0.28, FLOOR + 0.62, z + 0.14], WH, M.WALL, { sub: 0.8 }); } }; wallEdge(ZA + 0.2); wallEdge(ZB - 0.2);
  const FC = ['#e8302a', '#ff9a1f', '#ffd52e', '#2fb34a', '#2277e6', '#8a4be0', '#f25a9c'].map(hex), arches = [];
  for (let x = 12; x < X1 - 4; x += 8) { arches.push(x); const w = 0.45, R = 3.1, yb = FLOOR + 2.3, c = arches.length % 2 ? WH : hex('#f7d9b8');
    for (const s of [-1, 1]) box(m, [x - w, FLOOR, LANE + s * R - 0.42], [x + w, yb, LANE + s * R + 0.42], c, M.WALL, { sub: 0.7, ao: 0.6 });
    const NN = 26; for (let i = 0; i < NN; i++) { const a = i / NN * Math.PI, b = (i + 1) / NN * Math.PI, p = (r, t, xx) => [xx, yb + Math.sin(t) * r, LANE + Math.cos(t) * r], q4 = (A, B, C, D, n) => { const k = m.v(A, n[0], c, M.WALL); m.v(B, n[1], c, M.WALL); m.v(C, n[1], c, M.WALL); m.v(D, n[0], c, M.WALL); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); }, ra = [0, Math.sin(a), Math.cos(a)], rb = [0, Math.sin(b), Math.cos(b)], r0 = R - 0.42, r1 = R + 0.42;
      q4(p(r0, a, x - w), p(r0, b, x - w), p(r0, b, x + w), p(r0, a, x + w), [ra.map((e) => -e), rb.map((e) => -e)]); q4(p(r1, a, x - w), p(r1, b, x - w), p(r1, b, x + w), p(r1, a, x + w), [ra, rb]); for (const s of [-1, 1]) q4(p(r0, a, x + s * w), p(r0, b, x + s * w), p(r1, b, x + s * w), p(r1, a, x + s * w), [[s, 0, 0], [s, 0, 0]]); }
    if (x + 8 < X1 - 4) for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const u = (i + 0.5) / 11, xx = x + 8 * u, y = FLOOR + 4.5 - 0.9 * Math.sin(u * Math.PI), z = LANE + s * 2.35, col = FC[(i + arches.length) % 7]; for (const [q, d] of [[0, 1], [0.01, -1]]) { const k = m.v([xx - 0.24, y, z + q], [0, 0.1, d], col, M.CLOTH); m.v([xx + 0.24, y, z + q], [0, 0.1, d], col, M.CLOTH); m.v([xx, y - 0.62, z + q], [0, 0.1, d], col, M.CLOTH); m.t(k, k + 1, k + 2); } } }

  // ---------- la lampe et le miroir ----------
  lathe(m, [LAMP[0], FLOOR, LAMP[2]], [[0.46, 0], [0.46, 0.14], [0.3, 0.24], [0.2, 0.5], [0.11, 0.7], [0.09, 2.95], [0.16, 3.02], [0.28, 3.14], [0.31, 3.24], [0.01, 3.26]], 22, hex('#20283c'), M.PLAIN);
  { const pr = []; for (let j = 0; j <= 18; j++) { const a = j / 18 * Math.PI; pr.push([Math.max(0.001, Math.sin(a)) * 0.52, -Math.cos(a) * 0.52]); } lathe(m, LAMP, pr, 28, [1, 1, 1], M.GLOBE); lathe(m, [LAMP[0], LAMP[1] + 0.48, LAMP[2]], [[0.26, 0], [0.22, 0.1], [0.05, 0.22], [0.001, 0.3]], 16, hex('#20283c'), M.PLAIN); }
  const GOLD = hex('#a87a3a'), my = FLOOR + 0.12, mh = 3.9, mw = 2.0; for (const s of [-1, 1]) box(m, [MIRROR - 0.16, FLOOR, LANE + s * mw - 0.13], [MIRROR + 0.12, my + mh + 0.15, LANE + s * mw + 0.13], GOLD, M.PLAIN, { sub: 1 }); box(m, [MIRROR - 0.16, my + mh, LANE - mw - 0.13], [MIRROR + 0.12, my + mh + 0.26, LANE + mw + 0.13], GOLD, M.PLAIN, { sub: 1 }); box(m, [MIRROR - 0.16, FLOOR, LANE - mw], [MIRROR + 0.12, my, LANE + mw], GOLD, M.PLAIN, { sub: 1 }); box(m, [MIRROR - 0.14, my, LANE - mw], [MIRROR - 0.06, my + mh, LANE + mw], WOOD, M.PLAIN, { sub: 1 });
  const glass = mesh(); face(glass, [MIRROR, my, LANE + mw - 0.12], [0, 0, -2 * mw + 0.24], [0, mh, 0], [1, 0, 0], [1, 1, 1], M.MIRROR, 1);
  const btn = mesh(); lathe(btn, [0, 0, 0], [[0.62, -0.2], [0.62, 0.1], [0.56, 0.18], [0.4, 0.2], [0.001, 0.2]], 36, hex('#ff2a2a'), M.BUTTON); lathe(m, [BTN[0], FLOOR, BTN[2]], [[0.86, 0], [0.86, 0.06], [0.8, 0.1], [0.66, 0.1], [0.64, 0.02]], 36, hex('#39435e'), M.PLAIN);

  // ---------- la végétation : cyprès, bougainvilliers ----------
  function cypress(x, z, h) { const y = groundH(x, z) - 0.2, pr = []; for (let j = 0; j <= 9; j++) { const u = j / 9; pr.push([Math.max(0.02, h * 0.13 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.88 + 0.10)), 0.8)), 0.25 + h * u]); } lathe(m, [x, y, z], pr, 9, [0.045 + 0.03 * rnd(), 0.115 + 0.04 * rnd(), 0.05], M.CYPRESS); }
  const PINKS = ['#e0218a', '#f04aa8', '#c0189a', '#ff6a5a'].map(hex), GR = hex('#3f7a2a');
  function bush(c, R, n, col) { for (let i = 0; i < n; i++) { const d = norm([rnd() - 0.5, rnd() - 0.35, rnd() - 0.5]), r = Math.pow(rnd(), 0.4), p = [c[0] + d[0] * R[0] * r, c[1] + d[1] * R[1] * r, c[2] + d[2] * R[2] * r], f = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), a = norm(cross(f, [0.2, 0.9, 0.4])), b = cross(f, a), s = 0.10 + 0.09 * rnd(), g = rnd() < 0.25 ? GR : col, nn = norm(d.map((e, k) => e + f[k] * 0.4)); const k = m.v(p.map((e, q) => e + a[q] * s), nn, g, M.LEAF, 0.4 + 0.6 * r); m.v(p.map((e, q) => e + b[q] * s), nn, g, M.LEAF, 0.4 + 0.6 * r); m.v(p.map((e, q) => e - a[q] * s), nn, g, M.LEAF, 0.4 + 0.6 * r); m.v(p.map((e, q) => e - b[q] * s), nn, g, M.LEAF, 0.4 + 0.6 * r); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); } }

  // ---------- le village : des cubes blancs, des dômes bleus, des portes et des volets ----------
  const WALLS = ['#f6f2ea', '#f6f2ea', '#f3ead9', '#fbf7f0', '#f4d9c4', '#f2c9b8', '#e8e6f0'].map(hex), PAINT = ['#1f63c4', '#1b7fb8', '#2a4fa8', '#c23b2e', '#1f8f86'].map(hex), houses = [];
  function house(x, z, big) {
    const e = 1.2, gx = rise(x + e, z) - rise(x - e, z), gz = rise(x, z + e) - rise(x, z - e), ry = Math.atan2(-gx, -gz) + (rnd() - 0.5) * 0.35, w = big ? 3 + rnd() : 1.8 + rnd() * 1.4, d = 1.7 + rnd() * 1.0, h = big ? 5.4 + rnd() * 1.6 : 2.7 + rnd() * 2.6, y = groundH(x, z), pos = [x, y, z], col = WALLS[Math.floor(rnd() * WALLS.length)], pt = PAINT[Math.floor(rnd() * PAINT.length)], o = { ry, pos }, c = Math.cos(ry), s = Math.sin(ry), at = (p) => [c * p[0] + s * p[2] + x, p[1] + y, -s * p[0] + c * p[2] + z];
    houses.push([x, z, y + h]); box(m, [-w, -3.5, -d], [w, h, d], col, M.WALL, { ...o, ao: 0.35 });
    const t = 0.16; box(m, [-w - 0.05, h, d - t], [w + 0.05, h + 0.4, d + 0.05], col, M.WALL, o); box(m, [-w - 0.05, h, -d], [-w + t, h + 0.4, d], col, M.WALL, o); box(m, [w - t, h, -d], [w + 0.05, h + 0.4, d], col, M.WALL, o);
    const win = (cx, cy, ww, hh) => { box(m, [cx - ww - 0.09, cy - hh - 0.09, d - 0.02], [cx + ww + 0.09, cy + hh + 0.09, d + 0.05], WH, M.PLAIN, o); box(m, [cx - ww, cy - hh, d], [cx + ww, cy + hh, d + 0.07], DARK, M.GLASS, o); for (const q of [-1, 1]) box(m, [cx + q * (ww * 1.55) - ww * 0.46, cy - hh, d], [cx + q * (ww * 1.55) + ww * 0.46, cy + hh, d + 0.09], pt, M.PLAIN, o); };
    const fl = h > 4.6 ? 2 : 1; for (let f = 0; f < fl; f++) for (let k = -1; k <= 1; k++) { if (f === 0 && k === 0) { box(m, [-0.46, 0, d], [0.46, 1.95, d + 0.08], pt, M.PLAIN, o); continue; } if (rnd() < 0.85 && w > 2) win(k * w * 0.62, 1.45 + f * 2.5, 0.30, 0.42); }
    const r = rnd(); if (big || r < 0.16) { const R = Math.min(w, d) * 0.86, pr = []; box(m, [-R, h, -R], [R, h + 0.7, R], col, M.WALL, o); for (let j = 0; j <= 9; j++) { const a = j / 9 * Math.PI / 2; pr.push([Math.max(0.01, Math.cos(a) * R * 0.95), h + 0.7 + Math.sin(a) * R]); } lathe(m, [x, y, z], pr, 22, BLUE, M.PLAIN); lathe(m, [x, y + h + 0.7 + R, z], [[0.12, -0.05], [0.07, 0.3], [0.16, 0.42], [0.01, 0.6]], 8, GOLD, M.PLAIN); }
    else if (r < 0.34) { const L = 10, a0 = m.V.length / 11; for (let j = 0; j <= L; j++) for (const zz of [-d, d]) { const a = j / L * Math.PI, n = [Math.cos(a), Math.sin(a), 0]; const p = at([Math.cos(a) * w, h + Math.sin(a) * w * 0.55, zz]), q = [c * n[0], n[1], -s * n[0]]; m.v(p, q, col, M.WALL); } for (let j = 0; j < L; j++) { const a = a0 + j * 2; m.t(a, a + 1, a + 2); m.t(a + 1, a + 3, a + 2); } const f0 = m.v(at([0, h, d]), [s, 0, c], col, M.WALL); for (let j = 0; j <= L; j++) { const a = j / L * Math.PI; m.v(at([Math.cos(a) * w, h + Math.sin(a) * w * 0.55, d]), [s, 0, c], col, M.WALL); } for (let j = 0; j < L; j++) m.t(f0, f0 + 1 + j, f0 + 2 + j); }
    else if (r < 0.6) box(m, [w * 0.25, h, -d * 0.7], [w * 0.25 + 1.5, h + 1.9, d * 0.3], col, M.WALL, o);
    if (rnd() < 0.5) box(m, [-w * 0.7, h, -d * 0.6], [-w * 0.7 + 0.5, h + 1.1, -d * 0.6 + 0.5], col, M.WALL, o);
    if (rnd() < 0.42) { const q = rnd() < 0.5 ? -1 : 1; bush(at([q * w * 0.9, h * (0.35 + 0.4 * rnd()), d + 0.15]), [0.7, 1.3, 0.55], 150, PINKS[Math.floor(rnd() * 4)]); }
  }
  const free = (x, z, r) => houses.every((h) => Math.hypot(h[0] - x, h[1] - z) > r) && !(x > -24 && x < 130 && z > -8 && z < 15);
  const flat = (x, z) => { const a = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([u, v]) => groundH(x + u, z + v)); return Math.max(...a) - Math.min(...a); };
  const big = [[-13, -34], [16, -46], [-30, -58], [38, -36], [143, 4], [8, -72]]; big.forEach(([x, z]) => house(x, z, true));
  for (let i = 0; i < 26000 && houses.length < 330; i++) { const e = rnd(), x = e < 0.72 ? -62 + rnd() * 150 : e < 0.86 ? -40 + rnd() * 130 : 118 + rnd() * 46, z = e < 0.72 ? -18 - Math.pow(rnd(), 1.15) * 80 : e < 0.86 ? 36 + rnd() * 34 : -22 + rnd() * 46, r = rise(x, z); if (r < 1.6 || flat(x, z) > 2.6 || !free(x, z, 5.4)) continue; house(x, z, false); }
  for (let i = 0, k = 0; i < 9000 && k < 420; i++) { const x = -90 + rnd() * 260, z = -110 + rnd() * 200, r = rise(x, z); if (r < 1.2 || !free(x, z, 3.6)) continue; cypress(x, z, 3.2 + rnd() * 4.2); k++; }
  for (let i = 0, k = 0; i < 4000 && k < 170; i++) { const x = -60 + rnd() * 160, z = -20 - rnd() * 60, r = rise(x, z); if (r < 1 || !free(x, z, 3.4)) continue; bush([x, groundH(x, z) + 0.4, z], [1.1, 0.7, 1.1], 60, rnd() < 0.5 ? GR : PINKS[Math.floor(rnd() * 4)]); k++; }
  // les barques
  [[-6.5, -9, 0.5, 0], [6.5, -10.5, -0.4, 1], [11, -6, 0.2, 4], [-13, -7, 1.2, 2], [18, -11, 0.9, 5], [27, 13, 0.3, 0], [40, -7, -0.3, 2], [55, 14, 0.4, 3], [66, -9, 0.1, 6], [82, 13, -0.5, 1]].forEach(([x, z, ry, c]) => { const N = 14, a0 = m.V.length / 11, C = Math.cos(ry), S = Math.sin(ry), R = (p) => [C * p[0] + S * p[2] + x, p[1], -S * p[0] + C * p[2] + z]; for (let j = 0; j <= N; j++) { const u = j / N * 2 - 1, w = 0.85 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.6) + 0.02, y = 0.62 + 0.35 * u * u; [[-w * 0.6, -0.3], [-w, y], [-w * 0.86, y], [-w * 0.6, 0.18], [w * 0.6, 0.18], [w * 0.86, y], [w, y], [w * 0.6, -0.3]].forEach(([zz, yy], k) => m.v(R([u * 2.3, yy, zz]), norm([0, k > 1 && k < 6 ? 1 : 0.3, (k < 4 ? -1 : 1) * (k > 1 && k < 6 ? -0.5 : 1)]), k === 1 || k === 2 || k === 5 || k === 6 ? WH : k > 2 && k < 5 ? WOOD : FC[c], M.PLAIN, k > 2 && k < 5 ? 0.5 : 1)); } for (let j = 0; j < N; j++) for (let k = 0; k < 7; k++) { const a = a0 + j * 8 + k; m.t(a, a + 8, a + 1); m.t(a + 1, a + 8, a + 9); } });

  // ---------- Pixel en voxels : le corps, la queue, 4 pattes ----------
  const DOG = window.PIXEL_DOG, vs = 0.084, parts = {}, dm = mesh();
  for (const part of ['body', 'tail', 'fl', 'fr', 'bl', 'br']) { const i0 = dm.I.length;
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') return; const leg = r >= 12, tail = !leg && c <= 2; if (leg !== (part.length === 2) || tail !== (part === 'tail')) return; if (leg && (part[0] === 'f') !== (c >= 8)) return;
      const col = hex(ch === 'a' ? '#3b435c' : DOG.pal[ch]), y = (13 - r) * vs, x = (c - 8) * vs, bx = (z0, z1, mt = ch === 'f' ? M.EYE : M.DOG) => box(dm, [x, y, z0 * vs], [x + vs, y + vs, z1 * vs], col, mt);
      if (leg) return part[1] === 'l' ? bx(-3, -1) : bx(1, 3); if (tail) return bx(-0.7, 0.7); let d = 3; if (r >= 7 && r <= 11) d = 3.6; if (r <= 1) { if (c <= 11) bx(-2.6, -1.4); else bx(1.4, 2.6); return; } bx(-d, d); if (ch === 'f') { bx(d - 0.7, d + 0.15); bx(-d - 0.15, -d + 0.7); } }));
    parts[part] = [i0, dm.I.length - i0]; }
  window.WORLD = { M, terrain, town: pack(m), water: pack(water), glass: pack(glass), btn: pack(btn), dog: { ...pack(dm), parts, vs }, groundH, houses };
})();
