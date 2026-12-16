// Le déroulé du clip « Pick a bird », partagé par la page (index.html) et la bande-son (clip/sound.mjs) : les scènes,
// l'heure de la course montrée à chaque instant du clip, et les vols eux-mêmes, refaits pas à pas par les vrais réseaux
// de l'entraînement (trained.json, sim.js) : rien n'est animé à la main.
// Une seule course du début à la fin : la génération 11, la première où un oiseau passe les 50 portes.
// Les scènes tombent sur les temps de la musique (120 à la noire : un temps = 0,5 s ; 52 temps = 26 s).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.PLAN = factory(root.FLIGHT);
})(typeof self !== 'undefined' ? self : this, function (S) {
  const P = {};
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  P.BPM = 120; P.BEAT = 60 / P.BPM; P.BAR = 4 * P.BEAT;
  const B = P.BEAT;
  P.DUR = 52 * B; // 26 s
  P.GEN = 11;
  P.SEG = [
    { id: 'hook', t0: 0, t1: 9 * B },
    { id: 'eyes', t0: 9 * B, t1: 16 * B },
    { id: 'brain', t0: 16 * B, t1: 29 * B },
    { id: 'wall', t0: 29 * B, t1: 35 * B },
    { id: 'slow', t0: 35 * B, t1: 41 * B },
    { id: 'finish', t0: 41 * B, t1: 46 * B },
    { id: 'end', t0: 46 * B, t1: 52 * B },
  ];
  P.segAt = (T) => { const g = P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1]; return { seg: g, u: T - g.t0 }; };
  P.seg = (id) => P.SEG.find((s) => s.id === id);

  // ---------- l'heure de la course (s) à chaque instant du clip (s) ----------
  // des repères (clip, course) reliés par une courbe monotone (Fritsch-Carlson) : temps réel au début, accéléré
  // ×5 environ pendant le cerveau, ralenti ×0,3 sur la porte 49, puis l'arrivée sur un temps fort.
  P.CRASH49 = 50.975; P.FINISH = 52.358; // vus dans la vraie course (vérifiés par setup)
  P.KEYS = [
    [0, 0.4], [9 * B, 4.9],          // l'accroche : temps réel (1er gros crash à 0,8 s)
    [16 * B, 12.4],                  // les yeux : ça accélère
    [29 * B, 46.2],                  // le cerveau : ×5
    [35 * B, 50.35],                 // la porte 49 arrive, ça ralentit
    [38 * B, P.CRASH49],             // le mur : 6 crashs sur le temps 38
    [44 * B, P.FINISH],              // l'arrivée sur le temps 44
    [52 * B, 57.4],
  ];
  {
    const K = P.KEYS, n = K.length, d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]); // moyenne harmonique : jamais de dépassement
    m[0] = 1; // l'accroche démarre à vitesse réelle
    P.raceTime = (T) => {
      T = clamp(T, 0, P.DUR);
      let i = 0; while (i < n - 2 && T > K[i + 1][0]) i++;
      const h = K[i + 1][0] - K[i][0], s = (T - K[i][0]) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * K[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * K[i + 1][1] + (s3 - s2) * h * m[i + 1];
    };
  }
  P.speedAt = (T) => (P.raceTime(T + 0.005) - P.raceTime(T - 0.005)) / 0.01;
  P.clipTimeOf = (r) => { // l'instant du clip où la course passe l'heure r
    let a = 0, b = P.DUR; if (r <= P.raceTime(0)) return 0;
    for (let k = 0; k < 60; k++) { const m = (a + b) / 2; P.raceTime(m) < r ? (a = m) : (b = m); }
    return (a + b) / 2;
  };

  // ---------- les vols ----------
  // chaque oiseau : sa hauteur à chaque pas (1/120 s), ses battements, ses portes, sa fin
  P.fly = (genome, i) => {
    const w = genome.map((x) => x / 256), b = S.newBird(i), n = S.STEPS;
    const Y = new Float32Array(n + 1), flaps = [], gates = [];
    Y[0] = b.y; let k = 0;
    for (; k < n && b.alive && !b.done; k++) {
      S.step(b, w, (type, d) => { if (type === 'flap') flaps.push(k * S.DT); if (type === 'gate') gates.push((k + 1) * S.DT); });
      Y[k + 1] = b.y;
    }
    for (let j = k + 1; j <= n; j++) Y[j] = b.y;
    return { i, w, Y, flaps, gates, end: b.at, cause: b.cause, vyEnd: b.vy, yEnd: b.y, done: b.done, passed: b.gates, last: k };
  };
  P.HUES = Array.from({ length: 100 }, (_, i) => (i * 137.508 + 200) % 360);
  P.setup = (D) => {
    const R = {};
    R.birds = D.keep[P.GEN].map((g, i) => P.fly(g, i));
    R.winner = R.birds.findIndex((b) => b.done);
    if (R.birds.filter((b) => b.done).length !== 1) throw new Error('il faut exactement 1 oiseau arrivé');
    const w49 = R.birds.filter((b) => b.cause && b.cause !== 'finish' && b.passed === 48);
    if (Math.abs(w49[0].end - P.CRASH49) > 0.01 || Math.abs(R.birds[R.winner].end - P.FINISH) > 0.01) throw new Error('repères de course à revoir');
    R.at49 = w49.length;
    // les cerveaux montrés : le meilleur de la génération 1, le meilleur de la 4 (le 1er à atteindre la porte 49), le gagnant
    const bestOf = (g) => { const fl = D.keep[g].map((x, i) => P.fly(x, i)); let bi = 0; fl.forEach((f, i) => { if (f.passed > fl[bi].passed || (f.passed === fl[bi].passed && f.end > fl[bi].end)) bi = i; }); return fl[bi]; };
    R.brains = [{ gen: 1, w: bestOf(1).w, gate: bestOf(1).passed + 1 }, { gen: 4, w: bestOf(4).w, gate: bestOf(4).passed + 1 }, { gen: P.GEN, w: R.birds[R.winner].w, gate: 50 }];
    R.hist = D.hist;
    // les événements du clip (pour le son et l'interface)
    R.events = [];
    for (const b of R.birds) {
      if (b.cause && b.cause !== 'finish') R.events.push({ r: b.end, type: 'crash', bird: b.i, cause: b.cause });
      for (const g of b.gates) if (b.i === R.winner) R.events.push({ r: g, type: 'gate', bird: b.i, n: b.gates.indexOf(g) + 1 });
    }
    R.events.push({ r: R.birds[R.winner].end, type: 'finish', bird: R.winner });
    R.events.sort((a, b) => a.r - b.r);
    for (const e of R.events) e.T = P.clipTimeOf(e.r);
    R.aliveAt = (r) => R.birds.filter((b) => !b.cause || b.cause === 'finish' || b.end > r).length;
    return R;
  };
  // la hauteur d'un oiseau à l'heure r de la course (interpolée entre deux pas)
  P.yAt = (b, r) => { const k = clamp(r / S.DT, 0, S.STEPS), i = Math.min(S.STEPS - 1, Math.floor(k)), f = k - i; return b.Y[i] + (b.Y[i + 1] - b.Y[i]) * f; };
  // le temps écoulé depuis le dernier battement (pour l'aile)
  P.sinceFlap = (b, r) => { let lo = 0, hi = b.flaps.length - 1, best = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (b.flaps[m] <= r) { best = m; lo = m + 1; } else hi = m - 1; } return best < 0 ? 9 : r - b.flaps[best]; };
  P.scroll = (r) => S.V * r; // le monde a défilé de V·r px
  return P;
});
