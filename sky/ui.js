// Les textes et les schémas par-dessus l'image : l'accroche, l'altimètre (altitude + part de l'air sous nous), l'échelle des altitudes,
// l'étape en cours (titre, phrase, petit schéma animé), la fin. Tout est dessiné à l'instant t (filmé image par image).
(function () {
  const P = window.PLAN, { clamp, sm, lerp } = P;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const W = 1080, TAU = Math.PI * 2;
  const GOLD = '#ffd23f', SKY = '#6fb6ff', BLUE = '#4f8dff', RED = '#ff5a4a', GREEN = '#5fe08a', ORANGE = '#ff9a3c', INK = '#14161f', PAPER = '#f3ecdc';
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.textBaseline = 'alphabetic';
    if (o.letter) g.letterSpacing = o.letter;
    let sc = o.scale ?? 1;
    const w = g.measureText(s).width; if (o.maxW && w * sc > o.maxW) sc = o.maxW / w;
    g.globalAlpha *= clamp(o.alpha ?? 1);
    if (o.shadow !== false) { g.shadowColor = 'rgba(4,6,16,0.85)'; g.shadowBlur = o.blur ?? 24; g.shadowOffsetY = 3; }
    g.fillStyle = o.color ?? '#f7f3ea';
    g.translate(X, Y); g.scale(sc, sc); g.fillText(s, 0, 0);
    g.restore();
  }
  function mark(g, s, X, Y, size, alpha, scale = 1, bg = '#000', fg = '#fff') { // mot dans une pastille
    g.save(); g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width;
    g.globalAlpha *= clamp(alpha); g.translate(X, Y); g.scale(scale, scale);
    g.shadowColor = 'rgba(120,180,255,0.55)'; g.shadowBlur = 40;
    g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2 - size * 0.18, -size * 0.9, w + size * 0.36, size * 1.16, size * 0.2); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.fillText(s, 0, 0); g.restore();
  }
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  function arrow(g, x0, y0, x1, y1, c, lw = 4, head = 14) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.strokeStyle = c; g.fillStyle = c; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * head * 0.6, y1 - Math.sin(a) * head * 0.6); g.stroke();
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - head * Math.cos(a - 0.45), y1 - head * Math.sin(a - 0.45)); g.lineTo(x1 - head * Math.cos(a + 0.45), y1 - head * Math.sin(a + 0.45)); g.closePath(); g.fill();
  }

  // ---------- l'air au-dessus de nous (atmosphère type ; pression relative, interpolée en log) ----------
  const PRESS = [[0, 1], [1, 0.887], [2, 0.785], [3, 0.692], [5, 0.533], [5.5, 0.5], [8, 0.352], [10, 0.262], [12, 0.191], [15, 0.12], [20, 0.054], [25, 0.0251], [30, 0.0118], [35, 0.0056], [40, 0.0028], [50, 0.00079], [60, 0.00022], [70, 5.2e-5], [80, 1.04e-5], [90, 1.8e-6], [100, 3.2e-7], [150, 4.5e-9], [200, 8.5e-10], [400, 1.4e-11], [500, 3e-12]];
  function airAbove(h) {
    if (h <= 0) return 1;
    for (let i = 0; i < PRESS.length - 1; i++) {
      const [h0, p0] = PRESS[i], [h1, p1] = PRESS[i + 1];
      if (h <= h1) return Math.exp(lerp(Math.log(p0), Math.log(p1), (h - h0) / (h1 - h0)));
    }
    return 0;
  }
  function fmtAlt(h) {
    if (h < 10) return h.toFixed(h < 1 ? 2 : 1);
    return Math.round(h).toLocaleString('en-US');
  }
  function fmtBelow(h) {
    const below = 100 * (1 - airAbove(h));
    if (below < 99) return below.toFixed(0);
    if (below < 99.99) return below.toFixed(2).replace(/0$/, '');
    return '99.99+';
  }

  // ---------- l'échelle des altitudes (à droite, logarithmique) ----------
  const RAIL = { x: 1012, y0: 1500, y1: 600, h0: 0.15, h1: 500 };
  const railY = (h) => lerp(RAIL.y0, RAIL.y1, Math.log(Math.max(h, RAIL.h0) / RAIL.h0) / Math.log(RAIL.h1 / RAIL.h0));
  const MARKS = [[2, 'CLOUDS'], [8.8, 'EVEREST'], [11, 'AIRLINERS'], [100, 'SPACE'], [400, 'SPACE STATION']];
  function rail(g, h, a) {
    if (a <= 0) return;
    g.save(); g.globalAlpha *= a;
    const y = railY(h);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 6; g.beginPath(); g.moveTo(RAIL.x, RAIL.y0); g.lineTo(RAIL.x, RAIL.y1); g.stroke();
    const grd = g.createLinearGradient(0, RAIL.y0, 0, RAIL.y1); grd.addColorStop(0, '#9fd2ff'); grd.addColorStop(0.55, '#3b63d8'); grd.addColorStop(0.75, '#141a40'); grd.addColorStop(1, '#000');
    g.strokeStyle = grd; g.lineWidth = 6; g.beginPath(); g.moveTo(RAIL.x, RAIL.y0); g.lineTo(RAIL.x, y); g.stroke();
    for (const [mh, name] of MARKS) {
      const my = railY(mh), reached = h >= mh * 0.98, big = mh === 100;
      g.fillStyle = reached ? '#fff' : 'rgba(255,255,255,0.55)';
      g.fillRect(RAIL.x - (big ? 22 : 14), my - 1.5, big ? 44 : 28, 3);
      text(g, name, RAIL.x - 30, my + 9, big ? 26 : 22, { align: 'right', weight: 800, letter: '2px', alpha: reached ? 1 : 0.65, color: big ? GOLD : '#e9e4da', blur: 14 });
    }
    // le curseur
    g.shadowColor = GOLD; g.shadowBlur = 24; dot(g, RAIL.x, y, 12, GOLD); g.shadowBlur = 0; dot(g, RAIL.x, y, 5, '#fff');
    g.restore();
  }
  // ---------- l'altimètre (en haut) ----------
  function meter(g, h, a) {
    if (a <= 0) return;
    text(g, 'ALTITUDE', 290, 120, 26, { weight: 800, letter: '5px', alpha: a * 0.9, color: '#d9e6ff' });
    text(g, fmtAlt(h) + ' km', 290, 196, 74, { alpha: a, color: '#fff' });
    text(g, 'AIR BELOW YOU', 790, 120, 26, { weight: 800, letter: '5px', alpha: a * 0.9, color: '#d9e6ff' });
    text(g, fmtBelow(h) + '%', 790, 196, 74, { alpha: a, color: GOLD });
  }

  // ---------- les schémas (carte en bas) ----------
  const CARD = { x: 50, y: 1560, w: 980, h: 300 };
  const AREA = { x: CARD.x + 40, y: CARD.y + 30, w: CARD.w - 80, h: CARD.h - 60 };
  function card(g, a) {
    const { x, y, w, h } = CARD;
    g.save(); g.globalAlpha *= clamp(a);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 30;
    g.fillStyle = 'rgba(8,12,28,0.80)'; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  const lbl = (g, s, x, y, c = '#e8e3d8', size = 28, align = 'center', a = 1) => text(g, s, x, y, size, { weight: 800, color: c, shadow: false, align, alpha: a });
  // une molécule d'air
  const molecule = (g, x, y, r = 13) => { dot(g, x - r * 0.45, y, r * 0.7, '#cfe3ff'); dot(g, x + r * 0.45, y, r * 0.7, '#cfe3ff'); };
  // un rayon de soleil : trois couleurs serrées (blanc)
  function beam(g, x0, y, x1, cols = [RED, GREEN, BLUE], lw = 5) {
    cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y + (i - 1) * lw); g.lineTo(x1, y + (i - 1) * lw); g.stroke(); });
  }
  function sunIcon(g, x, y, r = 30) {
    const s = g.createRadialGradient(x, y, 2, x, y, r * 2); s.addColorStop(0, 'rgba(255,240,200,1)'); s.addColorStop(0.4, 'rgba(255,210,120,0.6)'); s.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = s; g.beginPath(); g.arc(x, y, r * 2, 0, TAU); g.fill(); dot(g, x, y, r * 0.6, '#fff6dc');
  }
  // 1. pourquoi bleu : le bleu rebondit partout, le rouge passe tout droit
  function dBlue(g, u) {
    const cx = AREA.x + 430, cy = AREA.y + 120;
    sunIcon(g, AREA.x + 40, cy);
    const reach = sm(u / 0.5);
    beam(g, AREA.x + 80, cy, lerp(AREA.x + 80, cx - 18, reach));
    molecule(g, cx, cy, 16);
    if (u > 0.45) {
      const v = sm((u - 0.45) / 0.6);
      // le rouge continue
      g.strokeStyle = RED; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + 18, cy); g.lineTo(cx + 18 + v * 240, cy); g.stroke();
      // le bleu part dans toutes les directions (6×), le rouge à peine
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.26, L = 30 + v * 105;
        if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue;
        arrow(g, cx + Math.cos(a) * 26, cy + Math.sin(a) * 26, cx + Math.cos(a) * L, cy + Math.sin(a) * L, BLUE, 4, 12);
      }
      arrow(g, cx + Math.cos(2.2) * 26, cy + Math.sin(2.2) * 26, cx + Math.cos(2.2) * (20 + v * 40), cy + Math.sin(2.2) * (20 + v * 40), RED, 3, 10);
    }
    const a2 = sm((u - 0.9) / 0.3);
    lbl(g, 'blue: bounced all over the sky', AREA.x + AREA.w - 10, AREA.y + 40, SKY, 28, 'right', a2);
    lbl(g, 'red: mostly goes straight', AREA.x + AREA.w - 10, cy + 46, RED, 28, 'right', a2);
    lbl(g, 'short waves scatter more (1/\u03bb\u2074)', AREA.x + AREA.w - 10, AREA.y + AREA.h - 4, '#bfc8dc', 26, 'right', sm((u - 1.3) / 0.3));
  }
  // 2. pourquoi les nuages sont blancs : une grosse goutte renvoie toutes les couleurs pareil
  function dWhite(g, u) {
    const cx = AREA.x + 450, cy = AREA.y + 118;
    sunIcon(g, AREA.x + 40, cy);
    beam(g, AREA.x + 80, cy, lerp(AREA.x + 80, cx - 58, sm(u / 0.5)));
    // la goutte
    g.save(); g.translate(cx, cy);
    const dg = g.createRadialGradient(-14, -18, 6, 0, 0, 64); dg.addColorStop(0, 'rgba(230,245,255,0.95)'); dg.addColorStop(1, 'rgba(120,170,230,0.6)');
    g.fillStyle = dg; g.beginPath(); g.moveTo(0, -78); g.bezierCurveTo(40, -30, 58, 0, 58, 20); g.arc(0, 20, 58, 0, Math.PI); g.bezierCurveTo(-58, 0, -40, -30, 0, -78); g.fill();
    g.restore();
    if (u > 0.45) {
      const v = sm((u - 0.45) / 0.6);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.35, L = 74 + v * 70;
        [RED, GREEN, BLUE].forEach((c, k) => {
          const aa = a + (k - 1) * 0.07;
          arrow(g, cx + Math.cos(aa) * 66, cy + 10 + Math.sin(aa) * 66, cx + Math.cos(aa) * L, cy + 10 + Math.sin(aa) * L, c, 3, 9);
        });
      }
    }
    const a2 = sm((u - 0.9) / 0.3);
    lbl(g, 'a cloud drop is', AREA.x + AREA.w - 10, AREA.y + 70, '#e8e3d8', 28, 'right', a2);
    lbl(g, '~20\u00d7 wider than a', AREA.x + AREA.w - 10, AREA.y + 110, '#e8e3d8', 28, 'right', a2);
    lbl(g, 'light wave: all colors', AREA.x + AREA.w - 10, AREA.y + 150, '#e8e3d8', 28, 'right', a2);
    lbl(g, 'bounce the same', AREA.x + AREA.w - 10, AREA.y + 190, '#e8e3d8', 28, 'right', a2);
    lbl(g, '= white', AREA.x + AREA.w - 10, AREA.y + 236, '#fff', 34, 'right', sm((u - 1.2) / 0.3));
  }
  // 3. la moitié de l'air est sous nous : une colonne d'air (de plus en plus rare en montant)
  const COLDOTS = (() => { const r = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 160; i++) { const p = rnd(); r.push([rnd(), -Math.log(1 - p * 0.985) / 4.2]); } return r; })();
  function dColumn(g, u, hNow, frac) {
    const x0 = AREA.x + 20, w = 260, yb = AREA.y + AREA.h - 6, ht = AREA.h - 12;
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.strokeRect(x0, yb - ht, w, ht);
    // les molécules : plus serrées en bas (la vraie loi : moitié moins d'air tous les 5,5 km)
    const yOf = (z) => yb - (z / 1) * ht;
    COLDOTS.forEach(([x, z], i) => { if (z > 1) return; molecule(g, x0 + 12 + x * (w - 24), yOf(z), 4.5); });
    // la ligne de l'avion
    const yy = yOf(Math.min(1, -Math.log(1 - Math.min(frac, 0.995) * 0.985) / 4.2)); // la hauteur sous laquelle se trouve cette part des molécules
    g.strokeStyle = GOLD; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(x0 - 10, yy); g.lineTo(x0 + w + 30, yy); g.stroke(); g.setLineDash([]);
    dot(g, x0 + w + 40, yy, 9, GOLD);
    lbl(g, 'you', x0 + w + 60, yy + 9, GOLD, 28, 'left');
    const tx = AREA.x + AREA.w - 10, a2 = sm((u - 0.5) / 0.3);
    lbl(g, 'air gets thinner', tx, AREA.y + 60, '#e8e3d8', 30, 'right', a2);
    lbl(g, 'as you go up:', tx, AREA.y + 100, '#e8e3d8', 30, 'right', a2);
    lbl(g, 'fewer molecules above', tx, AREA.y + 160, SKY, 30, 'right', sm((u - 0.9) / 0.3));
    lbl(g, '= less blue light', tx, AREA.y + 200, SKY, 30, 'right', sm((u - 0.9) / 0.3));
  }
  // 4. le coucher de soleil : le rayon rasant traverse bien plus d'air ; le bleu est parti en route
  function dSunset(g, u) {
    const cx = AREA.x + 300, cy = AREA.y + 920, R = 820, thick = 70;
    g.save(); g.beginPath(); g.rect(AREA.x - 20, AREA.y - 10, AREA.w + 40, AREA.h + 20); g.clip();
    const ag = g.createRadialGradient(cx, cy, R, cx, cy, R + thick); ag.addColorStop(0, 'rgba(90,150,255,0.55)'); ag.addColorStop(1, 'rgba(90,150,255,0)');
    g.fillStyle = ag; g.beginPath(); g.arc(cx, cy, R + thick, 0, TAU); g.fill();
    g.fillStyle = '#16314f'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    g.restore();
    const ox = cx, oy = cy - R; // l'observateur
    dot(g, ox, oy - 4, 9, GOLD);
    // midi : un rayon court, d'en haut
    const a1 = sm(u / 0.4);
    g.strokeStyle = '#fff8e0'; g.lineWidth = 5; g.beginPath(); g.moveTo(ox, oy - thick - 50); g.lineTo(ox, lerp(oy - thick - 50, oy - 14, a1)); g.stroke();
    lbl(g, 'noon: short trip', ox + 18, AREA.y + 30, '#fff8e0', 26, 'left', a1);
    // le soir : un rayon rasant, de plus en plus orange
    const a2 = sm((u - 0.4) / 0.9);
    const sx = AREA.x + AREA.w - 10, sy = oy - 12;
    sunIcon(g, sx + 10, sy, 22);
    const N = 40;
    for (let i = 0; i < N; i++) {
      const f0 = i / N, f1 = (i + 1) / N; if (f1 > a2) break;
      const k = f0; // de blanc à orange-rouge en chemin
      g.strokeStyle = `rgb(255,${Math.round(lerp(248, 120, k))},${Math.round(lerp(224, 40, k * 1.2))})`;
      g.lineWidth = 6; g.beginPath(); g.moveTo(lerp(sx - 20, ox + 14, f0), sy); g.lineTo(lerp(sx - 20, ox + 14, f1), sy); g.stroke();
      if (i % 5 === 2 && f1 < a2) { const x = lerp(sx - 20, ox + 14, f0); arrow(g, x, sy - 8, x - 14, sy - 50, BLUE, 3, 9); }
    }
    lbl(g, 'sunset: ~40\u00d7 more air', ox + 250, oy + 46, ORANGE, 28, 'left', sm((u - 1.0) / 0.3));
    lbl(g, 'blue scattered away \u2192 orange left', ox + 250, oy + 84, '#e8e3d8', 26, 'left', sm((u - 1.3) / 0.3));
  }
  // 5. l'horizon s'incurve : on voit à 670 km
  function dCurve(g, u) {
    const cx = AREA.x + 270, cy = AREA.y + 150, R = 110;
    g.fillStyle = '#1d4f86'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(120,180,255,0.7)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R + 4, 0, TAU); g.stroke();
    const h = R * (35 / 6371) * 12; // exagéré ×12 pour être visible
    const ey = cy - R - h * sm(u / 0.5) - 6;
    const ang = Math.acos(R / (R + h + 6));
    const a = sm((u - 0.4) / 0.4);
    g.strokeStyle = `rgba(255,210,63,${a})`; g.lineWidth = 3;
    for (const s of [-1, 1]) { const tx = cx + Math.sin(s * ang) * R, ty = cy - Math.cos(ang) * R; g.beginPath(); g.moveTo(cx, ey); g.lineTo(tx, ty); g.stroke(); }
    dot(g, cx, ey, 8, GOLD);
    const tx = AREA.x + AREA.w - 10;
    lbl(g, 'from 35 km, you see', tx, AREA.y + 70, '#e8e3d8', 32, 'right', sm((u - 0.6) / 0.3));
    text(g, '670 km', tx, AREA.y + 150, 76, { align: 'right', color: GOLD, shadow: false, alpha: sm((u - 0.8) / 0.3) });
    lbl(g, 'in every direction', tx, AREA.y + 196, '#e8e3d8', 32, 'right', sm((u - 0.8) / 0.3));
    lbl(g, '(height \u00d712 on the drawing)', AREA.x + 270, AREA.y + AREA.h + 4, '#9aa3b8', 22, 'center', sm((u - 1.0) / 0.3));
  }
  // 6. l'espace : plus de molécules, rien ne renvoie la lumière vers l'œil
  function dSpace(g, u) {
    const y = AREA.y + 120;
    sunIcon(g, AREA.x + 40, y);
    beam(g, AREA.x + 80, y, lerp(AREA.x + 80, AREA.x + AREA.w - 20, sm(u / 0.9)));
    // l'œil, sur le côté : il ne reçoit rien
    const ex = AREA.x + 300, ey = y + 80;
    g.save(); g.translate(ex, ey); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 30, 17, 0, 0, TAU); g.fill(); dot(g, 0, 2, 10, INK); g.restore();
    const a = sm((u - 0.7) / 0.3);
    g.strokeStyle = `rgba(255,255,255,${0.4 * a})`; g.setLineDash([6, 8]); g.lineWidth = 3; g.beginPath(); g.moveTo(ex, ey - 22); g.lineTo(ex, y + 14); g.stroke(); g.setLineDash([]);
    lbl(g, 'no molecules to bounce it:', AREA.x + AREA.w - 10, ey - 6, '#e8e3d8', 30, 'right', sm((u - 0.9) / 0.3));
    lbl(g, 'no light comes to your eye', AREA.x + AREA.w - 10, ey + 36, SKY, 30, 'right', sm((u - 1.1) / 0.3));
    lbl(g, '?', ex + 50, ey + 12, '#9aa3b8', 40, 'left', a);
  }
  // 7. tout le ciel = cette ligne : la Terre et son air, à l'échelle
  function dScale(g, u) {
    const cx = AREA.x + 250, cy = AREA.y + 120, R = 112, th = R * (100 / 6371);
    const a = sm(u / 0.4);
    g.save(); g.globalAlpha *= a;
    g.fillStyle = '#123a66'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    g.strokeStyle = '#7fc0ff'; g.lineWidth = Math.max(1.5, th); g.beginPath(); g.arc(cx, cy, R + th / 2, 0, TAU); g.stroke();
    g.restore();
    // une loupe sur le bord
    const b = sm((u - 0.5) / 0.4);
    if (b > 0) {
      g.save(); g.globalAlpha *= b;
      g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(cx + R * 0.7, cy - R * 0.71, 16, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(cx + R * 0.7 + 14, cy - R * 0.71 - 6); g.lineTo(AREA.x + 470, AREA.y + 40); g.stroke();
      g.restore();
    }
    const tx = AREA.x + AREA.w - 10;
    lbl(g, 'Earth and its air,', tx, AREA.y + 50, '#e8e3d8', 32, 'right', sm((u - 0.6) / 0.3));
    text(g, 'TO SCALE', tx, AREA.y + 126, 70, { align: 'right', color: GOLD, shadow: false, alpha: sm((u - 0.7) / 0.3) });
    lbl(g, 'shrink Earth to a basketball:', tx, AREA.y + 180, '#e8e3d8', 30, 'right', sm((u - 1.0) / 0.3));
    lbl(g, 'the whole sky is 2 mm thick', tx, AREA.y + 218, SKY, 30, 'right', sm((u - 1.0) / 0.3));
  }
  const DIAG = [dBlue, dWhite, dColumn, dSunset, dCurve, dSpace, dScale];

  function hook(g, a) {
    if (a <= 0) return;
    text(g, 'Fly up until', W / 2, 340, 92, { alpha: a });
    g.save(); g.font = `900 ${80}px ${FONT}`; const w1 = g.measureText('the sky turns').width; g.font = `900 ${104}px ${FONT}`; const w2 = g.measureText('BLACK.').width; g.restore();
    const gap = 56, tot = w1 + gap + w2, x0 = W / 2 - tot / 2;
    text(g, 'the sky turns', x0 + w1 / 2, 470, 80, { alpha: a });
    mark(g, 'BLACK.', x0 + w1 + gap + w2 / 2, 476, 104, a);
  }

  function draw(g, t, c) {
    g.clearRect(0, 0, W, 1920);
    t = ((t % P.DUR) + P.DUR) % P.DUR;
    const h = c.alt;
    // ── l'accroche : au début et à la fin (raccord de boucle) ──
    const hookA = t < P.S0(1) - 0.32 ? 1 : t < P.S0(1) ? 1 - sm((t - (P.S0(1) - 0.32)) / 0.28) : t > P.BACK ? sm((t - P.BACK) / 0.45) : 0;
    hook(g, hookA);
    // ── l'altimètre et l'échelle : tout le long, sauf pendant les phrases de la fin ──
    const finalA = t >= P.END - 0.1 && t < P.BACK + 0.3 ? sm((t - (P.END - 0.1)) / 0.3) * (1 - sm((t - P.DIVE - 0.1) / 0.4)) : 0;
    meter(g, h, 1 - finalA);
    rail(g, h, 1 - finalA);
    // ── l'étape en cours ──
    for (const S of P.STEPS) {
      const t0 = P.S0(S.k), t1 = t0 + P.BAR;
      if (t < t0 - 0.05 || t >= t1) continue;
      const a = sm((t - t0 + 0.05) / 0.2) * (1 - sm((t - (t1 - 0.2)) / 0.2));
      const pop = 1 + 0.1 * (1 - sm((t - t0) / 0.3));
      text(g, S.name, W / 2, 330, S.name.length > 16 ? 68 : 84, { alpha: a, scale: pop, maxW: 900 });
      text(g, S.line, W / 2, 400, 40, { alpha: a * sm((t - t0 - 0.12) / 0.2), weight: 700, maxW: 900, color: PAPER });
      const u = t - t0;
      const ca = sm((u + 0.05) / 0.25) * (1 - sm((t - (t1 - 0.25)) / 0.25));
      if (ca > 0) {
        card(g, ca);
        g.save(); g.globalAlpha = ca; DIAG[S.k - 1](g, u, h, 1 - airAbove(h)); g.restore();
      }
    }
    // ── la fin ──
    if (t >= P.LINE1 - 0.05 && t < P.DIVE + 0.6) {
      const out = 1 - sm((t - P.DIVE - 0.1) / 0.4);
      const a1 = sm((t - (P.LINE1 - 0.05)) / 0.3) * out;
      text(g, 'Not one color here', W / 2, 380, 80, { alpha: a1, maxW: 1000 });
      text(g, 'is painted.', W / 2, 480, 80, { alpha: a1, maxW: 1000 });
      const a2 = sm((t - P.LINE2) / 0.2) * out;
      mark(g, 'Sunlight + air.', W / 2, 660, 104, a2, 1 + 0.08 * (1 - sm((t - P.LINE2) / 0.3)), 'rgba(10,20,50,0.9)');
      text(g, 'Game engines compute this sky', W / 2, 1720, 44, { alpha: sm((t - P.LINE3 + 0.6) / 0.3) * out, weight: 800, color: PAPER, maxW: 980, blur: 30 });
      text(g, 'for every pixel, every frame.', W / 2, 1780, 44, { alpha: sm((t - P.LINE3 + 0.6) / 0.3) * out, weight: 800, color: PAPER, maxW: 980, blur: 30 });
    }
  }
  window.UI = { draw, CARD, airAbove };
})();
