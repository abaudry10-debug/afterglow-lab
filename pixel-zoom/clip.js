// La chronologie du clip « Zoom into 1 pixel » (24 s, boucle parfaite), partagée par la page (index.html)
// et par la bande-son (clip/music.mjs) : les deux lisent les mêmes instants.
//   0,0 – 2,6 s   la plongée : du paysage entier (×1) jusqu'à la luciole, un seul pixel (×90)
//   2,6 – 3,2 s   1 pixel, 1 couleur
//   3,2 – 6,4 s   de près : 3 lumières (rouge, vert, bleu) ; pas de jaune
//   6,4 – 9,2 s   chaque lumière = 1 nombre (255, 220, 0)
//   9,2 – 12,0 s  chaque nombre = 8 bits
//   12,0 – 15,2 s la ligne de code qui les donne
//   15,2 – 21,0 s la fonction tourne pour chaque pixel : le monde se recalcule autour de la luciole pendant qu'on recule
//   21,0 – 24,0 s le monde entier (« Every pixel. Every frame. ») ; l'accroche revient (la dernière image = la première)
(function (root) {
  const DUR = 24;
  const SEG = { dive: [0, 2.6], pixel: [2.6, 3.2], light: [3.2, 6.4], number: [6.4, 9.2], bits: [9.2, 12.0], code: [12.0, 15.2], build: [15.2, 21.0], loop: [21.0, 24] };
  const LEVELS = ['dive', 'pixel', 'light', 'number', 'bits', 'code'];
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
  const segAt = (T) => { T = ((T % DUR) + DUR) % DUR; for (const k in SEG) if (T < SEG[k][1]) return [k, T - SEG[k][0], SEG[k][1] - SEG[k][0]]; return ['loop', T - SEG.loop[0], SEG.loop[1] - SEG.loop[0]]; };

  // le zoom : 1 = le paysage entier (1 pixel du jeu = 10 pixels de l'écran) ; ZP = 1 pixel du jeu fait 900 px
  const ZP = 90, ZQ = 100; // ZQ : on s'approche encore un peu pendant les 3 lumières, les nombres, les bits
  const B = { z0: ZQ, flyEnd: 4.6, sweep0: 3.5, sweep1: 4.8 }; // la reconstruction (secondes depuis son début)
  function zoom(T) {
    const [k, u, d] = segAt(T);
    if (k === 'dive') { const e = 0.35 * (u / d) + 0.65 * smooth(u / d); return Math.exp(Math.log(ZP) * e); }
    if (k === 'pixel' || k === 'light' || k === 'number' || k === 'bits') return lerp(ZP, ZQ, smooth((T - SEG.pixel[0]) / (SEG.bits[1] - SEG.pixel[0])));
    if (k === 'code') return ZQ;
    if (k === 'build') return Math.exp(Math.log(B.z0) * (1 - clamp(u / B.flyEnd)) ** 2.2);
    return 1;
  }
  // où est la luciole à l'écran : de sa place dans le paysage jusqu'au centre (et retour pendant la reconstruction)
  function center(z) { return smooth(Math.log(z) / Math.log(24)); }

  // la reconstruction : le rayon calculé autour de la luciole (en pixels du jeu), u secondes après son début.
  // Il suit le recul de la caméra (le bord reste à ~80 % de la demi-largeur de l'écran), puis balaie tout (B.sweep0 → B.sweep1).
  function buildR(u) {
    const z = zoom(SEG.build[0] + u);
    const R = Math.max(0.45 + 2.6 * Math.max(0, u - 0.15), (0.8 * 54) / z);
    const k = smooth((u - B.sweep0) / (B.sweep1 - B.sweep0));
    return lerp(R, 140, k * k);
  }
  // l'ordre des appels pendant la reconstruction, pour une scène W × H et sa luciole FLY : la distance de chaque pixel
  // à la luciole, et l'instant (s depuis le début de la reconstruction) où il est calculé
  function buildOrder(W, H, FLY) {
    const N = W * H, FX = FLY.x + 0.5, FY = FLY.y + 0.5, DIST = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) DIST[y * W + x] = Math.hypot(x + 0.5 - FX, y + 0.5 - FY);
    const SORTED = Float32Array.from(DIST).sort();
    const within = (R) => { let a = 0, b = N; while (a < b) { const m = (a + b) >> 1; if (SORTED[m] <= R) a = m + 1; else b = m; } return a; };
    const RT = new Float32Array(Math.ceil((SEG.build[1] - SEG.build[0]) * 1000) + 1);
    for (let i = 0; i < RT.length; i++) RT[i] = buildR(i / 1000);
    const TC = new Float32Array(N);
    for (let i = 0; i < N; i++) { let a = 0, b = RT.length - 1; while (a < b) { const m = (a + b) >> 1; if (RT[m] >= DIST[i]) b = m; else a = m + 1; } TC[i] = a / 1000; }
    return { DIST, SORTED, within, TC };
  }

  const api = { DUR, SEG, LEVELS, ZP, ZQ, B, clamp, smooth, lerp, easeInOut, segAt, zoom, center, buildR, buildOrder };
  root.PZ_CLIP = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
