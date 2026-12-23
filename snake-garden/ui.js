// Les textes : l'accroche, le compteur de cases restantes, la chute.
(function () {
  const P = window.PLAN, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    if ((o.a ?? 1) <= 0) return; g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(6,5,22,0.7)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4; g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(12,10,34,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u, k = 0.16) => (u < 0 ? 0 : 1 + k * Math.exp(-u * 11) * Math.cos(u * 26));
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920); const loop = t >= P.DUR + P.T0, ha = Math.max(1 - sm((t - 3.2) / 0.3), sm((t - P.DUR + 0.5) / 0.4));
    text(g, 'Can this snake fill', 540, 268, 88, { a: ha }); text(g, 'the WHOLE board?', 540, 372, 104, { a: ha, c: GOLD });
    const s = P.snake(t), n = s.left, k = loop ? 0 : sm((t - 3.25) / 0.35), end = t >= P.FILL && !loop; let last = 0; for (let m = Math.floor(s.m); m > 0 && m > Math.floor(s.m) - 6; m--) if (P.g.tails[m] === P.g.tails[m - 1]) { last = P.TM[m]; break; }
    if (!end) { const few = n <= 20, one = n === 1, y = 372 + (1 - k) * 128, size = (1 - k) * 74 + k * (few ? 236 : 196), a = 1; const beat = n < 176 ? pop(P.play(t) - last, few ? 0.10 : 0.03) : 1;
      if (k < 0.5) { const w = 1 - k * 2; text(g, `${n} squares left`, 540, 470, 56, { a: w, w: 800 }); }
      if (k >= 0.5) { const w = k * 2 - 1; text(g, String(n), 540, 366, size, { a: w, s: one ? 1 + 0.05 * Math.sin((t - P.LAST) * 15) ** 2 : beat, c: few ? GOLD : '#fff' }); text(g, one ? 'SQUARE LEFT' : 'SQUARES LEFT', 540, 432, 44, { a: w, ls: '6px', w: 800, blur: 16 }); } }
    else { const u = t - P.FILL; text(g, 'FULL.', 540, 366, 210, { a: 1 - sm((u - 0.75) / 0.25), s: pop(u, 0.35), c: GOLD }); const a = sm((t - P.FACE - 0.05) / 0.25) * (1 - sm((t - P.FADE - 0.25) / 0.3)); text(g, 'Every scale', 540, 176, 84, { a }); text(g, 'was a Pixel.', 540, 270, 96, { a, c: GOLD }); }
  }
  window.UI = { draw };
})();
