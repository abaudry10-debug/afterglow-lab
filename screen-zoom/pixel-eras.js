// Les époques en pixels, chacune dessinée à sa résolution d'origine puis agrandie sans lissage :
// 1996 (320×240, polygones calés sur la grille + tramage 15 bits), 1991 (256×192, 16 bits), 1985 (256×192, 8 bits),
// 1977 (160×120, 4 couleurs par ligne), 1972 (128×96, deux raquettes, une balle). Tout est dessiné ici, aucune image.
// Chaque monde laisse un écran (le rectangle S du plan) où le compositeur pose le monde suivant.
(function () {
  const P = window.PLAN, { clamp, lerp, pw, hash, sm } = window.U;
  const S = (id) => P.L.find((l) => l.id === id).S;
  const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const moon = (g, cx, cy, r, c, bg) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y > r * r + r * 0.6) continue; const k = (x - r * 0.55) ** 2 + (y + r * 0.3) ** 2 < (r * 0.85) ** 2; box(g, cx + x, cy + y, 1, 1, k ? bg : c); } };
  const tw = (T, k, ph = 0) => 0.5 + 0.5 * Math.sin(T * pw(k) + ph); // scintillement calé sur la boucle

  // ───────── 1996 : une chambre en polygones (PS1) ─────────
  {
    const F = 260, CAMY = 1.2, PX0 = 160, PY0 = 68.8;
    const pr = (x, y, z) => [Math.round(PX0 + (x * F) / z), Math.round(PY0 - ((y - CAMY) * F) / z)]; // sommets calés sur la grille
    const poly = (g, pts, c) => { g.beginPath(); pts.forEach((p, k) => { const [a, b] = pr(...p); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fillStyle = c; g.fill(); };
    const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
    // tramage ordonné 4×4 et couleurs sur 5 bits, comme la console
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const s3 = S('y1996');
    rasterLayer('y1996', (g, T) => {
      const ZB = 4.2;
      // mur du fond, papier peint à rayures (déformé par la perspective affine : un tremblement voulu)
      poly(g, [[-2.4, 0, ZB], [2.4, 0, ZB], [2.4, 2.6, ZB], [-2.4, 2.6, ZB]], '#3c4a78');
      for (let i = -12; i < 12; i++) if (i % 2 === 0) poly(g, [[i * 0.2, 0, ZB], [i * 0.2 + 0.2, 0, ZB], [i * 0.2 + 0.2, 2.6, ZB], [i * 0.2, 2.6, ZB]], '#34406c');
      // murs latéraux et plafond
      poly(g, [[-2.4, 0, 1], [-2.4, 0, ZB], [-2.4, 2.6, ZB], [-2.4, 2.6, 1]], '#2a3460');
      poly(g, [[2.4, 0, 1], [2.4, 0, ZB], [2.4, 2.6, ZB], [2.4, 2.6, 1]], '#2a3460');
      // sol en damier de lattes
      for (let zi = 0; zi < 14; zi++) for (let xi = -6; xi < 6; xi++) {
        const z0 = 1 + zi * 0.23, x0 = xi * 0.4 + (zi % 2) * 0.2;
        poly(g, [[x0, 0, z0], [x0 + 0.4, 0, z0], [x0 + 0.4, 0, z0 + 0.23], [x0, 0, z0 + 0.23]], (xi + zi) % 3 ? '#8a5a3a' : '#7a4c30');
      }
      // fenêtre : nuit, lune, étoiles
      poly(g, [[-1.9, 1.2, ZB - 0.01], [-0.9, 1.2, ZB - 0.01], [-0.9, 2.2, ZB - 0.01], [-1.9, 2.2, ZB - 0.01]], '#d8d0c0');
      poly(g, [[-1.84, 1.26, ZB - 0.02], [-0.96, 1.26, ZB - 0.02], [-0.96, 2.14, ZB - 0.02], [-1.84, 2.14, ZB - 0.02]], '#101838');
      { const [mx, my] = pr(-1.25, 1.85, ZB - 0.03); box(g, mx - 3, my - 3, 6, 6, '#f8f0c8'); box(g, mx - 1, my - 3, 4, 4, '#101838'); }
      for (let i = 0; i < 6; i++) { const [sx, sy] = pr(-1.8 + hash(i) * 0.8, 1.3 + hash(i + 7) * 0.8, ZB - 0.03); if (tw(T, 2 + i, i) > 0.3) box(g, sx, sy, 1, 1, '#ffffff'); }
      poly(g, [[-1.42, 1.26, ZB - 0.03], [-1.38, 1.26, ZB - 0.03], [-1.38, 2.14, ZB - 0.03], [-1.42, 2.14, ZB - 0.03]], '#d8d0c0');
      // affiche : un vaisseau sur fond de planète (dessiné en polygones)
      poly(g, [[0.95, 1.25, ZB - 0.01], [1.75, 1.25, ZB - 0.01], [1.75, 2.25, ZB - 0.01], [0.95, 2.25, ZB - 0.01]], '#c83c3c');
      poly(g, [[1.0, 1.3, ZB - 0.02], [1.7, 1.3, ZB - 0.02], [1.7, 2.2, ZB - 0.02], [1.0, 2.2, ZB - 0.02]], '#1c1430');
      poly(g, [[1.15, 1.35, ZB - 0.03], [1.55, 1.35, ZB - 0.03], [1.6, 1.6, ZB - 0.03], [1.35, 1.7, ZB - 0.03], [1.1, 1.6, ZB - 0.03]], '#e88a3c');
      poly(g, [[1.35, 2.1, ZB - 0.03], [1.45, 1.85, ZB - 0.03], [1.25, 1.85, ZB - 0.03]], '#e8e8f0');
      // lit à droite
      poly(g, [[1.3, 0, 2.2], [2.4, 0, 2.2], [2.4, 0.45, 2.2], [1.3, 0.45, 2.2]], '#5a3a8a');
      poly(g, [[1.3, 0.45, 2.2], [2.4, 0.45, 2.2], [2.4, 0.45, 3.9], [1.3, 0.45, 3.9]], '#7a5ab0');
      poly(g, [[1.3, 0, 2.2], [1.3, 0, 3.9], [1.3, 0.45, 3.9], [1.3, 0.45, 2.2]], '#4a2e78');
      poly(g, [[1.45, 0.45, 3.4], [2.25, 0.45, 3.4], [2.25, 0.62, 3.75], [1.45, 0.62, 3.75]], '#e8e0f0');
      // table et télé cathodique (l'écran est S)
      poly(g, [[-0.55, 0, 2.95], [0.55, 0, 2.95], [0.55, 0.42, 2.95], [-0.55, 0.42, 2.95]], '#6a4428');
      poly(g, [[-0.55, 0.42, 2.95], [0.55, 0.42, 2.95], [0.55, 0.42, 3.4], [-0.55, 0.42, 3.4]], '#8a5c38');
      poly(g, [[-0.36, 0.42, 2.71], [0.36, 0.42, 2.71], [0.36, 1.08, 2.71], [-0.36, 1.08, 2.71]], '#3a3a40');
      poly(g, [[-0.36, 1.08, 2.71], [0.36, 1.08, 2.71], [0.28, 1.12, 3.1], [-0.28, 1.12, 3.1]], '#505058');
      box(g, s3.x - 2, s3.y - 2, s3.w + 4, s3.h + 4, '#101014');
      // la console par terre et son câble
      poly(g, [[-0.2, 0, 2.3], [0.15, 0, 2.3], [0.15, 0.08, 2.3], [-0.2, 0.08, 2.3]], '#9a9aa8');
      poly(g, [[-0.2, 0.08, 2.3], [0.15, 0.08, 2.3], [0.15, 0.08, 2.55], [-0.2, 0.08, 2.55]], '#b8b8c4');
      { const [a, b] = pr(-0.02, 0.09, 2.3); box(g, a, b - 1, 2, 1, tw(T, 3) > 0.5 ? '#ff3030' : '#601010'); }
      // l'enfant, assis par terre à gauche, de dos (manette à la main)
      {
        const X = -0.95, Z = 2.05, bob = Math.round(Math.sin(T * pw(2)) * 0.6) * 0.01;
        poly(g, [[X - 0.28, 0, Z], [X + 0.28, 0, Z], [X + 0.24, 0.12, Z], [X - 0.24, 0.12, Z]], '#2a4a9a');
        poly(g, [[X - 0.2, 0.1, Z], [X + 0.2, 0.1, Z], [X + 0.24, 0.55 + bob, Z], [X - 0.24, 0.55 + bob, Z]], '#3aa860');
        poly(g, [[X - 0.24, 0.55 + bob, Z], [X - 0.08, 0.55 + bob, Z], [X - 0.1, 0.6 + bob, Z]], '#3aa860');
        poly(g, [[X - 0.11, 0.55 + bob, Z], [X + 0.11, 0.55 + bob, Z], [X + 0.13, 0.76 + bob, Z], [X, 0.8 + bob, Z], [X - 0.13, 0.76 + bob, Z]], '#4a2a18');
        poly(g, [[X + 0.24, 0.5 + bob, Z], [X + 0.34, 0.36, Z - 0.1], [X + 0.3, 0.32, Z - 0.1], [X + 0.2, 0.44 + bob, Z]], '#2e8a4c');
        // câble de la manette vers la console
        g.strokeStyle = '#202020'; g.lineWidth = 1; g.beginPath(); const [c0, c1] = pr(X + 0.32, 0.33, Z - 0.1), [c2, c3] = pr(-0.2, 0.04, 2.3); g.moveTo(c0, c1); g.quadraticCurveTo(c0 + 10, c3 + 6, c2, c3); g.stroke();
      }
      // lueur de l'écran sur la pièce
      g.save(); g.globalCompositeOperation = 'lighter';
      const lg = g.createRadialGradient(160, 112, 10, 160, 140, 150); lg.addColorStop(0, 'rgba(120,150,255,0.22)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(0, 0, 320, 240); g.restore();
      // tramage + couleurs 15 bits (sauf l'écran)
      const im = g.getImageData(0, 0, 320, 240), d = im.data;
      for (let y = 0; y < 240; y++) for (let x = 0; x < 320; x++) {
        const i = (y * 320 + x) * 4, b = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 8;
        for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, Math.round((d[i + c] + b) / 8) * 8));
      }
      g.putImageData(im, 0, 0);
    }, { screenOver: crt(0.5) });
  }

  // ───────── 1991 : un salon en coupe, 16 bits ─────────
  {
    const s4 = S('y1991');
    rasterLayer('y1991', (g, T) => {
      // papier peint (deux tons + petits motifs), plinthe, parquet
      box(g, 0, 0, 256, 150, '#3a2f5c');
      for (let x = 0; x < 256; x += 16) { box(g, x, 0, 8, 150, '#40346a'); for (let y = 6; y < 150; y += 16) box(g, x + 3, y, 2, 2, '#5a4a8a'); }
      box(g, 0, 146, 256, 4, '#2a1c30');
      for (let y = 150; y < 192; y += 6) { box(g, 0, y, 256, 6, y % 12 ? '#8a4c2c' : '#7c4428'); for (let x = (y * 7) % 40; x < 256; x += 40) box(g, x, y, 1, 6, '#5a3018'); }
      box(g, 0, 150, 256, 1, '#b06a3c');
      // fenêtre de nuit avec lune, étoiles, rideaux
      box(g, 18, 28, 56, 64, '#c8b890'); box(g, 21, 31, 50, 58, '#14183c');
      for (let i = 0; i < 9; i++) if (tw(T, 1 + i * 0.37, i) > 0.35) box(g, 23 + Math.floor(hash(i) * 46), 33 + Math.floor(hash(i + 3) * 40), 1, 1, i % 3 ? '#ffffff' : '#9ad0ff');
      moon(g, 56, 42, 5, '#fff4c0', '#14183c');
      box(g, 45, 31, 2, 58, '#c8b890'); box(g, 21, 59, 50, 2, '#c8b890');
      box(g, 12, 24, 12, 74, '#a03048'); box(g, 68, 24, 12, 74, '#a03048');
      for (let y = 24; y < 98; y += 4) { box(g, 14, y, 2, 2, '#c84060'); box(g, 74, y, 2, 2, '#c84060'); }
      box(g, 10, 22, 72, 3, '#6a4020');
      // étagère à droite, avec des cartouches de couleur
      box(g, 200, 40, 46, 106, '#5a3420'); box(g, 203, 43, 40, 100, '#3a2014');
      for (let r = 0; r < 4; r++) { box(g, 203, 66 + r * 25, 40, 3, '#5a3420'); for (let k = 0; k < 6; k++) box(g, 205 + k * 6, 50 + r * 25, 5, 16, ['#e04040', '#40a0e0', '#e0c040', '#60c060', '#c060c0', '#e08040'][(k + r) % 6]); }
      // lampe (lumière chaude, tramée)
      box(g, 186, 70, 3, 76, '#2a2020'); box(g, 178, 56, 18, 14, '#f0c070'); box(g, 180, 58, 14, 10, '#ffe0a0');
      for (let y = 40; y < 140; y++) for (let x = 150; x < 230; x++) { const d = Math.hypot(x - 187, (y - 64) * 1.3); if (d < 60 && (x + y) % 2 === 0 && hash(x * 7 + y) < (1 - d / 60) * 0.18) box(g, x, y, 1, 1, 'rgba(255,200,120,0.35)'); }
      // meuble télé et télé (l'écran est S)
      box(g, 96, 112, 64, 34, '#6a3c20'); box(g, 98, 114, 60, 30, '#7c4828'); box(g, 101, 122, 26, 18, '#4a2814'); box(g, 129, 122, 26, 18, '#4a2814');
      box(g, s4.x - 6, s4.y - 5, s4.w + 12, s4.h + 13, '#2a2a30'); box(g, s4.x - 5, s4.y - 4, s4.w + 10, s4.h + 11, '#45454e');
      box(g, s4.x - 2, s4.y - 2, s4.w + 4, s4.h + 4, '#18181c');
      box(g, s4.x + s4.w - 6, s4.y + s4.h + 3, 3, 2, tw(T, 3) > 0.5 ? '#40ff60' : '#106020');
      box(g, s4.x + 8, s4.y - 14, 1, 9, '#808080'); box(g, s4.x + 31, s4.y - 14, 1, 9, '#808080'); box(g, s4.x + 6, s4.y - 15, 3, 1, '#a0a0a0'); box(g, s4.x + 30, s4.y - 15, 3, 1, '#a0a0a0');
      // la console sur le meuble
      box(g, 104, 107, 22, 5, '#b8b8c8'); box(g, 106, 108, 6, 2, '#707080'); box(g, 120, 108, 2, 2, '#ff3030');
      // tapis, pouf et enfant de profil qui joue (tourné vers la télé)
      box(g, 120, 160, 110, 14, '#3a7aa0'); for (let x = 122; x < 228; x += 6) box(g, x, 166, 3, 2, '#5aa0c8');
      const bob = Math.round(tw(T, 2)) ;
      box(g, 168, 134, 40, 26, '#e05a30'); box(g, 164, 140, 48, 20, '#e05a30'); box(g, 170, 136, 36, 6, '#f07a48');
      box(g, 176, 112 + bob, 14, 24, '#3a6ae0'); box(g, 174, 128 + bob, 18, 8, '#3a6ae0');
      box(g, 176, 98 + bob, 13, 14, '#f0b890'); box(g, 175, 96 + bob, 15, 6, '#4a2810'); box(g, 186, 100 + bob, 4, 7, '#4a2810');
      box(g, 177, 104 + bob, 2, 2, '#202020');
      box(g, 168, 120 + bob, 10, 4, '#f0b890'); box(g, 164, 119 + bob, 6, 5, '#303038');
      box(g, 158, 140, 20, 8, '#2a3a8a'); box(g, 150, 146, 14, 4, '#202028');
      // câble
      g.strokeStyle = '#202024'; g.lineWidth = 1; g.beginPath(); g.moveTo(164, 122 + bob); g.quadraticCurveTo(140, 150, 124, 110); g.stroke();
      // le chat qui dort, sa queue bouge
      box(g, 40, 152, 22, 9, '#e0a040'); box(g, 58, 148, 9, 9, '#e0a040'); box(g, 59, 146, 2, 3, '#e0a040'); box(g, 65, 146, 2, 3, '#e0a040');
      box(g, 61, 151, 2, 1, '#402010'); box(g, 44, 154, 10, 2, '#c88030');
      const tail = Math.round(Math.sin(T * pw(1.2)) * 2); box(g, 34, 156 + tail, 7, 3, '#e0a040'); box(g, 32, 154 + tail * 2, 3, 3, '#e0a040');
      // lueur de l'écran
      g.save(); g.globalCompositeOperation = 'lighter';
      const lg = g.createRadialGradient(128, 96, 6, 128, 110, 110); lg.addColorStop(0, 'rgba(110,150,255,0.25)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(0, 0, 256, 192); g.restore();
    }, { screenOver: crt(0.55) });
  }

  // ───────── 1985 : une rue la nuit, 8 bits (palette de 13 couleurs) ─────────
  {
    const s5 = S('y1985');
    const C = { k: '#000000', w: '#fcfcfc', db: '#0000a8', b: '#3c50e0', lb: '#68a8fc', r: '#a81000', o: '#f83800', y: '#fca044', g: '#00a800', lg: '#b8f818', br: '#503000', gr: '#7c7c7c', lgr: '#bcbcbc', p: '#d82800' };
    const HERO = [
      '...bbbbbb...',
      '..bbbbbbbbb.',
      '..kkssssk...',
      '..kssksks...',
      '..kssssss...',
      '...sssss....',
      '....ssss....',
      '...rrbrr....',
      '..rrrbrrr...',
      '.rrrrbbrrr..',
      '.ssrybbyrss.',
      '.sssbbbbsss.',
      '...bbbbbb...',
      '..bbb..bbb..',
      '.oooo..oooo.',
      'ooooo..ooooo',
    ];
    const HC = { r: '#00a8a8', b: '#f8b800', s: '#fcbcb0', k: C.k, y: '#00a8a8', o: '#503000' };
    rasterLayer('y1985', (g, T) => {
      box(g, 0, 0, 256, 192, C.k);
      // ciel, étoiles, lune
      box(g, 0, 0, 256, 40, '#000040');
      for (let i = 0; i < 26; i++) if (tw(T, 1 + (i % 5), i) > 0.4) box(g, Math.floor(hash(i) * 256), Math.floor(hash(i + 40) * 44), 1, 1, i % 4 ? C.w : C.lb);
      moon(g, 216, 16, 6, C.y, '#000040');
      // immeubles en briques (motif de tuiles 8×8)
      const brick = (x0, y0, w, h, c1, c2) => { box(g, x0, y0, w, h, c1); for (let y = y0; y < y0 + h; y += 4) for (let x = x0 + ((y / 4) % 2) * 4; x < x0 + w; x += 8) box(g, x, y, 7, 3, c2); };
      brick(0, 48, 72, 104, C.r, '#881400'); brick(184, 40, 72, 112, '#503000', '#6c4800');
      brick(72, 32, 112, 120, '#940084', '#7c0070');
      for (const [x, y] of [[10, 60], [40, 60], [10, 96], [40, 96], [196, 54], [226, 54], [196, 90], [226, 90]]) { box(g, x, y, 18, 22, C.k); if (hash(x + y) > 0.4) box(g, x + 2, y + 2, 14, 18, tw(T, 0.5, x) > 0.2 ? C.y : C.br); }
      // enseigne « TV » qui clignote
      const on = tw(T, 2.2) > 0.25;
      box(g, 104, 38, 48, 18, C.k); box(g, 106, 40, 44, 14, on ? C.db : C.k);
      const lt = on ? C.lb : C.gr;
      box(g, 114, 43, 10, 2, lt); box(g, 118, 43, 2, 9, lt);
      box(g, 130, 43, 2, 6, lt); box(g, 140, 43, 2, 6, lt); box(g, 132, 49, 2, 2, lt); box(g, 138, 49, 2, 2, lt); box(g, 134, 51, 4, 2, lt);
      // vitrine et télé (l'écran est S)
      box(g, 94, 62, 68, 64, C.lgr); box(g, 97, 65, 62, 58, '#000058');
      box(g, s5.x - 5, s5.y - 4, s5.w + 10, s5.h + 9, C.gr); box(g, s5.x - 4, s5.y - 3, s5.w + 8, s5.h + 7, C.lgr);
      box(g, s5.x - 1, s5.y - 1, s5.w + 2, s5.h + 2, C.k);
      box(g, s5.x + 4, s5.y + s5.h + 5, 32, 14, C.br); box(g, s5.x + 6, s5.y + s5.h + 7, 28, 2, '#6c4800');
      box(g, s5.x + 34, s5.y + s5.h + 1, 2, 2, tw(T, 3) > 0.5 ? C.o : C.r);
      // trottoir et rue
      box(g, 0, 152, 256, 40, C.gr);
      for (let x = 0; x < 256; x += 16) { box(g, x, 152, 15, 15, C.lgr); box(g, x + 8, 168, 15, 15, C.lgr); }
      box(g, 0, 184, 256, 8, '#404040');
      // le héros devant la vitrine (respiration d'un pixel)
      const hx = 176, hy = 136 + (tw(T, 1.6) > 0.5 ? 1 : 0);
      HERO.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') box(g, hx + x, hy + y, 1, 1, HC[ch] ?? C.k); }));
      // lueur de la vitrine sur le trottoir (tramée)
      for (let y = 126; y < 152; y++) for (let x = 98; x < 160; x++) if ((x + y) % 4 === 0 && y > 152 - 26 + Math.abs(x - 128) * 0.3) box(g, x, y, 1, 1, '#000080');
    }, { screenOver: crt(0.5) });
  }

  // ───────── 1977 : une grosse télé, 4 couleurs par ligne ─────────
  {
    const s6 = S('y1977');
    rasterLayer('y1977', (g, T) => {
      // bandes de coucher de soleil (une couleur par bande, comme la console)
      const bands = ['#1c0c5c', '#2c1478', '#481c8c', '#6c2c98', '#a03c78', '#c85c48', '#e8882c', '#f8b040'];
      bands.forEach((c, k) => box(g, 0, k * 10, 160, 10, c));
      box(g, 0, 80, 160, 40, '#286c28'); box(g, 0, 80, 160, 3, '#48a048');
      for (let x = 0; x < 160; x += 16) box(g, x + 4, 92 + ((x / 16) % 2) * 10, 8, 2, '#1c501c');
      // soleil (rangées de pixels larges)
      for (let r = 0; r < 4; r++) box(g, 120 - 8 + r * 2, 62 - r * 3, 16 - r * 4, 3, '#f8d878');
      // la télé : grosse boîte, pieds, antennes
      box(g, s6.x - 8, s6.y - 6, s6.w + 22, s6.h + 13, '#8c5c2c');
      box(g, s6.x - 6, s6.y - 4, s6.w + 12, s6.h + 9, '#6c4418');
      box(g, s6.x - 1, s6.y - 1, s6.w + 2, s6.h + 2, '#000000');
      box(g, s6.x + s6.w + 7, s6.y + 2, 4, 4, '#d8b048'); box(g, s6.x + s6.w + 7, s6.y + 9, 4, 4, '#d8b048');
      box(g, s6.x - 4, s6.y + s6.h + 7, 4, 8, '#4c2c0c'); box(g, s6.x + s6.w + 10, s6.y + s6.h + 7, 4, 8, '#4c2c0c');
      const blink = tw(T, 2) > 0.5;
      for (let k = 0; k < 6; k++) { box(g, s6.x + 8 - k * 2, s6.y - 8 - k * 3, 2, 3, '#c8c8c8'); box(g, s6.x + 18 + k * 2, s6.y - 8 - k * 3, 2, 3, '#c8c8c8'); }
      box(g, s6.x - 4, s6.y - 27, 3, 3, blink ? '#f84040' : '#802020');
      // le joueur, bloc par bloc, avec son joystick
      const arm = tw(T, 3) > 0.5 ? 1 : 0;
      box(g, 30, 60, 8, 8, '#f8c890'); box(g, 28, 68, 12, 14, '#2858d8'); box(g, 28, 82, 4, 10, '#383838'); box(g, 36, 82, 4, 10, '#383838');
      box(g, 40, 72 + arm, 6, 3, '#f8c890'); box(g, 46, 74, 6, 6, '#202020'); box(g, 48, 68 - arm, 2, 6, '#202020'); box(g, 47, 67 - arm, 4, 2, '#e83030');
      box(g, 52, 78, 14, 1, '#202020');
    }, { screenOver: crt(0.6) });
  }

  // ───────── 1972 : deux raquettes, une balle ─────────
  {
    const [BX, BY] = P.BALL_AT, BALL = P.BALL;
    const TSTOP = 21.65;
    // la balle avance en zigzag (rebonds sur les bords) puis ralentit et s'arrête en plein vol, là où l'on plonge
    const tri = (u, a, b) => { const L = b - a, k = (((u - a) % (2 * L)) + 2 * L) % (2 * L); return a + (k < L ? k : 2 * L - k); };
    const ACC = 0.9;
    const travel = (T) => { const tau = Math.max(0, TSTOP - T); return tau > ACC ? tau - ACC / 2 : (tau * tau) / (2 * ACC); };
    const ball = (T) => { const d = travel(T); return [tri(BX - 34 * d, 9, 119), tri(BY - 21 * d, 6, 90)]; };
    P.ballAt = ball;
    const digit = { 3: ['###', '..#', '###', '..#', '###'], 2: ['###', '..#', '###', '#..', '###'] };
    rasterLayer('y1972', (g, T) => {
      box(g, 0, 0, 128, 96, '#020604');
      const ph = '#d8ffe8';
      for (let y = 2; y < 96; y += 6) box(g, 63, y, 2, 3, ph);
      const draw = (dg, x0) => digit[dg].forEach((row, y) => [...row].forEach((c, x) => c === '#' && box(g, x0 + x * 3, 6 + y * 3, 3, 3, ph)));
      draw(3, 40); draw(2, 79);
      const [bx, by] = ball(T);
      const ly = clamp(ball(T - 0.25)[1] - 6, 2, 82), ry = clamp(ball(T - 0.3)[1] - 6, 2, 82);
      box(g, 6, Math.round(ly), 2, 12, ph); box(g, 120, Math.round(ry), 2, 12, ph);
    }, {
      // la balle, en vectoriel (elle s'arrête entre deux pixels) ; à l'intérieur, une fois arrêtée : la chambre
      after(g, T, M) {
        const [bx, by] = ball(T), s = BALL * M.s;
        const X = M.ox + bx * M.s, Y = M.oy + by * M.s;
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
        // quand la balle devient grande, son blanc s'éteint autour de la chambre (un portail sombre)
        const a = 1 - sm((s - 160) / 520);
        g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(X, Y, s * 0.3, X, Y, s * 2.2); gr.addColorStop(0, `rgba(200,255,220,${0.5 * a})`); gr.addColorStop(1, 'rgba(200,255,220,0)');
        if (a > 0) { g.fillStyle = gr; g.fillRect(X - s * 2.5, Y - s * 2.5, s * 5, s * 5); }
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = `rgba(234,255,242,${a})`; g.fillRect(X - s / 2, Y - s / 2, s, s);
        g.restore();
      },
      childVisible: (T) => T >= TSTOP - 0.02,
      screenOver(g, T, R) {
        // le blanc de la balle s'efface quand elle devient grande : on entre dans la chambre
        const a = 1 - sm((R.h - 30) / 520);
        if (a <= 0) return;
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(234,255,242,${a})`; g.fillRect(R.x, R.y, R.w, R.h); g.restore();
      },
      screenFill() {},
    });
  }

  // le verre des écrans cathodiques : reflet, coins sombres, lignes de balayage ; s'efface quand l'écran remplit l'image
  function crt(strength) {
    return (g, T, R) => {
      const a = strength * (1 - sm((R.w - 220) / 800));
      if (a <= 0.01) return;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      const vg = g.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, R.w * 0.3, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.7 * a})`);
      g.fillStyle = vg; g.fillRect(R.x, R.y, R.w, R.h);
      const gr = g.createLinearGradient(R.x, R.y, R.x + R.w * 0.5, R.y + R.h * 0.7);
      gr.addColorStop(0, `rgba(255,255,255,${0.22 * a})`); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(R.x, R.y, R.w, R.h);
      if (R.h > 12) { g.fillStyle = `rgba(0,0,0,${0.22 * a})`; const n = Math.min(120, Math.round(R.h / 3)); for (let i = 0; i < n; i++) g.fillRect(R.x, R.y + (i + 0.5) * (R.h / n), R.w, Math.max(0.5, R.h / n / 3)); }
      g.restore();
    };
  }
})();
