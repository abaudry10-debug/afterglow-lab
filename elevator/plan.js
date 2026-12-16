// Le déroulé du clip, partagé par la page (index.html) et la bande-son (clip/music.mjs) : les scènes, le trajet montré
// (normal ou ×5) et l'heure du trajet à chaque instant du clip. Les trajets viennent de sim.js.
// Les scènes tombent sur les temps de la musique (96 à la noire : un temps = 0,625 s ; 38 temps = 23,75 s).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.PLAN = factory(root.LIFT);
})(typeof self !== 'undefined' ? self : this, function (S) {
  const P = {};
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  P.BPM = 96; P.BEAT = 60 / P.BPM;
  const B = P.BEAT;
  P.SEG = [
    { id: 'hook', t0: 0, t1: 6 * B, run: 'real' },      // dans la cabine : l'ascenseur est lent
    { id: 'xray', t0: 6 * B, t1: 14 * B, run: 'real' },  // les murs s'effacent : le niveau suivant se charge, l'ancien se vide
    { id: 'arrive', t0: 14 * B, t1: 18 * B, run: 'real' }, // 100 % : les portes s'ouvrent, Pixel sort
    { id: 'fast', t0: 18 * B, t1: 30 * B, run: 'fast' }, // la même chose, cabine ×5 : les portes s'ouvrent à 28 %, il tombe
    { id: 'end', t0: 30 * B, t1: 38 * B, run: 'fast' },  // le niveau finit de se charger sans lui… et on rembobine : la boucle
  ];
  P.DUR = 38 * B; // 23,75 s
  P.segAt = (T) => { T = ((T % P.DUR) + P.DUR) % P.DUR; const g = P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1]; return { seg: g, u: T - g.t0 }; };
  P.seg = (id) => P.SEG.find((s) => s.id === id);
  P.setup = () => ({ real: S.run(false), fast: S.run(true) });

  P.T0 = 0.45;              // l'heure du trajet à la 1re image (la cabine roule déjà)
  P.REW = 0.5;              // le rembobinage avant l'expérience
  P.REW_END = 0.7;          // le rembobinage final, qui ramène à la 1re image
  const dHook = 6 * B, dX = 8 * B, dA = 4 * B, dF = 12 * B, dE = 8 * B;
  P.T_ARRIVE_END = P.T0 + dHook + dX + dA;  // l'heure du trajet normal à la fin de « arrive »
  P.T_FAST_END = dF - P.REW;               // l'heure du trajet ×5 à la fin de « fast »
  P.T_END = P.T_FAST_END + dE - P.REW_END; // … et au début du rembobinage final
  // le trajet montré dans une scène et son heure, au temps u de la scène
  P.rideAt = (seg, u) => {
    switch (seg.id) {
      case 'hook': return { run: 'real', t: P.T0 + u };
      case 'xray': return { run: 'real', t: P.T0 + dHook + u };
      case 'arrive': return { run: 'real', t: P.T0 + dHook + dX + u };
      case 'fast':
        if (u < P.REW) return { run: 'real', t: lerp(P.T_ARRIVE_END, 0, smooth(u / P.REW)), rew: true };
        return { run: 'fast', t: u - P.REW };
      case 'end': {
        const a = dE - P.REW_END;
        if (u < a) return { run: 'fast', t: P.T_FAST_END + u };
        const k = smooth((u - a) / P.REW_END), t = lerp(P.T_END, P.T0, k);
        // tout à la fin du rembobinage, la cabine et Pixel sont ceux du trajet normal (la 1re image)
        return { run: t < 1.2 ? 'real' : 'fast', t, rew: true };
      }
    }
    return { run: 'real', t: 0 };
  };
  // les murs de la cage, opaques dans la cabine (1), transparents en « rayons X » (0)
  P.walls = (seg, u) => {
    if (seg.id === 'hook') return 1;
    if (seg.id === 'xray') return 1 - smooth((u - 0.15) / 0.9);
    if (seg.id === 'end') return smooth((u - (dE - P.REW_END)) / P.REW_END);
    return 0;
  };
  // l'instant du clip où une scène montre l'heure t de son trajet (null si jamais) : pour caler les sons
  P.clipTimeOf = (seg, t, run) => {
    const dur = seg.t1 - seg.t0, du = 0.0005;
    let prev = P.rideAt(seg, 0);
    for (let u = du; u <= dur + 1e-9; u += du) {
      const cur = P.rideAt(seg, u);
      if (!cur.rew && !prev.rew && cur.run === run && prev.t < t && cur.t >= t) return seg.t0 + u - du + (du * (t - prev.t)) / (cur.t - prev.t);
      prev = cur;
    }
    return null;
  };
  return P;
});
