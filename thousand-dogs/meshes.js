// Les formes : Pixel en jouet arrondi (deux niveaux de détail), dalles, hexagones, obstacles, volcan, ballons. Tout est calculé, aucun fichier 3D.
(function () {
  const S = window.SIM, { norm, cross } = window.GLX;
  const hex = (s) => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
  const mesh = () => ({ v: [], i: [], n: 0 });
  const V = (m, p, n, c, mat, part = 0) => { m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], mat, part); return m.n++; };
  const pack = (m) => ({ verts: new Float32Array(m.v), idx: new Uint32Array(m.i) });
  // une boîte aux bords ronds : un cube subdivisé, ramené sur un noyau + rayon
  function rbox(m, c, h, r, col, mat, part = 0, seg = 4, xf) {
    const inn = h.map((x) => Math.max(0, x - r)), ax = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    for (const [a, b, d] of ax) for (const s of [1, -1]) { const base = m.n;
      const q = Math.max(1, seg >> 1), line = (H, I) => { const o = []; for (let i = 0; i <= q; i++) { const an = (1 - i / q) * Math.PI / 4; o.push([-I, -Math.tan(an)]); } for (let i = q; i >= 0; i--) o.push([I, -o[i][1]]); return o; };
      const la = line(h[a], inn[a]), lb = line(h[b], inn[b]);
      for (const [ia, ta] of la) for (const [ib, tb] of lb) { let n = [0, 0, 0]; n[a] = ta; n[b] = tb; n[d] = s; n = norm(n); const p = [0, 0, 0]; p[a] = ia + n[a] * r; p[b] = ib + n[b] * r; p[d] = s * inn[d] + n[d] * r; let pp = p, nn = n; if (xf) { pp = xf(p); nn = xf(n, true); } V(m, pp.map((x, k) => x + c[k]), nn, col, mat, part); }
      const w = lb.length; for (let i = 0; i < la.length - 1; i++) for (let j = 0; j < w - 1; j++) { const k = base + i * w + j; if (s > 0) m.i.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); else m.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
  }
  const rotX = (a) => (p) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)], rotZ = (a) => (p) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
  // un solide de révolution autour de Y : profil [[r, y], …]
  function lathe(m, prof, n, col, mat, c = [0, 0, 0], part = 0) { const base = m.n, k = prof.length; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); prof.forEach(([r, y], j) => { const p0 = prof[Math.max(0, j - 1)], p1 = prof[Math.min(k - 1, j + 1)]; const nr = p0[1] - p1[1], ny = p1[0] - p0[0], l = Math.hypot(nr, ny) || 1; V(m, [c[0] + x * r, c[1] + y, c[2] + z * r], [x * nr / l, ny / l, z * nr / l], typeof col === 'function' ? col(j, i) : col, mat, part); }); } for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const q = base + i * k + j; m.i.push(q, q + 1, q + k, q + 1, q + k + 1, q + k); } }
  const W = [1, 1, 1];
  // Pixel : matière 0 = couleur de l'équipe, 1 = blanc, 2 = écran, 3 = yeux, 4 = truffe. Partie : 0 corps, 1 tête, 2–5 pattes, 6 queue, 7–8 oreilles
  function dog(seg, lo) { const m = mesh(), s2 = lo ? 2 : seg;
    rbox(m, [0, 0.40, -0.08], [0.215, 0.185, 0.42], 0.15, W, 0, 0, seg);
    if (!lo) rbox(m, [0, 0.35, 0.10], [0.175, 0.17, 0.26], 0.13, W, 1, 0, s2);
    rbox(m, [0, 0.585, 0.20], [0.175, 0.05, 0.13], 0.045, W, 1, 0, s2);
    rbox(m, [0, 0.79, 0.27], [0.285, 0.225, 0.225], 0.135, W, 0, 1, seg);
    rbox(m, [0, 0.80, 0.455], [0.215, 0.145, 0.055], 0.05, W, 2, 1, s2);
    for (const x of [-1, 1]) { rbox(m, [x * 0.092, 0.815, 0.512], [0.040, 0.062, 0.012], 0.012, W, 3, 1, 2); rbox(m, [x * 0.185, 1.045, 0.20], [0.072, 0.135, 0.05], 0.045, W, 0, x < 0 ? 7 : 8, s2, rotZ(-x * 0.20)); }
    rbox(m, [0, 0.675, 0.525], [0.075, 0.042, 0.05], 0.035, W, 1, 1, s2); if (!lo) rbox(m, [0, 0.70, 0.575], [0.034, 0.024, 0.02], 0.018, W, 4, 1, 2);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z], k) => { rbox(m, [x * 0.135, 0.155, z * 0.27 - 0.06], [0.075, 0.155, 0.08], 0.06, W, 0, 2 + k, s2); if (!lo) rbox(m, [x * 0.135, 0.045, z * 0.27 - 0.045], [0.085, 0.045, 0.10], 0.04, W, 1, 2 + k, 2); });
    rbox(m, [0, 0.65, -0.52], [0.055, 0.17, 0.055], 0.05, W, 0, 6, s2, rotX(-0.55)); rbox(m, [0, 0.79, -0.60], [0.058, 0.06, 0.058], 0.05, W, 1, 6, 2); return pack(m); }
  const slab = (hx, hy, hz, r, seg = 4) => { const m = mesh(); rbox(m, [0, -hy, 0], [hx, hy, hz], r, W, 10, 0, seg); return pack(m); };
  function hexa() { const m = mesh(), s = S.DISC.s * 0.965, r = 0.12, H = 0.75, P = [[0.0001, 0], [s - r * 1.6, 0], [s - r * 0.45, -r * 0.35], [s, -r * 1.3], [s, -H + 0.1], [s - 0.1, -H], [0.0001, -H]]; // prisme à six pans, arête adoucie
    for (let i = 0; i < 6; i++) { const a0 = (i / 6 + 1 / 12) * Math.PI * 2, a1 = ((i + 1) / 6 + 1 / 12) * Math.PI * 2, am = (a0 + a1) / 2, nx = Math.cos(am), nz = Math.sin(am), base = m.n; P.forEach(([rr, y], j) => { const N = [[0, 1], [0, 1], [0.55, 0.83], [1, 0.1], [1, 0], [0.5, -0.8], [0, -1]][j]; for (const a of [a0, a1]) V(m, [Math.cos(a) * rr, y, Math.sin(a) * rr], [nx * N[0], N[1], nz * N[0]], [j / 6, rr / s, 0], 12); }); for (let j = 0; j < P.length - 1; j++) { const k = base + j * 2; m.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    return pack(m); }
  const cyl = (r, y0, y1, b) => [[0.001, y1], [r - b, y1], [r - b * 0.3, y1 - b * 0.3], [r, y1 - b], [r, y0 + b], [r - b * 0.3, y0 + b * 0.3], [r - b, y0], [0.001, y0]];
  const swap = (m, i0) => { for (let i = i0 * 11; i < m.v.length; i += 11) { let [x, y] = [m.v[i], m.v[i + 1]]; m.v[i] = y; m.v[i + 1] = -x; [x, y] = [m.v[i + 3], m.v[i + 4]]; m.v[i + 3] = y; m.v[i + 4] = -x; } }; // axe Y → axe X
  function rotor(q) { const m = mesh(); for (let a = 0; a < q.arms; a++) { const n0 = m.n; lathe(m, cyl(0.42, 0.6, q.R, 0.34), 18, W, 20); swap(m, n0); const an = a * Math.PI * 2 / q.arms, c = Math.cos(an), s = Math.sin(an); for (let i = n0 * 11; i < m.v.length; i += 11) for (const o of [0, 3]) { const x = m.v[i + o], z = m.v[i + o + 2]; m.v[i + o] = x * c - z * s; m.v[i + o + 2] = x * s + z * c; if (!o) m.v[i + 1] += 0.55; } }
    lathe(m, cyl(1.05, 0, 1.5, 0.28), 28, W, 21); lathe(m, [[0.001, 2.25], [0.3, 2.2], [0.5, 2.0], [0.55, 1.75], [0.5, 1.5]], 20, W, 22); return pack(m); }
  function pend(q) { const m = mesh(); lathe(m, cyl(0.17, -q.L + 0.5, 0, 0.05), 12, W, 23); lathe(m, cyl(0.55, -0.3, 0.3, 0.12), 16, W, 21);
    if (q.k === 'h') { const n0 = m.n; const R = q.r; lathe(m, [[0.001, 2.5], [R * 0.72, 2.5], [R * 0.86, 2.42], [R * 0.9, 2.25], [R * 0.9, 1.55], [R * 0.80, 1.40], [R * 0.80, -1.40], [R * 0.9, -1.55], [R * 0.9, -2.25], [R * 0.86, -2.42], [R * 0.72, -2.5], [0.001, -2.5]], 30, W, 24); swap(m, n0); for (let i = n0 * 11 + 1; i < m.v.length; i += 11) m.v[i] -= q.L; }
    else { const P = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI; P.push([Math.sin(a) * q.r + 0.0005, Math.cos(a) * q.r - q.L]); } lathe(m, P, 32, W, 25); }
    return pack(m); }
  function gate(q) { const m = mesh(), X = 11.2, H = q.H + 0.1; for (const x of [-X, X]) { rbox(m, [x, H / 2 - 9, 0], [0.55, H / 2 + 9, 0.55], 0.25, W, 26, 0, 4); rbox(m, [x, H + 0.55, 0], [0.8, 0.5, 0.8], 0.3, W, 22, 0, 4); } rbox(m, [0, H, 0], [X, 0.5, 0.5], 0.25, W, 26, 0, 4); return pack(m); }
  // le volcan : un cratère dont la paroi s'ouvre pour laisser passer la course
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; }, fb = (x, y, o = 5) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y); [x, y] = [x * 1.6 + y * 1.2 + 3.1, -x * 1.2 + y * 1.6 + 7.7]; a *= 0.5; } return s; };
  const VC = [0, 184], VR = 50;
  function volH(x, z) { const dx = x - VC[0], dz = z - VC[1], r = Math.hypot(dx, dz), a = Math.atan2(dx, -dz), rr = VR * (1 + 0.10 * (fb(Math.cos(a) * 2 + 4, Math.sin(a) * 2 + 4, 3) - 0.45) * 2), n = fb(x * 0.045, z * 0.045), ridge = 1 - Math.abs(2 * fb(x * 0.03 + 9, z * 0.03, 5) - 0.95);
    const e = r - rr; let top = 15 + 13 * (fb(Math.cos(a) * 3.2 + 9, Math.sin(a) * 3.2, 4) - 0.4) * 2; const notch = Math.exp(-Math.pow(Math.max(0, Math.abs(x) - 11) / 9, 2)) * (dz < 0 ? 1 : 0); top = top * (1 - notch) - 26 * notch;
    let h = e < 0 ? top - (top + 34) * (1 - Math.exp(-Math.pow(-e / 13, 1.4))) : top - (top + 150) * (1 - Math.exp(-Math.pow(e / 46, 1.15))); return h + (n - 0.5) * 11 + (ridge - 0.6) * 9 * (1 - notch); }
  function volcano() { const m = mesh(), NR = 190, NA = 420, col = [0.1, 0.09, 0.1]; for (let j = 0; j <= NR; j++) { const u = j / NR, r = u < 0.55 ? 16 + (75 - 16) * (u / 0.55) : 75 + 260 * Math.pow((u - 0.55) / 0.45, 1.7); for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, x = VC[0] + Math.sin(a) * r, z = VC[1] - Math.cos(a) * r, h = volH(x, z), e = 0.6, n = norm([volH(x - e, z) - volH(x + e, z), 2 * e, volH(x, z - e) - volH(x, z + e)]); V(m, [x, h, z], n, col, 30); } } for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const k = j * (NA + 1) + i; m.i.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); } return pack(m); }
  function lava() { const m = mesh(), n = 60; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) V(m, [(i / n - 0.5) * 130, 0, VC[1] + (j / n - 0.5) * 130], [0, 1, 0], W, 31); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i; m.i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } return pack(m); }
  function balloon() { const m = mesh(), P = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * Math.PI, y = Math.cos(a); P.push([Math.sin(a) * (y < 0 ? 1 - 0.32 * y * y : 1) * 5 + 0.001, y * (y < 0 ? 6.6 : 5)]); } lathe(m, P, 36, W, 27); rbox(m, [0, -9.4, 0], [0.9, 0.7, 0.9], 0.2, hex('#8a5a34'), 28, 0, 4); for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) rbox(m, [x, -7.7, z], [0.05, 1.3, 0.05], 0.03, hex('#5a4030'), 28, 0, 2); return pack(m); }
  function flags() { // fanions et lampes le long du parcours
    const m = mesh(), cs = ['#ff4f6a', '#ffc53a', '#3fd0c0', '#7a7dff', '#ff8fd0'].map(hex); let k = 0; const post = (x, z, h) => { lathe(m, cyl(0.13, -0.6, h, 0.05), 10, W, 28, [x, 0, z]); lathe(m, [[0.001, 0.36], [0.2, 0.3], [0.34, 0.1], [0.34, -0.1], [0.2, -0.3], [0.001, -0.36]], 14, W, 22, [x, h + 0.25, z]); const c = cs[k++ % 5], b = m.n, s = Math.sign(x); for (let i = 0; i <= 8; i++) for (const y of [0, 1]) V(m, [x, h - 0.25 - y * 1.7 * (1 - i / 8) - (1 - y) * 0 - i * 0.10, z - i * 0.36], [s, 0, 0], c, 29, i / 8); for (let i = 0; i < 8; i++) { const q = b + i * 2; m.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
    for (let z = 6; z < 57; z += 10) for (const x of [-15.6, 15.6]) if (x < 0 || z < 20) post(x, z, 5.2); for (let z = 63; z < 104; z += 10) for (const x of [-9.4, 9.4]) if (Math.abs(z - 78) > 3 && Math.abs(z - 98) > 3) post(x, z, 5); return pack(m); }
  window.MESH = { dogHi: dog(4), dogLo: dog(2, true), tile: slab(1.21, 0.42, 1.21, 0.13), plat: slab(2.3, 0.62, 2.2, 0.2), hex: hexa(), rotor: S.ROT.map(rotor), pend: S.PEN.map(pend), gate: S.PEN.map(gate), volcano: volcano(), lava: lava(), balloon: balloon(), flags: flags(), VC, hex2: hex };
})();
