// extra-46-T-snowfall : un village de montagne sous la neige, à l'heure bleue, en pixel art.
// Toute l'image est calculée par ce fichier, pixel par pixel, dans une toile de 270 × 480 (agrandie ×4 sans lissage : 1080 × 1920).
// Même code dans le navigateur (index.html) et dans Node (clip/make-clip.mjs).
// Boucle parfaite de 30 s : tout ce qui bouge fait un nombre entier de cycles en 30 s.
(function (root) {
  const W = 270, H = 480, DUR = 30, TAU = Math.PI * 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sm = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const mul = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
  // une valeur continue découpée en n bandes, tramées (le look pixel art)
  const band = (v, n, x, y) => Math.floor(v * n + bay(x, y) * 0.999) / n;
  function hash(ix, iy, s) {
    let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  function vnoise(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;
  // une oscillation qui fait n cycles exacts en 30 s
  const osc = (t, n, ph = 0) => Math.sin((TAU * n * t) / DUR + ph);

  // ---------------------------------------------------------------- la scène
  const HZ = 262;                  // l'horizon (derrière les montagnes)
  const GLOW = { x: 196, y: 250 }; // là où le soleil vient de se coucher
  const DECK = 284;                // le tablier du viaduc
  const LAMP = { x: 199, top: 380, base: 463 };
  const DOG_X = 166, DOG_Y = 437;  // coin haut gauche du sprite de Pixel (16 × 16), assis sur le banc, il regarde vers la droite
  const BENCH = { x0: 158, x1: 189, seat: 449 };

  const C = {
    sky: ['#0b1030', '#131a42', '#1d2858', '#2c396c', '#41497c', '#5f5788', '#866590', '#b5748e', '#dc8a88', '#f2a988', '#fbc89a'].map(hex),
    star: hex('#fff6e4'), starBlue: hex('#c4d4ff'),
    cloudLit: hex('#f3a7a0'), cloudMid: hex('#9c6f9c'), cloudDark: hex('#4a4a80'),
    peakLit: hex('#ffc6ae'), peakLit2: hex('#e6a0b0'), peakShade: hex('#7378b4'), peakShade2: hex('#5a5c98'),
    rockLit: hex('#8f6a86'), rockShade: hex('#3d3d72'),
    ridgeFar: hex('#4b5592'), ridgeFarSnow: hex('#8c94c4'), ridgeNear: hex('#2f3a6c'), ridgeNearSnow: hex('#7c87bc'),
    haze: hex('#7f7aa8'),
    stone: hex('#3a3e6c'), stoneLit: hex('#545a8e'),
    train: hex('#1a1c3a'), trainRoof: hex('#4a5088'), win: hex('#ffd27e'), winHot: hex('#fff0c0'),
    warm: [1.0, 0.62, 0.28],
    flake: hex('#eef2ff'), flakeFar: hex('#b8c2e8'),
    smoke: hex('#9a9cc8'),
  };
  // albédos (couleurs « de jour ») : la lumière du ciel (bleue) et les lampes (chaudes) les éclairent
  const A = {
    snow: hex('#f2f5ff'), snowShade: hex('#c4cbe8'),
    wallA: hex('#8a5a3c'), wallB: hex('#a8744a'), wallC: hex('#c8b49a'), wallD: hex('#7c4c3a'), wallE: hex('#b9a58e'),
    beam: hex('#4a2e22'), roofEdge: hex('#3a2a2e'), chimney: hex('#7a6a6e'),
    pine: hex('#3a6a66'), pineDark: hex('#244448'), trunk: hex('#4a3226'),
    post: hex('#2a2c3a'), dent: hex('#8f9ac8'),
  };
  const SKYL = [0.56, 0.60, 0.86];   // la lumière bleue de l'heure bleue
  const LAMPL = [1.65, 1.08, 0.55];  // la lumière chaude d'un lampadaire ou d'une fenêtre
  const lit = (alb, amb, warm) => [alb[0] * (SKYL[0] * amb + LAMPL[0] * warm), alb[1] * (SKYL[1] * amb + LAMPL[1] * warm), alb[2] * (SKYL[2] * amb + LAMPL[2] * warm)];

  // ------------------------------------------------------------- l'image
  const img = new Float32Array(W * H * 3);
  const set = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; };
  const get = (x, y) => { const i = (clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1)) * 3; return [img[i], img[i + 1], img[i + 2]]; };
  const add = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] += c[0] * a; img[i + 1] += c[1] * a; img[i + 2] += c[2] * a; };
  const blend = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] += (c[0] - img[i]) * a; img[i + 1] += (c[1] - img[i + 1]) * a; img[i + 2] += (c[2] - img[i + 2]) * a; };

  // ------------------------------------------------------------- données fixes
  const r = rng(46);

  function skyColor(x, y) {
    const u = clamp(y / 212, 0, 1);
    const dx = (x - GLOW.x) / 120, dy = (y - GLOW.y) / 150;
    const glow = Math.exp(-(dx * dx + dy * dy) * 1.6);
    const v = clamp(Math.pow(u, 1.3) * (C.sky.length - 1) + glow * 2.2 * sm(u * 1.8 - 0.4), 0, C.sky.length - 1.001);
    const q = band(v, 3, x, y);
    const i = Math.min(C.sky.length - 2, Math.floor(q));
    return mix(C.sky[i], C.sky[i + 1], q - i);
  }
  const stars = [];
  for (let i = 0; i < 130; i++) {
    const x = Math.floor(r() * W), y = Math.floor(Math.pow(r(), 1.4) * 150);
    stars.push({ x, y, b: (0.35 + 0.65 * r()) * (1 - y / 160), big: r() > 0.94, n: 1 + Math.floor(r() * 5), ph: r() * TAU, blue: r() < 0.35 });
  }
  // de longs nuages fins, éclairés par en dessous par le couchant
  function cloudAt(x, y) {
    const sx = x * 0.012, sy = y * 0.11;
    let d = fbm(sx + 3, sy, 51) - 0.44 - Math.abs(y - 122) / 34;
    d += (fbm(x * 0.05, y * 0.3, 57) - 0.5) * 0.25;
    return d;
  }

  // montagnes : des pics en triangle avec une arête en zigzag ; la face tournée vers le couchant (à droite) prend la lueur rose
  function range(peaks, seed) {
    const top = new Float32Array(W), owner = new Int8Array(W);
    for (let x = 0; x < W; x++) {
      let best = 1e9, k = 0;
      peaks.forEach((p, i) => {
        const d = x - p.x, y = p.y + (d < 0 ? -d * p.sl : d * p.sr) + (vnoise(x * 0.22, i, seed) - 0.5) * 5 + (vnoise(x * 0.7, i, seed + 1) - 0.5) * 1.6;
        if (y < best) { best = y; k = i; }
      });
      top[x] = Math.round(best); owner[x] = k;
    }
    return { top, owner, peaks, seed };
  }
  const peaks = range([
    { x: 20, y: 178, sl: 0.9, sr: 0.7 }, { x: 70, y: 150, sl: 0.75, sr: 0.95 }, { x: 118, y: 186, sl: 0.7, sr: 0.6 },
    { x: 168, y: 132, sl: 0.85, sr: 0.72 }, { x: 236, y: 168, sl: 0.6, sr: 0.9 }, { x: 290, y: 190, sl: 0.7, sr: 0.7 },
  ], 11);
  // deux crêtes boisées, couvertes de sapins enneigés
  function ridgeLine(base, amp, f, seed) {
    const a = new Float32Array(W);
    for (let x = 0; x < W; x++) a[x] = base + (fbm(x * f, 0.5, seed) - 0.5) * amp * 2;
    return a;
  }
  const ridgeFar = ridgeLine(236, 16, 0.012, 21);
  const ridgeNear = ridgeLine(262, 12, 0.016, 23);
  // la lisière : des sapins pointus sur chaque crête
  function treeTops(line, maxH, seed) {
    const out = Float32Array.from(line);
    const rr = rng(seed);
    let x = -4;
    while (x < W + 4) {
      const h = 3 + Math.floor(rr() * rr() * maxH), w = 1.5 + h * 0.3;
      const base = line[clamp(Math.round(x), 0, W - 1)];
      for (let k = -Math.ceil(w); k <= Math.ceil(w); k++) {
        const xx = Math.round(x + k);
        if (xx < 0 || xx >= W) continue;
        const top = base - h + Math.abs(k) * (h / w);
        if (top < out[xx]) out[xx] = Math.round(top);
      }
      x += 1.5 + rr() * 3;
    }
    return out;
  }
  const ridgeFarT = treeTops(ridgeFar, 8, 31);
  const ridgeNearT = treeTops(ridgeNear, 11, 32);

  // la colline du village et le sol du premier plan
  const hill = new Float32Array(W);
  for (let x = 0; x < W; x++) hill[x] = 318 - 10 * sm((x - 20) / 200) + (fbm(x * 0.02, 3.5, 41) - 0.5) * 10;
  const bank = new Float32Array(W);   // la crête de neige du premier plan
  for (let x = 0; x < W; x++) bank[x] = 394 + 10 * sm((150 - x) / 150) + (fbm(x * 0.03, 7.5, 43) - 0.5) * 8;

  // le village : des chalets (x gauche, pied, largeur, hauteur des murs, hauteur du toit, couleur)
  const houses = [
    { x: 40, b: 331, w: 18, h: 9, rh: 8, col: A.wallA, win: [[3, 3], [12, 3]], chim: 14 },
    { x: 66, b: 328, w: 15, h: 9, rh: 7, col: A.wallC, win: [[5, 3]], chim: 3 },
    { x: 146, b: 323, w: 16, h: 8, rh: 7, col: A.wallE, win: [[3, 3], [10, 3]], chim: 11 },
    { x: 212, b: 320, w: 18, h: 9, rh: 8, col: A.wallD, win: [[3, 3], [12, 3]], chim: 13 },
    { x: 4, b: 352, w: 28, h: 13, rh: 11, ws: 4, col: A.wallB, win: [[4, 4], [19, 4]], chim: 5 },
    { x: 92, b: 348, w: 30, h: 14, rh: 12, ws: 4, col: A.wallA, win: [[4, 4], [13, 4], [22, 4]], chim: 22, toggle: [2, 12.5, 26.4] },
    { x: 172, b: 344, w: 24, h: 12, rh: 10, ws: 4, col: A.wallC, win: [[4, 4], [16, 4]], chim: 17 },
    { x: 50, b: 372, w: 34, h: 16, rh: 13, ws: 4, col: A.wallD, win: [[5, 5], [15, 5], [25, 5]], chim: 6, toggle: [0, 21.3, 29.2] },
    { x: 214, b: 374, w: 32, h: 15, rh: 12, ws: 4, col: A.wallE, win: [[5, 5], [23, 5]], chim: 24 },
  ];
  const CHURCH = { x: 118, b: 330, w: 16, h: 12, rh: 8, sx: 120, sw: 6, sh: 22, spire: 15 };
  // de petits sapins enneigés dans le village
  const smallPines = [];
  for (const [x, b, h] of [[60, 334, 13], [88, 333, 10], [140, 333, 12], [200, 328, 15], [238, 326, 12], [26, 333, 11], [40, 356, 14], [136, 352, 12], [164, 349, 10], [252, 352, 16], [6, 372, 13], [96, 376, 17], [196, 378, 13]]) smallPines.push({ x, b, h });

  // les deux grands sapins qui encadrent l'image : des étages, chacun chargé de neige sur le dessus
  const bigPines = [
    { x: 14, top: 120, base: 480, w: 34, tiers: 13, seed: 1 },
    { x: 264, top: 218, base: 480, w: 26, tiers: 10, seed: 2 },
  ];
  // chaque étage : un triangle aplati dont les bouts de branches tombent un peu ; dessus, une étagère de neige
  for (const p of bigPines) {
    const rr = rng(p.seed * 13), span = p.base - p.top;
    p.layers = [];
    for (let k = 0; k < p.tiers; k++) {
      const a = Math.pow(k / p.tiers, 0.85), b = Math.pow((k + 1) / p.tiers, 0.85);
      p.layers.push({ y0: p.top + a * span, y1: p.top + b * span - 1, w: (3 + p.w * Math.pow(b, 0.7)) * (0.88 + 0.24 * rr()), off: (rr() - 0.5) * 2, droop: 2 + rr() * 2.5 });
    }
  }
  // renvoie, pour un point, l'étage qui le couvre et la profondeur sous sa surface (ou null)
  function pineHit(p, x, y) {
    for (let k = 0; k < p.layers.length; k++) {
      const L = p.layers[k];
      if (y < L.y0 - 1 || y > L.y1 + L.droop + 2) continue;
      const dx = x - p.x - L.off, ax = Math.abs(dx) / L.w;
      if (ax > 1.05) continue;
      const jag = (vnoise(y * 0.7, dx > 0 ? 1 : 2, p.seed + k) - 0.5) * 3 + (hash(x, y, p.seed) - 0.5) * 1.2;
      const topY = L.y0 + (L.y1 - L.y0) * ax * 0.92 + jag * 0.4;
      const botY = L.y1 + L.droop * ax * ax + jag * 0.5;
      if (y < topY || y > botY || Math.abs(dx) > L.w + jag * 0.6) continue;
      return { k, d: y - topY, under: botY - y, ax, dx, L };
    }
    return null;
  }
  function pineColor(p, x, y, h, warmK) {
    const th = h.L.y1 - h.L.y0;
    const snowDepth = th * (0.22 + 0.3 * vnoise(x * 0.3, h.k * 3, p.seed + 40)) * (0.55 + 0.45 * h.ax) + 1;
    const towardLamp = p.x > LAMP.x ? h.dx < 0 : h.dx > 0;
    const warm = towardLamp ? band(lampAir(x, y) * 0.9 + lampGround(x, y + 12) * 0.7, 4, x, y) * warmK : 0;
    const side = h.dx > 0 ? 1 : 0.8;
    if (h.d < snowDepth) {
      const sh = band(h.d / snowDepth, 3, x, y);   // la neige est plus claire en haut, bleutée vers le bas
      return lit(mix(A.snow, A.snowShade, sh * 0.8), (0.78 + 0.22 * side) * (1 - sh * 0.18), warm);
    }
    if (h.d < snowDepth + 1.2 && bay(x, y) < 0.55) return lit(A.snowShade, 0.5, warm);
    if (h.under < 1.5) return lit(A.pineDark, 0.3, warm * 0.3);
    const inner = 1 - h.ax;
    const needles = hash(x, y, p.seed) > 0.7 - h.ax * 0.3 ? A.pine : A.pineDark;
    return lit(needles, (0.62 + 0.3 * h.ax * side) * (1 - inner * 0.3), warm * 0.8);
  }

  // le sentier qui descend du village jusqu'au banc, et les traces de pas de Pixel dessus
  const PATH = [[107, 349], [116, 362], [104, 376], [108, 392], [130, 412], [150, 432], [162, 452]];
  const pathPts = [];
  for (let k = 0; k < PATH.length - 1; k++) {
    const [x0, y0] = PATH[k], [x1, y1] = PATH[k + 1], p0 = PATH[Math.max(0, k - 1)], p3 = PATH[Math.min(PATH.length - 1, k + 2)];
    for (let i = 0; i < 40; i++) {
      const u = i / 40, u2 = u * u, u3 = u2 * u;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      pathPts.push([cr(p0[0], x0, x1, p3[0]), cr(p0[1], y0, y1, p3[1])]);
    }
  }
  pathPts.push(PATH[PATH.length - 1]);
  const pathW = (y) => 1 + Math.max(0, y - 345) / 34;
  const steps = [];
  for (let i = 0, acc = 0, side = 1; i < pathPts.length - 1; i++) {
    const [x0, y0] = pathPts[i], [x1, y1] = pathPts[i + 1];
    acc += Math.hypot(x1 - x0, y1 - y0);
    const gap = 2.2 + Math.max(0, y0 - 345) / 30;
    if (acc > gap) {
      acc = 0; side = -side;
      const nx = -(y1 - y0), ny = x1 - x0, n = Math.hypot(nx, ny) || 1;
      steps.push({ x: Math.round(x0 + (nx / n) * side * 0.8), y: Math.round(y0 + (ny / n) * side * 0.4), s: 0.5 + 0.5 * sm((y0 - 345) / 100) });
    }
  }

  // la neige qui tombe : 3 plans ; chaque flocon fait un nombre entier de chutes en 30 s
  const SPAN = H + 24;
  const flakes = [[], [], [], []];
  const LAYERS = [
    { n: 560, P: 30, sway: 2, drift: -14, size: 0 },
    { n: 320, P: 15, sway: 4, drift: -22, size: 1 },
    { n: 100, P: 10, sway: 7, drift: -34, size: 2 },
    { n: 16, P: 7.5, sway: 10, drift: -46, size: 3 },
  ];
  LAYERS.forEach((L, k) => { for (let i = 0; i < L.n; i++) flakes[k].push({ x: r() * (W + 40), ph: r(), sw: 1 + Math.floor(r() * 3), sph: r() * TAU, b: 0.6 + 0.4 * r() }); });
  // la neige qui glisse d'une branche du grand sapin de droite (une fois par boucle)
  const SLIDE_T = 16.4;
  const clump = [];
  for (let i = 0; i < 90; i++) clump.push({ dx: (r() - 0.5) * 12, v: 20 + r() * 45, d: r() * 0.35, s: r() });

  // ------------------------------------------------------------- lumières chaudes
  // le cercle de lumière du lampadaire, au sol (ellipse aplatie), en anneaux tramés
  function lampGround(x, y) {
    const dx = (x - (LAMP.x - 6)) / 78, dy = (y - (LAMP.base - 3)) / 24;
    const d = Math.sqrt(dx * dx + dy * dy);
    return Math.pow(Math.max(0, 1 - d), 1.5);
  }
  const lampHead = { x: LAMP.x + 6, y: LAMP.top + 5 };
  // la lumière du lampadaire dans l'air (pour les flocons et le halo)
  function lampAir(x, y) {
    const dx = x - lampHead.x, dy = y - lampHead.y;
    const d = Math.hypot(dx, dy * 0.9);
    const halo = Math.pow(Math.max(0, 1 - d / 32), 2);
    // le cône sous la lampe
    let cone = 0;
    if (dy > 0 && y < LAMP.base + 4) {
      const half = 3 + dy * 0.62;
      cone = Math.max(0, 1 - Math.abs(dx + dy * 0.06) / half) * (1 - dy / 90);
    }
    return Math.max(halo, cone * 0.55);
  }

  // ------------------------------------------------------------- les calques fixes (calculés une fois)
  function paintBack() {
    // ciel
    for (let y = 0; y < HZ + 20; y++) for (let x = 0; x < W; x++) {
      let c = skyColor(x, y);
      const cd = cloudAt(x, y);
      if (cd > 0) {
        // dessous éclairé (rose) près du couchant, dessus plus sombre
        const under = cloudAt(x, y + 2) < cd ? 0 : 1;
        const g = Math.exp(-Math.pow((x - GLOW.x) / 140, 2));
        const q = band(Math.min(1, cd * 5), 3, x, y);
        const tone = mix(C.cloudDark, mix(C.cloudMid, C.cloudLit, g), under ? 0.4 + 0.6 * g : 0.25 * g);
        c = mix(c, tone, q * 0.75);
      }
      set(x, y, c);
    }
    // montagnes
    for (let x = 0; x < W; x++) {
      const p = peaks.peaks[peaks.owner[x]];
      for (let y = peaks.top[x]; y < HZ + 20; y++) {
        const depth = y - p.y;
        const ridgeX = p.x + depth * 0.18 + (vnoise(depth * 0.35, peaks.owner[x], 15) - 0.5) * (2 + depth * 0.1);
        const litF = x > ridgeX;
        // couloirs de rocher : des traînées presque verticales, plus nombreuses sur les pentes raides
        const rock = vnoise(x * 0.45 + depth * 0.18 * (litF ? -1 : 1), y * 0.07, 17) > 0.69 - depth * 0.0012 && depth > 6;
        const rock2 = vnoise(x * 0.9, y * 0.2, 19) > 0.8 && depth > 18;
        const glowAmt = sm(1 - (y - 140) / 120) * (0.55 + 0.45 * Math.exp(-Math.pow((x - GLOW.x) / 150, 2)));
        let c;
        if (litF) {
          const s = mix(C.peakLit2, C.peakLit, band(glowAmt, 3, x, y));
          c = rock || rock2 ? mix(C.rockLit, C.rockShade, 0.2) : mix(C.peakShade, s, 0.35 + 0.65 * glowAmt);
        } else {
          c = rock || rock2 ? C.rockShade : (bay(x, y) < 0.5 - depth * 0.004 ? C.peakShade : C.peakShade2);
        }
        // la brume monte de la vallée
        const fog = band(sm((y - 196) / 70), 4, x, y);
        set(x, y, mix(c, C.haze, fog * 0.75));
      }
    }
    // deux crêtes boisées : sapins sombres poudrés de neige
    for (const [line, top, base, snow, seed, fogK] of [[ridgeFar, ridgeFarT, C.ridgeFar, C.ridgeFarSnow, 61, 0.5], [ridgeNear, ridgeNearT, C.ridgeNear, C.ridgeNearSnow, 62, 0.28]]) {
      for (let x = 0; x < W; x++) for (let y = top[x]; y < HZ + 60; y++) {
        const n = hash(x, y, seed), tip = y - top[x] < 1.5;
        const sn = tip || (n > 0.8 && ((x + (y >> 1)) % 3 === 0)) || vnoise(x * 0.25, y * 0.6, seed) > 0.66;
        let c = sn ? snow : base;
        const fog = band(sm((y - line[x] - 6) / 26), 4, x, y);
        set(x, y, mix(c, C.haze, fog * fogK + 0.08));
      }
    }
    // la brume de la vallée, sous le viaduc
    for (let y = 270; y < 330; y++) for (let x = 0; x < W; x++) {
      const f = band(sm((y - 274) / 30) * 0.8, 4, x, y);
      blend(x, y, mix(C.haze, hex('#9a88b0'), Math.exp(-Math.pow((x - GLOW.x) / 120, 2)) * 0.4), f);
    }
    // le viaduc : un tablier enneigé sur des arches de pierre
    const SPANW = 30, SPRING = DECK + 13;
    for (let y = DECK; y < 330; y++) for (let x = 0; x < W; x++) {
      const c0 = ((x + 9) % SPANW + SPANW) % SPANW, cx = c0 - SPANW / 2;
      const half = SPANW / 2 - 3;
      const open = y > DECK + 3 && (y > SPRING || (cx * cx) / (half * half) + ((y - SPRING) * (y - SPRING)) / ((SPRING - DECK - 4) * (SPRING - DECK - 4)) < 1) && Math.abs(cx) < half;
      if (open) continue;
      let c = y === DECK ? A.snow : (y === DECK + 1 ? mix(A.snow, C.stone, 0.4) : ((Math.floor(y / 2) + (x >> 1)) % 7 === 0 ? C.stoneLit : C.stone));
      if (y === DECK) c = lit(A.snow, 0.95, 0);
      const fog = band(sm((y - DECK - 4) / 30), 4, x, y);
      set(x, y, mix(c, C.haze, fog * 0.8 + 0.12));
    }
  }

  function snowGround(x, y, nearK) {
    // la neige au sol : de petites congères (champ de hauteur), ombrées en 3 tons
    const h = (s) => fbm(x * 0.05 * s, y * 0.16 * s, 71);
    const sl = h(1) - fbm((x + 1) * 0.05, (y + 1.5) * 0.16, 71);
    const tone = band(clamp(0.55 + sl * 9, 0, 1), 3, x, y);
    return mix(A.snowShade, A.snow, tone * (0.6 + 0.4 * nearK) + 0.4 * (1 - nearK));
  }

  function paintGround() {
    for (let x = 0; x < W; x++) for (let y = Math.round(hill[x]); y < H; y++) {
      const front = y >= bank[x];
      let c = snowGround(x, y, front ? 1 : 0.4);
      let amb = front ? 0.95 - 0.25 * sm((y - 400) / 80) : 0.92 + 0.06 * sm((330 - y) / 20);
      // la crête du premier plan prend la lumière du ciel ; juste dessous, son ombre douce
      if (front && y - bank[x] < 1.5) c = A.snow, amb = 1.08;
      else if (!front && bank[x] - y < 6) amb -= 0.12 * band(1 - (bank[x] - y) / 6, 2, x, y);
      const warm = band(lampGround(x, y), 6, x, y) * 1.0;
      set(x, y, lit(c, amb, warm));
    }
    // le sentier : de la neige tassée, un peu creusée (plus sombre au milieu, bord éclairé)
    const pd = new Float32Array(W * H).fill(99);
    for (const [px, py] of pathPts) for (let y = Math.floor(py - 6); y <= py + 6; y++) for (let x = Math.floor(px - 8); x <= px + 8; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.hypot(x - px, (y - py) * 1.6) / pathW(y);
      if (d < pd[y * W + x]) pd[y * W + x] = d;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = pd[y * W + x];
      if (d > 1.6) continue;
      const warm = band(lampGround(x, y), 6, x, y);
      if (d < 1) set(x, y, lit(mix(A.snowShade, A.dent, 0.25 + 0.2 * bay(x, y)), 0.85, warm * 0.9));
      else if (bay(x, y) < 0.6) set(x, y, lit(A.snow, 1.05, warm));
    }
    // les traces de pas
    for (const s of steps) {
      for (const [ox, oy, k] of [[0, 0, 1], [1, 0, 0.7], [0, -1, -0.4]]) {
        const x = s.x + ox, y = s.y + oy;
        if (k > 0) blend(x, y, lit(A.dent, 0.78, band(lampGround(x, y), 5, x, y) * 0.5), 0.75 * s.s * k);
        else blend(x, y, lit(A.snow, 1.1, 0), 0.6 * s.s);
      }
    }
  }

  function drawPineSmall(p, amb) {
    for (let y = p.b - p.h; y < p.b; y++) {
      const u = (y - (p.b - p.h)) / p.h, tier = Math.floor(u * 4), f = u * 4 - tier;
      const hw = (0.5 + u * p.h * 0.33) * (0.5 + 0.5 * f) + 0.3;
      for (let x = Math.round(p.x - hw); x <= Math.round(p.x + hw); x++) {
        const snowy = f < 0.38 || (hash(x, y, 5) > 0.7 && f < 0.6);
        set(x, y, snowy ? lit(A.snow, amb * (x > p.x ? 1 : 0.82), 0) : lit(x > p.x ? A.pine : A.pineDark, amb, 0));
      }
    }
    set(p.x, p.b, lit(A.trunk, amb * 0.7, 0));
  }

  function drawHouse(h) {
    const top = h.b - h.h;
    // murs
    for (let y = top; y < h.b; y++) for (let x = h.x; x <= h.x + h.w; x++) {
      const beam = y === top || (x - h.x) % 7 === 0 || x === h.x + h.w;
      const plank = (y - top) % 2 === 0 && bay(x, y) < 0.3;
      set(x, y, lit(beam ? A.beam : plank ? mix(h.col, A.beam, 0.3) : h.col, x > h.x + h.w * 0.6 ? 0.62 : 0.78, 0));
    }
    // toit à deux pans vu de face (pignon) ; la neige l'épaissit et déborde
    const cx = h.x + h.w / 2, over = 2;
    for (let y = top - h.rh - 2; y <= top; y++) {
      const v = (y - (top - h.rh)) / h.rh;
      const hw = (h.w / 2 + over) * clamp(v, 0, 1);
      for (let x = Math.round(cx - hw - 1); x <= Math.round(cx + hw + 1); x++) {
        const dx = Math.abs(x - cx);
        const inside = dx <= hw;
        const cap = dx <= hw + 1.2 && y >= top - h.rh - 2 + (dx / (h.w / 2 + over)) * h.rh * 0.98 - 1.2;
        if (!inside && !cap) continue;
        if (y === top && inside) { set(x, y, A.roofEdge.map((v) => v * 0.6)); continue; }
        const side = x >= cx ? 1.05 : 0.86;
        set(x, y, lit(dx > hw - 0.5 || y < top - 1 ? A.snow : A.snowShade, side, 0));
      }
      // stalactites de neige sous le bord du toit
    }
    for (let x = h.x - over; x <= h.x + h.w + over; x++) if (hash(x, h.b, 9) > 0.55) set(x, top + 1, lit(A.snow, 0.8, 0));
    // cheminée
    const chx = h.x + h.chim, chy = top - Math.round(h.rh * (1 - Math.abs(chx - cx) / (h.w / 2 + over))) - 3;
    for (let y = chy; y < chy + 4; y++) for (let x = chx; x < chx + 2; x++) set(x, y, lit(A.chimney, 0.7, 0));
    set(chx, chy - 1, lit(A.snow, 1, 0)); set(chx + 1, chy - 1, lit(A.snow, 1, 0));
    h.chimTop = { x: chx + 1, y: chy - 2 };
    // le seuil enneigé devant la maison
    for (let x = h.x - 1; x <= h.x + h.w + 1; x++) set(x, h.b, lit(A.snow, 0.95, 0));
  }

  function drawChurch() {
    const c = CHURCH, top = c.b - c.h;
    for (let y = top; y < c.b; y++) for (let x = c.x; x <= c.x + c.w; x++) set(x, y, lit(A.wallC, x > c.x + c.w * 0.5 ? 0.66 : 0.82, 0));
    for (let y = top - c.rh; y <= top; y++) {
      const hw = (c.w / 2 + 1) * (y - (top - c.rh)) / c.rh;
      for (let x = Math.round(c.x + c.w / 2 - hw); x <= Math.round(c.x + c.w / 2 + hw); x++) set(x, y, lit(A.snow, x > c.x + c.w / 2 ? 1 : 0.84, 0));
    }
    // le clocher
    const st = c.b - c.h - c.sh;
    for (let y = st; y < c.b - c.h + 1; y++) for (let x = c.sx; x < c.sx + c.sw; x++) set(x, y, lit(A.wallC, x >= c.sx + 3 ? 0.66 : 0.82, 0));
    for (let y = st - c.spire; y < st; y++) {
      const hw = ((y - (st - c.spire)) / c.spire) * (c.sw / 2 + 0.5);
      for (let x = Math.round(c.sx + c.sw / 2 - hw - 0.5); x <= Math.round(c.sx + c.sw / 2 + hw - 0.5); x++) set(x, y, lit(x >= c.sx + c.sw / 2 ? A.snow : A.snowShade, 0.95, 0));
    }
    c.bell = { x: c.sx + 2, y: st + 4 };
    // une porte et deux fenêtres hautes, éclairées
    c.wins = [[c.x + 4, top + 3], [c.x + 11, top + 3]];
    for (let y = top + 6; y < c.b; y++) for (let x = c.x + 7; x <= c.x + 9; x++) set(x, y, lit(A.beam, 0.7, 0));
    // la neige au bord du toit et au pied
    for (let x = c.x - 1; x <= c.x + c.w + 1; x++) { set(x, top, lit(A.snow, 0.9, 0)); set(x, c.b, lit(A.snow, 0.95, 0)); }
  }

  function paintVillage() {
    // de l'arrière vers l'avant
    const items = [...houses.map((h) => ({ y: h.b, f: () => drawHouse(h) })), { y: CHURCH.b, f: drawChurch }, ...smallPines.map((p) => ({ y: p.b + 0.5, f: () => drawPineSmall(p, 0.85) }))];
    items.sort((a, b) => a.y - b.y).forEach((it) => it.f());
  }

  // une clôture de bois enneigée qui suit la crête du premier plan, et le dossier du banc
  function paintFence() {
    for (let px = 2; px < 92; px += 10) {
      const base = Math.round(bank[px] + 6), top = base - 9;
      for (let y = top; y <= base; y++) { set(px, y, lit(A.beam, 0.75, 0)); set(px + 1, y, lit(A.beam, 0.45, 0)); }
      set(px, top - 1, lit(A.snow, 1.05, 0)); set(px + 1, top - 1, lit(A.snow, 0.95, 0));
      if (px + 10 < 92) {
        const base2 = Math.round(bank[px + 10] + 6);
        for (let k = 2; k < 10; k++) for (const ry of [3, 7]) {
          const y = Math.round(base - ry + ((base2 - base) * k) / 10);
          set(px + k, y, lit(A.beam, 0.62, 0));
          if (ry === 7) set(px + k, y - 1, lit(A.snow, 0.98, 0)); else if (hash(px + k, y, 3) > 0.5) set(px + k, y - 1, lit(A.snow, 0.9, 0));
        }
      }
    }
    // le dossier du banc (le siège est dessiné après Pixel, qui est assis dessus)
    const B = BENCH;
    for (const x of [B.x0 + 1, B.x1 - 1]) for (let y = B.seat - 10; y < B.seat; y++) set(x, y, lit(A.beam, 0.6, band(lampGround(x, y + 14), 4, x, y) * 0.7));
    for (const ry of [9, 6]) for (let x = B.x0; x <= B.x1; x++) {
      const y = B.seat - ry, w = band(lampGround(x, y + 14), 4, x, y) * 0.8;
      set(x, y, lit(A.wallA, 0.62, w));
      if (ry === 9) set(x, y - 1, lit(A.snow, 0.95, w * 0.8));
    }
  }
  function drawSeat(t) {
    const B = BENCH;
    for (let x = B.x0 - 1; x <= B.x1 + 1; x++) {
      const w = band(lampGround(x, B.seat + 12), 4, x, B.seat) * 0.85;
      const under = x >= DOG_X + 2 && x <= DOG_X + 13;   // pas de neige là où Pixel est assis
      set(x, B.seat - 1, under ? lit(A.wallA, 0.7, w) : lit(A.snow, 1.0, w * 0.8));
      set(x, B.seat, lit(A.wallA, 0.7, w)); set(x, B.seat + 1, lit(A.beam, 0.5, w * 0.6));
    }
    for (const x of [B.x0 + 1, B.x1 - 1]) for (let y = B.seat + 2; y < B.seat + 8; y++) set(x, y, lit(A.beam, 0.5, 0.3));
    for (let x = B.x0 - 2; x <= B.x1 + 2; x++) blend(x, B.seat + 8, lit(A.dent, 0.6, 0.3), 0.5);
  }

  function paintLampPost() {
    for (let y = LAMP.top; y <= LAMP.base; y++) {
      set(LAMP.x, y, lit(A.post, 0.7, 0.3));
      if (y > LAMP.base - 5 || y < LAMP.top + 3) set(LAMP.x + 1, y, lit(A.post, 0.5, 0.2));
    }
    // le bras et la lanterne
    for (let x = LAMP.x; x <= LAMP.x + 6; x++) set(x, LAMP.top, lit(A.post, 0.8, 0.4));
    set(LAMP.x + 6, LAMP.top + 1, lit(A.post, 0.8, 0.4));
    for (let x = LAMP.x + 4; x <= LAMP.x + 8; x++) set(x, LAMP.top + 2, lit(A.post, 0.8, 0.4));
    for (let x = LAMP.x + 5; x <= LAMP.x + 7; x++) set(x, LAMP.top + 1, lit(A.snow, 1.0, 0.2));   // neige sur le chapeau
    // un peu de neige sur le pied
    for (let x = LAMP.x - 2; x <= LAMP.x + 3; x++) set(x, LAMP.base, lit(A.snow, 1, 0.6));
  }

  function paintBigPines() {
    for (const p of bigPines) for (let y = Math.max(0, p.top - 4); y < H; y++) for (let x = Math.max(0, Math.floor(p.x - p.w - 8)); x <= Math.min(W - 1, p.x + p.w + 8); x++) {
      const h = pineHit(p, x, y);
      if (h) set(x, y, pineColor(p, x, y, h, 0.7));
      else if (Math.abs(x - p.x) < 1.5 && y > p.top + 20) set(x, y, lit(A.trunk, 0.3, 0));
    }
  }

  // calques mémorisés : le fond, le milieu (avec masque), les grands sapins (avec masque)
  let BACK = null, MID = null, MIDM = null, PINES = null, PINEM = null;
  function snapshot() { return Float32Array.from(img); }
  function paintMask(fn) {
    img.fill(-1);
    fn();
    const m = new Uint8Array(W * H), c = snapshot();
    for (let i = 0; i < W * H; i++) m[i] = c[i * 3] >= 0 ? 1 : 0;
    return [c, m];
  }
  function prepare() {
    if (BACK) return;
    img.fill(0); paintBack(); BACK = snapshot();
    [MID, MIDM] = paintMask(() => { paintGround(); paintVillage(); paintFence(); paintLampPost(); });
    [PINES, PINEM] = paintMask(paintBigPines);
  }
  function composite(src, mask) { for (let i = 0; i < W * H; i++) if (mask[i]) { img[i * 3] = src[i * 3]; img[i * 3 + 1] = src[i * 3 + 1]; img[i * 3 + 2] = src[i * 3 + 2]; } }

  // ------------------------------------------------------------- ce qui bouge
  function drawStars(t) {
    for (const s of stars) {
      if (s.y >= peaks.top[s.x] - 1) continue;
      if (cloudAt(s.x, s.y) > -0.02) continue;
      const tw = 0.55 + 0.45 * osc(t, s.n * 3, s.ph);
      const col = s.blue ? C.starBlue : C.star, a = s.b * (0.4 + 0.6 * tw);
      blend(s.x, s.y, col, Math.min(1, a * 1.1));
      if (s.big) { const a2 = a * 0.4 * tw; blend(s.x + 1, s.y, col, a2); blend(s.x - 1, s.y, col, a2); blend(s.x, s.y + 1, col, a2); blend(s.x, s.y - 1, col, a2); }
    }
  }

  // le train : il traverse le viaduc de droite à gauche entre 4 s et 26 s
  const TRAIN = { t0: 4, t1: 26, x0: 285, x1: -150, cars: 6, car: 21, gap: 2 };
  function trainX(t) { return TRAIN.x0 + (TRAIN.x1 - TRAIN.x0) * ((t - TRAIN.t0) / (TRAIN.t1 - TRAIN.t0)); }
  function drawTrain(t) {
    if (t < TRAIN.t0 || t > TRAIN.t1) return;
    const hx = Math.round(trainX(t));
    const fogK = 0.12;
    for (let k = 0; k < TRAIN.cars; k++) {
      const x0 = hx + k * (TRAIN.car + TRAIN.gap), x1 = x0 + TRAIN.car;
      for (let x = x0; x < x1; x++) for (let y = DECK - 7; y < DECK; y++) {
        let c = C.train;
        const nose = k === 0 && x - x0 < 3 && y - (DECK - 7) < 3 - (x - x0);
        if (nose) continue;
        if (y === DECK - 7) c = C.trainRoof;
        if (y === DECK - 7 && hash(x, 0, 3) > 0.4) c = mix(A.snow, C.trainRoof, 0.3);   // de la neige sur le toit
        const wy = y === DECK - 5 || y === DECK - 4;
        const wx = (x - x0) % 3 !== 0 && x - x0 > 2 && x1 - x > 2;
        if (wy && wx && !(k === 0 && x - x0 < 8)) {
          const off = hash(k, Math.floor((x - x0) / 3), 7) < 0.12;
          if (!off) c = (y === DECK - 5 ? C.winHot : C.win);
        }
        set(x, y, mix(c, C.haze, fogK));
      }
      // la lumière des fenêtres sur la neige du tablier
      for (let x = x0 + 2; x < x1 - 2; x++) if (bay(x, DECK) < 0.6) blend(x, DECK, C.win, 0.55);
      // le lien entre les voitures
      if (k < TRAIN.cars - 1) set(x1, DECK - 3, C.train), set(x1 + 1, DECK - 3, C.train);
    }
    // le phare et son faisceau devant le train (dans la neige qui tombe)
    blend(hx, DECK - 3, C.winHot, 1);
    for (let d = 1; d < 40; d++) for (let dy = -Math.floor(d / 7); dy <= Math.floor(d / 7); dy++) {
      const x = hx - d, y = DECK - 3 + dy;
      const a = (1 - d / 40) * 0.42 * (1 - Math.abs(dy) / (d / 7 + 1));
      if (band(a, 4, x, y) > 0) add(x, y, C.warm, band(a, 4, x, y) * 0.7);
    }
  }

  function drawWindows(t) {
    for (const h of houses) {
      const top = h.b - h.h;
      h.win.forEach(([wx, wy], i) => {
        let on = 1;
        if (h.toggle && h.toggle[0] === i) {
          // une lumière qui s'éteint, puis se rallume plus tard dans la boucle
          const [, off, back] = h.toggle;
          on = t > off && t < back ? 0 : 1;
        }
        const flick = 0.92 + 0.08 * osc(t, 7 + i * 3, wx);
        const ws = h.ws || 3;
        for (let y = top + wy; y < top + wy + ws; y++) for (let x = h.x + wx; x < h.x + wx + ws; x++) {
          const cross = ws === 3 ? (x === h.x + wx + 1 || y === top + wy + 1) : false;
          const c = on ? (cross ? mix(C.win, A.beam, 0.45) : mix(C.win, C.winHot, (y === top + wy) ? 0.5 : 0)) : lit(A.beam, 0.55, 0);
          set(x, y, on ? c.map((v) => v * flick) : c);
        }
        // un halo chaud sur le mur autour de la fenêtre
        if (on) for (let y = top + wy - 2; y < top + wy + (h.ws || 3) + 2; y++) for (let x = h.x + wx - 2; x < h.x + wx + (h.ws || 3) + 2; x++) {
          if (y < top || y >= h.b || x <= h.x || x >= h.x + h.w) continue;
          const inWin = y >= top + wy && y < top + wy + (h.ws || 3) && x >= h.x + wx && x < h.x + wx + (h.ws || 3);
          if (!inWin && bay(x, y) < 0.5) add(x, y, C.warm, 0.12);
        }
        // la lumière de la fenêtre sur la neige devant la maison
        const ws2 = h.ws || 3, R = ws2 === 3 ? 1 : 1.6;
        if (on) for (let y = h.b; y < h.b + 6; y++) for (let x = h.x + wx - 4; x < h.x + wx + 8; x++) {
          const d = Math.hypot((x - (h.x + wx + ws2 / 2)) / (3.5 * R), (y - h.b - 0.5) / (2.2 * R));
          const q = band(Math.max(0, 1 - d) * 0.9, 3, x, y);
          if (q > 0 && MIDM[y * W + x] && y < H) add(x, y, C.warm, q * 0.35);
        }
      });
    }
    // la petite fenêtre ronde du clocher
    const b = CHURCH.bell;
    set(b.x, b.y, C.win); set(b.x + 1, b.y, C.win);
    for (const [x, y] of CHURCH.wins) for (let k = 0; k < 4; k++) { set(x, y + k, k ? C.win : C.winHot); set(x + 1, y + k, k ? mix(C.win, A.beam, 0.3) : C.win); }
  }

  function drawSmoke(t) {
    // la fumée des cheminées part doucement vers la gauche (même vent que la neige)
    for (const h of houses) {
      const P = 10;
      for (let k = 0; k < 9; k++) {
        const u = ((t / P + k / 9 + h.x * 0.013) % 1 + 1) % 1;
        const y = h.chimTop.y - u * 30, x = h.chimTop.x - u * u * 22 + osc(t, 3, k + h.x) * 1.5 * u;
        const rad = 0.8 + u * 3.5, a = Math.pow(1 - u, 1.4) * sm(u * 6) * 0.5;
        for (let yy = Math.floor(y - rad); yy <= y + rad; yy++) for (let xx = Math.floor(x - rad); xx <= x + rad; xx++) {
          const d = Math.hypot(xx - x, yy - y) / rad;
          if (d < 1 && bay(xx, yy) < a * (1 - d * d) * 1.5) blend(xx, yy, C.smoke, 0.35);
        }
      }
    }
  }

  function drawLampLight(t) {
    // la lanterne et le halo dans l'air, en anneaux tramés
    for (let y = lampHead.y - 28; y < LAMP.base + 4; y++) for (let x = lampHead.x - 50; x < lampHead.x + 50; x++) {
      const q = band(lampAir(x, y) * 0.75, 4, x, y);
      if (q > 0) add(x, y, C.warm, q * 0.3);
    }
    for (let x = lampHead.x - 1; x <= lampHead.x + 1; x++) for (let y = lampHead.y - 2; y <= lampHead.y; y++) set(x, y, C.winHot);
    set(lampHead.x, lampHead.y + 1, C.win);
  }

  // Pixel : assis dans la neige, sous le lampadaire ; il cligne des yeux, remue la queue, respire
  const DOG = root.PIXEL_DOG;
  function drawDog(t) {
    const blinkPh = (t % 5) / 5, blink = (blinkPh > 0.6 && blinkPh < 0.625) || (t % 15 > 9.3 && t % 15 < 9.42);
    const wag = (t % 7.5) < 1.4 ? (Math.floor(t * 8) % 2) : 0;
    const breathe = osc(t, 10) > 0.6 ? 1 : 0;
    // il lève la tête vers le train quand il passe devant lui
    const look = t > 11 && t < 19 ? 1 : 0;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
      let ch = DOG.rows[j][i];
      if (wag && j === 7 && i < 2) ch = '.';
      if (wag && j === 6 && i === 1) ch = 'c';
      if (wag && j === 6 && i === 0) ch = 'a';
      if (ch === '.') continue;
      if (blink && (ch === 'e' || ch === 'f')) ch = 'd';
      const x = DOG_X + i, y = DOG_Y + j - (breathe && j < 8 && i > 8 ? 1 : 0) - (look && j < 6 && i > 8 ? 1 : 0);
      const alb = hex(DOG.pal[ch]);
      if (ch === 'f' || ch === 'e') { set(x, y, alb); continue; }
      const right = i === 15 || DOG.rows[j][i + 1] === '.' || DOG.rows[j][i + 1] === 'a';
      const topEdge = j === 0 || DOG.rows[j - 1][i] === '.';
      set(x, y, lit(alb, 0.85, (right ? 0.62 : 0.42) + (topEdge ? 0.1 : 0)));
      // un peu de neige posée sur son dos et sa tête
      if (topEdge && ch !== 'a' && hash(i, j, 4) > 0.45) set(x, y, lit(A.snow, 0.9, 0.5));
    }
    if (!blink) add(DOG_X + 13, DOG_Y + 5 - look, [0.2, 0.9, 1], 0.25);
    // son ombre, vers la gauche (la lampe est à droite)
  }

  function drawFlakes(t, k) {
    const L = LAYERS[k];
    for (const f of flakes[k]) {
      const u = ((t / L.P + f.ph) % 1 + 1) % 1;
      const y = -12 + u * SPAN;
      const x = ((f.x + u * L.drift + L.sway * osc(t, f.sw * (DUR / L.P), f.sph)) % (W + 40) + (W + 40)) % (W + 40) - 20;
      const xi = Math.round(x), yi = Math.round(y);
      const la = lampAir(xi, yi);
      const col = la > 0.05 ? mix(C.flake, C.winHot, Math.min(1, la * 1.4)) : (k === 0 ? C.flakeFar : C.flake);
      const a = (k === 0 ? 0.5 : k === 1 ? 0.8 : 0.95) * f.b + la * 0.4;
      if (L.size < 2) blend(xi, yi, col, Math.min(1, a));
      else if (L.size === 3) {
        // les flocons tout près de l'objectif : plus gros, un peu flous
        for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
          const e = Math.abs(dx - 0.5) + Math.abs(dy - 0.5);
          if (e > 2.5) continue;
          blend(xi + dx, yi + dy, col, Math.min(1, a * (e < 1.5 ? 0.85 : 0.4)));
        }
      } else {
        blend(xi, yi, col, Math.min(1, a)); blend(xi + 1, yi, col, a * 0.85); blend(xi, yi + 1, col, a * 0.85); blend(xi + 1, yi + 1, col, a * 0.6);
      }
    }
  }

  function drawSlide(t) {
    // une plaque de neige glisse d'une branche du sapin de droite et tombe en poudre
    const dt = t - SLIDE_T;
    if (dt < 0 || dt > 2.2) return;
    const bx = 248, by = 352;
    for (const c of clump) {
      const tt = dt - c.d; if (tt < 0) continue;
      const y = by + c.v * tt + 26 * tt * tt, x = bx + c.dx * (0.4 + tt) - 6 * tt;
      if (y > 470) continue;
      const a = Math.max(0, 1 - tt / 1.9) * (0.6 + 0.4 * c.s);
      blend(Math.round(x), Math.round(y), lit(A.snow, 1, band(lampAir(x, y), 3, x | 0, y | 0) * 0.5), a);
    }
  }

  // des paillettes : la neige du premier plan scintille dans la lumière de la lampe
  const glints = [];
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(120 + r() * 150), y = Math.floor(430 + r() * 48);
    glints.push({ x, y, n: 2 + Math.floor(r() * 6), ph: r() * TAU });
  }
  function drawGlints(t) {
    for (const g of glints) {
      const L = lampGround(g.x, g.y);
      if (L < 0.08 || !MIDM[g.y * W + g.x]) continue;
      const s = osc(t, g.n * 5, g.ph);
      if (s > 0.86) set(g.x, g.y, C.winHot);
    }
  }

  function render(t, out) {
    t = ((t % DUR) + DUR) % DUR;
    prepare();
    img.set(BACK);
    drawStars(t);
    drawTrain(t);
    drawFlakes(t, 0);
    composite(MID, MIDM);
    drawWindows(t);
    drawSmoke(t);
    drawGlints(t);
    drawDog(t);
    drawSeat(t);
    drawLampLight(t);
    drawFlakes(t, 1);
    composite(PINES, PINEM);
    drawSlide(t);
    drawFlakes(t, 2);
    drawFlakes(t, 3);
    // étalonnage léger + vignette, puis 8 bits
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3, o = (y * W + x) * 4;
      const vx = (x / W - 0.5) * 1.1, vy = (y / H - 0.47) * 0.9;
      const v = 1 - 0.32 * sm((vx * vx + vy * vy - 0.12) / 0.3);
      for (let c = 0; c < 3; c++) {
        const lin = Math.max(0, img[i + c] * v);
        out[o + c] = Math.round(255 * Math.min(1, (lin / (1 + lin * 0.18)) * 1.1));
      }
      out[o + 3] = 255;
    }
    return out;
  }

  const api = { W, H, DUR, render };
  root.SNOWFALL = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
