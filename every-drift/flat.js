// Les versions 1 à 5 : le jeu vu du dessus, dessiné case par case sur une petite grille. Mêmes trajectoires que la 3D (plan.js).
// 1 un rectangle rouge · 2 la couleur · 3 des roues · 4 du pixel art · 5 une ville
(function () {
  const P = window.PLAN, { clamp, sm, lerp, h1 } = P, CELL = [0, 30, 30, 20, 8, 4], SC = (v) => (v < 5 ? P.S2D : P.S2D * 28 / 36);
  const XF = 1.36, XR = -1.34, ZW = 0.84, hx = (s) => { const n = parseInt(s.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; }, pal = (...a) => a.map(hx);
  const hh = (a, b, s = 0) => { let n = Math.imul(a + 7919 * s + 1013, 374761393) ^ Math.imul(b + 3331, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = (z) => z * z * (3 - 2 * z), l = (p, q, w) => p + (q - p) * w; return l(l(hh(i, j, s), hh(i + 1, j, s), f(a)), l(hh(i, j + 1, s), hh(i + 1, j + 1, s), f(a)), f(b)); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], by = (x, y) => BAYER[(x & 3) + 4 * (y & 3)] / 16 - 0.47, md = (a, b) => ((a % b) + b) % b;
  const cv = {}; function grid(v) { if (!cv[v]) { const c = new OffscreenCanvas(1080 / CELL[v], 1920 / CELL[v]), g = c.getContext('2d'), im = g.createImageData(c.width, c.height); cv[v] = { c, g, im, d: new Uint32Array(im.data.buffer) }; } return cv[v]; }
  // la même caméra que la 3D vue du dessus ; le centre est calé sur la grille pour que le décor ne tremble pas
  function view(t, v) { const q = CELL[v], S = SC(v) / q, c = P.drive(t), CX = Math.round((c.x + 1.2) * S), CZ = Math.round(c.z * 0.35 * S), W = 1080 / q, H = 1920 / q; return { q, S, c, CX, CZ, W, H, sx: (z) => (z * S - CZ + W / 2) * q, sy: (x) => (H / 2 - (x * S - CX)) * q }; }

  // ── la voiture vue du dessus : u vers l'avant, w vers la droite (mètres) ──
  const PR = [[-2.32, 0.80], [-2.15, 0.93], [-1.34, 1.0], [-0.6, 0.93], [0.1, 0.89], [0.9, 0.94], [1.4, 0.97], [1.9, 0.88], [2.15, 0.72], [2.32, 0.46]], hw = (u) => { if (u < PR[0][0] || u > PR[9][0]) return -1; let i = 0; while (i < 8 && u > PR[i + 1][0]) i++; return lerp(PR[i][1], PR[i + 1][1], (u - PR[i][0]) / (PR[i + 1][0] - PR[i][0])); };
  const R4 = pal('#5c0a16', '#94111f', '#c81c27', '#ea3a33', '#ff7a5c'), R5 = pal('#4a0714', '#780c1c', '#a81322', '#d2222a', '#ee4436', '#ff7d5a', '#ffc09a'), DK = pal('#14121c', '#262432', '#3b3a4d', '#5a5b74'), GL = pal('#16263f', '#24456b', '#3f78a6', '#86c5e6', '#dff6ff');
  function carAt(u, w, v, S, yaw, i, j) {
    const a = Math.abs(w), h = hw(u), e = 1 / S; if (v < 3) return Math.abs(u) < 2.25 && a < 0.95 ? (v < 2 ? RED1 : RED2) : 0;
    if (v < 4) { if ((Math.abs(u - XF) < 0.42 || Math.abs(u - XR) < 0.42) && a > 0.72 && a < 1.18) return DK[0]; if (Math.abs(u) > 2.25 || a > 0.9) return 0; if (u > 1.9 && a > 0.45) return hx('#fff27a'); if (u < -1.95 && a > 0.4) return hx('#8c0d18'); if (u > 0.25 && u < 0.95 && a < 0.62) return hx('#8fd8ff'); if (u > -1.0 && u < -0.6 && a < 0.55) return hx('#3f78a6'); return RED2; }
    // les roues dépassent un peu ; les roues avant braquent
    const fine = v >= 5, C = fine ? R5 : R4; if (a > 0.78 && a < 1.06 && (Math.abs(u - XF) < 0.35 || Math.abs(u - XR) < 0.36) && a > h - 0.10) return DK[Math.abs(md(u * 9, 1) - 0.5) < 0.2 && fine ? 1 : 0];
    if (Math.abs(u - 0.62) < 0.10 && a >= h && a < 1.14) return C[1]; if (u > -2.42 && u < -2.06 && a < 0.97) { if (a > 0.90 || u < -2.36 || u > -2.10) return DK[0]; return fine && Math.abs(a - 0.5) < 0.05 ? DK[0] : u > -2.24 ? DK[2] : DK[1]; } // l'aileron
    if (h < 0 || a > h) return 0; const lit = (Math.sin(yaw) * -0.55 + Math.cos(yaw) * -0.83) * w / h, ed = h - a; // la lumière vient d'en haut à gauche
    if (ed < e * 1.05 || u > 2.30) return C[0];
    if (u > 1.80 + a * 0.10 && u < 2.16 && a > 0.48 && a < 0.80) return u > 2.02 ? hx('#ffffff') : hx('#ffe98a'); if (u < -2.02 && a > 0.25) return hx('#ff5a4a');
    const ws = 0.70 - 0.13 * (u - 0.2); if (u > 0.18 && u < 1.02 - a * a * 0.45 && a < ws) { const k = u * 1.2 - w * 0.9; return Math.abs(k - 0.75) < 0.10 ? GL[4] : Math.abs(k - 0.95) < 0.07 ? GL[3] : GL[u > 0.75 ? 2 : 1]; } if (u > 0.10 && u <= 0.18 && a < 0.72) return C[1];
    if (u <= 0.10 && u > -0.50 && a > 0.52 && a < 0.68) return GL[lit > 0 ? 2 : 1]; if (u <= -0.42 && u > -1.55 && a < 0.50 - 0.10 * (u + 0.42) * -1) return md(u, 0.22) < 0.10 ? DK[0] : DK[fine && lit > 0.1 ? 3 : 2]; // la vitre, puis le capot moteur à lames
    if (u > 1.15 && u < 1.52 && a > 0.22 && a < 0.50 && Math.abs(u - 1.33 + (a - 0.36) * 0.6) < 0.10) return DK[1]; if (fine && (Math.abs(u - 1.72) < e * 0.55 || (Math.abs(a - 0.60) < e * 0.55 && u > 1.02 && u < 1.72) || (Math.abs(u + 0.42) < e * 0.55 && a > 0.5))) return C[1];
    const roof = u <= 0.10 && u > -0.42 && a < 0.52, z = (fine ? 3.3 : 2.1) + lit * (fine ? 2.1 : 1.2) + (roof ? (fine ? 0.9 : 0.6) : 0) + (Math.abs(a - 0.72) < 0.07 ? 0.6 : 0) + (fine ? by(i, j) * 0.8 : 0); return C[clamp(Math.round(z), 1, C.length - 1)];
  }
  const RED1 = hx('#d8141c'), RED2 = hx('#e3202a');

  // ── le décor, en coordonnées du monde (X, Z : cases entières) ──
  const G4 = pal('#2f6b32', '#418a3a', '#58a844', '#7cc653', '#a8dd6a'), A4 = pal('#34374a', '#3e4257', '#484d64', '#565c75'), SW = pal('#6c6a78', '#8b8896', '#a7a3ad', '#c3bec2', '#dcd7d3');
  function ground4(X, Z, x, z) {
    const a = Math.abs(z), s = z < 0 ? 0 : 1; if (a < 4.6) { const n = hh(X >> 1, Z >> 1), ln = Math.abs(a - 1.55) < 0.09 && md(x - 1, 6) < 3; if (ln || Math.abs(a - 4.35) < 0.06) return hx('#efe9d2'); return A4[n < 0.07 ? 0 : n > 0.93 ? 3 : vn(X * 0.06, Z * 0.10, 2) > 0.55 ? 2 : 1]; }
    if (a < 5.0) return a > 4.92 ? hx('#5a2030') : md(x, 2) < 1 ? hx('#e23b3b') : hx('#f4efe2');
    const k = Math.floor(x / 4.2), bx = (k + 0.2 + 0.6 * hh(k, s, 5)) * 4.2, bz = 6.05 + 0.5 * hh(k, s, 6), r = 0.62 + 0.45 * hh(k, s, 7); if (hh(k, s, 8) < 0.72) { const d = Math.hypot(x - bx, a - bz) + 0.12 * (hh(X >> 1, Z >> 1, 3) - 0.5); if (d < r) { const q = (x - bx - (z < 0 ? -1 : 1) * 0) / r + (a - bz) / r * (z < 0 ? 1 : -1); return G4[clamp(Math.round(1.3 + q * 1.5 + (hh(X, Z, 9) - 0.5) * 1.2), 0, 4)]; } if (Math.hypot(x - bx + 0.28, z - (z < 0 ? -bz : bz) - 0.28) < r) return hx('#2c5f38'); }
    const n = vn(X * 0.16, Z * 0.16, 4); if (hh(X, Z, 11) > 0.985) return hx(hh(X, Z, 12) < 0.5 ? '#ffe27a' : '#ffffff'); return hh(X, Z >> 1, 10) > 0.90 ? G4[3] : G4[n > 0.62 ? 1 : 2];
  }
  const LEAF = [pal('#1d4a34', '#2b6b3c', '#3f8f42', '#63b34b', '#98d45f'), pal('#5b2a4d', '#93406b', '#cc6490', '#ee93b2', '#ffcbd8')], ROOF = [pal('#7a4a3c', '#96604a', '#b27a5c'), pal('#4a5570', '#5f6c8a', '#7a88a6'), pal('#6a6258', '#857c6e', '#a19786'), pal('#3f5a58', '#54736e', '#6d908a')], AWN = [['#d8343a', '#f6efe4'], ['#2f8f7a', '#f6efe4'], ['#f0a52c', '#7a3a1c'], ['#3c6fd0', '#f6efe4'], ['#8a4fc0', '#f3d8ff']].map((a) => a.map(hx));
  function ground5(X, Z, x, z) {
    const a = Math.abs(z), s = z < 0 ? 0 : 1, sg = s ? 1 : -1;
    // les arbres par-dessus tout, avec leur ombre au sol
    const tk = Math.round(x / 8), tx = tk * 8, tz = 6.35, tr = 1.18 + 0.2 * hh(tk, s, 21), dt = Math.hypot(x - tx, a - tz), edge = 0.30 * (vn(X * 0.22, Z * 0.22, 22) - 0.5); if (hh(tk, s, 23) < 0.8 && md(tx, 48) > 1 && dt + edge < tr) { const L = LEAF[hh(tk, s, 24) < 0.28 ? 1 : 0], k = ((x - tx) - (z - sg * tz)) / tr * 0.75; return L[clamp(Math.round(1.9 + k * 1.7 + (vn(X * 0.34, Z * 0.34, 25) - 0.5) * 3.2 + by(X, Z) * 0.7), 0, 4)]; }
    const shade = hh(tk, s, 23) < 0.8 && md(tx, 48) > 1 && Math.hypot(x - tx + 0.55, z - sg * tz - 0.55) + edge < tr;
    // l'intérieur du pâté de maisons : store, corniche, toit
    if (a > 7.15) { const w = 6.4, k = Math.floor(x / w), f = md(x, w), id = hh(k, s, 31); if (md(x, 48) < 4.4) return streetTone(X, Z, false); if (a < 7.95) { if (f < 0.35 || f > w - 0.35) return SW[1]; const A = AWN[Math.floor(id * 4.99)], st = md(f - 0.35, 0.72) < 0.36 ? 0 : 1; if (a < 7.22) return hx('#2a2434'); return a > 7.80 ? hx('#33293c') : A[st]; } const R = ROOF[Math.floor(hh(k, s, 32) * 3.99)]; if (a < 8.08 || f < 0.12) return R[2]; if (a < 8.16) return hx('#2a2838'); const ux = f - 1.2 - 2.8 * hh(k, s, 33), uz = a - 8.62; if (Math.abs(ux) < 0.42 && Math.abs(uz) < 0.30) { const r = Math.hypot(ux, uz); return r < 0.24 ? (r < 0.07 ? SW[3] : md(Math.atan2(uz, ux) * 0.955 + 0.2, 1) < 0.45 ? hx('#2a2838') : SW[1]) : SW[3]; } return hh(X >> 1, Z >> 1, 34) > 0.90 ? R[0] : R[1]; }
    if (a > 5.5) { // le trottoir : dalles, plaques, bancs, distributeurs
      const T = 8, f1 = md(X, T), f2 = md(Z, T), id = hh(Math.floor(X / T), Math.floor(Z / T), 41); let c = SW[f1 === 0 || f2 === 0 ? 1 : id < 0.12 ? 2 : id > 0.86 ? 4 : 3]; const k = Math.floor(x / 8), bx = md(x, 8) - 4, ob = hh(k, s, 42); if (ob < 0.30 && Math.abs(bx) < 0.75 && a > 6.0 && a < 6.42) c = Math.abs(md(a - 6.0, 0.14) - 0.07) < 0.045 ? hx('#a5683a') : hx('#5f3a24'); else if (ob > 0.70 && Math.abs(bx) < 0.45 && a > 6.62 && a < 7.12) c = a > 7.02 ? hx('#ffffff') : Math.abs(bx) > 0.38 ? hx('#7c1822') : hx(ob > 0.85 ? '#d8343a' : '#3c6fd0'); else if (ob > 0.45 && ob < 0.62 && Math.hypot(bx - 1.2, a - 6.0) < 0.17) c = hx(Math.hypot(bx - 1.2, a - 6.0) < 0.08 ? '#ffb070' : '#d8542c'); if (dt < 0.62 && hh(tk, s, 23) < 0.8 && md(tx, 48) > 1) c = hx('#4a3428'); return shade ? dim(c) : c; }
    if (a > 5.25) return shade ? SW[1] : a > 5.42 ? SW[4] : SW[2]; const c = streetTone(X, Z, true, x, z, a); return shade ? dim(c) : c;
  }
  const dim = (c) => ((0xff000000 | (((c >> 16 & 255) * 0.70 + 6) << 16) | (((c >> 8 & 255) * 0.60) << 8) | ((c & 255) * 0.58)) >>> 0), A5 = pal('#2f3145', '#373a50', '#40445b', '#4a4f68', '#575d77');
  function streetTone(X, Z, lines, x, z, a) { const n = hh(X, Z, 51); let k = 1.6 + (vn(X * 0.035, Z * 0.07, 52) - 0.5) * 2.6 + by(X, Z) * 0.9; if (n < 0.03) k -= 1.4; else if (n > 0.975) k += 1.6; if (lines) { const w = hh(X, Z, 53) < 0.10 || vn(X * 0.2, Z * 0.2, 54) > 0.80; if (!w && ((Math.abs(a - 1.75) < 0.075 && md(x - 1, 6) < 3) || Math.abs(a - 4.95) < 0.06)) return hx('#e9e3cd'); if (md(x, 48) < 3.6 && md(x, 48) > 0.6 && a < 4.7 && md(z + 0.25, 1.05) < 0.55 && !w) return hx('#f1ecdc'); const mh = Math.hypot(md(x, 32) - 20, z + 3.1); if (mh < 0.36) return mh > 0.30 ? A5[0] : (X + Z) & 1 ? A5[4] : A5[2]; } return A5[clamp(Math.round(k), 0, 4)]; }

  // ── la fumée des pneus : des carrés, puis des bouffées en pixels ──
  function puffs(t, v) { const o = [], n = v < 4 ? 16 : 64, T = Math.floor((t - 0.8) * n); for (let i = T; i < t * n; i++) { const tb = i / n, a = t - tb; if (a <= 0.02 || a > 0.75) continue; const c = P.drive(tb), s = i % 2 ? 1 : -1, co = Math.cos(c.yaw), si = Math.sin(c.yaw), e = 1 - Math.exp(-a * 5); o.push({ x: c.x + co * XR + si * s * ZW + c.vx * 0.05 * e - co * 0.7 * e + (hh(i, 1) - 0.5) * 0.8 * e, z: c.z - si * XR + co * s * ZW + c.vz * 0.15 * e + si * 0.9 * e + (hh(i, 2) - 0.5) * 0.9 * e, r: (v < 4 ? 0.48 : 0.78) * c.slip * (0.35 + e) * (1 - 0.55 * sm((a - 0.35) / 0.4)), a, i }); } return o; }
  const SM = pal('#9a9cb4', '#bfc1d2', '#dcdde8', '#f4f4fa');

  // red : à la fin de la boucle, le rouge de tout l'écran se referme en rectangle (0 : plein écran, 1 : la voiture)
  function draw(g, t, v, red = 1) {
    const q = view(t, v), { S, c, CX, CZ, W, H } = q, B = grid(v), d = B.d, co = Math.cos(c.yaw), si = Math.sin(c.yaw); let k = 0;
    const BG = v === 1 ? pal('#8f8f8f', '#707070', '#b9b9b9') : pal('#5fae45', '#4b4f63', '#f4f1e0');
    for (let j = 0; j < H; j++) { const X = CX + H / 2 - 1 - j, x = (X + 0.5) / S; for (let i = 0; i < W; i++) { const Z = CZ + i - W / 2, z = (Z + 0.5) / S; let o; if (v < 4) { const a = Math.abs(z); o = a > 4.6 ? BG[0] : a > 1.36 && a < 1.74 && md(x - 1, 6) < 3 ? BG[2] : BG[1]; if (v === 3) { if (a > 4.6 && a < 4.86) o = hx('#f4f1e0'); else if (a >= 4.86 && hh(X >> 1, Z >> 1, 3) > 0.86) o = hx('#4d9638'); } } else o = v < 5 ? ground4(X, Z, x, z) : ground5(X, Z, x, z); d[k++] = o; } }
    // les traces de pneus déjà laissées
    if (v >= 3) { const st = 0.5 / S / P.V0, lo = (CX - H / 2) / S, t0 = Math.max(0.42, lo / P.V0 - 0.1), C = v < 4 ? hx('#34374a') : v < 5 ? A4[0] : A5[0], wd = Math.max(1, Math.round(0.24 * S)); for (let s = t0; s < t; s += st) { const e = P.drive(s), ce = Math.cos(e.yaw), se = Math.sin(e.yaw); for (const w of [-1, 1]) { const X = Math.floor((e.x + ce * XR + se * w * ZW) * S), Z = Math.round((e.z - se * XR + ce * w * ZW) * S - wd / 2), j = CX + H / 2 - 1 - X; if (j < 0 || j >= H) continue; for (let n = 0; n < wd; n++) { const i = Z + n - CZ + W / 2; if (i >= 0 && i < W && !(v >= 5 && (n === 0 || n === wd - 1) && by(X, Z + n) > 0.05)) d[j * W + i] = C; } } } }
    const each = (cx, cz, R, f) => { const i0 = Math.floor((cz - R) * S - CZ + W / 2), i1 = Math.ceil((cz + R) * S - CZ + W / 2), X1 = Math.ceil((cx + R) * S), X0 = Math.floor((cx - R) * S); for (let X = X0; X <= X1; X++) { const j = CX + H / 2 - 1 - X; if (j < 0 || j >= H) continue; for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) { const Z = CZ + i - W / 2, r = f((X + 0.5) / S - cx, (Z + 0.5) / S - cz, X, Z, j * W + i); if (r) d[j * W + i] = r; } } }, ga = 1 / S;
    if (v >= 4) each(c.x - 0.22, c.z + 0.22, 2.8, (dx, dz, X, Z, n) => { const u = dx * co - dz * si, w = dx * si + dz * co, h = hw(u); return h > 0 && Math.abs(w) < h + 0.05 ? (v < 5 ? hx('#23253a') : hx('#1e2035')) : 0; void n; });
    if (v >= 3) { const L = puffs(t, v), old = L.filter((p) => p.a > 0.10); for (const p of old) if (v < 4) each(p.x, p.z, p.r, (dx, dz) => (Math.max(Math.abs(dx), Math.abs(dz)) < p.r ? hx(p.i % 3 ? '#dfe2ea' : '#c4c8d6') : 0)); }
    if (red < 1) { const e = red, R = lerp(9, 1, e); each(c.x, c.z, 24, (dx, dz) => { const u = dx * co - dz * si, w = dx * si + dz * co; return Math.abs(u) < 2.25 * R && Math.abs(w) < 0.95 * lerp(16, 1, e) ? RED1 : 0; }); }
    else { const kind = 2.7; each(c.x, c.z, kind, (dx, dz, X, Z) => carAt(dx * co - dz * si, dx * si + dz * co, v, S, c.yaw, X, Z)); }
    if (v >= 4) { const L = puffs(t, v), fine = v >= 5; for (const p of L) each(p.x, p.z, p.r * 1.15, (dx, dz, X, Z) => { const r = Math.hypot(dx, dz) / p.r + (vn(X * (fine ? 0.25 : 0.5) + p.i, Z * (fine ? 0.25 : 0.5), 61) - 0.5) * 0.5; if (r > 1 || by(X, Z) + 0.47 > (1 - sm((p.a - 0.30) / 0.42)) * (fine ? 0.92 : 1)) return 0; const l = (dx - dz) / p.r * 0.7; return SM[clamp(Math.round(1.9 + l * 1.5 + (fine ? by(X, Z) * 0.8 : 0)), 0, 3)]; }); }
    void ga; B.g.putImageData(B.im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(B.c, 0, 0, 1080, 1920); g.imageSmoothingEnabled = true;
  }
  window.FLAT = { draw, view, CELL };
})();
