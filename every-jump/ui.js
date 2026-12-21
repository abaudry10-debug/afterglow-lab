// Les textes par-dessus l'image : l'accroche, le compteur de versions, le nom de ce qui vient d'être ajouté, la fin.
(function () {
  const P = window.PLAN, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px';
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.75)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4;
    if (o.stroke !== 0) { g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(16,14,30,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; }
    g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.28 * Math.exp(-u * 11) * Math.cos(u * 26));
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920);
    // l'accroche : là d'un coup, dès l'image 0
    const ha = 1 - sm((t - 4.3) / 0.35);
    if (ha > 0) { text(g, 'Every jump, Opus 5.6', 540, 262, 88, { a: ha }); text(g, 'makes this game prettier.', 540, 364, 80, { a: ha, c: GOLD }); }
    // le compteur
    const v = P.ver(t), n = v.b, since = v.k >= 0 ? t - P.L[v.k] : 9, ca = 1 - sm((t - 19.75) / 0.3);
    if (ca > 0) {
      const y = 1470, s = pop(since);
      text(g, 'VERSION', n > 9 ? 440 : 480, y - 74, 38, { a: ca, ls: '6px', w: 800, align: 'right', blur: 14 });
      text(g, String(n), 540, y, 148, { a: ca, s, c: n === 20 ? GOLD : '#fff' });
      text(g, '/ 20', n > 9 ? 648 : 606, y - 74, 38, { a: ca, ls: '2px', w: 800, align: 'left', blur: 14 });
      // ce qui vient d'être ajouté
      text(g, n === 1 ? P.NAMES[0] : '+ ' + P.NAMES[n - 1], 540, y + 92, 62, { a: ca * sm(since / 0.08), s: pop(since - 0.04) || 1, c: GOLD });
      // la jauge des 20 versions
      for (let i = 0; i < 20; i++) { g.save(); g.globalAlpha = ca * (i < n ? 1 : 0.4); g.fillStyle = i < n ? GOLD : '#fff'; g.shadowColor = 'rgba(8,6,20,0.7)'; g.shadowBlur = 10; g.beginPath(); g.roundRect(150 + i * 39.2, y + 132, 31, 12, 6); g.fill(); g.restore(); }
    }
    // la fin
    const ea = 1;
    if (t > P.LINE1) text(g, '20 versions. All code.', 540, 1510, 88, { a: ea * sm((t - P.LINE1) / 0.15), s: pop(t - P.LINE1) });
    if (t > P.LINE2) text(g, 'By Claude Opus 5.6.', 540, 1615, 88, { a: ea * sm((t - P.LINE2) / 0.15), s: pop(t - P.LINE2), c: GOLD });
  }
  window.UI = { draw };
})();
