// Le déroulé du clip « Zoom into the screen. 54 years deep. », partagé par la page (index.html) et la bande-son (clip/sound.mjs).
// Un seul zoom, sans coupe : chaque monde contient un écran, et dans cet écran tourne un monde plus ancien.
// Le dernier (1972) contient le premier (la chambre) : la boucle est un vrai zoom infini.
// Chaque monde a ses coordonnées propres (W × H) et un écran S (rectangle de même rapport que le monde qu'il contient).
// E : le cadrage « établi » du monde (9:16, centré en c, largeur ew), atteint aux temps entiers de z (un par mesure).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.DUR = 24;             // 8 mondes × 3 s ; 80 BPM : une mesure de 4 temps par monde
  P.BPM = 80;
  P.BAR = 3;
  const A = 9 / 16;       // largeur / hauteur de l'image
  const K = 0.86;         // part de la hauteur de l'image couverte par un monde 4:3 ou 16:9 à son cadrage établi
  const est = (W, H) => ({ c: [W / 2, H / 2], ew: (H / K) * A });
  const rect = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
  // ball : la balle de 1972, un carré de côté 2,6 ; la chambre (9:16) tient dans sa hauteur
  const BALL = 2.6;
  P.BALL = BALL;
  P.BALL_AT = [70.5, 45]; // où la balle s'arrête (centre), là où l'on plonge
  P.L = [
    { id: 'room', year: 2026, tag: '', W: 1080, H: 1920, E: { c: [540, 960], ew: 1080 }, S: rect(540, 900, 600, 337.5) },
    { id: 'y2026', year: 2026, tag: 'RAY TRACED', W: 1920, H: 1080, S: rect(960, 470, 216, 162) },
    { id: 'y2001', year: 2001, tag: 'POLYGONS', W: 640, H: 480, S: rect(320, 214, 84, 63) },
    { id: 'y1996', year: 1996, tag: 'WOBBLY 3D', W: 320, H: 240, S: rect(160, 112, 48, 36) },
    { id: 'y1991', year: 1991, tag: '16-BIT', W: 256, H: 192, S: rect(128, 96, 40, 30) },
    { id: 'y1985', year: 1985, tag: '8-BIT', W: 256, H: 192, S: rect(128, 88, 40, 30) },
    { id: 'y1977', year: 1977, tag: 'BIG PIXELS', W: 160, H: 120, S: rect(80, 56, 28, 21) },
    { id: 'y1972', year: 1972, tag: '2 PADDLES. 1 BALL.', W: 128, H: 96, S: rect(P.BALL_AT[0], P.BALL_AT[1], BALL * A, BALL) },
  ];
  for (const l of P.L) l.E ??= est(l.W, l.H);
  P.NL = P.L.length;
  P.child = (i) => (i + 1) % P.NL;

  // z(t) : le niveau de zoom, de 0 (chambre établie) à 8 (= 0 : la chambre, dans la balle). Entier = monde établi, sur le temps fort.
  // Vitesse lente aux mondes établis (on a le temps de voir), rapide dans la traversée de l'écran.
  const AMP = 0.72;
  P.AMP = AMP;
  P.z = (t) => { const u = (((t % P.DUR) + P.DUR) % P.DUR) / P.BAR; return u - (AMP * Math.sin(2 * Math.PI * u)) / (2 * Math.PI); };
  P.speed = (t) => 1 - AMP * Math.cos((2 * Math.PI * t) / P.BAR); // dz/dt × BAR

  // ── la caméra : le cadrage dans les coordonnées du monde i, pour une fraction f ∈ [0, 1) de la traversée ──
  // l'écran de i, vu comme une transformation enfant → parent
  P.toParent = (i) => { const S = P.L[i].S, c = P.L[P.child(i)]; const s = S.w / c.W; return { s, ox: S.x, oy: S.y }; };
  P.view = (i, f) => {
    const L = P.L[i], ch = P.L[P.child(i)], m = P.toParent(i);
    const a = { c: L.E.c, w: L.E.ew };
    const b = { c: [m.ox + ch.E.c[0] * m.s, m.oy + ch.E.c[1] * m.s], w: ch.E.ew * m.s };
    const r = b.w / a.w; // < 1
    // zoom autour du point fixe p (aucune dérive) : a → b
    const p = [a.c[0] + (b.c[0] - a.c[0]) / (1 - r), a.c[1] + (b.c[1] - a.c[1]) / (1 - r)];
    const k = r ** f;
    return { cx: p[0] + (a.c[0] - p[0]) * k, cy: p[1] + (a.c[1] - p[1]) * k, w: a.w * k, h: (a.w * k) / A, ratio: 1 / r };
  };
  P.state = (t) => { const z = P.z(t); const i = Math.floor(z) % P.NL; return { z, i, f: z - Math.floor(z) }; };

  // l'année affichée : elle défile pendant la plongée dans l'écran (f de 0,45 à 0,95), et se pose au cadrage établi
  P.yearAt = (t) => {
    const { i, f } = P.state(t), y0 = P.L[i].year, y1 = P.L[P.child(i)].year;
    if (P.child(i) === 0) return f < 0.82 ? y0 : 2026; // 1972 → la chambre : saut d'un coup quand on entre dans la balle
    const k = Math.min(1, Math.max(0, (f - 0.45) / 0.5));
    return Math.round(y0 + (y1 - y0) * (k * k * (3 - 2 * k)));
  };
  P.CUE = {
    title1: 2.15,   // le titre s'efface (on entre dans la télé)
    began: 21.25,   // « Where it all began. » (1972 établi à 21 s)
    loop: 23.3,     // le titre revient : raccord avec l'image 0
  };
  return P;
});
