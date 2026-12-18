// Le monde du clip « aurora » (repris de forest/world.js) : le relief, le lac, 1 000 000 d'arbres posés un par un,
// et une rive plate au bord du lac pour le chalet et Pixel.
// Tout est calculé ici, de façon déterministe (même graine à chaque chargement), et partagé par la page et le son (require).
//   WORLD.height(x, z)   : la hauteur du sol (m), le lac est à y = 0
//   WORLD.trees          : Float32Array, 8 nombres par arbre : x, y, z, taille, rotation, teinte, graine, chunk
//   WORLD.chunks         : les arbres rangés par carrés de CH mètres (début, nombre, boîte), pour éliminer vite ce qui est hors champ
(function () {
  const N_TREES = 1000000;
  const HALF = 2900; // la forêt couvre un carré de 5,8 km de côté
  const CH = 80; // taille d'un chunk (m)
  const HERO = { x: 0, z: 0 }; // l'arbre du début, sur sa butte au bord du lac
  const LAKE = { x: -60, z: -430, rx: 330, rz: 230 };
  const SHORE = { x: -30, z: -246, r: 46, y: 1.6 }; // la rive plate (le chalet, Pixel)
  const CABIN = { x: -25, z: -259 }; // le chalet : 7 × 5,5 m
  const DOG = { x: -38, z: -247 }; // Pixel, assis au bord de l'eau

  // ---------- bruit ----------
  const h2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, o = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; const X = 1.6 * x + 1.2 * y + 17.1, Y = -1.2 * x + 1.6 * y + 3.7; x = X; y = Y; a *= 0.5; } return s / n; }
  function ridged(x, y, o = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(vnoise(x, y) * 2 - 1); s += a * v * v; n += a; const X = 1.7 * x + 1.1 * y + 5.3, Y = -1.1 * x + 1.7 * y + 9.1; x = X; y = Y; a *= 0.5; } return s / n; }
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---------- le relief ----------
  // des collines douces près du lac, des crêtes de plus en plus hautes vers l'horizon (le soleil se couche derrière, en −z)
  function height(x, z) {
    const r = Math.hypot(x, z * 0.85);
    let h = 26 + 70 * (fbm(x / 700 + 3.1, z / 700 - 1.7) - 0.42) + 20 * (fbm(x / 180, z / 180) - 0.5);
    h += smooth(600, 2600, r) * 260 * ridged(x / 1300 + 7.3, z / 1300 + 2.2);
    // une chaîne de montagnes derrière le lac, vers le soleil
    h += 200 * smooth(-500, -2400, z) * (0.55 + 0.45 * ridged(x / 900 + 1.1, z / 900 + 4.4)) * smooth(2600, 900, Math.abs(x + 200));
    // le lac : une cuvette
    const lx = (x - LAKE.x) / LAKE.rx, lz = (z - LAKE.z) / LAKE.rz, ld = Math.sqrt(lx * lx + lz * lz) + 0.12 * (fbm(x / 120, z / 120) - 0.5);
    h = h * smooth(0.55, 1.5, ld) - 14 * (1 - smooth(0.3, 1.05, ld)) + 4 * smooth(0.55, 1.5, ld) * 0;
    // la butte de l'arbre du début
    const hd = Math.hypot(x - HERO.x, z - HERO.z);
    h += 9 * Math.exp(-(hd * hd) / (2 * 26 * 26));
    // une rive : remonte doucement au-dessus de l'eau autour du lac
    h += 3 * smooth(0.95, 1.25, ld) * (1 - smooth(1.6, 2.6, ld));
    // la rive plate : une terrasse douce qui descend dans l'eau côté lac
    const sx = x - SHORE.x, sz = z - SHORE.z, sd = Math.hypot(sx * 0.8, sz * 1.15);
    const ty = SHORE.y + 0.5 * (fbm(x / 14, z / 14, 3) - 0.5) - 0.11 * Math.max(0, -sz - 10) * smooth(-10, -30, sz) * 0 - Math.max(0, -(sz + 16)) * 0.09;
    h = h + (ty - h) * (1 - smooth(SHORE.r * 0.55, SHORE.r, sd));
    return h;
  }
  function normal(x, z, e = 1.5) {
    const hx = height(x + e, z) - height(x - e, z), hz = height(x, z + e) - height(x, z - e);
    const n = [-hx, 2 * e, -hz], l = Math.hypot(...n); return [n[0] / l, n[1] / l, n[2] / l];
  }
  // la forêt est plus ou moins dense : clairières, prairies, rochers en altitude
  function density(x, z, y, ny) {
    let d = smooth(0.38, 0.5, fbm(x / 380 + 11.3, z / 380 - 4.1, 4)); // clairières
    d *= smooth(1.2, 3.0, y); // pas dans l'eau ni sur la plage
    d *= smooth(0.72, 0.84, ny); // pas sur les pentes raides
    d *= 1 - smooth(260, 330, y + 40 * fbm(x / 200, z / 200)); // la limite des arbres en altitude
    const hd = Math.hypot(x - HERO.x, z - HERO.z); d *= smooth(30, 75, hd); // la butte : l'arbre du début est seul
    d *= smooth(SHORE.r * 0.7, SHORE.r * 1.6, Math.hypot(x - SHORE.x, z - SHORE.z)) * 0.85 + 0.15 * smooth(18, 30, Math.hypot(x - SHORE.x, z - SHORE.z)); // la rive : quelques sapins seulement
    d *= smooth(9, 14, Math.hypot(x - CABIN.x, z - CABIN.z)); // la place du chalet
    return d;
  }

  // ---------- 1 000 000 d'arbres ----------
  let seed = 20261217;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const SP = 4.1; // espacement de la grille des candidats (m)
  const NC = Math.floor((2 * HALF) / SP);
  const cand = [];
  for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
    const x = -HALF + (i + 0.15 + 0.7 * rnd()) * SP, z = -HALF + (j + 0.15 + 0.7 * rnd()) * SP, u = rnd();
    const y = height(x, z);
    const e = 2, ny = 2 * e / Math.hypot(height(x + e, z) - height(x - e, z), 2 * e, height(x, z + e) - height(x, z - e));
    const d = density(x, z, y, ny);
    if (u < d) cand.push([x, y, z, u / Math.max(d, 1e-6)]);
  }
  if (cand.length < N_TREES) throw new Error(`pas assez de place : ${cand.length} candidats`);
  // garder exactement 1 000 000 d'arbres : ceux dont le tirage est le plus bas
  cand.sort((a, b) => a[3] - b[3]);
  cand.length = N_TREES;
  // l'arbre du début, à la place du premier
  cand[0] = [HERO.x, height(HERO.x, HERO.z), HERO.z, 0];
  // quelques sapins posés à la main sur la rive (ils encadrent l'image), à la place des suivants
  const HAND = [[-17, -258, 0.55], [-16, -249, 0.75], [-51, -252, 0.8], [-56, -240, 1.0], [-12, -240, 0.9], [-62, -258, 0.6], [-8, -254, 0.7], [-48, -262, 0.45]];
  HAND.forEach(([x, z], k) => { cand[1 + k] = [x, height(x, z), z, 0]; });
  // ranger par chunk
  const NCH = Math.ceil((2 * HALF) / CH);
  const chunkOf = (x, z) => Math.min(NCH - 1, Math.floor((x + HALF) / CH)) + NCH * Math.min(NCH - 1, Math.floor((z + HALF) / CH));
  const keyed = cand.map((c, k) => [chunkOf(c[0], c[2]), k, c]);
  keyed.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const trees = new Float32Array(N_TREES * 8);
  const chunks = [];
  let heroIndex = 0;
  keyed.forEach(([ch, k, c], i) => {
    const s = k === 0 ? 1.12 : k <= HAND.length ? HAND[k - 1][2] : 0.55 + 0.55 * rnd() * rnd() + 0.3 * rnd();
    trees.set([c[0], c[1], c[2], s, rnd() * Math.PI * 2, rnd(), rnd(), ch], i * 8);
    if (k === 0) heroIndex = i;
    let C = chunks[chunks.length - 1];
    if (!C || C.id !== ch) { C = { id: ch, start: i, count: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; chunks.push(C); }
    C.count++;
    const top = c[1] + 24 * s;
    C.min[0] = Math.min(C.min[0], c[0] - 4); C.min[1] = Math.min(C.min[1], c[1]); C.min[2] = Math.min(C.min[2], c[2] - 4);
    C.max[0] = Math.max(C.max[0], c[0] + 4); C.max[1] = Math.max(C.max[1], top); C.max[2] = Math.max(C.max[2], c[2] + 4);
  });
  chunks.forEach((C) => { C.c = [(C.min[0] + C.max[0]) / 2, (C.min[1] + C.max[1]) / 2, (C.min[2] + C.max[2]) / 2]; C.r = Math.hypot(C.max[0] - C.c[0], C.max[1] - C.c[1], C.max[2] - C.c[2]); });

  const WORLD = { N_TREES, HALF, CH, HERO, LAKE, SHORE, CABIN, DOG, height, normal, fbm, ridged, vnoise, trees, chunks, heroIndex, candidates: NC * NC };
  if (typeof module !== 'undefined') module.exports = WORLD; else window.WORLD = WORLD;
})();
