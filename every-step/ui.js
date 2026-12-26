// Les textes par-dessus l'image : l'accroche, la barre des 20 versions, le compteur, la fin.
(function () {
  const P = window.PLAN, { clamp, sm, lerp } = P, FONT = '"Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px';
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.75)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4;
    g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(12,10,28,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0;
    g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.28 * Math.exp(-u * 11) * Math.cos(u * 26));
  function draw(g, t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; const back = t >= P.END + 0.16;
    const ha = back ? sm((t - P.END - 0.16) / 0.12) : 1 - sm((t - 4.3) / 0.35); // l'accroche : là dès l'image 0
    if (ha > 0) { text(g, 'Every step', 540, 214, 126, { a: ha }); text(g, 'makes this T-Rex', 540, 312, 88, { a: ha, c: GOLD, ls: '-3px' }); text(g, 'more real.', 540, 404, 88, { a: ha, c: GOLD }); }
    const v = P.ver(t), n = t >= P.DARK && t < P.END ? 20 : v.k < 1 ? 1 : v.b, dark = t >= P.DARK && t < P.ROAR, f20 = t >= P.ROAR && t < P.END, big = t < P.END && t >= P.DARK;
    // la barre : un trait par version
    { const a = t >= P.END ? sm((t - P.END) / 0.2) : f20 ? 1 - sm((t - P.LINE1 + 0.4) / 0.3) : 1, up = back ? 0 : sm((t - 4.3) / 0.35), y = lerp(462, 236, up), x0 = 130, w = 820, d = w / 20; if (a > 0) { g.save(); g.globalAlpha = a; for (let i = 0; i < 20; i++) { const on = i < (dark ? 19 : t >= P.END ? 1 : n) && !(v.k < 1), last = i === (big ? 19 : n - 1), s = v.k >= 1 && t < P.DARK ? t - P.T[v.k - 1] : f20 ? t - P.ROAR : 9, k = last && on ? 1 + 0.9 * Math.exp(-s * 9) : 1, bl = dark && i === 19 ? 0.5 + 0.5 * Math.sin(t * 16) : 0; g.fillStyle = 'rgba(12,10,28,0.80)'; g.beginPath(); g.roundRect(x0 + i * d - 1, y - 11 * k, d - 4, 22 * k, 8); g.fill(); g.fillStyle = on ? (last ? '#fff' : GOLD) : `rgba(255,${Math.round(lerp(255, 210, bl))},${Math.round(lerp(255, 63, bl))},${0.26 + 0.5 * bl})`; g.beginPath(); g.roundRect(x0 + i * d + 3, y - 7 * k, d - 12, 14 * k, 5); g.fill(); } g.restore(); } }
    // le compteur de versions
    const since = back || t >= P.END ? t - P.END - 0.18 : f20 ? t - P.ROAR : dark ? t - P.DARK - 0.9 : v.k >= 1 ? t - P.T[v.k - 1] : 9, ca = (f20 ? 1 - sm((t - P.LINE1 + 0.35) / 0.25) : dark ? sm((t - P.DARK - 0.9) / 0.15) : since < 0 ? 0 : 1), y = lerp(1628, 1660, big ? 1 : 0), q = since, X = 540;
    if (ca > 0) { text(g, 'VERSION', X - (n > 19 ? 128 : n > 9 ? 112 : 72), y - 74, 38, { a: ca, ls: '6px', w: 800, align: 'right', blur: 14 }); text(g, String(n), X, y, 148, { a: ca, s: pop(q), c: f20 ? GOLD : '#fff' }); text(g, '/ 20', X + (n > 19 ? 132 : n > 9 ? 116 : 74), y - 74, 38, { a: ca, ls: '2px', w: 800, align: 'left', blur: 14 });
      const nm = dark ? '???' : n === 1 || f20 ? P.NAMES[n - 1] : n === 13 ? '− FEATHERS' : '+ ' + P.NAMES[n - 1]; text(g, nm, X, y + 84, 62, { a: ca * sm(q / 0.08), s: pop(q - 0.04) || 1, c: GOLD, ls: dark ? '6px' : '0px' }); }
    // la fin
    const o = 1 - sm((t - P.LUNGE + 0.05) / 0.2); if (t < P.END) { if (t > P.LINE1) text(g, '20 versions. All code.', 540, 262, 88, { a: sm((t - P.LINE1) / 0.15) * o, s: pop(t - P.LINE1) }); if (t > P.LINE2) text(g, 'Made by Claude.', 540, 366, 88, { a: sm((t - P.LINE2) / 0.15) * o, s: pop(t - P.LINE2), c: GOLD }); }
  }
  window.UI = { draw };
})();
