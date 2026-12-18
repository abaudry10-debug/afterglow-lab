// Le monde du clip « YOUR GPU vs. 100,000 Christmas lights » : un village de montagne sous la neige, la nuit.
// Tout est construit ici, en code, au chargement (aucun fichier d'image ni de modèle) :
//   le relief (une vallée), ~250 maisons (murs, toits enneigés, cheminées), les lampadaires, le grand sapin de la place,
//   ~5 000 sapins de forêt, et EXACTEMENT 100 000 ampoules : guirlandes des toits, guirlandes « stalactites », sapins décorés,
//   guirlandes au-dessus de la rue, lampadaires, étoile du grand sapin.
// Les ampoules sont rangées dans l'ordre où elles s'allument (de la première, près de la caméra, vers le fond de la vallée).
// Lu par la page (window.WORLD) et par node (require) pour vérifier les comptes.
(function () {
  const TAU = Math.PI * 2;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // bruit de valeur 2D (le relief)
  function h2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vn(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy); const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; }
  function fbm(x, y, o = 5) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y); const nx = 1.6 * x + 1.2 * y + 3.1, ny = -1.2 * x + 1.6 * y + 1.7; x = nx; y = ny; a *= 0.5; } return s; }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---------- le relief : une vallée nord-sud, le village au fond ----------
  const SQ = [0, -82]; // la place et son grand sapin
  const cx = (z) => (z < -230 ? 70 * Math.sin((z + 230) / 260) : 0); // l'axe de la vallée
  function height(x, z) {
    const d = Math.abs(x - cx(z));
    let h = Math.pow(Math.max(d - 75, 0) / 100, 1.6) * 26;
    h += Math.pow(Math.max(z - 90, 0) / 100, 1.5) * 30 + Math.pow(Math.max(-z - 1350, 0) / 100, 1.3) * 12;
    h += (fbm(x * 0.0035, z * 0.0035) - 0.45) * 160 * ss(160, 600, d + Math.max(-z - 1300, 0));
    // les sommets autour de la vallée (arêtes)
    h += Math.pow(fbm(x * 0.0011 + 11, z * 0.0011 - 5, 4), 1.6) * 650 * ss(420, 1300, d + Math.max(-z - 1150, 0) * 0.8);
    h += (fbm(x * 0.03 + 7, z * 0.03) - 0.5) * 1.2 * ss(20, 60, Math.hypot(x, z + 60) * 0.25 + d);
    return h;
  }
  // la rue (neige tassée) : distance à l'axe de la rue, pour le shader
  const STREET = { z0: 30, z1: -240, half: 4.2 };

  // ---------- un maillage : position, normale, uv (mètres), matériau, graine ----------
  function Mesh() { this.v = []; this.i = []; }
  Mesh.prototype.vert = function (p, n, u, v, mat, seed) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, mat, seed); return this.v.length / 10 - 1; };
  Mesh.prototype.quad = function (a, b, c, d, mat, seed, uv) { // a b c d dans le sens trigo vu de l'extérieur
    const n = nrm(cross(sub(b, a), sub(d, a)));
    uv = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const k = [a, b, c, d].map((p, j) => this.vert(p, n, uv[j][0], uv[j][1], mat, seed));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  };
  Mesh.prototype.tri = function (a, b, c, mat, seed, uv) {
    const n = nrm(cross(sub(b, a), sub(c, a)));
    uv = uv || [[0, 0], [1, 0], [0.5, 1]];
    const k = [a, b, c].map((p, j) => this.vert(p, n, uv[j][0], uv[j][1], mat, seed));
    this.i.push(k[0], k[1], k[2]);
  };
  // une boîte orientée : centre, demi-tailles, axes x et z (unitaires, horizontaux)
  Mesh.prototype.box = function (c, hx, hy, hz, ex, ez, mat, seed, uvScale = 1) {
    const P = (sx, sy, sz) => [c[0] + ex[0] * sx * hx + ez[0] * sz * hz, c[1] + sy * hy, c[2] + ex[2] * sx * hx + ez[2] * sz * hz];
    const f = (a, b, cc, d, w, h) => this.quad(a, b, cc, d, mat, seed, [[0, 0], [w * uvScale, 0], [w * uvScale, h * uvScale], [0, h * uvScale]]);
    f(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), 2 * hx, 2 * hy);
    f(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), 2 * hx, 2 * hy);
    f(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), 2 * hz, 2 * hy);
    f(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), 2 * hz, 2 * hy);
    f(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), 2 * hx, 2 * hz);
  };
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  // matériaux (lus par le shader)
  const MAT = { SNOW: 0, PLASTER: 1, WOOD: 2, ROOF: 3, FASCIA: 4, STONE: 5, FIR: 6, TRUNK: 7, METAL: 8, LANTERN: 9, STAR: 10 };

  // ---------- les ampoules ----------
  const L = []; // { p, r, c, I, kind }
  const PAL = {
    multi: [[1.0, 0.10, 0.05], [0.10, 1.0, 0.22], [0.16, 0.32, 1.0], [1.0, 0.52, 0.06], [1.0, 0.85, 0.15]],
    warm: [[1.0, 0.62, 0.30]],
    cool: [[0.62, 0.78, 1.0], [0.62, 0.78, 1.0], [0.25, 0.45, 1.0]],
    gold: [[1.0, 0.70, 0.25], [1.0, 0.55, 0.15]],
    redgold: [[1.0, 0.12, 0.06], [1.0, 0.66, 0.22]],
  };
  function bulb(p, col, r = 2.6, I = 0.5, kind = 0) { L.push({ p, c: col, r, I, kind }); }
  // une guirlande le long d'une suite de points (polyligne), une ampoule tous les `step` mètres
  function string(pts, step, pal, r, I, off = 0) {
    let acc = off, k = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (acc < len) { const u = acc / len; bulb([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], pal[k++ % pal.length], r, I); acc += step; }
      acc -= len;
    }
  }
  // une chaînette entre deux points (la guirlande pend)
  function sag(a, b, s, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const u = i / n; o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - s * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]); } return o; }
  function hooks(a, b, every, s) { // une guirlande accrochée tous les `every` mètres
    const len = Math.hypot(b[0] - a[0], b[2] - a[2], b[1] - a[1]), n = Math.max(1, Math.round(len / every)), o = [];
    for (let i = 0; i < n; i++) { const p = sag(lerp3(a, b, i / n), lerp3(a, b, (i + 1) / n), s, 6); if (i) p.shift(); o.push(...p); }
    return o;
  }
  const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

  // ---------- les maisons ----------
  const ST = new Mesh(); // tout ce qui ne bouge pas : maisons, lampadaires, grand sapin
  const houses = [];
  function house(cxh, czh, yaw, w, d, hw, hr, style, seed) {
    const R = rng(seed * 7919 + 13);
    const ex = [Math.cos(yaw), 0, -Math.sin(yaw)], ez = [Math.sin(yaw), 0, Math.cos(yaw)];
    const at = (x, y, z) => [cxh + ex[0] * x + ez[0] * z, y, czh + ex[2] * x + ez[2] * z];
    let gmin = 1e9, gmax = -1e9;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const g = height(cxh + ex[0] * sx * w / 2 + ez[0] * sz * d / 2, czh + ex[2] * sx * w / 2 + ez[2] * sz * d / 2); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
    const y0 = gmin - 0.4, yT = gmax + hw, yR = yT + hr;
    const wallMat = R() < 0.55 ? MAT.WOOD : MAT.PLASTER;
    const hw2 = w / 2, hd2 = d / 2;
    // les murs (uv en mètres : u le long du mur, v la hauteur au-dessus du sol)
    const wall = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      ST.quad(at(x0, y0, z0), at(x1, y0, z1), at(x1, yT, z1), at(x0, yT, z0), wallMat, seed, [[0, y0 - gmax], [len, y0 - gmax], [len, yT - gmax], [0, yT - gmax]]);
    };
    wall(-hw2, hd2, hw2, hd2); wall(hw2, -hd2, -hw2, -hd2); wall(hw2, hd2, hw2, -hd2); wall(-hw2, -hd2, -hw2, hd2);
    // les pignons
    ST.tri(at(hw2, yT, hd2), at(hw2, yT, -hd2), at(hw2, yR, 0), wallMat, seed, [[0, hw], [d, hw], [hd2, hw + hr]]);
    ST.tri(at(-hw2, yT, -hd2), at(-hw2, yT, hd2), at(-hw2, yR, 0), wallMat, seed, [[0, hw], [d, hw], [hd2, hw + hr]]);
    // le toit : deux pans avec débord et épaisseur
    const ox = 0.5, oz = 0.7, th = 0.28, slope = hr / hd2;
    const eY = yT - oz * slope, X = hw2 + ox, Z = hd2 + oz;
    for (const s of [1, -1]) {
      const a = at(-X, eY, s * Z), b = at(X, eY, s * Z), c = at(X, yR, 0), dd = at(-X, yR, 0);
      const len = Math.hypot(Z, yR - eY);
      if (s > 0) ST.quad(a, b, c, dd, MAT.ROOF, seed, [[0, 0], [2 * X, 0], [2 * X, len], [0, len]]);
      else ST.quad(b, a, dd, c, MAT.ROOF, seed, [[0, 0], [2 * X, 0], [2 * X, len], [0, len]]);
      // dessous et tranche (bois sombre)
      const a2 = at(-X, eY - th, s * Z), b2 = at(X, eY - th, s * Z), c2 = at(X, yR - th, 0), d2 = at(-X, yR - th, 0);
      if (s > 0) ST.quad(b2, a2, d2, c2, MAT.FASCIA, seed); else ST.quad(a2, b2, c2, d2, MAT.FASCIA, seed);
      if (s > 0) ST.quad(a2, b2, b, a, MAT.FASCIA, seed, [[0, 0], [2 * X, 0], [2 * X, th], [0, th]]); else ST.quad(b2, a2, a, b, MAT.FASCIA, seed, [[0, 0], [2 * X, 0], [2 * X, th], [0, th]]);
      // tranches des pignons
      if (s > 0) { ST.quad(at(X, eY - th, Z), at(X, yR - th, 0), at(X, yR, 0), at(X, eY, Z), MAT.FASCIA, seed); ST.quad(at(-X, yR - th, 0), at(-X, eY - th, Z), at(-X, eY, Z), at(-X, yR, 0), MAT.FASCIA, seed); }
      else { ST.quad(at(X, yR - th, 0), at(X, eY - th, -Z), at(X, eY, -Z), at(X, yR, 0), MAT.FASCIA, seed); ST.quad(at(-X, eY - th, -Z), at(-X, yR - th, 0), at(-X, yR, 0), at(-X, eY, -Z), MAT.FASCIA, seed); }
    }
    // la cheminée
    const chx = (R() - 0.5) * w * 0.6, chz = (R() < 0.5 ? -1 : 1) * hd2 * 0.45;
    const chY = yR - Math.abs(chz) * slope;
    ST.box(at(chx, chY + 0.4, chz), 0.45, 1.6, 0.45, ex, ez, MAT.STONE, seed, 1);
    // les guirlandes
    const pal = style === 0 ? PAL.multi : style === 1 ? PAL.warm : style === 2 ? PAL.cool : style === 3 ? PAL.redgold : PAL.gold;
    const eaveY = eY - th - 0.05;
    for (const s of [1, -1]) {
      const a = at(-X, eaveY, s * (Z - 0.05)), b = at(X, eaveY, s * (Z - 0.05));
      if (style === 1 || style === 2) {
        // guirlande « stalactites » : un fil le long du débord, des brins qui pendent
        string(hooks(a, b, 1.5, 0.06), 0.30, pal, 2.4, 0.35);
        const n = Math.round(2 * X / 0.42);
        for (let i = 0; i <= n; i++) { const p = lerp3(a, b, i / n), len = 0.25 + 0.55 * Math.abs(Math.sin(i * 2.7 + seed)); string([p, [p[0], p[1] - len, p[2]]], 0.16, pal, 2.4, 0.28, 0.12); }
      } else string(hooks(a, b, 1.4, 0.10), 0.26, pal, 2.8, 0.55);
      // les rives du toit (pignons), sur les deux côtés
      for (const sx of [1, -1]) string([at(sx * (X - 0.05), eY - 0.02, s * (Z - 0.05)), at(sx * (X - 0.05), yR - 0.02, 0)], 0.26, pal, 2.4, 0.45);
    }
    // une guirlande autour de la porte / des fenêtres du rez-de-chaussée, côté rue (z+)
    if (R() < 0.7) { const yy = gmax + 2.45; string(hooks(at(-hw2 + 0.3, yy, hd2 + 0.08), at(hw2 - 0.3, yy, hd2 + 0.08), 1.0, 0.12), 0.24, pal, 2.2, 0.35); }
    houses.push({ x: cxh, z: czh, r: Math.hypot(w, d) / 2 + 1, yaw, y: gmax });
  }

  // ---------- les sapins ----------
  // un sapin de hauteur 1 : étages de cônes qui retombent ; LOD 0 détaillé, LOD 1 simplifié
  function firMesh(tiers, seg) {
    const M = new Mesh();
    const trunkR = 0.035, trunkH = 0.22;
    for (let k = 0; k < 6; k++) { // le tronc
      const a0 = (k / 6) * TAU, a1 = ((k + 1) / 6) * TAU;
      M.quad([Math.cos(a0) * trunkR, 0, Math.sin(a0) * trunkR], [Math.cos(a1) * trunkR, 0, Math.sin(a1) * trunkR], [Math.cos(a1) * trunkR, trunkH, Math.sin(a1) * trunkR], [Math.cos(a0) * trunkR, trunkH, Math.sin(a0) * trunkR], MAT.TRUNK, 0);
    }
    for (let t = 0; t < tiers; t++) {
      const u0 = t / tiers, yb = 0.12 + u0 * 0.78, rb = 0.36 * Math.pow(1 - u0, 0.9) + 0.03, top = yb + 0.30 * (1 - u0 * 0.5);
      const droop = 0.05 * (1 - u0 * 0.6);
      const ring = (y, r, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * TAU + t * 0.7, a1 = ((k + 1) / seg) * TAU + t * 0.7, am = (a0 + a1) / 2;
        // bord en dents : les pointes des branches
        const tip = ring(yb - droop, rb * 1.08, am), e0 = ring(yb - droop * 0.4, rb * 0.82, a0), e1 = ring(yb - droop * 0.4, rb * 0.82, a1);
        const mid0 = ring(yb + (top - yb) * 0.45, rb * 0.5, a0), mid1 = ring(yb + (top - yb) * 0.45, rb * 0.5, a1), apex = [0, top, 0];
        // dessus
        M.tri(e0, tip, mid0, MAT.FIR, t + 1, [[0, 0], [0.5, 0], [0, 0.5]]);
        M.tri(tip, e1, mid1, MAT.FIR, t + 1, [[0.5, 0], [1, 0], [1, 0.5]]);
        M.tri(mid0, tip, mid1, MAT.FIR, t + 1, [[0, 0.5], [0.5, 0], [1, 0.5]]);
        M.tri(mid0, mid1, apex, MAT.FIR, t + 1, [[0, 0.5], [1, 0.5], [0.5, 1]]);
        // dessous (sombre)
        M.tri(tip, e0, [0, yb + 0.02, 0], MAT.FIR, -(t + 1)); M.tri(e1, tip, [0, yb + 0.02, 0], MAT.FIR, -(t + 1));
      }
    }
    // normales lissées par position (le feuillage ne doit pas paraître en facettes) : on garde les normales de face ici,
    // le shader ajoute le détail des aiguilles
    return { verts: new Float32Array(M.v), idx: new Uint32Array(M.i) };
  }
  const FIR0 = firMesh(9, 22), FIR1 = firMesh(5, 9);

  const firs = []; // x, y, z, hauteur, rotation, graine
  function spiral(p, H, turns, step, pal, r, I) { // une guirlande en spirale autour d'un sapin de hauteur H posé en p
    const pts = [], n = Math.round(turns * 40);
    for (let i = 0; i <= n; i++) {
      const u = i / n, y = 0.18 + u * 0.80, rr = (0.36 * Math.pow(1 - (y - 0.12) / 0.78, 0.9) + 0.03) * 0.98 * H + 0.06;
      const a = u * turns * TAU;
      pts.push([p[0] + Math.cos(a) * rr, p[1] + y * H - 0.05 * H, p[2] + Math.sin(a) * rr]);
    }
    string(pts, step, pal, r, I);
  }
  function tooClose(x, z, r) { for (const h of houses) if (Math.hypot(h.x - x, h.z - z) < h.r + r) return true; return false; }

  // ---------- le village ----------
  const R = rng(20261224);
  // la rue principale : des maisons des deux côtés, pignon ou façade sur la rue
  let seed = 1;
  for (const side of [-1, 1]) {
    for (let z = 22; z > -62; z -= 10.5 + R() * 2.5) {
      const w = 7 + R() * 2.5, d = 7.5 + R() * 2, x = side * (STREET.half + 1.8 + d / 2 + R() * 1.2);
      house(x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, w, d, 4.2 + R() * 2.6, 2.8 + R() * 1.6, (seed * 3 + (side > 0 ? 1 : 0)) % 5, seed++);
    }
  }
  // la place : un anneau de maisons tournées vers le grand sapin
  for (let k = 0; k < 11; k++) {
    const a = -Math.PI / 2 + 0.42 + (k / 10) * (TAU - 0.84) + (R() - 0.5) * 0.08;
    const rad = 27 + R() * 3, x = SQ[0] + Math.cos(a) * rad, z = SQ[1] - Math.sin(a) * rad;
    if (z > -64) continue;
    const yaw = Math.atan2(SQ[0] - x, SQ[1] - z);
    house(x, z, yaw + Math.PI, 7.5 + R() * 2, 8 + R() * 2, 5 + R() * 2.5, 3 + R() * 1.5, k % 5, seed++);
  }
  // la rue continue vers le fond de la vallée
  for (const side of [-1, 1]) {
    for (let z = -116; z > -240; z -= 11 + R() * 4) {
      const w = 7 + R() * 2.5, d = 7.5 + R() * 2, x = side * (STREET.half + 2 + d / 2 + R() * 3);
      if (tooClose(x, z, 3)) continue;
      house(x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, w, d, 4 + R() * 2.5, 2.8 + R() * 1.5, Math.floor(R() * 5), seed++);
    }
  }
  // les chalets dispersés sur les pentes, jusqu'au fond de la vallée
  for (let tries = 0; tries < 4000 && houses.length < 270; tries++) {
    const z = 60 - Math.pow(R(), 0.8) * 1450, off = (R() - 0.5) * 2 * (60 + Math.pow(R(), 1.3) * 300), x = cx(z) + off;
    if (Math.abs(x) < 14 && z > -250) continue; // pas sur la rue
    if (Math.hypot(x - SQ[0], z - SQ[1]) < 40) continue;
    const g = height(x, z), gx = height(x + 4, z) - g, gz = height(x, z + 4) - g;
    if (Math.hypot(gx, gz) / 4 > 0.45) continue; // trop raide
    if (tooClose(x, z, 9)) continue;
    const yaw = Math.atan2(gx, gz) + (R() < 0.5 ? 0 : Math.PI / 2) + (R() - 0.5) * 0.3; // pignon face à la pente
    house(x, z, yaw, 6.5 + R() * 3, 7 + R() * 2.5, 4 + R() * 2.5, 2.6 + R() * 1.8, Math.floor(R() * 5), seed++);
  }
  const NH = houses.length;

  // les lampadaires le long de la rue (et autour de la place)
  const posts = [];
  for (let z = 26; z > -235; z -= 15) { if (z < -58 && z > -108) continue; const side = (Math.round(z / 15) % 2) ? 1 : -1; posts.push([side * (STREET.half + 0.6), z]); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; posts.push([SQ[0] + Math.cos(a) * 16, SQ[1] + Math.sin(a) * 16]); }
  for (const [x, z] of posts) {
    const g = height(x, z);
    for (let k = 0; k < 8; k++) { const a0 = (k / 8) * TAU, a1 = ((k + 1) / 8) * TAU, r = 0.07; ST.quad([x + Math.cos(a0) * r, g - 0.2, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, g - 0.2, z + Math.sin(a1) * r], [x + Math.cos(a1) * r, g + 3.5, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, g + 3.5, z + Math.sin(a0) * r], MAT.METAL, 3); }
    ST.box([x, g + 3.75, z], 0.2, 0.26, 0.2, [1, 0, 0], [0, 0, 1], MAT.LANTERN, 4);
    ST.box([x, g + 4.06, z], 0.28, 0.05, 0.28, [1, 0, 0], [0, 0, 1], MAT.METAL, 3);
    bulb([x, g + 3.75, z], [1.0, 0.66, 0.34], 16, 14.0, 1);
  }

  // les guirlandes au-dessus de la rue, d'une maison à l'autre
  for (let z = 18; z > -58; z -= 7) {
    const a = [-(STREET.half + 2.6), height(-STREET.half, z) + 5.6, z + 1.5], b = [STREET.half + 2.6, height(STREET.half, z) + 5.6, z - 1.5];
    string(sag(a, b, 0.9, 16), 0.24, Math.round(-z / 7) % 2 ? PAL.gold : PAL.multi, 2.6, 0.5);
  }

  // le grand sapin de la place (17 m), avec ses guirlandes et son étoile
  const BIG = { x: SQ[0], z: SQ[1], H: 17 };
  {
    const g = height(BIG.x, BIG.z) - 0.3, H = BIG.H, m = FIR0;
    const rot = 0.4;
    for (let k = 0; k < m.verts.length; k += 10) {
      const x = m.verts[k], y = m.verts[k + 1], z = m.verts[k + 2];
      const c = Math.cos(rot), s = Math.sin(rot);
      ST.v.push(BIG.x + (c * x - s * z) * H * 0.95, g + y * H, BIG.z + (s * x + c * z) * H * 0.95, c * m.verts[k + 3] - s * m.verts[k + 5], m.verts[k + 4], s * m.verts[k + 3] + c * m.verts[k + 5], m.verts[k + 6], m.verts[k + 7], m.verts[k + 8], m.verts[k + 9] === 0 ? 0 : m.verts[k + 9] + (m.verts[k + 9] > 0 ? 40 : -40));
    }
    const base = ST.v.length / 10 - m.verts.length / 10;
    for (const i of m.idx) ST.i.push(base + i);
    // l'étoile : une étoile à 5 branches en relief
    const sy = g + H * 0.995 + 0.6, sr = 0.95;
    const pt = (k, r) => { const a = Math.PI / 2 + (k * TAU) / 10; return [BIG.x + Math.cos(a) * r, sy + Math.sin(a) * r, BIG.z]; };
    for (let k = 0; k < 10; k++) {
      const r0 = k % 2 ? sr * 0.42 : sr, r1 = (k + 1) % 2 ? sr * 0.42 : sr;
      const a = pt(k, r0), b = pt(k + 1, r1), f = [BIG.x, sy, BIG.z + 0.22], bk = [BIG.x, sy, BIG.z - 0.22];
      ST.tri(a, b, f, MAT.STAR, 5); ST.tri(b, a, bk, MAT.STAR, 5);
    }
    bulb([BIG.x, sy, BIG.z + 0.3], [1.0, 0.78, 0.36], 14, 14.0, 2);
    // les guirlandes : une spirale multicolore et une spirale or, décalées
    spiral([BIG.x, g, BIG.z], H, 13, 0.16, PAL.multi, 1.9, 0.17);
    spiral([BIG.x + 0.001, g - 0.25, BIG.z], H, 11, 0.20, PAL.gold, 1.9, 0.14);
  }

  // les sapins : décorés près des maisons et le long de la rue, nus dans la forêt
  const RF = rng(77);
  const litFirs = [];
  for (let k = 0; k < NH; k++) { // 0 à 3 sapins décorés devant chaque maison
    const h = houses[k], n = Math.floor(RF() * 3.2);
    for (let j = 0; j < n; j++) {
      const a = RF() * TAU, rr = h.r + 2 + RF() * 5, x = h.x + Math.cos(a) * rr, z = h.z + Math.sin(a) * rr;
      if (Math.abs(x) < STREET.half + 1.5 && z > -250 && z < 40) continue;
      if (tooClose(x, z, 1.5)) continue;
      litFirs.push([x, z, 3 + RF() * 4]);
    }
  }
  for (const [x, z, H] of litFirs) {
    const y = height(x, z) - 0.1;
    firs.push(x, y, z, H, RF() * TAU, 1 + RF() * 1000);
    const pal = [PAL.multi, PAL.warm, PAL.cool, PAL.redgold, PAL.multi][Math.floor(RF() * 5)];
    spiral([x, y, z], H, 4 + H * 0.6, 0.18, pal, 1.7, 0.15);
  }
  const NLIT = litFirs.length;
  for (let tries = 0; tries < 60000 && firs.length / 6 < 5200 + NLIT; tries++) { // la forêt (sur les pentes, en bosquets)
    const z = 120 - RF() * 1650, x = cx(z) + (RF() - 0.5) * 2 * 700;
    const d = Math.abs(x - cx(z));
    const dens = ss(55, 120, d) * (0.35 + 0.65 * ss(0.45, 0.6, fbm(x * 0.008, z * 0.008, 3)));
    if (RF() > dens) continue;
    const g = height(x, z);
    if (g > 330) continue;
    if (tooClose(x, z, 2)) continue;
    firs.push(x, g - 0.2, z, 7 + RF() * 13, RF() * TAU, RF() * 1000);
  }

  // ---------- 100 000 ampoules, dans l'ordre d'allumage ----------
  // la première : sur la maison la plus proche de la caméra de départ (à gauche), au bord du toit
  const START = [-6.2, 4.6, 14.0];
  let first = 0, best = 1e9;
  L.forEach((b, i) => { const d = Math.hypot(b.p[0] - START[0], b.p[1] - START[1], b.p[2] - START[2]); if (d < best && b.kind === 0) { best = d; first = i; } });
  const O = L[first].p, RO = rng(5);
  L.forEach((b, i) => { b.key = i === first ? -1 : Math.hypot(b.p[0] - O[0], (b.p[1] - O[1]) * 0.5, b.p[2] - O[2]) * (1 + 0.06 * RO()); });
  L.sort((a, b) => a.key - b.key);
  const TOTAL = L.length, N = 100000;
  if (TOTAL < N) console.warn(`seulement ${TOTAL} ampoules`);
  const lights = L.slice(0, N);
  lights[0].I = 1.3; lights[0].r = 4.2; lights[0].c = [1.0, 0.55, 0.22]; // la première : un peu plus forte (elle est seule à l'écran)
  const LP = new Float32Array(N * 4), LC = new Float32Array(N * 4);
  lights.forEach((b, i) => { LP.set([b.p[0], b.p[1], b.p[2], b.r], i * 4); LC.set([b.c[0], b.c[1], b.c[2], b.I], i * 4); });
  const kinds = { bulbs: lights.filter((b) => b.kind === 0).length, posts: lights.filter((b) => b.kind === 1).length, star: lights.filter((b) => b.kind === 2).length };

  // ---------- le relief en maillage : grille plus fine près du village ----------
  function terrainMesh() {
    const NX = 360, NZ = 400, CX = 0, CZ = -40;
    const map = (i, n, k, a) => { const u = i - n / 2; return Math.sign(u) * (a * Math.abs(u) + k * Math.abs(u) ** 3); };
    const xs = [], zs = []; for (let i = 0; i <= NX; i++) xs.push(CX + map(i, NX, 3.6e-4, 0.45)); for (let j = 0; j <= NZ; j++) zs.push(CZ + map(j, NZ, 2.6e-4, 0.45));
    const v = new Float32Array((NX + 1) * (NZ + 1) * 6), idx = new Uint32Array(NX * NZ * 6);
    const H = new Float32Array((NX + 1) * (NZ + 1));
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) H[j * (NX + 1) + i] = height(xs[i], zs[j]);
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i, x = xs[i], z = zs[j];
      const e = 0.5; const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e);
      const n = nrm([nx, 2 * e, nz]);
      v.set([x, H[k], z, n[0], n[1], n[2]], k * 6);
    }
    let q = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.set([a, c, b, b, c, d], q); q += 6; }
    return { verts: v, idx, extent: [xs[0], zs[0], xs[NX], zs[NZ]] };
  }

  const WORLD = {
    height, cx, SQ, STREET, MAT, BIG, START: O, N, TOTAL, kinds, NH, NLIT, nFirs: firs.length / 6,
    LP, LC, terrainMesh, statics: { verts: new Float32Array(ST.v), idx: new Uint32Array(ST.i) }, FIR0, FIR1, firs: new Float32Array(firs), houses,
  };
  if (typeof module !== 'undefined') module.exports = WORLD; else window.WORLD = WORLD;
})();
