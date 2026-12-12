// La chronologie du clip « AI learns to jump » (25 s, la fin raccorde au début) : quelle génération on montre, à quel
// instant de sa course (temps de simulation s), avec quelle caméra. Partagé par la page et par Node (clip/music.mjs).
//
// Les courses viennent de trained.json (les vrais réseaux de l'entraînement) et sont rejouées par sim.js.
// Le jeu n'est jamais accéléré (règle de l'auteur) : temps réel, sauf un ralenti au petit saut de la génération 91.
(function (root) {
  const C = {};
  C.DUR = 25;              // = 13 mesures à 124,8 (voir C.SEG)
  C.GENS = [1, 10, 80, 91, 1000];

  // ---------- outils ----------
  // interpolation monotone (Fritsch-Carlson) : le temps de simulation en fonction du temps du segment, sans à-coups
  function pchip(pts) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), n = xs.length;
    const h = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
    m[0] = pts[0][2] ?? d[0];
    m[n - 1] = pts[n - 1][2] ?? d[n - 2];
    for (let i = 1; i < n - 1; i++) if (pts[i][2] !== undefined) m[i] = pts[i][2];
    const f = (x) => {
      if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
      if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
      let i = 0;
      while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
    };
    return f;
  }
  C.pchip = pchip;
  // le temps de simulation à partir d'un profil de vitesse : clés [u, v] ; entre deux clés la vitesse passe de l'une à
  // l'autre en douceur (smoothstep, intégré exactement) ; avant la 1re et après la dernière, elle reste constante
  function speedWarp(s0, keys) {
    return (u) => {
      const [u0, v0] = keys[0];
      if (u <= u0) return s0 + v0 * (u - u0);
      let s = s0;
      for (let i = 0; i < keys.length - 1; i++) {
        const [a, va] = keys[i], [b, vb] = keys[i + 1];
        const x = Math.min(1, (u - a) / (b - a)), x3 = x * x * x;
        s += (b - a) * (va * x + (vb - va) * (x3 - (x3 * x) / 2));
        if (u <= b) return s;
      }
      const [a, va] = keys[keys.length - 1];
      return s + va * (u - a);
    };
  }
  C.speedWarp = speedWarp;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  C.clamp = clamp; C.smooth = smooth; C.lerp = lerp;
  // caméra : images clés [u, cx, cy, z] ; le point (cx, cy) du monde est montré en (540, C.AY) à l'écran, zoom z
  C.AY = 970;
  const camTrack = (keys) => (u) => {
    if (u <= keys[0][0]) return { cx: keys[0][1], cy: keys[0][2], z: keys[0][3] };
    for (let i = 0; i < keys.length - 1; i++) {
      const [a, ...A] = keys[i], [b, ...B] = keys[i + 1];
      if (u <= b) {
        const k = smooth((u - a) / (b - a));
        // le zoom se fait en géométrique (plus naturel) et le cadrage suit le zoom
        const z = A[2] * Math.pow(B[2] / A[2], k);
        const kz = A[2] === B[2] ? k : (1 / A[2] - 1 / z) / (1 / A[2] - 1 / B[2]);
        return { cx: lerp(A[0], B[0], kz), cy: lerp(A[1], B[1], kz), z };
      }
    }
    const L = keys[keys.length - 1];
    return { cx: L[1], cy: L[2], z: L[3] };
  };
  // les cadrages : tout le parcours (marges : 40 px à gauche, 80 px à droite pour les boutons des applis), le plafond
  const FULL = [133.33, 168, 3.75];
  const CEIL = [128, 160, 8];
  const START = [60, 58, 8];   // la foule au départ (1re image)
  C.FULL = FULL; C.CEIL = CEIL; C.START = START;
  C.S0 = 0.3;                 // l'instant de la course de la génération 1 montré à la 1re image (déjà la pagaille)

  // ---------- les segments ----------
  // gen : la génération ; warp(u) : temps de simulation ; cam(u) ; slow : intervalle de ralenti (en u)
  // le montage suit la musique : 124,8 à la noire, 13 mesures = 25 s ; chaque génération commence sur un temps fort
  C.BPM = 124.8;
  C.BEAT = 60 / C.BPM;
  C.BAR = 4 * C.BEAT;            // 1,923 s
  const bar = (b) => b * C.BAR;
  C.SEG = [
    // génération 1 (mesures 0-1) : du hasard pur ; tout le monde est mort à 3,65 s
    { id: 'gen1', gen: 1, t0: 0, t1: bar(2), warp: (u) => C.S0 + u, cam: camTrack([[0, ...START], [0.9, ...START], [2.2, ...FULL]]) },
    // génération 10 (mesures 2-3) : ils sautent les trous… et s'empalent la tête dans le plafond (trop haut)
    { id: 'gen10', gen: 10, t0: bar(2), t1: bar(4), warp: (u) => 0.25 + u,
      cam: camTrack([[0, ...FULL], [1.65, ...FULL], [2.5, ...CEIL]]) },
    // génération 80 (mesure 4) : ils ne sautent plus… et marchent dans la pique (trop bas)
    { id: 'gen80', gen: 80, t0: bar(4), t1: bar(5), warp: (u) => 2.45 + u, cam: camTrack([[0, ...CEIL]]) },
    // génération 91 (mesures 5-7) : un seul fait un tout petit saut, au ralenti (×0,25) ; sommet entre les piques
    // (s = 3,86) sur le 4e temps de la mesure 5, retour au temps réel à l'atterrissage (s = 4,083) sur le 1er temps
    // de la mesure 6, puis il file jusqu'à l'os (s = 6,95), touché sur le 3e temps de la mesure 7
    { id: 'gen91', gen: 91, t0: bar(5), t1: bar(8), hero: 36,
      warp: speedWarp(3.10, [[0, 1], [0.30, 1], [0.764, 0.25], [1.678, 0.25], [1.941, 1]]),
      cam: camTrack([[0, ...CEIL], [2.29, ...CEIL], [3.19, 120, 205, 5.4], [3.94, 160, 236, 5.0], [6, 160, 236, 5.0]]) },
    // génération 1000 (mesures 8-11) : la course parfaite ; 89 sur 100 arrivent à l'os
    // (on saute ses 0,164 premières secondes : le premier arrive à l'os, s = 5,933, sur le 1er temps de la mesure 11)
    { id: 'gen1000', gen: 1000, t0: bar(8), t1: bar(12), warp: (u) => 5.9333333 - 3 * C.BAR + u, cam: camTrack([[0, ...FULL]]) },
    // mesure 12 : la caméra revient au départ, la génération 1 apparaît et ses 0,3 premières secondes se jouent :
    // à T = 25 on retombe exactement sur la 1re image (même instant de course, même cadrage)
    { id: 'loop', gen: 1, t0: bar(12), t1: bar(13), warp: (u) => Math.max(0, u - (C.BAR - C.S0)),
      cam: camTrack([[0, ...FULL], [0.2, ...FULL], [1.4, ...START]]) },
  ];
  C.segAt = (T) => {
    T = ((T % C.DUR) + C.DUR) % C.DUR;
    const seg = C.SEG.find((g) => T >= g.t0 && T < g.t1) ?? C.SEG[C.SEG.length - 1];
    return { seg, u: T - seg.t0, T };
  };
  C.speedAt = (seg, u) => (seg.warp(u + 1e-4) - seg.warp(u - 1e-4)) / 2e-4;
  // instant du segment (u) où la simulation passe s en avançant ; null si jamais
  C.uOf = (seg, s) => {
    const dur = seg.t1 - seg.t0;
    let prev = seg.warp(0);
    if (prev >= s) return prev === s ? 0 : null;
    for (let u = 0.002; u <= dur + 1e-9; u += 0.002) {
      const cur = seg.warp(u);
      if (prev < s && cur >= s) return u - 0.002 + (0.002 * (s - prev)) / (cur - prev);
      prev = cur;
    }
    return null;
  };

  // ---------- les courses ----------
  // S : sim.js ; trained : le contenu de trained.json. Rejoue chaque génération montrée et vérifie qu'on retombe
  // exactement sur les scores de l'entraînement.
  C.build = (S, trained) => {
    const runs = {};
    for (const g of C.GENS) {
      const K = trained.keep[g];
      const genomes = K.genomes.map((w) => w.map((x) => x / 256));
      const R = S.runGeneration(genomes, true);
      const same = R.fitness.every((f, i) => f === K.fitness[i]);
      if (!same) throw new Error(`génération ${g} : la course rejouée ne retombe pas sur l'entraînement`);
      runs[g] = R;
    }
    C.runs = runs;
    C.trained = trained;
    return runs;
  };
  // état d'un Pixel à l'instant s (interpolé entre deux pas de 1/60 s)
  C.state = (R, i, s) => {
    const n = R.rec.x.length - 1;
    const f = clamp(s * 60, 0, n), k = Math.min(n - 1, Math.floor(f)), t = f - k;
    const a = R.agents[i];
    const endS = a.end / 60;
    const x = lerp(R.rec.x[k][i], R.rec.x[k + 1][i], t), y = lerp(R.rec.y[k][i], R.rec.y[k + 1][i], t);
    return { x, y, vx: R.rec.vx[Math.min(n, k + 1)][i], ground: !!R.rec.ground[Math.min(n, k + 1)][i], k, f,
      gone: s >= endS ? s - endS : null, cause: a.cause, done: a.done, hit: a.hit, end: endS };
  };
  // les événements d'une course, en temps de simulation : [{ s, i, type }]
  C.events = (R) => R.rec.ev.map((e) => ({ s: e.k / 60, i: e.i, type: e.type }));

  // les bruitages et repères en temps du clip : chaque événement de chaque segment, au moment où le temps du segment
  // le croise en avançant (le ralenti étire, rien ne recule)
  C.cues = () => {
    const out = [];
    for (const seg of C.SEG) {
      if (seg.id === 'loop') continue;
      const R = C.runs[seg.gen];
      for (const e of C.events(R)) {
        const u = C.uOf(seg, e.s);
        if (u === null) continue;
        const T = seg.t0 + u;
        if (T >= seg.t1) continue;
        const st = C.state(R, e.i, e.s);
        out.push({ T, seg: seg.id, gen: seg.gen, i: e.i, type: e.type, x: st.x, y: st.y, hero: seg.hero === e.i,
          v: clamp(C.speedAt(seg, u), 0, 1), hit: R.agents[e.i].hit });
      }
    }
    return out.sort((a, b) => a.T - b.T);
  };

  root.JUMP_CLIP = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
