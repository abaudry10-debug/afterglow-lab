// Les deux époques en 3D (1996, 2026) : un petit moteur écrit pour le clip, en Canvas 2D.
// Faces triées de la plus lointaine à la plus proche (peintre), coupées au plan proche, éclairées, embrumées.
// 1996 : 360×640 agrandi sans lissage, faces plates, sommets calés sur la grille (le tremblement d'époque), damier, brouillard.
// 2026 : pleine résolution, lumière du couchant, mer qui reflète, halo, lucioles.
(function () {
  const W = window.WORLD, PX = window.PIXEL_ERAS;
  const D2R = Math.PI / 180;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- caméra ----------
  function makeCam(eye, target, fov, w, h) {
    const f = norm(sub(target, eye));
    const r = norm(cross(f, [0, 1, 0]));
    const u = cross(r, f);
    return { eye, f, r, u, F: h / 2 / Math.tan(fov / 2), cx: w / 2, cy: h / 2, w, h };
  }
  // fréquences calées sur la boucle : un nombre entier de cycles en W.DUR → aucune saute au raccord 24,6 s → 0 s
  const pw = (k) => (2 * Math.PI * Math.max(1, Math.round((k * W.DUR) / (2 * Math.PI)))) / W.DUR;
  const toCam = (c, p) => { const d = sub(p, c.eye); return [dot(d, c.r), dot(d, c.u), dot(d, c.f)]; };
  const proj = (c, q) => [c.cx + (c.F * q[0]) / q[2], c.cy - (c.F * q[1]) / q[2]];
  function clipNear(poly, n) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ia = a[2] >= n, ib = b[2] >= n;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (n - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, n]); }
    }
    return out;
  }

  // ---------- la scène ----------
  // une face : { v: 4 sommets, n: normale, c: couleur [r,g,b], k: 'top'|'side'|'bottom', e: émissive, bias, tex }
  function rotZ(a, px, py) { const c = Math.cos(a), s = Math.sin(a); return (p) => [px + (p[0] - px) * c - (p[1] - py) * s, py + (p[0] - px) * s + (p[1] - py) * c, p[2]]; }
  function rotY(a, px, pz) { const c = Math.cos(a), s = Math.sin(a); return (p) => [px + (p[0] - px) * c + (p[2] - pz) * s, p[1], pz - (p[0] - px) * s + (p[2] - pz) * c]; }
  const rotNZ = (a) => (n) => [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a), n[2]];
  const rotNY = (a) => (n) => [n[0] * Math.cos(a) + n[2] * Math.sin(a), n[1], -n[0] * Math.sin(a) + n[2] * Math.cos(a)];
  // xf : { p(point) → monde, n(normale) → monde }
  const compose = (...fs) => ({ p: (q) => fs.reduce((a, f) => f.p(a), q), n: (q) => fs.reduce((a, f) => f.n(a), q) });
  function box(S, x0, y0, z0, x1, y1, z1, mat, xf, extra) {
    const F = [
      [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], 'top'],
      [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [0, -1, 0], 'bottom'],
      [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [0, 0, 1], 'side'],
      [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], 'side'],
      [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], 'side'],
      [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0], 'side'],
    ];
    for (const [a, b, c, d, n, k] of F) {
      const col = Array.isArray(mat) ? mat : mat[k];
      if (!col) continue;
      S.push({ v: xf ? [a, b, c, d].map(xf.p) : [a, b, c, d], n: xf ? xf.n(n) : n, c: col, k, ...extra });
    }
  }
  const quad = (S, a, b, c, d, n, col, k, extra) => S.push({ v: [a, b, c, d], n, c: col, k, ...extra });
  const triN = (a, b, c) => norm(cross(sub(b, a), sub(c, a)));

  // palettes des deux époques
  const PAL = {
    3: { grass: [hex('#46c46e'), hex('#2f9a58')], lip: hex('#3aae62'), stone: hex('#c88454'), stoneD: hex('#8a4c34'), pillar: hex('#a0603e'),
      body: hex('#b4bece'), head: hex('#dde4ef'), snout: hex('#c6cedb'), dark: hex('#2a2432'), ear: hex('#7d8799'), gold: hex('#ffcf4a'), red: hex('#c0423b'),
      eye: hex('#5ef0ff'), leg: hex('#5a5f70'), bone: hex('#fbefd2'), bug: hex('#a447c8'), bugH: hex('#3a1846'), leaf: hex('#3fb860'), leaf2: hex('#5ad078'), trunk: hex('#7a4a30'),
      post: hex('#a85c3c'), banner: hex('#c03050') },
    4: { grass: [hex('#8ad27e'), hex('#8ad27e')], lip: hex('#74c07a'), stone: hex('#e3b08c'), stoneD: hex('#9c6a62'), pillar: hex('#caa08a'),
      body: hex('#b4bece'), head: hex('#e6ecf5'), snout: hex('#cdd5e2'), dark: hex('#2a2432'), ear: hex('#8a93a6'), gold: hex('#ffcf4a'), red: hex('#d8504a'),
      eye: hex('#7af4ff'), leg: hex('#666b7e'), bone: hex('#fff3d8'), bug: hex('#b45ad6'), bugH: hex('#3a1846'), leaf: hex('#ff9ec0'), leaf2: hex('#ffc2d6'), trunk: hex('#7a4a40'),
      post: hex('#e8c8a8'), banner: hex('#d8504a') },
  };

  const pillarsOf = (p) => { const r = []; for (let x = p.x0 + 1; x < p.x1 - 0.6; x += 4) r.push(x); if (!r.length) r.push((p.x0 + p.x1) / 2); return r; };
  function platform(S, p, e) {
    const P = PAL[e], z0 = -1.5, z1 = 1.5, y1 = p.h, y0 = p.h - 1, yl = p.h - 0.26;
    const nx = Math.max(1, Math.round(p.x1 - p.x0)), dx = (p.x1 - p.x0) / nx;
    for (let i = 0; i < nx; i++) {
      const xa = p.x0 + i * dx, xb = xa + dx;
      for (let j = 0; j < 3; j++) {
        const za = z0 + j, zb = za + 1;
        quad(S, [xa, y1, za], [xb, y1, za], [xb, y1, zb], [xa, y1, zb], [0, 1, 0], P.grass[(i + j + Math.round(p.x0)) & 1], 'top');
      }
      for (const [z, n] of [[z1, 1], [z0, -1]]) {
        quad(S, [xa, yl, z], [xa, y1, z], [xb, y1, z], [xb, yl, z], [0, 0, n], P.lip, 'side', { y0: yl, y1 });
        quad(S, [xa, y0, z], [xa, yl, z], [xb, yl, z], [xb, y0, z], [0, 0, n], P.stone, 'side', { y0, y1: yl });
      }
      quad(S, [xa, y0, z0], [xa, y0, z1], [xb, y0, z1], [xb, y0, z0], [0, -1, 0], P.stoneD, 'bottom');
    }
    for (const [x, n] of [[p.x0, -1], [p.x1, 1]]) for (let j = 0; j < 3; j++) {
      const za = z0 + j, zb = za + 1;
      quad(S, [x, yl, za], [x, y1, za], [x, y1, zb], [x, yl, zb], [n, 0, 0], P.lip, 'side', { y0: yl, y1 });
      quad(S, [x, y0, za], [x, yl, za], [x, yl, zb], [x, y0, zb], [n, 0, 0], P.stone, 'side', { y0, y1: yl });
    }
    for (const px of pillarsOf(p)) {
      const h = 0.3;
      for (let y = W.WATER; y < y0 - 0.01; y += 1) box(S, px - h, y, -h, px + h, Math.min(y0, y + 1), h, { side: P.pillar }, null, { y0: W.WATER, y1: y0 });
    }
  }

  // Pixel en volume : des blocs taillés d'après son sprite (1 unité = 1 pixel du sprite)
  function dog(S, d, T, e, L) {
    const P = PAL[e], s = (1 / 16) * 1.12;
    const ph = d.x * Math.PI;
    const air = d.air;
    const tilt = air ? clamp(d.vy * 0.045, -0.38, 0.38) : 0;
    const bob = air ? 0 : Math.abs(Math.sin(ph)) * 0.035;
    const root = { p: (q) => [d.x + q[0], d.y + bob + q[1], q[2]], n: (q) => q };
    const tiltX = { p: rotZ(tilt, 0, 6 * s), n: rotNZ(tilt) };
    const base = compose(tiltX, root);
    const B = (c0, c1, r0, r1, z0, z1, col, xf, extra) => box(S, (c0 - 8) * s, (14 - r1) * s, z0 * s, (c1 - 8) * s, (14 - r0) * s, z1 * s, col, xf ?? base, { bias: -0.25, dog: 1, ...extra });
    B(3, 13, 8, 12, -3, 3, P.body);
    B(5, 9, 6, 8, -2, 2, P.gold);
    B(9, 13, 7, 8, -3.2, 3.2, P.red);
    B(9, 15, 2, 7, -2.6, 2.6, P.head);
    B(14.5, 16.2, 4.2, 7, -1.5, 1.5, P.snout);
    B(15.6, 16.4, 4.2, 5.2, -0.8, 0.8, P.dark);
    const flop = air ? 0.25 : 0.12 * Math.sin(ph * 2);
    for (const [c0, c1, z0, z1] of [[10, 12, -2.6, -1.1], [12.6, 14.6, 1.1, 2.6]]) {
      const pivx = ((c0 + c1) / 2 - 8) * s, pivy = 12 * s;
      B(c0, c1, 0, 2.3, z0, z1, P.ear, compose({ p: rotZ(-flop, pivx, pivy), n: rotNZ(-flop) }, base));
    }
    for (const z of [[-2.85, -2.6], [2.6, 2.85]]) B(11.6, 13, 4, 5.8, z[0], z[1], P.eye, null, { e: 1 });
    const wag = 0.5 * Math.sin(T * pw(14));
    B(0.3, 3, 7, 8, -0.6, 0.6, P.body, compose({ p: rotY(wag, -5 * s, 0), n: rotNY(wag) }, { p: rotZ(0.35, -5 * s, 6.5 * s), n: rotNZ(0.35) }, base));
    const A = 0.62;
    const legs = [[4, -2.6, -1.0, ph + Math.PI, 1], [6, 1.0, 2.6, ph, 1], [10, -2.6, -1.0, ph, 0], [12, 1.0, 2.6, ph + Math.PI, 0]];
    for (const [c, z0, z1, p, back] of legs) {
      const a = air ? (back ? -0.7 : 0.75) : A * Math.sin(p);
      const pivx = (c + 0.8 - 8) * s, pivy = 2.1 * s;
      B(c, c + 1.6, 11.6, 14, z0, z1, P.leg, compose({ p: rotZ(a, pivx, pivy), n: rotNZ(a) }, base));
    }
  }
  function bone(S, b, T, e) {
    const P = PAL[e], a = T * pw(3) + b.x, bob = 0.06 * Math.sin(T * pw(5) + b.x);
    const xf = { p: (q) => { const r = rotY(a, 0, 0)(q); return [b.x + r[0], b.y + bob + r[1], r[2]]; }, n: rotNY(a) };
    const k = 0.8;
    box(S, -0.21 * k, -0.05 * k, -0.05 * k, 0.21 * k, 0.05 * k, 0.05 * k, P.bone, xf, { e: e === 4 ? 0.12 : 0 });
    for (const [x, y] of [[-0.25, -0.07], [-0.25, 0.07], [0.25, -0.07], [0.25, 0.07]]) box(S, (x - 0.065) * k, (y - 0.065) * k, -0.065 * k, (x + 0.065) * k, (y + 0.065) * k, 0.065 * k, P.bone, xf, { e: e === 4 ? 0.12 : 0 });
  }
  function bug(S, b, T, e) {
    const P = PAL[e], step = Math.sin(T * pw(16)) * 0.03;
    const at = (x, y, z) => [b.x + x, b.h + y, z];
    const t = { p: (q) => at(...q), n: (q) => q };
    box(S, -0.28, 0.1, -0.22, 0.24, 0.38, 0.22, P.bug, t);
    box(S, -0.42, 0.12, -0.15, -0.27, 0.3, 0.15, P.bugH, t);
    for (const z of [-0.08, 0.08]) box(S, -0.45, 0.2, z - 0.035, -0.41, 0.27, z + 0.035, [255, 255, 255], t, { e: 0.6 });
    for (const x of [-0.18, 0, 0.17]) for (const z of [-0.27, 0.27]) box(S, x - 0.03, 0 + (x === 0 ? step : -step), z - 0.03, x + 0.03, 0.12, z + 0.03, P.bugH, t);
  }
  // la porte « 2026 » (la seule vue en 3D) : deux poteaux, une banderole, les chiffres en texture
  const gateTex = {};
  function gate(S, g, e) {
    const P = PAL[e], h = W.groundAt(g.x) ?? 0;
    for (const z of [-1.9, 1.9]) box(S, g.x - 0.15, h, z - 0.15, g.x + 0.15, h + 4.9, z + 0.15, P.post);
    if (!gateTex[e]) {
      const c = mk(150, 40), o = c.getContext('2d');
      o.fillStyle = css(P.banner); o.fillRect(0, 0, 150, 40);
      o.fillStyle = '#ffd36a'; o.fillRect(0, 0, 150, 3); o.fillRect(0, 37, 150, 3);
      PX.pixText(o, g.year, 76, 7, 4, 5, '#2a1018', 'c');
      PX.pixText(o, g.year, 75, 6, 4, 5, '#fff3b0', 'c');
      gateTex[e] = c;
    }
    box(S, g.x - 0.1, h + 4.0, -2.1, g.x + 0.1, h + 4.9, 2.1, { side: P.banner, top: P.banner, bottom: P.banner }, null, {});
    // la face avant (côté −x) porte la texture : coins haut-gauche, haut-droit, bas-gauche
    S.push({ v: [[g.x - 0.11, h + 4.0, -2.1], [g.x - 0.11, h + 4.9, -2.1], [g.x - 0.11, h + 4.9, 2.1], [g.x - 0.11, h + 4.0, 2.1]], n: [-1, 0, 0], c: P.banner, k: 'side', tex: gateTex[e], texCorners: [1, 2, 0] });
  }
  // îles flottantes sur les côtés (profondeur), avec des arbres
  const ISLES = [];
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    ISLES.push({ x: 57 + i * 3.4 + hash(i) * 2.5, z: side * (6 + hash(i + 11) * 11), y: -1.4 + hash(i + 23) * 4.2, w: 1.5 + hash(i + 37) * 2.3, d: 1.3 + hash(i + 41) * 1.8, trees: hash(i + 53) > 0.3 ? (hash(i + 59) > 0.55 ? 2 : 1) : 0, i });
  }
  function isle(S, I, e) {
    const P = PAL[e], x0 = I.x - I.w / 2, x1 = I.x + I.w / 2, z0 = I.z - I.d / 2, z1 = I.z + I.d / 2, y1 = I.y, y0 = I.y - 0.55;
    box(S, x0, y0, z0, x1, y1, z1, { top: P.grass[0], side: P.stone, bottom: null });
    const ap = [I.x, I.y - 1.5 - I.w * 0.3, I.z];
    const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; quad(S, a, b, ap, ap, triN(b, a, ap), P.stoneD, 'side', { y0: ap[1], y1: y0 }); }
    for (let t = 0; t < I.trees; t++) {
      const tx = I.x + (t ? 0.45 : -0.3) * I.w * 0.5, tz = I.z + (t ? -0.2 : 0.25) * I.d * 0.5, s = 0.8 + hash(I.i * 7 + t) * 0.5;
      box(S, tx - 0.08 * s, y1, tz - 0.08 * s, tx + 0.08 * s, y1 + 0.6 * s, tz + 0.08 * s, P.trunk);
      box(S, tx - 0.45 * s, y1 + 0.5 * s, tz - 0.45 * s, tx + 0.45 * s, y1 + 1.15 * s, tz + 0.45 * s, P.leaf);
      box(S, tx - 0.28 * s, y1 + 1.15 * s, tz - 0.28 * s, tx + 0.28 * s, y1 + 1.55 * s, tz + 0.28 * s, P.leaf2);
    }
  }
  function buildScene(e, v, T, near, far) {
    const S = [];
    for (const p of W.PLATFORMS) if (p.x1 > near && p.x0 < far) platform(S, p, e);
    for (const I of ISLES) if (I.x > near - 6 && I.x < far + 10) isle(S, I, e);
    for (const b of W.BUGS) if (b.x > Math.max(near, v.dog.x - 1.2) && b.x < far) bug(S, b, T, e);
    for (const b of W.BONES) if (b.x > v.dog.x && b.x < far) bone(S, b, T, e);
    for (const g of W.GATES) if (g.x > near && g.x < far && g.era > e) gate(S, g, e);
    dog(S, v.dog, T, e, v.L);
    const g = W.groundAt(v.dog.x);
    if (g !== null && v.dog.y - g < 3) {
      const y = g + 0.01, k = 1 - (v.dog.y - g) / 3, rx = 0.55 * (0.6 + 0.4 * k), rz = 0.42 * (0.6 + 0.4 * k);
      S.push({ v: [[v.dog.x - rx, y, -rz], [v.dog.x + rx, y, -rz], [v.dog.x + rx, y, rz], [v.dog.x - rx, y, rz]], n: [0, 1, 0], c: [0, 0, 0], k: 'shadow', a: 0.42 * k, bias: -0.12 });
    }
    return S;
  }

  // ---------- rendu des faces ----------
  function drawFaces(o, cam, S, shade, opt = {}) {
    const list = [];
    for (const fc of S) {
      const v = opt.mirror ? fc.v.map((p) => [p[0], 2 * W.WATER - p[1], p[2]]) : fc.v;
      const n = opt.mirror ? [fc.n[0], -fc.n[1], fc.n[2]] : fc.n;
      const c = [(v[0][0] + v[2][0]) / 2, (v[0][1] + v[2][1]) / 2, (v[0][2] + v[2][2]) / 2];
      if (dot(n, sub(cam.eye, c)) <= 1e-4) continue;
      const q = v.map((p) => toCam(cam, p));
      const poly = clipNear(q, 0.06);
      if (poly.length < 3) continue;
      const pts = poly.map((p) => proj(cam, p));
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (const p of pts) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
      if (maxx < -20 || minx > cam.w + 20 || maxy < -20 || miny > cam.h + 20) continue;
      let depth = 0; for (const p of q) depth += p[2]; depth /= q.length;
      list.push({ fc, pts, depth: depth + (fc.bias || 0), q, full: poly.length === 4 && q.every((p) => p[2] >= 0.06), wc: c });
    }
    list.sort((a, b) => b.depth - a.depth);
    for (const it of list) {
      const st = shade(it.fc, it.depth, it, opt);
      if (!st) continue;
      o.beginPath();
      const pts = opt.snap ? it.pts.map((p) => [Math.round(p[0]), Math.round(p[1])]) : it.pts;
      o.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) o.lineTo(pts[i][0], pts[i][1]);
      o.closePath();
      o.fillStyle = st; o.fill();
      if (opt.seam) { o.strokeStyle = st; o.lineWidth = opt.seam; o.stroke(); }
      if (it.fc.tex && it.full && !opt.mirror) {
        const [iTL, iTR, iBL] = it.fc.texCorners, P = it.pts, tw = it.fc.tex.width, th = it.fc.tex.height;
        o.save();
        o.setTransform((P[iTR][0] - P[iTL][0]) / tw, (P[iTR][1] - P[iTL][1]) / tw, (P[iBL][0] - P[iTL][0]) / th, (P[iBL][1] - P[iTL][1]) / th, P[iTL][0], P[iTL][1]);
        o.imageSmoothingEnabled = false; o.drawImage(it.fc.tex, 0, 0); o.restore();
      }
    }
    return list;
  }

  // ---------- la caméra selon l'époque ----------
  // de côté (le cadrage exact des époques 2D : Pixel à 336 px, 128 px par case) → derrière, de trois quarts
  function camParams(e, v) {
    const d = v.dog, cy = v.camY, T = v.T, L = v.L;
    const sideFov = 1.6 * D2R, sideF = 960 / Math.tan(sideFov / 2);
    const side = { yaw: 0, pitch: 0, fov: sideFov, dist: sideF / 128, t: [d.x + (540 - 336) / 128, cy + (1152 - 960) / 128, 0], R: sideF / 128 + 8 };
    // le grand saut : l'œil descend à hauteur du chien et le suit avec un léger retard (lissage causal,
    // fonction de L seul → continu à la boucle) : Pixel s'élève au-dessus de l'horizon, devant le soleil
    const k5 = e === 4 ? smooth((L - 20.5) / 0.9) : 0;
    let leapEye = 0;
    if (k5 > 0) { leapEye = W.dog(L - 1.2).y + 0.55; for (let i = 1; i <= 60; i++) leapEye += (W.dog(L - 1.2 + i * 0.02).y + 0.55 - leapEye) * 0.1248; }
    const pL = -3.5 * D2R;
    const tB = [d.x + 2.2, cy + 0.85, -0.9], tL = [d.x + 1.1, leapEye - 6.6 * Math.sin(pL), -0.55];
    const behind = {
      yaw: lerp(66, 58, k5) * D2R + (e === 4 ? 0.05 * Math.sin(L * 0.7) * (1 - k5) : 0),
      pitch: lerp(8 * D2R, pL, k5),
      fov: lerp(48, 54, k5) * D2R,
      dist: lerp(7.4, 6.6, k5),
      t: tB.map((x, i) => lerp(x, tL[i], k5)),
      R: 2500,
    };
    let u = 1;
    if (e === 3) u = smooth((T - 15.0) / 1.6);
    const ul = u;
    const P = {
      yaw: lerp(side.yaw, behind.yaw, ul),
      pitch: lerp(side.pitch, behind.pitch, smooth((u - 0.15) / 0.85)),
      fov: Math.exp(lerp(Math.log(side.fov), Math.log(behind.fov), ul)),
      dist: Math.exp(lerp(Math.log(side.dist), Math.log(behind.dist), ul)),
      t: side.t.map((x, i) => lerp(x, behind.t[i], ul)),
      R: Math.exp(lerp(Math.log(side.R), Math.log(behind.R), ul)),
      u,
    };
    const dir = [-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)];
    P.eye = add(P.t, mul(dir, P.dist));
    return P;
  }
  const SUN = norm([Math.cos(2 * D2R) * Math.cos(31 * D2R), Math.sin(2 * D2R), -Math.cos(2 * D2R) * Math.sin(31 * D2R)]);
  const KEY = norm([Math.cos(24 * D2R) * Math.cos(24 * D2R), Math.sin(24 * D2R), -Math.cos(24 * D2R) * Math.sin(24 * D2R)]); // la lumière qui éclaire (plus haute que le disque)
  // l'horizon (le bord lointain de la mer) et le soleil à l'écran
  function horizonAndSun(cam, P, w, h, sx2d, sy2d) {
    const fh = norm([cam.f[0], 0, cam.f[2]]);
    const ph = add([cam.eye[0], W.WATER, cam.eye[2]], mul(fh, P.R));
    const hq = toCam(cam, ph);
    const hy = hq[2] > 0 ? proj(cam, hq)[1] : h * 0.5;
    const sq = toCam(cam, add(cam.eye, mul(SUN, 5000)));
    let sp = sq[2] > 0 ? proj(cam, sq) : [w * 0.5, hy - h * 0.1];
    // de côté, le soleil reste où les époques 2D l'avaient mis ; il rejoint sa vraie place pendant le virage
    const k = smooth((P.u - 0.1) / 0.8);
    sp = [lerp(sx2d, sp[0], k), lerp(hy - sy2d, sp[1], k)];
    return { hy, sun: sp, back: P.yaw };
  }

  // ---------- 1996 ----------
  const C96 = mk(360, 640), o96 = C96.getContext('2d');
  const FOG96 = hex('#7c4a88');
  const L96 = norm([0.45, 0.8, 0.4]);
  const q5 = (x) => Math.min(255, Math.round(x / 8) * 8);
  function shade96(fc, depth, it, opt) {
    if (fc.k === 'shadow') return `rgba(20,10,40,${(fc.a * 0.9).toFixed(3)})`;
    const base = fc.c;
    let c = fc.e ? base : mul(base, 0.42 + 0.62 * Math.max(0, dot(fc.n, L96)));
    const f = clamp((depth - opt.fogOff - 9) / 30);
    c = mix3(c, FOG96, f * f * 0.9 + f * 0.1);
    return `rgb(${q5(c[0])},${q5(c[1])},${q5(c[2])})`;
  }
  function era1996(v, out, opts) {
    const o = o96, w = 360, h = 640;
    const P = camParams(3, v);
    const cam = makeCam(P.eye, P.t, P.fov, w, h);
    const { hy, sun, back } = horizonAndSun(cam, P, w, h, 194 * 4 / 3, 96 * 4 / 3);
    // ciel : dégradé en paliers (couleurs 15 bits), soleil en octogone
    const top = hex('#2a1a5a'), mid = hex('#8a3a7a'), low = hex('#e8786c');
    for (let y = 0; y < Math.min(h, hy + 1); y += 4) {
      const t = clamp(y / Math.max(1, hy));
      const c = t < 0.6 ? mix3(top, mid, t / 0.6) : mix3(mid, low, (t - 0.6) / 0.4);
      o.fillStyle = `rgb(${q5(c[0])},${q5(c[1])},${q5(c[2])})`; o.fillRect(0, y, w, 4);
    }
    o.fillStyle = '#ffd860';
    o.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; o.lineTo(Math.round(sun[0] + Math.cos(a) * 22), Math.round(sun[1] + Math.sin(a) * 22)); }
    o.closePath(); o.fill();
    // montagnes en triangles
    const off = -back * 260 + v.dog.x * 0.8 * (1 - P.u);
    for (const [col, amp, per, ph] of [['#6a3478', 46, 70, 0], ['#4a2460', 30, 46, 2]]) {
      o.fillStyle = col; o.beginPath(); o.moveTo(0, hy);
      for (let x = -per; x <= w + per; x += per / 2) {
        const i = Math.floor((x + off) / (per / 2));
        const xx = i * (per / 2) - off, yy = hy - (i % 2 ? amp * (0.5 + hash(i + ph) * 0.6) : 4);
        o.lineTo(Math.round(xx), Math.round(yy));
      }
      o.lineTo(w, hy); o.closePath(); o.fill();
    }
    // la mer : aplat et bandes de brouillard
    for (let y = Math.max(0, Math.floor(hy)); y < h; y += 3) {
      const t = clamp((y - hy) / 120);
      const c = mix3(FOG96, hex('#2e2060'), t);
      o.fillStyle = `rgb(${q5(c[0])},${q5(c[1])},${q5(c[2])})`; o.fillRect(0, y, w, 3);
    }
    const S = buildScene(3, v, v.T, v.dog.x - 14, v.dog.x + 42);
    drawFaces(o, cam, S, shade96, { snap: true, seam: 0.6, fogOff: P.dist - 6.6 });
    // HUD façon titre 3D de l'époque : chiffres extrudés, face dorée
    if (v.hud) {
      const yr = v.year ?? '1996';
      for (let k = 6; k >= 1; k--) PX.pixText(o, yr, 180 + k, 88 + k, 4, 5, k > 3 ? '#1e0c30' : '#4a2470', 'c');
      PX.pixText(o, yr, 180, 88, 4, 5, (cy) => ['#fff6c0', '#ffe48a', '#ffcf5a', '#f2a83a', '#e08a2c', '#c86a24', '#a85020'][cy], 'c');
      for (let k = 3; k >= 1; k--) PX.pixText(o, '3D', 180 + k, 126 + k, 3, 5, '#1e0c30', 'c');
      PX.pixText(o, '3D', 180, 126, 3, 5, '#e8f4ff', 'c');
      const bone = PX.BONE8;
      for (let j = 0; j < bone.length; j++) for (let i = 0; i < bone[j].length; i++) if (bone[j][i]) { o.fillStyle = bone[j][i]; o.fillRect(14 + i * 2, 92 + j * 2, 2, 2); }
      for (let k = 2; k >= 1; k--) PX.pixText(o, 'x' + String(v.score).padStart(2, '0'), 14 + k, 108 + k, 2, 5, '#1e0c30');
      PX.pixText(o, 'x' + String(v.score).padStart(2, '0'), 14, 108, 2, 5, '#ffffff');
    }
    const oo = out.getContext('2d');
    oo.imageSmoothingEnabled = false; oo.globalCompositeOperation = 'source-over'; oo.globalAlpha = 1;
    oo.drawImage(C96, 0, 0, 1080, 1920);
  }

  // ---------- 2026 ----------
  const SKYS = [[0, '#0f0a28'], [0.3, '#24164e'], [0.52, '#4c2470'], [0.7, '#8e3a80'], [0.82, '#cf5e7e'], [0.91, '#f48a78'], [0.97, '#ffb47a'], [1, '#ffd696']].map(([t, c]) => [t, hex(c)]);
  const skyAt = (t) => { t = clamp(t); for (let i = 1; i < SKYS.length; i++) if (t <= SKYS[i][0]) return mix3(SKYS[i - 1][1], SKYS[i][1], (t - SKYS[i - 1][0]) / (SKYS[i][0] - SKYS[i - 1][0])); return SKYS[SKYS.length - 1][1]; };
  const SKYH = 1500; // hauteur du dégradé au-dessus de l'horizon (px)
  const sky = mk(1080, 1920), sko = sky.getContext('2d');
  const refl = mk(1080, 1920), rfo = refl.getContext('2d');
  const small = mk(270, 480), smo = small.getContext('2d');
  // halos préparés
  const glowSprite = (rgb) => { const c = mk(64, 64), o = c.getContext('2d'); const g = o.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.25, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`); o.fillStyle = g; o.fillRect(0, 0, 64, 64); return c; };
  const GLOW = { gold: glowSprite('255,214,140'), cyan: glowSprite('120,244,255'), pink: glowSprite('255,160,200'), white: glowSprite('255,248,235') };
  const SUNC = hex('#ffcf8a'), SKYAMB = [0.46, 0.36, 0.66], BOUNCE = [0.5, 0.3, 0.36], FILL = [0.2, 0.18, 0.26];
  const FOG = hex('#ee8e8a');
  function shade26(fc, depth, it, opt) {
    if (fc.k === 'shadow') {
      if (opt.mirror || !it.full) return null;
      const c = it.pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
      const r = Math.max(...it.pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
      const g = opt.o.createRadialGradient(c[0], c[1], 0, c[0], c[1], r);
      g.addColorStop(0, `rgba(40,16,60,${fc.a})`); g.addColorStop(0.55, `rgba(40,16,60,${fc.a * 0.5})`); g.addColorStop(1, 'rgba(40,16,60,0)');
      return g;
    }
    const n = fc.n, base = fc.c;
    let c;
    if (fc.e) c = mix3(mul(base, 0.75), [255, 255, 255], fc.e * 0.35);
    else if (fc.dog) {
      // Pixel garde ses couleurs : lumière neutre, dessus dorés par le couchant
      const key = Math.max(0, dot(n, KEY)), fill = Math.max(0, dot(n, mul(opt.cam.f, -1)));
      const k = [0, 1, 2].map((i) => 0.5 + 0.18 * fill + (SUNC[i] / 255) * key * 0.55 + (i === 2 ? 0.04 : 0));
      c = [base[0] * k[0], base[1] * k[1], base[2] * k[2]];
    } else {
      const sun = Math.max(0, dot(n, KEY));
      const up = 0.5 + 0.5 * n[1];
      const fill = Math.max(0, dot(n, mul(opt.cam.f, -1)));
      const k = [0, 1, 2].map((i) => SKYAMB[i] * (0.35 + 0.65 * up) + BOUNCE[i] * (1 - up) * 0.55 + (SUNC[i] / 255) * sun * 1.25 + FILL[i] * fill);
      c = [base[0] * k[0], base[1] * k[1], base[2] * k[2]];
    }
    const f = 1 - Math.exp(-Math.max(0, depth - opt.fogOff - 7) / 34);
    c = mix3(c, FOG, clamp(f * 0.92));
    if (opt.mirror) c = mix3(mul(c, 0.62), [40, 24, 80], 0.25);
    // les flancs s'assombrissent vers le bas (occlusion douce)
    if (fc.k === 'side' && fc.y0 !== undefined && !fc.e) {
      const vy = fc.v.map((p) => p[1]);
      const iTop = vy.indexOf(Math.max(...vy)), iBot = vy.indexOf(Math.min(...vy));
      if (it.full) {
        const pt = it.pts[iTop], pb = it.pts[iBot];
        if (Math.hypot(pt[0] - pb[0], pt[1] - pb[1]) > 6) {
          const g = opt.o.createLinearGradient(pb[0], pb[1], pt[0], pt[1]);
          const lo = fc.y0 <= W.WATER + 0.01 ? 0.55 : 0.72;
          g.addColorStop(0, css(mix3(mul(c, lo), FOG, f * 0.5))); g.addColorStop(1, css(c));
          return g;
        }
      }
    }
    return css(c);
  }
  function sky2026(o, hy, sun, back, T, w, h) {
    const g = o.createLinearGradient(0, hy - SKYH, 0, hy);
    for (const [t, c] of SKYS) g.addColorStop(t, css(c));
    o.fillStyle = css(SKYS[0][1]); o.fillRect(0, 0, w, Math.max(0, hy - SKYH));
    o.fillStyle = g; o.fillRect(0, Math.max(0, hy - SKYH), w, hy - Math.max(0, hy - SKYH) + 2);
    // étoiles
    for (let i = 0; i < 90; i++) {
      const x = ((hash(i) * 2600 - back * 900) % 2600 + 2600) % 2600 - 760, y = hy - SKYH * (0.45 + 0.55 * hash(i + 300));
      if (x < 0 || x > w || y < 0) continue;
      const tw = 0.45 + 0.55 * Math.sin(T * pw(1.5 + hash(i + 9) * 3) + i * 2.1);
      o.fillStyle = `rgba(255,244,255,${(0.25 + 0.55 * hash(i + 40)) * tw})`;
      const r = 1 + hash(i + 77) * 1.6; o.fillRect(x, y, r, r);
    }
    // halo du soleil
    o.save(); o.globalCompositeOperation = 'lighter';
    for (const [r, a, c, sq] of [[1000, 0.3, '255,130,110', 0.55], [560, 0.38, '255,175,120', 0.62], [250, 0.55, '255,214,150', 0.8], [110, 0.85, '255,236,190', 1]]) {
      o.save(); o.translate(sun[0], sun[1]); o.scale(1, sq);
      const gg = o.createRadialGradient(0, 0, 0, 0, 0, r);
      gg.addColorStop(0, `rgba(${c},${a})`); gg.addColorStop(1, `rgba(${c},0)`);
      o.fillStyle = gg; o.fillRect(-r, -r, 2 * r, 2 * r); o.restore();
    }
    o.restore();
    o.fillStyle = '#fff4dc'; o.beginPath(); o.arc(sun[0], sun[1], 54, 0, Math.PI * 2); o.fill();
    // voiles de nuages éclairés par en dessous
    for (let i = 0; i < 9; i++) {
      const cx = ((hash(i + 500) * 2400 - back * 700 + 24 * Math.sin(T * pw(0))) % 2400 + 2400) % 2400 - 660, cy = hy - 150 - hash(i + 520) * 700;
      const len = 260 + hash(i + 540) * 420, th = 16 + hash(i + 560) * 22;
      const near = clamp(1 - (hy - cy) / 900);
      o.save(); o.translate(cx, cy); o.scale(len / th, 1);
      const gg = o.createRadialGradient(0, 0, 0, 0, 0, th);
      gg.addColorStop(0, `rgba(255,${150 + near * 70 | 0},${150 + near * 20 | 0},${0.28 + near * 0.25})`); gg.addColorStop(1, 'rgba(255,150,160,0)');
      o.fillStyle = gg; o.beginPath(); o.arc(0, 0, th, 0, Math.PI * 2); o.fill();
      o.restore();
    }
    // montagnes au loin, dans la brume
    for (const [col, amp, base, sc, par] of [['rgba(178,86,132,.55)', 120, 30, 0.004, 700], ['rgba(98,44,108,.85)', 70, 10, 0.007, 1100]]) {
      o.fillStyle = col; o.beginPath(); o.moveTo(0, hy + 1);
      for (let x = 0; x <= w; x += 6) {
        const wx = x + back * par;
        const y = hy - base - amp * Math.abs(Math.sin(wx * sc) * 0.6 + Math.sin(wx * sc * 2.3 + 1.3) * 0.3 + Math.sin(wx * sc * 5.1 + 0.4) * 0.1);
        o.lineTo(x, y);
      }
      o.lineTo(w, hy + 1); o.closePath(); o.fill();
    }
  }
  function particles(o, cam, v, T) {
    o.save(); o.globalCompositeOperation = 'lighter';
    const spr = (p, size, a, g, opt3 = {}) => {
      const q = toCam(cam, p); if (q[2] < (opt3.near ?? 0.3)) return;
      const s = proj(cam, q), r = Math.min(opt3.max ?? 1e9, (size * cam.F) / q[2]);
      if (s[0] < -r || s[0] > cam.w + r || s[1] < -r || s[1] > cam.h + r) return;
      o.globalAlpha = clamp(a); o.drawImage(g, s[0] - r, s[1] - r, 2 * r, 2 * r);
    };
    // pétales des arbres en fleurs, portés par le vent
    o.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 46; i++) {
      const life = W.DUR / 4, tt = (T + hash(i + 700) * life) % life;
      const x = v.dog.x - 3 + ((hash(i + 710) * 34 - v.dog.x * 0.05) % 34 + 34) % 34 + tt * 0.9;
      const p = [x, 4.5 - tt * 0.9 + 0.3 * Math.sin(T * pw(2) + i), (hash(i + 720) - 0.5) * 12 + 0.4 * Math.sin(T * pw(1.3) + i * 2)];
      const q = toCam(cam, p); if (q[2] < 1.2) continue;
      const sp = proj(cam, q), r = Math.min(14, (0.07 * cam.F) / q[2]);
      if (sp[0] < -20 || sp[0] > cam.w + 20 || sp[1] < -20 || sp[1] > cam.h + 20) continue;
      o.save(); o.translate(sp[0], sp[1]); o.rotate(T * pw(2.5) + i); o.scale(1, 0.45 + 0.4 * Math.sin(T * pw(5) + i));
      o.globalAlpha = 0.85 * clamp(Math.min(tt / 0.6, (life - tt) / 0.8));
      o.fillStyle = i % 3 ? '#ffb3cc' : '#ffd6e4'; o.beginPath(); o.ellipse(0, 0, r, r * 0.6, 0, 0, Math.PI * 2); o.fill(); o.restore();
    }
    o.globalAlpha = 1; o.globalCompositeOperation = 'lighter';
    // lucioles
    for (let i = 0; i < 70; i++) {
      const x = v.dog.x - 6 + ((hash(i) * 60 + i * 0.37 - v.dog.x * 0.15) % 60 + 60) % 60;
      const p = [x + 0.3 * Math.sin(T * pw(0.7) + i), -2.5 + hash(i + 3) * 6.5 + 0.25 * Math.sin(T * pw(1.1) + i * 2), (hash(i + 5) - 0.5) * 16];
      spr(p, 0.11, (0.3 + 0.7 * Math.max(0, Math.sin(T * pw(2.2) + i * 1.3))) * 0.8, i % 3 ? GLOW.gold : GLOW.pink, { near: 3, max: 16 });
    }
    // traînée d'étincelles pendant les sauts
    for (let k = 1; k < 26; k++) {
      const Lk = v.L - k * 0.025; if (Lk < 0) break;
      const d = W.dog(Lk); if (!d.air) continue;
      const age = k * 0.025;
      const p = [d.x - 0.45 + (hash(k * 3.1 + Math.floor(Lk * 40)) - 0.5) * 0.3, d.y + 0.35 + age * 0.6 + (hash(k * 7.3 + Math.floor(Lk * 40)) - 0.5) * 0.3, (hash(k * 5.7 + Math.floor(Lk * 40)) - 0.5) * 0.4];
      spr(p, 0.09 * (1 - age * 1.2), (1 - age / 0.65) * 0.9, k % 2 ? GLOW.white : GLOW.gold);
    }
    // os ramassés : gerbe d'étincelles
    for (const b of W.BONES) {
      const age = (v.dog.x - b.x) / W.SPEED;
      if (age < 0 || age > 0.75) continue;
      for (let i = 0; i < 16; i++) {
        const th = hash(i + b.x * 3) * Math.PI * 2, ph = (hash(i * 2 + b.x) - 0.5) * Math.PI;
        const dir = [Math.cos(th) * Math.cos(ph), Math.sin(ph) * 0.8 + 0.3, Math.sin(th) * Math.cos(ph)];
        const sp = 1.4 + hash(i + 9 + b.x) * 1.6;
        const p = [b.x + dir[0] * sp * age, b.y + dir[1] * sp * age - 1.2 * age * age, dir[2] * sp * age];
        spr(p, 0.08 * (1 - age), 1 - age / 0.75, i % 2 ? GLOW.gold : GLOW.white);
      }
      spr([b.x, b.y, 0], 0.5 * (1 - age / 0.75), (1 - age / 0.75) * 0.8, GLOW.gold);
    }
    // os à ramasser : halo
    for (const b of W.BONES) if (b.x > v.dog.x && b.x < v.dog.x + 40) spr([b.x, b.y, 0], 0.3, 0.35, GLOW.gold);
    // yeux de Pixel
    o.restore();
  }
  function era2026(v, out, opts) {
    const w = 1080, h = 1920, o = out.getContext('2d');
    o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.imageSmoothingEnabled = true;
    const P = camParams(4, v);
    const cam = makeCam(P.eye, P.t, P.fov, w, h);
    const { hy, sun, back } = horizonAndSun(cam, P, w, h, 776, 384);
    sko.globalCompositeOperation = 'source-over';
    sky2026(sko, hy, sun, back, v.T, w, h);
    o.drawImage(sky, 0, 0);
    // la mer : le ciel en miroir, puis les reflets de la scène, puis l'eau
    const S = buildScene(4, v, v.T, v.dog.x - 16, v.dog.x + 52);
    const hyc = Math.max(0, Math.min(h, hy));
    rfo.globalCompositeOperation = 'source-over'; rfo.globalAlpha = 1;
    rfo.fillStyle = css(SKYS[2][1]); rfo.fillRect(0, 0, w, h);
    rfo.save(); rfo.translate(0, 2 * hyc); rfo.scale(1, -1); rfo.drawImage(sky, 0, 0); rfo.restore();
    drawFaces(rfo, cam, S, shade26, { mirror: true, cam, o: rfo, seam: 0.8, fogOff: P.dist - 6.6 });
    // ondulation : bandes horizontales décalées
    for (let y = Math.floor(hyc); y < h; y += 6) {
      const k = (y - hyc) / (h - hyc + 1);
      const dx = Math.sin(y * 0.09 + v.T * pw(3.2)) * (2 + 10 * k) + Math.sin(y * 0.031 - v.T * pw(1.7)) * 4 * k;
      o.drawImage(refl, 0, y, w, 6, dx, y, w, 6);
    }
    const wg = o.createLinearGradient(0, hyc, 0, h);
    wg.addColorStop(0, 'rgba(60,30,90,.18)'); wg.addColorStop(0.35, 'rgba(34,18,70,.42)'); wg.addColorStop(1, 'rgba(16,8,40,.72)');
    o.fillStyle = wg; o.fillRect(0, hyc, w, h - hyc);
    // scintillement du soleil sur l'eau
    o.save(); o.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 160; i++) {
      const yy = hyc + Math.pow(hash(i + 900), 1.6) * (h - hyc);
      const k = (yy - hyc) / (h - hyc + 1);
      const spread = 40 + 340 * k;
      const xx = sun[0] + (hash(i + 950) - 0.5) * 2 * spread * (0.4 + hash(i + 990) * 0.6);
      const a = Math.max(0, Math.sin(v.T * pw(6 + hash(i) * 8) + i * 3.7)) * (0.9 - 0.5 * k);
      const len = 8 + 40 * k * hash(i + 1300);
      o.fillStyle = `rgba(255,${200 + 40 * hash(i + 3) | 0},150,${a})`; o.fillRect(xx - len / 2, yy, len, 1.5 + 2 * k);
    }
    o.restore();
    // la scène
    drawFaces(o, cam, S, shade26, { cam, o, seam: 0.8, fogOff: P.dist - 6.6 });
    particles(o, cam, v, v.T);
    // les yeux de Pixel brillent
    o.save(); o.globalCompositeOperation = 'lighter';
    const d = v.dog, s = (1 / 16) * 1.12;
    for (const z of [-2.75, 2.75]) {
      const q = toCam(cam, [d.x + 4.3 * s, d.y + 9.1 * s, z * s]);
      if (q[2] > 0.3) { const p = proj(cam, q), r = (0.09 * cam.F) / q[2]; o.globalAlpha = 0.55; o.drawImage(GLOW.cyan, p[0] - r, p[1] - r, 2 * r, 2 * r); }
    }
    o.restore();
    // halo général (bloom) et vignette
    smo.globalCompositeOperation = 'source-over'; smo.globalAlpha = 1; smo.filter = 'brightness(0.5) contrast(3)';
    smo.drawImage(out, 0, 0, 270, 480); smo.filter = 'blur(8px)'; smo.drawImage(small, 0, 0); smo.filter = 'none';
    o.save(); o.globalCompositeOperation = 'lighter'; o.globalAlpha = 0.26; o.drawImage(small, 0, 0, w, h); o.restore();
    const vg = o.createRadialGradient(540, 900, 520, 540, 960, 1250);
    vg.addColorStop(0, 'rgba(10,4,24,0)'); vg.addColorStop(1, 'rgba(10,4,24,.42)');
    o.fillStyle = vg; o.fillRect(0, 0, w, h);
    if (v.hud) hud2026(o, v);
  }
  function hud2026(o, v) {
    o.save();
    o.textAlign = 'center'; o.fillStyle = '#ffffff';
    o.shadowColor = 'rgba(30,6,40,.55)'; o.shadowBlur = 30;
    o.font = '300 150px Inter'; o.letterSpacing = '14px';
    o.fillText(v.year ?? '2026', 547, 392);
    o.shadowBlur = 14; o.shadowColor = 'rgba(40,10,40,.5)';
    o.font = '600 34px Inter'; o.letterSpacing = '12px'; o.fillStyle = 'rgba(255,236,220,.9)';
    o.fillText('TODAY', 546, 452);
    // os ramassés
    o.letterSpacing = '0px'; o.textAlign = 'left';
    o.translate(70, 292); o.fillStyle = 'rgba(255,248,236,.95)';
    o.beginPath(); o.roundRect(8, -6, 44, 12, 6); o.fill();
    for (const [x, y] of [[8, -7], [8, 7], [52, -7], [52, 7]]) { o.beginPath(); o.arc(x, y, 8, 0, Math.PI * 2); o.fill(); }
    o.font = '500 46px Inter'; o.fillText('×' + String(v.score).padStart(2, '0'), 70, 16);
    o.restore();
  }

  window.R3D = {
    draw(e, v, out, opts) { if (e === 3) era1996(v, out, opts); else era2026(v, out, opts); },
  };
})();
