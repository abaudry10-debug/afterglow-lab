// Le décor en pixel art (1 pixel d'art = 4 pixels d'écran) : un circuit au crépuscule vu de dessus, tout en code.
// Repris du décor de « AI cheats » (ai-cheat/art.js) : herbe tondue en bandes, lumière du couchant, lac, arbres,
// lampadaires, voitures 9 × 5 ; adapté à un circuit fermé : bordures rouge et blanc dans les virages, tribune
// et damier sur la ligne droite du bas.
(function (root) {
  const A = {};
  const rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  A.CAR = {
    gold: { body: '#ffc93c', dark: '#c98a12', light: '#fff0a8' },
    blue: { body: '#4aa8ff', dark: '#2563b8', light: '#bfe2ff' },
    pink: { body: '#ff6fa8', dark: '#b83a72', light: '#ffd0e4' },
    green: { body: '#58e08a', dark: '#24945a', light: '#c8ffd8' },
  };
  // une voiture vue de dessus, avant vers la droite : 9 × 5 pixels (la même que « AI cheats »)
  A.carSprite = (name) => {
    const P = A.CAR[name], cv = document.createElement('canvas'); cv.width = 9; cv.height = 5;
    const o = cv.getContext('2d');
    const rows = ['.kdddddk.', 'rbbbwwbbl', 'bbbbwwbbb', 'rbbbwwbbl', '.kdddddk.'];
    const col = { k: '#141020', d: P.dark, b: P.body, w: '#1c2448', r: '#ff3b5c', l: '#fff4c8' };
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { o.fillStyle = col[ch]; o.fillRect(x, y, 1, 1); } }));
    o.fillStyle = P.light; o.fillRect(2, 1, 2, 1);
    return cv;
  };

  A.build = (S) => {
    const W = S.W, H = S.H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const o = cv.getContext('2d');
    const img = o.createImageData(W, H), px = img.data;
    const set = (x, y, c, a = 1) => {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4;
      px[i] = px[i] + (c[0] - px[i]) * a; px[i + 1] = px[i + 1] + (c[1] - px[i + 1]) * a; px[i + 2] = px[i + 2] + (c[2] - px[i + 2]) * a; px[i + 3] = 255;
    };
    // distance signée de chaque case au bord de la route (< 0 sur la route), et l'abscisse du point le plus proche
    const dRoad = new Float32Array(W * H), sNear = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      let best = 1e9, bi = 0;
      for (let i = 0; i < S.M; i += 2) { const dx = cx - S.X[i], dy = cy - S.Y[i], d = dx * dx + dy * dy; if (d < best) { best = d; bi = i; } }
      dRoad[y * W + x] = Math.sqrt(best) - S.HALF; sNear[y * W + x] = bi;
    }
    const isRoad = (x, y) => x >= 0 && y >= 0 && x < W && y < H && dRoad[y * W + x] <= 0;
    const rnd = rng(1207);
    const hash = (x, y) => { let h = Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return (h % 1000) / 1000; };
    const warm = (x, y) => Math.max(0, Math.min(1, ((x - 40) / W) * 0.6 + (1 - y / H) * 0.6 - 0.15));
    // le lac, dans l'intérieur du circuit
    const LAKE = { x: 92, y: 140, rx: 34, ry: 26 };
    const lakeD = (x, y) => { const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry; return Math.sqrt(dx * dx + dy * dy) + 0.06 * Math.sin(x * 0.21) * Math.cos(y * 0.17); };
    A.LAKE = LAKE;
    // 1) herbe
    const G1 = rgb('#1f3b3d'), G2 = rgb('#24463f'), GW = rgb('#4a5a3a'), GC = rgb('#16283a');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const stripe = Math.floor((x + y * 0.6) / 9) % 2;
      let c = stripe ? G1 : G2;
      const n = hash(x, y);
      c = mix(c, GC, 0.25 * (1 - warm(x, y)));
      c = mix(c, GW, 0.32 * warm(x, y));
      set(x, y, [c[0] + (n - 0.5) * 7, c[1] + (n - 0.5) * 9, c[2] + (n - 0.5) * 7]);
    }
    // 2) le lac qui reflète le couchant
    const SKY = ['#241f4a', '#33285a', '#4f3168', '#7a3d6e', '#b4536a', '#e57a5e', '#ffb06a'].map(rgb);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = lakeD(x, y);
      if (d > 1.08) continue;
      if (d > 1) { set(x, y, rgb('#6e5a6a')); continue; }
      const v = (y - (LAKE.y - LAKE.ry)) / (2 * LAKE.ry);
      const k = Math.max(0, Math.min(SKY.length - 1, Math.floor((1 - v) * SKY.length * 0.95 + (hash(x >> 2, y) - 0.5) * 0.8)));
      let c = SKY[k];
      if (hash(x, y * 3) > 0.985) c = mix(c, [255, 220, 170], 0.8);
      set(x, y, mix(c, [10, 8, 30], 0.15 * d));
    }
    // 3) arbres et leurs ombres (loin de la route, du lac et de la tribune)
    const STAND = { x0: 112, x1: 196, y0: 226, y1: 240 };
    const trees = [];
    for (let k = 0; k < 1400 && trees.length < 80; k++) {
      const x = 4 + rnd() * (W - 8), y = 4 + rnd() * (H - 8), r = 4 + rnd() * 5;
      if (dRoad[Math.floor(y) * W + Math.floor(x)] < r + 4) continue;
      if (lakeD(x, y) < 1 + (r + 3) / LAKE.rx) continue;
      if (x > STAND.x0 - 8 && x < STAND.x1 + 8 && y > STAND.y0 - 8) continue;
      if (trees.some((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < (t.r + r + 1) ** 2)) continue;
      trees.push({ x, y, r });
    }
    trees.sort((a, b) => a.y - b.y);
    for (const t of trees) for (let y = Math.floor(t.y - t.r); y <= t.y + t.r + 6; y++) for (let x = Math.floor(t.x - t.r - 6); x <= t.x + t.r; x++) {
      const dx = x + 0.5 - (t.x - 4), dy = y + 0.5 - (t.y + 4);
      if (dx * dx + dy * dy <= t.r * t.r * 1.05 && !isRoad(x, y)) set(x, y, rgb('#0e1a26'), 0.45);
    }
    const T1 = rgb('#173528'), T2 = rgb('#22503a'), T3 = rgb('#3c7a4c'), T4 = rgb('#c9a060');
    for (const t of trees) for (let y = Math.floor(t.y - t.r); y <= t.y + t.r; y++) for (let x = Math.floor(t.x - t.r); x <= t.x + t.r; x++) {
      const dx = x + 0.5 - t.x, dy = y + 0.5 - t.y, d = Math.sqrt(dx * dx + dy * dy) / t.r;
      if (d > 1) continue;
      const lit = (dx - dy) / t.r;
      let c = d > 0.86 ? T1 : lit > 0.35 ? T3 : T2;
      if (lit > 0.75 && d < 0.8) c = mix(T3, T4, 0.5);
      if (hash(x, y) > 0.9) c = mix(c, T1, 0.5);
      set(x, y, c);
    }
    // 4) la route ; bordures rouge et blanc à l'extérieur des virages, bord clair ailleurs
    const AS = rgb('#3a3347'), ASD = rgb('#302a3c'), EDGE = rgb('#d6cee6'), KR = rgb('#e0455a'), KW = rgb('#f2ecfa');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = dRoad[y * W + x];
      if (d > 2) continue;
      const i = sNear[y * W + x], k = S.K[i];
      // de quel côté de la ligne : > 0 = à droite du sens de course
      const side = (x + 0.5 - S.X[i]) * -S.HY[i] + (y + 0.5 - S.Y[i]) * S.HX[i];
      const outside = Math.sign(side) === -Math.sign(k);
      if (d > 0) { // la bordure (2 px hors de la route) dans les virages serrés
        if (Math.abs(k) > 0.022 && outside) set(x, y, Math.floor(i / 6) % 2 ? KR : KW);
        continue;
      }
      let c = mix(AS, ASD, hash(x, y) * 0.6);
      c = mix(c, rgb('#5a4660'), 0.25 * warm(x, y));
      if (d > -1) c = mix(c, EDGE, 0.85);
      set(x, y, c);
    }
    // 5) la ligne d'arrivée (damier) et la tribune sous la ligne droite du bas
    {
      const p = S.at(S.S_LINE);
      for (let a = -S.HALF + 0.5; a <= S.HALF - 0.5; a += 0.5) for (let b = -2; b < 2; b += 0.5) {
        const x = p.x - p.hy * a + p.hx * b, y = p.y + p.hx * a + p.hy * b;
        set(x, y, (Math.floor((a + 13) / 1.5) + Math.floor((b + 2) / 1.5)) % 2 ? rgb('#16121e') : rgb('#f4f0ff'));
      }
    }
    for (let y = STAND.y0; y < STAND.y1; y++) for (let x = STAND.x0; x < STAND.x1; x++) {
      if (y < STAND.y0 + 2) { set(x, y, rgb('#5a3f6a')); continue; }
      const row = (y - STAND.y0 - 2) % 3;
      if (row === 0) set(x, y, rgb('#3a2f4e'));
      else set(x, y, hash(x, y) > 0.35 ? [rgb('#ff6fa8'), rgb('#ffd25e'), rgb('#5ec8ff'), rgb('#f4f0ff'), rgb('#ff9a5a'), rgb('#9be38a')][Math.floor(hash(y * 7, x) * 6)] : rgb('#2a2236'));
    }
    // 6) lampadaires le long de la piste (le halo est dessiné par-dessus, à l'écran)
    const lamps = [];
    for (let s = 20; s < S.LEN - 10; s += 52) {
      const p = S.at(s), side = Math.floor(s / 52) % 2 ? 1 : -1;
      const x = p.x - p.hy * side * (S.HALF + 5), y = p.y + p.hx * side * (S.HALF + 5);
      if (x < 2 || y < 2 || x > W - 3 || y > H - 3) continue;
      if (lakeD(x, y) < 1.1 || dRoad[Math.floor(y) * W + Math.floor(x)] < 3) continue;
      lamps.push({ x, y });
    }
    for (const l of lamps) { set(l.x, l.y, rgb('#1a1424')); set(l.x + 1, l.y, rgb('#1a1424')); set(l.x, l.y - 1, rgb('#fff0c8')); set(l.x + 1, l.y - 1, rgb('#ffd98a')); }
    A.LAMPS = lamps;
    o.putImageData(img, 0, 0);
    return cv;
  };
  root.BAND_ART = A;
})(typeof window !== 'undefined' ? window : globalThis);
