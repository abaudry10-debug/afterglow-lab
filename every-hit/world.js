// Le décor des versions 6 à 20, construit en code : repaire en boîtes, puis dalle de basalte, pics, coulées de lave, cathédrale en ruine ; et Pixel.
// Même sommet que dragon.js (14 flottants). Outils repris de every-jump/world.js.
(function () {
  const P = window.PLAN, D = window.DRAGON, { clamp, sm } = P, TAU = Math.PI * 2, ST = D.ST, LY = -3.2; // LY : le niveau de la lave
  const M = { PLAIN: 0, ROCK: 1, GROUND: 2, TERRAIN: 3, DOG: 6, GLOW: 7, FALL: 13, COLUMN: 16 };
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  // bruit
  const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
    const l = (p, q, u) => p + (q - p) * u; return l(l(l(h3(i, j, k), h3(i + 1, j, k), a), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); }
  const fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; z = z * 2.03 + 1.7; a *= 0.5; } return s; };

  const mesh = D.mesh, pack = D.pack;
  function box(m, a, b, col, mat, top = col, ao = 1) {
    const [x0, y0, z0] = a, [x1, y1, z1] = b;
    const f = (p, q, r, s, n, c) => { const k = [p, q, r, s].map((e) => m.v(e, n, c, mat, ao))[0]; m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); };
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col);
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
    f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], top); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col);
  }
  // calcule des normales lisses pour les sommets [v0, fin[
  function smooth(m, v0, i0) {
    const V = m.V, N = new Float32Array(V.length / ST * 3 - v0 * 3);
    for (let i = i0; i < m.I.length; i += 3) { const [a, b, c] = [m.I[i], m.I[i + 1], m.I[i + 2]], g = (k) => [V[k * ST], V[k * ST + 1], V[k * ST + 2]], A = g(a), B = g(b), C = g(c);
      const n = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]); for (const k of [a, b, c]) for (let j = 0; j < 3; j++) N[(k - v0) * 3 + j] += n[j]; }
    for (let k = v0; k < V.length / ST; k++) { const n = norm([N[(k - v0) * 3], N[(k - v0) * 3 + 1], N[(k - v0) * 3 + 2]]); V[k * ST + 3] = n[0]; V[k * ST + 4] = n[1]; V[k * ST + 5] = n[2]; }
  }
  function lathe(m, c, prof, seg, colf, mat, ao = 1) { // surface de révolution : prof = [[r, y], …]
    const v0 = m.V.length / ST, i0 = m.I.length;
    prof.forEach(([r, y], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; m.v([c[0] + Math.cos(a) * r, c[1] + y, c[2] + Math.sin(a) * r], [0, 1, 0], colf(i / seg, j / (prof.length - 1)), mat, ao); } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
    smooth(m, v0, i0);
  }


  // ---------- 6. le repaire en boîtes ----------
  const toy = mesh();
  {
    const F1 = hex('#4a4272'), F2 = hex('#574e86'), W1 = hex('#3a335c'), LV = hex('#ff7a2e');
    box(toy, [-60, -14, -22], [40, -0.02, 22], W1, M.PLAIN);
    for (let i = -30; i < 20; i++) for (let j = -11; j < 11; j++) box(toy, [i * 2 + 0.04, -0.3, j * 2 + 0.04], [i * 2 + 1.96, 0, j * 2 + 1.96], (i + j) & 1 ? F1 : F2, M.PLAIN);
    box(toy, [-700, -15, -700], [700, -4, 700], LV, M.GLOW);
    const cone = (x, y, z, r, h, c, seg = 6) => lathe(toy, [x, y, z], [[r, 0], [r * 0.55, h * 0.45], [r * 0.18, h * 0.85], [0.01, h]], seg, () => c, M.PLAIN);
    for (let i = 0; i < 90; i++) { const a = -2.4 + i / 90 * 3.6, r = 70 + rnd() * 170, h = 22 + rnd() * 52 + r * 0.12; cone(Math.cos(a) * r, -5, Math.sin(a) * r, h * 0.33, h, hex(i % 2 ? '#5a4a8c' : '#6b579c')); }
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -44 + i * 9, z = s * 15; box(toy, [x - 1.2, 0, z - 1.2], [x + 1.2, 0.8, z + 1.2], F2, M.PLAIN); box(toy, [x - 0.85, 0.8, z - 0.85], [x + 0.85, 7.5, z + 0.85], F1, M.PLAIN); box(toy, [x - 1.2, 7.5, z - 1.2], [x + 1.2, 8.4, z + 1.2], F2, M.PLAIN); box(toy, [x - 0.5, 8.4, z - 0.5], [x + 0.5, 9.5, z + 0.5], LV, M.GLOW); }
  }

  // ---------- 12. le vrai monde : la dalle de basalte, les pics autour du lac ----------
  const rock = mesh(), C0 = [-14, 0], RX = 38, RZ = 15.5;
  {
    const seg = 220, CR = 60, rows = 26, v0 = rock.V.length / ST, i0 = rock.I.length, n = 3.2;
    const rim = (a) => { const c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); return [c * r * RX, s * r * RZ]; };
    const wob = (x, y, z) => 1 + 0.16 * (fbm(x * 0.16 + 3, y * 0.18, z * 0.16, 4) - 0.47) + 0.05 * (n3(x * 0.8, y * 0.7, z * 0.8) - 0.5);
    for (let j = 0; j <= CR + rows; j++) for (let i = 0; i <= seg; i++) { const [rx, rz] = rim((i % seg) / seg * TAU); let x, y, z, m = M.GROUND, e = 0;
      if (j <= CR) { const s = j / CR; const w = 1 + (wob(rx, 0, rz) - 1) * s; x = rx * s * w; z = rz * s * w; e = s; y = -0.5 * Math.pow(s, 14) + 0.16 * (fbm(x * 0.12, 4, z * 0.12, 3) - 0.47) * sm((s - 0.25) * 3); }
      else { const u = (j - CR) / rows; y = -0.5 - 8 * u; const w = wob(rx, y, rz) * (1 + 0.05 * u - 0.02 * Math.sin(u * 9)); x = rx * w; z = rz * w; m = M.ROCK; }
      rock.v([C0[0] + x, y, C0[1] + z], [0, 1, 0], [e, 0, 0], m, 1); }
    for (let j = 0; j < CR + rows; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; rock.t(a, a + 1, b); rock.t(a + 1, b + 1, b); }
    smooth(rock, v0, i0);
    // des blocs éboulés sur le bord
    for (let i = 0; i < 150; i++) { const a = rnd() * TAU, [rx, rz] = rim(a), k = 0.86 + 0.14 * rnd(), r = 0.15 + Math.pow(rnd(), 3) * 1.3, x = C0[0] + rx * k, z = rz * k; if (Math.abs(z) < 7 && x > -45) continue; boulder(rock, [x, r * 0.25, z], r); }
  }
  function boulder(m, c, r, mat = M.ROCK) { const n = 9, v0 = m.V.length / ST, i0 = m.I.length, sd = rnd() * 99, sx = 0.8 + rnd() * 0.6, sz = 0.8 + rnd() * 0.6; for (let j = 0; j <= n; j++) for (let i = 0; i <= n * 2; i++) { const a = j / n * Math.PI, b = (i % (n * 2)) / (n * 2) * TAU, d = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], q = r * (0.65 + 0.8 * (fbm(d[0] * 1.4 + sd, d[1] * 1.4, d[2] * 1.4, 3))); m.v([c[0] + d[0] * q * sx, c[1] + d[1] * q * 0.8, c[2] + d[2] * q * sz], d, [0, 0, 0], mat, clamp(0.6 + 0.5 * d[1], 0.3, 1)); } for (let j = 0; j < n; j++) for (let i = 0; i < n * 2; i++) { const a = v0 + j * (n * 2 + 1) + i, b = a + n * 2 + 1; m.t(a, a + 1, b); m.t(a + 1, b + 1, b); } smooth(m, v0, i0); }
  // le relief : des aiguilles de basalte autour d'un lac de lave
  function terrainH(x, z) {
    const r = Math.hypot(x, z * 1.0), d = r - 95 - 40 * (fbm(x * 0.012 + 5, 3.3, z * 0.012, 3) - 0.4); if (d < -25) return LY - 6;
    let s = 0, a = 0.5, f = 0.0065, w = 1; for (let i = 0; i < 6; i++) { let q = 1 - Math.abs(2 * n3(x * f + i * 13.7, i * 5.1, z * f + i * 9.2) - 1); q = q * q * w; s += a * q; w = clamp(q * 1.9, 0, 1); f *= 2.05; a *= 0.5; }
    const k = sm((d + 25) / 330); return LY - 6 + sm((d + 25) / 30) * 8 + k * (18 + 330 * Math.pow(s, 1.75)) * (0.8 + 0.4 * n3(x * 0.004, 1, z * 0.004));
  }
  const terrain = {};
  {
    const NA = 900, NR = 230, V = new Float32Array((NA + 1) * NR * ST), I = new Uint32Array(NA * (NR - 1) * 6); let o = 0, q = 0;
    const HH = new Float32Array((NA + 1) * NR), XZ = new Float32Array((NA + 1) * NR * 2);
    for (let j = 0; j < NR; j++) { const r = 55 * Math.pow(1500 / 55, j / (NR - 1)); for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, k = j * (NA + 1) + i; XZ[k * 2] = x; XZ[k * 2 + 1] = z; HH[k] = terrainH(x, z); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NA; i++) {
      const k = j * (NA + 1) + i, L = j * (NA + 1) + (i + NA - 1) % NA, R = j * (NA + 1) + (i + 1) % NA, U = Math.min(NR - 1, j + 1) * (NA + 1) + i, B = Math.max(0, j - 1) * (NA + 1) + i;
      const g = (a, b) => [XZ[b * 2] - XZ[a * 2], HH[b] - HH[a], XZ[b * 2 + 1] - XZ[a * 2 + 1]]; let n = norm(cross(g(L, R), g(B, U))); if (n[1] < 0) n = n.map((v) => -v);
      const curv = (HH[L] + HH[R] + HH[U] + HH[B]) / 4 - HH[k], sp = Math.hypot(XZ[R * 2] - XZ[L * 2], XZ[R * 2 + 1] - XZ[L * 2 + 1]);
      V.set([XZ[k * 2], HH[k], XZ[k * 2 + 1], n[0], n[1], n[2], clamp(curv / sp * 2.5), 0, 0, M.TERRAIN, clamp(1 - 1.6 * curv / sp, 0.3, 1.2)], o); o += ST;
    }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    terrain.verts = V; terrain.idx = I;
  }
  const lava = mesh(); { const NA = 96, NR = 40; for (let j = 0; j < NR; j++) { const r = j ? 4 * Math.pow(500 / 4, (j - 1) / (NR - 2)) : 0; for (let i = 0; i <= NA; i++) { const a = i / NA * TAU; lava.v([Math.cos(a) * r, LY, Math.sin(a) * r], [0, 1, 0], [0, 0, 0], 0); } } for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; lava.t(a, b, a + 1); lava.t(a + 1, b, b + 1); } }
  // ---------- 14. les coulées qui tombent des falaises ----------
  const falls = mesh();
  for (const [az, w, top] of [[-0.30, 5, 46], [-0.44, 3, 34], [0.20, 6, 52], [0.33, 3, 30], [-0.85, 6, 44], [-1.2, 5, 40], [-0.62, 3.5, 30], [-1.5, 6, 46], [0.6, 5, 42]]) {
    let r = 60; while (r < 420 && terrainH(Math.cos(az) * r, Math.sin(az) * r) < top) r += 1.5; const N = 34, tx = -Math.sin(az), tz = Math.cos(az), k0 = falls.V.length / ST;
    for (let j = 0; j <= N; j++) { const u = j / N; let q = r; const yy = top + (LY - top) * u; while (q > 55 && terrainH(Math.cos(az) * q, Math.sin(az) * q) > yy - 0.5) q -= 1; q -= 2; const ww = w * (0.6 + 0.8 * u); for (const s of [-1, 1]) falls.v([Math.cos(az) * q + tx * ww * s, yy, Math.sin(az) * q + tz * ww * s], [-Math.cos(az), 0, -Math.sin(az)], [s, (top - yy) / w, u], M.FALL, rnd()); }
    for (let j = 0; j < N; j++) { const q = k0 + j * 2; falls.t(q, q + 1, q + 2); falls.t(q + 1, q + 3, q + 2); }
  }
  // ---------- 18. la nef en ruine : piliers à colonnettes, arcs brisés ----------
  const ruins = mesh();
  {
    const pillar = (x, z, r, h, sd, broken) => { const seg = 48, rows = Math.max(8, Math.round(h * 2.2)), v0 = ruins.V.length / ST, i0 = ruins.I.length; for (let j = 0; j <= rows + 1; j++) for (let i = 0; i <= seg; i++) { const a = (i % seg) / seg * TAU, u = Math.min(1, j / rows), base = 0.55 * Math.exp(-u * h * 1.1) , band = 0.16 * Math.exp(-Math.pow((u * h - h * 0.62) * 2.2, 2)), fl = 0.13 * Math.pow(Math.abs(Math.cos(a * 4)), 0.6), cap = broken ? 0 : 0.5 * Math.pow(sm((u * h - h + 1.5) / 1.5), 2); let R = r * (0.86 + fl + base + band + cap) * (1 + 0.10 * (n3(Math.cos(a) * 2 + sd, u * h * 1.2, Math.sin(a) * 2) - 0.5)), y = u * h; if (broken) y = Math.min(y, h - 2.6 * n3(Math.cos(a) * 1.6 + sd, 1, Math.sin(a) * 1.6)); if (j > rows) R = 0; ruins.v([x + Math.cos(a) * R, y - 0.2, z + Math.sin(a) * R], [0, 1, 0], [0, 0, 0], M.COLUMN, clamp(0.55 + 0.45 * sm(u * h / 2)) * (0.72 + 0.28 * Math.pow(Math.abs(Math.cos(a * 4)), 0.5))); }
      for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; ruins.t(a, a + 1, b); ruins.t(a + 1, b + 1, b); } smooth(ruins, v0, i0); };
    // un arc brisé entre deux points (ogive) : une section carrée balayée ; `cut` : la part encore debout
    const arch = (a, b, y0, rise, w, c0, c1) => { const N = 26, f = (u) => { const x = Math.abs(u * 2 - 1), k = Math.sqrt(Math.max(0, 1 - Math.pow((x + 0.45) / 1.45, 2))) / Math.sqrt(1 - Math.pow(0.45 / 1.45, 2)); return [a[0] + (b[0] - a[0]) * u, y0 + rise * k, a[1] + (b[1] - a[1]) * u]; }; const side = norm([b[1] - a[1], 0, -(b[0] - a[0])]); let pr = null; for (let i = 0; i <= N; i++) { const u = c0 + (c1 - c0) * i / N, p = f(u), q = f(Math.min(1, u + 0.01)), o = f(Math.max(0, u - 0.01)), d = norm([q[0] - o[0], q[1] - o[1], q[2] - o[2]]), up = cross(side, d), k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [0, 1, 2].map((j) => p[j] + side[j] * s * w * 0.6 + up[j] * t * w * (1 + 0.15 * (n3(i * 0.9, s, t) - 0.5)))); if (pr) for (let e = 0; e < 4; e++) { const n = (e + 1) % 4, A = pr[e], B = pr[n], C = k[n], E = k[e]; const nn = norm(cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [E[0] - A[0], E[1] - A[1], E[2] - A[2]])); const mid = [0, 1, 2].map((j) => (A[j] + B[j]) / 2 - (pr[0][j] + pr[2][j]) / 2), s = nn[0] * mid[0] + nn[1] * mid[1] + nn[2] * mid[2] < 0 ? -1 : 1; const v = [A, B, C, E].map((e2) => ruins.v(e2, nn.map((x) => x * s), [0, 0, 0], M.COLUMN, 0.85)); ruins.t(v[0], v[1], v[2]); ruins.t(v[0], v[2], v[3]); } pr = k; } };
    const X = [-31, -22, -13, -4, 5, 14, -40], H = { l: [10, 17, 17, 17, 12, 17, 14], r: [15, 15, 6.5, 17, 17, 9, 7] };
    X.forEach((x, i) => { pillar(x, -13.2, 1.15, H.l[i], i * 3.1, H.l[i] < 17); pillar(x, 13.2, 1.15, H.r[i], i * 5.7 + 40, H.r[i] < 17); });
    arch([-22, -13.2], [-13, -13.2], 16.4, 6, 0.55, 0, 1); arch([-13, -13.2], [-4, -13.2], 16.4, 6, 0.55, 0, 1); arch([-4, -13.2], [5, -13.2], 16.4, 6, 0.55, 0, 0.36); arch([-4, 13.2], [5, 13.2], 16.4, 6, 0.55, 0, 1);
    arch([-13, -13.2], [-13, 13.2], 16.4, 13, 0.8, 0, 0.27); arch([-4, -13.2], [-4, 13.2], 16.4, 13, 0.8, 0, 0.2); arch([-4, -13.2], [-4, 13.2], 16.4, 13, 0.8, 0.84, 1);
    for (let i = 0; i < 46; i++) { const s = rnd() < 0.5 ? -1 : 1, r = 0.2 + rnd() * rnd() * 1.1; boulder(ruins, [-36 + rnd() * 52, r * 0.3, s * (9.8 + rnd() * 4)], r, M.COLUMN); }
  }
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

  window.WORLD = { M, LY, toy: pack(toy), rock: pack(rock), terrain, lava: pack(lava), falls: pack(falls), ruins: pack(ruins), dog: { ...pack(dm), parts, vs }, rnd };
})();
