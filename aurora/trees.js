// Les sapins du clip, construits en code, en 3 niveaux de détail (LOD) + la Pixel en voxels.
// Un arbre de taille 1 mesure 22 m. Sommet : position (3), normale (3), uv (2), genre (1 : 0 tronc, 1 feuillage, 2 Pixel, 3 œil), ombre interne (1) = 10 flottants.
//   LOD 0 : ~5 000 triangles (26 étages de branches, chaque branche = deux lanières courbées, aiguilles découpées au pixel)
//   LOD 1 : ~600 triangles (11 étages, 6 branches plus larges)
//   LOD 2 : ~100 triangles (4 cônes empilés)
//   LOD 3 : 2 triangles (une photo de l'arbre, calculée au chargement par le moteur : l'« imposteur »)
(function () {
  const TAU = Math.PI * 2;
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  let seed = 77; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const H = 22;
  function mesh() {
    const V = [], I = [];
    const vert = (p, n, uv, kind, ao) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], kind, ao); return V.length / 10 - 1; };
    return { V, I, vert, tri: (a, b, c) => I.push(a, b, c) };
  }
  // le tronc : un cône à `seg` côtés
  function trunk(M, seg, rings, r0, top) {
    const base = M.V.length / 10;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, y = -0.5 + (top + 0.5) * t, r = r0 * (1 - t) + 0.04;
      for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU; M.vert([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a), 0.15, Math.sin(a)], [i / seg, t * 6], 0, 0.35 + 0.65 * t); }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i; M.tri(a, a + seg + 1, a + 1); M.tri(a + 1, a + seg + 1, a + seg + 2); }
  }
  // une branche : une lanière plate qui part du tronc et retombe, + une lanière verticale le long de la même courbe (du volume vu de profil)
  function branch(M, y0, ang, len, wid, droop, segs, tilt) {
    const dir = [Math.cos(ang), 0, Math.sin(ang)], side = [-Math.sin(ang), 0, Math.cos(ang)];
    const P = (u) => { const r = 0.15 + u * len; return [dir[0] * r, y0 + len * (tilt * u - droop * u * u), dir[2] * r]; };
    const Wd = (u) => wid * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) * (1 - 0.35 * u);
    for (const vert of [0, 1]) {
      const base = M.V.length / 10;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, p = P(u), w = Wd(u);
        // la normale du feuillage : vers l'extérieur et vers le haut (l'arbre est éclairé comme un volume, pas comme des lanières)
        const n = norm([dir[0] * 0.75 + p[0] * 0.05, 0.55 + 0.25 * u, dir[2] * 0.75 + p[2] * 0.05]);
        const ao = Math.min(1, 0.25 + 0.75 * u) * (0.55 + 0.45 * (y0 / H));
        for (const k of [-1, 1]) {
          const q = vert ? [p[0], p[1] + k * w * 0.42, p[2]] : [p[0] + side[0] * w * k, p[1] - Math.abs(k) * w * 0.12, p[2] + side[2] * w * k];
          M.vert(q, n, [u, k], 1, ao);
        }
      }
      for (let s = 0; s < segs; s++) { const a = base + s * 2; M.tri(a, a + 2, a + 1); M.tri(a + 1, a + 2, a + 3); }
    }
  }
  function spruce(whorls, perWhorl, segs, widK) {
    const M = mesh();
    trunk(M, whorls > 15 ? 10 : 6, whorls > 15 ? 8 : 2, 0.3, H);
    for (let w = 0; w < whorls; w++) {
      const t = w / (whorls - 1), y = 2.6 + t * (H - 3.4);
      const len = 0.6 + 4.6 * Math.pow(1 - t, 0.95) * (0.88 + 0.24 * rnd());
      const n = Math.max(3, Math.round(perWhorl * (0.75 + 0.25 * (1 - t))));
      const a0 = rnd() * TAU;
      for (let b = 0; b < n; b++) branch(M, y, a0 + (b / n) * TAU + (rnd() - 0.5) * 0.5, len, (0.55 + 0.25 * rnd()) * len * widK, 0.28 + 0.12 * rnd(), segs, 0.18);
    }
    // la pointe
    branch(M, H - 0.8, 0, 0.01, 0.01, 0, 1, 0);
    return M;
  }
  function cones() { // LOD 2 : 4 cônes empilés à 9 côtés
    const M = mesh();
    trunk(M, 5, 1, 0.42, 4);
    const layers = [[2.0, 9.5, 5.3], [6.5, 14, 4.0], [10.5, 18.5, 2.8], [14.5, 22.4, 1.6]];
    for (const [y0, y1, r] of layers) {
      const base = M.V.length / 10, seg = 9;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU, c = Math.cos(a), s = Math.sin(a), n = norm([c, 0.7, s]);
        M.vert([c * r, y0, s * r], n, [1, 5], 1, 0.55 + 0.4 * (y0 / H));
        M.vert([0, y1, 0], norm([c, 1.4, s]), [0, 5], 1, 0.95);
      }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; M.tri(a, a + 1, a + 2); }
      // le dessous
      const cb = M.vert([0, y0 + 0.6, 0], [0, -1, 0], [0, 0], 1, 0.3);
      for (let i = 0; i < seg; i++) { const a = base + i * 2; M.tri(a + 2, cb, a); }
    }
    return M;
  }
  const pack = (M) => {
    const verts = new Float32Array(M.V), idx = new Uint32Array(M.I);
    // les arêtes (pour le fil de fer) : chaque arête une seule fois
    const seen = new Set(), E = [];
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + ((k + 1) % 3)]; const key = a < b ? a * 1e7 + b : b * 1e7 + a; if (!seen.has(key)) { seen.add(key); E.push(a, b); } }
    return { verts, idx, edges: new Uint32Array(E), tris: idx.length / 3 };
  };
  const LOD = [pack(spruce(30, 9, 7, 1.25)), pack(spruce(12, 6, 4, 1.6)), pack(cones())];

  // Pixel, en voxels (son vrai sprite 16 × 16), assis au pied de l'arbre du début
  const D = window.PIXEL_DOG, hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const dog = mesh(); const cols = [];
  {
    const vs = 0.075;
    const box = (x0, y0, z0, x1, y1, z1, col, kind) => {
      const f = (a, b, c, d, n) => { const k = dog.V.length / 10; [a, b, c, d].forEach((p) => { dog.vert(p, n, [0, 0], kind, 1); cols.push(...col); }); dog.tri(k, k + 1, k + 2); dog.tri(k, k + 2, k + 3); };
      f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
      f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
      f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    };
    D.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const col = hex(ch === 'a' ? '#2a2d3a' : D.pal[ch]);
      const y = (13 - r) * vs, x = (c - 8) * vs;
      let d = 3; if (r >= 7 && r <= 11) d = 4; if (r >= 12) d = 1.5; if (r <= 1) d = 0.7;
      if (r >= 12) { for (const zz of [-2.4, 1.4]) box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, 2); return; }
      if (ch === 'f') for (const zz of [-d - 0.15, d - 0.85]) box(x, y, zz * vs, x + vs, y + vs, (zz + 1) * vs, col, 3);
      box(x, y, -d * vs, x + vs, y + vs, d * vs, col, 2);
    }));
  }
  const DOG = { verts: new Float32Array(dog.V), idx: new Uint32Array(dog.I), cols: new Float32Array(cols) };
  // (dans la Pixel, l'uv porte la couleur r, g et la 10e valeur la couleur b : voir le moteur)
  for (let i = 0; i < DOG.verts.length / 10; i++) { DOG.verts[i * 10 + 6] = cols[i * 3]; DOG.verts[i * 10 + 7] = cols[i * 3 + 1]; DOG.verts[i * 10 + 9] = cols[i * 3 + 2]; }

  window.TREES = { H, LOD, DOG, tris: [LOD[0].tris, LOD[1].tris, LOD[2].tris, 2] };
})();
