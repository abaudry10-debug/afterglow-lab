// Les textes par-dessus l'image (≤ 6 mots à la fois) : l'accroche, la couche en cours et sa jauge, le compteur de triangles,
// l'étiquette de la carte des ombres, la conclusion.
(function () {
  const P = window.PLAN, { clamp, sm } = P;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const W = 1080;
  const GOLD = '#ffd23f', CYAN = '#7fe3ff', INK = '#14161f';
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.textBaseline = 'alphabetic';
    if (o.letter) g.letterSpacing = o.letter;
    let sc = o.scale ?? 1;
    const w = g.measureText(s).width; if (o.maxW && w * sc > o.maxW) sc = o.maxW / w;
    g.globalAlpha = clamp(o.alpha ?? 1);
    g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = o.blur ?? 24; g.shadowOffsetY = 3;
    g.fillStyle = o.color ?? '#f7f3ea';
    g.translate(X, Y); g.scale(sc, sc); g.fillText(s, 0, 0);
    g.restore();
  }
  function mark(g, s, X, Y, size, alpha, scale = 1) { // mot surligné
    g.save(); g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width;
    g.globalAlpha = clamp(alpha); g.translate(X, Y); g.scale(scale, scale);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 26;
    g.fillStyle = GOLD; g.beginPath(); g.roundRect(-w / 2 - size * 0.16, -size * 0.88, w + size * 0.32, size * 1.12, size * 0.2); g.fill();
    g.shadowBlur = 0; g.fillStyle = INK; g.textAlign = 'center'; g.fillText(s, 0, 0); g.restore();
  }
  function bar(g, n, X, Y, alpha, color) { // la jauge des 10 couches
    const w = 560, gap = 10, sw = (w - gap * 9) / 10, h = 12;
    g.save(); g.globalAlpha = clamp(alpha);
    for (let i = 0; i < 10; i++) {
      const f = clamp(n - i);
      const x = X - w / 2 + i * (sw + gap);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.roundRect(x, Y, sw, h, 6); g.fill();
      if (f > 0) { g.fillStyle = i === 9 && n >= 10 ? GOLD : color; g.shadowColor = color; g.shadowBlur = 14; g.beginPath(); g.roundRect(x, Y, sw * f, h, 6); g.fill(); g.shadowBlur = 0; }
    }
    g.restore();
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  function draw(g, t, info) {
    g.clearRect(0, 0, W, 1920);
    const st = P.state(t);
    // ── l'accroche (0 → 2,4 s) ──
    const hookA = t < 2.2 ? 1 : 1 - sm((t - 2.2) / 0.3);
    if (hookA > 0) {
      text(g, 'How a game draws', W / 2, 250, 82, { alpha: hookA });
      mark(g, 'ONE frame.', W / 2, 392, 132, hookA);
    }
    // ── la couche en cours ──
    let k = 0, kf = 0; // couche affichée, et jauge (continue)
    if (t >= P.T1 - 0.05 && t < P.UP_START + 0.6) {
      k = t < P.T_OF(2) - P.SWEEP ? 1 : Math.min(10, st.layer);
      kf = 1;
      for (let j = 2; j <= 10; j++) kf += sm((t - (P.T_OF(j) - P.SWEEP)) / P.SWEEP);
    }
    const headA = t < P.T1 ? 0 : t < 2.4 ? sm((t - 2.2) / 0.25) : t > P.UP_START ? 1 - sm((t - P.UP_START) / 0.4) : 1;
    const final = t >= P.T_OF(10) + 0.4;
    if (k > 0 && headA > 0 && !final) {
      const L = P.LAYERS[k - 1];
      const t0 = k === 1 ? P.T1 : P.T_OF(k) - P.SWEEP;
      const pop = 1 + 0.12 * (1 - sm((t - t0) / 0.25));
      const col = k === 1 ? CYAN : '#ffffff';
      text(g, `LAYER ${k} / 10`, W / 2, 188, 34, { alpha: headA, letter: '6px', weight: 800, color: k === 1 ? CYAN : '#e9e4da' });
      bar(g, kf, W / 2, 210, headA, k === 1 ? CYAN : GOLD);
      text(g, L.name, W / 2, 335, 112, { alpha: headA * sm((t - t0) / 0.15 + 0.3), scale: pop, maxW: 980, color: col });
      text(g, L.line, W / 2, 412, 48, { alpha: headA * sm((t - t0 - 0.12) / 0.2), weight: 700, maxW: 980 });
    }
    // le compteur de triangles (couche 1), et pendant l'accroche
    if (t >= P.T1 - 0.05 && t < P.T_OF(2) - P.SWEEP + 0.1) {
      const u = sm((t - P.T1) / 1.3);
      const a = t > P.T_OF(2) - P.SWEEP - 0.15 ? 1 - sm((t - (P.T_OF(2) - P.SWEEP - 0.15)) / 0.2) : sm((t - P.T1) / 0.15);
      const y = t < 2.4 ? 520 : 500;
      text(g, fmt(info.triangles * u), W / 2, y, 96, { alpha: a, color: CYAN, letter: '2px' });
      text(g, 'triangles', W / 2, y + 58, 44, { alpha: a, weight: 700, color: '#d9f6ff' });
    }
    // la carte des ombres (couche 6)
    if (info.inset) {
      const [x, y, w, h] = info.inset;
      const a = info.insetA;
      if (a > 0) {
        text(g, "THE SUN'S VIEW", (x + w / 2) * W, y * 1920 - 22, 36, { alpha: a, letter: '4px', weight: 800, color: GOLD });
        text(g, '(its depth map)', (x + w / 2) * W, (y + h) * 1920 + 46, 30, { alpha: a * 0.9, weight: 700 });
      }
    }
    // ── la fin : l'image complète ──
    if (final && t < P.UP_START + 0.6) {
      const a = t < P.CUE.sixty - 0.2 ? sm((t - (P.T_OF(10) + 0.4)) / 0.3) : 1 - sm((t - (P.CUE.sixty - 0.2)) / 0.2);
      if (a > 0) {
        text(g, 'LAYER 10 / 10', W / 2, 188, 34, { alpha: a, letter: '6px', weight: 800, color: '#e9e4da' });
        bar(g, 10, W / 2, 210, a, GOLD);
        mark(g, 'FINAL FRAME', W / 2, 345, 104, a);
        text(g, '10 layers. 1 picture.', W / 2, 432, 50, { alpha: a, weight: 700 });
      }
      const b = sm((t - P.CUE.sixty) / 0.25) * (1 - sm((t - (P.DUR - 0.12)) / 0.12));
      if (b > 0) {
        text(g, 'A game does all this', W / 2, 250, 76, { alpha: b });
        mark(g, '60× a second.', W / 2, 388, 118, b, 1 + 0.08 * (1 - sm((t - P.CUE.sixty) / 0.25)));
      }
    }
  }
  window.UI = { draw };
})();
