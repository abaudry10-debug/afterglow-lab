// « Games secretly cheat in YOUR favor » : la physique, les niveaux, les scénarios et la chronologie du clip.
// Partagé tel quel par la page (window.CHEAT) et par Node (le son : clip/music.mjs, les contrôles : clip/check.mjs).
// Unités : pixels de jeu (1 case = 16 px), secondes. x vers la droite, y vers le BAS (y = 0 : le dessus du sol).
//
// Chaque astuce se joue deux fois avec EXACTEMENT les mêmes entrées (mêmes appuis, au même 1/960 s) :
// en haut la règle « honnête », en bas la triche. La seule différence entre les deux mondes est la ligne
// de code affichée dans le clip (S.DIFF), et ces lignes sont celles qui tournent ici, dans simulate().
(function (root) {
  const S = {};
  const TILE = 16;
  S.TILE = TILE;
  S.RUN = 96;          // vitesse de course (px/s) : 6 cases par seconde
  S.G = 781;           // gravité (px/s²)
  S.JUMP_V = 250;      // vitesse au départ du saut (px/s) : 40 px de haut, 0,32 s jusqu'au sommet
  S.MAX_FALL = 360;
  S.STOP = 800;        // freinage quand on lâche la course (px/s²)
  S.DT = 1 / 960;      // pas de simulation
  S.FALL_Y = 120;      // assez bas pour être sorti de l'image

  // boîtes, relatives aux pieds (x = le milieu, y = le bas des pattes)
  const shrink = (b, n) => ({ x0: b.x0 + n, x1: b.x1 - n, y0: b.y0 + n, y1: b.y1 - n });
  S.shrink = shrink;
  S.BODY = { x0: -6, x1: 6, y0: -12, y1: 0 };       // contre le décor
  S.DOG_BOX = { x0: -8, x1: 8, y0: -14, y1: 0 };    // le dessin entier de Pixel (16 × 14)
  S.SPIKE_BOX = { x0: 0, x1: 16, y0: 0, y1: 16 };   // la case entière du pic

  // ---------- les niveaux ----------
  // cases pleines : rectangles { c0, c1, r0, r1 } (bornes comprises) ; piques : { c, r }
  S.LEVELS = {
    ledge: { solid: [{ c0: -40, c1: -1, r0: 0, r1: 9 }, { c0: 3, c1: 30, r0: 0, r1: 9 }], spikes: [] },
    islands: { solid: [{ c0: -30, c1: -1, r0: 0, r1: 9 }, { c0: 3, c1: 3, r0: 0, r1: 9 }, { c0: 6, c1: 30, r0: 0, r1: 9 }], spikes: [] },
    spike: { solid: [{ c0: -30, c1: 30, r0: 0, r1: 9 }], spikes: [{ c: 2, r: -1 }] },
    step: { solid: [{ c0: -30, c1: -1, r0: 0, r1: 9 }, { c0: 3, c1: 30, r0: -2, r1: 9 }], spikes: [] },
  };
  for (const k in S.LEVELS) {
    const L = S.LEVELS[k];
    L.isSolid = (c, r) => L.solid.some((q) => c >= q.c0 && c <= q.c1 && r >= q.r0 && r <= q.r1);
  }

  const boxAt = (b, x, y) => ({ x0: x + b.x0, x1: x + b.x1, y0: y + b.y0, y1: y + b.y1 });
  const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  S.boxAt = boxAt;
  S.overlap = overlap;
  function tilesIn(L, b) {
    const out = [];
    for (let c = Math.floor(b.x0 / TILE); c <= Math.floor((b.x1 - 1e-7) / TILE); c++)
      for (let r = Math.floor(b.y0 / TILE); r <= Math.floor((b.y1 - 1e-7) / TILE); r++)
        if (L.isSolid(c, r)) out.push([c, r]);
    return out;
  }

  // ---------- la simulation ----------
  // sc = { level, x, run: fin de la course (s), presses: [s…], dur }, cheat = { coyote, buffer, hitbox, corner }
  // rend l'état à chaque pas (x, y, au sol, temps depuis le sol…) et les événements (appui, saut, atterrissage…)
  S.simulate = (sc, cheat = {}) => {
    const L = S.LEVELS[sc.level];
    const n = Math.ceil(sc.dur / S.DT);
    const R = {
      n, x: new Float64Array(n + 1), y: new Float64Array(n + 1), vx: new Float64Array(n + 1), vy: new Float64Array(n + 1),
      ground: new Uint8Array(n + 1), since: new Float64Array(n + 1), phase: new Float64Array(n + 1),
      events: [], dead: null, fell: null,
    };
    const press = new Set(sc.presses.map((t) => Math.round(t / S.DT)));
    let x = sc.x, y = 0, vx = 0, vy = 0, onGround = true, sinceGround = 0, sinceJump = Infinity, phase = 0, walled = false;
    let i = 0;
    const ev = (type, extra) => R.events.push({ t: i * S.DT, type, x, y, ...extra });
    for (; i <= n; i++) {
      R.x[i] = x; R.y[i] = y; R.vx[i] = vx; R.vy[i] = vy; R.ground[i] = onGround ? 1 : 0; R.since[i] = sinceGround; R.phase[i] = phase;
      if (i === n) break;
      if (R.dead) continue; // touché : Pixel reste figé (la page le fait éclater)
      const t = i * S.DT;
      const jump = press.has(i);
      // les minuteries
      if (onGround) sinceGround = 0; else sinceGround += S.DT;
      if (jump) { sinceJump = 0; ev('press', { since: sinceGround, ground: onGround }); } else sinceJump += S.DT;

      // ----- sauter : les lignes du clip (#1 et #2) -----
      const doJump = () => { vy = -S.JUMP_V; onGround = false; sinceGround = Infinity; sinceJump = Infinity; ev('jump'); };
      if (cheat.coyote) { if (jump && sinceGround <= 0.10) doJump(); }        // + coyote time
      else if (cheat.buffer) { if (onGround && sinceJump <= 0.10) doJump(); } // + tampon de saut
      else { if (jump && onGround) doJump(); }                                 // - honnête

      // ----- courir, buter : les lignes du clip (#4) -----
      vx = t < sc.run ? S.RUN : Math.max(0, vx - S.STOP * S.DT);
      x += vx * S.DT;
      const hx = tilesIn(L, boxAt(S.BODY, x, y));
      const hitsWall = hx.length > 0;
      if (hitsWall) {
        // le mur devant (on ne court que vers la droite) ; son dessus = la première case vide au-dessus
        const c = Math.min(...hx.map(([c]) => c));
        let r = Math.min(...hx.filter(([cc]) => cc === c).map(([, r]) => r));
        while (L.isSolid(c, r - 1)) r--;
        const wallTop = r * TILE, feet = y;
        const stop = () => {
          x = c * TILE - S.BODY.x1 - 1e-6;
          if (!walled) ev('wall', { below: feet - wallTop });
          walled = true;
        };
        const stepUp = () => {
          if (tilesIn(L, boxAt(S.BODY, x, wallTop)).length) return stop(); // pas la place au-dessus
          ev('corner', { lift: feet - wallTop });
          y = wallTop; vy = 0;
        };
        if (cheat.corner) { if (hitsWall) feet - wallTop <= 4 ? stepUp() : stop(); } // + correction de coin
        else { if (hitsWall) stop(); }                                               // - honnête
      }

      // ----- tomber -----
      const wasGround = onGround;
      vy = Math.min(S.MAX_FALL, vy + S.G * S.DT);
      y += vy * S.DT;
      const hy = tilesIn(L, boxAt(S.BODY, x, y));
      onGround = false;
      if (hy.length) {
        if (vy > 0) { y = Math.min(...hy.map(([, r]) => r)) * TILE; vy = 0; onGround = true; }
        else { y = (Math.max(...hy.map(([, r]) => r)) + 1) * TILE - S.BODY.y0; vy = 0; }
      }
      if (onGround && !wasGround) ev('land');
      if (!onGround && wasGround && vy >= 0) ev('leave');
      if (onGround) phase += vx * S.DT;

      // ----- les piques : les lignes du clip (#3) -----
      for (const sp of L.spikes) {
        const dog = boxAt(S.DOG_BOX, x, y), spike = boxAt(S.SPIKE_BOX, sp.c * TILE, sp.r * TILE);
        let hit;
        if (cheat.hitbox) hit = overlap(shrink(dog, 3), shrink(spike, 5)); // + boîtes réduites
        else hit = overlap(dog, spike);                                    // - honnête : le dessin entier
        if (hit && !R.dead) { i++; ev('die'); i--; R.dead = { t: (i + 1) * S.DT, x, y }; }
      }
      if (y > S.FALL_Y && !R.fell) { R.fell = { t: (i + 1) * S.DT }; ev('fall'); }
      if (y > S.FALL_Y + 200) y = S.FALL_Y + 200;
    }
    return R;
  };

  // état à l'instant s (interpolé entre deux pas)
  S.stateAt = (R, s) => {
    const f = Math.max(0, Math.min(R.n, s / S.DT)), i = Math.min(R.n - 1, Math.floor(f)), k = f - i;
    const lerp = (a) => a[i] + (a[i + 1] - a[i]) * k;
    return {
      s, x: lerp(R.x), y: lerp(R.y), vx: R.vx[i], vy: R.vy[i], ground: !!R.ground[i], since: R.since[i], phase: lerp(R.phase),
      moving: R.vx[i] > 1, dead: R.dead && s >= R.dead.t ? s - R.dead.t : null, fell: !!(R.fell && s >= R.fell.t),
    };
  };

  // ---------- les scénarios ----------
  // Pixel part en courant à s = 0 ; les appuis sont placés d'après une première simulation (le bord, l'atterrissage…)
  const timeAtX = (x0, x) => (x - x0) / S.RUN;
  const firstEvent = (R, type) => R.events.find((e) => e.type === type);
  function build() {
    const sc = {};
    // 1. coyote time : on appuie 83 ms après avoir quitté le bord ; on s'arrête une fois de l'autre côté
    {
      const base = { level: 'ledge', x: -277.4, run: 9, presses: [], dur: 5.6 };
      const leave = firstEvent(S.simulate(base), 'leave').t;
      base.presses = [leave + 0.0833];
      const land = firstEvent(S.simulate(base, { coyote: true }), 'land').t;
      sc.coyote = { ...base, run: land + 0.06, leave };
    }
    // 2. tampon : premier saut au bord, deuxième appui 80 ms avant de toucher le petit pilier
    {
      const base = { level: 'islands', x: -60, run: 9, presses: [], dur: 4.4 };
      base.presses = [timeAtX(base.x, -9)];
      const land = firstEvent(S.simulate(base), 'land').t;
      base.presses.push(land - 0.080);
      const land2 = S.simulate(base, { buffer: true }).events.filter((e) => e.type === 'land')[1].t;
      sc.buffer = { ...base, run: land2 + 0.06, land };
    }
    // 3. boîtes : saut tardif devant le pic (les boîtes entières se touchent, les dessins non : clip/check.mjs)
    {
      const base = { level: 'spike', x: -70, run: 9, presses: [timeAtX(-70, 22)], dur: 4.4 };
      const land = firstEvent(S.simulate(base, { hitbox: true }), 'land').t;
      sc.hitbox = { ...base, run: land + 0.06 };
    }
    // 4. correction de coin : le saut arrive 3 px sous le rebord
    {
      const base = { level: 'step', x: -70, run: 9, presses: [timeAtX(-70, -4.7)], dur: 4.4 };
      const land = firstEvent(S.simulate(base, { corner: true }), 'land').t;
      sc.corner = { ...base, run: land + 0.12 };
    }
    return sc;
  }
  S.SCEN = build();
  // les deux mondes de chaque astuce, et la ligne de code qui les sépare (le « diff » affiché entre les panneaux)
  S.TRICKS = {
    coyote: { cheat: { coyote: true }, title: 'COYOTE TIME', sub: 'Too late? You still get 0.1 s.',
      diff: ['if (jump && onGround) doJump();', 'if (jump && sinceGround <= 0.10) doJump();'] },
    buffer: { cheat: { buffer: true }, title: 'JUMP BUFFER', sub: 'Too early? The game remembers.',
      diff: ['if (jump && onGround) doJump();', 'if (onGround && sinceJump <= 0.10) doJump();'] },
    hitbox: { cheat: { hitbox: true }, title: 'TINY HITBOXES', sub: 'That spike is smaller than it looks.',
      diff: ['hit = overlap(dog, spike);', 'hit = overlap(shrink(dog, 3), shrink(spike, 5));'] },
    corner: { cheat: { corner: true }, title: 'CORNER CORRECTION', sub: '3 pixels short? You still make it.',
      diff: ['if (hitsWall) stop();', 'if (hitsWall) feet - wallTop <= 4 ? stepUp() : stop();'] },
  };
  S.runAll = () => {
    const out = {};
    for (const k in S.TRICKS) {
      const sc = S.SCEN[k];
      out[k] = { sc, off: S.simulate(sc, {}), on: S.simulate(sc, S.TRICKS[k].cheat) };
    }
    return out;
  };

  // ---------- la chronologie du clip ----------
  // 96 à la noire : 1 mesure = 2,5 s. Accroche 1 mesure, chaque astuce 2 mesures, fin 1 mesure ; la fin raccorde au début.
  S.BPM = 96;
  S.BAR = 2.5;
  S.DUR = 25;
  // interpolation monotone (Fritsch-Carlson) : le temps de la simulation en fonction du temps du clip,
  // sans à-coups de vitesse (ralentis, retour en arrière)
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
    f.slope = (x) => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
    return f;
  }
  S.pchip = pchip;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  // caméra du niveau du bord (accroche, #1, fin) : suit Pixel, puis freine jusqu'à cadrer le bord
  const CAM_Y = -15; // le sol aux deux tiers du panneau (560 px de haut, zoom 6)
  const coyoteCam = (s) => {
    const sc = S.SCEN.coyote, follow = (t) => sc.x + S.RUN * t + 34, D = 0.8, rest = 30;
    const sa = (rest - 48 * D - 34 - sc.x) / S.RUN; // début du freinage
    if (s <= sa) return follow(s);
    if (s >= sa + D) return rest;
    const u = s - sa;
    return follow(sa) + S.RUN * (u - (u * u) / (2 * D));
  };
  // chaque segment : la scène, le temps de simulation s(u) (u = temps depuis le début du segment), la caméra
  // cam : images clés [u, cx, cy, zoom] (zoom = pixels d'écran par pixel de jeu)
  const camTrack = (keys) => (u) => {
    if (u <= keys[0][0]) return { cx: keys[0][1], cy: keys[0][2], z: keys[0][3] };
    for (let i = 0; i < keys.length - 1; i++) {
      const [a, ...A] = keys[i], [b, ...B] = keys[i + 1];
      if (u <= b) { const k = smooth((u - a) / (b - a)); return { cx: lerp(A[0], B[0], k), cy: lerp(A[1], B[1], k), z: lerp(A[2], B[2], k) }; }
    }
    const L = keys[keys.length - 1];
    return { cx: L[1], cy: L[2], z: L[3] };
  };
  const SC = S.SCEN;
  S.SEG = [
    { id: 'hook', t0: 0, t1: 2.5, scen: 'coyote', warp: (u) => 2.5 + u, cam: (u, s) => ({ cx: coyoteCam(s), cy: CAM_Y, z: 6 }) },
    { id: 'coyote', n: 1, t0: 2.5, t1: 7.5, scen: 'coyote',
      warp: pchip([[0, 5.0], [0.5, 2.8], [1.05, 2.935], [2.65, 3.10], [3.25, 3.40], [3.85, 3.85], [5.0, 4.75]]),
      slow: [1.05, 2.65],
      cam: (u, s) => {
        const base = { cx: coyoteCam(s), cy: CAM_Y, z: 6 };
        const k = smooth((u - 0.85) / 0.45) * (1 - smooth((u - 2.75) / 0.55));
        return { cx: lerp(base.cx, 18, k), cy: lerp(CAM_Y, -14, k), z: lerp(6, 9.5, k) };
      } },
    { id: 'buffer', n: 2, t0: 7.5, t1: 12.5, scen: 'buffer',
      warp: pchip([[0, 0.12, 1], [0.95, 1.01], [2.55, 1.215], [3.15, 1.50], [3.85, 2.05], [5.0, 3.15]]),
      slow: [0.95, 2.55],
      cam: camTrack([[0, 34, CAM_Y, 6], [0.8, 38, CAM_Y, 6], [1.25, 50, -16, 8.5], [2.6, 50, -16, 8.5], [3.15, 56, CAM_Y, 6]]) },
    { id: 'hitbox', n: 3, t0: 12.5, t1: 17.5, scen: 'hitbox',
      warp: pchip([[0, 0.30, 1], [0.9, 0.915], [1.5, 0.975], [2.25, 0.984], [2.75, 1.07], [3.3, 1.35], [3.9, 1.75], [5.0, 2.6]]),
      slow: [0.9, 2.75],
      cam: camTrack([[0, 40, CAM_Y, 6], [0.75, 40, CAM_Y, 6], [1.2, 32, -14, 11], [2.75, 32, -14, 11], [3.3, 42, CAM_Y, 6]]) },
    { id: 'corner', n: 4, t0: 17.5, t1: 22.5, scen: 'corner',
      // le contact (s = 1,167) tombe à u = 1,9, puis le temps reste presque figé 1 s : on a le temps de lire BONK / +3 px
      warp: pchip([[0, 0.25, 1], [0.95, 0.99], [1.9, 1.167], [2.9, 1.215], [3.4, 1.45], [3.95, 1.85], [5.0, 2.7]]),
      slow: [0.95, 2.9],
      cam: camTrack([[0, 30, CAM_Y - 4, 6], [0.8, 30, CAM_Y - 4, 6], [1.25, 38, -30, 10], [2.95, 40, -30, 10], [3.5, 32, CAM_Y - 9, 6]]) },
    { id: 'end', t0: 22.5, t1: 25, scen: 'coyote', warp: (u) => u, cam: (u, s) => ({ cx: coyoteCam(s), cy: CAM_Y, z: 6 }) },
  ];
  S.segAt = (T) => {
    T = ((T % S.DUR) + S.DUR) % S.DUR;
    const seg = S.SEG.find((g) => T >= g.t0 && T < g.t1) ?? S.SEG[S.SEG.length - 1];
    return { seg, u: T - seg.t0, T };
  };
  // vitesse de lecture (ds/du) : 1 = temps réel, < 1 = ralenti, < 0 = retour en arrière
  S.speedAt = (seg, u) => (seg.warp(u + 1e-4) - seg.warp(u - 1e-4)) / 2e-4;
  S.coyoteCam = coyoteCam;
  S.CAM_Y = CAM_Y;

  root.CHEAT = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
