// Les textes (≤ 6 mots à la fois), le compteur d'années, le halo lumineux de toute l'image.
(function () {
  const P = window.PLAN, C = P.CUE, { clamp, sm } = window.U;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const W = 1080, H = 1920;
  const fade = (T, t0, d = 0.2) => clamp((T - t0) / d);
  const bloomC = U.mk(270, 480), bg = bloomC.getContext('2d');
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.globalAlpha = clamp(o.alpha ?? 1);
    if (o.letter) g.letterSpacing = o.letter;
    g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = o.blur ?? 22;
    g.fillStyle = o.color ?? '#f6f2ea';
    if (o.scale && o.scale !== 1) { g.translate(X, Y); g.scale(o.scale, o.scale); g.fillText(s, 0, 0); } else g.fillText(s, X, Y);
    g.restore();
  }
  function mark(g, s, X, Y, size, alpha) { // mot surligné (jaune)
    g.save(); g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width; g.globalAlpha = alpha;
    g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(X - w / 2 - size * 0.14, Y - size * 0.86, w + size * 0.28, size * 1.1, size * 0.18); g.fill();
    g.fillStyle = '#14161f'; g.textAlign = 'center'; g.fillText(s, X, Y); g.restore();
  }
  function draw(g, T) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    // halo : les parties claires, floutées, ajoutées par-dessus (les néons, les écrans, la balle)
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.filter = 'none'; bg.globalCompositeOperation = 'source-over';
    bg.clearRect(0, 0, 270, 480); bg.filter = 'brightness(0.55) contrast(2.6) blur(6px)'; bg.drawImage(g.canvas, 0, 0, 270, 480); bg.filter = 'none';
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; g.imageSmoothingEnabled = true; g.drawImage(bloomC, 0, 0, W, H); g.restore();
    // vignette
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);

    // l'accroche (image 0) et son retour à la fin (raccord)
    const hookA = T < 5 ? 1 - fade(T, C.title1, 0.35) : fade(T, C.loop, 0.5);
    if (hookA > 0) {
      text(g, 'Zoom into the screen.', W / 2, 300, 96, { alpha: hookA });
      mark(g, '54 years deep.', W / 2, 425, 96, hookA);
    }
    // le compteur d'années (il défile pendant la plongée)
    const y = P.yearAt(T), { i, f } = P.state(T);
    const rolling = P.child(i) !== 0 && f > 0.45 && f < 0.95;
    const L = P.L[rolling ? i : (f >= 0.95 || (P.child(i) === 0 && f >= 0.82) ? P.child(i) : i)];
    const pulse = 1 + 0.06 * Math.exp(-((f - 0.97) ** 2) / 0.0008) * (P.child(i) !== 0 ? 1 : 0);
    g.save();
    const yy = 1655;
    g.fillStyle = 'rgba(8,8,14,0.55)'; g.beginPath(); g.roundRect(W / 2 - 230, yy - 128, 460, L.tag && !rolling ? 210 : 160, 34); g.fill();
    g.restore();
    text(g, String(y), W / 2, yy, 132, { scale: pulse, color: rolling ? '#ffd23f' : '#f6f2ea', letter: '4px' });
    if (L.tag && !rolling) text(g, L.tag, W / 2, yy + 62, 40, { weight: 800, color: '#b9c0d8', letter: '3px', alpha: 0.95 });
    // la fin : 1972
    const endA = fade(T, C.began, 0.25) * (1 - fade(T, C.loop - 0.35, 0.3));
    if (endA > 0) text(g, 'Where it all began.', W / 2, 360, 84, { alpha: endA });
  }
  window.UI = { draw };
})();
