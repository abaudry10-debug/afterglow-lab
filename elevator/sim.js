// La simulation du clip « Why are game elevators SO slow? » : un vrai chargeur de niveau par blocs (chunks), avec un
// disque qui lit un nombre fixe de blocs par seconde et une mémoire qui ne peut pas contenir les deux niveaux à la fois.
// L'ancien niveau (LEVEL 1, en bas) se décharge pendant que le suivant (LEVEL 2, en haut) se charge ; l'ascenseur
// relie les deux. Les deux trajets du clip (vitesse normale et ×4) font tourner EXACTEMENT le même chargement : seule
// la vitesse de la cabine change, et en ×4 les portes s'ouvrent à l'arrivée sans attendre la fin du chargement.
// Pixel sort de la cabine et marche : il ne tient debout que sur un bloc chargé, sinon il tombe.
// Déterministe, pas de 1/240 s. Le même fichier sert à la page et à Node (bande-son, vérifications).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LIFT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const L = {};
  // ---------- le monde ----------
  L.W = 640; L.H = 576;            // pixels de jeu
  L.CH = 32;                       // un bloc = 32 × 32
  L.COLS = L.W / L.CH; L.ROWS = L.H / L.CH; // 20 × 18
  L.SPLIT = 9;                     // lignes 0–8 : LEVEL 2 (le toit), lignes 9–17 : LEVEL 1 (le labo)
  L.SHAFT = [9, 10];               // colonnes de la cage d'ascenseur : toujours chargées (x 288–352)…
  L.SHAFT_ROW = 2;                 // … sous le ciel (y ≥ 64) : le ciel au-dessus du local fait partie du LEVEL 2
  L.FLOOR2 = 150; L.FLOOR1 = 528;  // le plancher de la cabine à chaque étage
  L.CAB = { x: 302, w: 36, h: 46 };
  L.DOOR_X = L.CAB.x + L.CAB.w;    // la porte, côté droit
  // ---------- le chargeur ----------
  L.DISK = 24;      // blocs lus par seconde
  L.UNLOAD = 15;    // blocs libérés par seconde
  L.MEM = 190;      // place en mémoire, en blocs (un niveau = 162)
  L.FAST = 5;       // l'expérience : la cabine 5 fois plus rapide
  L.WALK = 130;     // Pixel sort en courant (pixels de jeu par seconde)
  L.G = 520;        // gravité
  L.DT = 1 / 240;
  L.TMAX = 16;

  const inShaft = (c, r) => L.SHAFT.includes(c) && r >= L.SHAFT_ROW;
  // les blocs de chaque niveau (sans la cage), dans l'ordre où le chargeur les traite :
  // LEVEL 2 du plus proche de la porte d'arrivée au plus loin, LEVEL 1 du plus loin de la cabine au plus proche
  const dist = (c, r, x, y) => Math.hypot((c + 0.5) * L.CH - x, (r + 0.5) * L.CH - y);
  L.CHUNKS2 = []; L.CHUNKS1 = [];
  for (let r = 0; r < L.ROWS; r++) for (let c = 0; c < L.COLS; c++) {
    if (inShaft(c, r)) continue;
    (r < L.SPLIT ? L.CHUNKS2 : L.CHUNKS1).push({ c, r });
  }
  L.CHUNKS2.sort((a, b) => dist(a.c, a.r, L.DOOR_X, L.FLOOR2) - dist(b.c, b.r, L.DOOR_X, L.FLOOR2) || a.r - b.r || a.c - b.c);
  L.CHUNKS1.sort((a, b) => dist(b.c, b.r, L.DOOR_X, L.FLOOR1) - dist(a.c, a.r, L.DOOR_X, L.FLOOR1) || a.r - b.r || a.c - b.c);
  L.N2 = L.CHUNKS2.length; L.N1 = L.CHUNKS1.length; // 162 et 162
  L.index2 = new Map(L.CHUNKS2.map((k, i) => [k.c + ',' + k.r, i]));
  L.index1 = new Map(L.CHUNKS1.map((k, i) => [k.c + ',' + k.r, i]));

  // ---------- le chargement : une seule fois, il est le même pour les deux trajets ----------
  // (le chargement démarre quand les portes du labo se ferment : t = 0)
  function loader() {
    const n = Math.ceil(L.TMAX / L.DT) + 1;
    const lo2 = new Float32Array(n), un1 = new Float32Array(n), full = new Uint8Array(n);
    let a = 0, b = 0, Tload = null;
    const t2 = new Float32Array(L.N2).fill(Infinity), t1 = new Float32Array(L.N1).fill(Infinity);
    for (let k = 1; k < n; k++) {
      const t = k * L.DT;
      const pb = b, pa = a;
      b = Math.min(L.N1, b + L.UNLOAD * L.DT);
      const free = L.MEM - (L.N1 - b) - a;
      const step = Math.min(L.DISK * L.DT, Math.max(0, free));
      a = Math.min(L.N2, a + step);
      full[k] = a < L.N2 && step < L.DISK * L.DT * 0.999 ? 1 : 0; // le disque attend de la place
      lo2[k] = a; un1[k] = b;
      for (let i = Math.floor(pa); i < Math.floor(a); i++) t2[i] = t;       // le bloc i est chargé quand le compte dépasse i + 1
      for (let i = Math.floor(pb); i < Math.floor(b); i++) t1[i] = t;
      if (Tload === null && a >= L.N2) Tload = t;
    }
    return { lo2, un1, full, t2, t1, Tload };
  }
  L.LOAD = loader();
  L.TLOAD = L.LOAD.Tload;
  const at = (arr, t) => arr[Math.max(0, Math.min(arr.length - 1, Math.round(t / L.DT)))];
  L.loaded2 = (t) => (t <= 0 ? 0 : at(L.LOAD.lo2, t));        // blocs du LEVEL 2 en mémoire
  L.inMem1 = (t) => (t <= 0 ? L.N1 : L.N1 - at(L.LOAD.un1, t)); // blocs du LEVEL 1 encore en mémoire
  L.memFull = (t) => t > 0 && at(L.LOAD.full, t) === 1;
  // l'instant où un bloc devient visible (Infinity : jamais) ; un bloc de la cage est toujours là
  L.chunkLoadT = (c, r) => {
    if (inShaft(c, r)) return -Infinity;
    if (r < L.SPLIT) return L.LOAD.t2[L.index2.get(c + ',' + r)];
    return -Infinity;
  };
  L.chunkUnloadT = (c, r) => {
    if (inShaft(c, r) || r < L.SPLIT) return Infinity;
    return L.LOAD.t1[L.index1.get(c + ',' + r)];
  };
  L.solidAt = (x, y, t) => { // un point du monde est-il chargé à l'instant t ?
    const c = Math.floor(x / L.CH), r = Math.floor(y / L.CH);
    if (c < 0 || c >= L.COLS || r < 0 || r >= L.ROWS) return false;
    return L.chunkLoadT(c, r) <= t && L.chunkUnloadT(c, r) > t;
  };

  // ---------- un trajet ----------
  // vitesse en trapèze : accélère, file, freine ; le trajet dure D secondes
  function cabY(t, D) {
    const H = L.FLOOR1 - L.FLOOR2, ta = Math.min(0.9, D / 4), v = H / (D - ta);
    let s;
    if (t <= 0) s = 0;
    else if (t < ta) s = (v * t * t) / (2 * ta);
    else if (t < D - ta) s = v * ta / 2 + v * (t - ta);
    else if (t < D) { const r = D - t; s = H - (v * r * r) / (2 * ta); }
    else s = H;
    return L.FLOOR1 - s;
  }
  L.run = (fast) => {
    const D = fast ? L.TLOAD / L.FAST : L.TLOAD;    // en normal, le trajet dure exactement le chargement
    const tOpen = fast ? D + 0.12 : Math.max(D, L.TLOAD) + 0.12; // en normal : les portes attendent 100 % (ici : à l'arrivée)
    const OPEN = 0.45, tWalk = tOpen + OPEN + 0.15;
    const n = Math.ceil(L.TMAX / L.DT) + 1;
    const px = new Float32Array(n), py = new Float32Array(n), mode = new Uint8Array(n); // 0 cabine, 1 marche, 2 chute, 3 arrêt
    let x = L.CAB.x + L.CAB.w / 2, y = L.FLOOR1, vy = 0, m = 0, tFall = null, tStop = null, landed = null;
    const STOPX = 452;
    for (let k = 0; k < n; k++) {
      const t = k * L.DT;
      if (m === 0) { x = L.CAB.x + L.CAB.w / 2; y = cabY(t, D); if (t >= tWalk) m = 1; }
      else if (m === 1) {
        x += L.WALK * L.DT;
        // il tient debout si le bloc sous ses pattes (avant ou arrière) est chargé
        const ok = L.solidAt(x - 5, L.FLOOR2 + 1, t) || L.solidAt(x + 5, L.FLOOR2 + 1, t) || x < L.DOOR_X + 6;
        if (!ok) { m = 2; tFall = t; vy = 0; }
        else if (!fast && x >= STOPX) { m = 3; tStop = t; }
      } else if (m === 2) {
        vy += L.G * L.DT; y += vy * L.DT; x += L.WALK * 0.55 * L.DT;
      }
      px[k] = x; py[k] = y; mode[k] = m;
    }
    return { fast, D, tOpen, OPEN, tWalk, px, py, mode, tFall, tStop, doorPct: L.loaded2(tOpen) / L.N2 };
  };
  L.cabY = (R, t) => cabY(t, R.D);
  L.door = (R, t) => Math.max(0, Math.min(1, (t - R.tOpen) / R.OPEN)); // 0 fermée, 1 ouverte
  L.pixel = (R, t) => { const k = Math.max(0, Math.min(R.px.length - 1, Math.round(t / L.DT))); return { x: R.px[k], y: R.py[k], mode: R.mode[k] }; };
  // l'étage affiché dans la cabine : B2 (labo) … R (toit)
  L.FLOORS = [['B2', L.FLOOR1], ['B1', 433], ['1', 339], ['2', 244], ['R', L.FLOOR2]];
  L.floorAt = (y) => { let best = L.FLOORS[0][0], d = Infinity; for (const [f, fy] of L.FLOORS) if (Math.abs(y - fy) < d) { d = Math.abs(y - fy); best = f; } return best; };
  return L;
});
