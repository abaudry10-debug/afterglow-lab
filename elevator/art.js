// Le décor du clip, dessiné pixel par pixel en code (aucun fichier image), dans de petites toiles « pixels de jeu » que
// la page agrandit : LEVEL 2 (un toit au coucher du soleil), LEVEL 1 (un labo souterrain), la cage d'ascenseur, ses
// murs vus de l'intérieur, la cabine et Pixel (le sprite de Vesper, repris de game-juice/).
(function (root) {
  const SP = root.LIFT_SPRITES, S = root.LIFT;
  const A = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  A.mk = mk;
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  A.hash = hash;
  function sprite(rows, pal) {
    const c = mk(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }
  A.dog = {};
  for (const k in SP.DOG) A.dog[k] = sprite(SP.DOG[k], SP.DOG_PAL);

  const lerpC = (a, b, k) => {
    const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16)), pb = b.match(/\w\w/g).map((h) => parseInt(h, 16));
    return 'rgb(' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',') + ')';
  };
  const W = S.W, H = S.H, Y2 = S.SPLIT * S.CH; // 288 : la limite entre les deux niveaux

  // ======================= le monde « tout chargé » =======================
  A.buildWorld = () => {
    const c = mk(W, H), g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const F2 = S.FLOOR2;

    // ---------- LEVEL 2 : le ciel du couchant ----------
    const sky = ['#1d1036', '#34195a', '#5e2470', '#a2386f', '#e2596a', '#ff8a55', '#ffb860'];
    for (let y = 0; y < F2; y++) {
      const k = (y / F2) * (sky.length - 1), i = Math.min(sky.length - 2, Math.floor(k)), f = k - i;
      // dégradé tramé, en bandes (pixel art)
      for (let x = 0; x < W; x++) { const d = hash(x, y, 3) < f ? 1 : 0; px(x, y, sky[i + d]); }
    }
    // étoiles en haut
    for (let i = 0; i < 70; i++) { const x = Math.floor(hash(i, 1, 9) * W), y = Math.floor(hash(i, 2, 9) * 48); px(x, y, hash(i, 3, 9) > 0.7 ? '#fff4d8' : '#b9a6e0'); }
    // le soleil, rayé
    const SX = 500, SY = 112, SR = 30;
    for (let y = -SR; y <= SR; y++) for (let x = -SR; x <= SR; x++) {
      if (x * x + y * y > SR * SR) continue;
      const yy = SY + y; if (yy > 136 && (yy % 5 < 2)) continue;
      px(SX + x, yy, lerpC('ffe8a0', 'ff7a4a', (y + SR) / (2 * SR)));
    }
    // nuages longs
    for (const [cx, cy, w] of [[120, 58, 90], [420, 76, 120], [600, 40, 70], [250, 96, 60]])
      for (let k = 0; k < w; k++) { px(cx + k - w / 2, cy, '#ff9a7a'); if (k > 6 && k < w - 6) px(cx + k - w / 2, cy + 1, '#c4507a'); if (k > 16 && k < w - 20) px(cx + k - w / 2 + 4, cy - 1, '#ffc08a'); }
    // la ville au loin : deux rangées d'immeubles, fenêtres allumées
    for (const [col, base, hmin, hmax, kk, win] of [['#5a2a66', F2 - 6, 18, 52, 11, '#ffb86b'], ['#3a1c4c', F2, 10, 34, 23, '#ffd08a']]) {
      let x = 0;
      while (x < W) {
        const w = 10 + Math.floor(hash(x, kk, 4) * 18), h = hmin + Math.floor(hash(x, kk, 5) * (hmax - hmin));
        px(x, base - h, col, w, h);
        if (hash(x, kk, 6) > 0.6) px(x + Math.floor(w / 2), base - h - 5, col, 1, 5); // antennes
        for (let wy = base - h + 3; wy < base - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (hash(wx, wy, kk) > 0.72) px(wx, wy, win);
        x += w + 1;
      }
    }
    // le toit : dalle, rebord, puis l'immeuble (briques, fenêtres)
    px(0, F2, '#8a6aa0', W, 1); px(0, F2 + 1, '#5c4474', W, 3); px(0, F2 + 4, '#3a2850', W, 3);
    for (let x = 0; x < W; x += 12) px(x, F2 + 1, '#47335c', 1, 3);
    for (let y = F2 + 7; y < Y2; y++) for (let x = 0; x < W; x++) {
      const row = Math.floor((y - F2 - 7) / 4), off = row % 2 ? 4 : 0;
      const mortar = (y - F2 - 7) % 4 === 3 || (x + off) % 9 === 0;
      px(x, y, mortar ? '#21142f' : hash(Math.floor((x + off) / 9), row, 7) > 0.5 ? '#3b2347' : '#33203f');
    }
    for (let wy = F2 + 22; wy < Y2 - 20; wy += 34) for (let wx = 14; wx < W - 20; wx += 30) {
      const lit = hash(wx, wy, 8) > 0.35;
      px(wx, wy, '#1a0f24', 14, 18); px(wx + 1, wy + 1, lit ? '#ffc56b' : '#2b2140', 12, 16);
      if (lit) { px(wx + 1, wy + 1, '#ffe4a0', 12, 3); px(wx + 7, wy + 1, '#1a0f24', 1, 16); }
    }
    // sur le toit : château d'eau, climatiseur, antenne, plantes, banc, guirlande
    const box = (x, y, w, h, c1, c2) => { px(x, y, c2, w, h); px(x + 1, y + 1, c1, w - 2, h - 2); };
    // château d'eau (à gauche)
    box(60, F2 - 46, 30, 26, '#6b4a6e', '#2a1730'); for (let k = 0; k < 26; k += 5) px(61, F2 - 45 + k, '#8a6688', 28, 1);
    px(64, F2 - 20, '#2a1730', 2, 20); px(84, F2 - 20, '#2a1730', 2, 20); px(64, F2 - 12, '#2a1730', 22, 1);
    px(58, F2 - 52, '#2a1730', 34, 6); px(60, F2 - 51, '#4e3456', 30, 4);
    // climatiseur
    box(170, F2 - 14, 34, 14, '#7c6c96', '#2c2040'); for (let k = 0; k < 10; k += 2) px(174 + k * 3, F2 - 11, '#4a3d63', 2, 8);
    px(215, F2 - 10, '#3a2a4a', 4, 10); // tuyau
    // antenne radio (à droite)
    for (let y = F2 - 80; y < F2; y++) px(590 + Math.floor((y - F2 + 80) / 40), y, '#2a1730', 2, 1);
    for (let y = F2 - 70; y < F2; y += 10) px(588, y, '#2a1730', 8, 1);
    px(590, F2 - 83, '#ff4d6d', 3, 3);
    // banc + plantes près du bord
    px(500, F2 - 8, '#7a4a3a', 26, 2); px(502, F2 - 6, '#3a2230', 2, 6); px(522, F2 - 6, '#3a2230', 2, 6); px(500, F2 - 14, '#7a4a3a', 2, 6);
    for (const x of [400, 540, 132]) { box(x, F2 - 8, 10, 8, '#a0583a', '#4a2418'); for (let k = 0; k < 14; k++) px(x + 5 + Math.round(Math.sin(k * 1.7) * 4), F2 - 9 - Math.floor(k / 2), k % 3 ? '#4fae5a' : '#8ad46a'); }
    // guirlande de lampions entre l'antenne et le local de l'ascenseur
    for (let x = 352; x < 588; x++) { const y = Math.round(F2 - 48 + 10 * Math.sin(((x - 352) / 236) * Math.PI)); px(x, y, '#2a1730'); if ((x - 352) % 14 === 7) { px(x - 1, y + 1, '#ffcf4a', 3, 3); } }

    // ---------- LEVEL 1 : le labo souterrain ----------
    const F1 = S.FLOOR1;
    for (let y = Y2; y < H; y++) for (let x = 0; x < W; x++) {
      // la roche au-dessus du plafond, puis le mur du labo (panneaux)
      if (y < 318) { px(x, y, hash(x >> 2, y >> 2, 11) > 0.5 ? '#2a1a33' : '#24162c'); continue; }
      if (y > F1 + 6) { px(x, y, hash(x >> 2, y >> 2, 12) > 0.5 ? '#1e1228' : '#191020'); continue; }
      const pan = (x % 40 === 0) || ((y - 318) % 52 === 0);
      px(x, y, pan ? '#1b1230' : (y < 340 ? '#2c2148' : '#261c3e'));
    }
    px(0, 318, '#4c3a6e', W, 2); // le plafond
    for (let x = 20; x < W; x += 80) { px(x, 320, '#6b5a86', 16, 3); px(x + 2, 323, '#d8f6ff', 12, 2); } // néons
    // tuyaux
    for (const [y, col, hi] of [[334, '#4a5f7a', '#7a94b0'], [342, '#5a3d5e', '#8a6488']]) { px(0, y, col, W, 4); px(0, y, hi, W, 1); for (let x = 30; x < W; x += 70) px(x, y - 1, '#2a2238', 3, 6); }
    // baies de serveurs, écrans, caisses
    for (const x of [24, 64, 104]) {
      box(x, F1 - 70, 30, 70, '#2f2a44', '#120d1c');
      for (let y = F1 - 64; y < F1 - 6; y += 6) { px(x + 3, y, '#1b1730', 24, 4); px(x + 5 + Math.floor(hash(x, y, 13) * 18), y + 1, hash(x, y, 14) > 0.5 ? '#5ef0ff' : '#3ddc84', 2, 2); }
    }
    for (const [x, y] of [[170, F1 - 84], [214, F1 - 84]]) { box(x, y, 36, 24, '#1a2440', '#0e0a16'); px(x + 3, y + 3, '#1f4a6a', 30, 18); for (let k = 0; k < 5; k++) px(x + 5, y + 6 + k * 3, '#5ef0ff', 6 + Math.floor(hash(x, k, 15) * 20), 1); }
    px(160, F1 - 30, '#5a4a74', 100, 4); px(166, F1 - 26, '#2a2238', 4, 26); px(250, F1 - 26, '#2a2238', 4, 26); // le bureau
    for (const [x, w, h] of [[400, 26, 20], [430, 20, 14], [412, 18, 12]]) { const y = F1 - h - (x === 412 ? 20 : 0); box(x, y, w, h, '#8a5a3a', '#3a2218'); px(x + 2, y + Math.floor(h / 2), '#5a3624', w - 4, 1); }
    // tube de stase (cyan) et plantes de labo
    box(500, F1 - 76, 34, 76, '#2a4a5e', '#0e1620'); px(504, F1 - 70, '#5ef0ff', 26, 64); px(506, F1 - 68, '#aef8ff', 4, 60);
    for (let k = 0; k < 9; k++) px(510 + (k % 3) * 6, F1 - 60 + k * 6, '#e8ffff', 2, 2); // bulles
    px(498, F1 - 80, '#4a4060', 38, 5);
    // le sol métallique
    px(0, F1, '#6b5a86', W, 1); px(0, F1 + 1, '#3f3258', W, 5); for (let x = 0; x < W; x += 16) px(x, F1 + 1, '#2a2240', 1, 5);
    // lueurs au sol
    for (let x = 0; x < W; x += 64) px(x + 30, F1 + 3, '#ffcf4a', 4, 1);

    // ---------- la cage d'ascenseur (toujours chargée) ----------
    const x0 = S.SHAFT[0] * S.CH, x1 = (S.SHAFT[1] + 1) * S.CH;
    // le local technique sur le toit (au-dessus du palier R)
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) {
      if (y < 64) continue; // au-dessus : le ciel du LEVEL 2
      px(x, y, (x - x0) % 8 === 0 ? '#120b1c' : '#170f24');
    }
    box(x0, 64, x1 - x0, 10, '#5c4474', '#241634'); // le toit du local technique
    px(x0 + 16, 58, '#2a1730', 2, 6); px(x0 + 15, 56, '#ff4d6d', 4, 2); // son voyant
    px(x0 + 2, 74, '#3a2850', 3, H); px(x1 - 5, 74, '#3a2850', 3, H); // ses montants
    // les rails et le câble
    px(S.CAB.x - 5, 74, '#4a3d63', 2, H); px(S.CAB.x + S.CAB.w + 3, 74, '#4a3d63', 2, H);
    // les paliers : une marque et un numéro à chaque étage
    for (const [, fy] of S.FLOORS) { px(x0, fy, '#6b5a86', x1 - x0, 2); px(x1 - 4, fy - 40, '#ffcf4a', 2, 40); }
    A.world = c;
    return c;
  };

  // ======================= les murs de la cage, vus depuis la cabine =======================
  // tout l'écran autour de la cabine : béton sombre, bandes de lumière et numéros d'étage qui défilent
  A.buildWalls = () => {
    const c = mk(W, H + 200), g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    for (let y = 0; y < c.height; y++) for (let x = 0; x < W; x++) {
      const seam = y % 24 === 0 || x % 48 === 0;
      px(x, y, seam ? '#160e22' : hash(x >> 3, y >> 3, 21) > 0.5 ? '#2a1d3c' : '#251934');
    }
    // poutres verticales
    for (const x of [S.CAB.x - 30, S.CAB.x + S.CAB.w + 22]) { px(x, 0, '#3a2b52', 8, c.height); px(x, 0, '#4c3a6a', 2, c.height); }
    for (const [name, fy] of S.FLOORS) {
      px(0, fy + 2, '#3a2b52', W, 6); px(0, fy + 2, '#5c4778', W, 1); // dalle d'étage
      for (let x = 0; x < W; x += 20) px(x, fy - 26, '#ffcf4a', 10, 2); // bande jaune
    }
    A.walls = c;
    return c;
  };
  root.LIFT_ART = A;
})(typeof self !== 'undefined' ? self : this);
