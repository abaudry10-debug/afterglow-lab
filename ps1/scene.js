// La scène du clip « Why did PS1 games look like THIS? », construite en code au chargement : aucun fichier 3D, aucune image.
// Une cour de temple au bord d'une falaise, au coucher du soleil : sol en damier de marbre, colonnes, un grand arc
// par lequel entre le soleil, deux braseros, deux bannières, des cyprès, la mer, des îles. Pixel (le chien de Vesper) au milieu.
// Le même maillage sert aux deux rendus (PS1 et moderne) : seul le moteur change.
// Sommet : position (3), normale (3), uv (2), couleur (3), matériau (1), occlusion (1) = 13 flottants.
(function () {
  const MAT = { FLOOR: 0, BRICK: 1, COLUMN: 2, TRIM: 3, BANNER: 4, BRONZE: 5, FLAME: 6, LEAF: 7, BARK: 8, ROCK: 9, WATER: 10, FUR: 11, SKY: 12, CLAY: 13, GLOW: 14 };
  const V = [], I = [];
  const TRI = []; // par triangle : groupe de tri (0 = ciel, toujours derrière ; 1 = le reste)
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const W = [1, 1, 1];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // occlusion ambiante approchée : coins sol/murs, pieds des colonnes, sous les corniches
  function aoAt(p, n) {
    let o = 1;
    const [x, y, z] = p;
    if (n[1] > 0.5 && y < 0.05) { // le sol
      o *= 0.55 + 0.45 * clamp((-11.4 - z) * -0.45); // pied du grand mur
      for (const cz of COLS) for (const cx of [-3.6, 3.6]) { const d = Math.hypot(x - cx, z - cz); o *= 0.6 + 0.4 * clamp((d - 0.4) / 1.1); }
      o *= 0.7 + 0.3 * clamp((4.6 - Math.abs(x)) / 0.9);
      const dd = Math.hypot(x - DOG.x, (z - DOG.z) * 1.6); o *= 0.65 + 0.35 * clamp((dd - 0.25) / 0.6);
    } else if (y < 1.2 && Math.abs(n[1]) < 0.5) o *= 0.62 + 0.38 * clamp(y / 1.2); // bas des murs et des colonnes
    return o;
  }
  function vert(p, n, uv, c, m, ao) { V.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], c[0], c[1], c[2], m, ao ?? aoAt(p, n)); return V.length / 13 - 1; }
  function tri(a, b, c, g = 1) { I.push(a, b, c); TRI.push(g); }
  // un quadrilatère plan (a b c d dans le sens trigo vu de devant), uv donnés
  function quad(a, b, c, d, uva, uvb, uvc, uvd, col, m, xf, nf) {
    if (xf) { a = xf(a); b = xf(b); c = xf(c); d = xf(d); }
    const n = nf ?? norm(cross(sub(b, a), sub(d, a)));
    const ia = vert(a, n, uva, col, m), ib = vert(b, n, uvb, col, m), ic = vert(c, n, uvc, col, m), id = vert(d, n, uvd, col, m);
    tri(ia, ib, ic); tri(ia, ic, id);
  }
  // une boîte alignée ; uv en mètres × s, chaque face projetée sur son plan
  function box(x0, y0, z0, x1, y1, z1, col, m, s = 1, xf, skip = {}) {
    const P = (x, y, z) => [x, y, z];
    if (!skip.pz) quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), [x0 * s, y0 * s], [x1 * s, y0 * s], [x1 * s, y1 * s], [x0 * s, y1 * s], col, m, xf);
    if (!skip.nz) quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), [-x1 * s, y0 * s], [-x0 * s, y0 * s], [-x0 * s, y1 * s], [-x1 * s, y1 * s], col, m, xf);
    if (!skip.px) quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), [-z1 * s, y0 * s], [-z0 * s, y0 * s], [-z0 * s, y1 * s], [-z1 * s, y1 * s], col, m, xf);
    if (!skip.nx) quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), [z0 * s, y0 * s], [z1 * s, y0 * s], [z1 * s, y1 * s], [z0 * s, y1 * s], col, m, xf);
    if (!skip.py) quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), [x0 * s, -z1 * s], [x1 * s, -z1 * s], [x1 * s, -z0 * s], [x0 * s, -z0 * s], col, m, xf);
    if (!skip.ny) quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), [x0 * s, z0 * s], [x1 * s, z0 * s], [x1 * s, z1 * s], [x0 * s, z1 * s], col, m, xf);
  }
  // un cylindre (ou tronc de cône) vertical, normales lisses ; u fait le tour (0..uRep), v en mètres
  function cyl(cx, cz, y0, y1, r0, r1, seg, col, m, uRep = 1, vs = 1, rings = 1, wob) {
    const base = V.length / 13;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, y = y0 + (y1 - y0) * t;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, r = (r0 + (r1 - r0) * t) * (wob ? wob(a, t) : 1);
        const n = norm([Math.cos(a), (r0 - r1) / (y1 - y0), Math.sin(a)]);
        vert([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r], n, [(i / seg) * uRep, y * vs], col, m);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
      tri(a, c, b); tri(b, c, d);
    }
  }

  // ---------- 1. le sol : de grandes dalles de 4 m (2 triangles chacune, comme sur PS1), texture 4 × 4 carreaux ----------
  const COLS = [4.5, 0, -4.5, -9];
  const DOG = { x: 0.15, z: 0.6 };
  for (let x = -8; x < 8; x += 4) for (let z = -12; z < 8; z += 4) {
    quad([x, 0, z + 4], [x + 4, 0, z + 4], [x + 4, 0, z], [x, 0, z], [x / 4, -(z + 4) / 4], [(x + 4) / 4, -(z + 4) / 4], [(x + 4) / 4, -z / 4], [x / 4, -z / 4], W, MAT.FLOOR);
  }
  // la terrasse derrière l'arc
  for (let x = -12; x < 12; x += 4) for (let z = -24; z < -12; z += 4) {
    quad([x, 0, z + 4], [x + 4, 0, z + 4], [x + 4, 0, z], [x, 0, z], [x / 4, -(z + 4) / 4], [(x + 4) / 4, -(z + 4) / 4], [(x + 4) / 4, -z / 4], [x / 4, -z / 4], W, MAT.FLOOR);
  }

  // ---------- 2. le grand mur et son arc (z = -12) ----------
  const WZ0 = -12.6, WZ1 = -11.4, AR = 2.3, SPR = 4.6, WH = 9.2;
  // piliers de part et d'autre de l'ouverture, faits de grands pans (comme un mur de jeu PS1)
  for (const [a, b] of [[-9, -AR], [AR, 9]]) box(a, 0, WZ0, b, SPR, WZ1, W, MAT.BRICK, 0.5, null, { ny: 1, nz: 1 });
  // le dessus de l'arc : des voussoirs (blocs en coin) autour d'un demi-cercle
  const NV = 13;
  for (let k = 0; k < NV; k++) {
    const a0 = Math.PI - (k / NV) * Math.PI, a1 = Math.PI - ((k + 1) / NV) * Math.PI;
    const R0 = AR, R1 = AR + 0.75;
    const p = (a, r, z) => [Math.cos(a) * r, SPR + Math.sin(a) * r, z];
    const c = k % 2 ? [0.93, 0.9, 0.86] : [1, 0.97, 0.92];
    // intrados (dessous), face avant, face arrière
    const am = (a0 + a1) / 2;
    quad(p(a0, R0, WZ1), p(a1, R0, WZ1), p(a1, R0, WZ0), p(a0, R0, WZ0), [0, 0], [0.6, 0], [0.6, 0.6], [0, 0.6], c, MAT.TRIM, null, [-Math.cos(am), -Math.sin(am), 0]);
    quad(p(a0, R0, WZ1 + 0.06), p(a0, R1, WZ1 + 0.06), p(a1, R1, WZ1 + 0.06), p(a1, R0, WZ1 + 0.06), [0, 0], [0, 0.4], [0.5, 0.4], [0.5, 0], c, MAT.TRIM, null, [0, 0, 1]);
    quad(p(a1, R0, WZ0), p(a1, R1, WZ0), p(a0, R1, WZ0), p(a0, R0, WZ0), [0, 0], [0, 0.4], [0.5, 0.4], [0.5, 0], c, MAT.TRIM, null, [0, 0, -1]);
  }
  // le mur autour de l'arc : des bandes entre le demi-cercle extérieur et le haut du mur
  {
    const N = 16;
    for (let k = 0; k < N; k++) {
      const a0 = Math.PI - (k / N) * Math.PI, a1 = Math.PI - ((k + 1) / N) * Math.PI;
      const R = AR + 0.75;
      for (const [z, front] of [[WZ1, true], [WZ0, false]]) {
        const b0 = [Math.cos(a0) * R, SPR + Math.sin(a0) * R, z], b1 = [Math.cos(a1) * R, SPR + Math.sin(a1) * R, z];
        const t0 = [Math.cos(a0) * R * 1.0, WH, z], t1 = [Math.cos(a1) * R, WH, z];
        // de chaque côté, des bandes verticales jusqu'au haut du mur
        if (front) quad(b0, b1, t1, t0, [b0[0] * 0.5, b0[1] * 0.5], [b1[0] * 0.5, b1[1] * 0.5], [t1[0] * 0.5, WH * 0.5], [t0[0] * 0.5, WH * 0.5], W, MAT.BRICK, null, [0, 0, 1]);
        else quad(b1, b0, t0, t1, [-b1[0] * 0.5, b1[1] * 0.5], [-b0[0] * 0.5, b0[1] * 0.5], [-t0[0] * 0.5, WH * 0.5], [-t1[0] * 0.5, WH * 0.5], W, MAT.BRICK, null, [0, 0, -1]);
      }
    }
    // le haut du mur au-dessus des piliers et les côtés de l'arc
    for (const [a, b] of [[-9, -AR - 0.75], [AR + 0.75, 9]]) box(a, SPR, WZ0, b, WH, WZ1, W, MAT.BRICK, 0.5, null, { ny: 1, nz: 0 });
    box(-AR - 0.75, SPR, WZ0, -AR, SPR + 0.001, WZ1, W, MAT.BRICK, 0.5, null, { pz: 1, nz: 1, px: 1, nx: 1, ny: 1 });
    // le dessus du mur entre les deux
    quad([-AR - 0.75, WH, WZ1], [AR + 0.75, WH, WZ1], [AR + 0.75, WH, WZ0], [-AR - 0.75, WH, WZ0], [0, 0], [1, 0], [1, 1], [0, 1], W, MAT.BRICK);
  }
  // corniche et frise en haut du mur
  box(-9.2, WH, WZ0 - 0.25, 9.2, WH + 0.45, WZ1 + 0.3, W, MAT.TRIM, 0.6);
  box(-9.4, WH + 0.45, WZ0 - 0.35, 9.4, WH + 0.7, WZ1 + 0.42, W, MAT.TRIM, 0.6);
  // les impostes de l'arc et un socle le long du mur
  for (const s of [-1, 1]) box(s > 0 ? AR : -AR - 1.05, SPR - 0.3, WZ0 - 0.15, s > 0 ? AR + 1.05 : -AR, SPR, WZ1 + 0.15, W, MAT.TRIM, 0.8);
  box(-9, 0, WZ1, -AR, 0.45, WZ1 + 0.3, W, MAT.TRIM, 0.8); box(AR, 0, WZ1, 9, 0.45, WZ1 + 0.3, W, MAT.TRIM, 0.8);

  // ---------- 3. les colonnes (deux rangées) et leur entablement ----------
  for (const cx of [-3.6, 3.6]) {
    for (const cz of COLS) {
      box(cx - 0.55, 0, cz - 0.55, cx + 0.55, 0.32, cz + 0.55, W, MAT.TRIM, 0.9);
      cyl(cx, cz, 0.32, 0.5, 0.48, 0.44, 14, W, MAT.TRIM, 3, 1, 1);
      cyl(cx, cz, 0.5, 5.25, 0.39, 0.34, 14, W, MAT.COLUMN, 1, 0.3, 3);
      cyl(cx, cz, 5.25, 5.5, 0.36, 0.5, 14, W, MAT.TRIM, 3, 1, 1);
      box(cx - 0.58, 5.5, cz - 0.58, cx + 0.58, 5.78, cz + 0.58, W, MAT.TRIM, 0.9);
    }
    box(cx - 0.62, 5.78, -11.4, cx + 0.62, 6.6, 7.5, W, MAT.TRIM, 0.6);
    box(cx - 0.75, 6.6, -11.4, cx + 0.75, 6.9, 7.7, W, MAT.TRIM, 0.6);
  }

  // ---------- 3 bis. le mur de gauche, percé de hautes fenêtres : le soleil entre par là ----------
  {
    const X0 = -5.9, X1 = -5.1, Z0 = -11.4, Z1 = 9, Y0 = 1.1, Y1 = 5.0, TOP = 9.2;
    const WIN = [6.6, 2.25, -2.25, -6.75], HW = 0.85;
    // allège (sous les fenêtres) et le haut du mur : deux grands pans
    box(X0, 0, Z0, X1, Y0, Z1, W, MAT.BRICK, 0.5, null, { ny: 1 });
    box(X0, Y1, Z0, X1, TOP, Z1, W, MAT.BRICK, 0.5, null, {});
    // les trumeaux entre les fenêtres
    const edges = [Z0]; for (const z of WIN.slice().reverse()) edges.push(z - HW, z + HW); edges.push(Z1);
    for (let i = 0; i < edges.length; i += 2) box(X0, Y0, edges[i], X1, Y1, edges[i + 1], W, MAT.BRICK, 0.5, null, { ny: 1, py: 1 });
    // appuis et linteaux en pierre claire
    for (const z of WIN) {
      box(X0 - 0.08, Y0 - 0.12, z - HW - 0.1, X1 + 0.12, Y0, z + HW + 0.1, W, MAT.TRIM, 0.8);
      box(X0 - 0.08, Y1, z - HW - 0.15, X1 + 0.12, Y1 + 0.35, z + HW + 0.15, W, MAT.TRIM, 0.8);
    }
    box(X0 - 0.1, TOP, Z0, X1 + 0.25, TOP + 0.4, Z1, W, MAT.TRIM, 0.6);
  }

  // ---------- 4. les braseros et les bannières ----------
  const FIRES = [];
  for (const s of [-1, 1]) {
    const x = s * 3.15, z = -10.3;
    box(x - 0.35, 0, z - 0.35, x + 0.35, 1.1, z + 0.35, W, MAT.TRIM, 1);
    cyl(x, z, 1.1, 1.25, 0.14, 0.2, 10, W, MAT.BRONZE, 2, 1, 1);
    cyl(x, z, 1.25, 1.62, 0.2, 0.55, 12, W, MAT.BRONZE, 3, 1, 2, (a, t) => 1 - 0.25 * (1 - t) * (1 - t));
    // la flamme : trois plans croisés (un sprite en volume, comme dans les jeux d'alors)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI, dx = Math.cos(a) * 0.42, dz = Math.sin(a) * 0.42;
      quad([x - dx, 1.5, z - dz], [x + dx, 1.5, z + dz], [x + dx, 2.55, z + dz], [x - dx, 2.55, z - dz], [0, 0], [1, 0], [1, 1], [0, 1], W, MAT.FLAME);
    }
    FIRES.push([x, 2.0, z]);
    // la bannière, pendue au mur, juste devant (5 cm) : de grands triangles, comme le mur derrière
    const bx = s * 5.6, bz = WZ1 + 0.05;
    const top = 8.4, bot = 3.4, hw = 0.85;
    quad([bx - hw, bot + 0.5, bz], [bx, bot, bz], [bx, top, bz], [bx - hw, top, bz], [0, 0.1], [0.5, 0], [0.5, 1], [0, 1], W, MAT.BANNER);
    quad([bx, bot, bz], [bx + hw, bot + 0.5, bz], [bx + hw, top, bz], [bx, top, bz], [0.5, 0], [1, 0.1], [1, 1], [0.5, 1], W, MAT.BANNER);
    box(bx - hw - 0.15, top, bz, bx + hw + 0.15, top + 0.12, bz + 0.12, W, MAT.BRONZE, 1);
  }

  // ---------- 5. la balustrade, les cyprès, les pots ----------
  const BZ = -23.2;
  box(-12, 0, BZ - 0.3, 12, 0.25, BZ + 0.3, W, MAT.TRIM, 0.8);
  box(-12, 1.05, BZ - 0.32, 12, 1.25, BZ + 0.32, W, MAT.TRIM, 0.8);
  for (let x = -11.6; x <= 11.6; x += 0.62) cyl(x, BZ, 0.25, 1.05, 0.1, 0.1, 6, W, MAT.TRIM, 1, 1, 1, (a, t) => 1 + 0.6 * Math.sin(t * Math.PI));
  function cypress(x, z, h, r) {
    cyl(x, z, 0, 1.2, 0.18, 0.14, 6, W, MAT.BARK, 1, 1, 1);
    // un fuseau de feuillage, ondulé
    cyl(x, z, 0.8, h, r, 0.05, 10, W, MAT.LEAF, 2, 0.5, 8, (a, t) => Math.sin(Math.PI * Math.pow(t, 0.62)) * (0.86 + 0.14 * Math.sin(a * 3 + t * 17 + x)));
  }
  cypress(-4.6, -17.5, 11.5, 1.25); cypress(4.9, -19.5, 13, 1.35); cypress(-8.5, -21, 10, 1.1); cypress(8.8, -16.5, 9, 1.05);
  // des urnes en terre cuite au pied des colonnes
  for (const [x, z] of [[-2.7, 4.6], [2.75, -4.4], [-2.75, -8.9]]) {
    cyl(x, z, 0, 0.75, 0.22, 0.34, 12, W, MAT.CLAY, 2, 1, 4, (a, t) => 1 + 0.55 * Math.sin(t * Math.PI) - 0.25 * t * t);
    cyl(x, z, 0.75, 0.9, 0.3, 0.36, 12, W, MAT.CLAY, 2, 1, 1);
    // des feuilles qui débordent
    cyl(x, z, 0.85, 1.6, 0.42, 0.05, 8, W, MAT.LEAF, 2, 0.8, 3, (a, t) => Math.sin(Math.PI * Math.pow(t, 0.4)) * 1.2);
  }

  // ---------- 6. au loin : la mer, des îles, des falaises ----------
  const SEA = -38;
  quad([-1400, SEA, 100], [1400, SEA, 100], [1400, SEA, -2600], [-1400, SEA, -2600], [-140, 10], [140, 10], [140, -260], [-140, -260], W, MAT.WATER);
  // la falaise sous la terrasse
  for (let x = -40; x < 40; x += 8) {
    const j = (k) => 2.5 * Math.sin(k * 1.7 + x * 0.3);
    quad([x, SEA, BZ - 14 + j(1)], [x + 8, SEA, BZ - 14 + j(2)], [x + 8, 0, BZ - 0.5], [x, 0, BZ - 0.5], [x / 8, SEA / 8], [x / 8 + 1, SEA / 8], [x / 8 + 1, 0], [x / 8, 0], W, MAT.ROCK);
  }
  function island(cx, cz, r, h, n) {
    const base = V.length / 13, ring = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, rr = r * (0.75 + 0.4 * rnd());
      ring.push(vert([cx + Math.cos(a) * rr, SEA - 1, cz + Math.sin(a) * rr * 0.5], norm([Math.cos(a), 0.3, Math.sin(a)]), [i / 2, 0], W, MAT.ROCK, 1));
    }
    const mid = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, rr = r * 0.45 * (0.7 + 0.5 * rnd());
      mid.push(vert([cx + Math.cos(a) * rr, SEA + h * (0.55 + 0.35 * rnd()), cz + Math.sin(a) * rr * 0.5], norm([Math.cos(a), 0.8, Math.sin(a)]), [i / 2, 2], W, MAT.ROCK, 1));
    }
    const top = vert([cx, SEA + h, cz], [0, 1, 0], [n / 4, 3], W, MAT.ROCK, 1);
    for (let i = 0; i < n; i++) { tri(ring[i], mid[i], ring[i + 1]); tri(ring[i + 1], mid[i], mid[i + 1]); tri(mid[i], top, mid[i + 1]); }
    void base;
  }
  island(-260, -900, 160, 95, 12); island(-120, -1300, 90, 60, 10); island(380, -1100, 220, 140, 14); island(150, -1700, 140, 50, 10); island(-700, -1500, 260, 120, 12);

  // ---------- 7. Pixel, en voxels : son vrai sprite 16 × 16, chaque pixel devient un cube ----------
  const D = window.PIXEL_DOG;
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const vs = 0.085, heading = -2.3; // il regarde vers l'arc, un peu de trois quarts
  const dogXf = (p) => { const x = p[0], z = p[2]; return [DOG.x + x * Math.cos(heading) - z * Math.sin(heading), p[1], DOG.z + x * Math.sin(heading) + z * Math.cos(heading)]; };
  D.rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const col = hex(ch === 'a' ? '#2a2d3a' : D.pal[ch]);
      const y = (13 - r) * vs, x = (c - 8) * vs;
      let d = 3; if (r >= 7 && r <= 11) d = 4; if (r >= 12) d = 1.5; if (r <= 1) d = 0.7;
      const m = ch === 'f' ? MAT.GLOW : MAT.FUR;
      if (r >= 12) { for (const zz of [-2.4, 1.4]) box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, m, 4, dogXf); return; }
      if (ch === 'f') { for (const zz of [-d - 0.15, d - 0.85]) box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, MAT.GLOW, 4, dogXf); }
      box(x, y, -d * vs, x + vs, y + vs, d * vs, col, m, 4, dogXf);
    });
  });

  // ---------- 8. le ciel : une demi-sphère aux couleurs par sommet (PS1) ; le moteur moderne le calcule au pixel ----------
  const SKYTRI = I.length / 3;
  const SKY0 = V.length / 13;
  const SR = 3000, SEGA = 24, SEGB = 10;
  for (let j = 0; j <= SEGB; j++) for (let i = 0; i <= SEGA; i++) {
    const el = -0.12 + (j / SEGB) * (Math.PI / 2 + 0.12), az = (i / SEGA) * Math.PI * 2;
    const d = [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
    vert([d[0] * SR, d[1] * SR, d[2] * SR], [-d[0], -d[1], -d[2]], [i / SEGA, j / SEGB], W, MAT.SKY, 1);
  }
  for (let j = 0; j < SEGB; j++) for (let i = 0; i < SEGA; i++) {
    const a = SKY0 + j * (SEGA + 1) + i, b = a + 1, c = a + SEGA + 1, d = c + 1;
    tri(a, b, c, 0); tri(b, d, c, 0);
  }

  window.SCENE = {
    MAT, verts: new Float32Array(V), idx: new Uint32Array(I), group: new Uint8Array(TRI), stride: 13,
    sky: { first: SKY0, firstTri: SKYTRI, radius: SR }, fires: FIRES, dog: { x: DOG.x, z: DOG.z, h: 13 * vs },
    arch: { r: AR, spring: SPR, z: (WZ0 + WZ1) / 2 }, sea: SEA,
  };
})();
