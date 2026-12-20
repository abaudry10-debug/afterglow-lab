// Le déroulé du clip, partagé par la page (index.html) et la bande-son (clip/music.mjs).
// Toutes les parties montrées sont rejouées ici, pièce par pièce, par les vraies IA de l'entraînement (trained.json, sim.js).
// 96 à la noire : un temps = 0,625 s ; 40 temps = 25 s.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.PLAN = factory(root.BLOCKS);
})(typeof self !== 'undefined' ? self : this, function (S) {
  const P = {};
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  P.BPM = 96; P.BEAT = 60 / P.BPM;
  const B = P.BEAT;
  P.SEG = [
    { id: 'hook', t0: 0, t1: 4 * B },
    { id: 'rewind', t0: 4 * B, t1: 5 * B },
    { id: 'g1', t0: 5 * B, t1: 8 * B, gen: 1 },
    { id: 'g3', t0: 8 * B, t1: 12 * B, gen: 3 },
    { id: 'g5', t0: 12 * B, t1: 20 * B, gen: 5 },
    { id: 'champ', t0: 20 * B, t1: 30 * B, gen: 200 },
    { id: 'pause', t0: 30 * B, t1: 35 * B, gen: 200 },
    { id: 'end', t0: 35 * B, t1: 40 * B, gen: 200 },
  ];
  P.DUR = 40 * B;
  P.segAt = (T) => { T = ((T % P.DUR) + P.DUR) % P.DUR; const g = P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG.at(-1); return { seg: g, u: T - g.t0 }; };
  P.seg = (id) => P.SEG.find((s) => s.id === id);

  // la partie de test du champion montrée (graine de test, hors entraînement) : voir README
  P.CHAMP_SEED = 1011;
  P.HOOK_LEN = 4 * B;   // l'accroche : 2,5 s de jeu réel du champion, qui s'arrêtent juste avant sa pause
  P.HOOK_GAP = 8;       // images de jeu entre la fin de l'accroche et la pause

  // ---------- une partie enregistrée ----------
  P.record = (w, seed) => {
    const ev = [];
    const r = S.play(w, seed, S.GA.maxFrames, (e) => ev.push(e));
    // la durée de chaque pièce (images de jeu) et l'image de jeu où elle commence
    for (const e of ev) e.dur = e.pause || e.lose ? 60 : e.fall + S.LOCK + (e.full.length ? S.CLEAR : 0);
    const G = { ev, res: r, endFrame: ev.at(-1).frame };
    return G;
  };
  // index fractionnaire de pièce ↔ image de jeu
  P.frameOf = (G, x) => { const k = Math.min(Math.floor(x), G.ev.length - 1), e = G.ev[k]; return e.frame + clamp(x - k) * e.dur; };
  P.indexOf = (G, F) => {
    let lo = 0, hi = G.ev.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (G.ev[m].frame <= F) lo = m; else hi = m - 1; }
    const e = G.ev[lo]; return lo + clamp((F - e.frame) / e.dur);
  };

  // ---------- l'état à montrer pour un index fractionnaire ----------
  // rend { board, piece: {id, cells, x, y} | null, flash: [lignes], lines, level, next, over, paused, k }
  P.state = (G, x) => {
    const k = Math.min(Math.floor(x), G.ev.length - 1), e = G.ev[k], p = clamp(x - k);
    const st = { k, next: e.next, lines: e.lines, level: e.level, board: e.before, piece: null, flash: null, over: false, paused: false, ev: e };
    if (e.pause) { st.paused = true; st.pauseAge = p * e.dur; st.piece = { id: e.id, cells: S.PIECES[e.id][0], x: S.SPAWN_X, y: -1 }; return st; }
    if (e.lose) { st.over = true; st.overAge = p * e.dur; st.piece = { id: e.id, cells: S.PIECES[e.id][0], x: S.SPAWN_X, y: -1 }; return st; }
    const f = p * e.dur;
    if (f < e.fall) {
      const steps = Math.min(Math.abs(e.x - S.SPAWN_X), Math.floor(f / S.TAP) + 1);
      const y = Math.min(e.y, -1 + Math.floor(f / e.g));
      st.piece = { id: e.id, cells: S.PIECES[e.id][e.r], x: S.SPAWN_X + Math.sign(e.x - S.SPAWN_X) * steps, y };
    } else if (e.full.length && f < e.fall + S.CLEAR) {
      st.board = e.locked; st.flash = e.full; st.flashK = (f - e.fall) / S.CLEAR;
    } else {
      st.board = e.after; st.lines = e.lines + e.full.length; st.level = Math.floor(st.lines / S.LINES_PER_LEVEL);
    }
    return st;
  };

  // ---------- les parties du clip ----------
  P.setup = (D) => {
    const R = {};
    const K = D.keep;
    const pickLost = (gen, from = 0) => {
      for (let i = from; i < K[gen].genomes.length; i++) { const G = P.record(K[gen].genomes[i], K[gen].seeds[0]); if (G.res.lost) return { G, rank: i }; }
      return null;
    };
    R.g1 = pickLost(1, 50).G;       // une IA moyenne de la génération 1
    // génération 3 : l'IA dont la partie perdue est la plus proche de la médiane des lignes de sa génération
    R.g3 = (() => { const m = D.hist[2].linesMed; let best = null;
      for (let i = 0; i < K[3].genomes.length; i++) { const G = P.record(K[3].genomes[i], K[3].seeds[0]); if (G.res.lost && (!best || Math.abs(G.res.lines - m) < Math.abs(best.res.lines - m))) best = G; }
      return best; })();
    R.g5 = pickLost(5, 0).G;        // la meilleure IA de la génération 5 qui a perdu
    R.champ = P.record(D.champion, P.CHAMP_SEED);
    // sans la touche pause, la même IA et la même graine : combien de pièces de plus avant de perdre
    const nopause = S.play([...D.champion.slice(0, 6), 0, 0, 0, 0], P.CHAMP_SEED, S.GA.maxFrames);
    R.piecesLeft = nopause.pieces - R.champ.res.pieces;
    const c = R.champ, kp = c.ev.length - 1;
    R.pauseF = c.ev[kp].frame;
    R.hookStartF = R.pauseF - P.HOOK_GAP - P.HOOK_LEN * 60; // l'accroche : les 2,5 s de jeu juste avant la pause
    R.realLen = (R.pauseF - R.hookStartF) / 60;            // la scène du champion rejoue ces 2,5 s, puis la pause tombe
    // la scène du champion : avance rapide puis temps réel, la pause tombe pile à la fin de la scène
    const ch = P.seg('champ'), dur = ch.t1 - ch.t0;
    R.champFast = dur - R.realLen;
    R.hist = D.hist;
    R.stats = Object.fromEntries([1, 3, 5, 10, 200].map((g) => [g, D.hist[g - 1]]));
    // les tests du champion (graines 1000 à 1199) : calculés par test.mjs, rangés dans trained.json
    R.test = D.test;
    // g5 : avance rapide, puis temps réel pour ses dernières pièces
    const g5 = R.g5, n5 = g5.ev.length - 1;
    R.g5RealF = g5.ev[Math.max(0, n5 - 6)].frame;
    return R;
  };

  // index fractionnaire montré, scène par scène
  const ffwd = (u, d, n, pow = 1) => n * Math.pow(smooth(u / d) * 0.25 + 0.75 * clamp(u / d), pow);
  P.view = (R, seg, u) => {
    const d = seg.t1 - seg.t0;
    switch (seg.id) {
      case 'hook': return { G: R.champ, x: P.indexOf(R.champ, R.hookStartF + u * 60) };
      case 'rewind': { const x0 = P.indexOf(R.champ, R.hookStartF + P.HOOK_LEN * 60); return { G: R.champ, x: x0 * (1 - smooth(u / d)), rewind: true }; }
      case 'g1': case 'g3': {
        const G = R[seg.id], n = G.ev.length - 1, play = d - 0.55;
        return { G, x: u < play ? ffwd(u, play, n) : n + (u - play) / 0.55 * 0.999 };
      }
      case 'g5': {
        const G = R.g5, n = G.ev.length - 1, xr = P.indexOf(G, R.g5RealF);
        const realLen = (G.ev[n].frame - R.g5RealF) / 60, fast = d - realLen - 0.55;
        if (u < fast) return { G, x: ffwd(u, fast, xr) };
        if (u < fast + realLen) return { G, x: P.indexOf(G, R.g5RealF + (u - fast) * 60) };
        return { G, x: n + (u - fast - realLen) / 0.55 * 0.999 };
      }
      case 'champ': {
        const G = R.champ, xs = P.indexOf(G, R.hookStartF);
        if (u < R.champFast) return { G, x: ffwd(u, R.champFast, xs) };
        return { G, x: P.indexOf(G, R.hookStartF + (u - R.champFast) * 60) };
      }
      default: return { G: R.champ, x: R.champ.ev.length - 1 + 0.999 * clamp(u / 2) };
    }
  };

  // ---------- les événements pour le son (en secondes de clip) ----------
  P.events = (R) => {
    const out = [];
    for (const seg of P.SEG) {
      if (seg.id === 'pause' || seg.id === 'end') continue;
      let prev = null;
      for (let u = 0; u < seg.t1 - seg.t0; u += 1 / 600) {
        const v = P.view(R, seg, u), k = Math.floor(v.x), e = v.G.ev[Math.min(k, v.G.ev.length - 1)];
        const st = P.state(v.G, v.x);
        const key = { k, locked: !st.piece, over: st.over, paused: st.paused };
        if (prev && !v.rewind) {
          const T = seg.t0 + u, fast = seg.id !== 'hook' && !(seg.id === 'champ' && u >= R.champFast) && !(seg.id === 'g5' && v.G.ev[k] && v.G.ev[k].frame >= R.g5RealF);
          if (key.locked && (!prev.locked || prev.k !== k) && !st.over && !st.paused) out.push({ T, type: e.full && e.full.length ? 'clear' : 'lock', n: e.full ? e.full.length : 0, fast, seg: seg.id, x: e.x ?? 4, level: e.level });
          if (e.levelUp && key.locked && (!prev.locked || prev.k !== k)) out.push({ T, type: 'level', level: e.level + 1, fast, seg: seg.id });
          if (key.over && !prev.over) out.push({ T, type: 'over', seg: seg.id });
          if (key.paused && !prev.paused) out.push({ T, type: 'pause', seg: seg.id });
        }
        if (v.rewind && !prev) out.push({ T: seg.t0, type: 'rewind', seg: seg.id });
        prev = key;
      }
    }
    return out.sort((a, b) => a.T - b.T);
  };
  return P;
});
