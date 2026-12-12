// Le décor du clip, dessiné pixel par pixel en code (aucun fichier image) : le parcours (surface au crépuscule, puis
// deux étages de grotte), les piques, l'os, Pixel, le ciel. Tout est fabriqué une fois dans de petites toiles
// « pixels de jeu » que la page agrandit.
(function (root) {
  const S = root.JUMP, SP = root.JUMP_SPRITES;
  const A = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  A.mk = mk;
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  A.hash = hash;

  function sprite(rows, pal, tint) {
    const c = mk(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = tint ?? pal[ch]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }
  const flipX = (src) => { const c = mk(src.width, src.height), g = c.getContext('2d'); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; };
  const flipY = (src) => { const c = mk(src.width, src.height), g = c.getContext('2d'); g.translate(0, src.height); g.scale(1, -1); g.drawImage(src, 0, 0); return c; };
  // Pixel : [image][sens] ; 1 = vers la droite, -1 = vers la gauche ; versions blanches (éclair) et grises (abandon)
  A.dog = {}; A.dogWhite = {}; A.dogGray = {};
  for (const k in SP.DOG) {
    const r = sprite(SP.DOG[k], SP.DOG_PAL), w = sprite(SP.DOG[k], SP.DOG_PAL, '#ffffff'), g = sprite(SP.DOG[k], SP.DOG_PAL, '#8a8496');
    A.dog[k] = { 1: r, [-1]: flipX(r) }; A.dogWhite[k] = { 1: w, [-1]: flipX(w) }; A.dogGray[k] = { 1: g, [-1]: flipX(g) };
  }
  // la silhouette (contour lumineux du héros) : le sprite en une couleur, posé 8 fois autour
  A.dogGlow = {};
  for (const k in SP.DOG) { const c = sprite(SP.DOG[k], SP.DOG_PAL, '#5ef0ff'); A.dogGlow[k] = { 1: c, [-1]: flipX(c) }; }
  A.dogPixels = [];
  SP.DOG.jump.forEach((r, y) => [...r].forEach((ch, x) => ch !== '.' && A.dogPixels.push([x, y, SP.DOG_PAL[ch]])));
  A.spikeUp = sprite(SP.SPIKE, SP.SPIKE_PAL);
  A.spikeDown = flipY(A.spikeUp);
  A.skull = sprite(SP.SKULL, SP.SKULL_PAL);
  A.bone = sprite(SP.boneRows(), SP.BONE_PAL);
  A.boneWhite = sprite(SP.boneRows(), SP.BONE_PAL, '#ffffff');

  // ---------- le parcours ----------
  const T = S.T;
  const PAL = {
    grassHi: '#a8e06a', grass: '#62a84f', grassLo: '#3c7445', rim: '#ffc27a',
    soilHi: '#6b3a55', soil: '#4c2842', soilLo: '#381c33', soilDeep: '#2a1328', pebble: '#7a4a62', pebbleLo: '#5a304a',
    edge: '#1e0d1b',
    mossHi: '#8ff0c4', moss: '#3fae8a', mossLo: '#2a6e63',
    rockHi: '#4f4466', rock: '#3a3150', rockLo: '#2b2440', rockDeep: '#1f1a30',
    caveBg: '#1c1530', caveBg2: '#211a38', caveBgLo: '#161026', hole: '#120a18', holeLo: '#0b0610',
  };
  A.PAL = PAL;
  // la toile du terrain : 1 px = 1 pixel de jeu ; elle couvre x de -64 à 320, y de -16 à 432
  const OX = 64, OY = 16, TW = 384, TH = 448;
  A.TERRAIN_ORIGIN = [OX, OY];
  const inMap = (c, r) => c >= 0 && c < S.COLS && r >= 0 && r < S.ROWS;
  // plein pour le dessin : la roche hors du parcours (sauf au-dessus du sol de la surface : le ciel)
  const solidV = (c, r) => (r < 0 ? false : !inMap(c, r) ? true : S.cell(c, r) === 1);
  const band = (r) => (r < 7 ? 0 : r < 14 ? 1 : 2);
  // le fond d'une case vide : ciel (surface), mur de grotte (étages 2 et 3), trou sombre (sous le niveau du sol)
  const bgKind = (c, r) => {
    if (r < 4) return 'sky';
    const b = band(r), floorRow = [4, 11, 18][b];
    if (r >= floorRow) return 'hole';
    return b === 0 ? 'sky' : 'cave';
  };
  A.bgKind = bgKind;
  function terrain() {
    const c = mk(TW, TH), g = c.getContext('2d');
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x + OX, y + OY, 1, 1); };
    const c0 = Math.floor(-OX / T), c1 = Math.ceil((TW - OX) / T), r0 = Math.floor(-OY / T), r1 = Math.ceil((TH - OY) / T);
    // 1. les fonds des cases vides
    for (let r = Math.max(0, r0); r < r1; r++) for (let cc = c0; cc < c1; cc++) {
      if (solidV(cc, r)) continue;
      const kind = bgKind(cc, r);
      if (kind === 'sky') continue;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const wx = cc * T + x, wy = r * T + y, h = hash(wx, wy, 11);
        let col;
        if (kind === 'hole') col = h < 0.5 ? PAL.hole : PAL.holeLo;
        else {
          // mur de grotte : grosses pierres (cellules) à peine dessinées
          const bx = Math.floor((wx + (Math.floor(wy / 9) % 2) * 6) / 12), by = Math.floor(wy / 9);
          const hb = hash(bx, by, 5), seam = (wx + (Math.floor(wy / 9) % 2) * 6) % 12 === 0 || wy % 9 === 0;
          col = seam ? PAL.caveBgLo : hb < 0.33 ? PAL.caveBg2 : PAL.caveBg;
          if (!seam && h < 0.05) col = PAL.caveBgLo;
        }
        px(wx, wy, col);
      }
    }
    // 2. la roche et la terre
    for (let r = Math.max(0, r0); r < r1; r++) for (let cc = c0; cc < c1; cc++) {
      if (!solidV(cc, r)) continue;
      const top = !solidV(cc, r - 1), bottom = !solidV(cc, r + 1), left = !solidV(cc - 1, r), right = !solidV(cc + 1, r);
      const outside = !inMap(cc, r), far = outside ? Math.max(cc < 0 ? -cc : cc - S.COLS + 1, r - S.ROWS + 1, 0) : 0;
      // profondeur sous la surface exposée la plus proche (au-dessus)
      let depth = 0; while (depth < 6 && solidV(cc, r - depth - 1)) depth++;
      const outdoor = r < 7; // l'étage de la surface : terre ; en dessous : la roche des grottes
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const wx = cc * T + x, wy = r * T + y, d = depth * T + y, h = hash(wx, wy);
        let col;
        if (outdoor) {
          col = d < 30 ? PAL.soil : d < 60 ? PAL.soilLo : PAL.soilDeep;
          if (d < 30 && h < 0.08) col = PAL.soilHi;
        } else {
          col = d < 22 ? PAL.rock : d < 50 ? PAL.rockLo : PAL.rockDeep;
          if (h < 0.07) col = PAL.rockHi;
          // hors du parcours : la roche s'assombrit (on regarde le parcours, pas le bord)
          if (far > 0) col = far > 1 || h < 0.5 ? PAL.rockDeep : PAL.rockLo;
        }
        const pb = hash(Math.floor(wx / 5), Math.floor(wy / 4), 7);
        if (pb < 0.08 && (wx % 5) < 3 && (wy % 4) < 2) col = outdoor ? ((wy % 4) === 0 ? PAL.pebble : PAL.pebbleLo) : ((wy % 4) === 0 ? PAL.rockHi : PAL.rockLo);
        if (top) {
          const lip = 4 + Math.floor(hash(wx, 0, 3) * 2.2);
          if (r <= 4) { // l'herbe de la surface (sol et haut des falaises)
            if (y < lip) col = y === 0 ? PAL.grassHi : y < 2 ? PAL.grass : PAL.grassLo;
            if (y === 0 && hash(wx, 1, 5) < 0.35) col = PAL.rim;
          } else if (r === 11 || r === 18) { // la mousse sur le sol des grottes
            if (y < lip - 1) col = y === 0 ? PAL.mossHi : y < 2 ? PAL.moss : PAL.mossLo;
          } else if (y < 2) col = y === 0 ? PAL.edge : (outdoor ? PAL.soilDeep : PAL.rockDeep); // fond d'un trou
        }
        if (bottom && y > 13) col = y === 15 ? PAL.edge : PAL.rockDeep;
        if (left && x < 2) col = x === 0 ? PAL.edge : (top && y < 4 ? (r <= 4 ? PAL.grassLo : PAL.mossLo) : PAL.rockLo);
        if (right && x > 13) col = x === 15 ? PAL.edge : (top && y < 4 ? (r <= 4 ? PAL.grassLo : PAL.mossLo) : PAL.rockLo);
        px(wx, wy, col);
      }
      // brins d'herbe / mousse au-dessus, gouttes de roche sous les plafonds
      if (top) for (let x = 0; x < T; x++) {
        const wx = cc * T + x, h = hash(wx, 2, 9);
        if ((left && x < 1) || (right && x > 14)) continue;
        if (r <= 4) {
          if (h < 0.42) px(wx, r * T - 1, h < 0.12 ? PAL.rim : PAL.grassHi);
          if (h < 0.12) px(wx, r * T - 2, PAL.grassHi);
        } else if ((r === 11 || r === 18) && h < 0.22) px(wx, r * T - 1, PAL.mossHi);
      }
      if (bottom && r + 1 < S.ROWS + 3) for (let x = 0; x < T; x++) {
        const wx = cc * T + x, h = hash(wx, 4, 13);
        if (S.cell(cc, r + 1) === 3) continue; // les piques pendent déjà là
        if (h < 0.18) { px(wx, (r + 1) * T, PAL.edge); if (h < 0.06) px(wx, (r + 1) * T + 1, PAL.rockDeep); }
      }
    }
    // 3. les piques
    for (let r = 0; r < S.ROWS; r++) for (let cc = 0; cc < S.COLS; cc++) {
      const v = S.cell(cc, r);
      if (v === 2) g.drawImage(A.spikeUp, cc * T + OX, r * T + OY);
      if (v === 3) g.drawImage(A.spikeDown, cc * T + OX, r * T + OY);
    }
    A.crystals = [];
    return c;
  }
  A.terrain = terrain();

  // ---------- le ciel : montagnes, nuages, étoiles (repris de game-cheats) ----------
  function ridge(w, h, base, amp, seed, col, colLit, snow) {
    const c = mk(w, h), g = c.getContext('2d');
    const noise = (x) => {
      let v = 0, a = 1, f = 1 / 64, n = 0;
      for (let o = 0; o < 4; o++) {
        const xi = x * f, i = Math.floor(xi), t = xi - i, s = t * t * (3 - 2 * t);
        const r = (k) => hash(((k % 4096) + 4096) % 4096, o, seed);
        v += a * ((r(i) * (1 - s) + r(i + 1) * s) - 0.5); n += a; a *= 0.5; f *= 2;
      }
      return v / n;
    };
    const per = (x) => noise(x) * (1 - x / w) + noise(x - w) * (x / w);
    for (let x = 0; x < w; x++) {
      const top = Math.round(base - amp * (0.5 + per(x) * 1.6));
      const slope = per(x + 1) - per(x - 1);
      for (let y = Math.max(0, top); y < h; y++) {
        g.fillStyle = slope < 0 && y - top < 10 ? colLit : col;
        if (snow && y - top < 2 && top < base - amp * 0.72) g.fillStyle = snow;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  A.far = ridge(640, 40, 38, 30, 11, '#57295c', '#6e3367', '#b8607e');
  A.mid = ridge(512, 30, 29, 18, 23, '#351940', '#40204b');
  function cloud(w, seed) {
    const c = mk(w, 12), g = c.getContext('2d');
    for (let y = 0; y < 12; y++) {
      const half = (w / 2) * Math.sqrt(1 - ((y - 7) / 6) ** 2) * (0.75 + 0.25 * hash(y, 0, seed));
      for (let x = Math.round(w / 2 - half); x < Math.round(w / 2 + half); x++) {
        g.fillStyle = y < 5 ? '#ffb38a' : y < 8 ? '#e2809a' : '#a85584';
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  A.clouds = [cloud(46, 1), cloud(30, 2), cloud(60, 3)];
  A.stars = [];
  for (let i = 0; i < 90; i++) A.stars.push([hash(i, 1, 41) * 520 - 130, -30 - hash(i, 2, 41) * 110, hash(i, 3, 41)]);

  root.JUMP_ART = A;
})(window);
