// Les textes et les schémas par-dessus l'image : l'accroche, la limite en cours (nom, cause, jauge des 6),
// un petit schéma animé par limite (à gauche ce que faisait la PS1, à droite la réparation), la fin.
(function () {
  const P = window.PLAN, { clamp, sm } = P;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const W = 1080;
  const GOLD = '#ffd23f', CYAN = '#7fe3ff', RED = '#ff7468', INK = '#14161f';
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.textBaseline = 'alphabetic';
    if (o.letter) g.letterSpacing = o.letter;
    let sc = o.scale ?? 1;
    const w = g.measureText(s).width; if (o.maxW && w * sc > o.maxW) sc = o.maxW / w;
    g.globalAlpha = clamp(o.alpha ?? 1);
    if (o.shadow !== false) { g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = o.blur ?? 22; g.shadowOffsetY = 3; }
    g.fillStyle = o.color ?? '#f7f3ea';
    g.translate(X, Y); g.scale(sc, sc); g.fillText(s, 0, 0);
    g.restore();
  }
  function mark(g, s, X, Y, size, alpha, scale = 1, bg = GOLD) { // mot surligné
    g.save(); g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width;
    g.globalAlpha = clamp(alpha); g.translate(X, Y); g.scale(scale, scale);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 26;
    g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2 - size * 0.16, -size * 0.88, w + size * 0.32, size * 1.12, size * 0.2); g.fill();
    g.shadowBlur = 0; g.fillStyle = INK; g.textAlign = 'center'; g.fillText(s, 0, 0); g.restore();
  }
  // la jauge des 6 limites : une pastille par limite, dorée quand elle est réparée
  function pips(g, fixed, X, Y, alpha) {
    const n = 6, sw = 78, gap = 12, h = 14, w = n * sw + (n - 1) * gap;
    g.save(); g.globalAlpha = clamp(alpha);
    for (let i = 0; i < n; i++) {
      const f = clamp(fixed - i), x = X - w / 2 + i * (sw + gap);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.roundRect(x, Y, sw, h, 7); g.fill();
      if (f > 0) { g.fillStyle = GOLD; g.shadowColor = GOLD; g.shadowBlur = 16; g.beginPath(); g.roundRect(x, Y, sw * f, h, 7); g.fill(); g.shadowBlur = 0; }
    }
    g.restore();
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // ---------- les schémas ----------
  const CARD = { x: 50, y: 1548, w: 980, h: 312 };
  function card(g, a, split = true, labels = ['PS1 (1994)', 'FIXED']) {
    const { x, y, w, h } = CARD;
    g.save(); g.globalAlpha = clamp(a);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 30;
    g.fillStyle = 'rgba(12,13,22,0.80)'; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2; g.stroke();
    if (split) {
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(x + w / 2, y + 24); g.lineTo(x + w / 2, y + h - 24); g.stroke();
      text(g, labels[0], x + w / 4, y + 50, 30, { weight: 800, color: RED, letter: '3px', shadow: false });
      text(g, labels[1], x + (3 * w) / 4, y + 50, 30, { weight: 800, color: CYAN, letter: '3px', shadow: false });
    }
    g.restore();
  }
  // un panneau : la zone de dessin de la moitié gauche (s = 0) ou droite (s = 1)
  const panel = (s) => ({ x: CARD.x + (s ? CARD.w / 2 : 0) + 34, y: CARD.y + 70, w: CARD.w / 2 - 68, h: CARD.h - 92 });

  // 1. pas de décimales : les coins sautent de point en point de la grille
  function dSnap(g, u, s) {
    const p = panel(s), c = 30, cols = Math.floor(p.w / c), rows = Math.floor(p.h / c);
    const ox = p.x + (p.w - cols * c) / 2, oy = p.y + (p.h - rows * c) / 2;
    g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1.5;
    for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(ox + i * c, oy); g.lineTo(ox + i * c, oy + rows * c); g.stroke(); }
    for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(ox, oy + j * c); g.lineTo(ox + cols * c, oy + j * c); g.stroke(); }
    const base = [[0.18, 0.78], [0.82, 0.62], [0.42, 0.16]];
    const pts = base.map(([bx, by], i) => [ox + (bx * cols + 0.9 * Math.sin(u * 2.1 + i * 2.1)) * c, oy + (by * rows + 0.7 * Math.cos(u * 1.7 + i)) * c]);
    const snap = (q) => [ox + Math.round((q[0] - ox) / c) * c, oy + Math.round((q[1] - oy) / c) * c];
    const draw = s ? pts : pts.map(snap);
    g.fillStyle = s ? 'rgba(127,227,255,0.42)' : 'rgba(255,116,104,0.42)';
    g.strokeStyle = s ? CYAN : RED; g.lineWidth = 3;
    g.beginPath(); draw.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); g.stroke();
    if (!s) { g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; for (const q of pts) { g.beginPath(); g.arc(q[0], q[1], 7, 0, 7); g.stroke(); } }
    g.fillStyle = '#fff'; for (const q of draw) { g.beginPath(); g.arc(q[0], q[1], 6, 0, 7); g.fill(); }
    const q = pts[0], v = s ? ((q[0] - ox) / c).toFixed(2) : String(Math.round((q[0] - ox) / c));
    text(g, `x = ${v}`, p.x + p.w / 2, p.y + p.h + 10, 30, { weight: 700, color: '#e8e3d8', shadow: false });
  }
  // 2. pas de perspective : la texture d'une dalle, plaquée à plat (affine) ou avec la profondeur
  function dAffine(g, u, s) {
    const p = panel(s);
    const tilt = 0.5 + 0.18 * Math.sin(u * 1.6);
    const cx = p.x + p.w / 2, bw = p.w * 0.86, tw = bw * (0.36 + 0.14 * (1 - tilt)), top = p.y + 8 + 40 * tilt, bot = p.y + p.h - 26;
    const Q = [[cx - bw / 2, bot], [cx + bw / 2, bot], [cx + tw / 2, top], [cx - tw / 2, top]]; // uv (0,0) (1,0) (1,1) (0,1)
    // perspective : les profondeurs des 4 coins (le bas est près, le haut loin)
    const wN = 1, wF = bw / tw;
    const Wc = [wN, wN, wF, wF];
    const persp = (a, b) => { // uv → écran, interpolation correcte
      const k = [(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b];
      let sx = 0, sy = 0, sw = 0; for (let i = 0; i < 4; i++) { const t = k[i] / Wc[i]; sx += Q[i][0] * t; sy += Q[i][1] * t; sw += t; } return [sx / sw, sy / sw];
    };
    const affine = (a, b) => { // uv → écran, triangle par triangle, sans la profondeur (comme la PS1)
      if (a >= b) { const l0 = 1 - a, l1 = a - b, l2 = b; return [Q[0][0] * l0 + Q[1][0] * l1 + Q[2][0] * l2, Q[0][1] * l0 + Q[1][1] * l1 + Q[2][1] * l2]; }
      const l0 = 1 - b, l2 = a, l3 = b - a; return [Q[0][0] * l0 + Q[2][0] * l2 + Q[3][0] * l3, Q[0][1] * l0 + Q[2][1] * l2 + Q[3][1] * l3];
    };
    const map = s ? persp : affine, N = 4, SUB = 8;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      g.fillStyle = (i + j) % 2 ? '#1d3b35' : '#efe6d3';
      g.beginPath();
      const edge = [];
      for (let k = 0; k <= SUB; k++) edge.push([(i + k / SUB) / N, j / N]);
      for (let k = 0; k <= SUB; k++) edge.push([(i + 1) / N, (j + k / SUB) / N]);
      for (let k = 0; k <= SUB; k++) edge.push([(i + 1 - k / SUB) / N, (j + 1) / N]);
      for (let k = 0; k <= SUB; k++) edge.push([i / N, (j + 1 - k / SUB) / N]);
      edge.forEach(([a, b], n) => { const [x, y] = map(a, b); n ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath(); g.fill();
    }
    g.strokeStyle = s ? CYAN : RED; g.lineWidth = 3; g.beginPath(); Q.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.stroke();
    if (!s) { g.setLineDash([10, 8]); g.beginPath(); g.moveTo(Q[0][0], Q[0][1]); g.lineTo(Q[2][0], Q[2][1]); g.stroke(); g.setLineDash([]); }
  }
  // 3. pas de tampon de profondeur : une distance par triangle (la PS1) ou une par pixel
  const depthCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  function dDepth(g, u, s) {
    const p = panel(s), px = 6, cw = Math.floor(p.w / px), ch = Math.floor((p.h - 34) / px);
    depthCanvas.width = cw; depthCanvas.height = ch;
    const c2 = depthCanvas.getContext('2d'), img = c2.createImageData(cw, ch);
    const ang = 0.55 * Math.sin(u * 1.3);
    // deux triangles qui se traversent ; profondeurs linéaires (plans)
    const A = { pts: [[0.05, 0.85], [0.95, 0.65], [0.5, 0.05]], z: (x, y) => 0.5 + (x - 0.5) * (0.6 * Math.cos(ang)), col: [255, 116, 104] };
    const B = { pts: [[0.1, 0.2], [0.92, 0.3], [0.45, 0.98]], z: (x, y) => 0.5 - (x - 0.5) * 0.45 + (y - 0.5) * 0.1, col: [127, 227, 255] };
    const inside = (T, x, y) => { const [a, b, c] = T.pts; const e = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); const d1 = e(a, b), d2 = e(b, c), d3 = e(c, a); return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0); };
    const avg = (T) => T.pts.reduce((s, q) => s + T.z(q[0], q[1]), 0) / 3;
    const order = avg(A) > avg(B) ? [A, B] : [B, A]; // du plus loin au plus près
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const x = (i + 0.5) / cw, y = (j + 0.5) / ch;
      let col = null, best = 9;
      if (s) { for (const T of [A, B]) if (inside(T, x, y) && T.z(x, y) < best) { best = T.z(x, y); col = T.col.map((v) => v * (1.15 - 0.6 * T.z(x, y))); } }
      else { for (const T of order) if (inside(T, x, y)) col = T.col.map((v) => v * (1.15 - 0.6 * avg(T))); }
      const o = (j * cw + i) * 4;
      if (col) { img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255; }
    }
    c2.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(depthCanvas, p.x + (p.w - cw * px) / 2, p.y, cw * px, ch * px); g.imageSmoothingEnabled = true;
    text(g, s ? '1 distance per pixel' : '1 distance per triangle', p.x + p.w / 2, p.y + p.h + 10, 30, { weight: 700, color: '#e8e3d8', shadow: false });
  }
  // 4. 15 bits : 32 niveaux par couleur et la trame 4 × 4 de la console, ou 256 niveaux
  const DM = [-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2];
  function dColor(g, u, s) {
    const p = panel(s), px = 5, cw = Math.floor(p.w / px), ch = Math.floor((p.h - 34) / px);
    depthCanvas.width = cw; depthCanvas.height = ch;
    const c2 = depthCanvas.getContext('2d'), img = c2.createImageData(cw, ch);
    const c0 = [44, 22, 74], c1 = [255, 150, 62], sh = 0.08 * Math.sin(u * 1.5);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const t = clamp(i / (cw - 1) * 0.9 + 0.05 + sh * (j / ch)), o = (j * cw + i) * 4;
      for (let k = 0; k < 3; k++) {
        let v = c0[k] + (c1[k] - c0[k]) * Math.pow(t, 1.2) * (0.75 + 0.25 * (1 - j / ch));
        if (!s) v = Math.floor(clamp(v + DM[(j & 3) * 4 + (i & 3)], 0, 255) / 8) * 8;
        img.data[o + k] = v;
      }
      img.data[o + 3] = 255;
    }
    c2.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(depthCanvas, p.x + (p.w - cw * px) / 2, p.y, cw * px, ch * px); g.imageSmoothingEnabled = true;
    text(g, s ? '16.7 million colors' : '32,768 colors', p.x + p.w / 2, p.y + p.h + 10, 30, { weight: 700, color: '#e8e3d8', shadow: false });
  }
  // 5. la définition : 320 × 240 à côté d'un écran de téléphone, à la même échelle
  function dRes(g, u) {
    const { x, y, h } = CARD, k = (h - 70) / 1920, phw = 1080 * k, phh = 1920 * k;
    const px = x + 70, py = y + 38;
    g.strokeStyle = CYAN; g.lineWidth = 3; g.fillStyle = 'rgba(127,227,255,0.10)';
    g.beginPath(); g.roundRect(px, py, phw, phh, 12); g.fill(); g.stroke();
    const sw = 320 * k, shh = 240 * k, a = sm(u / 0.6);
    g.fillStyle = RED; g.globalAlpha = a; g.fillRect(px + phw / 2 - sw / 2, py + phh / 2 - shh / 2, sw, shh); g.globalAlpha = 1;
    const cx = x + 640;
    text(g, 'PS1', cx - 150, y + 86, 30, { weight: 800, color: RED, letter: '3px', shadow: false });
    text(g, fmt(76800), cx - 150, y + 150, 58, { color: '#fff', shadow: false });
    text(g, 'YOUR PHONE', cx + 150, y + 86, 30, { weight: 800, color: CYAN, letter: '3px', shadow: false });
    text(g, fmt(2073600 * sm((u - 0.3) / 1.0)), cx + 150, y + 150, 58, { color: '#fff', shadow: false });
    text(g, 'pixels on screen', cx, y + 214, 30, { weight: 700, color: '#d8d3c8', shadow: false });
    const b = sm((u - 1.1) / 0.3);
    if (b > 0) text(g, '27\u00d7 more', cx, y + 272, 44, { alpha: b, color: GOLD, shadow: false });
  }
  // 6. la mémoire vidéo : 1 Mo pour l'écran ET les textures ; une seule texture d'aujourd'hui pèse 4 Mo
  function dVram(g, u) {
    const p = panel(0), vw = p.w, vh = vw / 2; // 1024 × 512 « pixels » de 16 bits = 1 Mo
    const vx = p.x, vy = p.y + 8;
    const k = vw / 1024;
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(vx, vy, vw, vh);
    // deux écrans (double tampon) de 320 × 240
    g.fillStyle = 'rgba(255,116,104,0.55)'; g.fillRect(vx, vy, 320 * k, 240 * k); g.fillRect(vx, vy + 240 * k, 320 * k, 240 * k);
    g.fillStyle = '#fff'; g.font = `800 20px ${FONT}`; g.textAlign = 'center'; g.fillText('SCREEN', vx + 160 * k, vy + 128 * k); g.fillText('SCREEN', vx + 160 * k, vy + 368 * k);
    // les textures, 64 × 64, qui remplissent le reste
    const n = Math.floor(sm(u / 1.6) * 88);
    const hues = ['#c9a27a', '#e8dcc6', '#355e52', '#8a5a3a', '#7d2a2a', '#5a7a3a', '#b98a4a', '#9aa3b8'];
    let i = 0;
    for (let ty = 0; ty < 8 && i < n; ty++) for (let tx = 5; tx < 16 && i < n; tx++, i++) { g.fillStyle = hues[(tx * 3 + ty * 5) % hues.length]; g.fillRect(vx + tx * 64 * k + 1, vy + ty * 64 * k + 1, 64 * k - 2, 64 * k - 2); }
    g.strokeStyle = RED; g.lineWidth = 3; g.strokeRect(vx, vy, vw, vh);
    text(g, 'all of it: 1 MB', p.x + p.w / 2, vy + vh + 50, 28, { weight: 700, color: '#e8e3d8', shadow: false });
    // à droite : une texture d'aujourd'hui (1024 × 1024, 4 Mo), à la même échelle de mémoire que la carte de gauche
    const q = panel(1), side = Math.sqrt(4) * Math.sqrt(vw * vh); // 4× l'aire de la carte PS1
    const sc = Math.min(1, (q.h - 30) / side) ;
    const s2 = side * sc, qx = q.x + q.w / 2 - s2 / 2, qy = q.y - 4;
    const a = sm((u - 0.5) / 0.5);
    g.globalAlpha = a;
    const grd = g.createLinearGradient(qx, qy, qx + s2, qy + s2); grd.addColorStop(0, '#e9dcc0'); grd.addColorStop(1, '#a57d55');
    g.fillStyle = grd; g.fillRect(qx, qy, s2, s2);
    g.strokeStyle = CYAN; g.lineWidth = 3; g.strokeRect(qx, qy, s2, s2);
    // la carte PS1 entière, posée dessus à la même échelle
    g.strokeStyle = RED; g.setLineDash([8, 6]); g.strokeRect(qx + 8, qy + 8, vw * sc, vh * sc); g.setLineDash([]);
    g.fillStyle = RED; g.font = `800 18px ${FONT}`; g.textAlign = 'center'; g.fillText('ALL OF PS1', qx + 8 + vw * sc / 2, qy + 14 + vh * sc / 2);
    g.globalAlpha = 1;
    text(g, '1 texture today: 4 MB', q.x + q.w / 2, vy + vh + 50, 28, { alpha: a, weight: 700, color: '#e8e3d8', shadow: false });
  }
  const DIAG = [dSnap, dAffine, dDepth, dColor, null, null];

  function draw(g, t, info) {
    g.clearRect(0, 0, W, 1920);
    const st = P.state(t);
    t = ((t % P.DUR) + P.DUR) % P.DUR;
    // ── l'accroche : au début, et de nouveau à la fin (raccord de boucle) ──
    const T1w = P.T_OF(1) - P.WIPE;
    const hookA = t < T1w ? 1 : t < T1w + 0.25 ? 1 - sm((t - T1w) / 0.25) : t > P.BACK1 - 0.1 ? sm((t - (P.BACK1 - 0.1)) / 0.3) : 0;
    if (hookA > 0) {
      text(g, 'Why did PS1 games', W / 2, 262, 82, { alpha: hookA });
      g.save(); g.font = `900 ${82}px ${FONT}`; const w1 = g.measureText('look like ').width; g.font = `900 ${128}px ${FONT}`; const w2 = g.measureText('THIS?').width; g.restore();
      const tot = w1 + w2 + 44, x0 = W / 2 - tot / 2;
      text(g, 'look like', x0 + w1 / 2 - 6, 396, 82, { alpha: hookA });
      mark(g, 'THIS?', x0 + w1 + 30 + w2 / 2, 404, 128, hookA);
    }
    // la jauge des 6 limites : visible dès l'accroche (la promesse), remplie au fil des réparations
    const pipA = t < 0.25 ? 1 : t > P.SAME - 0.3 && t < P.BACK1 ? 1 - sm((t - (P.SAME - 0.3)) / 0.3) : 1;
    const lab = st.fixed < 0.5 ? '6 HARDWARE LIMITS' : `FIXED ${Math.min(6, Math.floor(st.fixed + 0.02))} / 6`;
    const inFinal = t >= P.LIGHT0 - 0.4 && t < P.BACK1;
    if (!inFinal || t < P.SAME - 0.3) {
      const a = inFinal ? pipA : (t > P.BACK0 ? 0 : 1);
      text(g, inFinal ? 'FIXED 6 / 6' : lab, W / 2, 128, 30, { alpha: a * (t > P.BACK1 - 0.1 || t < T1w + 0.3 ? 1 : 1), letter: '5px', weight: 800, color: '#efe9dc' });
      pips(g, st.fixed, W / 2, 148, a);
    } else if (t > P.BACK1 - 0.1) { text(g, '6 HARDWARE LIMITS', W / 2, 128, 30, { alpha: hookA, letter: '5px', weight: 800, color: '#efe9dc' }); pips(g, 0, W / 2, 148, hookA); }
    // ── la limite en cours ──
    for (const F of P.FIXES) {
      const t0 = P.T_OF(F.k) - P.WIPE, t1 = P.T_OF(F.k) + P.BAR - P.WIPE;
      if (t < t0 || t >= t1 || t >= P.LIGHT0 - 0.2) continue;
      const end = Math.min(t1, P.LIGHT0 - 0.2);
      const a = sm((t - t0) / 0.2) * (1 - sm((t - (end - 0.22)) / 0.22));
      const pop = 1 + 0.1 * (1 - sm((t - t0) / 0.3));
      text(g, F.name, W / 2, 300, 100, { alpha: a, scale: pop, maxW: 1000 });
      text(g, F.line, W / 2, 378, 44, { alpha: a * sm((t - t0 - 0.12) / 0.2), weight: 700, maxW: 1000, color: '#f3ecdc' });
      // le schéma
      const u = t - t0;
      const ca = sm(u / 0.25) * (1 - sm((t - (end - 0.25)) / 0.25));
      if (ca > 0) {
        const split = F.k <= 4 || F.k === 6;
        card(g, ca, split, F.k === 6 ? ['PS1 VIDEO RAM', 'TODAY'] : undefined);
        g.save(); g.globalAlpha = ca;
        if (F.k === 5) dRes(g, u); else if (F.k === 6) dVram(g, u); else { DIAG[F.k - 1](g, u, 0); DIAG[F.k - 1](g, u, 1); }
        g.restore();
      }
    }
    // ── la lumière moderne ──
    if (t >= P.LIGHT0 - 0.1 && t < P.SAME) {
      const a = sm((t - (P.LIGHT0 - 0.1)) / 0.25) * (1 - sm((t - (P.SAME - 0.3)) / 0.3));
      const yr = Math.round(1994 + 32 * sm((t - P.LIGHT0) / (P.LIGHT1 - P.LIGHT0)));
      mark(g, '+ 32 YEARS', W / 2, 310, 100, a, 1 + 0.08 * (1 - sm((t - P.LIGHT0) / 0.3)));
      text(g, 'Light. Shadows. Reflections.', W / 2, 394, 46, { alpha: a * sm((t - P.LIGHT0 - 0.15) / 0.25), weight: 700 });
      text(g, String(yr), W / 2, 1820, 44, { alpha: a, weight: 800, letter: '8px', color: GOLD });
    }
    if (t >= P.SAME - 0.05 && t < P.BACK0 + 0.25) {
      const a = sm((t - (P.SAME - 0.05)) / 0.25) * (1 - sm((t - (P.BACK0 - 0.1)) / 0.3));
      text(g, `Same ${fmt(info.triangles)} triangles.`, W / 2, 268, 76, { alpha: a, maxW: 1000 });
      mark(g, '32 years apart.', W / 2, 398, 110, a * sm((t - P.SAME - 0.3) / 0.2), 1 + 0.06 * (1 - sm((t - P.SAME - 0.3) / 0.3)));
    }
  }
  window.UI = { draw, CARD };
})();
