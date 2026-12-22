// Le boss, sculpté en code : un champ de distances (muscles, crâne, mâchoire…) transformé en maillage, puis animé par des os.
// Sommet : position (3), normale (3), couleur ou sens des écailles (3), matière (1), ombre interne (1), os (1), ventre (1), longueur (1) = 14 flottants.
// Repère : +X devant, +Y en haut ; environ 10,5 unités de haut au repos.
(function () {
  const TAU = Math.PI * 2, M = { SKIN: 20, MOUTH: 21, HORN: 22, TOOTH: 23, EYE: 24, WING: 25, HEAD: 26, VOXEL: 27 }, ST = 14;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, u) => a + (b - a) * u, sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  const len = (v) => Math.hypot(v[0], v[1], v[2]), norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let seed = 99; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const mesh = () => { const V = [], I = []; return { V, I, v: (p, n, c, m, ao = 1, b = 0, e = 0, s = 0) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, ao, b, e, s); return V.length / ST - 1; }, t: (a, b, c) => I.push(a, b, c) }; };
  const pack = (m) => ({ verts: new Float32Array(m.V), idx: new Uint32Array(m.I) });
  const catmull = (P, u) => { const n = P.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, g = (k) => P[clamp(k, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)); };

  // ── le squelette au repos ──
  const NECK = [[1.15, 4.25, 0, 1.45], [1.95, 5.1, 0, 1.12], [2.35, 6.1, 0, 0.90], [2.25, 7.15, 0, 0.78], [1.95, 8.1, 0, 0.72], [2.0, 9.0, 0, 0.70], [2.45, 9.65, 0, 0.72]]; // x, y, z, rayon
  const TAIL = [[-2.3, 2.7, 0, 1.25], [-3.5, 1.75, 0.1, 0.92], [-4.8, 1.0, 0.5, 0.70], [-5.9, 0.62, 1.7, 0.54], [-6.0, 0.48, 3.4, 0.42], [-4.9, 0.4, 4.9, 0.31], [-3.1, 0.32, 5.7, 0.21], [-1.2, 0.26, 5.9, 0.12], [0.3, 0.22, 5.5, 0.04]];
  const HP = [2.95, 10.0, 0], HA = -0.42, HS = 1.42, hc = Math.cos(HA), hs = Math.sin(HA); // la tête : position, inclinaison, taille
  const toHead = (x, y) => { x -= HP[0]; y -= HP[1]; return [(x * hc + y * hs) / HS, (-x * hs + y * hc) / HS]; };
  const fromHead = (p) => [HP[0] + (p[0] * hc - p[1] * hs) * HS, HP[1] + (p[0] * hs + p[1] * hc) * HS, p[2] * HS];
  const dirHead = (d) => [d[0] * hc - d[1] * hs, d[0] * hs + d[1] * hc, d[2]];

  // ── les volumes : cône arrondi (c) ou ellipsoïde (e) ; sp = espace (0 corps symétrique, 1 queue, 2 tête) ──
  const PR = [];
  const cone = (a, b, ra, rb, k = 0.35, o = {}) => PR.push({ a, b, ra, rb, k, sp: 0, b0: 0, b1: 0, up: null, s0: 0, ...o });
  const ell = (c, r, k = 0.35, o = {}) => PR.push({ e: 1, a: c, r, k, sp: 0, b0: 0, b1: 0, up: null, s0: 0, ...o });
  const UP = (a, b) => { const d = norm(sub(b, a)); return norm([-d[1], d[0], 0]); };
  { // le torse : bassin, ventre, poitrail
    const T = [[-2.3, 2.75, 0, 1.28], [-1.0, 3.0, 0, 1.45], [0.35, 3.55, 0, 1.68], [1.15, 4.25, 0, 1.45]];
    for (let i = 0; i < 3; i++) cone(T[i], T[i + 1], T[i][3], T[i + 1][3], 0.5, { dorsal: 1, s0: i * 1.4, s1: i * 1.4 + 1.4 });
    ell([1.35, 3.55, 0.62], [0.95, 1.15, 0.80], 0.45, { dorsal: 1, s0: 3.4, s1: 3.4 }); // les pectoraux
    let s = 4.2; for (let i = 0; i < NECK.length - 1; i++) { const a = NECK[i], b = NECK[i + 1], l = len(sub(b, a)); cone(a, b, a[3], b[3], 0.35, { dorsal: 1, b0: i, b1: i + 1, s0: s, s1: s + l }); s += l; }
    cone([2.45, 9.65, 0], fromHead([-0.25, 0.02, 0]), 0.72, 0.72, 0.4, { dorsal: 1, b0: 6, b1: 7, s0: s, s1: s + 0.6 });
    s = 0; for (let i = 0; i < TAIL.length - 1; i++) { const a = TAIL[i], b = TAIL[i + 1], l = len(sub(b, a)); cone(a, b, a[3], b[3], 0.3, { sp: 1, dorsal: 1, tail: 1, b0: i, b1: i + 1, s0: -s, s1: -s - l }); s += l; }
  }
  { // les pattes : arrière repliées, avant plantées, les griffes viennent après
    const hip = [-1.9, 2.75, 1.0], knee = [-0.35, 2.05, 2.35], ank = [-1.75, 0.95, 2.35], ball = [-0.55, 0.32, 2.5];
    cone(hip, knee, 1.15, 0.72, 0.45); ell([-1.2, 2.55, 1.75], [1.15, 0.95, 0.75], 0.4); cone(knee, ank, 0.62, 0.34, 0.25); cone(ank, ball, 0.34, 0.36, 0.2);
    const sh = [1.0, 4.0, 1.35], el = [0.35, 2.25, 2.15], wr = [1.35, 0.85, 2.05], pa = [1.95, 0.34, 2.1];
    ell([0.85, 3.95, 1.45], [0.85, 1.05, 0.72], 0.4); cone(sh, el, 0.78, 0.50, 0.35); ell([0.55, 3.1, 1.95], [0.5, 0.75, 0.42], 0.3); cone(el, wr, 0.50, 0.30, 0.25); ell([0.72, 1.95, 2.15], [0.42, 0.55, 0.36], 0.25); cone(wr, pa, 0.30, 0.34, 0.2);
  }
  const TOES = []; // les doigts : on garde leur bout pour y planter les griffes
  for (const [bx, bz, r, L] of [[1.95, 2.1, 0.23, 0.95], [-0.55, 2.5, 0.25, 1.0]]) for (const a of [-0.55, 0, 0.55]) { const d = [Math.cos(a * 0.9), 0, Math.sin(a * 0.9)], m = [bx + d[0] * L * 0.55, 0.42, bz + d[2] * L * 0.55], e = [bx + d[0] * L, 0.2, bz + d[2] * L]; cone([bx, 0.34, bz], m, r, r * 0.95, 0.12); cone(m, e, r * 0.95, r * 0.72, 0.08); TOES.push([e, d, r]); }
  // la tête (repère du crâne : museau vers +X)
  const H = { sp: 2, b0: 7, b1: 7 }, hcone = (a, b, ra, rb, k = 0.12, o = {}) => cone(a, b, ra, rb, k, { ...H, ...o }), hell = (c, r, k = 0.12, o = {}) => ell(c, r, k, { ...H, ...o });
  hell([-0.18, 0.14, 0], [0.72, 0.46, 0.50], 0.15); // le crâne
  hcone([0.25, 0.10, 0], [1.05, 0.03, 0], 0.40, 0.27, 0.15); hcone([1.05, 0.03, 0], [1.72, -0.03, 0], 0.27, 0.215, 0.12); // le museau
  hell([1.74, 0.08, 0.12], [0.17, 0.13, 0.11], 0.08); // les naseaux
  hcone([0.30, 0.42, 0.06], [1.45, 0.20, 0.03], 0.10, 0.06, 0.12); // l'arête du nez
  hcone([-0.24, 0.54, 0.44], [0.40, 0.375, 0.45], 0.14, 0.135, 0.08); hcone([0.40, 0.375, 0.45], [0.95, 0.16, 0.30], 0.135, 0.07, 0.08); // l'arcade, froncée
  hcone([0.02, -0.06, 0.47], [0.75, -0.04, 0.35], 0.13, 0.09, 0.09); // la pommette
  hell([-0.38, -0.14, 0.38], [0.40, 0.34, 0.24], 0.14); // le muscle de la mâchoire
  hcone([0.35, -0.14, 0.36], [1.15, -0.13, 0.235], 0.095, 0.08, 0.07); hcone([1.15, -0.13, 0.235], [1.78, -0.16, 0.10], 0.08, 0.085, 0.06); // la lèvre
  hell([0.46, 0.15, 0.50], [0.24, 0.115, 0.15], 0.06, { cut: 1 }); // l'orbite
  hell([1.86, 0.12, 0.135], [0.075, 0.05, 0.045], 0.04, { cut: 1 });
  hell([0.85, -0.36, 0], [1.10, 0.24, 0.24], 0.08, { cut: 1, mouth: 1 }); // le palais
  const NB = PR.length;
  // la mâchoire, à part (os 8)
  const J = { sp: 2, b0: 8, b1: 8, jaw: 1 };
  hcone([-0.42, -0.30, 0.36], [0.45, -0.46, 0.29], 0.15, 0.13, 0.1, J); hcone([0.45, -0.46, 0.29], [1.62, -0.40, 0.09], 0.13, 0.095, 0.1, J); hcone([0.1, -0.52, 0.0], [1.55, -0.45, 0], 0.13, 0.09, 0.16, J); hcone([1.5, -0.44, 0], [1.68, -0.55, 0], 0.1, 0.05, 0.08, J);
  hell([0.75, -0.30, 0], [1.05, 0.13, 0.20], 0.06, { ...J, cut: 1, mouth: 1 });
  const BODY = PR.slice(0, NB), JAW = PR.slice(NB);

  const Q = [0, 0, 0];
  function prim(p, x, y, z) { // distance à un volume ; Q[0] = position le long de l'axe
    if (p.sp !== 1) z = Math.abs(z);
    let s = 1; if (p.sp === 2) { x -= HP[0]; y -= HP[1]; const u = (x * hc + y * hs) / HS; y = (-x * hs + y * hc) / HS; x = u; z /= HS; s = HS; }
    if (p.e) { const a = (x - p.a[0]), b = (y - p.a[1]), c = (z - p.a[2]), r = p.r, k0 = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (c / r[2]) ** 2), k1 = Math.sqrt((a / r[0] ** 2) ** 2 + (b / r[1] ** 2) ** 2 + (c / r[2] ** 2) ** 2); Q[0] = 0.5; return (k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1) * s; }
    const ax = p.a[0], ay = p.a[1], az = p.a[2], bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); Q[0] = t;
    return (Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (p.ra + (p.rb - p.ra) * t)) * s;
  }
  function field(L, x, y, z) { let d = 1e9; for (const p of L) { const k = p.k * (p.sp === 2 ? HS : 1), e = prim(p, x, y, z); if (p.cut) { const h = clamp(0.5 - 0.5 * (d + e) / k); d = d + (-e - d) * h + k * h * (1 - h); } else { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } } return d; }

  // ── du champ au maillage : « surface nets » sur les seuls blocs traversés par la surface ──
  function sculpt(L, lo, hi, h, headMesh) {
    const m = mesh(), B = 8, nx = Math.ceil((hi[0] - lo[0]) / h / B), ny = Math.ceil((hi[1] - lo[1]) / h / B), nz = Math.ceil((hi[2] - lo[2]) / h / B), cells = new Map(), E = [];
    const NX = nx * B + 2, NY = ny * B + 2, key = (i, j, k) => (k * NY + j) * NX + i, half = B * h * 0.5 * Math.sqrt(3), D = new Float32Array((B + 1) ** 3), bi = (a, b, c) => (c * (B + 1) + b) * (B + 1) + a;
    for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const X = lo[0] + a * B * h, Y = lo[1] + b * B * h, Z = lo[2] + c * B * h, cx = X + half / 1.732, cy = Y + half / 1.732, cz = Z + half / 1.732;
      if (Math.abs(field(L, cx, cy, cz)) > half * 1.25) continue;
      const near = L.filter((p) => p.cut || prim(p, cx, cy, cz) < half * 2 + 1.1 * p.k * (p.sp === 2 ? HS : 1));
      for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) D[bi(i, j, k)] = field(near, X + i * h, Y + j * h, Z + k * h);
      for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
        let n = 0, sx = 0, sy = 0, sz = 0; const v = []; for (let q = 0; q < 8; q++) v.push(D[bi(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
        const neg = v.reduce((s, e) => s + (e < 0), 0); if (!neg || neg === 8) continue;
        for (const [q, r] of EDGES) if ((v[q] < 0) !== (v[r] < 0)) { const t = v[q] / (v[q] - v[r]); sx += lerp(q & 1, r & 1, t); sy += lerp(q >> 1 & 1, r >> 1 & 1, t); sz += lerp(q >> 2, r >> 2, t); n++; }
        const I = a * B + i, J = b * B + j, K = c * B + k; let p = [X + (i + sx / n) * h, Y + (j + sy / n) * h, Z + (k + sz / n) * h]; const e = h * 0.5;
        const grad = (p) => norm([field(near, p[0] + e, p[1], p[2]) - field(near, p[0] - e, p[1], p[2]), field(near, p[0], p[1] + e, p[2]) - field(near, p[0], p[1] - e, p[2]), field(near, p[0], p[1], p[2] + e) - field(near, p[0], p[1], p[2] - e)]);
        let g = grad(p); p = add(p, g, -clamp(field(near, p[0], p[1], p[2]), -h, h) * 0.8);
        // l'ombre interne : le vide autour du point
        let ao = 0; for (const [r, w] of [[0.18, 0.4], [0.45, 0.35], [1.0, 0.25]]) { const q = add(p, g, r * (headMesh ? 0.7 : 1.3)); ao += w * clamp(field(L, ...q) / (r * (headMesh ? 0.7 : 1.3)) ); }
        const at = attrs(near, p); const mat = at.mouth ? M.MOUTH : headMesh ? M.HEAD : M.SKIN;
        cells.set(key(I, J, K), m.v(p, g, at.flow, mat, 0.25 + 0.75 * ao, at.b, at.vent, at.s));
        // les arêtes traversées qui partent du coin de la cellule
        if ((v[0] < 0) !== (v[1] < 0)) E.push([0, I, J, K, v[0] < 0]); if ((v[0] < 0) !== (v[2] < 0)) E.push([1, I, J, K, v[0] < 0]); if ((v[0] < 0) !== (v[4] < 0)) E.push([2, I, J, K, v[0] < 0]);
      }
    }
    for (const [ax, i, j, k, s] of E) { const q = ax === 0 ? [[0, 0, 0], [0, -1, 0], [0, -1, -1], [0, 0, -1]] : ax === 1 ? [[0, 0, 0], [0, 0, -1], [-1, 0, -1], [-1, 0, 0]] : [[0, 0, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0]]; const v = q.map(([a, b, c]) => cells.get(key(i + a, j + b, k + c))); if (v.some((e) => e === undefined)) continue; if (s) { m.t(v[0], v[1], v[2]); m.t(v[0], v[2], v[3]); } else { m.t(v[0], v[2], v[1]); m.t(v[0], v[3], v[2]); } }
    return m;
  }
  const EDGES = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);
  // l'os, le sens des écailles et le côté ventre d'un point : moyenne des volumes proches
  function attrs(L, p) {
    let bw = 0, b = 0, fx = 0, fy = 0, fz = 0, ve = 0, s = 0, mouth = 0, sw = 0, best = 1e9, fam = 0;
    const R = L.map((q) => { const d = prim(q, ...p); if (q.cut) { if (q.mouth && d < 0.035) mouth = 1; return null; } if (d < best) { best = d; fam = q.tail ? 1 : 0; } return [q, d, Q[0]]; });
    for (const r of R) if (r) { const [q, d, t] = r, w = Math.exp(-(d - best) * 7); const B = lerp(q.b0, q.b1, t), isT = !!q.tail; bw += w; b += w * (isT === !!fam ? B : 0);
      const A = q.sp === 2 ? null : q.a; let f = q.e ? (q.sp === 2 ? dirHead([-1, 0.15, 0]) : [-0.5, -0.8, 0]) : (q.sp === 2 ? dirHead(norm(sub(q.a, q.b))) : norm(sub(q.a, q.b))); if (q.tail) f = f.map((v) => -v); if (p[2] < 0 && q.sp !== 1) f = [f[0], f[1], -f[2]]; fx += f[0] * w; fy += f[1] * w; fz += f[2] * w;
      if (q.dorsal) { let v; if (q.e) v = 0.7; else { const c = mix3(q.a, q.b, t), d2 = norm(sub(q.b, q.a)), up = q.tail ? [0, 1, 0] : norm([-d2[1], d2[0], 0]); const o = sub(p, c); v = -(o[0] * up[0] + o[1] * up[1] + o[2] * up[2]) / (len(o) || 1); } ve += w * v; s += w * lerp(q.s0, q.s1, t); sw += w; } else ve += w * -1; }
    b /= bw; const jaw = L[0].jaw; return { b: jaw ? 8 : fam ? (b > 0.02 ? 10 + b : 0) : b, flow: norm([fx, fy, fz]), vent: ve / bw, s: sw > 0.01 ? s / sw : 0, mouth };
  }

  // ── cornes, piques, griffes, crocs : des cônes courbes posés sur le squelette ──
  function horn(m, P, r0, bone, mat = M.HORN, o = {}) { // P : points de l'axe ; r0 : rayon à la base
    const n = o.n ?? 14, seg = o.seg ?? 10, v0 = m.V.length / ST; let u0 = null;
    for (let i = 0; i <= n; i++) { const u = i / n, c = catmull(P, u), d = norm(sub(catmull(P, Math.min(1, u + 0.02)), catmull(P, Math.max(0, u - 0.02)))); let a = u0 ? norm(sub(u0, d.map((v) => v * (u0[0] * d[0] + u0[1] * d[1] + u0[2] * d[2])))) : norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); u0 = a; const b = cross(d, a), r = r0 * Math.pow(1 - u, o.pw ?? 0.8) + 0.004 + (o.ring ? r0 * 0.05 * Math.sin(u * o.ring * TAU) * (1 - u) : 0);
      for (let k = 0; k <= seg; k++) { const w = k / seg * TAU, q = add(a.map((v) => v * Math.cos(w) * (o.flat ?? 1)), b, Math.sin(w)); m.v(add(c, q, r), norm(q), [u, k / seg, 0], mat, 0.45 + 0.55 * sm(u * 3), bone, 0, u); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = v0 + i * (seg + 1) + k, b = a + seg + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
  }
  const horns = mesh(), teeth = mesh(), jteeth = mesh(), HORNPTS = [];
  const hh = (P, r, o, bone = 7) => { for (const s of [1, -1]) { const q = P.map((p) => { const v = fromHead(p); return [v[0], v[1], v[2] * s]; }); horn(horns, q, r * HS, bone, M.HORN, o); HORNPTS.push(q); } };
  hh([[-0.30, 0.42, 0.30], [-0.75, 0.86, 0.50], [-1.35, 1.12, 0.74], [-2.0, 1.16, 0.86], [-2.55, 1.45, 0.78]], 0.20, { ring: 9, n: 34, seg: 14, pw: 0.65 }); // les grandes cornes
  hh([[-0.52, 0.12, 0.44], [-0.95, 0.22, 0.74], [-1.42, 0.20, 0.98], [-1.75, 0.36, 1.06]], 0.125, { ring: 5, n: 20, seg: 10 });
  hh([[-0.55, -0.16, 0.46], [-0.90, -0.22, 0.72], [-1.22, -0.22, 0.86]], 0.09, {}); hh([[-0.45, -0.34, 0.42], [-0.70, -0.48, 0.58], [-0.95, -0.56, 0.64]], 0.07, {}, 8);
  hh([[0.12, 0.52, 0.42], [0.0, 0.70, 0.50], [-0.18, 0.84, 0.54]], 0.07, {}); hh([[0.40, 0.48, 0.38], [0.32, 0.62, 0.43], [0.18, 0.72, 0.46]], 0.05, {});
  for (const [x, y, l] of [[1.62, 0.17, 0.20], [1.32, 0.23, 0.14], [1.05, 0.28, 0.11]]) { const P = [[x, y - 0.05, 0], [x - 0.04, y + l * 0.6, 0], [x - 0.16, y + l * 1.15, 0]].map(fromHead); horn(horns, P, 0.075 * HS, 7, M.HORN, {}); }
  // les crocs
  const tooth = (m, p, d, l, r, bone) => { for (const s of [1, -1]) { const a = fromHead(p), b = fromHead(add(p, d, l * 0.55)), c = fromHead(add(add(p, d, l), [-0.05 * l / 0.2, 0, 0])); horn(m, [a, b, c].map((v) => [v[0], v[1], v[2] * s]), r * HS, bone, M.TOOTH, { n: 7, seg: 7, pw: 0.7 }); } };
  for (let i = 0; i < 11; i++) { const u = i / 10, x = lerp(0.42, 1.76, u), z = x < 1.15 ? lerp(0.345, 0.225, (x - 0.35) / 0.8) : lerp(0.225, 0.075, (x - 1.15) / 0.63), big = i === 8 ? 0.34 : i === 9 ? 0.24 : i === 4 ? 0.22 : 0.12 + 0.05 * ((i * 7) % 3) / 2; tooth(teeth, [x, -0.17, z], [0.05, -1, 0.10], big, 0.032 + big * 0.10, 7); }
  for (let i = 0; i < 10; i++) { const u = i / 9, x = lerp(0.40, 1.60, u), z = lerp(0.275, 0.075, u), big = i === 9 ? 0.27 : i === 7 ? 0.21 : 0.11 + 0.05 * ((i * 5) % 3) / 2; tooth(jteeth, [x, -0.40, z], [0.03, 1, 0.12], big, 0.030 + big * 0.10, 8); }
  // la crête : du crâne au bout de la queue
  const crest = (c, up, back, l, r, b) => { const p = [add(c, up, -0.12), add(add(c, up, l * 0.6), back, l * 0.25), add(add(c, up, l), back, l * 0.85)]; horn(horns, p, r, b, M.HORN, { flat: 0.42, n: 8, seg: 8 }); HORNPTS.push(p); };
  for (let i = 0; i < 17; i++) { const u = i / 16.5, x = u * (NECK.length - 1), k = Math.min(NECK.length - 2, Math.floor(x)), t = x - k, c = mix3(NECK[k], NECK[k + 1], t), r = lerp(NECK[k][3], NECK[k + 1][3], t), e = catmull(NECK.map((v) => v.slice(0, 3)), Math.min(1, u + 0.02)), f = catmull(NECK.map((v) => v.slice(0, 3)), Math.max(0, u - 0.02)), d = norm(sub(e, f)), up = [-d[1], d[0], 0]; crest(add(c, up, r * 0.93), up, d.map((v) => -v), 0.62 + 0.42 * Math.sin(u * 3.1) + 0.12 * (i % 2), 0.24, x); }
  for (const [a, b, n] of [[[0.35, 3.55, 1.68], [1.15, 4.25, 1.45], 2], [[-1.0, 3.0, 1.45], [0.35, 3.55, 1.68], 3], [[-2.3, 2.75, 1.28], [-1.0, 3.0, 1.45], 3]]) for (let i = 0; i < n; i++) { const t = (i + 0.3) / n, d = norm([b[0] - a[0], b[1] - a[1], 0]), up = [-d[1], d[0], 0]; crest(add([lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0], up, lerp(a[2], b[2], t) * 0.95), up, d.map((v) => -v), 1.0, 0.30, 0); }
  for (let i = 0; i < 24; i++) { const u = (i + 0.4) / 25, P = TAIL.map((v) => v.slice(0, 3)), x = u * (TAIL.length - 1), k = Math.floor(x), c = mix3(TAIL[k], TAIL[k + 1], x - k), r = lerp(TAIL[k][3], TAIL[k + 1][3], x - k), d = norm(sub(catmull(P, u + 0.02), catmull(P, u - 0.02))); crest([c[0], c[1] + r * 0.9, c[2]], [0, 1, 0], d, 0.85 * (1 - 0.65 * u), 0.24 * (1 - 0.6 * u), 10 + x); }
  { const e = TAIL[TAIL.length - 1], d = norm(sub(e, TAIL[TAIL.length - 2])); for (const s of [-0.7, 0, 0.7]) { const q = norm([d[0] * Math.cos(s) - d[2] * Math.sin(s), 0.10, d[2] * Math.cos(s) + d[0] * Math.sin(s)]); horn(horns, [add(e, d, -0.35), add(e, q, 0.4), add(e, q, s ? 0.9 : 1.4)], 0.17, 10 + TAIL.length - 1); } }
  for (const [e, d, r] of TOES) for (const s of [1, -1]) { const p = [add(e, d, -0.12), add(add(e, d, 0.30), [0, 0.10, 0]), add(add(e, d, 0.62), [0, -0.20, 0])].map((v) => [v[0], v[1], v[2] * s]); horn(horns, p, r * 0.72, 0, M.HORN, { n: 8, seg: 8 }); HORNPTS.push(p); }
  for (const s of [1, -1]) for (const [x, y, z, l] of [[0.95, 4.75, 2.05, 0.7], [0.55, 4.35, 2.15, 0.55], [0.15, 2.15, 2.6, 0.6], [-0.15, 2.3, 2.95, 0.6]]) horn(horns, [[x, y, (z - 0.2) * s], [x - 0.15, y + l * 0.35, (z + l * 0.35) * s], [x - 0.5, y + l * 0.6, (z + l * 0.6) * s]], 0.17, 0);
  // les yeux, la langue
  const eyes = mesh(); for (const s of [1, -1]) { const c = [0.45, 0.145, 0.322], R = 0.135, n = 18, v0 = eyes.V.length / ST; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = j / n * Math.PI, b = i / n * TAU, q = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], w = fromHead(add(c, q, R)), nn = dirHead(q); eyes.v([w[0], w[1], w[2] * s], [nn[0], nn[1], nn[2] * s], [q[0], q[1], q[2]], M.EYE, 1, 7); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = v0 + j * (n + 1) + i, b = a + n + 1; eyes.t(a, b, a + 1); eyes.t(a + 1, b, b + 1); } }
  horn(jteeth, [[0.0, -0.40, 0], [0.6, -0.32, 0], [1.1, -0.30, 0], [1.45, -0.22, 0]].map(fromHead), 0.13 * HS, 8, M.MOUTH, { n: 14, seg: 10, pw: 0.5 });

  // ── les os : chaque articulation tourne autour de son point, à la suite de la précédente ──
  const I4 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const about = (p, ry, rz, rx = 0) => { const c = Math.cos(ry), s = Math.sin(ry), d = Math.cos(rz), e = Math.sin(rz), f = Math.cos(rx), g = Math.sin(rx); let R = new Float32Array([c * d, e, -s * d, 0, -c * e, d, s * e, 0, s, 0, c, 0, 0, 0, 0, 1]); if (rx) R = mul(R, new Float32Array([1, 0, 0, 0, 0, f, g, 0, 0, -g, f, 0, 0, 0, 0, 1])); const q = xf(R, p); R[12] = p[0] - q[0]; R[13] = p[1] - q[1]; R[14] = p[2] - q[2]; return R; };
  const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const NBONE = 20, JP = fromHead([-0.42, -0.20, 0]);
  function pose(o) { // o : neck [pas, flexion], yaw, head [flexion, tour, roulis], jaw, tail (phase)
    const out = new Float32Array(NBONE * 16), B = [I4()];
    for (let i = 1; i <= 6; i++) { const u = i / 6; B[i] = mul(B[i - 1], about(NECK[i], (o.yaw ?? 0) / 6, (i <= 3 ? o.low ?? 0 : o.high ?? 0) / 3 + (o.wave ?? 0) * Math.sin((o.t ?? 0) * 1.7 - i * 0.7) * 0.025)); }
    B[7] = mul(B[6], about(HP, o.hy ?? 0, o.hz ?? 0, o.hx ?? 0)); B[8] = mul(B[7], about(JP, 0, -(o.jaw ?? 0))); B[9] = B[0];
    B[10] = B[0]; for (let i = 1; i < TAIL.length; i++) B[10 + i] = mul(B[9 + i], about(TAIL[i], 0.10 * Math.sin((o.t ?? 0) * 1.6 - i * 0.8) * (o.tail ?? 1), 0.0)); B[19] = B[18];
    for (let i = 0; i < NBONE; i++) out.set(B[i] ?? B[0], i * 16); return { M: out, B, mouth: xf(B[7], fromHead([1.35, -0.30, 0])), throat: xf(B[7], fromHead([0.3, -0.25, 0])), eyeL: xf(B[7], fromHead([0.45, 0.17, 0.5])), eyeR: xf(B[7], fromHead([0.45, 0.17, -0.5])), nose: xf(B[7], fromHead([1.9, -0.1, 0])), headC: xf(B[7], fromHead([0.5, 0.1, 0])) };
  }

  // ── les ailes : recalculées à chaque image (épaule, coude, poignet, 4 doigts, membranes) ──
  const WS = [-0.35, 4.75, 0.85], G = { s: 10, t: 14, bs: 12, bn: 8 };
  function wingShape(o, s) { // o.open 0 replié → 1 déployé ; o.flap angle ; o.sweep
    const op = o.open, W2 = { E: [2.5, 2.6, -0.5], W: [3.7, 6.4, -0.1], F: [[5.6, 12.2, -0.5], [9.4, 10.4, -1.1], [10.8, 6.6, -1.6], [8.6, 2.8, -1.9]], R: [1.1, -1.9, -1.6] }; // dehors, haut, arrière (depuis l'épaule)
    const FO = { E: [1.2, 2.2, -1.6], W: [1.4, 5.4, -1.0], F: [[1.5, 1.8, -5.6], [1.6, 1.2, -5.2], [1.6, 0.6, -4.6], [1.5, 0.2, -3.8]], R: [0.7, -1.5, -1.6] };
    const fl = o.flap ?? 0, sw = o.sweep ?? 0.45, cf = Math.cos(fl), sf = Math.sin(fl), cs = Math.cos(sw), ss = Math.sin(sw), T = (p) => { let [a, b, c] = p; [a, b] = [a * cf - b * sf, a * sf + b * cf]; [a, c] = [a * cs + c * ss, c * cs - a * ss]; return [WS[0] + c, WS[1] + b, (WS[2] + a) * s]; };
    const Z = o.scale ?? 1; const mx = (k, i) => T(mix3(i === undefined ? FO[k] : FO[k][i], i === undefined ? W2[k] : W2[k][i], op).map((c) => c * (k === 'R' ? 1 : Z))); return { S: [WS[0], WS[1], WS[2] * s], E: mx('E'), W: mx('W'), F: [0, 1, 2, 3].map((i) => mx('F', i)), R: mx('R') };
  }
  const wingMesh = { verts: null, idx: null };
  function wings(o) {
    const m = mesh();
    for (const s of [1, -1]) {
      const w = wingShape(o, s), out = norm(sub(w.F[1], w.W)), bend = (a, b, k, e) => { const c = add(mix3(a, b, 0.5), k, len(sub(b, a)) * e); return (t) => { const u = 1 - t; return [0, 1, 2].map((i) => u * u * a[i] + 2 * u * t * c[i] + t * t * b[i]); }; };
      const up = norm(sub(w.W, w.E)), fc = w.F.map((f, i) => bend(w.W, f, norm(add(up, out, 0.4)), 0.10 + 0.02 * i)), arm = (t) => (t < 0.5 ? mix3(w.W, w.E, t * 2) : mix3(w.E, w.S, t * 2 - 1));
      const last = (t) => mix3(w.W, w.R, t); void arm; const cur = [...fc]; const fwd = norm(cross(sub(w.F[0], w.W), sub(w.F[3], w.W))).map((v) => v * s);
      const panel = (A, B, sc, bil, id, tr) => { const v0 = m.V.length / ST, P = []; for (let i = 0; i <= G.s; i++) for (let j = 0; j <= G.t; j++) { const a = i / G.s, t = j / G.t * (1 - sc * Math.pow(Math.sin(Math.PI * a), 0.8)), b = Math.sin(Math.PI * a) * t * (1 - 0.35 * t) * bil * (1 + 0.15 * Math.sin((o.t ?? 0) * 5 + j * 0.5 + id)); P.push(add(mix3(A(t), B(t), a), fwd, b)); }
        const at = (i, j) => P[clamp(i, 0, G.s) * (G.t + 1) + clamp(j, 0, G.t)]; for (let i = 0; i <= G.s; i++) for (let j = 0; j <= G.t; j++) { const n = norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))); m.v(at(i, j), n, [i / G.s, j / G.t, id + (s > 0 ? 0 : 8)], M.WING, 1, 0, 0, tr ?? 0); }
        for (let i = 0; i < G.s; i++) for (let j = 0; j < G.t; j++) { const a = v0 + i * (G.t + 1) + j, b = a + G.t + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); } };
      panel(cur[0], cur[1], 0.20, -1.0, 0); panel(cur[1], cur[2], 0.20, -1.0, 1); panel(cur[2], cur[3], 0.20, -0.9, 2);
      // du dernier doigt au corps, en passant par le bras
      { const A = cur[3], B = (t) => mix3(w.S, w.R, t), C = (t, a) => { const base = a < 0.5 ? mix3(w.W, w.E, a * 2) : mix3(w.E, w.S, a * 2 - 1), end = mix3(cur[3](1), w.R, a); return mix3(base, end, t); }; const v0 = m.V.length / ST, P = []; for (let i = 0; i <= G.s; i++) for (let j = 0; j <= G.t; j++) { const a = i / G.s, t = j / G.t * (1 - 0.28 * Math.sin(Math.PI * a)); P.push(add(C(t, a), fwd, -0.9 * Math.sin(Math.PI * a) * t)); } void A; void B; const at = (i, j) => P[clamp(i, 0, G.s) * (G.t + 1) + clamp(j, 0, G.t)]; for (let i = 0; i <= G.s; i++) for (let j = 0; j <= G.t; j++) m.v(at(i, j), norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))), [i / G.s, j / G.t, 3 + (s > 0 ? 0 : 8)], M.WING, 1, 0); for (let i = 0; i < G.s; i++) for (let j = 0; j < G.t; j++) { const a = v0 + i * (G.t + 1) + j, b = a + G.t + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); } }
      // les os de l'aile
      const tube = (f, r0, r1, n, mat = M.SKIN) => { const v0 = m.V.length / ST; let u0 = null; for (let i = 0; i <= n; i++) { const u = i / n, c = f(u), d = norm(sub(f(Math.min(1, u + 0.03)), f(Math.max(0, u - 0.03)))); let a = u0 ? norm(sub(u0, d.map((v) => v * (u0[0] * d[0] + u0[1] * d[1] + u0[2] * d[2])))) : norm(cross(d, [0.3, 0.1, 0.9])); u0 = a; const b = cross(d, a), r = lerp(r0, r1, u); for (let k = 0; k <= G.bn; k++) { const q = k / G.bn * TAU, e = add(a.map((v) => v * Math.cos(q)), b, Math.sin(q)); m.v(add(c, e, r), e, d.map((v) => -v), mat, 0.9, 0, -1, 0); } } for (let i = 0; i < n; i++) for (let k = 0; k < G.bn; k++) { const a = v0 + i * (G.bn + 1) + k, b = a + G.bn + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); } };
      const mus = (a, b, r0, r1, r2) => (u) => mix3(a, b, u); tube(mus(w.S, w.E), 0.52, 0.30, 8); tube(mus(w.E, w.W), 0.32, 0.24, 8); fc.forEach((f, i) => tube(f, 0.19 - 0.02 * i, 0.03, G.bs));
      horn(m, [w.W, add(add(w.W, up, 0.8), fwd, -0.1), add(add(w.W, up, 1.35), fwd, 0.6)], 0.24, 0, M.HORN, { n: 8, seg: 8 }); horn(m, [w.E, add(w.E, norm(sub(w.E, w.S)), 0.5), add(add(w.E, norm(sub(w.E, w.S)), 0.9), [-0.3, 0, 0])], 0.22, 0, M.HORN, { n: 6, seg: 8 });
      w.F.forEach((f, i) => { const d = norm(sub(f, fc[i](0.9))); horn(m, [add(f, d, -0.1), add(f, d, 0.25), add(f, d, 0.55)], 0.06, 0, M.HORN, { n: 4, seg: 6 }); });
    }
    if (!wingMesh.verts) wingMesh.idx = new Uint32Array(m.I); wingMesh.verts = new Float32Array(m.V); return wingMesh;
  }

  // ── le dragon en cubes (versions 6 et 7) : la même sculpture, lue sur une grille grossière ──
  function voxels(h) {
    const on = new Map(), k = (a, b, c) => a + ',' + b + ',' + c, put = (p, t, b) => { const i = Math.floor(p[0] / h), j = Math.floor(p[1] / h), l = Math.floor(p[2] / h + 0.5), q = k(i, j, l); if (j >= 0 && !on.has(q)) on.set(q, { i, j, l, t, b }); };
    for (let l = -18; l <= 24; l++) for (let j = 0; j < 40; j++) for (let i = -22; i < 24; i++) { const p = [(i + 0.5) * h, (j + 0.5) * h, l * h]; const a = field(BODY, ...p), b = field(JAW, ...p); if (Math.min(a, b) < h * 0.12) { const at = attrs(b < a ? JAW : BODY, p); on.set(k(i, j, l), { i, j, l, t: at.vent > 0.35 ? 'b' : 's', b: at.b }); } }
    for (const s of [1, -1]) for (const x of [0.38, 0.55]) { const e = fromHead([x, 0.2, 0.5]); const q = k(Math.floor(e[0] / h), Math.floor(e[1] / h), Math.floor(e[2] * s / h + 0.5)); const o = on.get(q); if (o) o.t = 'e'; else put([e[0], e[1], e[2] * s], 'e', 7); }
    const m = mesh(), C = { s: [0.62, 0.045, 0.075], b: [0.80, 0.34, 0.16], h: [0.10, 0.08, 0.11], e: [1.0, 0.82, 0.10], w: [0.34, 0.03, 0.09] };
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const v of on.values()) { const c = C[v.t].map((x) => x * (0.86 + 0.28 * rnd())), o = [v.i * h, v.j * h, (v.l - 0.5) * h]; for (const n of F) { if (on.has(k(v.i + n[0], v.j + n[1], v.l + n[2]))) continue; const a = n[0] ? [0, 1, 0] : [1, 0, 0], b = cross(n, a), ce = [o[0] + h / 2 + n[0] * h / 2, o[1] + h / 2 + n[1] * h / 2, o[2] + h / 2 + n[2] * h / 2], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => m.v(add(add(ce, a, x * h / 2), b, y * h / 2), n, c, M.VOXEL, v.t === 'e' ? 0 : 1, v.b)); m.t(q[0], q[1], q[2]); m.t(q[0], q[2], q[3]); } }
    return pack(m);
  }

  const t0 = Date.now();
  const lo = fromHead([-1.0, -0.8, 0]);
  const D = { M, ST, body: pack(sculpt(BODY, [-7.2, -0.3, -3.6], [3.7, 11.2, 6.8], 0.085)), head: pack(sculpt(BODY.filter((p) => p.sp === 2 || p.b1 >= 5), [1.6, 8.0, -1.15], [6.0, 11.3, 1.15], 0.036, true)), jaw: pack(sculpt(JAW, [1.6, 7.4, -1.0], [6.0, 10.6, 1.0], 0.034, true)),
    horns: pack(horns), teeth: pack(teeth), jteeth: pack(jteeth), eyes: pack(eyes), voxel: voxels(0.42), wings, pose, xf, fromHead, HP, HS, WS, mesh, pack, horn, NBONE };
  D.ms = Date.now() - t0; void lo;
  if (typeof module !== 'undefined') module.exports = D; else window.DRAGON = D;
})();
