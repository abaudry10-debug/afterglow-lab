// Ce qui flotte et ce qui dépasse de l'eau, construit en code : la barque de Pixel (coque, bancs, rames, lanterne), Pixel en voxels,
// le phare sur son rocher, des îles au loin. (L'océan lui-même est une grille calculée par le moteur.)
// Sommet : position (3), normale (3), couleur (3), matériau (1) = 10 flottants.
// Deux groupes : la barque (bouge avec les vagues) et le décor (fixe).
(function () {
  const MAT = { HULL: 0, PLANK: 1, FUR: 2, EYE: 3, LAMP: 4, METAL: 5, WHITE: 6, RED: 7, ROCK: 8, BEACON: 9, GLASS: 10, FAR: 11, GRASS: 12, ROOF: 13 };
  let seed = 21; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function group() {
    const V = [], I = [];
    const vert = (p, n, c, m) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); return V.length / 10 - 1; };
    const tri = (a, b, c) => I.push(a, b, c);
    function quad(a, b, c, d, col, m, nf) { const n = nf ?? norm(cross(sub(b, a), sub(d, a))); const ia = vert(a, n, col, m), ib = vert(b, n, col, m), ic = vert(c, n, col, m), id = vert(d, n, col, m); tri(ia, ib, ic); tri(ia, ic, id); }
    function box(x0, y0, z0, x1, y1, z1, col, m, xf = (p) => p) {
      const P = (x, y, z) => xf([x, y, z]);
      const f = (a, b, c, d) => quad(P(...a), P(...b), P(...c), P(...d), col, m);
      f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
      f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    }
    // surface de révolution / tronc de cône le long de y, avec profil r(t) et couleur par anneau
    function lathe(cx, cz, y0, y1, rf, seg, rings, colf, m, wob) {
      const base = V.length / 10;
      for (let j = 0; j <= rings; j++) {
        const t = j / rings, y = y0 + (y1 - y0) * t, r = rf(t), dr = (rf(Math.min(1, t + 0.01)) - rf(Math.max(0, t - 0.01))) / (0.02 * (y1 - y0));
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2, rr = r * (wob ? wob(a, t) : 1);
          vert([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr], norm([Math.cos(a), -dr, Math.sin(a)]), colf(t, a), m(t));
        }
      }
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i; tri(a, a + seg + 1, a + 1); tri(a + 1, a + seg + 1, a + seg + 2); }
    }
    return { V, I, vert, tri, quad, box, lathe };
  }

  // ---------- la barque (repère local : x = travers, z = longueur, y = haut ; la flottaison à y = 0) ----------
  const B = group();
  const L = 1.75, BEAM = 0.66, DEP = 0.5;
  const ST = 28, SEC = 18;
  const halfW = (u) => BEAM * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.55) * (u > 0 ? 1 - 0.25 * u : 1);
  const sheer = (u) => 0.42 + 0.16 * u * u;
  const hullP = (u, v) => { // v de 0 (plat-bord bâbord) à 1 (plat-bord tribord) en passant par la quille
    const w = halfW(u), phi = Math.PI * v; const x = -Math.cos(phi) * w;
    const y = sheer(u) - Math.sin(phi) * (DEP + sheer(u) - 0.12) * Math.pow(Math.max(0.05, 1 - Math.abs(u) * 0.6), 0.5);
    return [x, y, u * L];
  };
  {
    const base = B.V.length / 10;
    const grid = [];
    for (let s = 0; s <= ST; s++) for (let k = 0; k <= SEC; k++) grid.push(hullP(-1 + (2 * s) / ST, k / SEC));
    const at = (s, k) => grid[s * (SEC + 1) + k];
    for (let s = 0; s <= ST; s++) for (let k = 0; k <= SEC; k++) {
      const p = at(s, k), a = at(Math.min(ST, s + 1), k), b = at(Math.max(0, s - 1), k), c = at(s, Math.min(SEC, k + 1)), d = at(s, Math.max(0, k - 1));
      const n = norm(cross(sub(c, d), sub(a, b)));
      // des bordages : bandes de couleur le long de la coque, plus une bande peinte sous le plat-bord
      const plank = Math.floor(k / 2) % 2 ? 0.92 : 1.0, stripe = k <= 1 || k >= SEC - 1;
      const col = stripe ? [0.08, 0.16, 0.30] : [0.55 * plank, 0.36 * plank, 0.22 * plank];
      B.vert(p, n, col, MAT.HULL);
    }
    for (let s = 0; s < ST; s++) for (let k = 0; k < SEC; k++) { const a = base + s * (SEC + 1) + k; B.tri(a, a + 1, a + SEC + 1); B.tri(a + 1, a + SEC + 2, a + SEC + 1); }
  }
  // le plat-bord (une baguette tout autour), les bancs, le tableau arrière
  const rim = [];
  for (let s = 0; s <= ST; s++) { const u = -1 + (2 * s) / ST; rim.push([hullP(u, 0), hullP(u, 1)]); }
  for (let s = 0; s < ST; s++) for (const side of [0, 1]) {
    const a = rim[s][side], b = rim[s + 1][side], o = side ? 0.035 : -0.035;
    B.box(Math.min(a[0], b[0]) + o - 0.03, a[1] - 0.02, a[2], Math.max(a[0], b[0]) + o + 0.03, Math.max(a[1], b[1]) + 0.035, b[2], [0.30, 0.18, 0.10], MAT.PLANK);
  }
  for (const [z, w] of [[-0.95, 0.5], [0.05, 0.6], [0.95, 0.5]]) B.box(-w, 0.18, z - 0.13, w, 0.23, z + 0.13, [0.62, 0.44, 0.27], MAT.PLANK);
  // les rames, posées en travers
  for (const s of [-1, 1]) { const c = Math.cos(0.18), sn = Math.sin(0.18) * s; B.box(-0.025, -0.02, -1.3, 0.025, 0.02, 1.2, [0.62, 0.45, 0.28], MAT.PLANK, (p) => [s * 0.42 + p[0] * c + p[2] * sn, 0.36 + p[1] + p[2] * 0.08, p[2] * c - p[0] * sn + 0.2]); }
  // la lanterne, au bout d'une perche à l'arrière
  B.box(-0.025, 0.1, -1.45, 0.025, 1.55, -1.40, [0.25, 0.17, 0.1], MAT.PLANK);
  B.box(-0.025, 1.5, -1.45, 0.025, 1.55, -1.15, [0.25, 0.17, 0.1], MAT.PLANK);
  B.box(-0.085, 1.22, -1.24, 0.085, 1.44, -1.08, [1, 1, 1], MAT.LAMP);
  B.box(-0.1, 1.44, -1.26, 0.1, 1.48, -1.06, [0.15, 0.12, 0.1], MAT.METAL);
  B.box(-0.1, 1.18, -1.26, 0.1, 1.22, -1.06, [0.15, 0.12, 0.1], MAT.METAL);
  const LANTERN = [0, 1.33, -1.16];
  // Pixel, en voxels (son vrai sprite 16 × 16), assis sur le banc du milieu, tourné vers le soleil
  {
    const D = window.PIXEL_DOG, hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
    const vs = 0.05, heading = -1.95;
    const xf = (p) => [p[0] * Math.cos(heading) - p[2] * Math.sin(heading), 0.23 + p[1], 0.05 + p[0] * Math.sin(heading) + p[2] * Math.cos(heading)];
    D.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const col = hex(ch === 'a' ? '#2a2d3a' : D.pal[ch]);
      const y = (13 - r) * vs, x = (c - 8) * vs;
      let d = 3; if (r >= 7 && r <= 11) d = 4; if (r >= 12) d = 1.5; if (r <= 1) d = 0.7;
      if (r >= 12) { for (const zz of [-2.4, 1.4]) B.box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, MAT.FUR, xf); return; }
      if (ch === 'f') for (const zz of [-d - 0.15, d - 0.85]) B.box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, MAT.EYE, xf);
      B.box(x, y, -d * vs, x + vs, y + vs, d * vs, col, MAT.FUR, xf);
    }));
  }

  // ---------- le décor : le phare sur son rocher, des îles au loin ----------
  const E = group();
  const LH = { x: -36, z: -175 };
  // le rocher : un cône bosselé qui plonge sous l'eau
  E.lathe(LH.x, LH.z, -6, 7.5, (t) => 8.5 + 11 * Math.pow(1 - t, 2.6) + (t > 0.93 ? -2.5 * (t - 0.93) / 0.07 : 0), 48, 18, (t) => (t > 0.9 ? [0.22, 0.28, 0.12] : [0.17 + 0.06 * rnd(), 0.14, 0.13]), (t) => (t > 0.9 ? MAT.GRASS : MAT.ROCK), (a, t) => 0.82 + 0.3 * Math.abs(Math.sin(a * 3 + t * 4)) * (1 - t * 0.5) + 0.1 * Math.sin(a * 13 + t * 17) + 0.06 * Math.sin(a * 29 - t * 23));
  // la tour, peinte en bandes rouges et blanches
  const TB = 7.2, TH = 20;
  E.lathe(LH.x, LH.z, TB, TB + TH, (t) => 2.9 - 1.0 * t, 32, 20, (t) => (Math.floor(t * 5) % 2 ? [0.62, 0.08, 0.07] : [0.93, 0.92, 0.88]), (t) => (Math.floor(t * 5) % 2 ? MAT.RED : MAT.WHITE));
  // la galerie, la lanterne vitrée, le toit
  const GY = TB + TH;
  E.lathe(LH.x, LH.z, GY, GY + 0.35, () => 2.6, 32, 1, () => [0.12, 0.12, 0.13], () => MAT.METAL);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; E.box(-0.04, 0, -0.04, 0.04, 1.0, 0.04, [0.1, 0.1, 0.1], MAT.METAL, (p) => [LH.x + Math.cos(a) * 2.5 + p[0], GY + 0.35 + p[1], LH.z + Math.sin(a) * 2.5 + p[2]]); }
  E.lathe(LH.x, LH.z, GY + 1.3, GY + 1.4, () => 2.55, 32, 1, () => [0.1, 0.1, 0.1], () => MAT.METAL);
  E.lathe(LH.x, LH.z, GY + 0.35, GY + 2.9, () => 1.45, 24, 1, () => [1, 1, 1], () => MAT.GLASS);
  E.lathe(LH.x, LH.z, GY + 0.6, GY + 2.5, () => 0.6, 16, 1, () => [1, 1, 1], () => MAT.BEACON);
  E.lathe(LH.x, LH.z, GY + 2.9, GY + 4.4, (t) => 1.75 * (1 - t) + 0.12, 24, 4, () => [0.20, 0.06, 0.05], () => MAT.ROOF);
  // la maison du gardien
  E.box(LH.x + 3, TB - 0.5, LH.z - 2, LH.x + 9, TB + 3.2, LH.z + 3, [0.9, 0.88, 0.82], MAT.WHITE);
  E.quad([LH.x + 2.6, TB + 3.2, LH.z + 3.4], [LH.x + 9.4, TB + 3.2, LH.z + 3.4], [LH.x + 9.4, TB + 5.0, LH.z + 0.5], [LH.x + 2.6, TB + 5.0, LH.z + 0.5], [0.45, 0.12, 0.08], MAT.ROOF);
  E.quad([LH.x + 9.4, TB + 3.2, LH.z - 2.4], [LH.x + 2.6, TB + 3.2, LH.z - 2.4], [LH.x + 2.6, TB + 5.0, LH.z + 0.5], [LH.x + 9.4, TB + 5.0, LH.z + 0.5], [0.45, 0.12, 0.08], MAT.ROOF);
  const BEACON = [LH.x, GY + 1.55, LH.z];
  // des îles et des caps au loin (silhouettes bleutées)
  function isle(cx, cz, r, h, n) {
    E.lathe(cx, cz, -4, h, (t) => r * Math.pow(1 - t, 0.9) + r * 0.03, n, 6, () => [0.3, 0.28, 0.3], () => MAT.FAR, (a, t) => 0.7 + 0.5 * Math.abs(Math.sin(a * 2 + cx)) + 0.2 * Math.sin(a * 7 + t * 4 + cz));
  }
  isle(-420, -1300, 260, 70, 28); isle(-760, -1900, 380, 120, 28); isle(520, -1700, 300, 55, 28); isle(900, -2400, 520, 140, 28); isle(160, -2600, 200, 30, 20);

  window.SCENE = {
    MAT,
    boat: { verts: new Float32Array(B.V), idx: new Uint32Array(B.I), lantern: LANTERN, length: L * 2 },
    env: { verts: new Float32Array(E.V), idx: new Uint32Array(E.I) },
    beacon: BEACON, lighthouse: LH,
    BOAT: { x: 2.4, z: 0, yaw: 0.62 },
  };
})();
