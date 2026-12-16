// « The car behind you is cheating » : la course, partagée tel quel par la page (window.BAND) et par Node (clip/).
//
// Quatre voitures font 3 tours d'un circuit fermé. Chacune roule sur la même ligne de course, avec la même limite de
// vitesse en virage ; seule leur « adresse » diffère (YOU = 1, les autres un peu moins). Le rubber banding tient en
// UNE ligne, celle qu'on montre à l'écran :  speed *= 1 + 0.25 * gap;  (gap : secondes de retard sur le 1er)
// La même course est simulée deux fois : avec la ligne (ON) et sans (OFF). Tout est déterministe (pas de hasard),
// la page et la bande-son refont exactement les mêmes courses.
// Unités : pixels d'art (×4 à l'écran), secondes. x vers la droite, y vers le BAS.
(function (root) {
  const S = {};
  S.W = 270; S.H = 240;
  S.DT = 1 / 60;
  S.HALF = 13;                 // demi-largeur de la route
  S.VTOP = 74;                 // px/s en ligne droite
  S.ALAT = 120;                // adhérence : vitesse max en virage = sqrt(ALAT / courbure)
  S.ACC = 55; S.BRAKE = 140;   // px/s²
  S.LAPS = 3;
  S.KMH = 3.4;                 // l'affichage du compteur : km/h = px/s × 3,4
  S.BAND = 0.25;               // speed *= 1 + BAND * gap
  S.LINE = 'speed *= 1 + 0.25 * gap;';
  S.GAPV = 67;                 // px parcourus par seconde en moyenne : convertit l'écart en secondes
  S.CARS = [
    { name: 'YOU', col: 'gold', skill: 1.0, lane: -1.5 },
    { name: 'PINK', col: 'pink', skill: 0.94, lane: 5.5 },
    { name: 'BLUE', col: 'blue', skill: 0.89, lane: -7 },
    { name: 'GREEN', col: 'green', skill: 0.85, lane: 2 },
  ];
  // deux fautes, les mêmes dans les deux courses : YOU au 1er tour, PINK au 2e (des tête-à-queue)
  S.SPINS = [{ car: 0, t: 5.2, dur: 1.1 }, { car: 1, t: 16, dur: 1.8 }];

  // ---------- le circuit : une boucle fermée lissée (Catmull-Rom), parcourue dans le sens des aiguilles ----------
  S.CTRL = [
    [62, 208], [30, 176], [30, 104], [44, 56], [86, 34], [128, 52], [146, 96], [172, 112],
    [204, 92], [222, 50], [246, 66], [244, 150], [228, 196], [186, 214], [122, 216],
  ];
  {
    const P = S.CTRL, n = P.length, pts = [];
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let k = 0; k < 120; k++) {
        const t = k / 120, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    // rééchantillonné tous les 0,5 px
    const raw = [0];
    for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; raw.push(raw[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const LEN = raw[raw.length - 1], STEP = 0.5, M = Math.floor(LEN / STEP);
    const X = new Float64Array(M), Y = new Float64Array(M);
    let j = 0;
    for (let i = 0; i < M; i++) {
      const s = (i * LEN) / M;
      while (raw[j + 1] < s) j++;
      const a = pts[j], b = pts[(j + 1) % pts.length], u = (s - raw[j]) / (raw[j + 1] - raw[j]);
      X[i] = a[0] + (b[0] - a[0]) * u; Y[i] = a[1] + (b[1] - a[1]) * u;
    }
    S.LEN = LEN; S.M = M; S.X = X; S.Y = Y; S.DS = LEN / M;
    // direction et courbure (lissées)
    const HX = new Float64Array(M), HY = new Float64Array(M), K = new Float64Array(M);
    for (let i = 0; i < M; i++) {
      const a = (i - 4 + M) % M, b = (i + 4) % M, dx = X[b] - X[a], dy = Y[b] - Y[a], d = Math.hypot(dx, dy);
      HX[i] = dx / d; HY[i] = dy / d;
    }
    for (let i = 0; i < M; i++) {
      const a = (i - 6 + M) % M, b = (i + 6) % M;
      let da = Math.atan2(HY[b], HX[b]) - Math.atan2(HY[a], HX[a]);
      while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      K[i] = da / (12 * S.DS);
    }
    const KS = new Float64Array(M);
    for (let i = 0; i < M; i++) { let s = 0; for (let k = -10; k <= 10; k++) s += K[(i + k + M) % M]; KS[i] = s / 21; }
    S.HX = HX; S.HY = HY; S.K = KS;
    // la vitesse limite de la ligne de course : virages, puis freinage et accélération possibles (aller-retour)
    const V = new Float64Array(M);
    for (let i = 0; i < M; i++) V[i] = Math.min(S.VTOP, Math.sqrt(S.ALAT / Math.max(1e-6, Math.abs(KS[i]))));
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < M; i++) { const p = V[(i - 1 + M) % M]; V[i] = Math.min(V[i], Math.sqrt(p * p + 2 * S.ACC * 1.3 * S.DS)); }
      for (let i = M - 1; i >= 0; i--) { const n2 = V[(i + 1) % M]; V[i] = Math.min(V[i], Math.sqrt(n2 * n2 + 2 * S.BRAKE * 0.8 * S.DS)); }
    }
    S.V = V;
  }
  const idx = (s) => { s = ((s % S.LEN) + S.LEN) % S.LEN; return s / S.DS; };
  S.at = (s) => {
    const f = idx(s), i = Math.floor(f) % S.M, j = (i + 1) % S.M, u = f - Math.floor(f);
    return { x: S.X[i] + (S.X[j] - S.X[i]) * u, y: S.Y[i] + (S.Y[j] - S.Y[i]) * u, hx: S.HX[i], hy: S.HY[i], k: S.K[i], v: S.V[i] + (S.V[j] - S.V[i]) * u };
  };
  // la ligne de départ / d'arrivée : sur la ligne droite du bas
  S.S_LINE = (() => { let best = 0, bx = 1e9; for (let i = 0; i < S.M; i++) if (S.Y[i] > 200 && Math.abs(S.X[i] - 150) < bx) { bx = Math.abs(S.X[i] - 150); best = i; } return best * S.DS; })();

  // ---------- une course ----------
  // band : true = la ligne est là (ON), false = supprimée (OFF). Enregistre chaque pas (1/60 s).
  S.race = (band, T = 62) => {
    const n = Math.round(T / S.DT), cars = S.CARS.map((c, i) => ({ ...c, i, d: -i * 9, v: 0, m: 1, rank: i + 1, fin: -1, spin: 0 }));
    const rec = cars.map(() => ({ d: new Float32Array(n + 1), v: new Float32Array(n + 1), m: new Float32Array(n + 1), gap: new Float32Array(n + 1), rank: new Uint8Array(n + 1), spin: new Float32Array(n + 1) }));
    const events = [];
    const put = (k) => cars.forEach((c, j) => { const r = rec[j]; r.d[k] = c.d; r.v[k] = c.v; r.m[k] = c.m; r.gap[k] = c.gap ?? 0; r.rank[k] = c.rank; r.spin[k] = c.spin; });
    const rankAll = () => { const o = cars.slice().sort((a, b) => (a.fin >= 0 && b.fin >= 0 ? a.fin - b.fin : b.d - a.d)); o.forEach((c, r) => (c.rank = r + 1)); };
    rankAll(); put(0);
    const RACE = S.LAPS * S.LEN;
    for (let k = 0; k < n; k++) {
      const t = (k + 1) * S.DT;
      const before = cars.map((c) => c.rank);
      const lead = Math.max(...cars.map((c) => c.d));
      for (const c of cars) {
        // ce que la voiture vise : la limite du circuit × son adresse × la ligne de rubber banding (si elle est là)
        c.gap = Math.max(0, lead - c.d) / S.GAPV;
        const target = band && c.fin < 0 ? 1 + S.BAND * c.gap : 1;
        c.m += (target - c.m) * Math.min(1, S.DT * 2.5);
        let want = S.at(S.S_LINE + c.d + 6).v * c.skill * c.m;
        // le tête-à-queue
        const sp = S.SPINS.find((q) => q.car === c.i && t >= q.t && t < q.t + q.dur);
        if (sp) {
          if (!c.spinning) { c.spinning = true; events.push({ t, type: 'spin', car: c.i }); }
          c.spin = (t - sp.t) / sp.dur; want = 0;
        } else if (c.spinning) { c.spinning = false; c.spin = 0; }
        const a = want > c.v ? S.ACC * (c.v < 20 ? 1.4 : 1) : -(c.spinning ? S.BRAKE * 0.9 : S.BRAKE);
        c.v = want > c.v ? Math.min(want, c.v + a * S.DT) : Math.max(want, c.v + a * S.DT);
        if (c.fin >= 0) c.v = Math.max(18, c.v * (1 - S.DT * 0.8)); // tour de décélération après l'arrivée
        const d0 = c.d;
        c.d += c.v * S.DT;
        if (c.fin < 0 && d0 < RACE && c.d >= RACE) { c.fin = t - (c.d - RACE) / Math.max(1e-6, c.v); events.push({ t: c.fin, type: 'finish', car: c.i }); }
        const lap0 = Math.floor(d0 / S.LEN), lap1 = Math.floor(c.d / S.LEN);
        if (lap1 > lap0 && lap1 > 0 && lap1 < S.LAPS) events.push({ t, type: 'lap', car: c.i, lap: lap1 + 1 });
      }
      rankAll();
      cars.forEach((c, j) => { if (c.rank < before[j] && c.fin < 0) events.push({ t, type: 'pass', car: c.i, rank: c.rank }); });
      put(k + 1);
    }
    return { n, rec, events, fin: cars.map((c) => c.fin) };
  };
  // l'état d'une voiture à l'instant t (interpolé)
  S.state = (R, j, t) => {
    const r = R.rec[j], f = Math.max(0, Math.min(R.n, t / S.DT)), i = Math.min(R.n - 1, Math.floor(f)), u = f - i;
    const d = r.d[i] + (r.d[i + 1] - r.d[i]) * u;
    return { d, v: r.v[i] + (r.v[i + 1] - r.v[i]) * u, m: r.m[i] + (r.m[i + 1] - r.m[i]) * u, gap: r.gap[i] + (r.gap[i + 1] - r.gap[i]) * u, rank: r.rank[Math.round(f)], spin: r.spin[i] + (r.spin[i + 1] - r.spin[i]) * u };
  };
  // la position sur la piste (avec la voie de la voiture), et la direction
  S.pose = (d, lane) => {
    const p = S.at(S.S_LINE + d);
    // un peu vers l'intérieur dans les virages (la ligne de course)
    const off = lane * (1 - Math.min(0.6, Math.abs(p.k) * 14)) + Math.sign(p.k) * Math.min(4, Math.abs(p.k) * 90);
    return { x: p.x - p.hy * off, y: p.y + p.hx * off, hx: p.hx, hy: p.hy };
  };

  root.BAND = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
