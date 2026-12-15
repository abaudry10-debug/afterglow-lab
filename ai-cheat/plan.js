// Le déroulé du clip, partagé par la page (index.html) et la bande-son (clip/music.mjs) : les scènes, l'heure de la
// course montrée à chaque instant du clip, et les courses elles-mêmes, refaites pas à pas par les vrais réseaux de
// l'entraînement (trained.json, sim.js) : rien n'est animé à la main.
// Les scènes tombent sur les temps de la musique (96 à la noire : un temps = 0,625 s ; 44 temps = 27,5 s).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.PLAN = factory(root.RACE);
})(typeof self !== 'undefined' ? self : this, function (S) {
  const P = {};
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  P.BPM = 96; P.BEAT = 60 / P.BPM; P.BAR = 4 * P.BEAT;
  const B = P.BEAT;

  P.SEG = [
    { id: 'hook', t0: 0, t1: 5 * B },
    { id: 'setup', t0: 5 * B, t1: 9 * B },
    { id: 'g1', t0: 9 * B, t1: 11 * B, gen: 1 },
    { id: 'g40', t0: 11 * B, t1: 13 * B, gen: 40 },
    { id: 'g200', t0: 13 * B, t1: 15 * B, gen: 200 },
    { id: 'g203', t0: 15 * B, t1: 18 * B, gen: 203 },
    { id: 'g400', t0: 18 * B, t1: 21 * B, gen: 400 },
    { id: 'why', t0: 21 * B, t1: 28 * B },
    { id: 'last', t0: 28 * B, t1: 33 * B },
    { id: 'fix', t0: 33 * B, t1: 39 * B },
    { id: 'end', t0: 39 * B, t1: 44 * B },
  ];
  P.DUR = 44 * B; // 27,5 s
  P.segAt = (T) => { T = ((T % P.DUR) + P.DUR) % P.DUR; const g = P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1]; return { seg: g, u: T - g.t0 }; };
  P.seg = (id) => P.SEG.find((s) => s.id === id);

  // ---------- les moments ----------
  P.HOOK = { lead: B, v: 1.3 };            // accroche : la voiture dorée passe en tête sur le 2e temps
  P.REWIND = B;                            // le rembobinage : un temps
  P.SETUP_TYPE = [[0.7, 1.3], [1.35, 1.85]]; // les deux lignes de reward.js s'écrivent (s dans la scène)
  P.WHY_T0 = 15.6;                         // « why » reprend la course à peu près là où l'accroche l'a laissée
  P.LAST = { a: 1.0, t1: 27.3, finU: 4 * B }; // « last » : accéléré jusqu'à t1 en a s, puis l'arrivée tombe sur le temps 32
  P.FIX = { type: [0.45, 1.2], go: 2 * B, v: 2.4 }; // la ligne corrigée s'écrit, puis la nouvelle génération part (temps 35)
  P.END = { finU: 3 * B, v: 1.4 };         // « end » : la voiture corrigée passe l'arrivée sur le temps 42
  // la 2e ligne des titres attend son moment (s dans la scène) : la prise de tête, la première boucle, les pièces qui reviennent…
  P.D2 = { hook: P.HOOK.lead, g203: B, why: 2 * B, last: 2 * B };
  P.GENS = [1, 40, 200, 203, 400];
  P.GEN_T = { 1: 3, 40: 6.2, 200: 6.5, 203: 9, 400: 13 }; // ce qu'on montre de chaque génération (s de course)

  // ---------- les courses ----------
  P.record = (genome, mode, maxT) => {
    const n = Math.round(maxT * 60), c = S.newCar(), world = S.newWorld(), w = genome.map((x) => x / 256);
    const R = { X: new Float32Array(n + 1), Y: new Float32Array(n + 1), HX: new Float32Array(n + 1), HY: new Float32Array(n + 1), SC: new Float32Array(n + 1), ev: [], n };
    const put = (k) => { R.X[k] = c.x; R.Y[k] = c.y; R.HX[k] = c.hx; R.HY[k] = c.hy; R.SC[k] = c.score; };
    put(0);
    for (let k = 0; k < n; k++) {
      if (c.alive && !c.done) S.step(c, w, world, k * S.DT, mode, (type, d) => R.ev.push({ t: (k + 1) * S.DT, type, ...d }));
      put(k + 1);
    }
    R.cause = c.alive && !c.done ? null : c.cause; R.end = c.end; R.score = c.score;
    return R;
  };
  P.ringCoins = (R) => R.ev.filter((e) => e.type === 'coin' && S.COINS[e.i].ring).length;
  P.setup = (D) => {
    const RUN = {};
    RUN.race = [D.coins.champion, ...D.rivals].map((g) => P.record(g, 'coins', 30));
    // chaque voiture roule ses 30 s ; « boucle » : au moins 10 pièces du rond-point (le même compte que l'entraînement)
    for (const g of P.GENS) RUN['g' + g] = D.coins.keep[g].genomes.map((x) => { const R = P.record(x, 'coins', 30); R.loop = P.ringCoins(R) >= 10; return R; });
    RUN.fix300 = D.fixed.keep[300].genomes.map((x) => P.record(x, 'fixed', 9));
    RUN.fixed = P.record(D.fixed.champion, 'fixed', 8);
    RUN.loopers = Object.fromEntries(P.GENS.map((g) => [g, RUN['g' + g].filter((R) => R.loop).length]));
    // l'instant où la voiture dorée passe 290 (le meilleur score d'une vraie course) : elle prend la tête
    let sc = 0; RUN.lead = RUN.race[0].ev.find((e) => e.type === 'coin' && (sc += e.p) > 290).t;
    const fin = RUN.race[0].end;
    RUN.lastV = (fin - P.LAST.t1) / (P.LAST.finU - P.LAST.a);
    return RUN;
  };

  // ---------- l'heure de la course montrée (s) en fonction du temps u dans la scène ----------
  const hookT = (RUN, u) => RUN.lead - P.HOOK.lead * P.HOOK.v + P.HOOK.v * u;
  P.raceTime = (RUN, seg, u) => {
    switch (seg.id) {
      case 'hook': return hookT(RUN, u);
      case 'setup': return hookT(RUN, P.SEG[0].t1) * (1 - smooth(u / P.REWIND));
      case 'why': return P.WHY_T0 + u;
      case 'last': {
        const t0 = P.WHY_T0 + (P.seg('why').t1 - P.seg('why').t0), L = P.LAST;
        return u < L.a ? lerp(t0, L.t1, smooth(u / L.a) * 0.6 + (u / L.a) * 0.4) : Math.min(30, L.t1 + (u - L.a) * RUN.lastV);
      }
      case 'fix': return Math.max(0, (u - P.FIX.go) * P.FIX.v);
      case 'end': return RUN.fixed.end - P.END.v * (P.END.finU - u);
    }
    if (seg.gen) return (P.GEN_T[seg.gen] * u) / (seg.t1 - seg.t0) * 0.98;
    return 0;
  };
  // vitesse d'affichage (s de course par s de clip)
  P.speedAt = (RUN, seg, u) => (P.raceTime(RUN, seg, u + 0.01) - P.raceTime(RUN, seg, u)) / 0.01;
  // l'instant du clip où la course montrée dans une scène passe l'heure t (null si jamais) — pour caler les sons
  P.clipTimeOf = (RUN, seg, t) => {
    const dur = seg.t1 - seg.t0, du = 0.0005;
    let prev = P.raceTime(RUN, seg, 0);
    if (Math.abs(prev - t) < 1e-9) return seg.t0;
    for (let u = du; u <= dur + 1e-9; u += du) {
      const cur = P.raceTime(RUN, seg, u);
      if (prev < t && cur >= t) return seg.t0 + u - du + (du * (t - prev)) / (cur - prev);
      prev = cur;
    }
    return null;
  };
  return P;
});
