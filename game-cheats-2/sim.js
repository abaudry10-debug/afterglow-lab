// « Games secretly cheat in YOUR favor — part 2 » : la physique, les niveaux, les scénarios et la chronologie du clip.
// Partagé tel quel par la page (window.CHEAT) et par Node (le son : clip/music.mjs, les contrôles : clip/check.mjs).
// Unités : pixels de jeu (1 case = 16 px), secondes. x vers la droite, y vers le BAS (y = 0 : le dessus du sol).
//
// Même principe que la partie 1 (game-cheats/) : chaque astuce se joue deux fois avec EXACTEMENT les mêmes entrées,
// en haut la règle « honnête », en bas la triche. La seule différence entre les deux mondes est la ligne de code
// affichée dans le clip (S.TRICKS[…].diff), et ces lignes sont celles qui tournent ici, dans simulate().
// Les 4 astuces viennent de développeurs qui les ont décrites publiquement (sources dans journal/clips.md).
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
  S.DOG_BOX = { x0: -8, x1: 8, y0: -14, y1: 0 };    // le dessin entier de Pixel (16 × 14) : ce que touchent balles, lasers, presse

  // #1 la tourelle : en haut d'un socle de 2 cases à droite, tournée vers Pixel ; le canon pivote autour de « pivot »
  //    et la balle part du bout du canon (BARREL px plus loin, dans la direction visée)
  S.TURRET = { x: 92, y: -32, pivot: [91, -41], barrel: 9 };
  S.SHOT_V = 240;      // vitesse des balles (px/s)
  S.SHOT_R = 1.5;      // demi-côté d'une balle
  S.AIM_TIME = 0.55;   // le viseur laser s'allume un peu avant chaque tir
  // #2 les lasers : chaque barrière enlève DMG points de vie (sur 100)
  S.HP = 100;
  S.DMG = 36;
  // #4 la presse : un bloc de 2 cases suspendu, qui tremble puis s'écrase ; son bas remonte jusqu'à CRUSH.top
  S.CRUSH = { x0: 32, x1: 64, top: -36, h: 36, wait: 0.95, shake: 0.42, fall: 0.09, hold: 0.5, rise: 0.9, period: 3.2 };
  S.DEATHS = 9;        // le joueur est déjà mort 9 fois ici (le compteur du jeu)

  // ---------- les niveaux ----------
  // cases pleines : rectangles { c0, c1, r0, r1 } (bornes comprises) ; la caisse est une case pleine à part (dessinée en caisse)
  S.LEVELS = {
    turret: { solid: [{ c0: -40, c1: 30, r0: 0, r1: 9 }, { c0: 5, c1: 9, r0: -2, r1: -1 }], crate: { c: 3, r: -1 }, turret: true },
    lasers: { solid: [{ c0: -40, c1: 30, r0: 0, r1: 9 }], lasers: [8, 44, 80], flag: 152 },
    gap: { solid: [{ c0: -40, c1: -1, r0: 0, r1: 9 }, { c0: 5, c1: 30, r0: 0, r1: 9 }] },
    crusher: { solid: [{ c0: -40, c1: 30, r0: 0, r1: 9 }], crusher: true },
  };
  for (const k in S.LEVELS) {
    const L = S.LEVELS[k];
    L.isGround = (c, r) => L.solid.some((q) => c >= q.c0 && c <= q.c1 && r >= q.r0 && r <= q.r1);
    L.isSolid = (c, r) => L.isGround(c, r) || (!!L.crate && c === L.crate.c && r === L.crate.r);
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

  // la presse : hauteur de son bas (0 = sur le sol) au temps τ de la presse (τ avance à la vitesse « speed »)
  const C = S.CRUSH;
  S.crushPhase = (tau) => {
    const k = ((tau % C.period) + C.period) % C.period;
    if (k < C.wait) return { y: C.top, state: 'idle', k };
    if (k < C.wait + C.shake) return { y: C.top, state: 'shake', k: k - C.wait };
    let u = k - C.wait - C.shake;
    if (u < C.fall) return { y: C.top * (1 - (u / C.fall) ** 2), state: 'fall', k: u };
    u -= C.fall;
    if (u < C.hold) return { y: 0, state: 'hold', k: u };
    u -= C.hold;
    if (u < C.rise) { const q = u / C.rise, e = q * q * (3 - 2 * q); return { y: C.top * e, state: 'rise', k: u }; }
    return { y: C.top, state: 'idle', k: u - C.rise };
  };
  S.crushBox = (yb) => ({ x0: C.x0, x1: C.x1, y0: yb - C.h, y1: yb });

  // ---------- la simulation ----------
  // sc = { level, x, start, run, presses: [s…], shots: [s…], dur }, cheat = { miss, mercy, hang, easy }
  // rend l'état à chaque pas et les événements (appui, saut, tir, balle, coup, écrasement…)
  S.simulate = (sc, cheat = {}) => {
    const L = S.LEVELS[sc.level];
    const G = S.G, dt = S.DT; // les noms du code affiché dans le clip
    const n = Math.ceil(sc.dur / dt);
    const R = {
      n, x: new Float64Array(n + 1), y: new Float64Array(n + 1), vx: new Float64Array(n + 1), vy: new Float64Array(n + 1),
      ground: new Uint8Array(n + 1), phase: new Float64Array(n + 1), hp: new Float32Array(n + 1),
      aimX: new Float32Array(n + 1), aimY: new Float32Array(n + 1), crushY: new Float32Array(n + 1), crushT: new Float32Array(n + 1),
      events: [], bullets: [], dead: null, fell: null,
    };
    const press = new Set((sc.presses ?? []).map((t) => Math.round(t / dt)));
    const fireAt = new Set((sc.shots ?? []).map((t) => Math.round(t / dt)));
    let x = sc.x, y = 0, vx = 0, vy = 0, onGround = true, phase = 0, walled = false;
    let hp = S.HP, shots = 0, aimX = x, aimY = y - 7, speed = 1, clock = 0, crushState = 'idle';
    const deaths = sc.deaths ?? 0;
    const hitGates = new Set();
    const live = [];
    let i = 0;
    const ev = (type, extra) => R.events.push({ t: i * dt, type, x, y, ...extra });
    const die = (cause) => { i++; ev('die', { cause }); i--; R.dead = { t: (i + 1) * dt, x, y, cause }; };
    for (; i <= n; i++) {
      R.x[i] = x; R.y[i] = y; R.vx[i] = vx; R.vy[i] = vy; R.ground[i] = onGround ? 1 : 0; R.phase[i] = phase; R.hp[i] = hp;
      R.aimX[i] = aimX; R.aimY[i] = aimY; R.crushT[i] = clock;
      R.crushY[i] = L.crusher ? S.crushPhase(clock).y : 0;
      if (i === n) break;
      const t = i * dt;

      if (!R.dead) {
        // ----- sauter (la règle de la partie 1, honnête des deux côtés) -----
        const jump = press.has(i);
        if (jump) ev('press', { ground: onGround });
        if (jump && onGround) { vy = -S.JUMP_V; onGround = false; ev('jump'); }

        // ----- courir, buter -----
        vx = t >= (sc.start ?? 0) && t < sc.run ? S.RUN : Math.max(0, vx - S.STOP * dt);
        x += vx * dt;
        const hx = tilesIn(L, boxAt(S.BODY, x, y));
        if (hx.length) {
          const c = Math.min(...hx.map(([c]) => c));
          x = c * TILE - S.BODY.x1 - 1e-6;
          if (!walled) ev('wall', {});
          walled = true;
        }

        // ----- tomber : les lignes du clip (#3) -----
        const wasGround = onGround;
        if (cheat.hang) vy += (Math.abs(vy) < 80 ? G / 2 : G) * dt; // + gravité divisée par 2 au sommet du saut
        else vy += G * dt;                                           // - honnête
        vy = Math.min(S.MAX_FALL, vy);
        y += vy * dt;
        const hy = tilesIn(L, boxAt(S.BODY, x, y));
        onGround = false;
        if (hy.length) {
          if (vy > 0) { y = Math.min(...hy.map(([, r]) => r)) * TILE; vy = 0; onGround = true; }
          else { y = (Math.max(...hy.map(([, r]) => r)) + 1) * TILE - S.BODY.y0; vy = 0; }
        }
        if (onGround && !wasGround) ev('land');
        if (!onGround && wasGround && vy >= 0) ev('leave');
        if (onGround) phase += vx * dt;
        if (y > S.FALL_Y && !R.fell) { R.fell = { t: (i + 1) * dt }; ev('fall'); }
        if (y > S.FALL_Y + 200) y = S.FALL_Y + 200;
      }
      const dog = boxAt(S.DOG_BOX, x, y);

      // ----- la tourelle : les lignes du clip (#1) -----
      if (L.turret && !R.dead) {
        const dogY = y - 7; // le milieu de Pixel
        if (cheat.miss) aimY = shots === 0 ? dogY - 24 : dogY; // + le premier tir rate exprès
        else aimY = dogY;                                        // - honnête
        aimX = x;
        if (fireAt.has(i)) {
          const [px, py] = S.TURRET.pivot, dx = aimX - px, dy = aimY - py, d = Math.hypot(dx, dy);
          const mx = px + (dx / d) * S.TURRET.barrel, my = py + (dy / d) * S.TURRET.barrel;
          const b = { id: shots, t0: t, x0: mx, y0: my, vx: (dx / d) * S.SHOT_V, vy: (dy / d) * S.SHOT_V, x: mx, y: my, t1: null, end: null, near: Infinity };
          live.push(b); R.bullets.push(b);
          shots++;
          ev('shot', { id: b.id, aimX, aimY });
        }
      }
      // les balles en vol : elles touchent Pixel, un mur, le sol, ou sortent de l'image
      for (let k = live.length - 1; k >= 0; k--) {
        const b = live[k];
        b.x += b.vx * dt; b.y += b.vy * dt;
        const bb = { x0: b.x - S.SHOT_R, x1: b.x + S.SHOT_R, y0: b.y - S.SHOT_R, y1: b.y + S.SHOT_R };
        let end = null;
        if (!R.dead && overlap(dog, bb)) { end = 'hit'; die('shot'); }
        else if (L.isSolid(Math.floor(b.x / TILE), Math.floor(b.y / TILE))) end = b.y >= -0.5 ? 'ground' : 'wall';
        else if (b.x < -200 || b.y < -200) end = 'gone';
        if (!R.dead || end === 'hit') {
          // le passage le plus serré au-dessus de Pixel (le sifflement d'une balle qui le rate)
          const gx = Math.max(dog.x0 - bb.x1, bb.x0 - dog.x1, 0), gy = Math.max(dog.y0 - bb.y1, bb.y0 - dog.y1, 0), g = Math.hypot(gx, gy);
          if (end !== 'hit' && g < b.near) { b.near = g; b.nearT = (i + 1) * dt; b.nearX = b.x; b.nearY = b.y; }
        }
        if (end) {
          b.t1 = (i + 1) * dt; b.end = end; b.x1 = b.x; b.y1 = b.y;
          if (end !== 'gone') ev(end === 'hit' ? 'bulletHit' : 'spark', { id: b.id, bx: b.x, by: b.y, on: end });
          live.splice(k, 1);
        }
      }

      // ----- les lasers : les lignes du clip (#2) -----
      if (L.lasers && !R.dead) {
        L.lasers.forEach((gx, k) => {
          if (hitGates.has(k) || R.dead) return;
          if (!overlap(dog, { x0: gx - 1, x1: gx + 1, y0: -400, y1: 0 })) return;
          hitGates.add(k);
          const before = hp, dmg = S.DMG;
          if (cheat.mercy) hp -= hp < 30 ? dmg / 2 : dmg; // + la vie basse compte double
          else hp -= dmg;                                  // - honnête
          ev('hurt', { gate: k, dmg: before - hp, before, hp: Math.max(0, hp), half: before - hp < dmg });
          if (hp <= 0) { hp = 0; die('laser'); }
        });
      }

      // ----- la presse : les lignes du clip (#4) -----
      if (L.crusher) {
        if (cheat.easy) speed = deaths >= 5 ? 0.7 : 1; // + mode facile secret
        else speed = 1;                                 // - honnête
        clock += speed * dt;
        const ph = S.crushPhase(clock);
        if (ph.state !== crushState) { ev('crush_' + ph.state, { tau: clock }); crushState = ph.state; }
        if (!R.dead && overlap(dog, S.crushBox(ph.y))) die('crush');
      }
    }
    // les balles encore en vol à la fin
    for (const b of live) { b.t1 = sc.dur; b.end = 'gone'; b.x1 = b.x; b.y1 = b.y; }
    return R;
  };

  // état à l'instant s (interpolé entre deux pas)
  S.stateAt = (R, s) => {
    const f = Math.max(0, Math.min(R.n, s / S.DT)), i = Math.min(R.n - 1, Math.floor(f)), k = f - i;
    const lerp = (a) => a[i] + (a[i + 1] - a[i]) * k;
    return {
      s, x: lerp(R.x), y: lerp(R.y), vx: R.vx[i], vy: R.vy[i], ground: !!R.ground[i], phase: lerp(R.phase), hp: R.hp[i],
      aimX: lerp(R.aimX), aimY: lerp(R.aimY), crushY: lerp(R.crushY), crushT: lerp(R.crushT),
      moving: R.vx[i] > 1, dead: R.dead && s >= R.dead.t ? s - R.dead.t : null, fell: !!(R.fell && s >= R.fell.t),
    };
  };
  // les balles visibles à l'instant s : [{ b, x, y, age }]
  S.bulletsAt = (R, s) => R.bullets.filter((b) => s >= b.t0 && s < b.t1).map((b) => ({ b, x: b.x0 + b.vx * (s - b.t0), y: b.y0 + b.vy * (s - b.t0), age: s - b.t0 }));

  // ---------- les scénarios ----------
  const firstEvent = (R, type) => R.events.find((e) => e.type === type);
  function build() {
    const sc = {};
    // 1. la tourelle : Pixel attend à découvert (la fin du clip et le début) ; elle tire au début du clip (s = 2,62).
    //    Dès que la balle d'avertissement lui a sifflé au-dessus de la tête (triche), il court jusque derrière la caisse.
    //    Les mêmes appuis dans les deux mondes : dans le monde honnête, il est touché avant de partir.
    {
      const base = { level: 'turret', x: -30, start: 99, run: 99, presses: [], shots: [2.62], dur: 5.8 };
      const b0 = S.simulate(base, { miss: true }).bullets[0];
      const start = b0.nearT + 0.06;
      sc.turret = { ...base, start, run: start + (33.4 + 30) / S.RUN, shots: [2.62, 4.05, 4.85, 5.65] };
    }
    // 2. les lasers : 3 barrières puis le drapeau
    sc.lasers = { level: 'lasers', x: -84, run: (146 + 84) / S.RUN, presses: [], dur: 3.6 };
    // 3. le saut au-dessus du trou : appui à 2 px du bord
    {
      const base = { level: 'gap', x: -88, run: 9, presses: [(-1 + 88) / S.RUN], dur: 3.4 };
      const on = S.simulate(base, { hang: true }), land = firstEvent(on, 'land');
      sc.gap = { ...base, run: land ? land.t + 0.1 : 9 };
    }
    // 4. la presse : Pixel passe dessous sans s'arrêter
    sc.crusher = { level: 'crusher', x: -92, run: (114 + 92) / S.RUN, presses: [], deaths: S.DEATHS, dur: 3.6 };
    return sc;
  }
  S.SCEN = build();
  // les deux mondes de chaque astuce, et la ligne de code qui les sépare (le « diff » affiché entre les panneaux)
  S.TRICKS = {
    turret: { cheat: { miss: true }, title: 'THE FIRST SHOT MISSES', sub: 'On purpose. It’s a warning.',
      diff: ['aimY = dogY;', 'aimY = shots === 0 ? dogY - 24 : dogY;'] },
    lasers: { cheat: { mercy: true }, title: 'YOUR HEALTH BAR LIES', sub: 'The last 30% is worth double.',
      diff: ['hp -= dmg;', 'hp -= hp < 30 ? dmg / 2 : dmg;'] },
    gap: { cheat: { hang: true }, title: 'HANG TIME', sub: 'At the top of a jump, gravity gets weaker.',
      diff: ['vy += G * dt;', 'vy += (Math.abs(vy) < 80 ? G / 2 : G) * dt;'] },
    crusher: { cheat: { easy: true }, title: 'SECRET EASY MODE', sub: 'Keep dying? It quietly slows down.',
      diff: ['speed = 1;', 'speed = deaths >= 5 ? 0.7 : 1;'] },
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
    return f;
  }
  S.pchip = pchip;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  const CAM_Y = -15; // le sol aux deux tiers du panneau (560 px de haut, zoom 6)
  // caméra : images clés [u, cx, cy, zoom] (zoom = pixels d'écran par pixel de jeu), passages adoucis
  const camTrack = (keys) => (u) => {
    if (u <= keys[0][0]) return { cx: keys[0][1], cy: keys[0][2], z: keys[0][3] };
    for (let i = 0; i < keys.length - 1; i++) {
      const [a, ...A] = keys[i], [b, ...B] = keys[i + 1];
      if (u <= b) { const k = smooth((u - a) / (b - a)); return { cx: lerp(A[0], B[0], k), cy: lerp(A[1], B[1], k), z: lerp(A[2], B[2], k) }; }
    }
    const L = keys[keys.length - 1];
    return { cx: L[1], cy: L[2], z: L[3] };
  };
  const TURRET_CAM = { cx: 34, cy: CAM_Y, z: 6 }; // la scène de la tourelle : caméra fixe (accroche, #1, fin)
  S.SEG = [
    { id: 'hook', t0: 0, t1: 2.5, scen: 'turret', warp: (u) => 2.5 + u, cam: () => TURRET_CAM },
    { id: 'turret', n: 1, t0: 2.5, t1: 7.5, scen: 'turret',
      // retour en arrière jusqu'avant le tir, presque arrêt sur le tir (le viseur), la balle au ralenti, puis la course à l'abri
      warp: pchip([[0, 5.0], [0.5, 2.36], [1.15, 2.545], [2.0, 2.598], [2.25, 2.645], [3.05, 3.15], [3.45, 3.42], [4.2, 4.25], [5.0, 4.95]]),
      cam: camTrack([[0, 34, CAM_Y, 6], [0.85, 34, CAM_Y, 6], [1.25, 31, -19, 7], [2.25, 31, -19, 7], [2.75, -14, -17, 9.5], [3.15, -14, -17, 9.5], [3.6, 34, CAM_Y, 6]]) },
    { id: 'lasers', n: 2, t0: 7.5, t1: 12.5, scen: 'lasers',
      warp: pchip([[0, 0.30, 1], [0.95, 1.10], [1.45, 1.50], [1.9, 1.585], [3.0, 1.64], [3.45, 1.85], [4.2, 2.6], [5.0, 3.4]]),
      cam: camTrack([[0, -5, CAM_Y, 6], [0.9, 28, CAM_Y, 6], [1.6, 60, CAM_Y, 6], [2.05, 70, -18, 8.5], [3.0, 70, -18, 8.5], [3.6, 100, CAM_Y, 6], [4.3, 112, CAM_Y, 6]]) },
    { id: 'gap', n: 3, t0: 12.5, t1: 17.5, scen: 'gap',
      warp: pchip([[0, 0.40, 1], [0.75, 0.95], [1.2, 1.12], [2.9, 1.54], [3.4, 1.78], [3.95, 2.25], [5.0, 3.25]]),
      cam: camTrack([[0, 8, CAM_Y, 6], [0.8, 38, CAM_Y, 6], [1.3, 40, -26, 7], [2.9, 40, -26, 7], [3.45, 46, CAM_Y, 6]]) },
    { id: 'crusher', n: 4, t0: 17.5, t1: 22.5, scen: 'crusher',
      warp: pchip([[0, 0.35, 1], [0.9, 1.05], [1.4, 1.33], [2.9, 1.48], [3.4, 1.80], [3.95, 2.25], [5.0, 3.2]]),
      cam: camTrack([[0, 2, -38, 6], [1.0, 24, -38, 6], [1.45, 40, -36, 6.4], [2.9, 40, -36, 6.4], [3.45, 66, -38, 6]]) },
    { id: 'end', t0: 22.5, t1: 25, scen: 'turret', warp: (u) => u, cam: () => TURRET_CAM },
  ];
  S.segAt = (T) => {
    T = ((T % S.DUR) + S.DUR) % S.DUR;
    const seg = S.SEG.find((g) => T >= g.t0 && T < g.t1) ?? S.SEG[S.SEG.length - 1];
    return { seg, u: T - seg.t0, T };
  };
  // vitesse de lecture (ds/du) : 1 = temps réel, < 1 = ralenti, < 0 = retour en arrière
  S.speedAt = (seg, u) => (seg.warp(u + 1e-4) - seg.warp(u - 1e-4)) / 2e-4;
  S.CAM_Y = CAM_Y;

  root.CHEAT = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
