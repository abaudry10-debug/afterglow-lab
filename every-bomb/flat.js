// Les versions 1 à 5 : le jeu à plat, dessiné dans un canvas 2D. Chaque version part de la précédente.
(function () {
  const P = window.PLAN, { clamp, sm, h1 } = P, W = 1080, H = 1920, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // la même caméra que la 3D, réduite au plan z = 0
  function view(t) { const c = P.cam(t), dy = Math.tan(c.fov / 2), D = c.pos[2], pit = Math.asin(c.dir[1]); return { t, X: (x) => W / 2 + (x - c.pos[0]) / D * (H / 2) / dy, Y: (y) => H / 2 - Math.tan(Math.atan2(y - c.pos[1], D) - pit) * (H / 2) / dy, S: H / 2 / dy / D, cx: c.pos[0] }; }
  const DOG = window.PIXEL_DOG;
  function sprite(g, q, d, s, snap) {
    const sn = snap || ((v) => v), lean = Math.round(d.rot * 3), x0 = sn(q.X(d.x) - 8 * s), y0 = sn(q.Y(d.y)) - 14 * s;
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') return; let dx = 0, dy = 0; if (r >= 12) dx = d.air ? (c < 8 ? -1 : 1) : 0; else if (d.squash > 0.1) dy = 1; if (r <= 6 && c >= 9) dy -= d.headUp > 0.15 ? 1 : 0; if (r <= 1 && d.ear > 0.25) dx -= 1; if (c <= 2) dy += Math.round(Math.sin(q.t * 14) * 0.7); void lean; g.fillStyle = DOG.pal[ch]; g.fillRect(x0 + (c + dx) * s, y0 + (r + dy) * s, s + (snap ? 0 : 0.6), s + (snap ? 0 : 0.6)); }));
  }
  function draw(g, t, v) {
    const q = view(t), d = P.dog(t), a = P.age(t, v), e = P.at(v), R = P.R(v), bm = P.bomb(t); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; if (v >= 4) return pixel(g, t, v, q, d, a, e, R, bm);
    // 1. des carrés gris   2. de la couleur   3. un héros
    const col = v >= 2; g.fillStyle = col ? '#79c7f2' : '#b9b9b9'; g.fillRect(0, 0, W, H); const y0 = q.Y(0), u = Math.max(40, Math.round(0.40 * q.S)); g.fillStyle = col ? '#f4f9ff' : '#8d8d8d'; g.fillRect(0, y0, W, H - y0);
    if (v >= 3) { g.fillStyle = '#d8e8f8'; for (let i = 0; i < 40; i++) g.fillRect((h1(i) * W * 1.1) | 0, y0 + 40 + Math.floor(h1(i + 50) * 12) * 46, 46, 14); }
    if (v < 3) { const w = 1.0 * q.S, h = 1.0 * q.S * (1 - d.squash * 0.6), x = q.X(d.x) - w / 2, y = q.Y(d.y); g.fillStyle = col ? '#ff8a2a' : '#4a4a4a'; g.fillRect(x, y - h, w, h); g.fillStyle = col ? '#5ef0ff' : '#dedede'; g.fillRect(x + w * 0.72, y - h * 0.82, w * 0.16, w * 0.16); } else sprite(g, q, d, 0.084 * q.S);
    if (bm) { const s = 0.56 * q.S; g.fillStyle = col ? '#23262f' : '#2b2b2b'; g.fillRect(q.X(bm.p[0]) - s / 2, q.Y(bm.p[1]) - s / 2, s, s); g.fillStyle = col ? '#ffd21f' : '#e8e8e8'; const f = s * (0.26 + 0.12 * (Math.floor(t * 15) % 2)); g.fillRect(q.X(bm.p[0]) + s * 0.1, q.Y(bm.p[1]) - s / 2 - f, f, f); }
    if (a >= 0 && a < 1.5) { // l'explosion « pas faite » : des gros carrés qui grandissent par à-coups puis disparaissent
      const st = Math.floor(a * 12) / 12, grow = [0.55, 0.85, 1.0, 1.05][Math.min(3, Math.floor(a * 12))], r = R * grow * q.S * (v < 3 ? 1.0 : 1.05), cx = q.X(e[0]), cy = y0 - r * 0.55, k = v < 2 ? u * 1.25 : u, n = Math.ceil(r / k); if (a > 0.95) return; g.save(); g.beginPath(); g.rect(0, 0, W, y0); g.clip();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const dd = Math.hypot(i, j) / n; if (dd > 1.02) continue; if (h1(i * 13 + j * 71 + 5) < (st - 0.28) * 1.7 + dd * 0.22 - 0.1) continue; const m = dd + 0.25 * (h1(i * 7 + j * 31 + Math.floor(st * 6)) - 0.5) + st * 0.55; g.fillStyle = col ? (m < 0.38 ? '#fff6c8' : m < 0.68 ? '#ffd21f' : m < 1.0 ? '#ff8a1f' : m < 1.28 ? '#e23b1e' : '#6a6672') : m < 0.5 ? '#ffffff' : m < 0.95 ? '#e4e4e4' : m < 1.25 ? '#6a6a6a' : '#4c4c4c'; g.fillRect(Math.round(cx + i * k - k / 2), Math.round(cy + j * k - k / 2), Math.ceil(k), Math.ceil(k)); } g.restore(); }
  }
  // 4. du pixel art sur une petite grille   5. un monde derrière, en couches
  const lo = mk(180, 320), lg = lo.getContext('2d', { willReadFrequently: true }), px = (x, y, w, h, c) => { lg.fillStyle = c; lg.fillRect(x, y, w, h); };
  const FIRE = ['#fffbe0', '#fff0a0', '#ffd23a', '#ffab1e', '#ff7a1a', '#e8431a', '#a82a22', '#5c2430', '#3a2c3c', '#2b2734'], BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = (z) => z * z * (3 - 2 * z), h = (p, q) => h1(p * 17.3 + q * 91.7), l = (p, q, w) => p + (q - p) * w; return l(l(h(i, j), h(i + 1, j), f(a)), l(h(i, j + 1), h(i + 1, j + 1), f(a)), f(b)); };
  function pixel(g, t, v, q, d, a, e, R, bm) {
    const K = 6, B = v < 5 ? 2 : 1, r = (x) => Math.round(x / K / B) * B, X = (x) => r(q.X(x)), Y = (y) => r(q.Y(y)), y0 = Y(0);
    if (v < 5) { px(0, 0, 180, 320, '#79c7f2'); for (let i = 0; i < 7; i++) cloud(((i * 43 - Math.floor(q.cx * 2)) % 230 + 230) % 230 - 30, 60 + Math.floor(h1(i) * 34) * 2, '#ffffff'); for (let i = 0; i < 8; i++) { const h = 10 + 2 * Math.floor(h1(i + 4) * 9), x = i * 26 - 8; for (let j = 0; j < h; j += 2) px(x - j, y0 - h * 2 + j * 2, j * 2 + 2, 4, j < 6 ? '#ffffff' : '#8fb0dc'); } }
    else backdrop(t, q, y0);
    // le sol : de la neige, puis de la terre gelée
    px(0, y0, 180, 320 - y0, '#cfe2f5'); px(0, y0, 180, 2, '#ffffff'); for (let i = 0; i < 46; i++) { const x = Math.floor(h1(i) * 90) * 2, y = y0 + 4 + Math.floor(h1(i + 60) * 40) * 2; px(x, y, 4 + 2 * Math.floor(h1(i + 9) * 4), 2, i % 3 ? '#e6f1fb' : '#b4cde8'); } if (v >= 5) { for (let x = 0; x < 180; x++) { const h = y0 + 3 + Math.round(1.5 * Math.sin(x * 0.21)); px(x, y0 + 1, 1, h - y0, '#f4faff'); px(x, h, 1, 1, '#b9d2ec'); } }
    // l'explosion : un disque de bruit, coupé en une palette de dix couleurs
    const cx = q.X(e[0]) / K, k = R * q.S / K;
    if (a >= 0 && a < 1.45) { const st = Math.floor(a * 15) / 15, gr = 1 - Math.exp(-st * 8), Rk = k * (0.45 + 0.72 * gr), cy = y0 - Rk * 0.45 - st * st * k * 0.35, x0 = Math.floor((cx - Rk * 1.3) / B) * B, x1 = cx + Rk * 1.3; for (let y = Math.floor((cy - Rk * 1.3) / B) * B; y < y0; y += B) for (let x = x0; x < x1; x += B) { const u = (x - cx) / Rk, w = (y - cy) / Rk, rr = Math.hypot(u, w * (w > 0 ? 0.72 : 1)), n = vn(u * 2.6 + 9, w * 2.6 + st * 2.4) * 0.65 + vn(u * 6 + 3, w * 6 + st * 4) * 0.35, m = rr + (n - 0.5) * 0.75; if (m > 1.0 || m < (st - 0.62) * 1.5 * (0.5 + n)) continue; const dth = (BAYER[(x / B & 3) + 4 * (y / B & 3)] / 16 - 0.5) * (v >= 5 ? 0.9 : 0.35), c = m * 5.4 + st * 6.2 - 0.9 + (0.5 - n) * 2.4 + dth; px(x, y, B, B, FIRE[Math.max(0, Math.min(9, Math.floor(c)))]); }
      if (a < 0.09) { const f = Math.round(Rk * 1.25); for (let i = -f; i <= f; i += B) { const w = Math.round((1 - Math.abs(i) / f) * (v >= 5 ? 5 : 4) / B) * B; px(Math.round(cx / B) * B + i, Math.round(cy / B) * B - w, B, w * 2, '#ffffff'); px(Math.round(cx / B) * B - w, Math.round(cy / B) * B + i, w * 2, B, '#ffffff'); } }
      for (let i = 0; i < (v >= 5 ? 26 : 12); i++) { const an = h1(i) * Math.PI, V = (3 + 5 * h1(i + 5)) * Math.sqrt(R / 1.6), x = e[0] + Math.cos(an) * V * 0.7 * st, y = 0.4 + Math.sin(an) * V * st - 4.9 * st * st; if (y < 0 || st > 1.1) continue; px(X(x), Y(y), B, B * (i % 2 + 1), FIRE[Math.min(8, 1 + Math.floor(st * 6 + h1(i) * 2))]); } }
    if (bm) { const x = X(bm.p[0]), y = Y(bm.p[1]), s = v < 5 ? 5 : 6; for (let j = -s; j <= s; j += B) { const w = Math.round(Math.sqrt(Math.max(0, s * s - j * j)) / B) * B; px(x - w, y + j, w * 2 + B, B, '#1c1f2a'); } px(x - 3, y - 4, 2, 2, '#8d97ad'); px(x + 1, y - s - 2, 3, 2, '#5a616e'); px(x + 2, y - s - 4, 1, 2, '#c9b48a'); const f = Math.floor(t * 15) % 2; px(x + 1, y - s - 6 - f, 3, 3, '#ffd21f'); px(x + 2, y - s - 5 - f, 1, 1, '#ffffff'); if (v >= 5) for (let i = 0; i < 4; i++) px(x + 2 + Math.round((h1(i + Math.floor(t * 15)) - 0.5) * 9), y - s - 5 + Math.round((h1(i + 7 + Math.floor(t * 15)) - 0.5) * 9), 1, 1, '#ffab1e'); }
    if (v >= 5) px(X(d.x) - 8, y0 + 1, 16, 1, '#a9c4e2'); sprite(lg, { t, X: (x) => q.X(x) / K, Y: (y) => q.Y(y) / K }, d, B === 2 ? 2 : Math.max(1, Math.round(0.084 * q.S / K)), (z) => Math.round(z / B) * B);
    if (v >= 5) for (let i = 0; i < 34; i++) { const s = 7 + 9 * h1(i), x = ((h1(i + 3) * 180 - t * 5 + 4 * Math.sin(t + i)) % 180 + 180) % 180, y = (h1(i + 8) * 320 + t * s) % 320; px(Math.floor(x), Math.floor(y), 1 + (i % 4 === 0), 1 + (i % 4 === 0), '#ffffff'); }
    g.drawImage(lo, 0, 0, W, H);
  }
  function cloud(x, y, c) { for (const [a, b, w, h] of [[0, 6, 30, 6], [4, 2, 20, 6], [10, 0, 10, 4]]) px(x + a, y + b, w, h, c); }
  function backdrop(t, q, y0) {
    const bands = ['#3f8fe8', '#53a2f0', '#6bb6f6', '#86c8fa', '#a4d9fb', '#c3e8fb', '#e2f5f6']; bands.forEach((c, i) => { px(0, i * 28, 180, 60, c); if (i) for (let x = 0; x < 180; x += 4) { px(x + (i % 2) * 2, i * 28 - 2, 2, 2, c); px(x, i * 28 - 5, 1, 1, c); } });
    for (let i = -10; i <= 10; i++) { const w = Math.round(Math.sqrt(100 - i * i)); px(146 - w, 100 + i, w * 2, 1, i < -3 ? '#fffbe0' : '#fff0a8'); } for (let i = 0; i < 6; i++) cloud(Math.floor(((i * 47 - t * 1.5) % 240 + 240) % 240 - 40), 84 + Math.floor(h1(i + 5) * 60), i % 2 ? '#ffffff' : '#eaf6ff');
    const ridge = (f, base, am, c, c2, sd) => { for (let x = 0; x < 180; x++) { const u = x * f + sd, tr = (z) => Math.abs(((z % 2) + 2) % 2 - 1), h = Math.round(base - am * (tr(u) * 0.66 + tr(u * 2.7 + 0.6) * 0.25 + tr(u * 7.1) * 0.09)); px(x, h, 1, y0 - h, c); const s = Math.round(am * 0.34 - (h - (base - am)) * 0.62 + 3 * tr(x * 0.31)); if (c2 && s > 0) px(x, h, 1, s, c2); if (c2 && (x + h) % 3 === 0 && s > 0) px(x, h + s, 1, 2, c2); } };
    ridge(0.021, y0 - 14, 66, '#8aa6d6', '#f4fbff', 3.1); ridge(0.030, y0 - 8, 42, '#6f8fc2', '#dfeefb', 0.7); for (let x = 0; x < 180; x++) px(x, y0 - 12 - Math.round(3 * Math.sin(x * 0.05) + 2 * Math.sin(x * 0.13)), 1, 20, '#e4f0fb');
    for (let i = 0; i < 24; i++) { const x = Math.floor(h1(i + 31) * 184) - 2, th = 16 + Math.floor(h1(i + 71) * 18), b = y0 - 3 + (i % 3); for (let j = 0; j < th; j++) { const w = Math.floor((j % 6) * 0.7 + j * 0.2); px(x - w, b - th + j, w * 2 + 1, 1, j % 6 < 2 ? '#f2f9ff' : j % 6 > 3 ? '#1d5f4c' : '#2a7a5c'); } px(x - 1, b, 2, 2, '#5a3a26'); }
  }
  window.FLAT = { draw, view };
})();
