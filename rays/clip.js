// La chronologie du clip « 1 ray per pixel vs 10,000 » (24 s, boucle parfaite), partagée par la page (index.html)
// et par la bande-son (clip/music.mjs) : les deux lisent les mêmes instants.
//   0,0 – 2,2 s  accroche : écran partagé, à gauche 1 rayon par pixel, à droite 10 000 ; « Same scene. »
//   2,2 – 2,9 s  le partage glisse à droite : toute l'image à 1 rayon par pixel
//   2,9 – 7,0 s  un vrai rayon, dessiné rebond après rebond jusqu'au soleil ; puis la pluie : 30 autres pixels, 30 autres trajets
//   7,0 – 18,8 s le compteur monte de 1 à 10 000 (à vitesse constante en échelle logarithmique) : chaque image est la vraie
//                moyenne de ce nombre d'échantillons ; à côté, le bruit mesuré et le vrai temps de calcul
//   18,8 – 22,8 s le résultat : le temps de calcul de cette image, et ce que fait le temps réel
//   22,8 – 24,0 s le partage revient de la gauche jusqu'au milieu : on retombe sur la première image
(function (root) {
  const DUR = 24;
  const SEG = { hook: [0, 2.2], wipe: [2.2, 2.9], ray: [2.9, 7.0], climb: [7.0, 18.8], final: [18.8, 22.8], loop: [22.8, 24] };
  const MAXSPP = 10000;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
  const segAt = (T) => { T = ((T % DUR) + DUR) % DUR; for (const k in SEG) if (T < SEG[k][1]) return [k, T - SEG[k][0], SEG[k][1] - SEG[k][0]]; return ['loop', T - SEG.loop[0], SEG.loop[1] - SEG.loop[0]]; };

  // le nombre d'échantillons visé à l'instant T pendant la montée (la page montre la plus grande image enregistrée ≤ ce nombre)
  const sppTarget = (T) => {
    const [a, b] = SEG.climb;
    if (T <= a) return 1;
    if (T >= b) return MAXSPP;
    return 10 ** (Math.log10(MAXSPP) * ((T - a) / (b - a)));
  };
  // ce que montre l'image à l'instant T : à gauche de la ligne de partage, 1 échantillon ; à droite, `right` échantillons
  // split = position de la ligne (0 = tout à droite de la ligne, 1080 = tout à gauche)
  function view(T) {
    const [k, u, d] = segAt(T);
    if (k === 'hook') return { split: 540, right: MAXSPP };
    if (k === 'wipe') return { split: lerp(540, 1080, easeInOut(u / d)), right: MAXSPP };
    if (k === 'ray') return { split: 1080, right: MAXSPP };
    if (k === 'climb') return { split: 0, right: sppTarget(T) };
    if (k === 'final') return { split: 0, right: MAXSPP };
    return { split: lerp(0, 540, easeInOut((u - 0.15) / (d - 0.35))), right: MAXSPP };
  }
  // le segment « ray » (u = secondes depuis son début) : le rayon expliqué, un segment toutes les RAY.seg s, puis la pluie
  const RAY = { go: 0.5, seg: 0.34, heroOut: 2.4, rain: 2.55, spread: 0.75, draw: 0.4, hold: 0.25, fade: 0.3, out: 3.65 };
  const heroAt = (i) => RAY.go + RAY.seg * i; // le rayon expliqué atteint son point i (0 = le pixel)
  const rainT0 = (j) => RAY.rain + RAY.spread * ((j * 0.618034) % 1); // départ du trajet j de la pluie (j ≥ 1)
  // les points dessinés d'un trajet de data.json (sommets [x, y, z, ev, obj], le premier = la caméra) : leurs indices.
  // Le sol touché puis reflété ne fait qu'un point ; un trajet absorbé (roulette russe) s'arrête là.
  // ev : 0 touché, 1 reflété, 2 traversé (verre), 3 ciel, 4 soleil, 5 l'œil de Pixel (il brille), 6 absorbé
  function points(v) {
    const out = [];
    for (let i = 1; i < v.length; i++) {
      const [x, , z, ev, obj] = v[i], a = v[i - 1];
      if (ev === 6) break;
      if (i > 1 && ev === 1 && a[4] === obj && a[0] === x && a[2] === z) { out[out.length - 1] = { i, ev: 1, obj }; continue; }
      out.push({ i, ev, obj });
    }
    return out;
  }
  const api = { DUR, SEG, MAXSPP, RAY, clamp, smooth, lerp, easeInOut, segAt, sppTarget, view, heroAt, rainT0, points };
  root.RAYS_CLIP = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
