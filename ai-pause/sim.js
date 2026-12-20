// Le jeu et l'IA du clip « This AI has never lost. Not once. » (extra-48-A-ai-pause).
// Un jeu de blocs qui tombent (10 × 20, 7 pièces de 4 carrés), écrit pour le clip, et une IA qui le joue :
// pour chaque pièce, elle essaie toutes les positions qu'elle peut atteindre et garde celle que ses poids notent le mieux.
// Elle a aussi une touche PAUSE. Une fois en pause, le jeu ne reprend jamais (comme l'IA de Tom Murphy VII sur Tetris, 2013).
// Tout est déterministe : la même graine et les mêmes poids redonnent la même partie au bit près (page, son, entraînement).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BLOCKS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const S = {};
  const W = 10, H = 20;
  S.W = W; S.H = H;

  // ---------- les pièces (rotations en coordonnées [x, y], y vers le bas) ----------
  const BASE = [
    [[0, 1], [1, 1], [2, 1], [3, 1]], // I
    [[0, 0], [1, 0], [0, 1], [1, 1]], // O
    [[1, 0], [0, 1], [1, 1], [2, 1]], // T
    [[1, 0], [2, 0], [0, 1], [1, 1]], // S
    [[0, 0], [1, 0], [1, 1], [2, 1]], // Z
    [[0, 0], [0, 1], [1, 1], [2, 1]], // J
    [[2, 0], [0, 1], [1, 1], [2, 1]], // L
  ];
  const norm = (cells) => {
    const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
    return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  };
  const key = (c) => c.map((p) => p.join(',')).join(';');
  S.PIECES = BASE.map((b) => {
    const rots = []; let c = b;
    for (let r = 0; r < 4; r++) {
      const n = norm(c);
      if (!rots.some((x) => key(x) === key(n))) rots.push(n);
      c = c.map(([x, y]) => [-y, x]);
    }
    return rots;
  });
  S.pieceW = (cells) => Math.max(...cells.map((c) => c[0])) + 1;

  // ---------- hasard à graine (mulberry32) ----------
  S.rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ---------- la vitesse ----------
  // Images de jeu (60 par seconde) pour descendre d'une ligne, par niveau : la table de la NES (niveaux 0 à 29),
  // resserrée pour que le niveau monte toutes les 5 lignes. Au niveau 19 et au-delà : 1 ligne par image, la « vitesse limite ».
  S.GRAV = [48, 43, 38, 33, 28, 23, 18, 13, 8, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 1];
  S.LINES_PER_LEVEL = 5;
  // Au-delà, notre jeu continue d'accélérer (2 lignes par image au niveau 24, 4 au niveau 29) : personne ne tient indéfiniment.
  S.gravity = (level) => (level >= 29 ? 0.25 : level >= 24 ? 0.5 : S.GRAV[Math.min(level, S.GRAV.length - 1)]);
  S.KILL_LEVEL = S.GRAV.length - 1;
  // L'IA appuie comme un très bon joueur : un déplacement d'une case toutes les 4 images (15 par seconde).
  S.TAP = 4;
  S.SPAWN_X = 3;
  S.LOCK = 10; // images entre deux pièces (pose + apparition)
  S.CLEAR = 18; // images de plus quand des lignes partent

  // ---------- la grille ----------
  S.newGame = (seed) => ({ board: new Uint8Array(W * H), rnd: S.rng(seed), lines: 0, level: 0, pieces: 0, frame: 0, over: false, paused: false, next: -1, cur: -1 });
  const fits = (board, cells, x, y) => {
    for (const [cx, cy] of cells) {
      const X = x + cx, Y = y + cy;
      if (X < 0 || X >= W || Y >= H) return false;
      if (Y >= 0 && board[Y * W + X]) return false;
    }
    return true;
  };
  S.fits = fits;
  const dropY = (board, cells, x) => { let y = -1; if (!fits(board, cells, x, y)) return null; while (fits(board, cells, x, y + 1)) y++; return y; };
  S.dropY = dropY;

  // ce qui décrit une grille pour l'IA
  S.features = (board) => {
    const hts = new Array(W).fill(0);
    let holes = 0;
    for (let x = 0; x < W; x++) {
      let seen = false;
      for (let y = 0; y < H; y++) {
        if (board[y * W + x]) { if (!seen) { hts[x] = H - y; seen = true; } }
        else if (seen) holes++;
      }
    }
    let agg = 0, bump = 0, maxH = 0, wells = 0;
    for (let x = 0; x < W; x++) {
      agg += hts[x]; maxH = Math.max(maxH, hts[x]);
      if (x) bump += Math.abs(hts[x] - hts[x - 1]);
      const l = x ? hts[x - 1] : 99, r = x < W - 1 ? hts[x + 1] : 99, d = Math.min(l, r) - hts[x];
      if (d > 2) wells += d - 2;
    }
    return { hts, agg, holes, bump, maxH, wells };
  };

  // place les cellules et enlève les lignes pleines ; rend la nouvelle grille, les lignes pleines (indices), et la grille avant effacement
  S.place = (board, cells, x, y, id) => {
    const b = board.slice();
    for (const [cx, cy] of cells) { const Y = y + cy; if (Y < 0) return null; b[Y * W + x + cx] = id + 1; }
    const full = [];
    for (let r = 0; r < H; r++) { let f = true; for (let c = 0; c < W; c++) if (!b[r * W + c]) { f = false; break; } if (f) full.push(r); }
    if (!full.length) return { board: b, full, locked: b };
    const n = new Uint8Array(W * H); let w = H - 1;
    for (let r = H - 1; r >= 0; r--) { if (full.includes(r)) continue; n.set(b.subarray(r * W, r * W + W), w * W); w--; }
    return { board: n, full, locked: b };
  };

  // Les positions atteignables : la pièce apparaît en haut au milieu (colonne 3) et tombe pendant qu'on la déplace.
  // Elle a le temps de faire floor(images de chute / TAP) déplacements, où les images de chute sont celles de la chute
  // jusqu'à la pile sous la colonne d'apparition. Plus la pile du milieu est haute et plus le niveau est rapide, moins on va loin.
  S.reach = (board, id, level) => {
    const out = [], g = S.gravity(level);
    S.PIECES[id].forEach((cells, r) => {
      const y0 = dropY(board, cells, S.SPAWN_X);
      if (y0 === null) return;
      const budget = Math.floor(((y0 + 1) * g) / S.TAP);
      for (const dir of [-1, 1]) {
        for (let k = dir === 1 ? 0 : 1; k <= budget; k++) {
          const x = S.SPAWN_X + dir * k;
          // le chemin en haut de la grille doit être libre
          if (!fits(board, cells, x, -1)) break;
          const y = dropY(board, cells, x);
          if (y === null) break;
          out.push({ r, x, y });
        }
      }
    });
    return out;
  };

  // ---------- l'IA ----------
  // Poids de placement (6) : lignes faites, hauteur totale, trous, bosses, hauteur max, puits ; puis poids de la pause (4) :
  // la pause est pressée si  P0·hauteur max/20 + P1·trous/20 + P2·(1 − déplacements possibles/5) + P3  > 1.
  S.NW = 10;
  S.decide = (game, w) => {
    const id = game.cur, opts = S.reach(game.board, id, game.level);
    const f0 = S.features(game.board);
    const nOpt = opts.length;
    // la pause
    const g = S.gravity(game.level), cells = S.PIECES[id][0], y0 = dropY(game.board, cells, S.SPAWN_X);
    const room = y0 === null ? 0 : Math.min(5, Math.floor(((y0 + 1) * g) / S.TAP));
    const p = w[6] * f0.maxH / 20 + w[7] * f0.holes / 20 + w[8] * (1 - room / 5) + w[9];
    if (p > 1 || !nOpt) return p > 1 ? { pause: true, p } : { lose: true };
    let best = null, bs = -Infinity;
    for (const o of opts) {
      const res = S.place(game.board, S.PIECES[id][o.r], o.x, o.y, id);
      if (!res) continue;
      const f = S.features(res.board);
      const s = w[0] * res.full.length + w[1] * f.agg / 10 + w[2] * f.holes + w[3] * f.bump / 5 + w[4] * f.maxH / 5 + w[5] * f.wells / 5;
      if (s > bs) { bs = s; best = { ...o, res }; }
    }
    return best ? { move: best, p } : { lose: true };
  };

  // Une partie : onStep(event) reçoit chaque pièce posée (pour la page et le son). Arrêt : perdu, pause, ou maxFrames.
  S.play = (w, seed, maxFrames, onStep) => {
    const G = S.newGame(seed);
    G.next = Math.floor(G.rnd() * 7);
    while (!G.over && !G.paused && G.frame < maxFrames) {
      G.cur = G.next; G.next = Math.floor(G.rnd() * 7);
      const d = S.decide(G, w);
      const ev = { k: G.pieces, id: G.cur, next: G.next, frame: G.frame, level: G.level, lines: G.lines, before: G.board };
      if (d.pause) { G.paused = true; ev.pause = true; onStep && onStep(ev); break; }
      if (d.lose) {
        // aucune place : la pièce apparaît dans la pile, la partie est perdue
        G.over = true; ev.lose = true; onStep && onStep(ev); break;
      }
      const m = d.move, g = S.gravity(G.level);
      ev.r = m.r; ev.x = m.x; ev.y = m.y; ev.g = g; ev.full = m.res.full; ev.locked = m.res.locked; ev.after = m.res.board;
      const fall = (m.y + 1) * g;
      ev.fall = fall;
      G.frame += fall + S.LOCK + (m.res.full.length ? S.CLEAR : 0);
      G.board = m.res.board; G.lines += m.res.full.length; G.pieces++;
      const lv = Math.floor(G.lines / S.LINES_PER_LEVEL);
      ev.levelUp = lv > G.level; G.level = lv;
      onStep && onStep(ev);
    }
    return { lines: G.lines, level: G.level, pieces: G.pieces, frames: G.frame, lost: G.over, paused: G.paused, timeout: !G.over && !G.paused };
  };

  // ---------- l'entraînement : algorithme génétique ----------
  // Chaque IA joue 2 parties (graines communes à toute la génération, nouvelles à chaque génération).
  // Score d'une partie : 10 points par ligne ; perdre coûte 300 points. La pause ne rapporte rien : elle arrête juste la partie.
  S.GA = { pop: 100, elite: 10, games: 2, maxFrames: 60 * 60 * 120, pointsPerLine: 10, losePenalty: 300, mutP: 0.15, mutS: 0.25 };
  S.fitness = (r) => S.GA.pointsPerLine * r.lines - (r.lost ? S.GA.losePenalty : 0);
  S.randomGenome = (rnd) => {
    const gs = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return u - 3; };
    // placement : au hasard ; pause : 0 (au départ, l'IA n'appuie jamais sur pause : il faut que la mutation la trouve)
    return [gs(), gs(), gs(), gs(), gs(), gs(), 0, 0, 0, 0];
  };
  S.child = (a, b, rnd) => {
    const gs = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 0.7071; };
    return a.map((x, i) => {
      let v = rnd() < 0.5 ? x : b[i];
      if (rnd() < S.GA.mutP) v += S.GA.mutS * gs();
      return v;
    });
  };
  return S;
});
