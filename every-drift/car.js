// La supercar, inventée pour ce clip : aucune marque, aucun modèle 3D. La carrosserie est une formule (des surfaces qui se coupent, adoucies), maillée une fois.
// Repère de la voiture : x vers l'avant, y vers le haut, z vers la droite ; mètres. Une moitié est calculée, l'autre est son reflet.
(function () {
  const { Mesh, mesh, curve, clamp, lerp, sm, add, sub, mul, norm, cross } = window.GEO;
  const XF = 1.36, XR = -1.34, RF = 0.345, RR = 0.362, ZF = 0.845, ZR = 0.835, WF = 0.255, WR = 0.325, AF = 0.392, AR = 0.408; // essieux, rayons, voies, largeurs, passages de roue
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);

  // ── les lignes ──
  const Pw = curve([[2.3, 0.845], [1.9, 0.945], [1.36, 0.988], [0.85, 0.958], [0.3, 0.928], [-0.3, 0.935], [-0.8, 0.985], [-1.34, 1.018], [-1.85, 0.995], [-2.24, 0.945]]); // largeur, vue de dessus
  const hc = curve([[2.32, 0.395], [2.12, 0.492], [1.8, 0.578], [1.36, 0.662], [0.95, 0.745], [0.5, 0.80], [0, 0.83], [-0.6, 0.855], [-1.2, 0.885], [-1.7, 0.905], [-2.02, 0.93], [-2.26, 0.968]]); // capot, au milieu
  const hf = curve([[2.32, 0.40], [2.12, 0.548], [1.8, 0.690], [1.36, 0.792], [1.0, 0.782], [0.55, 0.752], [0.05, 0.758], [-0.45, 0.828], [-0.9, 0.905], [-1.34, 0.948], [-1.8, 0.938], [-2.26, 0.952]]); // crête des ailes
  const zf = curve([[2.3, 0.66], [1.36, 0.765], [0.4, 0.80], [-0.6, 0.80], [-1.34, 0.80], [-2.24, 0.76]]);
  const chan = curve([[1.15, 0], [0.8, 0.012], [0.4, 0.040], [0, 0.068], [-0.35, 0.092], [-0.75, 0.115], [-1, 0.12]]), hg = curve([[1.35, 0.64], [1.1, 0.752], [0.75, 0.900], [0.4, 1.012], [0.1, 1.082], [-0.2, 1.118], [-0.5, 1.120], [-0.9, 1.082], [-1.3, 1.010], [-1.7, 0.925], [-2.1, 0.84]]);
  const gw = curve([[1.35, 0.60], [1.0, 0.72], [0.5, 0.785], [0, 0.795], [-0.4, 0.768], [-0.8, 0.69], [-1.2, 0.575], [-1.6, 0.46], [-2.0, 0.36]]);
  const F = (z, y) => { const u = z / 0.95, v = y - 0.40; return 2.31 - 0.085 * u * u - 0.27 * u * u * u * u * u * u - (v > 0 ? 0.55 * v + 2.4 * v * v : 1.1 * v * v) + 0.05 * sm((0.30 - y) / 0.12) * 0.4; };
  const R = (z, y) => { const u = z / 0.98; return -2.245 + 0.055 * u * u + 0.16 * u * u * u * u * u * u + 0.055 * sm((0.90 - y) / 0.05) - 0.035 * sm((0.66 - y) / 0.08) + 0.10 * sm((0.40 - y) / 0.2); };
  const Bt = (x) => 0.118 + 0.24 * clamp((-1.72 - x) / 0.5) ** 1.25 + 0.05 * clamp((x - 1.9) / 0.4);
  const H = (x, z) => { const c = hc(x), f = hf(x), m = zf(x), d = z - m; if (d < 0) { const u = clamp(1 + d / 0.44); return c - 0.045 * z * z + (f - c + 0.045 * m * m) * u * u * (3 - 2 * u); } return f - 0.9 * d * d; };
  // le côté : renflé, une arête vive, puis un creux qui mène l'air vers la prise
  const W = (x, y) => { const p = Pw(x); let w = p - (y < 0.5 ? 0.42 * (0.5 - y) ** 2 : 0) - (y > 0.56 ? 0.95 * (y - 0.56) ** 2 : 0); const edge = -0.665 - 0.42 * (y - 0.52), on = sm((x - edge) / 0.02), yc = 0.455 + 0.02 * (0.5 - x), hh = 0.155 + 0.02 * x, t = (y - yc) / hh; if (t > -1 && t < 1) { const q = 1 - t * t; w -= chan(x) * q * q * on * sm((1.12 - x) / 0.3); }
    const cl = 0.655 + 0.045 * clamp((0.9 - x) / 1.6); w += 0.010 * (1 - sm(Math.abs(y - cl) / 0.05)) * sm((1.0 - x) / 0.4) * sm((x + 1.7) / 0.5); // l'arête d'épaule
    for (const [ax, ay, ar] of [[XF, RF, AF], [XR, RR, AR]]) { const r = Math.hypot(x - ax, y - ay) - ar - 0.02; w += 0.016 * (1 - sm(Math.abs(r) / 0.055)); } return w; };

  // ── les zones : dessinées à plat, creusées ici, colorées dans trace.js (mêmes points) ──
  // vue : 'xz' (dessus), 'xy' (côté), 'zy' (avant ou arrière) ; t : profondeur du creux ; m : matière (1 noir brillant, 2 grille, 3 noir mat, 4 carbone)
  const ZONES = [
    { n: 'phare', v: 'xz', p: [[2.135, 0.44], [2.10, 0.70], [1.90, 0.838], [1.56, 0.872], [1.70, 0.79], [1.93, 0.735], [2.03, 0.60], [2.09, 0.44]], a: [1.4, 9], t: 0.016, m: 1 },
    { n: 'prise avant', v: 'zy', p: [[0.46, 0.185], [0.83, 0.185], [0.855, 0.33], [0.80, 0.425], [0.66, 0.40], [0.52, 0.29]], a: [1.75, 9], t: 0.14, m: 2 },
    { n: 'prise centrale', v: 'zy', p: [[-1, 0.185], [0.40, 0.185], [0.45, 0.285], [0.34, 0.325], [-1, 0.325]], a: [1.9, 9], t: 0.09, m: 2 },
    { n: 'capot', v: 'xz', p: [[1.50, 0.20], [1.36, 0.50], [1.17, 0.53], [1.25, 0.18]], a: [1, 1.8], t: 0.028, m: 3 },
    { n: 'ouïe', v: 'xy', p: [[0.935, 0.24], [0.80, 0.24], [0.835, 0.50], [0.90, 0.665], [0.95, 0.665], [0.93, 0.50]], a: [0.6, 1.1], t: 0.03, m: 3 },
    { n: 'feu', v: 'zy', p: [[-1, 0.725], [0.70, 0.735], [0.90, 0.665], [0.905, 0.79], [0.78, 0.835], [-1, 0.835]], a: [-9, -1.8], t: 0.035, m: 1 },
    { n: 'grille arrière', v: 'zy', p: [[-1, 0.40], [0.56, 0.40], [0.72, 0.50], [0.80, 0.665], [0.62, 0.690], [-1, 0.685]], a: [-9, -1.8], t: 0.05, m: 2 },
    { n: 'sorties arrière', v: 'zy', p: [[0.76, 0.40], [0.90, 0.42], [0.93, 0.60], [0.87, 0.62]], a: [-9, -1.8], t: 0.07, m: 3 },
    { n: 'pont', v: 'xz', p: [[-1.80, -1], [-1.80, 0.30], [-2.02, 0.34], [-2.02, -1]], a: [-2.05, -1.5], t: 0.02, m: 3 },
  ];
  const poly = (P, x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const c = y >= P[i][1], e = y < P[j][1], f = ex * wy > ey * wx; if ((c && e && f) || (!c && !e && !f)) s = -s; } return s * Math.sqrt(d); };
  // les joints entre les panneaux (lignes fines, dessinées dans trace.js)
  const JOINTS = [
    { v: 'xy', p: [[0.60, 0.83], [0.70, 0.62], [0.665, 0.40], [0.585, 0.215], [-0.36, 0.215], [-0.50, 0.36], [-0.545, 0.60], [-0.50, 0.83]] }, // porte
    { v: 'xz', p: [[1.03, 0], [1.10, 0.42], [1.24, 0.62], [1.62, 0.66], [1.98, 0.52], [2.07, 0.36], [2.10, 0]] }, // coffre avant
    { v: 'xy', p: [[-1.70, 0.60], [-1.86, 0.62], [-2.02, 0.655]] }, { v: 'xy', p: [[1.71, 0.50], [1.80, 0.56], [1.86, 0.62]] },
    { v: 'xz', p: [[-1.55, 0], [-1.55, 0.44], [-1.50, 0.56], [-1.05, 0.70]] },
    { v: 'xy', p: [[-0.985, 0.735], [-1.075, 0.735], [-1.075, 0.80], [-0.985, 0.80], [-0.985, 0.735]] }, // trappe à essence
  ];

  const canopy = (x, y, z) => { z = Math.abs(z); const xx = x + 0.30 * z * z * sm((x + 0.1) / 0.6), w = gw(x) - 0.78 * (y - 0.78) - 0.55 * Math.max(0, y - 0.9) ** 2, top = (y - hg(xx) + 0.10 * z * z + 0.16 * z * z * z * z) * 0.92, side = (z - w) * 0.80; return smax(top, side, 0.11); };
  function body(x, y, z) {
    z = Math.abs(z); let d = smax((y - H(x, z)) * 0.93, z - W(x, y), 0.085); d = smax(d, (x - F(z, y)) * 0.92, 0.075); d = smax(d, R(z, y) - x, 0.028); d = smax(d, Bt(x) - y, 0.03);
    for (const [ax, ay, ar, zi] of [[XF, RF, AF, 0.60], [XR, RR, AR, 0.56]]) d = smax(d, -Math.max(Math.hypot(x - ax, y - ay) - ar, zi - z), 0.014);
    { const e = -0.665 - 0.42 * (y - 0.52), b = Math.max(Math.abs(y - 0.478) - 0.112, x - e - 0.05, -1.0 - x, z - (Pw(x) - 0.052), 0.70 - z); d = smax(d, -b, 0.012); } // la prise d'air latérale
    for (const q of ZONES) { if (x < q.a[0] || x > q.a[1]) continue; const p = q.v === 'xz' ? poly(q.p, x, z) : q.v === 'xy' ? poly(q.p, x, y) : poly(q.p, z, y); if (p < 0.03) d = smax(d, smin(d + q.t, -p * 0.85, 0.012), 0.009); }
    const cab = Math.max(canopy(x, y, z) + 0.035, -0.82 - x, x - 1.0, 0.30 - y, z - 0.715 - 0.3 * Math.max(0, y - 0.74)); return Math.max(d, -cab); // l'habitacle est creux
  }

  // ── matières (numéros partagés avec trace.js) ──
  const M = { COL: 1, BODY: 2, CANOPY: 3, CARBON: 4, RUBBER: 5, RIM: 6, DISC: 7, LEDW: 8, LEDR: 9, BLACK: 10, MATT: 11 };

  function half(h = 0.0085) { // une moitié de carrosserie (z > 0), avec ses pièces
    const m = new Mesh(1 << 19); mesh(body, [-2.36, 0.08, -2 * h], [2.42, 1.02, 1.08], h, m, (v) => (v[2] < -h ? null : [M.BODY])); mesh((x, y, z) => Math.max(canopy(x, y, z), 0.70 - y, -1.98 - x), [-2.0, 0.68, -2 * h], [1.30, 1.16, 0.90], h, m, (v, n) => (v[2] < -h || n[1] < -0.8 ? null : [M.CANOPY]));
    // la lame avant et la jupe : en carbone
    m.mat(M.CARBON); { const out = (z) => F(z, 0.2) + 0.045 - 0.02 * z, fr = (u) => 0.93 * u; for (const [y, fl] of [[0.112, 0], [0.094, 1]]) m.grid(28, 4, (u, v) => { const z = fr(u), a = out(z); return [lerp(a, a - 0.30, v), y + 0.004 * (1 - v), z]; }, { flip: !fl }); m.grid(28, 1, (u, v) => { const z = fr(u); return [out(z), 0.098 + 0.018 * v, z]; });
      m.grid(1, 6, (u, v) => { const x = lerp(1.80, 2.06, v); return [x, 0.10 + 0.13 * u * (1 - 0.6 * v), W(x, 0.2) + 0.012 - 0.03 * v * v]; }); }
    { const w = (x) => W(x, 0.17) + 0.03 + 0.012 * sm((0.2 - x) / 1); for (const y of [0.108, 0.128]) m.grid(24, 2, (u, v) => { const x = lerp(0.93, -0.90, u); return [x, y, lerp(0.80, w(x), v)]; }, { flip: y < 0.12 }); m.grid(24, 1, (u, v) => { const x = lerp(0.93, -0.90, u); return [x, 0.108 + 0.02 * v, w(x)]; }); m.box([-0.84, 0.17, 0.985], [0.075, 0.05, 0.004]); }
    // le diffuseur
    m.mat(M.CARBON); for (const z of [0.13, 0.36, 0.60]) m.grid(10, 1, (u, v) => { const x = lerp(-1.70, -2.21, u); return [x, lerp(0.115 + 0.045 * u, Bt(x) + 0.01, v), z]; }); m.grid(10, 1, (u, v) => { const x = lerp(-1.75, -2.20, u); return [x, lerp(0.135 + 0.06 * u, Bt(x) + 0.02, v), 0.78]; });
    { const Y = (x) => 0.113 + 0.046 * (-1.70 - x) / 0.51, E = (z) => -2.235 + 0.10 * sm((z - 0.45) / 0.38); for (const fl of [0, 1]) m.grid(10, 12, (u, v) => { const z = 0.83 * v, x = lerp(-1.70, E(z), u); return [x, Y(x) - 0.006 + 0.012 * fl, z]; }, { flip: !fl }); m.grid(1, 12, (u, v) => { const z = 0.83 * v, x = E(z); return [x, Y(x) - 0.006 + 0.012 * u, z]; }); } // la semelle qui relie les ailettes
    // les feux : un trait rouge d'un bord à l'autre, qui se casse au bout
    m.mat(M.LEDR); { const L = []; for (let i = 0; i <= 40; i++) { const z = 0.885 * i / 40, y = 0.792 - 0.022 * sm((z - 0.62) / 0.3), t = 0.0075 + 0.006 * sm((z - 0.6) / 0.3); L.push([z, y, t]); } const X = (z, y) => R(z, y) + 0.014; for (let i = 0; i < 40; i++) { const [z0, y0, t0] = L[i], [z1, y1, t1] = L[i + 1]; m.quad([X(z0, y0), y0 - t0, z0], [X(z1, y1), y1 - t1, z1], [X(z1, y1), y1 + t1, z1], [X(z0, y0), y0 + t0, z0]); m.quad([X(z0, y0), y0 + t0, z0], [X(z1, y1), y1 + t1, z1], [X(z1, y1) + 0.03, y1 + t1, z1], [X(z0, y0) + 0.03, y0 + t0, z0]); }
      for (let i = 0; i < 5; i++) { const z = 0.68 + i * 0.041, y = 0.728 - 0.010 * i, x = R(z, y) + 0.012; m.quad([x, y - 0.019, z], [x, y - 0.019, z + 0.022], [x, y + 0.019, z + 0.030], [x, y + 0.019, z + 0.008]); } }
    // les phares : un trait de lumière et trois blocs
    m.mat(M.LEDW); { const L = [[2.108, 0.455], [2.078, 0.66], [1.885, 0.812], [1.62, 0.858]], S = (t) => { const k = t * 3, i = Math.min(2, k | 0), u = k - i, a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(3, i + 2)], q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); return [q(0), q(1)]; }, surf = (x, z) => { let y = 0.9; for (let i = 0; i < 60; i++) y -= body(x, y, z) * 0.7; return y; }, line = []; for (let i = 0; i <= 26; i++) { const [x, z] = S(i / 26); line.push([x, surf(x, z) + 0.008, z]); } m.tube(line, 0.0062, 6);
      for (const [x, z] of [[2.052, 0.585], [1.985, 0.690], [1.885, 0.765]]) { const y = surf(x, z) + 0.004; const c = [x, y, z], n = norm([0.75, 0.62, 0.12]), s = norm(cross(n, [0, 1, 0])), u = cross(s, n); m.quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(c, add(mul(s, a * 0.030), mul(u, b * 0.012))))); } }
    // rétroviseur
    m.mat(M.BLACK); { const c = [0.70, 0.905, 0.975]; m.grid(18, 12, (u, v) => { const a = u * 2 * Math.PI, b = (v - 0.5) * Math.PI, k = Math.cos(b), q = (t) => Math.sign(t) * Math.abs(t) ** 0.7; return [c[0] - 0.005 + 0.088 * q(Math.sin(b)) * (1) - 0.02 * q(k * Math.cos(a)), c[1] + 0.052 * q(k * Math.sin(a)) + 0.0, c[2] + 0.105 * q(k * Math.cos(a))]; }); m.tube([[0.66, 0.815, 0.80], [0.68, 0.865, 0.87], [0.70, 0.89, 0.93]], 0.014, 8); }
    // l'aileron et son pied
    m.mat(M.CARBON); { const foil = (u, ch, c) => { const t = u * 2 * Math.PI, x = 0.5 + 0.5 * Math.cos(t), th = 0.075 * (1.4 * Math.sqrt(x) - 0.6 * x - 1.6 * x * x + 1.3 * x * x * x - 0.5 * x * x * x * x), y = -0.10 * x * (1 - x) * 2.2 + (t < Math.PI ? th : -th); return [c[0] - x * ch, c[1] + y * ch + 0.16 * x * ch, c[2]]; }; m.grid(36, 14, (u, v) => foil(u, 0.30 - 0.03 * v * v, [-1.86 - 0.05 * v * v, 1.165 - 0.018 * v * v, 0.86 * v]), {}); m.grid(1, 1, (u, v) => [-1.87 - 0.34 * u, 1.105 + 0.125 * v - 0.02 * u, 0.862]); m.grid(1, 1, (u, v) => [-1.87 - 0.34 * u, 1.105 + 0.125 * v - 0.02 * u, 0.868]); m.mat(M.BLACK); m.grid(8, 1, (u, v) => { const a = u, x = -1.72 - 0.30 * a * a + 0.09 * v * (1 - a), y = 0.90 + 0.262 * Math.sin(a * 1.45); return [x, y - 0.0 + 0.03 * v * a, 0.42]; }); m.grid(8, 1, (u, v) => { const a = u, x = -1.72 - 0.30 * a * a + 0.09 * v * (1 - a), y = 0.90 + 0.262 * Math.sin(a * 1.45); return [x, y + 0.03 * v * a, 0.432]; }); }
    // échappement
    { const t = new Mesh(); t.mat(M.DISC); t.lathe([[0.052, -0.10], [0.052, 0.02], [0.064, 0.022], [0.066, -0.06]], 6); t.mat(M.MATT); t.lathe([[0.0, -0.08], [0.052, -0.08]], 6); for (const z of [0.34]) m.merge(t, (p) => [-2.225 - p[2], 0.545 + p[1], z + p[0]]); }
    return m;
  }

  // ── une roue : pneu, jante à dix branches, disque ; l'axe est z, l'extérieur vers +z ──
  function wheel(R0, w) {
    const m = new Mesh(1 << 14), a = w / 2, rr = R0 - 0.088; m.mat(M.RUBBER); m.lathe([[rr - 0.004, -a + 0.03], [rr + 0.010, -a + 0.006], [rr + 0.040, -a - 0.004], [R0 - 0.026, -a + 0.004], [R0 - 0.008, -a + 0.020], [R0 - 0.001, -a + 0.045], [R0, 0], [R0 - 0.001, a - 0.045], [R0 - 0.008, a - 0.020], [R0 - 0.026, a - 0.004], [rr + 0.040, a + 0.004], [rr + 0.010, a - 0.006], [rr - 0.004, a - 0.03]], 96, { smooth: true });
    m.mat(M.RIM); m.lathe([[rr - 0.012, -a + 0.03], [rr - 0.022, -0.02], [rr - 0.020, a - 0.05], [rr - 0.010, a - 0.022], [rr + 0.004, a - 0.010], [rr + 0.008, a - 0.012]], 96, { smooth: true });
    const zh = a - 0.075, zr = a - 0.024; for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const t = k / 5 * 2 * Math.PI, sp = (u, p, q) => { const r = lerp(0.045, rr - 0.012, u), an = t + s * (0.10 + 0.17 * u ** 1.2) * (1 - 0.18 * (1 - u)), wd = lerp(0.017, 0.0115, u) * (1 + 0.5 * sm((u - 0.85) / 0.15)), zz = lerp(zh, zr, u * u * 0.75 + u * 0.25) - 0.010 * Math.sin(u * Math.PI), th = lerp(0.034, 0.020, u); return [Math.cos(an) * r - Math.sin(an) * p * wd, Math.sin(an) * r + Math.cos(an) * p * wd, zz - (q < 0 ? th : 0) - 0.006 * Math.abs(p)]; };
      m.grid(14, 2, (u, v) => sp(u, v * 2 - 1, 1), { flat: false }); m.grid(14, 1, (u, v) => sp(u, 1, 1 - 2 * v)); m.grid(14, 1, (u, v) => sp(u, -1, 2 * v - 1)); }
    m.mat(M.RIM); m.lathe([[0.062, zh - 0.05], [0.062, zh - 0.004], [0.054, zh + 0.006], [0.036, zh + 0.004]], 40, { smooth: false }); m.mat(M.LEDR + 100); m.lathe([[0.036, zh + 0.004], [0.034, zh + 0.026], [0.024, zh + 0.030], [0.0, zh + 0.030]], 6);
    m.mat(M.DISC); m.lathe([[0.075, zh - 0.095], [0.188, zh - 0.095], [0.188, zh - 0.125], [0.075, zh - 0.125]], 72); m.mat(M.MATT); m.lathe([[0.0, zh - 0.07], [0.075, zh - 0.07], [0.078, zh - 0.13]], 32); m.lathe([[0.0, -a + 0.05], [rr - 0.02, -a + 0.04]], 32);
    return m;
  }
  function caliper(R0, w) { const m = new Mesh(), zh = w / 2 - 0.075; m.col([1.0, 0.72, 0.02], 0.25); const f = (u, r, z) => [Math.cos(u) * r, Math.sin(u) * r, z]; const a0 = 0.35, a1 = 1.25; for (const [z0, z1] of [[zh - 0.082, zh - 0.138]]) { m.grid(12, 1, (u, v) => f(lerp(a0, a1, u), lerp(0.125, 0.205, v), z0)); m.grid(12, 1, (u, v) => f(lerp(a0, a1, u), 0.205, lerp(z0, z1, v))); m.grid(12, 1, (u, v) => f(lerp(a0, a1, u), 0.125, lerp(z0, z1, v))); m.grid(1, 1, (u, v) => f(a0, lerp(0.125, 0.205, u), lerp(z0, z1, v))); m.grid(1, 1, (u, v) => f(a1, lerp(0.125, 0.205, u), lerp(z0, z1, v))); } return m; }

  // ── l'intérieur : sièges, volant, tableau de bord, et Pixel qui conduit (à gauche, donc z < 0) ──
  function inside() {
    const m = new Mesh(); m.col([0.035, 0.035, 0.04], 0.75); const seat = (z) => { m.grid(10, 12, (u, v) => { const a = (u - 0.5) * 2, y = lerp(0.38, 0.98, v); return [-0.30 - 0.20 * v + 0.07 * a * a, y, z + a * (0.24 - 0.07 * v * v)]; }); m.grid(10, 8, (u, v) => { const a = (u - 0.5) * 2; return [lerp(-0.32, 0.18, v), 0.40 + 0.06 * v + 0.05 * a * a, z + a * 0.25]; }); m.box([-0.50, 1.0, z], [0.03, 0.055, 0.10]); }; seat(0.38); seat(-0.38);
    m.box([0.62, 0.70, 0], [0.16, 0.07, 0.66]); m.box([0.12, 0.45, 0], [0.42, 0.10, 0.09]); m.box([-0.80, 0.62, 0], [0.03, 0.34, 0.66]); m.col([0.02, 0.02, 0.02], 0.5); { const c = [0.40, 0.755, -0.38], L = []; for (let i = 0; i < 28; i++) { const t = i / 28 * 2 * Math.PI; L.push([c[0] + 0.05 * Math.sin(t), c[1] + 0.155 * Math.sin(t), c[2] + 0.165 * Math.cos(t)]); } m.tube(L, 0.014, 6, true); m.box(c, [0.02, 0.03, 0.14]); }
    m.col([0.1, 0.55, 1.0], 0.5, 0, 3); m.quad([0.462, 0.735, -0.52], [0.462, 0.735, -0.24], [0.475, 0.80, -0.24], [0.475, 0.80, -0.52]); m.col([1.0, 0.25, 0.1], 0.5, 0, 3); m.quad([0.462, 0.66, -0.10], [0.462, 0.66, 0.10], [0.475, 0.76, 0.10], [0.475, 0.76, -0.10]);
    const D = window.PIXEL_DOG, s = 0.036, hex = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2); // son dessin, en cubes, assis au volant
    D.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.' || c < 3 || r > 11) return; const t = ch === 'c' || ch === 'd' || ch === 'e' || ch === 'f' ? 4 : ch === 'a' ? 3.6 : 3.8; const gl = ch === 'f' || ch === 'e' ? 6 : 0; m.col(hex(D.pal[ch]), 0.55, 0, gl); m.box([-0.18 + (c - 8) * s, 0.955 - (r - 3) * s, -0.38], [s / 2, s / 2, t * s / 2]); }));
    return m;
  }

  // ── les voitures des premières versions en 3D ──
  function low(level = 0) {
    const m = new Mesh(), red = [0.78, 0.028, 0.035], dk = [0.02, 0.025, 0.045]; // section : bas, épaule, bord du capot, milieu
    const S = [[2.28, [0.20, 0.70], [0.40, 0.74], [0.44, 0.52], [0.45, 0]], [2.0, [0.13, 0.90], [0.55, 0.93], [0.60, 0.62], [0.54, 0]], [1.36, [0.13, 0.96], [0.70, 0.99], [0.80, 0.74], [0.68, 0]], [0.95, [0.13, 0.94], [0.68, 0.96], [0.77, 0.76], [0.75, 0]], [0, [0.13, 0.90], [0.68, 0.94], [0.79, 0.80], [0.82, 0]], [-0.8, [0.13, 0.95], [0.74, 0.99], [0.88, 0.80], [0.87, 0]], [-1.34, [0.13, 0.98], [0.80, 1.02], [0.95, 0.80], [0.89, 0]], [-2.0, [0.20, 0.96], [0.80, 1.0], [0.94, 0.78], [0.92, 0]], [-2.24, [0.34, 0.90], [0.72, 0.94], [0.95, 0.74], [0.95, 0]]];
    for (const s of [1, -1]) { const P = (i, k) => [S[i][0], S[i][1 + k][0], s * S[i][1 + k][1]], q = (a, b, c, d) => (s > 0 ? m.quad(a, b, c, d) : m.quad(a, d, c, b)); m.col(red, 0.4); for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < 3; k++) q(P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1)); q(P(0, 3), P(0, 0), P(0, 1), P(0, 2)); m.col([0.03, 0.03, 0.035], 0.6); const L = S.length - 1; q(P(L, 0), P(L, 3), P(L, 2), P(L, 1)); q([S[0][0], 0.2, 0], [S[L][0], 0.3, 0], P(L, 0), P(0, 0));
      m.col(dk, 0.1); q([1.05, 0.76, 0], [0.98, 0.76, s * 0.70], [0.22, 1.07, s * 0.52], [0.22, 1.10, 0]); q([0.98, 0.76, s * 0.70], [-0.75, 0.86, s * 0.74], [-0.55, 1.08, s * 0.52], [0.22, 1.07, s * 0.52]); m.col(level ? dk : red, level ? 0.1 : 0.4); q([0.22, 1.10, 0], [0.22, 1.07, s * 0.52], [-0.55, 1.08, s * 0.52], [-0.55, 1.12, 0]); m.col(dk, 0.1); q([-0.55, 1.12, 0], [-0.55, 1.08, s * 0.52], [-1.65, 0.93, s * 0.42], [-1.65, 0.93, 0]); m.col(red, 0.4); q([-0.55, 1.08, s * 0.52], [-0.75, 0.86, s * 0.74], [-1.65, 0.93, s * 0.44], [-1.65, 0.93, s * 0.42]);
      m.col([0.9, 0.95, 1], 0.4, 0, 2); q([2.045, 0.552, s * 0.60], [2.06, 0.50, s * 0.86], [1.78, 0.672, s * 0.90], [1.80, 0.70, s * 0.70]); m.col([1, 0.05, 0.03], 0.4, 0, 2); q([-2.25, 0.74, 0], [-2.25, 0.74, s * 0.88], [-2.25, 0.82, s * 0.88], [-2.25, 0.82, 0]);
      m.col([0.03, 0.03, 0.035], 0.5); m.box([-2.0, 1.17, s * 0.44], [0.15, 0.014, 0.44]); m.box([-1.98, 1.05, s * 0.44], [0.05, 0.12, 0.015]); m.box([0.70, 0.88, s * 0.90], [0.06, 0.045, 0.10]); m.box([1.36, 0.42, s * 0.90], [0.36, 0.30, 0.10]); m.box([-1.34, 0.44, s * 0.90], [0.38, 0.32, 0.12]); }
    return m;
  }
  function lowWheel(R0, w, n = 10) { const m = new Mesh(); m.col([0.025, 0.025, 0.028], 0.8); m.lathe([[R0 * 0.62, -w / 2], [R0, -w / 2], [R0, w / 2], [R0 * 0.62, w / 2]], n); m.col([0.55, 0.57, 0.62], 0.4); m.lathe([[0.0, w / 2 - 0.02], [R0 * 0.62, w / 2 - 0.02]], n); m.col([0.10, 0.10, 0.11], 0.6); for (let k = 0; k < 5; k++) { const t = k / 5 * 2 * Math.PI; const c = Math.cos(t), s = Math.sin(t); m.box([R0 * 0.38, 0, w / 2 - 0.012], [R0 * 0.14, 0.028, 0.004], (p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]); } return m; }

  window.CAR = { XF, XR, RF, RR, ZF, ZR, WF, WR, AF, AR, ZONES, JOINTS, M, half, wheel, caliper, inside, low, lowWheel, body, canopy, H, W, F, R, hg, gw };
})();
