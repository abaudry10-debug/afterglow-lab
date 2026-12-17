// Les textes et les schémas par-dessus l'image : l'accroche, la technique en cours (nom, phrase, jauge des 7),
// un petit schéma animé par technique, la fin. Tout est dessiné à l'instant t (la vidéo est filmée image par image).
(function () {
  const P = window.PLAN, { clamp, sm } = P;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const W = 1080;
  const GOLD = '#ffd23f', CYAN = '#7fe3ff', TEAL = '#3fe0b8', CORAL = '#ff8a6b', INK = '#14161f', PAPER = '#f3ecdc';
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.textBaseline = 'alphabetic';
    if (o.letter) g.letterSpacing = o.letter;
    let sc = o.scale ?? 1;
    const w = g.measureText(s).width; if (o.maxW && w * sc > o.maxW) sc = o.maxW / w;
    g.globalAlpha *= clamp(o.alpha ?? 1);
    if (o.shadow !== false) { g.shadowColor = 'rgba(10,4,20,0.8)'; g.shadowBlur = o.blur ?? 24; g.shadowOffsetY = 3; }
    g.fillStyle = o.color ?? '#f7f3ea';
    g.translate(X, Y); g.scale(sc, sc); g.fillText(s, 0, 0);
    g.restore();
  }
  function mark(g, s, X, Y, size, alpha, scale = 1, bg = GOLD) { // mot surligné
    g.save(); g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width;
    g.globalAlpha *= clamp(alpha); g.translate(X, Y); g.scale(scale, scale);
    g.shadowColor = 'rgba(10,4,20,0.5)'; g.shadowBlur = 28;
    g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2 - size * 0.16, -size * 0.88, w + size * 0.32, size * 1.12, size * 0.2); g.fill();
    g.shadowBlur = 0; g.fillStyle = INK; g.textAlign = 'center'; g.fillText(s, 0, 0); g.restore();
  }
  // la jauge des 7 techniques
  function pips(g, fill, X, Y, alpha) {
    const n = 7, sw = 70, gap = 11, h = 14, w = n * sw + (n - 1) * gap;
    g.save(); g.globalAlpha *= clamp(alpha);
    for (let i = 0; i < n; i++) {
      const f = clamp(fill - i), x = X - w / 2 + i * (sw + gap);
      g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.roundRect(x, Y, sw, h, 7); g.fill();
      if (f > 0.01) { g.fillStyle = GOLD; g.shadowColor = GOLD; g.shadowBlur = 16; g.beginPath(); g.roundRect(x, Y, Math.max(h, sw * f), h, 7); g.fill(); g.shadowBlur = 0; }
    }
    g.restore();
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // ---------- les schémas ----------
  const CARD = { x: 50, y: 1560, w: 980, h: 300 };
  function card(g, a) {
    const { x, y, w, h } = CARD;
    g.save(); g.globalAlpha *= clamp(a);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 30;
    g.fillStyle = 'rgba(14,10,26,0.80)'; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  const AREA = { x: CARD.x + 40, y: CARD.y + 34, w: CARD.w - 80, h: CARD.h - 68 };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const TAU = Math.PI * 2;

  // 1. la grille : des triangles, un compteur
  function dGrid(g, u) {
    const gx = AREA.x + 10, gy = AREA.y + 14, cols = 9, rows = 4, c = 46;
    const shown = Math.floor(clamp(u / 1.0) * cols * rows * 2 + 0.5);
    let n = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (let s = 0; s < 2; s++, n++) {
      if (n >= shown) continue;
      const x = gx + i * c, y = gy + j * c;
      const tri = s ? [[x + c, y], [x + c, y + c], [x, y + c]] : [[x, y], [x + c, y], [x, y + c]];
      g.fillStyle = s ? 'rgba(127,227,255,0.16)' : 'rgba(127,227,255,0.08)';
      g.strokeStyle = CYAN; g.lineWidth = 2;
      g.beginPath(); tri.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); g.stroke();
    }
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) if ((j * cols + i) * 2 <= shown + 2) dot(g, gx + i * c, gy + j * c, 4.5, '#fff');
    const cx = AREA.x + AREA.w - 200;
    text(g, fmt(983040 * sm(u / 1.4)), cx, AREA.y + 96, 64, { color: '#fff', shadow: false });
    text(g, 'triangles', cx, AREA.y + 146, 34, { weight: 700, color: CYAN, shadow: false, letter: '2px' });
    text(g, 'all at height 0', cx, AREA.y + 206, 30, { weight: 700, color: '#d8d3c8', shadow: false, alpha: sm((u - 0.8) / 0.3) });
  }
  // une rangée de points de la grille, vue de côté ; f(x0, u) → [x, y] de chaque point
  function row(g, f, u, o = {}) {
    const x0 = AREA.x + 20, x1 = AREA.x + AREA.w - 20, yc = AREA.y + AREA.h * 0.52, n = o.n ?? 30;
    const pts = [];
    for (let i = 0; i <= n; i++) { const X = i / n; const [dx, dy] = f(X, u); pts.push([x0 + (X + dx) * (x1 - x0), yc - dy]); }
    // l'eau sous la courbe
    g.save();
    const grd = g.createLinearGradient(0, yc - 80, 0, yc + 120); grd.addColorStop(0, o.fill0 ?? 'rgba(63,160,255,0.35)'); grd.addColorStop(1, 'rgba(63,160,255,0.02)');
    g.fillStyle = grd; g.beginPath(); g.moveTo(pts[0][0], AREA.y + AREA.h); pts.forEach((q) => g.lineTo(q[0], q[1])); g.lineTo(pts[n][0], AREA.y + AREA.h); g.closePath(); g.fill();
    g.strokeStyle = o.stroke ?? CYAN; g.lineWidth = o.lw ?? 4; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
    g.restore();
    return { pts, yc, x0, x1 };
  }
  // 2. une vague : chaque point ne fait que monter et descendre
  function dWave(g, u) {
    const A = 46 * sm(u / 0.6), ph = u * 4.2;
    const f = (X) => [0, A * Math.sin(X * TAU * 1.5 - ph)];
    const r = row(g, f, u, { n: 60 });
    const n = 15;
    for (let i = 0; i <= n; i++) {
      const X = i / n, x = r.x0 + X * (r.x1 - r.x0), y = r.yc - f(X)[1];
      g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; g.setLineDash([4, 6]);
      g.beginPath(); g.moveTo(x, r.yc - 50); g.lineTo(x, r.yc + 50); g.stroke(); g.setLineDash([]);
      dot(g, x, y, i === 6 ? 9 : 6, i === 6 ? GOLD : '#fff');
    }
    // la flèche ↕ sur le point doré
    const x = r.x0 + (6 / n) * (r.x1 - r.x0);
    g.strokeStyle = GOLD; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x - 22, r.yc + s * 62); g.lineTo(x - 22, r.yc + s * 34); g.stroke(); g.beginPath(); g.moveTo(x - 30, r.yc + s * 52); g.lineTo(x - 22, r.yc + s * 64); g.lineTo(x - 14, r.yc + s * 52); g.stroke(); }
    text(g, 'height = sin(x \u2212 time)', AREA.x + AREA.w / 2, AREA.y + AREA.h + 6, 30, { weight: 700, color: '#e8e3d8', shadow: false, alpha: sm((u - 0.6) / 0.3) });
  }
  // 3. quarante vagues : petites vagues empilées, puis leur somme
  const SUMW = [[1.0, 1, 0.0], [0.45, 2.3, 1.3], [0.28, 4.1, 2.2], [0.16, 7.3, 0.4], [0.1, 11.2, 3.1]];
  function dSum(g, u) {
    const lx = AREA.x + 8, lw = 330, k = AREA.h / SUMW.length;
    SUMW.forEach(([a, n, p], i) => {
      const al = sm((u - i * 0.12) / 0.3); if (al <= 0) return;
      const yc = AREA.y + k * (i + 0.5);
      g.save(); g.globalAlpha *= al; g.strokeStyle = i ? 'rgba(127,227,255,0.85)' : CYAN; g.lineWidth = 2.5;
      g.beginPath(); for (let s = 0; s <= 80; s++) { const X = s / 80; const y = yc - a * 18 * Math.sin(X * TAU * n * 0.8 - u * (2 + n * 0.5) + p); s ? g.lineTo(lx + X * lw, y) : g.moveTo(lx + X * lw, y); } g.stroke();
      if (i) text(g, '+', lx - 0, yc - k * 0.5 + 9, 26, { color: '#aaa', shadow: false });
      g.restore();
    });
    const b = sm((u - 0.75) / 0.35);
    text(g, '=', lx + lw + 46, AREA.y + AREA.h / 2 + 18, 64, { color: GOLD, shadow: false, alpha: b });
    if (b > 0) {
      g.save(); g.globalAlpha *= b;
      const x0 = lx + lw + 90, w = AREA.x + AREA.w - x0 - 6, yc = AREA.y + AREA.h * 0.5;
      const ys = [];
      for (let s = 0; s <= 160; s++) { const X = s / 160; let y = 0; SUMW.forEach(([a, n, p]) => { y += a * Math.sin(X * TAU * n * 0.8 * (lw / w) * 1.6 - u * (2 + n * 0.5) + p); }); ys.push([x0 + X * w, yc - y * 40]); }
      const grd = g.createLinearGradient(0, yc - 60, 0, yc + 120); grd.addColorStop(0, 'rgba(63,160,255,0.4)'); grd.addColorStop(1, 'rgba(63,160,255,0.02)');
      g.fillStyle = grd; g.beginPath(); g.moveTo(x0, AREA.y + AREA.h); ys.forEach((q) => g.lineTo(q[0], q[1])); g.lineTo(x0 + w, AREA.y + AREA.h); g.closePath(); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); ys.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
      g.restore();
    }
  }
  // 4. les crêtes pointues : chaque point roule en cercle (Gerstner, 1802)
  // la vague de Gerstner, vue de côté : x0 → x0 − Q·A·sin θ, y = A·cos θ ; les points se serrent sous les crêtes
  const GA = 44; // amplitude en pixels ; deux longueurs d'onde sur la largeur
  const gerstner = (Q, u) => (X) => { const th = X * TAU * 2 - u * 3.4; return [-Q * (GA / (AREA.w - 40)) * Math.sin(th), GA * Math.cos(th)]; };
  function dCrest(g, u) {
    const Q = sm(u / 0.9), f = gerstner(Q, u);
    const r = row(g, f, u, { n: 160, stroke: '#fff' });
    // les cercles décrits par quelques points
    const n = 8;
    for (let i = 0; i < n; i++) {
      const X = (i + 0.5) / n, cx = r.x0 + X * (r.x1 - r.x0);
      g.strokeStyle = 'rgba(255,210,63,0.45)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(cx, r.yc, Math.max(1, Q * GA), GA, 0, 0, TAU); g.stroke();
      const [dx, dy] = f(X); dot(g, cx + dx * (r.x1 - r.x0), r.yc - dy, 7, GOLD);
    }
    text(g, 'Gerstner waves (1802)', AREA.x + AREA.w / 2, AREA.y + AREA.h + 6, 30, { weight: 700, color: '#e8e3d8', shadow: false, alpha: sm((u - 0.5) / 0.3) });
  }
  // 5. Fresnel : un rayon de regard qui balaie ; la part du ciel reflété dépend de l'angle
  function dFresnel(g, u) {
    const wy = AREA.y + AREA.h * 0.62, ex = AREA.x + 70, ey = AREA.y + 34;
    const grd = g.createLinearGradient(0, wy, 0, AREA.y + AREA.h + 20); grd.addColorStop(0, 'rgba(20,90,140,0.7)'); grd.addColorStop(1, 'rgba(5,20,40,0.2)');
    g.fillStyle = grd; g.fillRect(AREA.x, wy, AREA.w, AREA.y + AREA.h + 20 - wy);
    g.strokeStyle = CYAN; g.lineWidth = 3; g.beginPath(); g.moveTo(AREA.x, wy); g.lineTo(AREA.x + AREA.w, wy); g.stroke();
    // l'œil
    g.save(); g.translate(ex, ey); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 26, 15, 0, 0, TAU); g.fill(); dot(g, 3, 1, 9, INK); g.restore();
    // le rayon : de « vers le bas » à « rasant »
    const s = sm((u - 0.2) / 1.6);
    const hitX = ex + 60 + s * (AREA.w - 220);
    const dx = hitX - ex, dy = wy - ey, L = Math.hypot(dx, dy), cosI = dy / L;
    const F = 0.02 + 0.98 * Math.pow(1 - cosI, 5);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex + 20, ey + 14); g.lineTo(hitX, wy); g.stroke();
    // reflet (vers le ciel) : épaisseur et éclat = F ; dans l'eau : 1 − F
    const rx = hitX + dx * 0.55, ry = wy - dy * 0.55;
    g.strokeStyle = `rgba(255,190,90,${0.25 + 0.75 * F})`; g.lineWidth = 2 + 10 * F; g.beginPath(); g.moveTo(hitX, wy); g.lineTo(rx, ry); g.stroke();
    g.strokeStyle = `rgba(60,170,220,${0.2 + 0.6 * (1 - F)})`; g.lineWidth = 2 + 8 * (1 - F); g.beginPath(); g.moveTo(hitX, wy); g.lineTo(hitX + dx * 0.15, wy + 70); g.stroke();
    const pct = Math.round(F * 100);
    text(g, `${pct}%`, AREA.x + AREA.w - 120, AREA.y + 78, 64, { color: GOLD, shadow: false });
    text(g, 'of the sky reflected', AREA.x + AREA.w - 120, AREA.y + 118, 28, { weight: 700, color: '#e8e3d8', shadow: false });
  }
  // 6. la lumière dans la crête : le soleil derrière une vague, la crête fine s'allume
  function dSSS(g, u) {
    const ph = u * 2.2;
    const f = (X) => [0, 46 * Math.pow(0.5 + 0.5 * Math.sin(X * TAU * 1.4 - ph), 1.6) - 10];
    const r = row(g, f, u, { n: 90, stroke: 'rgba(255,255,255,0.6)', fill0: 'rgba(16,60,90,0.9)' });
    // le soleil, bas derrière la vague
    const sx = AREA.x + AREA.w - 60, sy = r.yc - 70;
    const sg = g.createRadialGradient(sx, sy, 4, sx, sy, 70); sg.addColorStop(0, 'rgba(255,220,140,1)'); sg.addColorStop(0.3, 'rgba(255,170,80,0.6)'); sg.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 70, 0, TAU); g.fill();
    // les crêtes s'allument (plus la crête est haute et fine, plus elle laisse passer la lumière)
    const a = sm((u - 0.3) / 0.6);
    g.save(); g.globalCompositeOperation = 'lighter';
    r.pts.forEach((q, i) => {
      const h = f(i / 90)[1] + 10; const glow = Math.pow(clamp(h / 46), 3) * a;
      if (glow < 0.02) return;
      const gg = g.createRadialGradient(q[0], q[1] + 12, 2, q[0], q[1] + 12, 30); gg.addColorStop(0, `rgba(80,255,200,${0.35 * glow})`); gg.addColorStop(1, 'rgba(80,255,200,0)');
      g.fillStyle = gg; g.beginPath(); g.arc(q[0], q[1] + 12, 30, 0, TAU); g.fill();
    });
    g.restore();
    // un rayon qui traverse
    g.strokeStyle = `rgba(255,200,110,${0.7 * a})`; g.lineWidth = 3; g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(sx - 40, sy + 10); g.lineTo(AREA.x + AREA.w * 0.25, r.yc + 10); g.stroke(); g.setLineDash([]);
  }
  // 7. l'écume : là où les points de la grille se serrent
  function dFoam(g, u) {
    const f = gerstner(1, u), n = 64;
    const r = row(g, f, u, { n: 160, stroke: 'rgba(255,255,255,0.7)' });
    const a = sm((u - 0.25) / 0.4);
    for (let i = 0; i <= n; i++) {
      const X = i / n, [dx, dy] = f(X), x = r.x0 + (X + dx) * (r.x1 - r.x0), y = r.yc - dy;
      const [dx2] = f(X + 1e-3); const J = 1 + (dx2 - dx) / 1e-3; // < 1 : les points se serrent
      const foam = clamp((0.78 - J) / 0.3) * a;
      dot(g, x, y, 4 + 3 * foam, foam > 0.05 ? `rgba(255,255,255,${0.6 + 0.4 * foam})` : 'rgba(127,227,255,0.9)');
      if (foam > 0.2) { g.save(); g.globalAlpha *= foam * 0.7; for (let k = 0; k < 2; k++) dot(g, x + 9 * Math.sin(i * 7.1 + k * 2 + u * 9), y - 8 - 12 * Math.abs(Math.sin(i * 3.3 + k + u * 6)), 3.5, '#fff'); g.restore(); }
    }
    text(g, 'points squeezed together = foam', AREA.x + AREA.w / 2, AREA.y + AREA.h + 6, 30, { weight: 700, color: '#e8e3d8', shadow: false, alpha: sm((u - 0.6) / 0.3) });
  }
  const DIAG = [dGrid, dWave, dSum, dCrest, dFresnel, dSSS, dFoam];

  // des mouettes au loin (silhouettes) : chacune traverse le ciel une fois par boucle, battements entiers par boucle
  const GULLS = [[0.1, 640, 1, 34, 55, 0.0], [0.55, 560, 1, 27, 62, 0.3], [0.72, 700, -1, 21, 70, 0.6], [0.3, 760, 1, 17, 48, 0.8]];
  function gulls(g, t) {
    g.save(); g.strokeStyle = 'rgba(38,16,44,0.85)'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [x0, y0, dir, sz, flaps, ph] of GULLS) {
      const u = (((x0 + (dir * t) / P.DUR) % 1) + 1) % 1, x = -120 + u * 1320, y = y0 + 14 * Math.sin(TAU * (2 * t / P.DUR + ph));
      // battre, puis planer : les ailes suivent un sinus, aplati par moments
      const glide = 0.5 + 0.5 * Math.sin(TAU * (3 * t / P.DUR + ph));
      const f = Math.sin(TAU * (flaps * t / P.DUR + ph)) * (glide > 0.55 ? 1 : 0.25);
      const tip = -sz * (0.15 + 0.45 * f), mid = sz * 0.12 - sz * 0.2 * f;
      g.lineWidth = Math.max(2, sz * 0.14);
      g.beginPath(); g.moveTo(x - sz, y + tip); g.quadraticCurveTo(x - sz * 0.45, y + mid - sz * 0.25, x, y + sz * 0.08); g.quadraticCurveTo(x + sz * 0.45, y + mid - sz * 0.25, x + sz, y + tip); g.stroke();
    }
    g.restore();
  }
  function hook(g, a) {
    if (a <= 0) return;
    text(g, 'Every game ocean', W / 2, 262, 86, { alpha: a });
    g.save(); g.font = `900 ${86}px ${FONT}`; const w1 = g.measureText('starts ').width; g.font = `900 ${132}px ${FONT}`; const w2 = g.measureText('FLAT.').width; g.restore();
    const tot = w1 + w2 + 44, x0 = W / 2 - tot / 2;
    text(g, 'starts', x0 + w1 / 2 - 8, 400, 86, { alpha: a });
    mark(g, 'FLAT.', x0 + w1 + 30 + w2 / 2, 408, 132, a);
  }

  function draw(g, t, info) {
    g.clearRect(0, 0, W, 1920);
    t = ((t % P.DUR) + P.DUR) % P.DUR;
    const st = P.state(t);
    gulls(g, t);
    // ── l'accroche : au début et à la fin (raccord de boucle) ──
    const hookA = t < P.S0(1) - 0.15 ? 1 : t < P.S0(1) + 0.1 ? 1 - sm((t - (P.S0(1) - 0.15)) / 0.25) : t > P.BACK ? sm((t - P.BACK) / 0.45) : 0;
    hook(g, hookA);
    // ── la jauge des 7 techniques ──
    const finalA = t >= P.END - 0.1 && t < P.BACK + 0.2 ? sm((t - (P.END - 0.1)) / 0.3) * (1 - sm((t - P.BACK + 0.25) / 0.4)) : 0;
    const gaugeA = 1 - finalA;
    const fill = st.phase === 'step' ? st.step : st.phase === 'drain' ? 7 * (1 - st.drain) : 7;
    const lab = st.phase === 'step' ? `TRICK ${Math.max(1, Math.min(7, Math.floor(t / P.BAR)))} / 7` : '7 TRICKS TO MAKE IT REAL';
    text(g, lab, W / 2, 128, 30, { alpha: gaugeA, letter: '5px', weight: 800, color: '#efe9dc' });
    pips(g, fill, W / 2, 148, gaugeA);
    // ── la technique en cours ──
    for (const S of P.STEPS) {
      const t0 = P.S0(S.k), t1 = t0 + P.BAR;
      if (t < t0 - 0.05 || t >= t1) continue;
      const a = sm((t - t0 + 0.05) / 0.2) * (1 - sm((t - (t1 - 0.2)) / 0.2));
      const pop = 1 + 0.1 * (1 - sm((t - t0) / 0.3));
      text(g, S.name, W / 2, 300, S.name.length > 14 ? 86 : 104, { alpha: a, scale: pop, maxW: 1000 });
      text(g, S.line, W / 2, 376, 44, { alpha: a * sm((t - t0 - 0.12) / 0.2), weight: 700, maxW: 1000, color: PAPER });
      const u = t - t0;
      const ca = sm((u + 0.05) / 0.25) * (1 - sm((t - (t1 - 0.25)) / 0.25));
      if (ca > 0 && t1 <= P.END + 0.01) {
        card(g, ca);
        g.save(); g.globalAlpha = ca; DIAG[S.k - 1](g, u); g.restore();
      }
    }
    // ── la fin ──
    if (t >= P.LINE1 - 0.05 && t < P.BACK + 0.2) {
      const out = 1 - sm((t - (P.BACK - 0.25)) / 0.4);
      const a1 = sm((t - (P.LINE1 - 0.05)) / 0.3) * out;
      text(g, 'Not a single drop of water.', W / 2, 286, 76, { alpha: a1, maxW: 1000 });
      const a2 = sm((t - P.LINE2) / 0.2) * out;
      mark(g, 'Just math.', W / 2, 432, 124, a2, 1 + 0.08 * (1 - sm((t - P.LINE2) / 0.3)));
      text(g, 'In a game, all of it is redrawn 60 times a second.', W / 2, 1832, 38, { alpha: sm((t - P.LINE2 - 0.4) / 0.3) * out, weight: 800, color: PAPER, maxW: 980, blur: 30 });
    }
  }
  window.UI = { draw, CARD };
})();
