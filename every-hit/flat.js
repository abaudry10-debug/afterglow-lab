// Les versions 1 à 5 : le combat à plat, dessiné dans un canvas 2D. Chaque version part de la précédente (`v >= n`).
(function () {
  const P = window.PLAN, { clamp, sm } = P, W = 1080, H = 1920, DOG = window.PIXEL_DOG;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  function view(t, v) { const c = P.cam(t, v), dy = Math.tan(c.fov / 2), D = c.pos[2], pit = Math.asin(c.dir[1]); return { X: (x) => W / 2 + (x - c.pos[0]) / D * (H / 2) / dy, Y: (y) => H / 2 - Math.tan(Math.atan2(y - c.pos[1], D) - pit) * (H / 2) / dy, S: H / 2 / dy / D, cx: c.pos[0] }; }
  // Pixel : son vrai sprite 16 × 16, qui tourne sur lui-même après chaque coup
  function hero(g, q, d, s, k = 1) {
    if (d.hide) return; g.save(); g.translate(q.X(d.x) / k, (q.Y(d.y) / k) - 7 * s); if (d.rot) g.rotate(-d.rot); g.scale(1 + d.squash * 0.5, 1 - d.squash);
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') return; let dx = 0; if (r >= 12 && d.air) dx = c < 8 ? -1 : 1; g.fillStyle = DOG.pal[ch]; g.fillRect((c + dx - 8) * s, (r - 7) * s + 7 * s * d.squash * 0, s + 0.6, s + 0.6); })); g.restore();
  }
  // l'étoile du choc
  function star(g, q, t, k, col) { P.HITS.forEach((l, i) => { const s = t - l; if (s < 0 || s > 0.2 || i > 5) return; const p = P.hitP(i + 1), x = q.X(p[0] + 0.45) / k, y = q.Y(p[1] + 0.35) / k, R = (110 + 520 * s) * (1 - s * 2) / k; g.fillStyle = col; g.beginPath(); for (let j = 0; j < 16; j++) { const a = j / 16 * Math.PI * 2 + 0.2, r = j % 2 ? R * 0.42 : R; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }); }
  function draw(g, t, v) {
    const q = view(t, v), d = P.dog(t), b = P.boss(t, v); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    if (v >= 4) return drawPixel(g, t, v, q, d, b);
    const w = b.S * q.S * (1 + b.rec * 0.12 + b.sq * 0.6), h = b.S * q.S * (1 - b.rec * 0.10 - b.sq), x = q.X(b.x), y = q.Y(b.y), fy = q.Y(0);
    g.fillStyle = v >= 2 ? '#5f6fe0' : '#bdbdbd'; g.fillRect(0, 0, W, H); g.fillStyle = v >= 2 ? '#352f63' : '#7d7d7d'; g.fillRect(0, fy, W, H);
    g.save(); g.translate(x, y); g.rotate(b.rec * 0.10); g.fillStyle = v >= 2 ? '#d8283f' : '#8f8f8f'; g.fillRect(-w / 2, -h, w, h);
    if (v >= 3) { // des yeux en colère et des dents
      const bl = P.sm((t - P.L[1]) / 0.1), e = (cx, s) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 0.15 * w * s, -h * 0.80); g.lineTo(cx + 0.15 * w * s, -h * 0.62); g.lineTo(cx + 0.12 * w * s, -h * 0.47); g.lineTo(cx - 0.12 * w * s, -h * 0.47); g.fill(); g.fillStyle = '#1a0a14'; g.fillRect(cx - 0.055 * w, -h * 0.62, 0.075 * w, 0.14 * h * bl); }; e(-w * 0.27, 1); e(w * 0.13, -1);
      g.fillStyle = '#1a0a14'; g.fillRect(-w * 0.40, -h * 0.34, w * 0.66, h * 0.2); g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); const a = -w * 0.40 + i * w * 0.132; g.moveTo(a, -h * 0.34); g.lineTo(a + w * 0.132, -h * 0.34); g.lineTo(a + w * 0.066, -h * 0.22); g.fill(); }
    }
    g.restore(); star(g, q, t, 1, v >= 2 ? '#fff3a8' : '#f4f4f4'); hero(g, q, d, 0.084 * q.S);
  }
  // 4. du pixel art : le dragon est rendu en tout petit, en 4 tons par couleur, puis cerné de noir   5. un repaire derrière
  const lo = mk(180, 320), lg = lo.getContext('2d'), SP = 104, sp = mk(SP, SP), sg = sp.getContext('2d');
  function drawPixel(g, t, v, q, d, b) {
    const K = 6, r = (x) => Math.round(x / K / 2) * 2, X = (x) => r(q.X(x)), Y = (y) => r(q.Y(y)), px = (x, y, w, h, c) => { lg.fillStyle = c; lg.fillRect(x, y, w, h); }, fy = Y(0);
    if (v < 5) { px(0, 0, 180, 320, '#5f6fe0'); for (let i = 0; i < 26; i++) px(Math.floor(h1(i) * 90) * 2, Math.floor(h1(i + 50) * 90) * 2, 2, 2, '#9fb0ff'); } else lair(t, q, fy);
    for (let j = 0; j * 10 < 320 - fy; j++) for (let i = -1; i < 14; i++) { const x = i * 16 - (j % 2 ? 8 : 0) - Math.round(q.cx * 2) * 2 % 16, y = fy + j * 10; px(x, y, 16, 10, '#241f47'); px(x, y, 14, 8, h1(i + j * 13) > 0.6 ? '#4a4280' : '#3d3670'); px(x, y, 14, 2, '#5c5399'); }
    px(0, fy, 180, 2, '#8d80d6');
    // le boss
    const img = window.ENGINE.sprite(Math.floor(t * 12) / 12, v, SP), o = sg.createImageData(SP, SP), at = (x, y) => (x < 0 || y < 0 || x >= SP || y >= SP ? 0 : img[((SP - 1 - y) * SP + x) * 4 + 3]);
    for (let y = 0; y < SP; y++) for (let x = 0; x < SP; x++) { const k = (y * SP + x) * 4, s = ((SP - 1 - y) * SP + x) * 4; if (at(x, y)) { o.data.set(img.subarray(s, s + 3), k); o.data[k + 3] = 255; } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) { o.data[k] = 26; o.data[k + 1] = 8; o.data[k + 2] = 24; o.data[k + 3] = 255; } }
    sg.putImageData(o, 0, 0); const S = b.S / 10.5 * 14 * q.S / K, bx = q.X(b.x) / K; lg.imageSmoothingEnabled = false; lg.save(); lg.translate(Math.round(bx - S / 2), fy + 1); lg.rotate(b.rec * 0.08); lg.drawImage(sp, 0, -Math.round(S), Math.round(S), Math.round(S)); lg.restore();
    star(lg, q, t, K, '#fff3a8'); hero(lg, q, d, 0.084 * q.S / K, K); g.drawImage(lo, 0, 0, W, H);
  }
  function lair(t, q, fy) {
    const px = (x, y, w, h, c) => { lg.fillStyle = c; lg.fillRect(x, y, w, h); };
    ['#1d1645', '#2a1d5c', '#3d2673', '#5a3085', '#7e3d8d', '#a84e8a', '#d06a7c', '#ee9268'].forEach((c, i) => { px(0, i * 27, 180, 60, c); if (i) for (let x = 0; x < 180; x += 4) { px(x + (i % 2) * 2, i * 27 - 2, 2, 2, c); px(x, i * 27 - 5, 1, 1, c); } });
    for (let i = 0; i < 40; i++) px(Math.floor(h1(i) * 180), Math.floor(h1(i + 9) * 100), 1, 1, '#cbbdf5');
    for (let i = -17; i <= 17; i++) { const w = Math.round(Math.sqrt(290 - i * i)); px(46 - w, 84 + i, w * 2, 1, '#fff0d0'); if (i > 2) px(46 - w, 84 + i, w, 1, '#f3d6b0'); }
    const ridge = (f, y0, a, k, c, seed) => { for (let x = 0; x < 180; x++) { const u = (x + q.cx * k) * f + seed, h = Math.round(y0 - a * Math.pow(Math.abs(((u % 2) + 2) % 2 - 1), 1.6) - a * 0.35 * Math.abs(((u * 2.7 + 0.6) % 2 + 2) % 2 - 1)); px(x, h, 1, 320 - h, c); } };
    ridge(0.031, 205, 66, 2, '#5b2f78', 2.1); ridge(0.043, 214, 42, 4, '#432463', 0.4);
    // un château, des colonnes, un filet de lave
    for (const [x, w, h] of [[112, 14, 74], [128, 22, 50], [148, 12, 92], [160, 24, 44]]) { const X = Math.round(x - q.cx * 1.5), y = 214 - h; px(X, y, w, 200, '#2c1a4c'); for (let i = 0; i < w; i += 4) px(X + i, y - 3, 2, 3, '#2c1a4c'); if (w < 16) for (let j = 0; j < 14; j++) px(X + Math.floor(j / 2), y - 4 - j, w - Math.floor(j / 2) * 2, 1, '#231440'); for (let j = 0; j < 4; j++) if (h1(x + j) > 0.35) px(X + 4 + (j % 2) * 5, y + 8 + j * 9, 2, 4, '#ffb347'); }
    px(0, fy - 14, 180, 14, '#e2502c'); for (let i = 0; i < 30; i++) { const x = Math.round((h1(i) * 200 + t * 9 * (0.5 + h1(i + 3))) % 190 - 5); px(x, fy - 14 + Math.floor(h1(i + 7) * 6) * 2, 8, 2, i % 2 ? '#ff9a3c' : '#ffd36b'); } px(0, fy - 15, 180, 1, '#ffd36b');
    for (const x of [-26, 34, 166]) { const X = Math.round(x - q.cx * 6); px(X, fy - 120, 14, 120, '#2a2250'); px(X, fy - 120, 3, 120, '#40367a'); px(X + 11, fy - 120, 3, 120, '#1b153a'); px(X - 3, fy - 124, 20, 6, '#352b66'); px(X - 3, fy - 6, 20, 6, '#352b66'); }
  }
  window.FLAT = { draw };
})();
