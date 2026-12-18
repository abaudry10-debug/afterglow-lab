// Les textes et les compteurs par-dessus l'image : l'accroche, le compteur d'ampoules (vers 100 000), les images par seconde
// estimées, les vérifications par pixel (naïf : toutes les lumières ; par boîtes : la vraie moyenne mesurée sur l'image),
// « ce pixel » relié aux lumières qu'il vérifie, les étapes, la fin. Tout est dessiné à l'instant t (filmé image par image).
(function () {
  const P = window.PLAN, { clamp, sm, lerp, ease, T } = P;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const TAU = Math.PI * 2;
  const GOLD = '#ffd23f', RED = '#ff4a3d', GREEN = '#46e08a', ICE = '#9fd8ff', WHITE = '#f7f3ea';
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.textBaseline = 'alphabetic';
    if (o.letter) g.letterSpacing = o.letter;
    let sc = o.scale ?? 1;
    const w = g.measureText(s).width; if (o.maxW && w * sc > o.maxW) sc = o.maxW / w;
    g.globalAlpha *= clamp(o.alpha ?? 1);
    if (o.shadow !== false) { g.shadowColor = o.glow ?? 'rgba(2,4,14,0.9)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = o.glow ? 0 : 3; }
    g.fillStyle = o.color ?? WHITE;
    g.translate(X, Y); g.scale(sc, sc); g.fillText(s, 0, 0);
    g.restore();
    return w * sc;
  }
  function panel(g, x, y, w, h, a, r = 26) {
    g.save(); g.globalAlpha *= a;
    g.fillStyle = 'rgba(6,10,26,0.62)'; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  function pill(g, s, X, Y, size, a, bg, fg = '#fff', scale = 1) {
    g.save(); g.font = `900 ${size}px ${FONT}`; g.letterSpacing = '3px'; const w = g.measureText(s).width;
    g.globalAlpha *= clamp(a); g.translate(X, Y); g.scale(scale, scale);
    g.shadowColor = bg; g.shadowBlur = 40;
    g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2 - size * 0.4, -size * 0.92, w + size * 0.8, size * 1.24, size * 0.24); g.fill();
    g.shadowBlur = 0; g.fillStyle = fg; g.textAlign = 'center'; g.fillText(s, 0, 0); g.restore();
  }
  // apparition / disparition d'un texte entre a et b
  const win = (t, a, b, fi = 0.25, fo = 0.3) => clamp((t - a) / fi) * (1 - clamp((t - (b - fo)) / fo));
  const pop = (t, a) => { const u = clamp((t - a) / 0.32); return 1 + 0.22 * Math.sin(u * Math.PI) * (1 - u); };

  // ---------- « ce pixel » et les lumières qu'il vérifie ----------
  const WD = window.WORLD;
  const PIX = [P.PIXEL[0], WD.height(P.PIXEL[0], P.PIXEL[2]) + 0.02, P.PIXEL[2]];
  function rays(g, t, r, mode, a) {
    if (a <= 0) return;
    const q = r.project(PIX); if (q[2] <= 0) return;
    const X = q[0] * 1080, Y = q[1] * 1920;
    g.save(); g.globalAlpha *= a; g.globalCompositeOperation = 'lighter';
    const LP = WD.LP, LC = WD.LC, VP = r.VP;
    if (mode === 0) {
      // naïf : vers TOUTES les ampoules allumées
      const n = Math.min(r.nLit, WD.N); g.lineWidth = 1.1;
      const al = clamp(6 / Math.sqrt(n + 4), 0.035, 0.5);
      for (let i = 0; i < n; i++) {
        const x = LP[i * 4], y = LP[i * 4 + 1], z = LP[i * 4 + 2];
        const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (w <= 0.1) continue;
        const sx = ((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * 0.5 + 0.5) * 1080, sy = (1 - ((VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * 0.5 + 0.5)) * 1920;
        const c = [LC[i * 4], LC[i * 4 + 1], LC[i * 4 + 2]].map((v) => Math.round(150 + 105 * v));
        g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${al})`;
        g.beginPath(); g.moveTo(X, Y); g.lineTo(sx, sy); g.stroke();
      }
    } else {
      // par boîtes : seulement les lumières de la boîte de ce pixel
      const L = ENGINE.lightsAt(PIX).list || [];
      g.lineWidth = 3;
      for (const i of L) {
        const x = LP[i * 4], y = LP[i * 4 + 1], z = LP[i * 4 + 2];
        const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (w <= 0.1) continue;
        const sx = ((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * 0.5 + 0.5) * 1080, sy = (1 - ((VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * 0.5 + 0.5)) * 1920;
        g.strokeStyle = 'rgba(120,255,170,0.85)'; g.shadowColor = GREEN; g.shadowBlur = 12;
        g.beginPath(); g.moveTo(X, Y); g.lineTo(sx, sy); g.stroke();
      }
      r.__boxN = L.length;
    }
    g.restore();
    // le pixel lui-même
    g.save(); g.globalAlpha *= a;
    const col = mode === 0 ? RED : GREEN;
    g.shadowColor = col; g.shadowBlur = 24; g.strokeStyle = col; g.lineWidth = 5;
    g.strokeRect(X - 14, Y - 14, 28, 28);
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.fillRect(X - 4, Y - 4, 8, 8);
    text(g, '1 PIXEL', X + 30, Y + 12, 34, { align: 'left', weight: 900, color: '#fff', letter: '2px' });
    const nChk = mode === 0 ? fmt(P.nLit(t)) : String(r.__boxN ?? 0);
    text(g, `checks ${nChk} light${nChk === '1' ? '' : 's'}`, X + 30, Y + 52, 30, { align: 'left', weight: 800, color: mode === 0 ? '#ffb4ad' : '#b6ffd0', blur: 14 });
    g.restore();
    return [X, Y];
  }

  // ---------- le tableau de bord ----------
  const HUD = { y: 1210 };
  function hud(g, t, tr, r, a) {
    if (a <= 0) return;
    g.save(); g.globalAlpha *= a;
    const n = P.nLit(t), clus = P.clustered(tr);
    const y0 = HUD.y;
    panel(g, 60, y0, 960, 330, 1);
    // les ampoules
    text(g, 'LIGHTS ON', 100, y0 + 62, 30, { align: 'left', weight: 800, letter: '4px', color: 'rgba(255,255,255,0.75)', blur: 0 });
    const done = n >= 99999.5;
    text(g, fmt(n), 96, y0 + 168, 112, { align: 'left', weight: 900, color: done ? GOLD : '#fff', scale: done ? pop(tr, T.full) : 1, glow: done ? 'rgba(255,200,60,0.8)' : undefined, blur: done ? 40 : 20 });
    // la barre vers 100 000
    const bx = 100, bw = 560, by = y0 + 206;
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.roundRect(bx, by, bw, 16, 8); g.fill();
    const grd = g.createLinearGradient(bx, 0, bx + bw, 0); grd.addColorStop(0, '#ff6b3d'); grd.addColorStop(0.5, '#ffd23f'); grd.addColorStop(1, '#fff3b0');
    g.fillStyle = grd; g.beginPath(); g.roundRect(bx, by, Math.max(16, (bw * n) / 100000), 16, 8); g.fill();
    text(g, 'GOAL 100,000', bx + bw, y0 + 62, 30, { align: 'right', weight: 900, letter: '2px', color: GOLD, blur: 10 });
    // les images par seconde (estimées)
    const f = P.fps(tr);
    const fc = f >= 50 ? GREEN : f >= 25 ? '#ffc23a' : RED;
    const shake = f < 12 ? (Math.sin(tr * 91) * 4) : 0;
    text(g, 'FPS', 870, y0 + 62, 30, { align: 'center', weight: 800, letter: '4px', color: 'rgba(255,255,255,0.75)', blur: 0 });
    text(g, f >= 10 ? Math.round(f).toString() : f.toFixed(1), 870 + shake, y0 + 168, 112, { align: 'center', weight: 900, color: fc, glow: fc, blur: 30, scale: clus ? pop(tr, T.heat) : 1 });
    text(g, 'est. · console · 1080p', 870, y0 + 214, 22, { align: 'center', weight: 700, color: 'rgba(255,255,255,0.55)', blur: 0 });
    // séparateur
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(100, y0 + 246, 880, 2);
    // les vérifications par pixel
    let checks, lab;
    if (!clus) { checks = fmt(n); lab = 'EVERY LIGHT'; }
    else { const m = r.meas ? r.meas.avg : 0; checks = (m < 10 ? m.toFixed(1) : Math.round(m).toString()); lab = 'ONLY ITS BOX · MEASURED AVG'; }
    text(g, 'CHECKS PER PIXEL', 100, y0 + 302, 30, { align: 'left', weight: 800, letter: '3px', color: 'rgba(255,255,255,0.75)', blur: 0 });
    text(g, checks, 650, y0 + 306, 54, { align: 'right', weight: 900, color: clus ? GREEN : RED, blur: 16 });
    text(g, lab, 668, y0 + 300, 22, { align: 'left', weight: 800, letter: '1px', color: clus ? 'rgba(140,255,190,0.85)' : 'rgba(255,150,140,0.9)', blur: 0, maxW: 320 });
    g.restore();
  }

  // ---------- les textes du haut ----------
  function caption(g, title, line, a, o = {}) {
    if (a <= 0) return;
    g.save(); g.globalAlpha *= a;
    const y = o.y ?? 250;
    if (title) text(g, title, 540, y, o.size ?? 74, { weight: 900, color: o.color ?? '#fff', maxW: 960, letter: o.letter });
    if (line) text(g, line, 540, y + (o.gap ?? 76), o.lsize ?? 46, { weight: 800, color: o.lcolor ?? 'rgba(255,255,255,0.92)', maxW: 960 });
    g.restore();
  }

  function draw(g, tr, r, st) {
    g.clearRect(0, 0, 1080, 1920);
    const t = st.t; // le temps de la scène (figé pendant la saccade)
    // l'accroche : lisible d'un coup, dès l'image 0
    const aH = 1 - clamp((tr - 3.15) / 0.35);
    if (aH > 0) {
      g.save(); g.globalAlpha = aH;
      text(g, 'YOUR GPU vs.', 540, 236, 76, { weight: 900, letter: '2px' });
      text(g, '100,000', 540, 410, 190, { weight: 900, color: GOLD, glow: 'rgba(255,190,40,0.75)', blur: 50 });
      text(g, 'CHRISTMAS LIGHTS', 540, 500, 82, { weight: 900, letter: '3px', maxW: 980 });
      g.restore();
    }
    // la méthode naïve
    caption(g, 'The naive way:', 'every pixel checks EVERY light.', win(tr, T.naive, T.trick, 0.3, 0.25), { lcolor: '#ffb4ad' });
    // la saccade
    if (tr > T.lag && tr < T.trick) {
      const u = (tr - T.lag) / (T.trick - T.lag);
      pill(g, 'LAG', 540, 470, 64, clamp(u * 4) * (0.75 + 0.25 * Math.sin(tr * 18)), 'rgba(230,40,30,0.92)', '#fff', 1 + 0.05 * Math.sin(tr * 9));
    }
    // l'astuce
    if (tr > T.trick - 0.05 && tr < T.boxes + 0.1) pill(g, 'THE TRICK', 540, 300, 80, win(tr, T.trick, T.boxes + 0.1, 0.12, 0.25), 'rgba(40,190,110,0.95)', '#fff', pop(tr, T.trick));
    caption(g, 'Cut the view into 48,384 boxes.', '24 × 42 tiles × 48 depth slices', win(tr, T.boxes + 0.15, T.lists, 0.3, 0.25), { lcolor: ICE });
    caption(g, 'Each box lists ONLY the lights', 'that can reach it.', win(tr, T.lists, T.rise + 0.4, 0.3, 0.3), { lcolor: '#b6ffd0' });
    caption(g, 'Clustered shading.', 'Used in DOOM (2016) and many engines since.', win(tr, T.rise + 0.45, 18.9, 0.3, 0.3), { lcolor: ICE });
    caption(g, 'Now light them ALL.', null, win(tr, 19.0, T.full + 0.2, 0.3, 0.3), { color: GOLD, size: 84 });
    // la fin
    const ratio = r.meas && r.meas.avg > 0 ? 100000 / r.meas.avg : 1000;
    const rr = ratio > 1000 ? Math.round(ratio / 100) * 100 : Math.round(ratio / 10) * 10;
    caption(g, '100,000 lights. 60 FPS.', `Same picture. ~${fmt(rr)}× less math.`, win(tr, T.line1, T.line2, 0.3, 0.3), { color: GOLD, lcolor: '#fff' });
    caption(g, 'Merry Christmas.', null, win(tr, T.line2 + 0.05, P.DUR + 1, 0.35), { color: '#fff', size: 92, y: 270 });
    // « ce pixel »
    const aN = win(tr, T.pixel, T.trick, 0.35, 0.2), aC = win(tr, T.lists + 0.3, T.rise, 0.35, 0.35);
    if (aN > 0) rays(g, t, r, 0, aN);
    if (aC > 0) rays(g, t, r, 1, aC);
    // le tableau de bord
    hud(g, t, tr, r, 1);
  }
  window.UI = { draw };
})();
