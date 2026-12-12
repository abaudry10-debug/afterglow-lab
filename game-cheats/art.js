// Le décor du clip, dessiné pixel par pixel en code (aucun fichier image) : Pixel, le pic, le sol au crépuscule,
// les montagnes, le soleil. Tout est fabriqué une fois dans de petites toiles « pixels de jeu », que la page agrandit.
(function (root) {
  const S = root.CHEAT, SP = root.CHEAT_SPRITES;
  const A = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  A.mk = mk;
  // hasard reproductible
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  A.hash = hash;

  function sprite(rows, pal, tint) {
    const c = mk(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = tint ?? pal[ch]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }
  A.dog = {};
  A.dogFlash = {};
  for (const k in SP.DOG) { A.dog[k] = sprite(SP.DOG[k], SP.DOG_PAL); A.dogFlash[k] = sprite(SP.DOG[k], SP.DOG_PAL, '#ffffff'); }
  A.spike = sprite(SP.SPIKE, SP.SPIKE_PAL);
  // les pixels de Pixel (pour l'éclatement) : [x, y, couleur]
  A.dogPixels = [];
  SP.DOG.jump.forEach((r, y) => [...r].forEach((ch, x) => ch !== '.' && A.dogPixels.push([x, y, SP.DOG_PAL[ch]])));

  // ---------- le sol ----------
  const PAL = {
    grassHi: '#a8e06a', grass: '#62a84f', grassLo: '#3c7445', rim: '#ffc27a',
    soilHi: '#6b3a55', soil: '#4c2842', soilLo: '#381c33', soilDeep: '#2a1328', pebble: '#7a4a62', pebbleLo: '#5a304a',
    edge: '#24101f',
  };
  A.PAL = PAL;
  // le terrain d'un niveau dans une toile : 1 px de toile = 1 pixel de jeu ; origine du monde en (OX, OY)
  const OX = 480, OY = 72, TW = 1040, TH = 260;
  A.TERRAIN_ORIGIN = [OX, OY];
  function terrain(L) {
    const c = mk(TW, TH), g = c.getContext('2d');
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x + OX, y + OY, 1, 1); };
    const solid = (cx, cy) => L.isSolid(cx, cy);
    const c0 = Math.floor(-OX / 16), c1 = Math.ceil((TW - OX) / 16), r0 = Math.floor(-OY / 16), r1 = Math.ceil((TH - OY) / 16);
    for (let cy = r0; cy < r1; cy++) for (let cx = c0; cx < c1; cx++) {
      if (!solid(cx, cy)) continue;
      const top = !solid(cx, cy - 1), left = !solid(cx - 1, cy), right = !solid(cx + 1, cy);
      // profondeur sous la surface (pour assombrir)
      let depth = 0; while (depth < 6 && solid(cx, cy - depth - 1)) depth++;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const wx = cx * 16 + x, wy = cy * 16 + y, d = depth * 16 + y, h = hash(wx, wy);
        let col = d < 30 ? PAL.soil : d < 60 ? PAL.soilLo : PAL.soilDeep;
        if (d < 30 && h < 0.08) col = PAL.soilHi;
        // cailloux
        const pb = hash(Math.floor(wx / 5), Math.floor(wy / 4), 7);
        if (pb < 0.09 && (wx % 5) < 3 && (wy % 4) < 2) col = (wy % 4) === 0 ? PAL.pebble : PAL.pebbleLo;
        // l'herbe sur le dessus (bord irrégulier)
        if (top) {
          const lip = 4 + Math.floor(hash(wx, 0, 3) * 2.2);
          if (y < lip) col = y === 0 ? PAL.grassHi : y < 2 ? PAL.grass : PAL.grassLo;
          if (y === 0 && hash(wx, 1, 5) < 0.35) col = PAL.rim;
        }
        // les bords de falaise
        if (left && x < 2) col = x === 0 ? PAL.edge : (top && y < 4 ? PAL.grassLo : PAL.soilLo);
        if (right && x > 13) col = x === 15 ? PAL.edge : (top && y < 4 ? PAL.grassLo : PAL.soilLo);
        px(wx, wy, col);
      }
      // brins d'herbe au-dessus
      if (top) for (let x = 0; x < 16; x++) {
        const wx = cx * 16 + x, h = hash(wx, 2, 9);
        if ((left && x < 1) || (right && x > 14)) continue;
        if (h < 0.42) px(wx, cy * 16 - 1, h < 0.12 ? PAL.rim : PAL.grassHi);
        if (h < 0.12) px(wx, cy * 16 - 2, PAL.grassHi);
      }
    }
    // petites fleurs et touffes (jamais près des endroits où l'on regarde de près)
    return c;
  }
  A.terrain = {};
  for (const k in S.LEVELS) A.terrain[k] = terrain(S.LEVELS[k]);

  // ---------- le fond : ciel, soleil, montagnes ----------
  // une bande de montagnes en pixels (profil par bruit), répétée
  function ridge(w, h, base, amp, seed, col, colLit, snow) {
    const c = mk(w, h), g = c.getContext('2d');
    const noise = (x) => {
      let v = 0, a = 1, f = 1 / 64, n = 0;
      for (let o = 0; o < 4; o++) {
        const xi = x * f, i = Math.floor(xi), t = xi - i, s = t * t * (3 - 2 * t);
        const r = (k) => hash(((k % 4096) + 4096) % 4096, o, seed);
        v += a * ((r(i) * (1 - s) + r(i + 1) * s) - 0.5); n += a; a *= 0.5; f *= 2;
        // périodique sur w
        if (Math.round(w * f) !== w * f) {}
      }
      return v / n;
    };
    const per = (x) => noise(x) * (1 - x / w) + noise(x - w) * (x / w); // raccord sans couture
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
  // nuages en pixels (bandes horizontales)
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
  // étoiles : positions fixes dans le ciel
  A.stars = [];
  for (let i = 0; i < 70; i++) A.stars.push([hash(i, 1, 41) * 900 - 300, -40 - hash(i, 2, 41) * 70, hash(i, 3, 41)]);

  root.CHEAT_ART = A;
})(window);
