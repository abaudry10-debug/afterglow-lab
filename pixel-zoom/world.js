// « Zoom into 1 pixel » : la scène du clip, calculée pixel par pixel par UNE fonction, pixel(x, y, t) → 0xRRGGBB.
// La page l'appelle pour chacun des 108 × 192 = 20 736 pixels de chaque image : aucun fichier image, aucun dessin
// fait autrement. La luciole visée par le clip est l'un de ces pixels ; sa couleur vient de la ligne
// `if (firefly(x, y, t)) return 0xFFDC00;`, que le clip montre telle quelle (la page lit ce fichier).
// Tout boucle sur 24 s : chaque mouvement a une période qui divise 24 s.
// Utilisé tel quel par la page (window.PZ_WORLD) et par Node (le son).
(function (root) {
  const W = 108, H = 192, HORIZON = 74, LOOP = 24;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // bruit lisse à une dimension (pour les nuages, les rochers, les îles)
  const noise1 = (x, k) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return hash(i, 0, k) * (1 - s) + hash(i + 1, 0, k) * s; };
  // tramage ordonné 4 × 4 (le dégradé en pixels)
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const rgb = (c) => (Math.round(clamp(c[0], 0, 255)) << 16) | (Math.round(clamp(c[1], 0, 255)) << 8) | Math.round(clamp(c[2], 0, 255));
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const wave = (t, period, ph = 0) => Math.sin(TAU * (t / period + ph)); // period divise 24 s

  // ---------- le ciel ----------
  // du haut (nuit) jusqu'à l'horizon (le soleil), en paliers tramés
  const SKY = ['#0a0a24', '#141640', '#24195a', '#3c1f6c', '#5e2675', '#8a2f78', '#b83c74', '#e0566a', '#f57a5c', '#ffa458', '#ffc870'].map((h) => hex(parseInt(h.slice(1), 16)));
  const SUN = { x: 76, y: 76, r: 14 };
  const skyAt = (x, y, warm = 0) => {
    const d = Math.hypot(x + 0.5 - SUN.x, y + 0.5 - SUN.y);
    let p = (clamp(y / HORIZON) ** 2.1) * (SKY.length - 1) + 2.6 * Math.exp(-d / 12) + warm;
    p = clamp(p, 0, SKY.length - 1.001);
    const i = Math.floor(p), f = clamp((p - i - 0.5) * 2.2 + 0.5);
    return f > bayer(x, y) ? SKY[i + 1] : SKY[i];
  };
  // les nuages : de longues bandes, sombres dessus, éclairées par-dessous (plus dorées près du soleil)
  const CLOUDS = [
    { y: 22, x0: 2, x1: 50, th: 3.0, k: 1 },
    { y: 33, x0: 54, x1: 110, th: 3.6, k: 2 },
    { y: 45, x0: -6, x1: 44, th: 3.8, k: 3 },
    { y: 55, x0: 44, x1: 104, th: 2.8, k: 4 },
    { y: 64, x0: 0, x1: 58, th: 1.9, k: 5 },
  ];
  const C_TOP = hex(0x3a2160), C_MID = hex(0x7c3474), C_LOW = hex(0xd05a78), C_LIT = hex(0xffb07a), C_GOLD = hex(0xffd690);
  // la hauteur du dessus d'un nuage : 3 à 4 bosses (gaussiennes) sur un profil effilé
  const PUFFS = CLOUDS.map((c) => Array.from({ length: 4 }, (_, i) => ({ p: 0.12 + 0.76 * hash(i, 1, c.k * 13), w: 0.07 + 0.09 * hash(i, 2, c.k * 13), h: 0.45 + 0.55 * hash(i, 3, c.k * 13) })));
  function cloud(x, y) {
    for (let j = 0; j < CLOUDS.length; j++) {
      const c = CLOUDS[j];
      if (x < c.x0 || x > c.x1 || y < c.y - 7 || y > c.y + 3) continue;
      const u = (x - c.x0) / (c.x1 - c.x0), taper = Math.sin(Math.PI * u) ** 0.5;
      let bump = 0;
      for (const q of PUFFS[j]) bump = Math.max(bump, q.h * Math.exp(-(((u - q.p) / q.w) ** 2)));
      const up = Math.round(c.th * taper * (0.25 + 0.95 * bump + 0.25 * noise1(x / 3, c.k * 7)));
      const down = Math.round(c.th * 0.3 * taper + 0.2);
      const dy = y - c.y;
      if (dy < -up || dy > down || up + down < 1) continue;
      const near = Math.exp(-Math.abs(x - SUN.x) / 30) * (0.4 + 0.6 * y / HORIZON);
      if (dy === down) return mix(C_LIT, C_GOLD, near);
      if (dy === down - 1) return mix(C_LOW, C_LIT, 0.3 + 0.5 * near);
      if (dy === -up && up >= 2) return mix(C_TOP, C_MID, 0.5 * near);
      const k = (dy + up) / (up + down);
      return mix(C_TOP, mix(C_MID, C_LOW, near), clamp(0.35 + k * 0.9));
    }
    return null;
  }
  // les îles au loin, sur l'horizon
  const ISLE = hex(0x2a1638), ISLE_FAR = hex(0x4a2352), ISLE_RIM = hex(0xff9a72), ISLE_TOP = hex(0xa44a72);
  function isle(x, y) {
    if (y >= HORIZON) return null;
    if (x >= 86) {
      const h = Math.round((3 + 3.5 * noise1(x / 5, 31)) * smooth((x - 86) / 7));
      if (y >= HORIZON - h) return x <= 87 ? ISLE_RIM : y === HORIZON - h ? ISLE_TOP : ISLE;
    }
    if (x <= 28) {
      const h = Math.round((5 + 4 * noise1(x / 7, 37)) * smooth((28 - x) / 10));
      if (y >= HORIZON - h) return y === HORIZON - h && x > 20 ? ISLE_TOP : ISLE_FAR;
    }
    return null;
  }
  const BIG_STARS = [[14, 8, 4, 0.1], [63, 15, 6, 0.5], [93, 6, 3, 0.8], [38, 31, 4, 0.3]];
  const STAR = hex(0xe8ecff), BIRD = hex(0x2a1430);
  // deux oiseaux qui traversent le ciel en 24 s (de -6 à 114 : ils sortent et rentrent hors de l'image)
  const BIRDS = [{ y: 52, off: 0.0, fl: 0.25 }, { y: 49, off: 0.06, fl: 0.4 }, { y: 55, off: 0.1, fl: 0 }];
  function bird(x, y, t) {
    for (const b of BIRDS) {
      const bx = Math.round(-6 + 120 * ((t / LOOP + b.off) % 1)), by = b.y + Math.round(wave(t, 4, b.off));
      const up = wave(t, 0.5, b.fl) > 0; // les ailes : levées ou baissées (4 battements par seconde... 2)
      const dx = x - bx, dy = y - by;
      if (dy === 0 && dx === 0) return true;
      if (up ? dy === -1 && (dx === -1 || dx === 1) : dy === 0 && (dx === -1 || dx === 1)) return true;
      if (up && dy === -2 && (dx === -2 || dx === 2)) return true;
      if (!up && dy === 1 && (dx === -2 || dx === 2)) return true;
    }
    return false;
  }
  function sky(x, y, t) {
    if (y > 40 && y < 62 && bird(x, y, t)) return lit(BIRD, x, y, t);
    const d = Math.hypot(x + 0.5 - SUN.x, y + 0.5 - SUN.y);
    // le soleil, à moitié couché ; deux fines bandes dans le bas
    if (d < SUN.r) {
      const v = clamp((y - (SUN.y - SUN.r)) / SUN.r);
      if (y === 68 || y === 71) return lit(skyAt(x, y, 1.2), x, y, t);
      return lit(v < 0.35 ? hex(0xfff4c0) : v < 0.7 ? hex(0xffd878) : hex(0xffae58), x, y, t);
    }
    const i = isle(x, y);
    if (i) return lit(i, x, y, t);
    const c = cloud(x, y);
    if (c) return lit(c, x, y, t);
    // les rayons du soleil : des secteurs un peu plus chauds, de plus en plus faibles en s'éloignant
    const ang = Math.atan2(y + 0.5 - SUN.y, x + 0.5 - SUN.x), ray = (Math.floor((ang / Math.PI) * 14 + 0.5) & 1) === 0;
    let s = skyAt(x, y, ray && y < HORIZON - 1 ? 0.9 * Math.exp(-d / 26) : 0);
    if (d < SUN.r + 2.2) s = mix(s, hex(0xffe0a0), 0.45);
    // les étoiles, en haut ; elles scintillent
    if (y < 50 && hash(x, y, 9) < 0.035 * (1 - y / 50) ** 1.4) {
      const P = [2, 3, 4, 6][Math.floor(hash(x, y, 10) * 4)];
      s = mix(s, STAR, 0.35 + 0.65 * (0.5 + 0.5 * wave(t, P, hash(x, y, 11))));
    }
    // les grandes étoiles : une croix qui pulse
    for (const [sx, sy, P, ph] of BIG_STARS) {
      const dx = Math.abs(x - sx), dy = Math.abs(y - sy);
      if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) s = mix(s, STAR, 0.25 + 0.3 * (0.5 + 0.5 * wave(t, P, ph)));
      if (dx === 0 && dy === 0) s = STAR;
    }
    return lit(s, x, y, t);
  }

  // ---------- la mer ----------
  const GLINT = hex(0xffe08a), GLINT2 = hex(0xff9c5a), FOAM = hex(0xcdbbf0);
  function sea(x, y, t) {
    const q = (y - HORIZON) / (H - HORIZON);
    // le reflet du ciel, assombri et bleui
    const ym = Math.max(0, Math.round(HORIZON - 1 - (y - HORIZON) * 0.55));
    let c = skyAt(x, ym, -0.6);
    c = [c[0] * (0.5 - 0.22 * q), c[1] * (0.44 - 0.16 * q), c[2] * (0.58 - 0.14 * q) + 16];
    // les vagues : des traits horizontaux de longueurs variées, qui ondulent d'un pixel (période 6 s)
    const len = Math.round(5 + q * 14), sh = Math.round(1.2 * wave(t, 6, hash(y, 3, 5)));
    const xs = x + sh + Math.floor(hash(y, 2, 5) * len), k = Math.floor(xs / len), o = xs - k * len;
    const dl = 1 + Math.floor(hash(k, y, 8) * len * 0.45), o0 = Math.floor(hash(k, y, 9) * (len - dl));
    const dash = hash(k, y, 7) < 0.6 && o >= o0 && o < o0 + dl;
    if (dash && y % 2 === 0) c = mix(c, skyAt(x, ym, 0.8), 0.5);
    else if (dash) c = [c[0] * 0.8, c[1] * 0.8, c[2] * 0.86];
    // le reflet du soleil, juste sous l'horizon : des lignes brisées
    const dr = Math.abs(x + 0.5 - SUN.x), rr = SUN.r * 0.85 * (1 - (y - HORIZON) / 8);
    if (rr > 0 && dr < rr && (y % 2 === 0 || dr < rr * 0.5) && hash(x >> 1, y, 4) < 0.85) c = mix(c, mix(hex(0xffe9a8), hex(0xffa860), (y - HORIZON) / 7), 0.85);
    // le chemin de lumière sous le soleil : des éclats qui scintillent, chacun à son rythme
    const wg = 1.2 + (y - HORIZON) * 0.12;
    const dx = Math.abs(x + 0.5 - SUN.x) / wg;
    if (dx < 1.15) {
      const sx = x >> 1, P = [1, 1.5, 2, 3][Math.floor(hash(sx, y, 14) * 4)];
      const on = 0.5 + 0.5 * wave(t, P, hash(sx, y, 15)) > 0.35 + 0.5 * dx + 0.3 * q && (y % 2 === 0 || dx < 0.35);
      if (on) c = mix(GLINT, GLINT2, clamp(q * 1.8 + dx * 0.5));
      else if (dx < 0.8) c = mix(c, GLINT2, 0.2 * (1 - q));
    }
    // l'écume au pied de la falaise
    const e = rockEdge(y);
    if (e !== null && x > e && x <= e + 2 && wave(t, 3, y / 7 + x * 0.13) > 0.15) c = mix(c, FOAM, x === e + 1 ? 0.7 : 0.35);
    return lit(c, x, y, t);
  }

  // ---------- la falaise ----------
  const LEDGE = 130;
  const rockTop = (x) => (x <= 48 ? LEDGE : LEDGE + Math.round(((x - 48) / 5) ** 2 * 3));
  // le bord droit de la falaise à la ligne y (null au-dessus)
  const rockEdge = (y) => (y < LEDGE ? null : y < 133 ? 48 + Math.round(5 * Math.sqrt(clamp((y - LEDGE) / 3))) : Math.round(53 + 2 * noise1(y / 4, 17) + Math.max(0, (y - 150) * 0.4)));
  const GRASS = hex(0x1f3d38), GRASS2 = hex(0x2f5a48), TIP = hex(0xff9e7c), TIP2 = hex(0xf5c27e);
  const R0 = hex(0x251329), R1 = hex(0x341a37), R2 = hex(0x47224a), RIM = hex(0xe8708a), RIM2 = hex(0xffa07e), VEIN = hex(0x1a0c1e);
  const FLOWERS = [hex(0xff7ab8), hex(0xc6b2ff), hex(0xffffff)];
  // les touffes et les fleurs posées sur l'herbe (juste au-dessus du bord ; pas à la place de Pixel)
  function tuft(x, y) {
    if (x > 50 || y >= LEDGE || y < LEDGE - 2 || (x >= 33 && x <= 49)) return null;
    const h = hash(x, 5, 27);
    if (y === LEDGE - 1 && h < 0.45) return h < 0.08 ? FLOWERS[Math.floor(hash(x, 6, 27) * 3)] : h < 0.2 ? TIP : GRASS2;
    if (y === LEDGE - 2 && h < 0.07) return FLOWERS[Math.floor(hash(x, 6, 27) * 3)];
    return null;
  }
  const isRock = (x, y) => { const e = rockEdge(y); return (e !== null && x <= e && y >= rockTop(x)) || tuft(x, y) !== null; };
  function rockColor(x, y) {
    const tf = tuft(x, y);
    if (tf) return tf;
    const top = rockTop(x), dy = y - top, e = rockEdge(y);
    // l'herbe sur le dessus
    if (dy === 0) return x % 3 === 1 && hash(x, 3, 21) < 0.6 ? (hash(x, 4, 21) < 0.5 ? TIP : TIP2) : GRASS2;
    if (dy <= 2) return (x + y) % 2 && dy === 1 ? GRASS2 : GRASS;
    // le bord éclairé par le soleil (face droite)
    if (x === e) return y < 145 ? RIM2 : RIM;
    if (x === e - 1 && y < 150) return mix(R2, RIM, 0.35);
    // la roche : plus claire en haut, des veines
    if (hash(Math.floor(x / 4), Math.floor(y / 3), 23) < 0.1 && (x + y) % 3 === 0) return VEIN;
    const v = clamp(1 - dy / 24) + (noise1(x / 4 + y / 7, 25) - 0.5) * 0.6;
    return v > 0.75 ? R2 : v - 0.25 > bayer(x, y) * 0.5 ? R1 : R0;
  }
  const rock = (x, y, t) => lit(rockColor(x, y), x, y, t);

  // ---------- Pixel, le chien robot de Vesper ----------
  // son vrai sprite (vesper/src/engine/sprites.ts, repris de fifty-years/pixel-dog.js), assis au bord de la falaise,
  // un peu assombri par le crépuscule et éclairé à droite par le soleil ; son œil (f) brille, il n'est pas assombri
  const DOG_PAL = { a: '#14101c', b: '#7d8799', c: '#dde4ef', d: '#a9b3c4', e: '#e8ffff', f: '#5ef0ff', g: '#ffcf4a', h: '#c9912a', i: '#c0423b' };
  const DOG_ROWS = [
    '..........aa.aa.',
    '..........ba.ba.',
    '.........aaaaaa.',
    '.........acccca.',
    '.........addedaa',
    '.........addfdca',
    '....agghgabbbbaa',
    'ca.aahhhhiiiiaa.',
    '..aacccccccga...',
    '...adddddddda...',
    '...abbbbbbbba...',
    '...aaaaaaaaaab..',
    '....abab..abab..',
    '....aaaa..aaaa..',
  ];
  const DOG_X = 34, DOG_Y = LEDGE - DOG_ROWS.length;
  const DOG = {};
  for (const k in DOG_PAL) {
    const c = hex(parseInt(DOG_PAL[k].slice(1), 16));
    DOG[k] = k === 'e' || k === 'f' || k === 'a' ? c : [c[0] * 0.9, c[1] * 0.84, c[2] * 0.95];
  }
  const dogCell = (x, y) => { const r = DOG_ROWS[y - DOG_Y]; const ch = r ? r[x - DOG_X] : undefined; return ch && ch !== '.' ? ch : null; };
  const isDog = (x, y) => dogCell(x, y) !== null;
  function dog(x, y) {
    const ch = dogCell(x, y), c = DOG[ch];
    if (ch === 'a' || ch === 'e' || ch === 'f') return rgb(c);
    // le soleil éclaire le côté droit (le pixel d'après est le contour)
    return rgb(dogCell(x + 1, y) === 'a' || dogCell(x + 1, y) === null ? mix(c, hex(0xffb48a), 0.3) : c);
  }

  // ---------- les lucioles ----------
  // la première est celle du clip : immobile, toujours allumée ; les autres flottent et clignotent
  const FLY = { x: 53, y: 120 };
  const FLIES = [
    { cx: 17, cy: 119, ax: 4, ay: 3, px: 24, py: 12, ph: 0.1, blink: 4, bph: 0.2 },
    { cx: 26, cy: 108, ax: 3, ay: 3, px: 12, py: 8, ph: 0.6, blink: 3, bph: 0.7 },
    { cx: 8, cy: 137, ax: 3, ay: 2, px: 8, py: 24, ph: 0.3, blink: 6, bph: 0.1 },
    { cx: 71, cy: 110, ax: 4, ay: 3, px: 24, py: 6, ph: 0.8, blink: 4, bph: 0.5 },
    { cx: 40, cy: 99, ax: 4, ay: 3, px: 12, py: 24, ph: 0.4, blink: 3, bph: 0.9 },
    { cx: 86, cy: 128, ax: 3, ay: 3, px: 8, py: 12, ph: 0.2, blink: 6, bph: 0.35 },
    { cx: 97, cy: 101, ax: 4, ay: 3, px: 24, py: 8, ph: 0.55, blink: 4, bph: 0.65 },
    { cx: 12, cy: 94, ax: 3, ay: 4, px: 6, py: 12, ph: 0.15, blink: 3, bph: 0.45 },
  ];
  // où sont les lucioles à l'instant t, et leur éclat (0 éteinte … 1)
  let cacheT = NaN, cache = [];
  function fliesAt(t) {
    if (t === cacheT) return cache;
    cacheT = t;
    cache = [{ x: FLY.x, y: FLY.y, glow: 0.85 + 0.15 * wave(t, 3) }];
    for (const f of FLIES) {
      const b = smooth((wave(t, f.blink, f.bph) + 0.35) / 0.5);
      cache.push({ x: Math.round(f.cx + f.ax * wave(t, f.px, f.ph)), y: Math.round(f.cy + f.ay * wave(t, f.py, f.ph + 0.25)), glow: b });
    }
    return cache;
  }
  const firefly = (x, y, t) => fliesAt(t).some((f) => f.x === x && f.y === y && f.glow > 0.5);
  // le halo des lucioles sur ce qui les entoure (par paliers, comme en pixel art)
  const WARM = [255, 150, 46];
  function lit(c, x, y, t) {
    let k = 0;
    for (const f of fliesAt(t)) {
      const dx = x - f.x, dy = y - f.y;
      if (dx > 3 || dx < -3 || dy > 3 || dy < -3) continue;
      const d = Math.hypot(dx, dy);
      k += f.glow * (d <= 1 ? 0.62 : d <= 1.5 ? 0.4 : d <= 2.05 ? 0.22 : d <= 3 ? 0.09 : 0);
    }
    if (k > 0) c = mix(c, WARM, Math.min(0.85, k));
    return rgb(c);
  }

  // ======== LA fonction : la couleur du pixel (x, y) à l'instant t ========
  // (le clip montre ces lignes telles quelles)
  function pixel(x, y, t) {
    if (firefly(x, y, t)) return 0xFFDC00;
    if (isDog(x, y)) return dog(x, y);
    if (isRock(x, y)) return rock(x, y, t);
    if (y < HORIZON) return sky(x, y, t);
    return sea(x, y, t);
  }
  // tous les pixels d'une image : out[y * W + x] = 0xRRGGBB (32 400 appels de pixel())
  function frame(t, out = new Uint32Array(W * H)) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = pixel(x, y, t);
    return out;
  }

  const api = { W, H, HORIZON, LOOP, FLY, SUN, DOG_X, DOG_Y, pixel, frame, fliesAt, hex };
  root.PZ_WORLD = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
