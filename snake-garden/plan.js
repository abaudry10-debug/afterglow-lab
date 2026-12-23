// Le plan du clip : la partie (game.js), le tempo (deux coups par croche de la musique), les textes, la caméra. Tout est fonction de t : même t, même image.
(function (root) {
  const G = typeof module !== 'undefined' ? require('./game.js') : root.GAME, { GW, GH, NC, L0 } = G;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
  const DUR = 23, SEED = 3, PICKS = [7, 5, 4, 2, 3, 5, 2, 2, 7, 6, 8, 7, 3, 6, 1, 6, 3, 6, 5, 5, 7, 2, 0], g = G.play(SEED, PICKS), M = g.m;
  // ── le tempo : TM[m] = instant où le coup m est joué ──
  const T0 = -0.45, TM = [T0], rate = (m) => lerp(9.8, 26, Math.pow(clamp(m / 236), 1.35)) * (m < 5 ? 0.55 + 0.09 * m : 1), END = M - 1; // END : il ne reste plus qu'une case
  for (let m = 0; m < END; m++) TM.push(TM[m] + (m < END - 8 ? 1 / rate(m) : 0.055 + 0.013 * (m - END + 8)));
  const LAST = TM[END], FILL = LAST + 1.25; TM.push(FILL); // la dernière case se fait attendre
  const FACE = FILL + 1.30, WINK = FILL + 2.35, FADE = FILL + 3.35, BACK = DUR; // portrait lisible, clin d'œil, le serpent se défait, retour au départ
  function mAt(t) { if (t <= T0) return 0; if (t >= FILL) return M; let a = 0, b = M; while (b - a > 1) { const c = (a + b) >> 1; if (TM[c] <= t) a = c; else b = c; } const u = (t - TM[a]) / (TM[b] - TM[a]); return a + (a === END ? 0.30 * sm(u / 0.75) + 0.70 * Math.pow(clamp((u - 0.80) / 0.20), 2) : u); }
  const play = (t) => (t >= DUR + T0 ? t - DUR : t); // la partie suivante commence juste avant la fin de la boucle
  // la position de la case c (x à droite, z vers le bas de l'image)
  const cx = (c) => (c % GW) - GW / 2 + 0.5, cz = (c) => ((c / GW) | 0) - GH / 2 + 0.5, XZ = (c) => [cx(c), cz(c)];
  const seq = g.seq, nS = seq.length;
  // le corps suit une ligne arrondie : u entier = bord entre deux cases ; la case i couvre [i, i+1]
  function path(u) {
    const i = clamp(Math.floor(u), 0, nS - 1), f = u - i, c = XZ(seq[i]), p = XZ(i > 0 ? seq[i - 1] : seq[nS - L0 - 1]), n = XZ(i < nS - 1 ? seq[i + 1] : seq[L0]), d1 = [n[0] - c[0], n[1] - c[1]], d0 = [c[0] - p[0], c[1] - p[1]]; // les deux bouts se raccordent : la fin de la partie est la position du départ
    if (d0[0] === d1[0] && d0[1] === d1[1]) return [c[0] + d0[0] * (f - 0.5), c[1] + d0[1] * (f - 0.5), d0[0], d0[1]];
    const o = [c[0] - d0[0] * 0.5 + d1[0] * 0.5, c[1] - d0[1] * 0.5 + d1[1] * 0.5], a = clamp(f) * Math.PI / 2, s = Math.sin(a), k = Math.cos(a); // quart de tour de rayon 0,5
    return [o[0] - d1[0] * 0.5 * k + d0[0] * 0.5 * s, o[1] - d1[1] * 0.5 * k + d0[1] * 0.5 * s, d0[0] * k + d1[0] * s, d0[1] * k + d1[1] * s];
  }
  function snake(t) { // m : coups joués (avec la fraction), head : u du bout de la tête, len : longueur en cases (continue)
    const m = mAt(play(t)), i = Math.min(M, Math.floor(m)), f = m - i, a = g.tails[i], b = g.tails[Math.min(M, i + 1)], head = L0 + m, tail = lerp(a, b, f); return { m, head, tail, len: head - tail, left: NC - (L0 + i - a) };
  }
  // quand chaque case est occupée : liste [entrée, sortie] en temps
  const occ = Array.from({ length: NC }, () => []); { const out = new Array(nS).fill(1e9); for (let m = 1; m <= M; m++) if (g.tails[m] > g.tails[m - 1]) out[g.tails[m] - 1] = TM[m]; seq.forEach((c, i) => occ[c].push([i < L0 ? -99 : TM[i - L0 + 1] - 0.02, out[i]])); }
  const fruits = g.fruits.map((f, i) => ({ ...f, i, x: cx(f.c), z: cz(f.c), t0: i === 0 ? T0 - 0.3 : TM[f.from] + 0.02, t1: TM[f.eat], m: f.eat }));
  const eaten = (t) => { let n = 0; const p = play(t); while (n < fruits.length && fruits[n].t1 <= p) n++; return n; };
  // les frôlements : la tête allait droit dans son corps et tourne au dernier moment
  const graze = []; for (let i = L0; i < nS - 1; i++) { const h = seq[i], a = h + h - seq[i - 1], m = i - L0 + 1; if (seq[i + 1] !== a && a >= 0 && a < NC && G.adj(h, a)) { let in_ = false; for (let j = g.tails[m]; j < i; j++) if (seq[j] === a) in_ = true; if (in_) graze.push({ t: TM[m], x: (cx(h) + cx(a)) / 2, z: (cz(h) + cz(a)) / 2, m }); } }
  // ── la caméra : un seul plan. cible x y z, lacet, hauteur (degrés), distance, mise au point (flou) ──
  const lc = XZ(seq[nS - 1]), CK = [
    [0, 2.65, 1.25, 3.3, 15, 14.5, 12.6, 0.7, 42], [0.7, 2.85, 0.9, 2.4, 13, 22, 15, 0.55, 40], [1.7, 0.8, 0.1, 0.6, 9, 40, 25, 0.3, 36], [3.3, 0, 0, -0.7, 4, 56, 42, 0, 34], [5.4, -0.9, 0, 1.2, -3, 53, 36, 0, 34], [8.0, -0.9, 0, -1.0, -7, 54, 36, 0, 34], [10.4, -0.2, 0, -2.2, 3, 54, 37, 0, 34], [12.7, 0, 0, -0.8, 5, 60, 41, 0, 34], [14.9, 0.5, 0, 0.6, 2, 57, 35.5, 0, 34],
    [LAST, lc[0] - 0.4, 0.2, lc[1] - 0.9, -13, 43, 14, 0.6, 34], [FILL - 0.05, lc[0] - 0.1, 0.35, lc[1] - 0.35, -18, 36, 9.5, 0.9, 34], [FILL + 1.35, 0, 0, 0, -2, 86, 39, 0, 34], [WINK, 0, 0, -0.1, 0, 89.4, 37.5, 0, 34], [FADE + 0.15, 0, 0, -0.1, 0, 89, 38, 0, 34], [DUR - 0.75, 1.9, 0.6, 2.4, 14, 34, 18, 0.4, 38]];
  const nk = CK.length, KK = (i) => { const j = ((i % nk) + nk) % nk, w = Math.floor(i / nk); return [CK[j][0] + w * DUR, ...CK[j].slice(1)]; };
  const slope = (i, a) => { const p = KK(i - 1), q = KK(i), r = KK(i + 1), h0 = q[0] - p[0], h1 = r[0] - q[0], s0 = (q[a] - p[a]) / h0, s1 = (r[a] - q[a]) / h1; return s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); };
  function cam(t) {
    let i = 0; while (i + 1 < nk && CK[i + 1][0] <= t) i++; const p = KK(i), q = KK(i + 1), h = q[0] - p[0], u = (t - p[0]) / h, u2 = u * u, u3 = u2 * u, v = []; for (let a = 1; a < 9; a++) v.push((2 * u3 - 3 * u2 + 1) * p[a] + (u3 - 2 * u2 + u) * h * slope(i, a) + (3 * u2 - 2 * u3) * q[a] + (u3 - u2) * h * slope(i + 1, a));
    const [x, y, z, yw, e, d, dof, fv] = v, a = yw * Math.PI / 180, b = e * Math.PI / 180, o = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; return { pos: [x + o[0] * d, y + o[1] * d, z + o[2] * d], target: [x, y, z], up: [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)], fov: fv * Math.PI / 180, dist: d, dof: clamp(dof), el: b };
  }
  // le jardin s'épanouit à chaque fruit ; il se referme quand le serpent se défait
  const calm = (t) => 1 - sm((t - FADE) / 1.5), prog = (t) => { let s = 0; for (const f of fruits) s += sm((t - f.t1) / 0.55); return s / fruits.length * calm(t); };
  root.PLAN = { DUR, graze, cam, calm, prog, G, g, M, GW, GH, NC, L0, TM, T0, LAST, FILL, FACE, WINK, FADE, BACK, END, mAt, play, path, snake, occ, fruits, eaten, cx, cz, XZ, seq, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = root.PLAN;
})(typeof window === 'undefined' ? globalThis : window);
