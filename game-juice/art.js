// Le décor du clip, dessiné pixel par pixel en code (aucun fichier image) : Pixel, le sol au crépuscule et ses fleurs,
// les buissons, les montagnes, les nuages (repris de game-cheats/), et la caisse. Tout est fabriqué une fois dans de
// petites toiles « pixels de jeu », que la page agrandit.
(function (root) {
  const SP = root.JUICE_SPRITES;
  const A = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  A.mk = mk;
  // hasard reproductible
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  A.hash = hash;
  function sprite(rows, pal, tint) {
    const c = mk(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = tint ?? pal[ch]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }
  A.dog = {};
  for (const k in SP.DOG) A.dog[k] = sprite(SP.DOG[k], SP.DOG_PAL);

  // ---------- le sol : une longue bande d'herbe et de terre (x de -1300 à 2500), avec fleurs, touffes et cailloux ----------
  const PAL = {
    grassHi: '#a8e06a', grass: '#62a84f', grassLo: '#3c7445', rim: '#ffc27a',
    soil: '#4c2842', soilHi: '#6b3a55', soilLo: '#381c33', soilDeep: '#2a1328', pebble: '#7a4a62', pebbleLo: '#5a304a',
  };
  const X0 = -1300, X1 = 2500, OY = 10, TH = 80;
  A.GROUND = { x0: X0, y0: -OY };
  A.ground = (() => {
    const c = mk(X1 - X0, TH), g = c.getContext('2d');
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x - X0, y + OY, 1, 1); };
    for (let x = X0; x < X1; x++) {
      const lip = 4 + Math.floor(hash(x, 0, 3) * 2.2);
      for (let y = 0; y < TH - OY; y++) {
        const h = hash(x, y);
        let col = y < 30 ? PAL.soil : y < 52 ? PAL.soilLo : PAL.soilDeep;
        if (y < 30 && h < 0.08) col = PAL.soilHi;
        const pb = hash(Math.floor(x / 5), Math.floor(y / 4), 7);
        if (pb < 0.09 && ((x % 5) + 5) % 5 < 3 && y % 4 < 2 && y > lip + 1) col = y % 4 === 0 ? PAL.pebble : PAL.pebbleLo;
        if (y < lip) col = y === 0 ? PAL.grassHi : y < 2 ? PAL.grass : PAL.grassLo;
        if (y === 0 && hash(x, 1, 5) < 0.35) col = PAL.rim;
        px(x, y, col);
      }
      // brins d'herbe
      const b = hash(x, 2, 9);
      if (b < 0.42) px(x, -1, b < 0.12 ? PAL.rim : PAL.grassHi);
      if (b < 0.12) px(x, -2, PAL.grassHi);
    }
    // touffes, cailloux et fleurs posés sur l'herbe
    const FL = ['#ff7ab0', '#ffd25e', '#c9a0ff', '#fff1f6', '#ff9a6b'];
    for (let x = X0 + 4; x < X1 - 4; x += 3) {
      const h = hash(x, 11, 17);
      if (h < 0.11) { // une fleur : une tige, deux feuilles, une corolle de 3 × 3 et son cœur
        const col = FL[Math.floor(hash(x, 12, 17) * FL.length)], ht = 3 + Math.floor(hash(x, 13, 17) * 3);
        for (let y = 1; y <= ht; y++) px(x, -y, PAL.grassLo);
        px(x - 1, -2, PAL.grass); px(x + 1, -3, PAL.grass);
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) px(x + dx, -ht - 1 + dy, col);
        px(x, -ht - 1, '#fff6c8');
      } else if (h < 0.2) { // une touffe
        px(x, -1, PAL.grass); px(x, -2, PAL.grass); px(x - 1, -1, PAL.grassHi); px(x + 1, -1, PAL.grassLo); px(x + 1, -2, PAL.grassHi); px(x - 1, -3, PAL.grassHi);
      } else if (h < 0.235) { // un caillou
        px(x, -1, '#7d6b8f'); px(x + 1, -1, '#5d4c70'); px(x - 1, -1, '#9d8bb0'); px(x, -2, '#b3a4c6');
      }
    }
    return c;
  })();

  // ---------- le fond : montagnes, buissons, nuages, étoiles ----------
  function ridge(w, h, base, amp, seed, col, colLit, snow) {
    const c = mk(w, h), g = c.getContext('2d');
    const noise = (x) => {
      let v = 0, a = 1, f = 1 / 64, n = 0;
      for (let o = 0; o < 4; o++) {
        const xi = x * f, i = Math.floor(xi), t = xi - i, s = t * t * (3 - 2 * t);
        const r = (k) => hash(((k % 4096) + 4096) % 4096, o, seed);
        v += a * ((r(i) * (1 - s) + r(i + 1) * s) - 0.5); n += a; a *= 0.5; f *= 2;
      }
      return v / n;
    };
    const per = (x) => noise(x) * (1 - x / w) + noise(x - w) * (x / w); // raccord sans couture
    for (let x = 0; x < w; x++) {
      const top = Math.round(base - amp * (0.5 + per(x) * 1.6));
      const slope = per(x + 1) - per(x - 1);
      for (let y = Math.max(0, top); y < h; y++) {
        g.fillStyle = slope < 0 && y - top < 10 ? colLit : col;
        if (snow && y - top < 2 && top < base - amp * 0.72) g.fillStyle = snow;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  A.far = ridge(640, 40, 38, 30, 11, '#57295c', '#6e3367', '#b8607e');
  A.mid = ridge(512, 30, 29, 18, 23, '#351940', '#40204b');
  // les buissons et petits arbres juste derrière le sol (silhouettes, bord éclairé par le couchant)
  A.near = (() => {
    const W = 480, H = 34, c = mk(W, H), g = c.getContext('2d');
    const fill = new Uint8Array(W * H);
    const blob = (cx, cy, r) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) { const xx = ((x % W) + W) % W; if (y >= 0 && y < H) fill[y * W + xx] = 1; } };
    for (let x = 0; x < W; x += 7) {
      const h = hash(x, 3, 71);
      if (h < 0.55) blob(x + 3, H - 2, 5 + h * 9);
      if (h > 0.9) { // un petit arbre rond sur un tronc
        for (let y = H - 14; y < H; y++) { fill[y * W + x] = 2; fill[y * W + x + 1] = 2; }
        blob(x + 1, H - 19, 7 + 3 * hash(x, 4, 71));
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = fill[y * W + x];
      if (!v) continue;
      const above = y === 0 || !fill[(y - 1) * W + x], left = !fill[y * W + ((x + W - 1) % W)];
      g.fillStyle = v === 2 ? '#24112c' : above ? '#7a3a5e' : left && y < H - 8 ? '#4a2450' : y < H - 12 ? '#33193d' : '#2a1433';
      if (v === 1 && !above && y > 0 && fill[(y - 1) * W + x] && (y < 2 || !fill[(y - 2) * W + x])) g.fillStyle = '#5a2c58';
      g.fillRect(x, y, 1, 1);
    }
    return c;
  })();
  function cloud(w, seed) {
    const c = mk(w, 12), g = c.getContext('2d');
    for (let y = 0; y < 12; y++) {
      const half = (w / 2) * Math.sqrt(1 - ((y - 7) / 6) ** 2) * (0.75 + 0.25 * hash(y, 0, seed));
      for (let x = Math.round(w / 2 - half); x < Math.round(w / 2 + half); x++) {
        g.fillStyle = y < 5 ? '#ffb38a' : y < 8 ? '#e2809a' : '#a85584';
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  A.clouds = [cloud(46, 1), cloud(30, 2), cloud(60, 3)];
  A.stars = [];
  for (let i = 0; i < 90; i++) A.stars.push([hash(i, 1, 41) * 1200 - 400, -40 - hash(i, 2, 41) * 70, hash(i, 3, 41)]);

  // ---------- la caisse (16 × 16) : cadre clair, panneau en planches, traverse en diagonale, clous ----------
  A.crate = (() => {
    const c = mk(16, 16), g = c.getContext('2d'), px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const edge = x === 0 || y === 0 || x === 15 || y === 15, frame = x < 3 || y < 3 || x > 12 || y > 12;
      let col = edge ? '#2a1620' : frame ? '#c98a4e' : (x === 6 || x === 9 ? '#6b3f24' : '#8d5532');
      if (!edge && frame && (y === 1 || (x === 1 && y < 13))) col = '#e7ad6a';
      if (!edge && frame && (y === 14 || x === 14)) col = '#a46a3a';
      if (!frame && Math.abs(x + y - 15) <= 1) col = Math.abs(x + y - 15) === 1 && x + y > 15 ? '#a46a3a' : '#d39558';
      px(x, y, col);
    }
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) px(x, y, '#f4dcae');
    return c;
  })();

  root.JUICE_ART = A;
})(window);
