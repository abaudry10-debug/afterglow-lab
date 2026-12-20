// Le déroulé du clip « 8 enemies. Only 2 can shoot you. » (Games Are Cheating #1),
// partagé par la page (index.html) et la bande-son (clip/music.mjs).
// Un seul plan, vu de dessus, sans coupe : le joueur (YOU) au centre, des soldats tout autour.
// Seuls les soldats qui portent un jeton d'attaque (le badge doré) ont le droit de tirer ; les autres jouent la comédie.
// Quand un tireur meurt, son jeton passe à un autre. 8 → 20 → 50 ennemis : toujours 2 tireurs.
// Puis on donne un jeton à tous : le joueur tient quelques dixièmes de seconde. Révélation : le vrai code de Half-Life (1998).
// 120 à la noire, 22 s = 11 mesures. Tout ce qui est dessiné est une illustration (signalée à l'écran) ; les faits sont dans README.md.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.BPM = 120; P.BEAT = 0.5; P.DUR = 22; P.FPS = 30;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const seg = (T, a, b) => sm((T - a) / (b - a));
  const hash = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
  P.sm = sm; P.seg = seg; P.clamp = clamp; P.hash = hash;

  // ---------- les moments du clip (secondes) ----------
  P.K = {
    kill0: 0.6,                    // le joueur abat le 1er tireur : son jeton passe à un autre
    acting: 1.6,                   // « The other 6? Just ACTING. »
    kill1: 4.5, kill2: 6.0,        // « Kill a shooter… the token moves. »
    wave1: 7.0, still1: 8.6,       // 20 ennemis : toujours 2
    wave2: 10.0, still2: 11.8,     // 50 ennemis : toujours 2
    what: 13.0, all: 14.0, fire: 14.3, // un jeton pour tous
    rw0: 15.6, rw1: 16.2,          // ◀◀
    reveal: 16.3, others: 18.2,    // le vrai code, puis Half-Life 2 et DOOM
    leave: 18.0, back0: 19.8, back1: 20.5, // les renforts repartent, la caméra revient
    kill3: 20.4, last: 20.5,       // dernier jeton qui passe ; phrase de fin
  };
  const K = P.K;
  P.PLAYER = { x: 540, y: 1150 };

  // ---------- les places autour du joueur ----------
  const RING = 330;
  P.SLOT = [202.5, 337.5, 247.5, 22.5, 67.5, 112.5, 157.5, 292.5].map((deg, i) => {
    const a = deg * Math.PI / 180, r = RING + (i % 2 ? 14 : -10);
    return { x: P.PLAYER.x + r * Math.cos(a), y: P.PLAYER.y + r * Math.sin(a), a };
  });
  const out = (x, y, d = 1300) => { const a = Math.atan2(y - P.PLAYER.y, x - P.PLAYER.x); return { x: P.PLAYER.x + d * Math.cos(a), y: P.PLAYER.y + d * Math.sin(a) }; };

  // ---------- les soldats ----------
  // keys : [T, x, y] (position lissée entre deux clés) ; die : instant de la mort ; born : apparition
  const S = [];
  const add = (o) => { o.id = S.length; o.bubbles = o.bubbles || []; S.push(o); return o; };
  const at = (i) => [P.SLOT[i].x, P.SLOT[i].y];
  // les 8 du début : un petit pas de côté de temps en temps (se mettre à couvert, ressortir)
  const sway = (i, a, b) => {
    const [x, y] = at(i), s = P.SLOT[i], tx = -Math.sin(s.a), ty = Math.cos(s.a), d = (i % 2 ? 1 : -1) * 46;
    const keys = [[a, x, y]];
    for (let t = a + 1.3 + hash(i) * 0.6; t < b - 1.2; t += 2.6 + hash(i * 3 + t) * 1.2) {
      keys.push([t, x, y], [t + 0.45, x + tx * d, y + ty * d], [t + 1.4, x + tx * d, y + ty * d], [t + 1.85, x, y]);
    }
    keys.push([b, x, y]);
    return keys;
  };
  const still = (i, a, b) => [[a, ...at(i)], [b, ...at(i)]];
  // places 0 et 1 : tireurs au début. Mort de 0 à kill0 (jeton → 2), de 2 à kill1 (jeton → la relève de 0),
  // de 1 à kill2 (jeton → 3), de 3 à kill3 (jeton → la relève de 1). À la fin : jetons en 0 et 1, comme à l'image 0.
  const o0 = add({ slot: 0, keys: still(0, 0, 1), die: K.kill0, born: -1 });
  const o1 = add({ slot: 1, keys: still(1, 0, 7), die: K.kill2, born: -1 });
  const o2 = add({ slot: 2, keys: sway(2, 0, K.kill1), die: K.kill1, born: -1 });
  const o3 = add({ slot: 3, keys: sway(3, 0, 6.2).concat(still(3, 6.4, 22)), die: K.kill3, born: -1 });
  for (const i of [4, 5, 6, 7]) add({ slot: i, keys: sway(i, 0, 22), born: -1 });
  // les relèves : elles arrivent en courant depuis le bord
  const relief = (i, a, b, txt) => { const [x, y] = at(i), o = out(x, y, 900); return add({ slot: i, keys: [[a, o.x, o.y], [b, x, y], [30, x, y]], born: a, bubbles: txt ? [[a + 0.3, txt]] : [] }); };
  const r0 = relief(0, 1.4, 2.8, 'MOVING UP!');
  const r2 = relief(2, 5.0, 6.4, '');
  const r1 = relief(1, 6.6, 7.9, '');
  const r3 = relief(3, 20.75, 21.75, '');
  P.relief3 = r3.id;
  // les renforts : 12 à 20 ennemis, puis 30 de plus ; ils repartent en courant pendant la révélation
  const ring = (n, r0_, r1_, phase, seed) => {
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI + phase + (hash(seed + k) - 0.5) * 0.25;
      const r = r0_ + (r1_ - r0_) * hash(seed * 7 + k);
      pts.push({ x: P.PLAYER.x + r * Math.cos(a), y: P.PLAYER.y + r * Math.sin(a) * 1.12 });
    }
    return pts;
  };
  const wave = (pts, t0, spread, seed) => pts.forEach((p, k) => {
    const a = t0 + spread * hash(seed + k * 13), o = out(p.x, p.y, 1500), l = K.leave + 1.2 * hash(seed + k * 5), o2 = out(p.x, p.y, 1700);
    add({ keys: [[a, o.x, o.y], [a + 1.1, p.x, p.y], [l, p.x, p.y], [l + 1.3, o2.x, o2.y]], born: a, gone: l + 1.3, extra: true });
  });
  wave(ring(12, 520, 610, 0.26, 11), K.wave1 + 0.15, 1.2, 101);
  wave(ring(30, 700, 860, 0.1, 37), K.wave2 + 0.15, 1.4, 303);
  P.S = S;
  // qui parle (comédie) : des bulles calées sur la musique, seulement chez ceux qui n'ont pas de jeton
  const LINES = ['FLANKING!', 'COVER ME!', 'GO GO GO!', 'RELOADING!', 'SUPPRESSING!', 'HOLD HERE!', 'MOVE IN!', 'CONTACT!'];
  const say = (o, T, txt) => o.bubbles.push([T, txt]);
  say(S[5], 1.75, 'FLANKING!'); say(S[7], 2.1, 'COVER ME!'); say(S[6], 2.45, 'GO GO GO!'); say(S[4], 2.8, 'RELOADING!'); say(o3, 3.15, 'SUPPRESSING!');
  say(S[7], 5.3, 'FLANKING!'); say(S[5], 6.9, 'HOLD HERE!');
  S.filter((o) => o.extra).forEach((o, k) => { if (k % 4 === 1) say(o, o.born + 1.2 + hash(k) * 1.5, LINES[k % LINES.length]); });
  say(S[6], 19.95, 'COVER ME!'); say(S[4], 20.55, 'FLANKING!');

  // ---------- les jetons (droit de tirer) ----------
  // passages : [instant, de (mort), vers] ; le jeton vole 0,45 s de l'un à l'autre
  P.FLY = 0.45;
  P.PASS = [[K.kill0, o0.id, o2.id], [K.kill1, o2.id, r0.id], [K.kill2, o1.id, o3.id], [K.kill3, o3.id, r1.id]];
  P.holders = (T) => {
    // ceux qui ont le droit de tirer à l'instant T (hors « tous ») ; à T = 0 : places 0 et 1
    const h = new Set([o0.id, o1.id]);
    for (const [t, from, to] of P.PASS) { if (T >= t) h.delete(from); if (T >= t + P.FLY) h.add(to); }
    return h;
  };
  // un jeton pour tous (14,0 → rembobinage)
  P.allK = (T) => (T < K.all ? 0 : T < K.rw0 ? seg(T, K.all, K.all + 0.5) : 1 - seg(T, K.rw0, K.rw1));
  P.allOrder = (o) => hash(o.id * 17) * 0.45; // l'ordre où les jetons apparaissent
  P.hasToken = (o, T) => P.alive(o, T) && (P.holders(T).has(o.id) || (P.allK(T) > 0 && T >= K.all + P.allOrder(o) && T < K.rw0 + 0.6 * (1 - P.allOrder(o) / 0.45)));

  // ---------- positions, vie ----------
  P.pos = (o, T) => {
    const k = o.keys;
    if (T <= k[0][0]) return { x: k[0][1], y: k[0][2], v: 0 };
    for (let j = 1; j < k.length; j++) if (T < k[j][0]) {
      const [a, x0, y0] = k[j - 1], [b, x1, y1] = k[j], u = sm((T - a) / (b - a));
      const moving = (x0 !== x1 || y0 !== y1) ? Math.sin(Math.PI * clamp((T - a) / (b - a))) : 0;
      return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, v: moving };
    }
    const l = k[k.length - 1]; return { x: l[1], y: l[2], v: 0 };
  };
  P.alive = (o, T) => T >= o.born && (o.die === undefined || T < o.die) && (o.gone === undefined || T < o.gone);
  P.visible = (o, T) => T >= o.born && (o.gone === undefined || T < o.gone) && (o.die === undefined || T < o.die + 0.9);
  // les ennemis présents (pour le compteur) : arrivés et vivants
  P.count = (T) => S.filter((o) => P.alive(o, T) && T >= o.born + 0.2).length;

  // ---------- les tirs ----------
  // tir du joueur : 3 balles juste avant chaque mort, celle qui tue arrive à l'instant de la mort
  P.TRAVEL = 0.09;
  P.playerShots = () => {
    const r = [];
    for (const [t, from] of P.PASS) for (let k = 0; k < 3; k++) r.push({ T: t - P.TRAVEL - (2 - k) * 0.08, to: from });
    return r;
  };
  // rafales des tireurs : 3 balles, toutes les ~1,1 s ; certaines touchent (−6 PV), les autres sifflent à côté
  P.DMG = 6;
  P.enemyShots = (() => {
    let memo = null;
    return () => {
      if (memo) return memo;
      const r = [];
      for (const o of S) {
        // rafales normales (quand il a un jeton)
        const ph = hash(o.id * 5 + 1) * 1.1;
        for (let t = ph; t < P.DUR; t += 1.1) {
          if (t > 21.0) break;
          if (!P.hasToken(o, t) || P.allK(t) > 0 || t >= K.all - 0.3) continue;
          for (let k = 0; k < 3; k++) r.push({ T: t + k * 0.1, from: o.id, hit: k === 1 && hash(o.id * 3 + Math.round(t * 10)) < 0.6 });
        }
        // le déluge : tous tirent à partir de 14,3 s
        if (P.alive(o, K.fire)) {
          const t0 = K.fire + hash(o.id * 11) * 0.3;
          for (let k = 0; k < 4; k++) r.push({ T: t0 + k * 0.1, from: o.id, hit: hash(o.id * 7 + k) < 0.55, flood: true });
        }
      }
      return (memo = r.sort((a, b) => a.T - b.T));
    };
  })();
  // les points de vie (100 = plein ; récupère 10 PV/s) ; mort au déluge, rendus par le rembobinage
  P.REGEN = 10;
  P.hpTrack = (() => {
    let memo = null;
    return () => {
      if (memo) return memo;
      const dt = 1 / 240, n = Math.ceil(P.DUR / dt) + 1, hp = new Float32Array(n), shots = P.enemyShots().filter((s) => s.hit);
      let h = 100, j = 0, dead = -1, down = false;
      for (let i = 0; i < n; i++) {
        const T = i * dt;
        if (down && T >= K.rw1) { down = false; h = 100; } // rendu par le rembobinage
        while (j < shots.length && shots[j].T + P.TRAVEL <= T) { if (!down) h -= P.DMG; j++; }
        if (h <= 0 && !down) { if (dead < 0) dead = T; down = true; h = 0; }
        if (!down) h = Math.min(100, h + P.REGEN * dt);
        hp[i] = h;
      }
      return (memo = { hp, dt, dead });
    };
  })();
  P.deathT = () => P.hpTrack().dead;
  // durée de survie affichée : de la 1re balle du déluge à la mort (calculée, pas inventée)
  P.survive = () => P.deathT() - (P.enemyShots().find((s) => s.flood).T + P.TRAVEL);
  P.hp = (T) => {
    const { hp, dt } = P.hpTrack();
    if (T >= K.rw0 && T < K.rw1) return 100 * seg(T, K.rw0 + 0.1, K.rw1 - 0.05);
    return hp[Math.min(hp.length - 1, Math.round(T / dt))];
  };
  P.dead = (T) => T >= P.deathT() && T < K.rw0;

  // ---------- la visée du joueur (angle) ----------
  // vers la prochaine cible ; il tourne en 0,35 s après chaque mort. Après la dernière : vers la place 0 (la boucle).
  const angTo = (p) => Math.atan2(p.y - P.PLAYER.y, p.x - P.PLAYER.x);
  P.aim = (T) => {
    let prev = null;
    for (const [t, id] of P.PASS) {
      if (T < t) {
        const tgt = angTo(P.pos(S[id], T));
        if (!prev) return tgt;
        let d = tgt - prev.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        return prev.a + d * seg(T, prev.t + 0.05, prev.t + 0.4);
      }
      prev = { t, a: angTo(P.pos(S[id], t - 0.01)) };
    }
    let d = angTo(P.SLOT[0]) - prev.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return prev.a + d * seg(T, prev.t + 0.05, prev.t + 0.4);
  };

  // ---------- la caméra ----------
  P.cam = (T) => {
    const z = (a, b, s0, s1) => s0 * (s1 / s0) ** seg(T, a, b);
    const A = 1.35, B = 1.0, Cc = 0.72;
    let s = A;
    if (T < K.wave1) s = A;
    else if (T < K.wave2) s = z(K.wave1, K.wave1 + 1.0, A, B);
    else if (T < K.back0) s = z(K.wave2, K.wave2 + 1.0, B, Cc);
    else s = z(K.back0, K.back1, Cc, A);
    return { x: P.PLAYER.x, y: P.PLAYER.y, s, sy: 1075 };
  };
  return P;
});
