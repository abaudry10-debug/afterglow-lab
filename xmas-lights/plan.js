// Le plan du clip « YOUR GPU vs. 100,000 Christmas lights » : la caméra, le nombre d'ampoules allumées, les images par seconde
// estimées, la saccade, la vue « carte de chaleur », les textes. Une seule prise, sans coupe.
//   0    – 9,6 s  la méthode naïve : 1 → 30 000 ampoules, chaque pixel les vérifie TOUTES ; les i/s estimées s'effondrent
//                 et l'image saccade vraiment (on ne montre que les images que le jeu aurait eu le temps de dessiner)
//   9,6  – 15,6 s l'astuce : la vue se découpe en boîtes (carte de chaleur) ; chaque pixel ne vérifie que les lumières de sa boîte
//   15,6 – 21,6 s 30 000 → 100 000 ampoules, toujours fluide ; la caméra s'élève au-dessus de la vallée
//   21,6 – 25 s   la conclusion
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const DUR = 25, FPS = 30, BPM = 150, BAR = 1.2; // Carol of the Bells : 3 temps à 150 à la noire → une mesure = 1,2 s
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const ease = (v) => { v = clamp(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
  const lerp = (a, b, u) => a + (b - a) * u;
  const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

  // les moments
  const T = {
    hook: 0, first: 0.0, naive: 3.5, pixel: 4.9, lag: 7.6, trick: 9.0, heat: 9.6, boxes: 9.9, lists: 12.0, unheat: 15.0,
    rise: 15.6, full: 21.6, line1: 21.9, line2: 23.6, end: DUR, // les moments forts tombent sur les mesures (1,2 s)
  };
  // le nombre d'ampoules allumées (réel : la dernière s'allume en fondu)
  const NK = [[0, 1], [0.7, 1], [1.3, 10], [2.3, 100], [3.5, 1000], [5.7, 10000], [8.9, 30000]];
  function nLit(t) {
    if (t <= NK[0][0]) return 1;
    for (let i = 0; i < NK.length - 1; i++) {
      const [t0, n0] = NK[i], [t1, n1] = NK[i + 1];
      if (t <= t1) { const u = (t - t0) / (t1 - t0), v = i === NK.length - 2 ? 1 - Math.pow(1 - u, 1.6) : u; return Math.exp(lerp(Math.log(n0), Math.log(n1), v)); }
    }
    if (t < T.rise) return 30000;
    return lerp(30000, 100000, ease((t - T.rise) / (T.full - T.rise)));
  }
  // les images par seconde ESTIMÉES pour une console de ~10 TFLOPS en 1080p (hypothèses dans le README) :
  // méthode naïve : chaque pixel vérifie toutes les lumières (≈ 25 opérations chacune) → ~3 300 lumières tiennent dans 1/60 s
  const BUDGET = 3300;
  const fpsNaive = (n) => Math.min(60, (60 * BUDGET) / Math.max(n, 1));
  const clustered = (t) => t >= T.heat;
  function fps(t) { return clustered(t) ? 60 : fpsNaive(nLit(t)); }
  // la saccade : on ne montre une nouvelle image du jeu que quand il aurait eu le temps de la finir
  const NF = DUR * FPS, shown = new Float64Array(NF);
  { let last = 0; for (let i = 0; i < NF; i++) { const t = i / FPS; const f = fps(last); if (t - last >= 1 / f - 1e-6 || clustered(t) && !clustered(last)) last = t; if (f >= 29.9 || clustered(t)) last = t; shown[i] = last; } }
  const sceneT = (t) => shown[Math.min(NF - 1, Math.max(0, Math.round(t * FPS)))];

  // la caméra
  const FIRST = [-5.81, 4.50, 14.07]; // la première ampoule (WORLD.START)
  function cam(t) {
    // 0 → 9,6 : on avance doucement dans la rue en regardant la première ampoule, puis le fond de la rue
    // 0 → 4,5 s : on recule depuis la première ampoule (le village s'allume autour) ; puis on avance dans la rue
    const P0 = [-3.3, 3.3, 17.6], P1 = [-0.9, 2.7, 22.5], P2 = [0.3, 2.9, 9.0];
    const a = ease(t / 4.5), b = ease((t - 4.5) / (T.rise - 4.5));
    let pos = t < 4.5 ? mix3(P0, P1, a) : mix3(P1, P2, b);
    const look0 = FIRST, look1 = [-0.6, 2.4, -60], lookM = [-6, 3.2, -6];
    let tgt = t < 3.2 ? mix3(look0, lookM, ease((t - 0.9) / 2.3)) : mix3(lookM, look1, ease((t - 3.2) / 3.2));
    let fov = lerp(46, 60, ease((t - 0.3) / 4.5));
    // 15,6 → 23 : la grue : on monte au-dessus des toits, puis on recule pour voir toute la vallée
    const r = ease((t - T.rise) / (T.full + 1.6 - T.rise));
    if (r > 0) {
      const p2 = [9, 78, 62], t2 = [0, -6, -270];
      const rr = Math.pow(r, 0.85);
      pos = [lerp(pos[0], p2[0], rr), lerp(pos[1], p2[1], Math.pow(r, 1.25)), lerp(pos[2], p2[2], r)];
      tgt = mix3(tgt, t2, ease(r * 1.25));
      fov = lerp(fov, 64, r);
    }
    // une lente dérive à la fin
    const d = clamp((t - 23.0) / 2.0); pos = [pos[0] - 4 * d, pos[1] + 2 * d, pos[2] + 3 * d];
    return { pos, target: tgt, fov: (fov * Math.PI) / 180 };
  }
  // l'ombre de la lune : resserrée dans la rue, large au-dessus de la vallée
  function shadow(t) { const r = sm((t - T.rise) / 5); return { c: [0, 0, lerp(-10, -140, r)], size: lerp(55, 420, r) }; }

  // la vue « carte de chaleur » : balayage vers le bas à l'entrée, vers le haut à la sortie
  function heat(t) {
    const inn = clamp((t - T.heat) / 0.7), out = clamp((t - T.unheat) / 0.6);
    if (t < T.heat) return { heat: 0, sweep: 0 };
    if (t < T.unheat) return { heat: 1, sweep: ease(inn) * 1.02 };
    return { heat: 1 - 0 * out, sweep: 1.02 * (1 - ease(out)) };
  }
  // le point du sol qu'on suit (« ce pixel ») : sur la neige, près d'un lampadaire
  const PIXEL = [-1.5, 0.0, -16.0];

  function frame(t) {
    const ts = sceneT(t), h = heat(t);
    const c = cam(ts);
    return {
      t: ts, tReal: t, cam: c, nLit: nLit(ts), shadow: shadow(ts), heat: h.heat, sweep: h.sweep, grid: 1,
      flakes: 1, measure: true,
      tune: { moon: 0.62, amb: 0.85, bloom: 0.075, expo: 1.0 },
    };
  }

  const CUE = {};
  for (const [k, v] of Object.entries(T)) CUE[k] = v;
  // chaque nouvelle image montrée pendant la saccade (pour le son : un petit « accroc »)
  CUE.stutters = []; for (let i = 1; i < NF; i++) if (shown[i] !== shown[i - 1] && fps(shown[i - 1]) < 29) CUE.stutters.push(i / FPS);

  const PLAN = { DUR, FPS, BPM, BAR, T, NK, nLit, fps, fpsNaive, BUDGET, clustered, sceneT, cam, shadow, heat, frame, PIXEL, CUE, sm, clamp, ease, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
