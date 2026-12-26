// La géométrie : un constructeur de triangles, le maillage d'une forme implicite, et l'arbre de boîtes (BVH) qui accélère le lancer de rayons.
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, u) => a + (b - a) * u, sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // une courbe lisse par des points (spline cubique naturelle), mise en table
  function curve(pts, lo, hi, n = 4096) {
    pts = pts.slice().sort((a, b) => a[0] - b[0]); const m = pts.length, x = pts.map((p) => p[0]), y = pts.map((p) => p[1]), a = Array(m).fill(0), c = Array(m).fill(0), d = Array(m).fill(0);
    for (let i = 1; i < m - 1; i++) { const h0 = x[i] - x[i - 1], h = x[i + 1] - x[i], k = 2 * (h0 + h) - h0 * c[i - 1]; c[i] = h / k; d[i] = (6 * ((y[i + 1] - y[i]) / h - (y[i] - y[i - 1]) / h0) - h0 * d[i - 1]) / k; }
    for (let i = m - 2; i > 0; i--) a[i] = d[i] - c[i] * a[i + 1];
    const ev = (t) => { if (t <= x[0]) { const h = x[1] - x[0]; return y[0] + (t - x[0]) * ((y[1] - y[0]) / h - h * a[1] / 6); } if (t >= x[m - 1]) { const h = x[m - 1] - x[m - 2]; return y[m - 1] + (t - x[m - 1]) * ((y[m - 1] - y[m - 2]) / h + h * a[m - 2] / 6); }
      let i = 0; while (t > x[i + 1]) i++; const h = x[i + 1] - x[i], A = (x[i + 1] - t) / h, B = 1 - A; return A * y[i] + B * y[i + 1] + ((A * A * A - A) * a[i] + (B * B * B - B) * a[i + 1]) * h * h / 6; };
    lo ??= x[0] - 0.5; hi ??= x[m - 1] + 0.5; const T = new Float64Array(n + 2), k = n / (hi - lo); for (let i = 0; i <= n + 1; i++) T[i] = ev(lo + i / k);
    return (t) => { const u = clamp((t - lo) * k, 0, n), i = u | 0; return T[i] + (T[i + 1] - T[i]) * (u - i); };
  }

  // ── un sac de triangles ──
  class Mesh {
    constructor(cap = 1024) { this.n = 0; this.cap = cap; this.P = new Float32Array(cap * 9); this.N = new Float32Array(cap * 9); this.U = new Float32Array(cap * 6); this.M = new Uint32Array(cap); this.X = new Uint32Array(cap); this.m = 0; this.x = 0; }
    grow(k) { if (this.n + k <= this.cap) return; const c = Math.max(this.cap * 2, this.n + k), g = (A, s, T) => { const B = new T(c * s); B.set(A); return B; }; this.P = g(this.P, 9, Float32Array); this.N = g(this.N, 9, Float32Array); this.U = g(this.U, 6, Float32Array); this.M = g(this.M, 1, Uint32Array); this.X = g(this.X, 1, Uint32Array); this.cap = c; }
    mat(m, x = 0) { this.m = m; this.x = x; return this; }
    // couleur simple : rgb 0…1, rugosité, métal, lueur (0…15)
    col(c, r = 0.7, metal = 0, glow = 0) { const q = (v) => Math.round(clamp(v) * 255); this.m = 1; this.x = (q(c[0]) | (q(c[1]) << 8) | (q(c[2]) << 16) | (Math.round(clamp(r) * 15) << 24) | (((metal ? 1 : 0) | (glow << 1)) << 28)) >>> 0; return this; }
    tri(a, b, c, na, nb, nc, ua, ub, uc) { this.grow(1); const i = this.n++; if (!na) { na = nb = nc = norm(cross(sub(b, a), sub(c, a))); } this.P.set(a, i * 9); this.P.set(b, i * 9 + 3); this.P.set(c, i * 9 + 6); this.N.set(na, i * 9); this.N.set(nb, i * 9 + 3); this.N.set(nc, i * 9 + 6); if (ua) { this.U.set(ua, i * 6); this.U.set(ub, i * 6 + 2); this.U.set(uc, i * 6 + 4); } this.M[i] = this.m; this.X[i] = this.x; return this; }
    quad(a, b, c, d, uv, nn) { const u = uv ?? [[0, 0], [1, 0], [1, 1], [0, 1]]; if (nn) { this.tri(a, b, c, nn[0], nn[1], nn[2], u[0], u[1], u[2]); this.tri(a, c, d, nn[0], nn[2], nn[3], u[0], u[2], u[3]); } else { const n = norm(cross(sub(c, a), sub(d, b))); this.tri(a, b, c, n, n, n, u[0], u[1], u[2]); this.tri(a, c, d, n, n, n, u[0], u[2], u[3]); } return this; }
    // une boîte (centre, demi-tailles), tournée par une fonction si besoin
    box(c, h, f, faces = 63) { const p = (x, y, z) => { const v = [c[0] + x * h[0], c[1] + y * h[1], c[2] + z * h[2]]; return f ? f(v) : v; }; const s = [2 * h[0], 2 * h[1], 2 * h[2]], uv = (a, b) => [[0, 0], [a, 0], [a, b], [0, b]];
      if (faces & 1) this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), uv(s[2], s[1])); if (faces & 2) this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), uv(s[2], s[1]));
      if (faces & 4) this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), uv(s[0], s[2])); if (faces & 8) this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), uv(s[0], s[2]));
      if (faces & 16) this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), uv(s[0], s[1])); if (faces & 32) this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), uv(s[0], s[1])); return this; }
    // une nappe : f(u, v) → point ; normales lissées
    grid(nu, nv, f, o = {}) { const pt = [], e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); let n = norm(cross(du, dv)); if (o.flip) n = mul(n, -1); pt.push([p, n, [u * (o.su ?? 1), v * (o.sv ?? 1)]]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = pt[j * (nu + 1) + i], b = pt[j * (nu + 1) + i + 1], c = pt[(j + 1) * (nu + 1) + i + 1], d = pt[(j + 1) * (nu + 1) + i]; if (o.flat) { if (o.flip) this.quad(a[0], d[0], c[0], b[0], [a[2], d[2], c[2], b[2]]); else this.quad(a[0], b[0], c[0], d[0], [a[2], b[2], c[2], d[2]]); } else this.quad(a[0], b[0], c[0], d[0], [a[2], b[2], c[2], d[2]], [a[1], b[1], c[1], d[1]]); } return this; }
    // une révolution autour de l'axe z : profil [[r, z], …]
    lathe(prof, n = 64, o = {}) { const g = (i) => prof[Math.min(prof.length - 1, Math.max(0, i))]; for (let k = 0; k < prof.length - 1; k++) { const a = g(k), b = g(k + 1), nr = (p, q) => { const d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; }, n0 = nr(a, b), na = o.smooth && k > 0 ? nr(g(k - 1), b) : n0, nb = o.smooth && k < prof.length - 2 ? nr(a, g(k + 2)) : n0, s = o.flip ? -1 : 1;
        for (let i = 0; i < n; i++) { const t0 = i / n * 2 * Math.PI, t1 = (i + 1) / n * 2 * Math.PI, P = (p, t) => [Math.cos(t) * p[0], Math.sin(t) * p[0], p[1]], Q = (q, t) => [s * Math.cos(t) * q[0], s * Math.sin(t) * q[0], s * q[1]]; this.quad(P(a, t0), P(a, t1), P(b, t1), P(b, t0), [[i / n, a[1]], [(i + 1) / n, a[1]], [(i + 1) / n, b[1]], [i / n, b[1]]], [Q(na, t0), Q(na, t1), Q(nb, t1), Q(nb, t0)]); } } return this; }
    // un tube le long d'une ligne
    tube(line, r, n = 8, closed = false) { const m = line.length, F = []; for (let i = 0; i < m; i++) { const a = line[closed ? (i + m - 1) % m : Math.max(0, i - 1)], b = line[closed ? (i + 1) % m : Math.min(m - 1, i + 1)], t = norm(sub(b, a)), s = norm(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = cross(s, t); F.push([line[i], s, u]); }
      for (let i = 0; i < (closed ? m : m - 1); i++) { const A = F[i], B = F[(i + 1) % m]; for (let k = 0; k < n; k++) { const q = (G, j) => { const t = j / n * 2 * Math.PI, d = add(mul(G[1], Math.cos(t)), mul(G[2], Math.sin(t))); return [add(G[0], mul(d, r)), d]; }, a = q(A, k), b = q(A, k + 1), c = q(B, k + 1), d = q(B, k); this.quad(a[0], b[0], c[0], d[0], null, [a[1], b[1], c[1], d[1]]); } } return this; }
    merge(o, f, fn) { this.grow(o.n); const s = this.n; if (!f) { this.P.set(o.P.subarray(0, o.n * 9), s * 9); this.N.set(o.N.subarray(0, o.n * 9), s * 9); } else { fn ??= (n) => { const a = f([0, 0, 0]), b = f(n); return norm(sub(b, a)); }; for (let i = 0; i < o.n * 3; i++) { this.P.set(f([o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2]]), (s * 3 + i) * 3); this.N.set(fn([o.N[i * 3], o.N[i * 3 + 1], o.N[i * 3 + 2]]), (s * 3 + i) * 3); } } this.U.set(o.U.subarray(0, o.n * 6), s * 6); this.M.set(o.M.subarray(0, o.n), s); this.X.set(o.X.subarray(0, o.n), s); this.n += o.n; return this; }
  }

  // ── mailler une forme implicite f(x, y, z) < 0 : un sommet par case traversée, ramené exactement sur la surface ──
  function mesh(f, lo, hi, h, m = new Mesh(1 << 18), pick) {
    const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h)), B = 8, nb = n.map((v) => Math.ceil(v / B)), vid = new Map(), verts = [], nrm = [], e = h * 0.3, key = (i, j, k) => (i * n[1] + j) * n[2] + k;
    const grad = (x, y, z) => [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)].map((v) => v / (2 * e));
    const S = B + 1, V = new Float32Array(S * S * S), cells = [], sg = new Map();
    for (let a = 0; a < nb[0]; a++) for (let b = 0; b < nb[1]; b++) for (let c = 0; c < nb[2]; c++) {
      const cx = lo[0] + (a + 0.5) * B * h, cy = lo[1] + (b + 0.5) * B * h, cz = lo[2] + (c + 0.5) * B * h; if (Math.abs(f(cx, cy, cz)) > B * h * 1.9) continue; let any = 0;
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) for (let k = 0; k < S; k++) { const v = f(lo[0] + (a * B + i) * h, lo[1] + (b * B + j) * h, lo[2] + (c * B + k) * h); V[(i * S + j) * S + k] = v; any |= v < 0 ? 1 : 2; } if (any !== 3) continue;
      for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) for (let k = 0; k < B; k++) {
        const q = (i * S + j) * S + k; let mask = 0; for (let t = 0; t < 8; t++) if (V[q + ((t & 1) * S + ((t >> 1) & 1)) * S + (t >> 2)] < 0) mask |= 1 << t; if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, cnt = 0; for (let t = 0; t < 8; t++) for (let d = 0; d < 3; d++) { if (t & (1 << d)) continue; const t2 = t | (1 << d); if (((mask >> t) & 1) === ((mask >> t2) & 1)) continue; const v0 = V[q + ((t & 1) * S + ((t >> 1) & 1)) * S + (t >> 2)], v1 = V[q + ((t2 & 1) * S + ((t2 >> 1) & 1)) * S + (t2 >> 2)], u = v0 / (v0 - v1); sx += (t & 1) + (d === 0 ? u : 0); sy += ((t >> 1) & 1) + (d === 1 ? u : 0); sz += (t >> 2) + (d === 2 ? u : 0); cnt++; }
        const I = a * B + i, J = b * B + j, K = c * B + k; let x = lo[0] + (I + sx / cnt) * h, y = lo[1] + (J + sy / cnt) * h, z = lo[2] + (K + sz / cnt) * h; const x0 = x, y0 = y, z0 = z;
        let g; for (let it = 0; it < 3; it++) { const v = f(x, y, z); g = grad(x, y, z); const l = g[0] * g[0] + g[1] * g[1] + g[2] * g[2] + 1e-9, s = v / l; x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; } if (Math.hypot(x - x0, y - y0, z - z0) > h * 1.2) { x = x0; y = y0; z = z0; } g = grad(x, y, z);
        vid.set(key(I, J, K), verts.length); verts.push([x, y, z]); nrm.push(norm(g)); cells.push([I, J, K, mask]); } }
    // une facette par arête traversée
    const id = (i, j, k) => vid.get(key(i, j, k)); for (const [I, J, K, mask] of cells) { const s0 = mask & 1;
      for (let d = 0; d < 3; d++) { const s1 = (mask >> (1 << d)) & 1; if (s0 === s1) continue; const o = [[0, 1, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0], [1, 0, 0, 0, 1, 0]][d]; const a = id(I, J, K), b = id(I - o[0], J - o[1], K - o[2]), c = id(I - o[0] - o[3], J - o[1] - o[4], K - o[2] - o[5]), e2 = id(I - o[3], J - o[4], K - o[5]); if (a === undefined || b === undefined || c === undefined || e2 === undefined) continue; const L = s0 ? [a, e2, c, b] : [a, b, c, e2];
        for (const T of [[0, 1, 2], [0, 2, 3]]) { const [p, q, r] = T.map((t) => L[t]); if (pick) { const v = [0, 1, 2].map((t) => (verts[p][t] + verts[q][t] + verts[r][t]) / 3), z = pick(v, nrm[p]); if (z === null) continue; m.mat(z[0], z[1] ?? 0); } m.tri(verts[p], verts[q], verts[r], nrm[p], nrm[q], nrm[r], [verts[p][0], verts[p][1]], [verts[q][0], verts[q][1]], [verts[r][0], verts[r][1]]); } } }
    return m;
  }

  // ── l'arbre de boîtes : coupes par paquets (SAH, 16 cases) ──
  function bvh(M) {
    const n = M.n, P = M.P, C = new Float32Array(n * 3), Lo = new Float32Array(n * 3), Hi = new Float32Array(n * 3), I = new Uint32Array(n); for (let i = 0; i < n; i++) { I[i] = i; for (let k = 0; k < 3; k++) { const a = P[i * 9 + k], b = P[i * 9 + 3 + k], c = P[i * 9 + 6 + k], l = Math.min(a, b, c), h = Math.max(a, b, c); Lo[i * 3 + k] = l; Hi[i * 3 + k] = h; C[i * 3 + k] = (l + h) / 2; } }
    const nodes = [], NB = 16, cnt = new Uint32Array(NB), bl = new Float32Array(NB * 3), bh = new Float32Array(NB * 3), ra = new Float32Array(NB); // un nœud = [boîte gauche, boîte droite, enfants]
    const box = (a, b) => { const o = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]; for (let i = a; i < b; i++) { const t = I[i] * 3; for (let k = 0; k < 3; k++) { if (Lo[t + k] < o[k]) o[k] = Lo[t + k]; if (Hi[t + k] > o[3 + k]) o[3 + k] = Hi[t + k]; } } return o; };
    const area = (a, b, c) => { const x = Math.max(0, a), y = Math.max(0, b), z = Math.max(0, c); return x * y + y * z + z * x; };
    function split(a, b) { // rend l'indice de coupe, ou -1 pour une feuille
      const c = b - a; if (c <= 2) return -1; const cl = [1e30, 1e30, 1e30], ch = [-1e30, -1e30, -1e30]; for (let i = a; i < b; i++) { const t = I[i] * 3; for (let k = 0; k < 3; k++) { const v = C[t + k]; if (v < cl[k]) cl[k] = v; if (v > ch[k]) ch[k] = v; } }
      let best = 1e30, bk = -1, bs = 0; for (let k = 0; k < 3; k++) { const w = ch[k] - cl[k]; if (w < 1e-7) continue; const s = NB / w * 0.9999; cnt.fill(0); bl.fill(1e30); bh.fill(-1e30); for (let i = a; i < b; i++) { const t = I[i] * 3, q = ((C[t + k] - cl[k]) * s) | 0; cnt[q]++; for (let j = 0; j < 3; j++) { if (Lo[t + j] < bl[q * 3 + j]) bl[q * 3 + j] = Lo[t + j]; if (Hi[t + j] > bh[q * 3 + j]) bh[q * 3 + j] = Hi[t + j]; } }
        let l0 = 1e30, l1 = 1e30, l2 = 1e30, g0 = -1e30, g1 = -1e30, g2 = -1e30, m = 0; for (let q = NB - 1; q > 0; q--) { m += cnt[q]; l0 = Math.min(l0, bl[q * 3]); l1 = Math.min(l1, bl[q * 3 + 1]); l2 = Math.min(l2, bl[q * 3 + 2]); g0 = Math.max(g0, bh[q * 3]); g1 = Math.max(g1, bh[q * 3 + 1]); g2 = Math.max(g2, bh[q * 3 + 2]); ra[q] = m ? area(g0 - l0, g1 - l1, g2 - l2) * m : 1e30; }
        l0 = l1 = l2 = 1e30; g0 = g1 = g2 = -1e30; m = 0; for (let q = 0; q < NB - 1; q++) { m += cnt[q]; l0 = Math.min(l0, bl[q * 3]); l1 = Math.min(l1, bl[q * 3 + 1]); l2 = Math.min(l2, bl[q * 3 + 2]); g0 = Math.max(g0, bh[q * 3]); g1 = Math.max(g1, bh[q * 3 + 1]); g2 = Math.max(g2, bh[q * 3 + 2]); if (!m || m === c) continue; const cost = area(g0 - l0, g1 - l1, g2 - l2) * m + ra[q + 1]; if (cost < best) { best = cost; bk = k; bs = cl[k] + (q + 1) / s; } } }
      if (bk < 0) return c <= 4 ? -1 : (a + b) >> 1; if (c <= 4) { const o = box(a, b), A = area(o[3] - o[0], o[4] - o[1], o[5] - o[2]); if (best >= A * (c - 0.5)) return -1; }
      let i = a, j = b - 1; while (i <= j) { if (C[I[i] * 3 + bk] < bs) i++; else { const t = I[i]; I[i] = I[j]; I[j] = t; j--; } } return i === a || i === b ? (a + b) >> 1 : i; }
    const root = box(0, n), leaf = (a, b) => (0x80000000 | ((b - a) << 28 - 0) & 0x70000000 | a) >>> 0, st = []; // feuille : bit 31, nombre (3 bits), premier triangle
    const mk = (a, b, parent, side) => { const s = split(a, b); if (s < 0 && parent >= 0) { nodes[parent][12 + side] = leaf(a, b); return; } const id = nodes.length, m = s < 0 ? a + ((b - a) >> 1) || a : s, A = box(a, m), B = box(m, b); nodes.push([...A, ...B, 0, 0]); if (parent >= 0) nodes[parent][12 + side] = id; if (s < 0) { nodes[id][12] = leaf(a, m > a ? m : b); nodes[id][13] = leaf(m, b); return; } st.push([m, b, id, 1], [a, m, id, 0]); };
    mk(0, n, -1, 0); while (st.length) mk(...st.pop());
    return { nodes, order: I, box: root };
  }

  // ── tout ranger pour la carte ──
  const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, v = y / s; if (z < 0) { const a = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1), b = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); u = a; v = b; } const q = (t) => Math.round(clamp(t * 0.5 + 0.5) * 65535); return (q(u) | (q(v) << 16)) >>> 0; };
  function pack(meshes) { // → { nodes, tris, attrs, roots, boxes }
    const B = meshes.map(bvh), nn = B.reduce((s, b) => s + b.nodes.length, 0), nt = meshes.reduce((s, m) => s + m.n, 0), nodes = new Float32Array(nn * 16), nu = new Uint32Array(nodes.buffer), tris = new Float32Array(nt * 12), tu = new Uint32Array(tris.buffer), attrs = new Uint32Array(nt * 8), af = new Float32Array(attrs.buffer), roots = [], boxes = []; let n0 = 0, t0 = 0; void af;
    const hf = new Float16Array(2), hu = new Uint32Array(hf.buffer), h2 = (a, b) => { hf[0] = a; hf[1] = b; return hu[0]; };
    meshes.forEach((m, q) => { const b = B[q]; roots.push(n0); boxes.push(b.box); b.nodes.forEach((d, i) => { const o = (n0 + i) * 16, c = (v) => (v >= 0x80000000 ? v + t0 : v + n0) >>> 0; nodes.set([d[0], d[1], d[2]], o); nodes.set([d[3], d[4], d[5]], o + 4); nodes.set([d[6], d[7], d[8]], o + 8); nodes.set([d[9], d[10], d[11]], o + 12); nu[o + 3] = c(d[12]); nu[o + 7] = c(d[13]); });
      for (let i = 0; i < m.n; i++) { const s = b.order[i], p = s * 9, o = (t0 + i) * 12, a = (t0 + i) * 8, P = m.P, N = m.N, U = m.U; for (let k = 0; k < 3; k++) { tris[o + k] = P[p + k]; tris[o + 4 + k] = P[p + 3 + k] - P[p + k]; tris[o + 8 + k] = P[p + 6 + k] - P[p + k]; attrs[a + k] = oct(N[p + k * 3], N[p + k * 3 + 1], N[p + k * 3 + 2]); attrs[a + 4 + k] = h2(U[s * 6 + k * 2], U[s * 6 + k * 2 + 1]); } tu[o + 3] = m.M[s]; attrs[a + 3] = m.X[s]; } n0 += b.nodes.length; t0 += m.n; });
    return { nodes, tris, attrs, roots, boxes, nt, nn };
  }
  window.GEO = { Mesh, mesh, curve, bvh, pack, clamp, lerp, sm, sub, add, mul, dot, cross, norm, h1, rng };
})();
