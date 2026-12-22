// Le déroulé du clip « We told AI to run. It did THIS. » (AI Found a Loophole #2), partagé par la page et la bande-son.
// Les créatures sont les vraies championnes de notre évolution (train.mjs → creatures.js) : le plan ne fait que choisir
// quand on les montre et à quelle vitesse. 120 à la noire, 24 s = 48 temps, boucle.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./creatures.js'));
  else root.PLAN = factory(root.CREATURES);
})(typeof self !== 'undefined' ? self : this, function (CR) {
  const P = { BPM: 120, BEAT: 0.5, DUR: 24, FPS: 30 };
  const clamp = P.clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sm = P.sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  P.seg = (T, a, b) => sm((T - a) / (b - a));
  // un passage : créature, début, fin, départ de la physique, instant simulé au départ, vitesse, échelle (px/m)
  P.SEGS = [
    { id: 'g50', a: 0, b: 2, go: 0, t0: 1.7, v: 1.5, s: 88, hook: true },
    { id: 'g1', a: 2, b: 4, go: 2.5, t0: 0, v: 1.2, s: 235 },
    { id: 'g10', a: 4, b: 6, go: 4.4, t0: 0, v: 2, s: 185 },
    { id: 'g20', a: 6, b: 8.5, go: 6.4, t0: 0, v: 2, s: 118 },
    { id: 'g50', a: 8.5, b: 15.5, go: 9, t0: 0, v: 1.6, s: 88 },
    { id: 'j1', a: 15.5, b: 18.5, go: 17, t0: 0, v: 2, s: 64, mir: true },
    { id: 'j2', a: 18.5, b: 23.6, go: 19.2, t0: 0, v: 1.7, s: 90, mir: true },
    { id: 'g50', a: 23.6, b: 24, go: 24, t0: 1.7, v: 1.5, s: 88, hook: true },
  ];
  P.POP = 0.36; // l'ancienne rétrécit, la nouvelle grandit
  P.K = { flip: 11.7, reveal: 13, rule: 13.8, meter: 16.1, tall: 16.5, foot: 20.5, end1: 22, end2: 22.5 };
  P.segAt = (T) => P.SEGS.findIndex((s) => T >= s.a && T < s.b);
  P.simT = (s, T) => { const c = CR[s.id]; return clamp(s.t0 + Math.max(0, T - s.go) * s.v, 0, (c.cs.length - 1) / 60); };
  // la pose à l'instant simulé t : [x, y, angle] par bloc, et le centre de gravité
  P.pose = (s, t) => {
    const c = CR[s.id], k = Math.min(c.cs.length - 2, Math.floor(t * 60)), u = clamp(t * 60 - k), A = c.fr[k], B = c.fr[k + 1], m = s.mir ? -1 : 1, q = [];
    for (let i = 0; i < c.blocks.length; i++) q.push([m * (A[3 * i] + (B[3 * i] - A[3 * i]) * u), A[3 * i + 1] + (B[3 * i + 1] - A[3 * i + 1]) * u, m * (A[3 * i + 2] + (B[3 * i + 2] - A[3 * i + 2]) * u)]);
    return { q, x: m * (c.cs[k][0] + (c.cs[k + 1][0] - c.cs[k][0]) * u), y: c.cs[k][1] + (c.cs[k + 1][1] - c.cs[k][1]) * u, low: c.lw[k] + (c.lw[k + 1] - c.lw[k]) * u };
  };
  // les chocs au sol, en temps du clip : { T, x, e (élan), i (passage) }
  P.HITS = [];
  P.SEGS.forEach((s, i) => { const h = CR[s.id].hits; let last = -1;
    for (const [t, x, v, m] of h) { const T = s.go + (t - s.t0) / s.v; if (T < s.go || T >= s.b || v * m < 0.6) continue;
      if (T - last < 0.06) { const p = P.HITS[P.HITS.length - 1]; if (v * m > p.e) Object.assign(p, { x: s.mir ? -x : x, e: v * m }); continue; }
      last = T; P.HITS.push({ T, x: s.mir ? -x : x, e: v * m, i }); } });
  // les records de distance : posés quand la créature s'arrête
  P.FLAGS = [['g1', 3.75], ['g10', 5.75], ['g20', 8.3], ['g50', 13.1]].map(([id, T]) => ({ T, x: CR[id].score, gen: CR[id].gen }));
  // le score affiché (mètres) ; saut 1 : hauteur max du centre de gravité ; saut 2 : hauteur max du bloc le plus bas
  P.score = (T) => {
    const s = P.SEGS[P.segAt(T)], c = CR[s.id], t = P.simT(s, T);
    if (c.mode === 'run') return Math.max(0, P.pose(s, t).x);
    if (c.mode === 'jump1') return c.score * P.seg(T, P.K.meter - 0.35, P.K.meter + 0.1);
    let m = 0; for (let k = 0; k <= t * 60; k++) m = Math.max(m, c.lw[k]); return T < s.go ? 0 : m;
  };
  return P;
});
