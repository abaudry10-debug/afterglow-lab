// La géométrie du clip, construite en code : la prairie de nuit, les montagnes, les sapins, l'herbe, les balles, le bouton, la créature, Pixel.
// Outils (maillage, bruit, surfaces de révolution) repris de every-jump/world.js.
// Sommet : position (3), normale (3), couleur (3), matière (1), ombre interne (1) = 11 flottants.
(function () {
  const P = window.PLAN, { clamp, sm } = P, TAU = Math.PI * 2;
  const M = { PLAIN: 0, BALL: 1, GROUND: 2, TERRAIN: 3, SKIN: 4, BARK: 5, DOG: 6, GLOW: 7, NEEDLE: 8, CAP: 9, SIGN: 10, BLADE: 11, FLOWER: 12, EYE: 13 };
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


  // ---------- le sol : une prairie qui ondule, plate au premier plan, entre deux forêts et des montagnes ----------
  function groundH(x, z) {
    const r = Math.hypot(x, z * 0.9), flat = sm((r - 4) / 16), far = Math.hypot(x, z + 150);
    let h = flat * (2.6 * (fbm(x * 0.035 + 5, 2, z * 0.035, 4) - 0.47));
    h += Math.max(0, Math.abs(x) - 36) * 0.10 * sm((Math.abs(x) - 36) / 30);
    const e = Math.max(0, far - 235); if (e > 0) { let q = 0, a = 0.5, f = 0.0045, w = 1; for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(2 * n3(x * f + i * 13.7, i * 5.1, z * f + i * 9.2) - 1); n = n * n * w; q += a * n; w = clamp(n * 1.8); f *= 2.07; a *= 0.5; } h += sm(e / 700) * (14 + 235 * Math.pow(q, 1.35)); }
    return h;
  }
  const terrain = {};
  {
    const NA = 720, NR = 300, V = new Float32Array((NA + 1) * NR * 11), I = new Uint32Array(NA * (NR - 1) * 6), HH = new Float32Array((NA + 1) * NR), XZ = new Float32Array((NA + 1) * NR * 2); let o = 0, q = 0;
    for (let j = 0; j < NR; j++) { const r = j ? 0.6 * Math.pow(3200 / 0.6, (j - 1) / (NR - 2)) : 0; for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, k = j * (NA + 1) + i; XZ[k * 2] = x; XZ[k * 2 + 1] = z; HH[k] = groundH(x, z); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NA; i++) { const k = j * (NA + 1) + i, x = XZ[k * 2], z = XZ[k * 2 + 1], d = Math.max(0.1, Math.hypot(x, z) * 0.012), n = norm([groundH(x - d, z) - groundH(x + d, z), 2 * d, groundH(x, z - d) - groundH(x, z + d)]); V.set([x, HH[k], z, n[0], n[1], n[2], 0, 0, 0, Math.hypot(x, z + 150) > 232 ? M.TERRAIN : M.GROUND, 1], o); o += 11; }
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    terrain.verts = V; terrain.idx = I;
  }
  // ---------- où retombent les 20 000 balles : deux champs, du plus proche au plus loin ----------
  const FIELD = [];
  for (const side of [-1, 1]) {
    const a = []; for (let j = 0; j < 420; j++) for (let i = 0; i < 28; i++) { const x = 2.2 + i * 1.02 + (rnd() - 0.5) * 0.62, z = 1.2 - j * 1.02 + (rnd() - 0.5) * 0.62; if (z > -2.2 && x < 4.6) continue; a.push([x, z, Math.hypot(x * 1.9, z) + rnd() * 1.2]); }
    a.sort((p, q) => p[2] - q[2]); a.length = P.N; a[0] = [side < 0 ? -P.BP[0] : 0.95, 0, 0];
    FIELD.push(a.map(([x, z]) => [side * x, groundH(side * x, z), z]));
  }
  // ---------- les sapins ----------
  const pineN = [], pineF = [];
  for (let i = 0; i < 90000 && pineF.length < 17000; i++) {
    const side = rnd() < 0.5 ? -1 : 1, z = 40 - rnd() * 640, x = side * (36 + Math.pow(rnd(), 1.7) * 260 + 5 * n3(z * 0.06, side, 3)), far = Math.hypot(x, z + 150); if (Math.abs(x) < 36 && far < 235) continue;
    const h = groundH(x, z); if (h > 95 || fbm(x * 0.02, 9, z * 0.02, 3) < 0.34) continue; const e = [x, h - 0.3, z, 0.36 + 0.42 * rnd(), rnd() * TAU, rnd()];
    (Math.hypot(x, z) < 62 && pineN.length < 90 ? pineN : pineF).push(e);
  }
  for (let i = 0; i < 9000; i++) { const x = (rnd() - 0.5) * 620, z = -395 - rnd() * 260, h = groundH(x, z); if (h > 80) continue; pineF.push([x, h - 0.3, z, 0.36 + 0.4 * rnd(), rnd() * TAU, rnd()]); }
  // ---------- l'herbe et les fleurs du premier plan ----------
  const grass = [], flowers = [];
  for (let i = 0; i < 150000; i++) { const r = 16 * Math.pow(rnd(), 0.62), a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r + 0.5; const near = Math.min(Math.hypot(x - P.BP[0], z) , Math.hypot(x - 0.95, z)), bt = Math.min(Math.hypot(x + 2.45, z - 0.1), Math.hypot(x - 2.45, z - 0.1)); if (bt < 0.86) continue;
    const h = (0.13 + 0.22 * rnd() + 0.24 * n3(x * 0.8, 4, z * 0.8)) * (0.35 + 0.65 * sm((near - 0.35) / 0.9)) * (0.3 + 0.7 * sm((bt - 0.95) / 0.7)); grass.push([x, groundH(x, z) - 0.03, z, h, rnd() * TAU, rnd()]); if (i % 60 === 0 && near > 0.8 && n3(x * 0.7, 8, z * 0.7) > 0.44) flowers.push([x, groundH(x, z) - 0.03, z, 0.26 + 0.2 * rnd(), rnd() * TAU, rnd()]); }
  const BLADE = (() => { const m = mesh(); for (let j = 0; j < 4; j++) { const u = j / 3, w = 0.5 * (1 - u * u * 0.95); m.v([-w, u, 0], [0, 0.6, 0.8], [u, 0, 0], M.BLADE, 0.25 + 0.75 * u); m.v([w, u, 0], [0, 0.6, 0.8], [u, 1, 0], M.BLADE, 0.25 + 0.75 * u); } for (let j = 0; j < 3; j++) { const a = j * 2; m.t(a, a + 1, a + 2); m.t(a + 1, a + 3, a + 2); } return pack(m); })();
  const FLOWER = (() => { const m = mesh(); // tige, puis 6 pétales et un cœur
    for (const s of [[-0.02, 0], [0, 0.02]]) { const k = m.v([-0.02, 0, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.4); m.v([0.02, 0, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.4); m.v([0.015, 0.97, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.9); m.v([-0.015, 0.97, 0], [0, 1, 0], [0, 0, 0], M.FLOWER, 0.9); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); break; }
    const R = 0.21, c = [0, 1, 0]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = 0.42, p = (t, r, y) => [Math.cos(t) * r, 1 + y, Math.sin(t) * r + 0.0]; const k = m.v(c, [0, 1, 0], [1, 0.2, 0], M.FLOWER, 0.8); m.v(p(a - d, R * 0.72, 0.06), [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], [1, 0.8, 0], M.FLOWER, 1); m.v(p(a, R, 0.10), [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], [1, 1, 0], M.FLOWER, 1); m.v(p(a + d, R * 0.72, 0.06), [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], [1, 0.8, 0], M.FLOWER, 1); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); }
    const k = m.v([0, 1.05, 0], [0, 1, 0], [2, 0, 0], M.FLOWER, 1); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU; m.v([Math.cos(a) * 0.06, 1.02, Math.sin(a) * 0.06], [0, 1, 0], [2, 0, 0], M.FLOWER, 1); if (i) m.t(k, k + i, k + i + 1); } return pack(m); })();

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

  // ---------- les balles : une coque rouge, une coque crème, une ceinture sombre, un fermoir étoilé (dessin à nous) ----------
  const R = 0.45;
  function ball(seg, rows, clasp) { const half = (up) => { const m = mesh(), prof = []; for (let j = 0; j <= rows; j++) { const a = j / rows * Math.PI / 2; prof.push([Math.max(0.001, Math.cos(a) * R), Math.sin(a) * R * (up ? 1 : -1)]); } lathe(m, [0, 0, 0], prof, seg, () => [up ? 1 : 0, 0, 0], M.BALL);
      for (let k = 0; k < m.V.length; k += 11) { const n = norm([m.V[k], m.V[k + 1], m.V[k + 2]]); m.V[k + 3] = n[0]; m.V[k + 4] = n[1]; m.V[k + 5] = n[2]; }
      if (up && clasp) for (const [r, d, c] of [[0.125, 0.02, '#e8963a'], [0.098, 0.035, '#fbf3df'], [0.056, 0.05, '#ff9d1e']]) { const s = 28, z = Math.sqrt(R * R - r * r) + d, col = hex(c), b0 = m.V.length / 11; for (let i = 0; i <= s; i++) { const a = i / s * TAU, rr = c === '#ff9d1e' ? r * (1 + 0.38 * Math.cos(a * 5)) : r; m.v([Math.sin(a) * rr, Math.cos(a) * rr, z], [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.8], col, c === '#ff9d1e' ? M.CAP : M.PLAIN); m.v([Math.sin(a) * rr, Math.cos(a) * rr, z - 0.12], [Math.sin(a), Math.cos(a), 0], col, M.PLAIN); } const q = m.v([0, 0, z], [0, 0, 1], col, c === '#ff9d1e' ? M.CAP : M.PLAIN); for (let i = 0; i < s; i++) { const a = b0 + i * 2; m.t(a, a + 1, a + 2); m.t(a + 1, a + 3, a + 2); m.t(q, a, a + 2); } }
      return m; }; return [half(true), half(false)]; }
  const [HT, HB] = ball(64, 22, true), [LT, LB] = ball(10, 4, false), [MT, MB] = ball(32, 11, false), join = (a, b) => { const o = a.V.length / 11; return pack({ V: [...a.V, ...b.V], I: [...a.I, ...b.I.map((k) => k + o)] }); };
  // ---------- le bouton géant : un socle avec un panneau « B », un capuchon rouge ----------
  const base = mesh(), cap = mesh(), sign = mesh();
  lathe(base, [0, 0, 0], [[0.86, -0.1], [0.86, 0.34], [0.82, 0.42], [0.72, 0.46], [0.60, 0.46], [0.58, 0.36]], 56, () => hex('#c9c6d6'), M.PLAIN);
  lathe(cap, [0, 0, 0], [[0.57, 0.2], [0.57, 0.60], [0.54, 0.67], [0.46, 0.715], [0.25, 0.74], [0.001, 0.745]], 56, () => hex('#e0245e'), M.CAP);
  { const n = 14, w = 0.52; for (let i = 0; i <= n; i++) { const a = (i / n * 2 - 1) * w, r = 0.875; for (const y of [-0.02, 0.40]) sign.v([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a), 0, Math.cos(a)], [i / n, y > 0.1 ? 1 : 0, 0], M.SIGN); } for (let i = 0; i < n; i++) { const a = i * 2; sign.t(a, a + 2, a + 1); sign.t(a + 1, a + 2, a + 3); } }
  // ---------- la créature (inventée) : une boule de mousse aux oreilles en feuille, une petite lune sur le front ----------
  const cr = mesh(), crEyes = mesh();
  const blob = (m, c, r, colf, mat, seg = 36, rows = 24, rot = 0) => { const v0 = m.V.length / 11, i0 = m.I.length, cs = Math.cos(rot), sn = Math.sin(rot); for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, b = j / rows * Math.PI, d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], q = [d[0] * r[0], d[1] * r[1], d[2] * r[2]]; const n = norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]); m.v([c[0] + q[0] * cs - q[1] * sn, c[1] + q[0] * sn + q[1] * cs, c[2] + q[2]], [n[0] * cs - n[1] * sn, n[0] * sn + n[1] * cs, n[2]], colf(d), mat); } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = v0 + j * (seg + 1) + i, b = a + seg + 1; m.t(a, a + 1, b); m.t(a + 1, b + 1, b); } };
  const MINT = hex('#5fd9b0'), CREAM = hex('#fff1d0'), LEAF = hex('#2fae7a'), PINK = hex('#ff8fa3'), mixc = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  blob(cr, [0, 0.46, 0], [0.47, 0.44, 0.43], (d) => mixc(MINT, CREAM, sm((d[2] * 0.9 - d[1] * 0.75 - 0.42) / 0.12)), M.SKIN, 56, 36);
  for (const s of [-1, 1]) { // oreilles-feuilles, pattes, joues, yeux
    blob(cr, [s * 0.36, 0.98, -0.02], [0.13, 0.33, 0.05], (d) => mixc(LEAF, MINT, sm((0.35 - Math.abs(d[0])) / 0.2) * 0.8), M.SKIN, 24, 20, -s * 0.55);
    blob(cr, [s * 0.2, 0.06, 0.16], [0.14, 0.09, 0.18], () => LEAF, M.SKIN, 20, 12); blob(cr, [s * 0.44, 0.42, 0.14], [0.07, 0.13, 0.08], () => MINT, M.SKIN, 16, 12, s * 0.5);
    blob(cr, [s * 0.285, 0.42, 0.335], [0.065, 0.04, 0.03], () => PINK, M.SKIN, 16, 10); blob(crEyes, [s * 0.165, 0.535, 0.375], [0.068, 0.092, 0.045], () => [0.012, 0.012, 0.03], M.EYE, 20, 14);
    blob(crEyes, [s * 0.165 + 0.022, 0.572, 0.414], [0.022, 0.026, 0.014], () => [1.6, 1.6, 1.6], M.GLOW, 10, 8); }
  blob(cr, [0, 0.445, 0.425], [0.035, 0.018, 0.02], () => [0.05, 0.02, 0.03], M.SKIN, 12, 8); // bouche
  blob(crEyes, [0, 0.80, 0.27], [0.06, 0.06, 0.03], () => [2.4, 1.9, 0.7], M.GLOW, 18, 12);
  // les sapins, au même format que le reste
  const PINE = window.PINES.LOD.map((l) => { const n = l.verts.length / 10, v = new Float32Array(n * 11); for (let i = 0; i < n; i++) { const s = i * 10, k = l.verts[s + 8]; v.set([l.verts[s], l.verts[s + 1], l.verts[s + 2], l.verts[s + 3], l.verts[s + 4], l.verts[s + 5], l.verts[s + 6], l.verts[s + 7], 0, k ? M.NEEDLE : M.BARK, l.verts[s + 9]], i * 11); if (!k) v.set([0.08, 0.045, 0.03], i * 11 + 6); } return { verts: v, idx: l.idx }; });


  window.WORLD = { M, terrain, FIELD, pineN, pineF, grass, flowers, BLADE, FLOWER, dog: { ...pack(dm), parts, vs }, R, ballTop: pack(HT), ballBot: pack(HB), ballLo: join(LT, LB), ballMid: join(MT, MB), base: pack(base), cap: pack(cap), sign: pack(sign), creature: pack(cr), crEyes: pack(crEyes), PINE, groundH, rnd };
})();
