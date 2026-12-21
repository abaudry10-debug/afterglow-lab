// Les versions 1 à 5 : le jeu à plat, dessiné dans un canvas 2D. Chaque version part de la précédente (`v >= n`).
(function () {
  const P = window.PLAN, { PF, COINS, clamp } = P, W = 1080, H = 1920;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // la même caméra que la 3D, réduite au plan z = 0
  function view(t) {
    const c = P.cam(t), dy = Math.tan(c.fov / 2), D = c.pos[2];
    const pit = Math.asin(c.dir[1]);
    return { t, X: (x) => W / 2 + (x - c.pos[0]) / D * (H / 2) / dy, Y: (y) => H / 2 - Math.tan(Math.atan2(y - c.pos[1], D) - pit) * (H / 2) / dy, S: H / 2 / dy / D, cx: c.pos[0], cy: c.pos[1] };
  }
  const h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  function draw(g, t, v) {
    const q = view(t), d = P.dog(t);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    if (v >= 4) return drawPixel(g, t, v, q, d);
    // 1. des rectangles gris   2. de la couleur
    g.fillStyle = v >= 2 ? '#6ec6ff' : '#b9b9b9'; g.fillRect(0, 0, W, H);
    for (const p of PF) { const x = q.X(p.x0), w = q.X(p.x1) - x, y = q.Y(p.h); g.fillStyle = v >= 2 ? '#3fae4a' : '#7a7a7a'; g.fillRect(x, y, w, H - y); }
    for (const c of COINS) if (t < c.t) { g.fillStyle = v >= 2 ? '#ffd21f' : '#dadada'; const s = 0.42 * q.S; g.fillRect(q.X(c.x) - s / 2, q.Y(c.y) - s / 2, s, s); }
    if (v >= 3) return sprite(g, q, d, 0.084 * q.S);
    const w = 1.0 * q.S, h = 0.95 * q.S * (1 - d.squash); g.fillStyle = v >= 2 ? '#ff5a36' : '#4a4a4a'; g.fillRect(q.X(d.x) - w / 2, q.Y(d.y) - h, w, h);
  }
  // 3. un héros : Pixel, son vrai sprite 16 × 16, les pattes qui courent
  const DOG = window.PIXEL_DOG;
  function sprite(g, q, d, s, snap) {
    const sn = snap || ((v) => v), x0 = sn(q.X(d.x) - 8 * s), y0 = sn(q.Y(d.y)) - 14 * s;
    const ph = Math.sin(d.stride * Math.PI), leg = (c) => (d.air ? (c < 8 ? -1 : 1) : Math.round((c < 8 ? ph : -ph) * 1.2 * d.run)), lift = (c) => (d.air ? 0 : (((c < 8 ? ph : -ph) > 0.5) && d.run > 0.3 ? 1 : 0));
    DOG.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return; let dx = 0, dy = d.air ? 0 : Math.abs(ph) > 0.6 ? -1 : 0;
      if (r >= 12) { dx = leg(c); dy = -lift(c); }
      g.fillStyle = DOG.pal[ch]; g.fillRect(x0 + (c + dx) * s, y0 + (r + dy) * s, s + 0.6, s + 0.6);
    }));
  }
  // 4. du pixel art : tout est redessiné sur une petite grille, avec des tuiles   5. un monde derrière, en couches
  const lo = mk(180, 320), lg = lo.getContext('2d');
  function drawPixel(g, t, v, q, d) {
    const K = 6, B = 2, r = (x) => Math.round(x / K / B) * B; // écran 180 × 320 ; l'avant-plan est en gros pixels (2 × 2)
    const X = (x) => r(q.X(x)), Y = (y) => r(q.Y(y));
    const px = (x, y, w, h, c) => { lg.fillStyle = c; lg.fillRect(x, y, w, h); };
    if (v < 5) { px(0, 0, 180, 320, '#6ec6ff'); for (let i = -1; i < 9; i++) { const x = r(((i * 260 - q.cx * 40) % 2340 + 2340) % 2340 - 300 + 0), y = 40 + Math.floor(h1(i) * 24) * 2; cloud(x, y, '#ffffff', 2); } }
    else world(t, q);
    for (const p of PF) {
      const x = X(p.x0), w = X(p.x1) - x, y = Y(p.h); if (x > 180 || x + w < 0) continue;
      px(x, y, w, 320 - y, '#8a5a3c');
      for (let j = 0; j * 8 < 320 - y; j++) for (let i = 0; i * 12 < w; i++) { // briques de terre
        const o = j % 2 ? 6 : 0, bx = x + i * 12 - o, a = Math.max(x, bx), b = Math.min(x + w, bx + 10);
        if (b > a) { px(a, y + j * 8, b - a, 6, h1(i + j * 7 + p.k * 31) > 0.6 ? '#a8714a' : '#9a6542'); px(a, y + j * 8, b - a, 2, '#b98458'); }
      }
      px(x, y, w, 8, '#3fae4a'); px(x, y, w, 2, '#8be06a');
      for (let i = 0; i < w; i += 4) px(x + i, y + 8, 2, 2 + 2 * Math.floor(h1(i + p.k * 9) * 3), '#2f8a3e');
      px(x, y, 2, 320 - y, '#6b4229'); px(x + w - 2, y, 2, 320 - y, '#6b4229');
      if (v >= 5) { // un détail par plateforme
        const f = x + 8 + Math.floor(h1(p.k + 3) * 6) * 4; if (f < x + w - 6) { px(f, y - 6, 2, 6, '#2f8a3e'); px(f - 2, y - 10, 6, 4, ['#ff6b8b', '#ffd21f', '#ffffff'][((p.k % 3) + 3) % 3]); px(f, y - 9, 2, 2, '#ff9d2e'); }
      }
    }
    for (const c of COINS) if (t < c.t) { const s = Math.abs(Math.cos(t * 5 + c.x)), w = Math.max(2, r(s * 72)), x = X(c.x), y = Y(c.y); px(x - w / 2, y - 6, w, 12, '#c98a12'); if (w > 4) px(x - w / 2 + 2, y - 4, w - 4, 8, '#ffd21f'); if (w > 6) px(x - w / 2 + 2, y - 4, 2, 6, '#fff3a8'); }
    sprite(lg, { X: (x) => q.X(x) / K, Y: (y) => q.Y(y) / K }, d, 2, (z) => Math.round(z / 2) * 2);
    g.drawImage(lo, 0, 0, W, H);
  }
  function cloud(x, y, c, s) { lg.fillStyle = c; for (const [a, b, w, h] of [[0, 6, 30, 5], [4, 3, 20, 4], [9, 0, 10, 4]]) lg.fillRect(x + a * s / 2 | 0, y + b, w * s / 2 | 0, h); }
  function world(t, q) {
    const px = (x, y, w, h, c) => { lg.fillStyle = c; lg.fillRect(x, y, w, h); };
    const bands = ['#3f8fe8', '#53a2f0', '#6bb6f6', '#86c8fa', '#a4d9fb', '#c3e8fb', '#e2f5f6'];
    bands.forEach((c, i) => { px(0, i * 24, 180, 40, c); if (i) for (let x = 0; x < 180; x += 4) { px(x + (i % 2) * 2, i * 24 - 2, 2, 2, c); px(x, i * 24 - 5, 1, 1, c); } });
    px(0, 168, 180, 152, '#e2f5f6');
    for (let i = -11; i <= 11; i++) { const w = Math.round(Math.sqrt(121 - i * i)); px(140 - w, 62 + i, w * 2, 1, i < -3 ? '#fffbe0' : '#fff0a8'); }
    for (let i = 0; i < 7; i++) { const x = Math.round(((i * 57 - q.cx * 1.1) % 280 + 280) % 280 - 60); cloud(x, 34 + Math.floor(h1(i + 5) * 60), '#ffffff', 2); }
    const ridge = (f, y0, a, k, c, c2, seed) => { for (let x = 0; x < 180; x++) { const u = (x + q.cx * k) * f + seed; const h = Math.round(y0 - a * (Math.abs(((u * 1.0) % 2 + 2) % 2 - 1) * 0.7 + Math.abs(((u * 2.7 + 0.6) % 2 + 2) % 2 - 1) * 0.3)); px(x, h, 1, 320 - h, c); if (c2) { const s = Math.round(10 + 5 * Math.abs(((x * 0.31) % 2) - 1) * 2 - (h - (y0 - a)) * 0.8); if (s > 0) px(x, h, 1, s, c2); } } };
    ridge(0.026, 178, 72, 1.6, '#8aa6d6', '#f4fbff', 3.1); ridge(0.034, 186, 46, 3.2, '#6f8fc2', null, 0.7);
    const hill = (f, y0, a, k, c, c2, tr) => { for (let x = 0; x < 180; x++) { const u = Math.round(x + q.cx * k), h = Math.round(y0 - a * (0.5 + 0.5 * Math.sin(u * f) * Math.cos(u * f * 0.37 + 1))); px(x, h, 1, 320 - h, c); px(x, h, 1, 2, c2);
      if (tr && ((u % tr) + tr) % tr === 0) { const n = Math.floor(u / tr), th = 14 + Math.floor(h1(n) * 14); for (let j = 0; j < th; j++) { const w = Math.floor((j % 6) * 0.7 + j * 0.22); px(x - w, h - th + j, w * 2 + 1, 1, j % 6 > 3 ? '#1f6b48' : '#2b8354'); } px(x - 1, h, 2, 3, '#5a3a26'); } } };
    hill(0.03, 206, 22, 6, '#56b07a', '#7ccf8e', 19); hill(0.022, 236, 26, 11, '#3f9c5f', '#6cc672', 31);
  }
  window.FLAT = { draw, view };
})();
