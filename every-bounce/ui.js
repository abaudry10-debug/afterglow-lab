// Les textes : l'accroche, le compteur de rebonds, ce qui vient d'être ajouté, et la mélodie dessinée note par note.
(function () {
  const P = window.PLAN, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px';
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.7)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4;
    g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(16,14,30,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0;
    g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.16 * Math.exp(-u * 11) * Math.cos(u * 26));
  function draw(g, tt) {
    g.clearRect(0, 0, 1080, 1920); const wrap = tt >= P.WHITE, t = wrap ? tt - P.DUR : tt, k = P.seg(t);
    const ha = wrap ? sm((tt - P.WHITE) / 0.15) : 1 - sm((t - 4.3) / 0.35);
    if (ha > 0) { text(g, 'Every bounce, Opus 5.6', 540, 262, 84, { a: ha }); text(g, 'makes this world prettier.', 540, 362, 78, { a: ha, c: GOLD }); }
    const n = clamp(k + 1, 0, P.NV), since = k < 0 ? 9 : t - P.BN[Math.min(k, P.NV - 1)].t, ca = 1 - sm((t - 18.6) / 0.35), y = 1540;
    if (ca > 0) {
      text(g, 'BOUNCE', n > 9 ? 424 : 474, y - 74, 38, { a: ca, ls: '6px', w: 800, align: 'right', blur: 14 });
      text(g, String(n), 540, y, 148, { a: ca, s: pop(since), c: n === P.NV ? GOLD : '#fff' });
      text(g, '/ ' + P.NV, n > 9 ? 660 : 610, y - 74, 38, { a: ca, ls: '2px', w: 800, align: 'left', blur: 14 });
      text(g, n === 0 ? 'GREY' : '+ ' + P.NAMES[n - 1], 540, y + 88, 62, { a: ca * (n ? sm(since / 0.06) : 1), s: n ? pop(since - 0.03) || 1 : 1, c: GOLD });
      for (let i = 0; i < P.NV; i++) { const on = i < n, u = t - P.BN[i].t, x = 142 + i * 34.6, yy = y + 178 - (P.BN[i].m - 69) * 3.6; g.save(); g.globalAlpha = ca * (on ? 1 : 0.5); g.fillStyle = on ? GOLD : '#fff'; g.shadowColor = 'rgba(8,6,20,0.8)'; g.shadowBlur = 10; const r = on ? 10 + 10 * Math.exp(-u * 7) : 7; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill(); g.restore(); } // la mélodie : un point par note, à sa hauteur
    }
    const ea = 1 - sm((t - 23.1) / 0.35);
    if (t > P.LINE1 && !wrap) text(g, 'The world, the music:', 540, 1520, 82, { a: ea * sm((t - P.LINE1) / 0.15), s: pop(t - P.LINE1) });
    if (t > P.LINE2 && !wrap) text(g, 'all code, by Opus 5.6.', 540, 1624, 82, { a: ea * sm((t - P.LINE2) / 0.15), s: pop(t - P.LINE2), c: GOLD });
  }
  window.UI = { draw };
})();
