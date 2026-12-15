// « Same game. 6 lines of code apart. » : le petit jeu (Pixel court, saute, écrase des caisses), les 6 lignes de « juice »
// et la chronologie du clip. Partagé tel quel par la page (window.JUICE) et par Node (le son : clip/music.mjs,
// les contrôles : clip/check.mjs). Unités : pixels de jeu, secondes ; x vers la droite, y vers le BAS (y = 0 : le sol).
//
// Le jeu est exactement le même dans les deux panneaux : mêmes appuis, même physique, mêmes caisses (simulate()).
// La seule différence : en bas (JUICE ON), à chaque événement du jeu (saut, caisse écrasée, atterrissage), le moteur
// exécute les lignes de S.LINES déjà ajoutées. Ce sont ces chaînes-là qui s'affichent dans le clip, et ce sont
// elles qui tournent : juice() les compile (new Function) et les appelle telles quelles.
(function (root) {
  const S = {};
  S.RUN = 96;          // vitesse de course (px/s) : 6 cases de 16 px par seconde
  S.G = 781;           // gravité (px/s²)
  S.JUMP_V = 250;      // vitesse au départ du saut (px/s) : 40 px de haut
  S.MAX_FALL = 360;
  S.DT = 1 / 960;      // pas de simulation
  S.BODY = { x0: -6, x1: 6, y0: -12, y1: 0 }; // la boîte de Pixel, relative à ses pieds
  S.CRATE = 16;        // une caisse : 16 × 16, posée sur le sol

  // ---------- les 6 lignes ----------
  // Chaque ligne est appelée à chaque événement du jeu avec : type ('jump' | 'smash' | 'land'), jump, smash, land
  // (vrai pour l'événement en cours), x, y (les pieds de Pixel), crate (la caisse écrasée), et les 6 fonctions du moteur.
  S.LINES = [
    { id: 'squash', pip: 'SQUASH', title: 'SQUASH & STRETCH', sub: 'Bodies that bend feel alive.', code: 'squash(jump ? -0.3 : 0.45);' },
    { id: 'dust', pip: 'DUST', title: 'DUST', sub: 'Every step leaves a trace.', code: 'dust(x, y, 10);' },
    { id: 'sound', pip: 'SOUND', title: 'SOUND', sub: 'Your ears feel it too.', code: 'play(type);' },
    { id: 'shake', pip: 'SHAKE', title: 'SCREEN SHAKE', sub: 'The whole world feels the hit.', code: 'if (smash) shake(4);' },
    { id: 'freeze', pip: 'FREEZE', title: 'HIT-STOP', sub: 'The game freezes for 0.1 s.', code: 'if (smash) freeze(0.1);' },
    { id: 'debris', pip: 'DEBRIS', title: 'DEBRIS', sub: 'Things break into pieces.', code: 'if (smash) debris(crate, 16);' },
  ];
  const ARGS = 'const { type, jump, smash, land, x, y, crate, squash, dust, play, shake, freeze, debris } = ctx;\n';
  for (const L of S.LINES) L.fn = new Function('ctx', ARGS + L.code);

  // ---------- le jeu ----------
  // sc = { x0, dur, jumps: [t…], slots: [{ t, b }…] }. Une caisse est posée là où Pixel retombe à hauteur de caisse
  // au moment prévu (slot) : il l'écrase et rebondit (vitesse b vers le haut). Les caisses sont ensuite fixes : on les
  // dessine à leur place avant l'écrasement.
  S.simulate = (sc) => {
    const dt = S.DT, n = Math.ceil(sc.dur / dt), top = -S.CRATE;
    const R = { n, x: new Float64Array(n + 1), y: new Float64Array(n + 1), vy: new Float64Array(n + 1), ground: new Uint8Array(n + 1), phase: new Float64Array(n + 1), events: [], crates: [] };
    const press = new Set(sc.jumps.map((t) => Math.round(t / dt)));
    const slots = sc.slots.map((s) => ({ ...s, used: false }));
    let x = sc.x0, y = 0, vy = 0, onGround = true, phase = 0, i = 0;
    const ev = (type, extra) => R.events.push({ t: i * dt, type, x, y, ...extra });
    for (; i <= n; i++) {
      R.x[i] = x; R.y[i] = y; R.vy[i] = vy; R.ground[i] = onGround ? 1 : 0; R.phase[i] = phase;
      if (i === n) break;
      if (press.has(i) && onGround) { vy = -S.JUMP_V; onGround = false; ev('jump'); }
      x += S.RUN * dt;
      const py = y;
      if (!onGround) { vy = Math.min(S.MAX_FALL, vy + S.G * dt); y += vy * dt; }
      i++; // les événements de ce pas portent l'instant de sa fin
      if (!onGround && vy > 0 && py <= top && y > top) {
        const slot = slots.find((s) => !s.used && Math.abs(s.t - i * dt) < 0.06);
        if (slot) {
          slot.used = true;
          const c = { x0: x - S.CRATE / 2, x1: x + S.CRATE / 2, y0: top, y1: 0, t: i * dt, k: R.crates.length };
          R.crates.push(c);
          y = top; vy = -slot.b;
          ev('smash', { crate: c.k });
        }
      }
      if (!onGround && vy > 0 && y >= 0) { y = 0; vy = 0; onGround = true; ev('land'); }
      i--;
      if (onGround) phase += S.RUN * dt;
    }
    R.missed = slots.filter((s) => !s.used).map((s) => s.t);
    return R;
  };
  // état à l'instant g (temps de jeu), interpolé entre deux pas
  S.stateAt = (R, g) => {
    const f = Math.max(0, Math.min(R.n, g / S.DT)), i = Math.min(R.n - 1, Math.floor(f)), k = f - i;
    const lerp = (a) => a[i] + (a[i + 1] - a[i]) * k;
    return { g, x: lerp(R.x), y: lerp(R.y), vy: R.vy[i], ground: !!R.ground[i], phase: lerp(R.phase) };
  };
  S.pose = (st) => (!st.ground ? 'jump' : Math.floor(st.phase / 7) % 2 ? 'run1' : 'run0');

  // ---------- le juice : exécuter les lignes actives à chaque événement du jeu ----------
  // active(r) = combien de lignes sont déjà écrites à l'instant r de l'horloge du panneau. Rend les effets lancés
  // (avec l'instant de jeu g et l'instant réel r de leur départ), les arrêts sur image, les sons, et le passage
  // de l'horloge du panneau au temps du jeu : pendant un arrêt sur image, le jeu ne tourne plus (l'écran, lui, tremble).
  S.juice = (R, active) => {
    const out = { fx: [], freezes: [], sounds: [], runs: [] };
    let lag = 0;
    for (const e of R.events) {
      const r = e.t + lag, n = active(r);
      if (!n) continue;
      let hold = 0;
      const add = (fx, extra) => out.fx.push({ fx, r, g: e.t, type: e.type, ...extra });
      const ctx = {
        type: e.type, jump: e.type === 'jump', smash: e.type === 'smash', land: e.type === 'land', x: e.x, y: e.y,
        crate: e.crate !== undefined ? R.crates[e.crate] : null,
        squash: (k) => add('squash', { k }),
        dust: (x, y, m) => add('dust', { x, y, m }),
        play: (name) => { add('sound', { name }); out.sounds.push({ name, r }); },
        shake: (a) => add('shake', { a }),
        freeze: (d) => { hold = d; out.freezes.push({ g: e.t, r0: r, d }); },
        debris: (c, m) => add('debris', { c, m }),
      };
      for (let k = 0; k < n; k++) {
        const before = out.fx.length + out.freezes.length;
        S.LINES[k].fn(ctx);
        if (out.fx.length + out.freezes.length > before) out.runs.push({ k, r, type: e.type });
      }
      lag += hold;
    }
    // l'horloge du panneau → le temps du jeu
    out.game = (r) => {
      let acc = 0;
      for (const f of out.freezes) {
        if (r < f.r0) break;
        if (r < f.r0 + f.d) return f.g;
        acc += f.d;
      }
      return r - acc;
    };
    return out;
  };

  // ---------- la chronologie du clip ----------
  // 96 à la noire : 1 mesure = 2,5 s. Accroche 1 mesure, les 6 lignes 1 mesure chacune, tout ensemble 2 mesures, fin 1 mesure.
  S.BPM = 96;
  S.BAR = 2.5;
  S.DUR = 25;
  // interpolation monotone (Fritsch-Carlson) : le temps du jeu en fonction du temps du clip, sans à-coups (ralentis)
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
    return (x) => {
      if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
      if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
      let i = 0;
      while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
    };
  }
  S.pchip = pchip;

  // le temps d'un saut depuis le sol jusqu'à retomber à hauteur de caisse
  const T_UP = (() => {
    let y = 0, vy = -S.JUMP_V;
    for (let i = 1; i < 2000; i++) { const py = y; vy += S.G * S.DT; y += vy * S.DT; if (vy > 0 && py <= -S.CRATE && y > -S.CRATE) return i * S.DT; }
    return null;
  })();
  S.T_UP = T_UP;
  // Les bruitages ne sortent que du panneau du bas : ce sont SES caisses qui tombent sur les temps. Chaque arrêt sur
  // image (ligne 5) le met 0,1 s en retard sur le haut ; on place donc les caisses en temps de jeu = temps voulu − retard.
  const HOP = 0.525;                                   // d'une caisse à la suivante, ou d'une caisse au sol, en temps de jeu
  const B_CHAIN = (HOP * S.G) / 2;                     // rebond d'une caisse à la suivante (205 px/s)
  const bounce = (t) => (S.G / 2) * t - S.CRATE / t;   // rebond d'une caisse jusqu'au sol en t secondes de jeu
  const B_LAND = bounce(HOP);                          // (174,5 px/s pour HOP)
  const FZ = 0.1;                                      // l'arrêt sur image de la ligne 5

  // la course des 6 lignes (le clip de 2,5 à 17,5 s) : temps réel, sauf un ralenti ×0,25 autour de la caisse de la ligne 5
  // (l'arrêt sur image de 0,1 s y dure 0,4 s à l'écran)
  const RUNW = pchip([[2.5, 0, 1], [13.45, 10.95, 1], [13.65, 11.075, 0.25], [14.35, 11.25, 0.25], [14.65, 11.4375, 1], [17.5, 14.2875, 1]]);
  // tout ensemble (17,5 → 22,5) : la 1re caisse au ralenti ×0,25 (avec un zoom), les deux suivantes en temps réel, sur les temps
  const FINW = pchip([[0, 0, 1], [0.7375, 0.7375, 1], [0.9375, 0.8625, 0.25], [2.7375, 1.3125, 0.25], [3.0375, 1.5, 1], [5, 3.4625, 1]]);
  const FIN_A = 0.9625; // la 1re caisse, au milieu du ralenti (u = 1,3375) ; en bas, les suivantes tombent à u = 3,125 et 3,75 (temps 2 et 3)

  // les caisses des lignes 1 à 6 : temps 3 de chaque mesure (ligne 5 : au ralenti) ; atterrissage sur le temps 4
  // (ligne 5 : le ralenti et l'arrêt sur image mangent la mesure, il retombe sur le premier temps de la ligne 6 ;
  // ligne 6 : l'arrêt sur image de la caisse retarde le bas de 0,1 s, il rebondit donc un peu moins haut)
  const RUN_SMASH = [3.75, 6.25, 8.75, 11.25, 13.8, 16.25].map((T, k) => RUNW(T) - (k === 5 ? FZ : 0));
  const RUN_LAND = (k) => (k < 4 ? bounce(60 / S.BPM) : k === 4 ? bounce(RUNW(15) - FZ - RUN_SMASH[4]) : B_LAND);
  S.ACT = [2.5, 5, 7.5, 10, 12.5, 15].map((T) => RUNW(T));                    // chaque ligne s'écrit au début de sa mesure
  S.SCEN = {
    run: { x0: 0, dur: 14.6, jumps: RUN_SMASH.map((t) => t - T_UP), slots: RUN_SMASH.map((t, k) => ({ t, b: RUN_LAND(k) })) },
    final: { x0: 1800, dur: 3.7, jumps: [FIN_A - T_UP], slots: [{ t: FIN_A, b: B_CHAIN }, { t: FIN_A + HOP, b: B_CHAIN }, { t: FIN_A + 2 * HOP, b: B_LAND }] },
    // la fin du clip (0 → 2,5) puis l'accroche (2,5 → 5). En bas : une caisse sur le temps 4 de la fin, l'atterrissage
    // pile sur la première image du clip (les débris volent encore), deux caisses d'affilée sur les temps 2 et 3,
    // l'atterrissage sur le temps 4. Il se passe quelque chose sur chaque temps dès l'image 0.
    show: { x0: -1100, dur: 5.3, jumps: [1.875 - T_UP, 3.125 - FZ - T_UP], slots: [{ t: 1.875, b: B_LAND }, { t: 3.125 - FZ, b: B_CHAIN }, { t: 3.125 - FZ + HOP, b: B_LAND }] },
  };
  S.RUNS = {};
  for (const k in S.SCEN) S.RUNS[k] = S.simulate(S.SCEN[k]);
  // le juice de chaque scène (en bas) : la course ajoute une ligne par mesure, les autres scènes ont les 6
  S.JUICE = {};
  for (const k in S.RUNS) S.JUICE[k] = S.juice(S.RUNS[k], k === 'run' ? (r) => S.ACT.filter((a) => r >= a - 1e-9).length : () => 6);

  const CAM = (seg) => (u, st) => ({ cx: st.x + 26, cy: -24 + Math.min(0, st.y + 30) * 0.6, z: seg.zoom ? seg.zoom(u) : 7.5 });
  S.SEG = [
    { id: 'hook', t0: 0, t1: 2.5, scen: 'show', warp: (u) => 2.5 + u },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: 's' + n, n, t0: 2.5 * n, t1: 2.5 * n + 2.5, scen: 'run', warp: (u) => RUNW(2.5 * n + u) })),
    { id: 'final', t0: 17.5, t1: 22.5, scen: 'final', warp: FINW,
      zoom: (u) => { const k = (a, b) => Math.max(0, Math.min(1, (u - a) / (b - a))), sm = (x) => x * x * (3 - 2 * x); return 7.5 + 1.5 * (sm(k(0.75, 1.15)) - sm(k(2.6, 3.0))); } },
    { id: 'end', t0: 22.5, t1: 25, scen: 'show', warp: (u) => u },
  ];
  for (const g of S.SEG) g.cam = CAM(g);
  S.segAt = (T) => {
    T = ((T % S.DUR) + S.DUR) % S.DUR;
    const seg = S.SEG.find((g) => T >= g.t0 && T < g.t1) ?? S.SEG[S.SEG.length - 1];
    return { seg, u: T - seg.t0, T };
  };
  // vitesse de lecture (ds/du) : 1 = temps réel, < 1 = ralenti
  S.speedAt = (seg, u) => (seg.warp(u + 1e-4) - seg.warp(u - 1e-4)) / 2e-4;
  // combien de lignes sont écrites dans le panneau du bas pendant ce segment (à l'instant u)
  S.linesAt = (seg) => (seg.n ? seg.n : 6);
  S.FIN_A = FIN_A;

  root.JUICE = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
