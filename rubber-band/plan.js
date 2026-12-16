// Le déroulé du clip, partagé par la page (index.html) et la bande-son (clip/music.mjs) : les scènes, et l'heure de la
// course montrée à chaque instant du clip. Les courses viennent de sim.js (ON = avec la ligne, OFF = sans).
// Les scènes tombent sur les temps de la musique (96 à la noire : un temps = 0,625 s ; 42 temps = 26,25 s).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.PLAN = factory(root.BAND);
})(typeof self !== 'undefined' ? self : this, function (S) {
  const P = {};
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  P.BPM = 96; P.BEAT = 60 / P.BPM;
  const B = P.BEAT;
  P.SEG = [
    { id: 'hook', t0: 0, t1: 8 * B, race: 'on' },     // PINK revient de nulle part
    { id: 'xray', t0: 8 * B, t1: 17 * B, race: 'on' }, // on rembobine : les vraies vitesses, la ligne de code
    { id: 'you', t0: 17 * B, t1: 26 * B, race: 'on' }, // 1er tour : YOU part en tête-à-queue, la ligne l'aide aussi
    { id: 'off', t0: 26 * B, t1: 32 * B, race: 'off' },// la même course sans la ligne : l'arrivée
    { id: 'on', t0: 32 * B, t1: 36 * B, race: 'on' },  // avec la ligne : l'arrivée, au ralenti
    { id: 'end', t0: 36 * B, t1: 42 * B, race: 'on' }, // PINK part en tête-à-queue… et la boucle reprend sur l'accroche
  ];
  P.DUR = 42 * B; // 26,25 s
  P.segAt = (T) => { T = ((T % P.DUR) + P.DUR) % P.DUR; const g = P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1]; return { seg: g, u: T - g.t0 }; };
  P.seg = (id) => P.SEG.find((s) => s.id === id);

  P.setup = () => {
    const RUN = { on: S.race(true), off: S.race(false) };
    RUN.ev = { on: RUN.on.events, off: RUN.off.events };
    return RUN;
  };
  // les heures de course (s)
  P.HOOK = { a: 19.2, v: 1.7 };                 // 19,2 → 27,7 s
  P.REW = 0.5;                                  // durée d'un rembobinage (s de clip)
  P.XRAY = { a: 19.2, hold: 1.3, v: 0.9 };      // on revient au début de l'accroche, image figée, puis ralenti
  P.YOU = { a: 4.6, b: 14.6 };
  P.OFF = { a: 33.4, b: 40.1 };
  P.ON = { a: 33.85, b: 35.25 };
  P.END = { a: 15.6 };                          // … jusqu'à HOOK.a, sur toute la scène : la fin raccorde à l'accroche
  // l'heure de course montrée dans une scène, au temps u de la scène
  P.raceTime = (seg, u) => {
    const d = seg.t1 - seg.t0;
    switch (seg.id) {
      case 'hook': return P.HOOK.a + P.HOOK.v * u;
      case 'xray': {
        const from = P.HOOK.a + P.HOOK.v * (P.seg('hook').t1 - P.seg('hook').t0);
        return u < P.REW ? lerp(from, P.XRAY.a, smooth(u / P.REW)) : P.XRAY.a + P.XRAY.v * Math.max(0, u - P.REW - P.XRAY.hold);
      }
      case 'you': {
        const from = P.raceTime(P.seg('xray'), P.seg('xray').t1 - P.seg('xray').t0);
        return u < P.REW ? lerp(from, P.YOU.a, smooth(u / P.REW)) : lerp(P.YOU.a, P.YOU.b, (u - P.REW) / (d - P.REW));
      }
      case 'off': return lerp(P.OFF.a, P.OFF.b, u / d);
      case 'on': return lerp(P.ON.a, P.ON.b, u / d);
      case 'end': return lerp(P.END.a, P.HOOK.a, u / d);
    }
    return 0;
  };
  P.speedAt = (seg, u) => (P.raceTime(seg, u + 0.01) - P.raceTime(seg, u)) / 0.01;
  P.rewinding = (seg, u) => (seg.id === 'xray' || seg.id === 'you') && u < P.REW;
  // l'instant du clip où la course montrée dans une scène passe l'heure t (null si jamais) — pour caler les sons
  P.clipTimeOf = (seg, t) => {
    const dur = seg.t1 - seg.t0, du = 0.0005;
    let prev = P.raceTime(seg, 0);
    for (let u = du; u <= dur + 1e-9; u += du) {
      const cur = P.raceTime(seg, u);
      if (prev < t && cur >= t && !P.rewinding(seg, u)) return seg.t0 + u - du + (du * (t - prev)) / (cur - prev);
      prev = cur;
    }
    return null;
  };
  return P;
});
