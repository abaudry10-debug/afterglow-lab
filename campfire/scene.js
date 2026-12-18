// extra-45-T-campfire : une nuit au coin du feu, en pixel art. Toute l'image est calculée par ce fichier, pixel par pixel,
// dans une toile de 180 × 320 (agrandie ×6 sans lissage : 1080 × 1920).
// Même code dans le navigateur (index.html) et dans Node (clip/render.mjs).
// Boucle parfaite de 30 s : tout ce qui bouge fait un nombre entier de cycles en 30 s.
(function (root) {
  const W = 180, H = 320, DUR = 30, TAU = Math.PI * 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sm = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  function hash(ix, iy, s) {
    let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  // bruit de valeur, périodique en x (px) et en y (py) : sert à faire boucler le feu
  function vnoise(x, y, px, py, s) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const m = (a, p) => ((a % p) + p) % p;
    const x0 = m(ix, px), x1 = m(ix + 1, px), y0 = m(iy, py), y1 = m(iy + 1, py);
    const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  // une oscillation qui fait n cycles exacts en 30 s
  const osc = (t, n, ph = 0) => Math.sin((TAU * n * t) / DUR + ph);

  // ---------------------------------------------------------------- la scène
  const HORIZON = 163;          // ligne d'eau de la rive d'en face
  const SHORE = 192;            // début de la rive où l'on est
  const FX = 92, FY = 240;      // le pied du feu
  const MOON = { x: 120, y: 50, r: 9 };

  const C = {
    sky: ['#070a1c', '#0b1030', '#141a44', '#211f55', '#36285e', '#4f3566', '#6b4469'].map(hex),
    mwFar: hex('#2a3a7a'), mw: hex('#6f7cc0'),
    star: hex('#fff4dc'), starBlue: hex('#bcd2ff'),
    moon: hex('#fbf1cf'), moonShade: hex('#d9cba4'), moonDark: hex('#1b2150'),
    mtFar: hex('#2b2f63'), mtFarLit: hex('#4a4f8a'), mtNear: hex('#1a1c45'), mtNearLit: hex('#323872'),
    treeFar: hex('#0f1230'),
    water: hex('#0b1230'),
    flame: ['#7a1f2a', '#c23b22', '#ef7d22', '#ffc040', '#fff1b0'].map(hex),
  };
  // albédos (couleurs « de jour ») : la lune et le feu les éclairent
  const A = {
    grass: hex('#3f6e52'), grassDark: hex('#2c5242'), grassLight: hex('#5a8a5c'), dirt: hex('#8a6a4e'), dirtDark: hex('#6a4e3a'),
    sand: hex('#a89a86'), pebble: hex('#8c8a8e'), stone: hex('#a4a0a0'), stoneDark: hex('#6c6870'),
    log: hex('#7a5232'), logDark: hex('#4e3220'), logEnd: hex('#c09060'),
    tent: hex('#8fae86'), tentDark: hex('#5f7c62'), tentInside: hex('#1c120c'), rope: hex('#e0d0b0'),
    pine: hex('#2f4a3c'), pineDark: hex('#1f3329'), trunk: hex('#4a3224'),
    tuft: hex('#3d6646'),
  };
  const MOONLIGHT = [0.30, 0.36, 0.62];   // ambiance froide
  const FIRELIGHT = [1.75, 0.95, 0.42];   // lumière chaude

  // ------------------------------------------------------------- données fixes
  const r = rng(45);
  const stars = [];
  for (let i = 0; i < 170; i++) {
    const x = Math.floor(r() * W), y = Math.floor(Math.pow(r(), 1.25) * 150);
    const b = r(), big = b > 0.93;
    stars.push({ x, y, b: 0.35 + 0.65 * b, big, n: 1 + Math.floor(r() * 5), ph: r() * TAU, blue: r() < 0.3 });
  }
  // la Voie lactée : une bande en diagonale (de bas à gauche vers haut à droite)
  const mwAt = (x, y) => {
    const d = (y - (118 - x * 0.62)) / 26;
    const n = vnoise(x * 0.11, y * 0.11, 999, 999, 3) * 0.6 + vnoise(x * 0.27, y * 0.27, 999, 999, 4) * 0.4;
    return Math.exp(-d * d) * (0.35 + 0.9 * n) * sm((150 - y) / 40);
  };
  const mwStars = [];
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(r() * W), y = Math.floor(r() * 150);
    if (r() < mwAt(x, y) * 0.55) mwStars.push({ x, y, b: 0.25 + 0.45 * r() });
  }
  // montagnes : des pics en triangle ; chaque pic a une face éclairée par la lune (à droite) et une face à l'ombre
  function range(peaks, seed) {
    const top = new Float32Array(W), owner = new Int8Array(W);
    for (let x = 0; x < W; x++) {
      let best = 1e9, k = 0;
      peaks.forEach((p, i) => {
        const d = x - p.x, y = p.y + (d < 0 ? -d * p.sl : d * p.sr) + vnoise(x * 0.25, i, 999, 999, seed) * 3;
        if (y < best) { best = y; k = i; }
      });
      top[x] = Math.round(best); owner[x] = k;
    }
    return { top, owner, peaks, seed };
  }
  const mtFar = range([
    { x: 8, y: 98, sl: 0.9, sr: 0.75 }, { x: 46, y: 84, sl: 0.8, sr: 0.95 }, { x: 88, y: 104, sl: 0.7, sr: 0.6 },
    { x: 126, y: 78, sl: 0.85, sr: 0.7 }, { x: 170, y: 96, sl: 0.6, sr: 0.9 },
  ], 11);
  const mtNear = range([
    { x: -6, y: 128, sl: 0.5, sr: 0.55 }, { x: 34, y: 120, sl: 0.6, sr: 0.5 }, { x: 74, y: 134, sl: 0.5, sr: 0.45 },
    { x: 108, y: 124, sl: 0.55, sr: 0.6 }, { x: 150, y: 116, sl: 0.6, sr: 0.5 }, { x: 196, y: 130, sl: 0.5, sr: 0.5 },
  ], 21);
  // la lisière de la rive d'en face : des sapins pointus
  const treeLine = new Float32Array(W).fill(HORIZON - 3);
  {
    let x = -4;
    while (x < W + 4) {
      const h = 5 + Math.floor(r() * r() * 13), w = 2 + h * 0.28;
      for (let k = -Math.ceil(w); k <= Math.ceil(w); k++) {
        const xx = Math.round(x + k);
        if (xx < 0 || xx >= W) continue;
        const top = HORIZON - 3 - h + Math.abs(k) * (h / w) * 0.95;
        if (top < treeLine[xx]) treeLine[xx] = Math.round(top);
      }
      x += 2 + Math.floor(r() * 4);
    }
  }
  // deux grands sapins qui encadrent l'image
  const bigPines = [
    { x: 11, top: 44, base: 330, w: 24, seed: 1 },
    { x: 172, top: 92, base: 330, w: 20, seed: 2 },
  ];
  function pineHalfWidth(p, y) {
    if (y < p.top) return -1;
    const u = (y - p.top) / (p.base - p.top);
    const tier = 9 + u * 6, f = ((y - p.top) % tier) / tier;
    const jag = hash(Math.floor(y), 0, p.seed * 17) * 1.6;
    return (2 + p.w * Math.pow(u, 0.75)) * (0.55 + 0.45 * f) + jag - 0.8;
  }
  // pierres autour du feu
  const stones = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.2;
    stones.push({ x: FX + Math.cos(a) * 12.5, y: FY + Math.sin(a) * 4.2, w: 2.2 + r() * 1.3, h: 1.6 + r() * 0.8, front: Math.sin(a) > 0 });
  }
  // touffes d'herbe au premier plan
  const tufts = [];
  for (let i = 0; i < 70; i++) tufts.push({ x: r() * W, y: 286 + Math.pow(r(), 0.6) * 36, h: 3 + r() * 6 + (i % 7 === 0 ? 5 : 0), ph: r() * TAU, lean: (r() - 0.5) * 0.6 });
  for (let i = 0; i < 26; i++) tufts.push({ x: r() * W, y: 200 + r() * 84, h: 1.5 + r() * 3, ph: r() * TAU, lean: (r() - 0.5) * 0.5 });
  tufts.sort((a, b) => a.y - b.y);
  // lucioles
  const flies = [];
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? 1 : -1;
    flies.push({ cx: FX + side * (30 + r() * 50), cy: 205 + r() * 80, ax: 6 + r() * 12, ay: 3 + r() * 7, nx: 1 + Math.floor(r() * 3), ny: 2 + Math.floor(r() * 3), ph: r() * TAU, blink: [2, 3, 5][i % 3], bph: r() });
  }
  // braises : chacune a sa période (qui divise 30 s) et sa phase
  const embers = [];
  for (let i = 0; i < 46; i++) embers.push({ P: [1.5, 2, 2.5, 3][i % 4], ph: r(), dx: (r() - 0.5) * 7, drift: (r() - 0.5) * 10, wob: 1 + Math.floor(r() * 3), rise: 34 + r() * 60, big: r() < 0.18 });
  // fumée : des bouffées qui montent et partent avec la brise, vers la droite
  const puffs = [];
  for (let i = 0; i < 48; i++) puffs.push({ ph: i / 48, j: (r() - 0.5) * 3 });

  // ------------------------------------------------------------- Pixel
  const DOG = root.PIXEL_DOG;
  const DOG_X = 62, DOG_Y = 226;   // coin haut gauche du sprite (16 × 16), il regarde le feu (à droite)

  // ------------------------------------------------------------- lumière du feu
  function flicker(t) {
    return 0.86 + 0.06 * osc(t, 37) + 0.045 * osc(t, 53, 1.1) + 0.035 * osc(t, 89, 2.3) + 0.025 * osc(t, 131, 0.4) + 0.02 * osc(t, 197, 1.7);
  }
  // intensité de la lumière du feu au sol, en bandes tramées (le look pixel art)
  function fireLight(x, y, fl, flat) {
    const dx = x - FX, dy = (y - (FY - 4)) * (flat ? 2.1 : 1);
    const d = Math.sqrt(dx * dx + dy * dy);
    const L = Math.pow(Math.max(0, 1 - d / (88 * (0.92 + 0.08 * fl))), 1.7) * fl;
    const B = 6, q = Math.floor(L * B + bay(x, y) * 0.999) / B;
    return q;
  }
  function lit(alb, x, y, fl, flat = true, k = 1, amb = 1) {
    const L = fireLight(x, y, fl, flat) * k;
    return [alb[0] * (MOONLIGHT[0] * amb + FIRELIGHT[0] * L), alb[1] * (MOONLIGHT[1] * amb + FIRELIGHT[1] * L), alb[2] * (MOONLIGHT[2] * amb + FIRELIGHT[2] * L)];
  }

  // ------------------------------------------------------------- rendu
  const img = new Float32Array(W * H * 3);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; };
  const get = (x, y) => { const i = (clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)) * 3; return [img[i], img[i + 1], img[i + 2]]; };
  const add = (x, y, c, a) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] += c[0] * a; img[i + 1] += c[1] * a; img[i + 2] += c[2] * a; };
  const blend = (x, y, c, a) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] += (c[0] - img[i]) * a; img[i + 1] += (c[1] - img[i + 1]) * a; img[i + 2] += (c[2] - img[i + 2]) * a; };

  function skyColor(x, y) {
    // dégradé en bandes tramées
    const u = clamp(y / (HORIZON - 4), 0, 1);
    const v = Math.pow(u, 1.35) * (C.sky.length - 1);
    const steps = 3;  // sous-bandes entre deux couleurs
    const q = Math.floor(v * steps + bay(x, y) * 0.999) / steps;
    const i = Math.min(C.sky.length - 2, Math.floor(q));
    return mix(C.sky[i], C.sky[i + 1], q - i);
  }

  function drawBackground(t) {
    for (let y = 0; y < HORIZON; y++) for (let x = 0; x < W; x++) {
      let c = skyColor(x, y);
      const m = mwAt(x, y);
      if (m > 0.02) {
        const q = Math.floor(m * 4 + bay(x, y) * 0.999) / 4;
        c = mix(c, q > 0.5 ? C.mw : C.mwFar, Math.min(0.55, q * 0.42));
      }
      // halo de la lune, en anneaux
      const dm = Math.hypot(x - MOON.x, y - MOON.y);
      if (dm < 40) { const h = Math.floor(Math.pow(1 - dm / 40, 2) * 5 + bay(x, y) * 0.999) / 5; c = mix(c, [0.55, 0.55, 0.78], h * 0.32); }
      set(x, y, c);
    }
    for (const s of mwStars) add(s.x, s.y, C.starBlue, s.b * 0.5);
    for (const s of stars) {
      if (s.y > mtFar.top[s.x] - 1) continue;
      const tw = 0.55 + 0.45 * osc(t, s.n * 3, s.ph);
      const col = s.blue ? C.starBlue : C.star;
      const a = s.b * (0.4 + 0.6 * tw);
      if (Math.hypot(s.x - MOON.x, s.y - MOON.y) < MOON.r + 3) continue;
      blend(s.x, s.y, col, Math.min(1, a * 1.2));
      if (s.big) { const a2 = a * 0.45 * tw; blend(s.x + 1, s.y, col, a2); blend(s.x - 1, s.y, col, a2); blend(s.x, s.y + 1, col, a2); blend(s.x, s.y - 1, col, a2); }
    }
    // une étoile filante, une fois par boucle
    const sT = 19.2, sD = 0.8;
    if (t > sT && t < sT + sD) {
      const u = (t - sT) / sD;
      for (let k = 0; k < 14; k++) {
        const v = u - k * 0.022; if (v < 0) break;
        const x = Math.round(52 - v * 46), y = Math.round(18 + v * 26);
        blend(x, y, C.star, (1 - k / 14) * Math.sin(Math.PI * u) * 0.95);
      }
    }
    // la lune (croissant)
    for (let y = MOON.y - MOON.r - 1; y <= MOON.y + MOON.r + 1; y++) for (let x = MOON.x - MOON.r - 1; x <= MOON.x + MOON.r + 1; x++) {
      const d = Math.hypot(x - MOON.x, y - MOON.y);
      if (d > MOON.r) continue;
      const d2 = Math.hypot(x - (MOON.x - 4.5), y - (MOON.y - 2.5));
      if (d2 < MOON.r - 0.5) set(x, y, mix(get(x, y), C.moonDark, 0.85));
      else {
        const crater = vnoise(x * 0.5, y * 0.5, 999, 999, 77) > 0.68;
        set(x, y, crater ? C.moonShade : C.moon);
      }
    }
    // montagnes
    for (let x = 0; x < W; x++) {
      for (const [m, col, colLit, far] of [[mtFar, C.mtFar, C.mtFarLit, 1], [mtNear, C.mtNear, C.mtNearLit, 0]]) {
        const p = m.peaks[m.owner[x]];
        for (let y = m.top[x]; y < HORIZON; y++) {
          const depth = y - p.y;
          // l'arête qui sépare l'ombre de la lumière descend du sommet en zigzag
          const ridgeX = p.x + depth * 0.3 + (vnoise(depth * 0.5, m.owner[x], 999, 999, m.seed + 5) - 0.5) * (1.5 + depth * 0.08);
          const lit = x > ridgeX;
          const snowLine = (far ? 16 : 7) + (vnoise(x * 0.35, 1, 999, 999, m.seed + 9) - 0.5) * 8;
          let c = lit ? colLit : col;
          if (depth < snowLine) c = lit ? mix(colLit, [0.78, 0.8, 0.95], far ? 0.6 : 0.35) : mix(col, [0.45, 0.48, 0.72], far ? 0.4 : 0.2);
          else if (depth < snowLine + 3 && bay(x, y) < (snowLine + 3 - depth) / 3) c = lit ? mix(colLit, [0.78, 0.8, 0.95], 0.3) : mix(col, [0.45, 0.48, 0.72], 0.2);
          // brume au pied
          const fog = sm((y - (HORIZON - 18)) / 18) * (far ? 0.55 : 0.35);
          set(x, y, mix(c, C.sky[5], fog));
        }
      }
      for (let y = Math.round(treeLine[x]); y < HORIZON; y++) set(x, y, C.treeFar);
    }
  }

  function drawLake(t) {
    // reflet de tout ce qui est au-dessus de la ligne d'eau, avec des rides
    for (let y = HORIZON; y < SHORE; y++) {
      const dz = (y - HORIZON + 1) / (SHORE - HORIZON);
      const ripple = Math.round((osc(t, 4, y * 1.9) * 0.7 + osc(t, 7, y * 3.1) * 0.5) * (0.4 + dz * 1.6));
      const sy = 2 * HORIZON - 1 - y;
      for (let x = 0; x < W; x++) {
        const src = get(x + ripple, sy);
        const darken = 0.82 - dz * 0.22;
        let c = mix(C.water, src, darken);
        // lignes sombres de rides
        if (((y * 7 + Math.floor(x / (6 + dz * 10)) * 3 + Math.floor(t * 4)) % 12) === 0 && bay(x, y) < 0.4) c = mix(c, C.water, 0.5);
        set(x, y, c);
      }
      // le chemin de lune : de petits traits horizontaux qui s'allument et s'éteignent
      const half = 1.5 + dz * 8;
      for (let k = 0; k < 2; k++) {
        const h1 = hash(y, k, 5), h2 = hash(y, k, 6);
        const cx = Math.round(MOON.x + (h1 - 0.5) * 2 * half), len = 1 + Math.floor(h2 * (1 + dz * 3));
        const on = osc(t, 4 + ((y + k * 3) % 5), h2 * TAU);
        if (on < 0.15) continue;
        for (let x = cx; x < cx + len; x++) blend(x, y, C.moon, Math.min(0.7, on * 0.8) * (1 - dz * 0.35));
      }
    }
  }

  function groundAlbedo(x, y) {
    const n = vnoise(x * 0.18, y * 0.35, 999, 999, 31), n2 = vnoise(x * 0.6, y * 1.2, 999, 999, 32);
    // la terre battue autour du feu
    const dx = (x - FX) / 34, dy = (y - FY) / 13;
    const clear = dx * dx + dy * dy + (n - 0.5) * 0.7;
    if (y < SHORE + 3 + Math.round(n * 2)) return n2 > 0.55 ? A.pebble : A.sand;
    if (clear < 1) return n2 > 0.6 ? A.dirtDark : A.dirt;
    if (clear < 1.25 && bay(x, y) > 0.5) return A.dirt;
    const g = n * 0.7 + n2 * 0.3;
    return g > 0.62 ? A.grassLight : g < 0.38 ? A.grassDark : A.grass;
  }

  function drawGround(t, fl) {
    for (let y = SHORE; y < H; y++) for (let x = 0; x < W; x++) {
      const far = sm((y - SHORE) / 120);
      set(x, y, lit(groundAlbedo(x, y), x, y, fl, true, 1, 0.5 + 0.3 * (1 - far)));
    }
    // vaguelettes contre la rive
    for (let x = 0; x < W; x++) {
      const w = Math.round(osc(t, 3, x * 0.35) * 0.9 + osc(t, 5, x * 0.12));
      if (w > 0) blend(x, SHORE, [0.55, 0.6, 0.8], 0.35);
    }
  }

  function drawStones(fl, back) {
    for (const s of stones) {
      if (s.front === back) continue;
      for (let y = Math.floor(s.y - s.h); y <= Math.ceil(s.y); y++) for (let x = Math.floor(s.x - s.w); x <= Math.ceil(s.x + s.w); x++) {
        const u = (x - s.x) / s.w, v = (y - s.y) / s.h;
        if (u * u + v * v > 1.05) continue;
        // face tournée vers le feu plus claire
        const toward = (FX - x) * (x - s.x) + (FY - 6 - y) * (y - s.y) > 0;
        const alb = v < -0.2 || toward ? A.stone : A.stoneDark;
        set(x, y, lit(alb, x, y, fl, false, toward ? 1.25 : 0.7));
      }
    }
  }

  function drawLogs(t, fl) {
    // 4 bûches qui se croisent sous les flammes, avec des braises qui rougeoient
    const logs = [[-9, 2, 8, -4], [9, 2, -8, -4], [-7, -3, 7, 1], [0, 3, 1, -6]];
    for (const [x0, y0, x1, y1] of logs) {
      const n = 24;
      for (let k = 0; k <= n; k++) {
        const u = k / n, x = Math.round(FX + x0 + (x1 - x0) * u), y = Math.round(FY - 2 + y0 + (y1 - y0) * u);
        for (let dy = 0; dy < 2; dy++) {
          const end = k < 2 || k > n - 2;
          const center = Math.abs(u - 0.5) < 0.3;
          const glow = center ? 0.55 + 0.45 * (0.5 + 0.5 * osc(t, 11 + (k % 3) * 4, k)) : 0;
          let c = lit(end ? A.logEnd : dy ? A.logDark : A.log, x, y + dy, fl, false, dy ? 0.3 : 0.5);
          if (glow > 0 && bay(x, y + dy) < glow * 0.7) c = mix(c, C.flame[1 + (bay(x + 1, y) > 0.6 ? 1 : 0)], 0.85);
          set(x, y + dy, c);
        }
      }
    }
  }

  function drawFlames(t, fl) {
    // l'intensité vient d'un bruit qui monte (périodique : 3 tours de la texture en 30 s)
    const PY = 40, speed = (PY * 4 * 3) / DUR;   // cellules de 4 px, 40 cellules par tour
    const H0 = 44 * (0.93 + 0.1 * (fl - 0.86));
    for (let y = FY - 52; y <= FY - 1; y++) for (let x = FX - 14; x <= FX + 14; x++) {
      const h = FY - 1 - y, hu = h / H0;
      const sway = osc(t, 17, h * 0.22) * hu * hu * 2.6 + osc(t, 7, h * 0.1) * hu * 1.2;
      const dx = x - FX - sway;
      const hw = 11 * Math.pow(Math.max(0, 1 - hu), 0.6) + 1;
      const shape = 1 - Math.abs(dx) / hw;
      if (shape <= -0.2) continue;
      const n1 = vnoise((x - FX) * 0.28 + 20, (y + t * speed) / 4, 999, PY, 61);
      const n2 = vnoise((x - FX) * 0.6 + 20, (y + t * speed * 1.6) / 2.4, 999, 64, 62);   // 320 cellules par boucle = 5 tours
      let I = shape * 1.35 - hu * 0.95 + (n1 - 0.5) * 0.85 + (n2 - 0.5) * 0.4 + 0.12;
      I += (bay(x, y) - 0.5) * 0.12;
      if (shape > 0.45 && hu < 0.55) I = Math.max(I, 0.34);   // pas de trou au cœur du feu
      if (I < 0.12) continue;
      const k = I > 0.95 ? 4 : I > 0.72 ? 3 : I > 0.5 ? 2 : I > 0.3 ? 1 : 0;
      if (k === 0) blend(x, y, C.flame[0], 0.7);
      else set(x, y, C.flame[k]);
    }
  }

  function drawGlow(fl) {
    // halo chaud dans l'air autour du feu, en anneaux tramés
    for (let y = FY - 70; y < FY + 30; y++) for (let x = FX - 60; x < FX + 60; x++) {
      const d = Math.hypot(x - FX, (y - (FY - 12)) * 1.05);
      const g = Math.pow(Math.max(0, 1 - d / 58), 2.2) * fl;
      const q = Math.floor(g * 5 + bay(x, y) * 0.999) / 5;
      if (q > 0) add(x, y, [1.0, 0.5, 0.18], q * 0.16);
    }
  }

  function drawDog(t, fl) {
    const blinkPh = (t % 6) / 6, blink = blinkPh > 0.62 && blinkPh < 0.64 || (t % 10 > 7.3 && t % 10 < 7.42);
    const wag = (t % 5) < 1.2 ? (Math.floor(t * 8) % 2) : 0;   // la queue bat de temps en temps
    const breathe = osc(t, 10) > 0.6 ? 1 : 0;                  // le dos se soulève tous les 3 s
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
      let ch = DOG.rows[j][i];
      if (wag && j === 7 && i < 2) ch = '.';
      if (wag && j === 6 && i === 1) ch = 'c';
      if (wag && j === 6 && i === 0) ch = 'a';
      if (ch === '.') continue;
      if (blink && (ch === 'e' || ch === 'f')) ch = 'd';
      const x = DOG_X + i, y = DOG_Y + j - (breathe && j < 8 && i > 8 ? 1 : 0);
      const alb = hex(DOG.pal[ch]);
      if (ch === 'f' || ch === 'e') { set(x, y, alb); continue; }  // l'œil brille tout seul
      // côté tourné vers le feu (à droite) plus éclairé
      const right = i === 15 || DOG.rows[j][i + 1] === '.' || DOG.rows[j][i + 1] === 'a';
      const c = lit(alb, x, y, fl, false, right ? 1.35 : 0.95, 0.9);
      set(x, y, c);
    }
    // l'œil qui luit un peu
    if (!blink) add(DOG_X + 13, DOG_Y + 5, [0.2, 0.9, 1], 0.25);
    // ombre portée derrière lui (le feu est à droite)
    for (let x = DOG_X - 6; x < DOG_X + 3; x++) blend(x, DOG_Y + 14, [0.02, 0.03, 0.06], 0.35);
  }

  function drawTent(t, fl) {
    // une tente canadienne à droite du feu ; l'intérieur est éclairé par une petite lanterne
    const L = 120, R = 170, B = 232, TOPX = 145, TOPY = 190;
    const lantern = 0.85 + 0.15 * osc(t, 13, 0.4);
    for (let y = TOPY; y <= B; y++) {
      const u = (y - TOPY) / (B - TOPY);
      const xl = Math.round(TOPX - (TOPX - L) * u), xr = Math.round(TOPX + (R - TOPX) * u);
      for (let x = xl; x <= xr; x++) {
        const left = x < TOPX;
        // ouverture triangulaire côté feu
        const door = left && x > TOPX - (TOPX - L) * u * 0.62 && y > TOPY + 8;
        let c;
        if (door) {
          const g = Math.floor((0.4 + 0.6 * (y - TOPY) / (B - TOPY)) * lantern * 4 + bay(x, y) * 0.999) / 4;
          c = mix(A.tentInside, [1.0, 0.62, 0.26], g * g * 0.9);
        } else {
          const seam = x === TOPX || x === xl || x === xr;
          c = lit(seam ? A.rope : left ? A.tent : A.tentDark, x, y, fl, false, left ? 1.1 : 0.55, left ? 1 : 0.7);
        }
        set(x, y, c);
      }
    }
    // mâts et cordes
    for (let y = TOPY - 3; y < TOPY; y++) set(TOPX, y, lit(A.log, TOPX, y, fl, false));
    for (let k = 0; k <= 14; k++) { const x = Math.round(TOPX + 1 + k * 1.4), y = Math.round(TOPY - 2 + k * 2.4); if (y <= B) blend(x, y, lit(A.rope, x, y, fl, false), 0.55); }
  }

  function drawPine(p, fl) {
    for (let y = Math.max(0, p.top); y < H; y++) {
      const hw = pineHalfWidth(p, y);
      if (hw < 0) continue;
      const trunk = y > p.base - 40;
      for (let x = Math.round(p.x - hw); x <= Math.round(p.x + hw); x++) {
        if (x < 0 || x >= W) continue;
        const inner = p.x < FX ? x > p.x + hw - 2.5 : x < p.x - hw + 2.5;
        const moonSide = x > p.x + hw - 1.5 && hash(x, y, p.seed + 3) > 0.35;
        const n = hash(x, y, p.seed);
        let alb = inner ? A.pine : n > 0.75 ? A.pine : A.pineDark;
        const c = lit(alb, x, y, fl, false, inner ? 1.15 : 0.45, moonSide ? 1.1 : 0.5);
        set(x, y, c);
      }
      if (trunk) {}
    }
  }

  function drawTufts(t, fl) {
    for (const g of tufts) {
      const big = g.y > 280;
      for (let k = 0; k < (big ? 3 : 2); k++) {
        const ox = (k - 1) * 1.4;
        for (let h = 0; h < g.h; h++) {
          const sw = (osc(t, 2, g.ph + g.x * 0.05) * 0.8 + osc(t, 5, g.ph * 2) * 0.25 + g.lean + (k - 1) * 0.35) * (h / g.h) * (h / g.h) * g.h * 0.32;
          const x = Math.round(g.x + ox + sw), y = Math.round(g.y - h);
          const c = lit(h > g.h * 0.6 ? A.grassLight : A.tuft, x, y, fl, true, 1, big ? 0.55 : 0.9);
          set(x, y, big ? mix(c, [0.01, 0.015, 0.03], 0.35) : c);
        }
      }
    }
  }

  function drawSmoke(t) {
    const P = 10;   // une bouffée met 10 s à monter : 3 tours par boucle
    const dens = new Float32Array(W * H);
    for (const p of puffs) {
      const u = ((t / P + p.ph) % 1 + 1) % 1;
      const y = FY - 40 - u * 120, x = FX + p.j + u * u * 34 + osc(t, 3, p.ph * TAU) * 3 * u;
      const rad = 3 + u * 10, a = Math.pow(1 - u, 1.6) * sm(u * 5) * 0.22;
      for (let yy = Math.floor(y - rad); yy <= y + rad; yy++) for (let xx = Math.floor(x - rad); xx <= x + rad; xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const d = Math.hypot(xx - x, yy - y) / rad;
        if (d < 1) dens[yy * W + xx] += a * (1 - d * d);
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dd = dens[y * W + x];
      if (dd <= 0) continue;
      const q = Math.floor(Math.min(1, dd) * 4 + bay(x, y) * 0.999) / 4;
      if (q <= 0) continue;
      const warm = sm((y - (FY - 70)) / 40);
      blend(x, y, mix([0.36, 0.38, 0.55], [0.7, 0.42, 0.3], warm), q * 0.3);
    }
  }

  function drawEmbers(t) {
    for (const e of embers) {
      const u = ((t / e.P + e.ph) % 1 + 1) % 1;
      const y = Math.round(FY - 14 - u * e.rise), x = Math.round(FX + e.dx + u * e.drift + Math.sin(u * TAU * e.wob + e.ph * 9) * 2.2 + u * u * 8);
      const life = 1 - u;
      if (life < 0.08) continue;
      const col = life > 0.66 ? C.flame[4] : life > 0.33 ? C.flame[3] : C.flame[2];
      blend(x, y, col, Math.min(1, life * 1.4));
      if (e.big && life > 0.5) add(x, y + 1, C.flame[2], 0.4);
    }
  }

  function drawFlies(t) {
    for (const f of flies) {
      const x = Math.round(f.cx + f.ax * osc(t, f.nx, f.ph)), y = Math.round(f.cy + f.ay * osc(t, f.ny, f.ph * 1.7));
      const b = Math.max(0, osc(t, DUR / f.blink, f.bph * TAU));
      if (b < 0.05) continue;
      const col = [0.85, 1.0, 0.45];
      blend(x, y, col, Math.min(1, b * 1.3));
      if (b > 0.5) for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(x + ox, y + oy, [0.4, 0.6, 0.15], (b - 0.5) * 0.5);
    }
  }

  function render(t, out) {
    t = ((t % DUR) + DUR) % DUR;
    const fl = flicker(t);
    drawBackground(t);
    drawLake(t);
    drawGround(t, fl);
    drawStones(fl, true);
    drawTent(t, fl);
    drawSmoke(t);
    drawGlow(fl);
    drawFlames(t, fl);
    drawLogs(t, fl);
    drawStones(fl, false);
    drawDog(t, fl);
    drawEmbers(t);
    drawFlies(t);
    for (const p of bigPines) drawPine(p, fl);
    drawTufts(t, fl);
    // étalonnage léger + vignette, puis 8 bits
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3, o = (y * W + x) * 4;
      const vx = (x / W - 0.5) * 1.1, vy = (y / H - 0.48) * 0.9;
      const v = 1 - 0.35 * sm((vx * vx + vy * vy - 0.12) / 0.3);
      for (let c = 0; c < 3; c++) {
        const lin = Math.max(0, img[i + c] * v);
        out[o + c] = Math.round(255 * Math.min(1, lin / (1 + lin * 0.15) * 1.08));
      }
      out[o + 3] = 255;
    }
    return out;
  }

  const api = { W, H, DUR, render };
  root.CAMPFIRE = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
