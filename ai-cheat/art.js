// Le décor du clip en pixel art (1 pixel d'art = 4 pixels d'écran) : un circuit au crépuscule vu de dessus.
// Tout est dessiné par le code (aucune image) : herbe tondue en bandes, route, bordures, rond-point avec sa fontaine,
// lac qui reflète le couchant, arbres et leurs ombres, tribune, lampadaires. Le soleil est en haut à droite.
(function (root) {
  const A = {};
  A.W = 330; A.H = 300;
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
    white: { body: '#e9e6f5', dark: '#9a94b8', light: '#ffffff' },
    ghost: { body: '#8fd8ff', dark: '#3a7ab8', light: '#e0f6ff' },
  };
  // une voiture vue de dessus, avant vers la droite : 9 × 5 pixels
  A.carSprite = (name) => {
    const P = A.CAR[name], cv = document.createElement('canvas'); cv.width = 9; cv.height = 5;
    const o = cv.getContext('2d');
    const rows = ['.kdddddk.', 'rbbbwwbbl', 'bbbbwwbbb', 'rbbbwwbbl', '.kdddddk.'];
    const col = { k: '#141020', d: P.dark, b: P.body, w: '#1c2448', r: '#ff3b5c', l: '#fff4c8' };
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { o.fillStyle = col[ch]; o.fillRect(x, y, 1, 1); } }));
    o.fillStyle = P.light; o.fillRect(2, 1, 2, 1); // reflet sur le capot arrière
    return cv;
  };

  A.build = (S) => {
    const W = A.W, H = A.H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const o = cv.getContext('2d');
    const img = o.createImageData(W, H), px = img.data;
    const set = (x, y, c, a = 1) => {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4;
      px[i] = px[i] + (c[0] - px[i]) * a; px[i + 1] = px[i + 1] + (c[1] - px[i + 1]) * a; px[i + 2] = px[i + 2] + (c[2] - px[i + 2]) * a; px[i + 3] = 255;
    };
    const get = (x, y) => { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    // distance de chaque case à la ligne du milieu de la route (et au rond-point)
    const R = S.RING, dRoad = new Float32Array(W * H), road = new Uint8Array(W * H), ring = new Uint8Array(W * H);
    const pts = S.LINES.flatMap((L) => L.pts.filter((_, i) => i % 2 === 0));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      let best = 1e9;
      for (const p of pts) { const dx = cx - p[0], dy = cy - p[1], d = dx * dx + dy * dy; if (d < best) best = d; }
      best = Math.sqrt(best) - S.HALF;
      const rx = cx - R.x, ry = cy - R.y, rr = Math.sqrt(rx * rx + ry * ry);
      const dRing = rr > R.r ? rr - R.r : rr < R.island ? R.island - rr : -Math.min(rr - R.island, R.r - rr);
      const inRing = rr <= R.r;
      const d = inRing ? (rr < R.island ? R.island - rr : dRing) : Math.min(best, dRing);
      dRoad[y * W + x] = d;
      road[y * W + x] = inRing ? (rr > R.island ? 1 : 0) : best <= 0 ? 1 : 0;
      ring[y * W + x] = inRing ? 1 : 0;
    }
    const isRoad = (x, y) => x >= 0 && y >= 0 && x < W && y < H && road[y * W + x] === 1;
    const rnd = rng(77);
    const hash = (x, y) => { let h = Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return (h % 1000) / 1000; };
    // lumière du couchant : plus chaude en haut à droite
    const warm = (x, y) => Math.max(0, Math.min(1, ((x - 40) / W) * 0.6 + (1 - y / H) * 0.6 - 0.15));
    // le lac (en bas à gauche) : une ellipse irrégulière
    const LAKE = { x: 58, y: 228, rx: 50, ry: 34 };
    const lakeD = (x, y) => { const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry; return Math.sqrt(dx * dx + dy * dy) + 0.06 * Math.sin(x * 0.21) * Math.cos(y * 0.17); };
    A.LAKE = LAKE;
    // 1) herbe tondue en bandes, lumière, petites fleurs
    const G1 = rgb('#1f3b3d'), G2 = rgb('#24463f'), GW = rgb('#4a5a3a'), GC = rgb('#16283a');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const stripe = Math.floor((x + y * 0.6) / 9) % 2;
      let c = stripe ? G1 : G2;
      const n = hash(x, y);
      c = mix(c, GC, 0.25 * (1 - warm(x, y)));
      c = mix(c, GW, 0.32 * warm(x, y));
      c = [c[0] + (n - 0.5) * 7, c[1] + (n - 0.5) * 9, c[2] + (n - 0.5) * 7];
      set(x, y, c);
    }
    // 2) le lac : le ciel du couchant s'y reflète, en bandes
    const SKY = ['#241f4a', '#33285a', '#4f3168', '#7a3d6e', '#b4536a', '#e57a5e', '#ffb06a'].map(rgb);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = lakeD(x, y);
      if (d > 1.06) continue;
      if (d > 1) { set(x, y, rgb('#6e5a6a')); continue; }                 // la rive
      const v = (y - (LAKE.y - LAKE.ry)) / (2 * LAKE.ry);                  // 0 en haut, 1 en bas
      const k = Math.max(0, Math.min(SKY.length - 1, Math.floor((1 - v) * SKY.length * 0.95 + (hash(x >> 2, y) - 0.5) * 0.8)));
      let c = SKY[k];
      if (hash(x, y * 3) > 0.985) c = mix(c, [255, 220, 170], 0.8);       // reflets
      set(x, y, mix(c, [10, 8, 30], 0.15 * d));
    }
    // 3) ombres des arbres puis arbres (loin de la route et du lac)
    const trees = [];
    for (let k = 0; k < 900 && trees.length < 70; k++) {
      const x = 4 + rnd() * (W - 8), y = 4 + rnd() * (H - 8), r = 4 + rnd() * 5;
      const xi = Math.floor(x), yi = Math.floor(y);
      if (dRoad[yi * W + xi] < r + 3 + (ring[yi * W + xi] ? 99 : 0)) continue;
      if (lakeD(x, y) < 1 + (r + 3) / LAKE.rx) continue;
      if (x > 170 && x < 280 && y < 26) continue;                          // la tribune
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
      const lit = (dx - dy) / t.r;                                         // côté soleil (haut droite)
      let c = d > 0.86 ? T1 : lit > 0.35 ? T3 : T2;
      if (lit > 0.75 && d < 0.8) c = mix(T3, T4, 0.5);
      if (hash(x, y) > 0.9) c = mix(c, T1, 0.5);
      set(x, y, c);
    }
    A.TREES = trees;
    // 4) la route : asphalte, bords clairs, bordures rouge et blanc autour du rond-point
    const AS = rgb('#3a3347'), ASD = rgb('#302a3c'), EDGE = rgb('#d6cee6'), KR = rgb('#e0455a'), KW = rgb('#f2ecfa');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!road[y * W + x]) continue;
      let c = mix(AS, ASD, hash(x, y) * 0.6);
      c = mix(c, rgb('#5a4660'), 0.25 * warm(x, y));
      const edge = !isRoad(x - 1, y) || !isRoad(x + 1, y) || !isRoad(x, y - 1) || !isRoad(x, y + 1);
      if (edge) {
        const rx = x + 0.5 - R.x, ry = y + 0.5 - R.y, rr = Math.sqrt(rx * rx + ry * ry);
        if (ring[y * W + x]) {
          const ang = Math.atan2(ry, rx), k = Math.floor(((ang + Math.PI) * rr) / 4) % 2;
          c = rr > R.island + 2 ? (k ? KR : KW) : EDGE;
        } else c = mix(c, EDGE, 0.85);
      }
      set(x, y, c);
    }
    // bordures doublées (2 px) côté extérieur du rond-point
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!road[y * W + x] || !ring[y * W + x]) continue;
      const rx = x + 0.5 - R.x, ry = y + 0.5 - R.y, rr = Math.sqrt(rx * rx + ry * ry);
      if (rr > R.r - 2.2 && dRoad[y * W + x] > -2.5) {
        let open = false; // pas de bordure là où la route entre dans le rond-point
        for (const L of S.LINES) for (const p of L.pts) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < (S.HALF + 1) ** 2) { open = true; break; }
        if (open) continue;
        const ang = Math.atan2(ry, rx), k = Math.floor(((ang + Math.PI) * R.r) / 4) % 2;
        set(x, y, k ? KR : KW);
      }
    }
    // 5) l'îlot : herbe, fleurs, fontaine
    for (let y = R.y - R.island; y <= R.y + R.island; y++) for (let x = R.x - R.island; x <= R.x + R.island; x++) {
      const dx = x + 0.5 - R.x, dy = y + 0.5 - R.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > R.island - 0.5) continue;
      let c = d > R.island - 1.6 ? rgb('#b8aed0') : rgb('#2f5a44');
      if (d < 5.2) c = d > 4.2 ? rgb('#cfc4e2') : mix(rgb('#3aa0d8'), rgb('#9ee6ff'), Math.max(0, 1 - d / 4));
      if (d > 5.5 && d < R.island - 2 && hash(x, y) > 0.7) c = [rgb('#ff8fb0'), rgb('#ffd25e'), rgb('#ffffff')][Math.floor(hash(y, x) * 3)];
      set(x, y, c);
    }
    // 6) départ (ligne blanche et cases de la grille) et arrivée (damier)
    const across = (sx, sy, nx, ny, fn) => { for (let a = -S.HALF + 0.5; a <= S.HALF - 0.5; a += 0.5) for (let b = -2; b <= 2; b += 0.5) fn(sx - ny * a + nx * b, sy + nx * a + ny * b, a, b); };
    across(S.FIN.x, S.FIN.y, S.FIN.nx, S.FIN.ny, (x, y, a, b) => { if (b >= -1.5 && b < 1.5) set(x, y, (Math.floor(a / 1.5) + Math.floor((b + 1.5) / 1.5)) % 2 ? rgb('#16121e') : rgb('#f4f0ff')); });
    across(S.START.x, S.START.y, S.START.hx, S.START.hy, (x, y, a, b) => { if (b >= 0 && b < 1) set(x, y, rgb('#eee8f8')); });
    // 7) la tribune, au-dessus de la ligne droite d'arrivée
    for (let y = 8; y < 24; y++) for (let x = 178; x < 262; x++) {
      if (y < 10) { set(x, y, rgb('#5a3f6a')); continue; }                 // le toit
      if (y >= 22) { set(x, y, rgb('#241c30')); continue; }
      const row = (y - 10) % 3;
      if (row === 0) set(x, y, rgb('#3a2f4e'));
      else set(x, y, hash(x, y) > 0.35 ? [rgb('#ff6fa8'), rgb('#ffd25e'), rgb('#5ec8ff'), rgb('#f4f0ff'), rgb('#ff9a5a'), rgb('#9be38a')][Math.floor(hash(y * 7, x) * 6)] : rgb('#2a2236'));
    }
    // 8) les lampadaires, le long des bords (leur halo est dessiné à l'écran, par-dessus)
    const lamps = [];
    S.LINES.forEach((L, li) => {
      for (let s = li ? 30 : 20; s < L.len - 10; s += 46) {
        const p = S.at(li, s), side = (Math.floor(s / 46) % 2 ? 1 : -1);
        const x = p.x - p.dy * side * (S.HALF + 4), y = p.y + p.dx * side * (S.HALF + 4);
        if (x < 2 || y < 2 || x > W - 2 || y > H - 2) continue;
        if (lakeD(x, y) < 1.1) continue;
        lamps.push({ x, y });
      }
    });
    for (const l of lamps) { set(l.x, l.y, rgb('#1a1424')); set(l.x + 1, l.y, rgb('#1a1424')); set(l.x, l.y - 1, rgb('#fff0c8')); set(l.x + 1, l.y - 1, rgb('#ffd98a')); }
    A.LAMPS = lamps;
    o.putImageData(img, 0, 0);
    return cv;
  };
  root.RACE_ART = A;
})(typeof window !== 'undefined' ? window : globalThis);
