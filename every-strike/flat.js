// Les versions 1 à 5 : le jeu à plat, dessiné dans un canvas 2D. Chaque version part de la précédente.
(function () {
  const P = window.PLAN, { clamp, sm, h1 } = P, W = 1080, H = 1920, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // la même caméra que la 3D, réduite au plan z = 0
  function view(t) { const c = P.cam(t), o = P.project(c, [0, 0, 0]), S = 960 / Math.tan(c.fov / 2) / o[2]; return { t, X: (x) => P.project(c, [x, 0, 0])[0], Y: (y) => o[1] - y * S, S, cx: c.pos[0] }; }
  const DOG = window.PIXEL_DOG;
  function sprite(g, q, d, s, snap) {
    const sn = snap || ((v) => v), x0 = sn(q.X(d.x) - 8 * s), y0 = sn(q.Y(d.y)) - 14 * s;
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') return; let dx = 0, dy = 0; if (r >= 12) dx = d.air ? (c < 8 ? -1 : 1) : 0; else if (d.squash > 0.1) dy = 1; if (r <= 6 && c >= 9) { dy -= d.headUp > 0.15 ? 1 : 0; dx -= d.headUp > 0.4 ? 1 : 0; } if (r <= 1 && d.ear > 0.25) dx -= 1; if (c <= 2) dy += Math.round(Math.sin(q.t * 14) * 0.7 * d.wag); g.fillStyle = DOG.pal[ch]; g.fillRect(x0 + (c + dx) * s, y0 + (r + dy) * s, s + (snap ? 0 : 0.6), s + (snap ? 0 : 0.6)); }));
  }
  // l'éclair des débuts : une ligne brisée, la même forme que l'éclair en volume de la version 6
  const ZX = [0.02, -0.075, 0.055, -0.05, 0.075, -0.02, 0], ZY = [1.02, 0.74, 0.70, 0.42, 0.385, 0.12, 0];
  const zig = (u, m) => { const y = 1 - u; for (let i = 0; i < 6; i++) if (y <= ZY[i] && y >= ZY[i + 1]) return m * (ZX[i] + (ZX[i + 1] - ZX[i]) * (ZY[i] - y) / (ZY[i] - ZY[i + 1])); return 0; };

  // l'éclair des tout débuts : le symbole ⚡, en 5 × 7 carrés
  const ICON = ['...##', '..##.', '.##..', '#####', '..##.', '.##..', '##...'];

  function draw(g, t, v) {
    const q = view(t), d = P.dog(t), a = P.age(t, v), e = P.at(v), h = P.treeH(v), R = P.Rf(v); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; if (v >= 4) return pixel(g, t, v, q, d, a, e, R, h);
    // 1. des carrés gris   2. de la couleur   3. un héros
    const col = v >= 2, y0 = q.Y(0), u = Math.round(0.40 * q.S), hit = a >= 0 && a < 0.62, fl = hit && a < 0.14, C = (n, c) => { g.fillStyle = col ? c : n; };
    C('#b9b9b9', '#6f86d6'); g.fillRect(0, 0, W, H); C('#8d8d8d', '#7fa83f'); g.fillRect(0, y0, W, H - y0);
    if (v >= 3) { g.fillStyle = '#6b9433'; for (let i = 0; i < 40; i++) g.fillRect((h1(i) * W * 1.1) | 0, y0 + 40 + Math.floor(h1(i + 50) * 12) * 46, 46, 14); }
    const cx = Math.round(q.X(e[0])), yt = q.Y(h), yc = 585; // le nuage : quelques blocs
    C('#7d7d7d', '#4a5187'); if (v < 3) g.fillRect(cx - 3 * u, yc - 1.15 * u, 6 * u, 1.15 * u); else { g.fillRect(cx - 3.3 * u, yc - 0.85 * u, 6.4 * u, 0.85 * u); g.fillRect(cx - 2.1 * u, yc - 1.4 * u, 3.8 * u, 0.7 * u); g.fillStyle = '#5d659d'; g.fillRect(cx - 2.1 * u, yc - 1.4 * u, 3.8 * u, 0.25 * u); }
    // l'arbre : un tronc, un carré de feuilles
    const tw = 0.36 * q.S; C('#5e5e5e', '#7a4b2b'); g.fillRect(cx - tw / 2, q.Y(h * 0.5), tw, y0 - q.Y(h * 0.5)); const rw = R * q.S, yb = q.Y(h * 0.36); C(fl ? '#ffffff' : '#777777', fl ? '#ffe27a' : '#e8812a');
    if (v < 3) g.fillRect(cx - rw * 0.86, yt, rw * 1.72, yb - yt); else { const s = (yb - yt) / 5; for (const [i, w] of [[0, 0.44], [1, 0.8], [2, 1.0], [3, 1.0], [4, 0.72]]) g.fillRect(cx - rw * w, yt + i * s, rw * 2 * w, s + 1); g.fillStyle = fl ? '#fff3b8' : '#f5a23c'; g.fillRect(cx - rw * 0.62, yt + s, rw * 0.5, s); g.fillRect(cx + rw * 0.1, yt + 2 * s, rw * 0.5, s); g.fillStyle = fl ? '#ffcf4a' : '#cf6a1e'; g.fillRect(cx - rw * 0.85, yt + 3.2 * s, rw * 0.6, s * 0.8); g.fillRect(cx + rw * 0.3, yt + 3.4 * s, rw * 0.5, s * 0.6); }
    // Pixel : un carré, puis son sprite
    if (v < 3) { const w = 1.0 * q.S, hh = 1.0 * q.S * (1 - d.squash * 0.6), x = q.X(d.x) - w / 2, y = q.Y(d.y); C('#4a4a4a', '#c0423b'); g.fillRect(x, y - hh, w, hh); C('#dedede', '#5ef0ff'); g.fillRect(x + w * 0.72, y - hh * (0.82 + 0.1 * d.headUp), w * 0.16, w * 0.16); } else sprite(g, q, d, 0.084 * q.S);
    if (hit) { // l'éclair « pas fait » : des carrés posés en escalier, qui changent de côté par à-coups
      const st = Math.floor(a * 12), k = (yt + 6 - yc) / 7, tot = st < 1 ? 4 : 7, x0 = cx - 2 * k + (st % 4 < 2 ? 0 : v < 3 ? k : k / 2);
      for (const [c, z] of v < 2 ? [['#f6f6f6', 0]] : v < 3 ? [['#ffd21f', 0]] : [['#e08a10', k * 0.24], ['#ffe04a', 0]]) { g.fillStyle = c; for (let r = 0; r < tot; r++) for (let i = 0; i < 5; i++) if (ICON[r][i] === '#') g.fillRect(x0 + i * k - z, yc + r * k - z, k + 2 * z + 0.6, k + 2 * z + 0.6); }
      if (v >= 3) { g.fillStyle = '#fffbe0'; for (const [i, r] of [[3, 0], [2, 1], [1, 2], [0, 3], [2, 4], [1, 5]]) if (r < tot) g.fillRect(x0 + i * k, yc + r * k, k * 0.5, k); } }
  }

  // 4. du pixel art sur une petite grille   5. un monde derrière, en couches
  const lo = mk(180, 320), lg = lo.getContext('2d', { willReadFrequently: true }), px = (x, y, w, h, c) => { lg.fillStyle = c; lg.fillRect(x, y, w, h); }, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], by = (x, y) => BAYER[(x & 3) + 4 * (y & 3)] / 16 - 0.47;
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = (z) => z * z * (3 - 2 * z), h = (p, q) => h1(p * 17.3 + q * 91.7), l = (p, q, w) => p + (q - p) * w; return l(l(h(i, j), h(i + 1, j), f(a)), l(h(i, j + 1), h(i + 1, j + 1), f(a)), f(b)); };
  const LEAF = ['#8c2f1c', '#b8481c', '#dd6a1f', '#f08a2a', '#fbb040', '#ffd66b'], HOT = ['#d9701f', '#f39a2c', '#ffc548', '#ffe27a', '#fff3b8', '#ffffff'];
  const BL = [[0, 0.66, 0.30, 0.25], [-0.30, 0.56, 0.23, 0.19], [0.31, 0.57, 0.24, 0.20], [-0.12, 0.80, 0.19, 0.16], [0.14, 0.83, 0.19, 0.17]];
  function tree(q, e, h, B, K, a, t, fine) { const X = (x) => Math.round(q.X(e[0] + x * h) / K / B) * B, Y = (y) => Math.round(q.Y(y * h) / K / B) * B, y0 = Y(0), hot = a >= 0 && a < 0.62 ? (a < 0.14 ? 1 : 0.5) : 0, wd = Math.max(B, Math.round(0.052 * h * q.S / K / B) * B);
    for (let y = Y(0.5); y < y0 + B; y += B) { const u = (y0 - y) / Math.max(1, y0 - Y(0.5)), w = Math.max(B, wd + (u < 0.12 ? B * 2 : 0) + (u < 0.05 ? B : 0) - (u > 0.6 ? B : 0)); px(X(0) - w, y, w * 2, B, '#5a3826'); px(X(0) - w, y, Math.max(B, w * 0.7), B, '#7d5236'); if (fine && ((y * 7) % 5 < 2)) px(X(0) + ((y * 3) % 3), y, 1, 1, '#452a1c'); }
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) px(X(s * (0.02 + i * 0.022)) - B, Y(0.33 + i * 0.022), B * 2, B * 2, '#5a3826');
    const x0 = X(-0.56), x1 = X(0.58), ya = Y(1.02), yb = Y(0.34), kx = h * q.S / K; for (let y = ya; y < yb; y += B) for (let x = x0; x < x1; x += B) { const ux = (x + B / 2 - q.X(e[0]) / K) / kx, uy = (q.Y(0) / K - y - B / 2) / kx; let best = -9, sh = 0; for (const [bx, b1, rx, ry] of BL) { const dx = (ux - bx) / rx, dy = (uy - b1) / ry, r = 1 - Math.hypot(dx, dy) + (vn(ux * 26 + 40, uy * 26) - 0.5) * 0.42; if (r > best) { best = r; sh = dy * 0.55 - dx * 0.28; } } if (best < 0) continue; const n = vn(ux * 40 + 7, uy * 40 + 3) + 0.5 * vn(ux * 15, uy * 15 + 9), z = 2.2 + sh * 1.9 + (n - 0.75) * 2.6 + (fine ? by(x, y) * 1.1 : 0) + hot * (fine ? 1.2 * (uy - 0.5) * 3 : 0); px(x, y, B, B, (hot > 0.7 ? HOT : LEAF)[clamp(Math.round(z), 0, 5)]); }
  }
  function bolt(q, e, h, B, K, a, yTop, fine) { const st = Math.floor(a * 15); if (a < 0 || a >= 0.62) return; const cx = q.X(e[0]) / K, yt = q.Y(h * 0.99) / K, L = yt - yTop, m = (st % 4 < 2 ? 1 : -1) * (fine ? 1.9 : 2.3), rows = Math.ceil(L / B), tot = st < 1 ? rows * 0.7 : rows, pts = []; for (let i = 0; i <= rows; i++) pts.push(Math.round((cx + zig(i / rows, m) * L + (fine ? (h1(i * 3 + st * 7) - 0.5) * 2.4 : 0)) / B) * B);
    const arm = (x, y, dir, n) => { const o = []; for (let i = 0; i < n; i++) { x += dir * B * (h1(i + x) < 0.62 ? 1 : h1(i * 3 + y) < 0.5 ? 0 : 2); y += B * (h1(i * 5 + y) < 0.7 ? 1 : 0); o.push([Math.round(x / B) * B, Math.round(y / B) * B]); } return o; }, arms = [arm(pts[Math.floor(rows * 0.27)], yTop + rows * 0.27 * B, -Math.sign(m), 16), arm(pts[Math.floor(rows * 0.5)], yTop + rows * 0.5 * B, Math.sign(m), fine ? 22 : 12), ...(fine ? [arm(pts[Math.floor(rows * 0.72)], yTop + rows * 0.72 * B, -Math.sign(m), 15), arm(pts[Math.floor(rows * 0.12)], yTop + rows * 0.12 * B, Math.sign(m), 18)] : [])];
    for (const [c, w] of fine ? [['#8f6bff', 3], ['#ffd23a', 2], ['#ffffff', 0.7]] : [['#ffb31f', 2], ['#fff7b8', 0.7]]) { const ww = Math.max(B, Math.round(w * (fine ? 2.0 : 2.6) / B) * B); for (let i = 1; i < tot; i++) { const l = Math.min(pts[i], pts[i - 1]), r = Math.max(pts[i], pts[i - 1]); if (c === '#8f6bff') { for (let x = l - ww; x < r + ww + B; x++) if (by(x, i) > -0.1) px(x, yTop + i * B, 1, B, c); } else px(l - (ww >> 1), yTop + i * B, r - l + Math.max(ww, B), B, c); } if (c !== '#8f6bff') for (const A of arms) for (const [x, y] of A) if (y < yt - 4) px(x, y, w > 1 ? 2 * B : B, B, w > 1 ? c : '#fff3a8'); }
    const f = st < 2 ? (fine ? 13 : 12) : 6; for (let i = -f; i <= f; i += B) { const w = Math.round((1 - Math.abs(i) / f) * 4 / B) * B; px(Math.round(cx / B) * B + i, Math.round(yt / B) * B - w, B, w * 2, '#ffffff'); px(Math.round(cx / B) * B - w, Math.round(yt / B) * B + i, w * 2, B, '#ffffff'); } }
  function pixel(g, t, v, q, d, a, e, R, h) {
    const K = 6, B = v < 5 ? 2 : 1, r = (x) => Math.round(x / K / B) * B, X = (x) => r(q.X(x)), Y = (y) => r(q.Y(y)), y0 = Y(0), fl = a >= 0 && a < 0.14;
    if (v < 5) { px(0, 0, 180, 320, fl ? '#8f9fe6' : '#6f86d6'); px(0, 150, 180, 170, fl ? '#a9b6ee' : '#8a9de2'); for (let i = 0; i < 8; i++) { const hh = 14 + 2 * Math.floor(h1(i + 4) * 11), x = i * 26 - 8 - Math.round(q.cx * 1.2) * 2; for (let j = 0; j < hh; j += 2) px(x - j, y0 - hh * 2 + j * 2, j * 2 + 2, 4, i % 2 ? '#4f5c9c' : '#5a68aa'); } for (let i = 0; i < 6; i++) storm(((i * 43 - Math.floor(q.cx * 2) * 2) % 240 + 240) % 240 - 40, 84 + Math.floor(h1(i + 2) * 14) * 2, 2, i, fl); }
    else backdrop(t, q, y0, fl);
    // le sol : de l'herbe
    px(0, y0, 180, 320 - y0, '#7fa83f'); px(0, y0, 180, 2, '#a3c955'); for (let i = 0; i < 60; i++) { const x = Math.floor(h1(i) * 90) * 2, y = y0 + 4 + Math.floor(h1(i + 60) * 40) * 2; px(x, y, 4 + 2 * Math.floor(h1(i + 9) * 4), 2, i % 3 ? '#6b9433' : '#96bd4c'); }
    if (v >= 5) { for (let y = y0 + 1; y < 320; y++) { const u = (y - y0) / (320 - y0); for (let x = 0; x < 180; x++) { const n = vn(x * 0.11 + 3, y * 0.24) * 0.65 + vn(x * 0.35, y * 0.7 + 9) * 0.35, c = Math.floor((1 - u) * 2.6 + n * 3.4 - 0.9 + by(x, y)); px(x, y, 1, 1, ['#33591f', '#426e26', '#55852c', '#6b9b35', '#86b542', '#a5cc52'][clamp(c, 0, 5)]); } } for (let i = 0; i < 150; i++) { const x = Math.floor(h1(i + 11) * 180), y = y0 + 3 + Math.floor(h1(i + 40) ** 1.3 * (316 - y0)), c = h1(i + 77) < 0.12 ? '#ffcf5a' : '#8dbb45'; px(x, y - 2, 1, 2, c); px(x + 2, y - 3, 1, 3, '#a5cc52'); px(x + 1, y - 1, 1, 2, '#3a6322'); } for (let x = 0; x < 180; x++) px(x, y0 - (h1(x) < 0.4 ? 2 : h1(x) < 0.7 ? 1 : 0), 1, 3, '#a5cc52'); }
    if (v >= 5) { const c = X(e[0]); for (let j = 0; j < 7; j++) { const w = Math.round(R * q.S / K * Math.sqrt(1 - ((j - 3) / 4) ** 2)); for (let x = -w; x < w; x++) if (by(x + 200, j) > -0.25) px(c + x + 5, y0 + 1 + j, 1, 1, '#2f5220'); } }
    tree(q, e, h, B, K, a, t, v >= 5); bolt(q, e, h, B, K, a, v < 5 ? 98 : 84, v >= 5); if (v < 5) for (let i = 0; i < 3; i++) storm(X(e[0]) - 58 + i * 34, 80 + (i % 2) * 6, 2, i + 9, fl); if (v >= 5) { for (let i = 0; i < 5; i++) { const s = 24 + 8 * h1(i), x = X(e[0]) - 62 + i * 26; void s; storm(x - 8, 74 + Math.floor(h1(i + 20) * 9), 1, i + 9, fl); } }
    if (v >= 5) px(X(d.x) - 9, y0 + 1, 18, 2, '#3a6322'); sprite(lg, { t, X: (x) => q.X(x) / K, Y: (y) => q.Y(y) / K }, d, B === 2 ? 2 : Math.max(1, Math.round(0.084 * q.S / K)), (z) => Math.round(z / B) * B);
    // les feuilles arrachées
    if (a >= 0 && a < 1) for (let i = 0; i < (v >= 5 ? 26 : 10); i++) { const st = Math.floor(a * 15) / 15, an = h1(i) * 6.28, V = 2.4 + 3.2 * h1(i + 5), x = e[0] + Math.cos(an) * (0.4 * R + V * 0.6 * st), y = h * 0.72 + Math.sin(an) * (0.4 * R + V * 0.5 * st) - 1.6 * st * st + 0.1 * Math.sin(st * 12 + i); if (y > 0) px(X(x), Y(y), B, B, LEAF[2 + (i % 4)]); }
    g.drawImage(lo, 0, 0, W, H);
  }
  const SC = ['#3d4373', '#4e5587', '#646c9f', '#8088b8'], SF = ['#565d96', '#6d74ac', '#8d94c8', '#c3c8ee'];
  function storm(x, y, B, s, fl) { const C = fl ? SF : SC, n = B === 2 ? 3 : 4; for (let j = 0; j < 18; j += B) for (let i = 0; i < 52; i += B) { let m = -9, k = 0; for (let b = 0; b < 6; b++) { const cx = 7 + b * 7.6, cy = 11 - 5 * Math.sin(b * 0.62 + 0.3) * (0.7 + 0.5 * h1(s + b)), r = 5.2 + 3.4 * h1(s * 3 + b), dd = r - Math.hypot(i - cx, (j - cy) * 1.15); if (dd > m) { m = dd; k = (cy - j) / r; } } if (m < 0 || j > 15) continue; px(Math.round(x) + i, Math.round(y) + j, B, B, C[clamp(Math.round(1.1 + k * 1.7 + (B === 1 ? by(i, j) : 0)), 0, n - 1)]); } }
  function backdrop(t, q, y0, fl) {
    const bands = fl ? ['#4a529a', '#5b66b2', '#717fcb', '#8d9ce0', '#aebaf0', '#d3daf8'] : ['#272c5c', '#333a74', '#434d90', '#5866ae', '#7585c8', '#9dabe0']; for (let y = 0; y < y0; y++) { const u = clamp((y / y0) ** 1.25 * 5.2); const z = (y / y0) ** 1.25 * 5; for (let x = 0; x < 180; x += 1) { const c = clamp(Math.floor(z + 0.5 + by(x, y)), 0, 5); if (x === 0 || by(x, y) !== null) px(x, y, 1, 1, bands[c]); } void u; }
    for (let i = 0; i < 7; i++) storm(Math.floor(((i * 37 - t * 2) % 250 + 250) % 250 - 50), 66 + Math.floor(h1(i + 5) * 26), 1, i + 3, fl); for (let i = 0; i < 6; i++) storm(Math.floor(((i * 47 - t * 1.2) % 250 + 250) % 250 - 50), 118 + Math.floor(h1(i + 15) * 26), 1, i + 23, false);
    const tr = (z) => Math.abs(((z % 2) + 2) % 2 - 1), ridge = (f, base, am, c, c2, c3, sd) => { for (let x = 0; x < 180; x++) { const u = (x + q.cx * 5 * f * 40) * f + sd, H2 = (w) => base - am * (tr(w) * 0.66 + tr(w * 2.7 + 0.6) * 0.25 + tr(w * 7.1) * 0.09), hh = Math.round(H2(u)), lit = H2(u + f) > H2(u); px(x, hh, 1, y0 - hh, c); const s = Math.round(am * 0.34 - (hh - (base - am)) * 0.62 + 3 * tr(x * 0.31)); if (c2 && s > 0) px(x, hh, 1, s, lit ? c2 : c3); } };
    ridge(0.021, y0 - 14, 66, '#4c5894', '#dfe6fb', '#a3afdc', 3.1); ridge(0.030, y0 - 8, 40, '#3c477f', '#b9c4ea', '#7f8cc4', 0.7); for (let x = 0; x < 180; x++) { const hh = Math.round(9 + 3 * Math.sin(x * 0.05) + 2 * Math.sin(x * 0.13)); px(x, y0 - hh, 1, hh + 1, '#4f7a3c'); px(x, y0 - hh, 1, 1, '#7aa552'); }
    for (let i = 0; i < 26; i++) { const x = Math.floor(h1(i + 31) * 184) - 2, th = 9 + Math.floor(h1(i + 71) * 10), b = y0 - 3 + (i % 3), o = i % 4 === 0; for (let j = 0; j < th; j++) { const w = Math.floor((j % 5) * 0.6 + j * 0.2); px(x - w, b - th + j, w * 2 + 1, 1, o ? (j % 5 > 2 ? '#a8531f' : '#d67a2c') : j % 5 > 2 ? '#24502c' : '#356b38'); } px(x - 1, b, 2, 2, '#4a2f20'); }
  }
  window.FLAT = { draw, view };
})();
