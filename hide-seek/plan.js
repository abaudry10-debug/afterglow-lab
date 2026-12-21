// Le déroulé du clip « AI played hide and seek 380 million times » (AI Found a Loophole #1),
// partagé par la page (index.html) et la bande-son (clip/music.mjs).
// Reconstitution de l'expérience d'OpenAI (Baker et al., 2019, « Emergent Tool Use From Multi-Agent Autocurricula ») :
// un seul plan, une seule arène, les parties se succèdent pendant que le compteur grimpe :
//   partie 1 : on court, on est trouvé ; 25 M : les cacheurs bloquent les portes avec des caisses ;
//   100 M : les chercheurs poussent une rampe contre le mur ; 110 M : les cacheurs verrouillent la rampe d'abord ;
//   380 M : un chercheur monte sur la rampe verrouillée, grimpe sur une caisse et « surfe » dessus jusqu'au fort.
// Les étapes et leurs nombres de parties sont ceux de l'article ; l'arène, les personnages et les trajets sont inventés
// (2 cacheurs, 1 chercheur : simplification). 120 à la noire, 23 s = 46 temps (la dernière mesure n'a que 2 temps).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.BPM = 120; P.BEAT = 0.5; P.DUR = 23; P.FPS = 30;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const seg = (T, a, b) => sm((T - a) / (b - a));
  P.sm = sm; P.seg = seg; P.clamp = clamp;

  // ---------- les moments (secondes) ----------
  // chaque « reset » : tout ce qui bouge rétrécit, change de place à swap, et revient ; le compteur roule pendant ce temps
  P.K = {
    found1a: 0.55, found1b: 0.95,
    r1: 1.6,  lockA2: 3.25, lockB2: 3.4, wake2: 3.6, hidden2: 5.2,
    r2: 6.4,  found3: 8.95,
    r3: 9.6,  lockR4: 10.75, lockA4: 11.0, wake4: 11.0, deny4a: 11.85, deny4b: 12.25, lockB4: 12.05, hidden4: 12.4,
    r4: 13.0, surf0: 14.55, surf1: 16.35, jump5: 16.45, found5: 16.95,
    reveal: 17.6, back: 20.6, end1: 20.8, end2: 21.5,
    r5: 22.6,
  };
  const K = P.K;
  P.RESETS = [K.r1, K.r2, K.r3, K.r4, K.r5];
  P.SWAP = 0.15; P.RLEN = 0.32;
  const sw = (r) => r + P.SWAP;
  // le compteur de parties : chaque reset le fait rouler vers le palier suivant
  P.GAMES = [[0, 1], [K.r1, 25e6], [K.r2, 100e6], [K.r3, 110e6], [K.r4, 380e6], [K.r5, 1]];
  P.games = (T) => {
    let v = 1;
    for (let i = 0; i < P.GAMES.length; i++) {
      const [t, n] = P.GAMES[i]; if (T < t) break;
      if (n === 1) { v = 1; continue; }
      const prev = i > 0 ? P.GAMES[i - 1][1] : 1, d = i === 4 ? 0.9 : 0.6;
      const k = clamp((T - t) / d); const e = 1 - (1 - k) ** 3;
      v = Math.round(Math.exp(Math.log(Math.max(prev, 1)) + (Math.log(n) - Math.log(Math.max(prev, 1))) * e));
    }
    return v;
  };
  P.rolling = (T) => P.GAMES.some(([t, n], i) => n > 1 && T >= t && T < t + (i === 4 ? 0.9 : 0.6));

  // ---------- l'arène (unités du monde ; x vers la droite, y vers le spectateur, z vers le haut) ----------
  P.ARENA = { x0: 0.3, x1: 9.7, y0: 0.3, y1: 11.7 };
  P.WALLH = 0.6; P.BOXH = 0.6;
  // murs de la pièce : segments [x0, y0, x1, y1] (épaisseur 0.2), avec deux portes de 1,0
  P.WALLS = [
    [5.5, 0.3, 5.7, 2.4], [5.5, 3.4, 5.7, 4.9],   // mur gauche, porte L (y 2.4–3.4)
    [5.5, 4.7, 7.3, 4.9], [8.3, 4.7, 9.7, 4.9],   // mur de devant, porte F (x 7.3–8.3)
  ];
  const DOOR_L = [5.6, 2.9], DOOR_F = [7.8, 4.8];
  const HOME = { A: [4.3, 2.9], B: [7.8, 6.1], C: [3.2, 5.0], R: [2.0, 5.0] };
  P.RAMP = { len: 1.4, w: 1.0, h: 0.6 }; // monte vers +x
  P.rampZ = (ramp, x) => clamp((x - (ramp.x - P.RAMP.len / 2)) / P.RAMP.len) * P.RAMP.h;

  // ---------- les pistes : clés [T, x, y, z] lissées ; set() = saut instantané ----------
  function track(x, y, z = 0) {
    const keys = [[0, x, y, z]];
    const last = () => keys[keys.length - 1];
    const o = {
      keys,
      hold(T) { const l = last(); if (T > l[0]) keys.push([T, l[1], l[2], l[3]]); return o; },
      to(T, x, y, z = 0) { keys.push([T, x, y, z]); return o; },
      set(T, x, y, z = 0) { o.hold(T - 0.0005); keys.push([T, x, y, z]); return o; },
    };
    return o;
  }
  function at(tr, T) {
    const k = tr.keys;
    if (T <= k[0][0]) return { x: k[0][1], y: k[0][2], z: k[0][3] };
    for (let i = 0; i < k.length - 1; i++) {
      const a = k[i], b = k[i + 1];
      if (T < b[0]) { const e = b[0] - a[0] < 0.002 ? 1 : sm((T - a[0]) / (b[0] - a[0]));
        return { x: a[1] + (b[1] - a[1]) * e, y: a[2] + (b[2] - a[2]) * e, z: a[3] + (b[3] - a[3]) * e }; }
    }
    const l = k[k.length - 1]; return { x: l[1], y: l[2], z: l[3] };
  }
  P.at = at;

  // phase 1 : en plein air
  const H1 = track(3.8, 8.6), H2 = track(6.5, 9.8), SK = track(2.0, 9.6);
  const A = track(...HOME.A), B = track(...HOME.B), C = track(...HOME.C), R = track(...HOME.R);
  H1.to(1.0, 5.0, 8.1); H2.to(1.1, 8.0, 9.4); SK.to(1.2, 3.1, 9.2);

  // phase 2 (25 M) : les cacheurs tirent les caisses dans les portes et les verrouillent
  const p2 = sw(K.r1);
  H1.set(p2, 6.4, 2.9).hold(1.95).to(2.4, 4.95, 2.9).hold(2.45).to(3.2, 6.25, 2.9).to(4.4, 6.9, 2.2).to(6.0, 6.6, 3.2);
  A.hold(2.45).to(3.2, ...DOOR_L);
  H2.set(p2, 7.8, 3.9).hold(1.95).to(2.3, 7.8, 5.55).hold(2.35).to(3.1, 7.8, 4.15).to(4.3, 8.7, 3.4).to(6.0, 8.2, 2.4);
  B.hold(2.35).to(3.1, ...DOOR_F);
  SK.set(p2, 2.0, 9.6).hold(K.wake2).to(4.6, 4.4, 6.9).to(5.4, 7.0, 6.0).to(6.2, 9.0, 6.0);

  // phase 3 (100 M) : fort déjà construit ; le chercheur pousse la rampe contre le mur et saute dedans
  const p3 = sw(K.r2);
  H1.set(p3, 6.6, 2.4); H2.set(p3, 8.4, 2.0);
  A.set(p3, ...DOOR_L); B.set(p3, ...DOOR_F);
  SK.set(p3, 2.0, 7.2).to(7.2, 0.95, 5.0).hold(7.25).to(7.65, 1.6, 3.4).to(8.1, 3.55, 1.6)
    .to(8.45, 5.35, 1.6, 0.6).to(8.65, 5.9, 1.65, 1.05).to(8.85, 6.35, 1.75, 0);
  R.hold(7.25).to(7.65, 2.65, 3.4).to(8.1, 4.75, 1.6);
  H1.hold(8.6).to(9.2, 7.0, 2.7); H2.hold(8.6).to(9.2, 8.8, 2.4);

  // phase 4 (110 M) : un cacheur verrouille la rampe avant tout, puis on ferme les portes
  const p4 = sw(K.r3);
  A.set(p4, ...HOME.A); B.set(p4, ...HOME.B); R.set(p4, ...HOME.R);
  H1.set(p4, 6.4, 2.9).hold(9.85).to(10.2, 4.95, 2.9).hold(10.25).to(10.95, 6.25, 2.9).to(12.0, 6.9, 2.3).to(12.9, 6.6, 3.0);
  A.hold(10.25).to(10.95, ...DOOR_L);
  H2.set(p4, 7.8, 3.9).hold(9.8).to(10.15, 7.8, 5.6).to(10.7, 2.1, 5.75).hold(10.8).to(11.45, 7.8, 5.55).hold(11.5).to(12.0, 7.8, 4.15).to(12.9, 8.6, 3.0);
  B.hold(11.5).to(12.0, ...DOOR_F);
  SK.set(p4, 2.0, 9.6).hold(K.wake4).to(11.75, 0.95, 5.0).hold(12.6).to(13.0, 1.1, 6.0);

  // phase 5 (380 M) : tout est verrouillé… sauf une caisse. Rampe → caisse → surf → saut dans le fort
  const p5 = sw(K.r4);
  A.set(p5, ...DOOR_L); B.set(p5, ...DOOR_F);
  H1.set(p5, 6.6, 3.0); H2.set(p5, 8.4, 2.2);
  SK.set(p5, 0.7, 5.0).hold(13.5).to(13.8, 1.25, 5.0).to(14.15, 2.6, 5.0, 0.6).to(14.4, 3.2, 5.0, 0.6)
    .hold(K.surf0).to(K.surf1, 4.95, 1.5, 0.6).hold(K.jump5).to(16.65, 5.65, 1.55, 1.1).to(16.85, 6.4, 1.7, 0);
  C.hold(K.surf0).to(K.surf1, 4.95, 1.5);
  H1.hold(16.8).to(17.3, 7.2, 2.6); H2.hold(16.8).to(17.3, 8.9, 2.0);

  // retour au début (boucle)
  const p6 = sw(K.r5);
  H1.set(p6, 3.8, 8.6); H2.set(p6, 6.5, 9.8); SK.set(p6, 2.0, 9.6);
  A.set(p6, ...HOME.A); B.set(p6, ...HOME.B); C.set(p6, ...HOME.C); R.set(p6, ...HOME.R);

  P.AGENTS = [{ id: 'H1', team: 'hide', tr: H1 }, { id: 'H2', team: 'hide', tr: H2 }, { id: 'SK', team: 'seek', tr: SK }];
  P.OBJ = [{ id: 'A', kind: 'box', tr: A }, { id: 'B', kind: 'box', tr: B }, { id: 'C', kind: 'box', tr: C }, { id: 'R', kind: 'ramp', tr: R }];

  // ---------- verrous (couleur des cacheurs) ----------
  P.LOCKS = {
    A: [[K.lockA2, sw(K.r2)], [sw(K.r2), sw(K.r3)], [K.lockA4, sw(K.r5)]],
    B: [[K.lockB2, sw(K.r2)], [sw(K.r2), sw(K.r3)], [K.lockB4, sw(K.r5)]],
    C: [],
    R: [[K.lockR4, sw(K.r5)]],
  };
  P.locked = (id, T) => P.LOCKS[id].some(([a, b]) => T >= a && T < b);
  P.lockAge = (id, T) => { for (const [a, b] of P.LOCKS[id]) if (T >= a && T < b) return T - a; return -1; };
  // ce qu'on entend « clic » : seulement les verrous posés à l'écran (pas ceux qui apparaissent avec un reset)
  P.LOCK_EVENTS = [[K.lockA2, 'A'], [K.lockB2, 'B'], [K.lockR4, 'R'], [K.lockA4, 'A'], [K.lockB4, 'B']];

  // ---------- prises (rayon entre l'agent et l'objet qu'il tire ou pousse) ----------
  P.GRABS = [[2.45, 3.2, 'H1', 'A'], [2.35, 3.1, 'H2', 'B'], [7.25, 8.1, 'SK', 'R'], [10.25, 10.95, 'H1', 'A'], [11.5, 12.0, 'H2', 'B'], [11.75, 12.6, 'SK', 'R']];
  // le chercheur compte (yeux fermés) pendant la préparation
  P.COUNTING = [[sw(K.r1), K.wake2], [sw(K.r3), K.wake4]];
  P.counting = (T) => P.COUNTING.some(([a, b]) => T >= a && T < b);
  // trouvés : [instant, cacheur] ; le trait rouge reste jusqu'au reset suivant
  P.FOUND = [[K.found1a, 'H1'], [K.found1b, 'H2'], [K.found3, 'H1'], [K.found3 + 0.12, 'H2'], [K.found5, 'H1'], [K.found5 + 0.12, 'H2']];
  P.found = (id, T) => P.FOUND.some(([t, h]) => h === id && T >= t && T < P.RESETS.find((r) => r > t));
  // résultat de chaque partie (tampon dans l'arène)
  P.RESULTS = [[K.found1a, 'FOUND'], [K.hidden2, 'HIDDEN'], [K.found3, 'FOUND'], [K.hidden4, 'HIDDEN'], [K.found5, 'FOUND']];
  P.DENY = [K.deny4a, K.deny4b];

  // ---------- rétrécir / revenir autour des resets (seulement ce qui change de place) ----------
  P.popScale = (tr, T) => {
    for (const r of P.RESETS) {
      if (T < r || T >= r + P.RLEN) continue;
      const a = at(tr, r + P.SWAP - 0.002), b = at(tr, r + P.SWAP + 0.002);
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.01) return 1;
      const u = (T - r) / P.RLEN;
      return u < 0.47 ? 1 - sm(u / 0.47) : sm((u - 0.47) / 0.53);
    }
    return 1;
  };
  // pour le son : pas et glissements
  P.speed = (tr, T) => { const a = at(tr, T - 0.02), b = at(tr, T + 0.02); return Math.hypot(b.x - a.x, b.y - a.y) / 0.04; };
  P.surfing = (T) => T >= K.surf0 && T < K.surf1;
  return P;
});
