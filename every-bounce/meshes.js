// La géométrie, construite en code, en unités de bassin (rayon 1, eau à y = 0). Chaque sommet a deux états (avant / après une amélioration) :
// le tambour gris devient une vasque de pierre, le bouton devient une fleur, l'herbe sort du sol.
// Sommet : pos A, normale A, pos B, normale B, couleur, matière, u, v = 18 flottants.
(function () {
  const TAU = Math.PI * 2, M = { STONE: 0, PETAL: 1, CORE: 2, LEAF: 3, WATER: 4, FALL: 5, LANTERN: 6, BELL: 7, TENT: 8 };
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296), rr = (a, b) => a + (b - a) * rnd();
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 873362521); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), l = (p, q, u) => p + (q - p) * u, g = (d, e) => l(h3(i, j + d, k + e), h3(i + 1, j + d, k + e), a); return l(l(g(0, 0), g(1, 0), b), l(g(0, 1), g(1, 1), b), c); }
  const mk = () => ({ V: [], I: [] }), pack = (m) => ({ verts: new Float32Array(m.V), idx: new Uint32Array(m.I) });
  // une nappe (nu × nv) définie par deux fonctions de position ; normales par différences
  function sheet(m, nu, nv, fa, fb, col, mat, uv = (u, v) => [u, v], flip = 1) {
    const v0 = m.V.length / 18, e = 1e-3, nr = (f, u, v) => { const n = cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e))); return norm(n).map((x) => x * flip); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; m.V.push(...fa(u, v), ...nr(fa, u, v), ...fb(u, v), ...nr(fb, u, v), ...(typeof col === 'function' ? col(u, v) : col), mat, ...uv(u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * (nu + 1) + i, b = a + nu + 1; m.I.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  // ── la vasque : tambour lisse → coupe de pierre sculptée, racine de roche dessous ──
  const prof = (P) => (v) => { const x = Math.min(Math.max(v, 0), 1) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), f = x - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
  const PA = [[0.001, 0], [0.5, 0], [0.86, 0], [0.96, 0], [0.99, -0.004], [1.0, -0.02], [1.0, -0.06], [1.0, -0.12], [1.0, -0.2], [1.0, -0.26], [1.0, -0.3], [1.0, -0.33], [0.99, -0.35], [0.8, -0.35], [0.5, -0.35], [0.001, -0.35]];
  const PB = [[0.80, -0.10], [0.83, -0.05], [0.845, 0.03], [0.87, 0.085], [0.91, 0.105], [0.97, 0.10], [1.01, 0.07], [1.02, 0.0], [0.985, -0.06], [1.05, -0.12], [1.08, -0.2], [0.95, -0.36], [0.76, -0.62], [0.50, -0.95], [0.24, -1.35], [0.001, -1.75]];
  function pool(seg, nv) {
    const m = mk(), a = prof(PA), b = prof(PB);
    const fb = (u, v) => { const t = u * TAU, [r, y] = b(v), k = Math.max(0, (v * 15 - 8) / 7), c = Math.cos(t), s = Math.sin(t), n = n3(c * 2.3 + 9, y * 2.2 + 4, s * 2.3 + 7) - 0.5, n2 = n3(c * 6 + 3, y * 6 + 1, s * 6 + 2) - 0.5, lobe = v < 0.6 ? 0.012 * Math.cos(t * 16) * (v > 0.2 ? 1 : 0) : 0, R = r * (1 + k * (n * 0.75 + n2 * 0.28)) + lobe; return [c * R, y + k * n * 0.35, s * R]; };
    sheet(m, seg, nv, (u, v) => { const [r, y] = a(v), t = u * TAU; return [Math.cos(t) * r, y, Math.sin(t) * r]; }, fb, [0.5, 0.5, 0.5], M.STONE, (u, v) => [u, v], 1);
    return pack(m);
  }
  function disc(seg) { const m = mk(), f = (u, v) => { const t = u * TAU, r = Math.max(v, 1e-3) * 0.86; return [Math.cos(t) * r, 0, Math.sin(t) * r]; }; sheet(m, seg, 6, f, f, [1, 1, 1], M.WATER); return pack(m); }
  // ── les fleurs : des lotus géants, pétale par pétale ; état A = bouton, état B = épanouie ──
  function flower(m, c, dir, size, hue, rings, q) {
    const up = norm(dir), sd = norm(cross(up, [0.31, 0.2, 0.93])), fw = cross(up, sd), W = (p) => [0, 1, 2].map((i) => c[i] + (sd[i] * p[0] + up[i] * p[1] + fw[i] * p[2]) * size);
    rings.forEach(([n, open, len, wid, curl], ri) => { for (let k = 0; k < n; k++) {
      const a = (k + ri * 0.5) / n * TAU + rr(-0.05, 0.05), ca = Math.cos(a), sa = Math.sin(a), L = len * rr(0.93, 1.06), op = open * rr(0.93, 1.07);
      const f = (ph0, cu, ww, sc) => (u, v) => { // u en travers, v le long
        const x = (u - 0.5) * 2, w = ww * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.pow(Math.max(v, 0), 0.72)))), 0.75) * 0.5 + 0.018 * (1 - v); let r = 0.03, y = 0; const N = 6; for (let i = 0; i < N; i++) { const p = ph0 + cu * Math.pow((i + 0.5) / N * v, 1.3); r += Math.sin(p) * L * v / N; y += Math.cos(p) * L * v / N; }
        const p = ph0 + cu * Math.pow(Math.max(v, 0), 1.3), cup = 0.34 * w * x * x, X = r - Math.cos(p) * cup, H = y + Math.sin(p) * cup, z = x * w; return W([(ca * X - sa * z) * sc, H * sc, (sa * X + ca * z) * sc]); };
      sheet(m, q[0], q[1], f(0.10 + 0.05 * ri, 0.12, wid * 0.55, 0.10), f(op, curl, wid, 1), [hue, ri / rings.length, rnd()], M.PETAL, (u, v) => [u, v], -1);
    } });
    const core = (s) => (u, v) => { const t = u * TAU, r = 0.13 * s * Math.sin(Math.min(1, v) * 1.6 + 0.02), y = 0.05 + 0.13 * s * Math.cos(v * 1.6); return W([Math.cos(t) * r, y, Math.sin(t) * r]); }; sheet(m, q[1] + 4, 3, core(0.1), core(1), [hue, 0, 0], M.CORE, undefined, -1);
  }
  function flowers(variant, low) { // un bouquet autour du bord
    seed = 40 + variant * 97; const m = mk(), q = low ? [1, 2] : [4, 7], n = 6 + variant % 3; const base = rr(0, TAU);
    for (let i = 0; i < n; i++) { const big = i % 3 === 0, a = base + i / n * TAU + rr(-0.25, 0.25), s = big ? rr(0.38, 0.47) : rr(0.21, 0.32), r = big ? 1.08 : rr(0.99, 1.1), lean = rr(0.35, 0.7), c = [Math.cos(a) * r, big ? 0.05 : 0.08, Math.sin(a) * r];
      flower(m, c, [Math.cos(a) * lean, 1, Math.sin(a) * lean], s, (rnd() * 0.5 + (big ? 0 : 0.5)) % 1, low ? [[7, 1.2, 1, 0.62, 0.3], [5, 0.7, 0.8, 0.5, 0.2]] : [[9, 1.32, 1.0, 0.50, 0.35], [9, 0.98, 0.95, 0.47, 0.25], [8, 0.62, 0.82, 0.42, 0.15], [6, 0.30, 0.62, 0.34, 0.05]], q); }
    return pack(m);
  }
  // ── feuilles, herbe, lianes ; état A = rentrées ──
  function leaves(low) {
    seed = 5; const m = mk();
    const blade = (c, d, L, w, bend, col, hang) => { const s = norm(cross(d, [0, 1, 0])), f = (g) => (u, v) => { const x = (u - 0.5) * w * Math.pow(Math.max(0.0, 1 - v), 0.6) * (hang ? Math.sin(Math.PI * Math.min(0.98, v * 0.9 + 0.1)) * 1.6 : 1) * g, y = L * v * (1 - bend * v * 0.5) * g, o = L * bend * v * v * 0.8 * g; return [c[0] + d[0] * o + s[0] * x, c[1] + (hang ? -y : y), c[2] + d[2] * o + s[2] * x]; }; sheet(m, 1, low ? 1 : 3, f(0.02), f(1), col, M.LEAF, (u, v) => [u, v], 1); };
    for (let i = 0; i < (low ? 90 : 420); i++) { const a = rr(0, TAU), r = rr(0.985, 1.09), k = rnd() ** 2; blade([Math.cos(a) * r, 0.02 - (r - 0.98) * 0.6, Math.sin(a) * r], [Math.cos(a + rr(-0.9, 0.9)), 0, Math.sin(a + rr(-0.9, 0.9))], 0.12 + 0.2 * k, low ? 0.05 : 0.022, rr(0.5, 1.4), [rr(0.25, 0.42), rnd(), 0], false); }
    for (let i = 0; i < (low ? 0 : 26); i++) { const a = rr(0, TAU), L = rr(0.5, 1.7), n = Math.round(L * 13); for (let j = 0; j < n; j++) { const y = -0.08 - j / n * L, b = a + rr(-0.9, 0.9), r = 1.07 - 0.05 * j / n; blade([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b), 0, Math.sin(b)], rr(0.07, 0.13), 0.07, 0.9, [rr(0.28, 0.40), rnd(), 1], true); } }
    return pack(m);
  }
  // ── les cascades : trois nappes qui débordent ──
  function falls() { const m = mk(); [[0.5, 0.52, 9], [1.7, 0.36, 7], [2.9, 0.46, 8], [4.1, 0.40, 9], [5.3, 0.50, 7]].forEach(([a, w, H]) => { const f = (g) => (u, v) => { const x = a + (u - 0.5) * w * (1 + 0.35 * v), r = 0.9 + 0.22 * Math.sqrt(Math.min(1, v * 14)) + 0.45 * v * g, y = 0.115 - H * g * v * v * 0.9 - 0.12 * v * g - Math.max(0, v - 0.02) * 0.6 * g; return [Math.cos(x) * r, y, Math.sin(x) * r]; }; sheet(m, 6, 26, f(0.03), f(1), [1, 1, 1], M.FALL); }); return pack(m); }
  const lathe = (P, seg, nv, mat, col = [1, 1, 1]) => { const m = mk(), a = prof(P), f = (u, v) => { const t = u * TAU, [r, y] = a(v); return [Math.cos(t) * r, y, Math.sin(t) * r]; }; sheet(m, seg, nv, f, f, col, mat); return pack(m); };
  const lantern = lathe([[0.001, 0.62], [0.3, 0.6], [0.46, 0.45], [0.5, 0.2], [0.44, -0.2], [0.34, -0.5], [0.3, -0.52]], 10, 12, M.LANTERN);
  // ── la méduse : ombrelle + voiles et filaments ──
  const bell = lathe([[0.001, 0.62], [0.22, 0.60], [0.45, 0.52], [0.66, 0.36], [0.80, 0.14], [0.86, -0.06], [0.84, -0.14], [0.70, -0.06], [0.45, 0.10], [0.001, 0.2]], 32, 27, M.BELL);
  const tent = (() => { seed = 3; const m = mk(); for (let i = 0; i < 26; i++) { const inner = i < 6, a = i / (inner ? 6 : 20) * TAU, r = inner ? 0.2 : 0.8, L = inner ? 2.2 : rr(2.6, 4.2), w = inner ? 0.30 : 0.028; const f = (u, v) => { const x = (u - 0.5) * w * (1 - 0.8 * v), rq = r * (1 - 0.35 * v); return [Math.cos(a) * rq - Math.sin(a) * x, -L * v, Math.sin(a) * rq + Math.cos(a) * x]; }; sheet(m, 1, 20, f, f, [inner ? 1 : 0, rnd(), 0], M.TENT); } return pack(m); })();
  window.MESH = { pool: pool(96, 45), poolLow: pool(30, 15), disc: disc(48), discLow: disc(20), fl: [0, 1, 2].map((i) => flowers(i, false)), flLow: [0, 1, 2].map((i) => flowers(i, true)), leaves: leaves(false), leavesLow: leaves(true), falls: falls(), lantern, bell, tent, rnd };
})();
