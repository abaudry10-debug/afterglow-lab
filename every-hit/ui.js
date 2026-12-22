// Les textes par-dessus l'image : l'accroche, la barre de vie du boss, le compteur de versions, la fin.
(function () {
  const P = window.PLAN, { clamp, sm, lerp } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px';
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.75)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4;
    g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(16,14,30,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0;
    g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.28 * Math.exp(-u * 11) * Math.cos(u * 26));
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920);
    const ha = t >= P.END + 0.3 ? 1 : 1 - sm((t - 4.3) / 0.35); // l'accroche : là dès l'image 0
    if (ha > 0) { text(g, 'Every hit, Opus 5.6', 540, 262, 92, { a: ha }); text(g, 'makes this boss scarier.', 540, 366, 84, { a: ha, c: GOLD }); }
    // la barre de vie : 20 crans, un de moins à chaque coup
    { const k = P.ver(t).k, last = t >= P.END ? P.END : k >= 0 ? P.L[k] : -9, s = t - last, up = 1 - ha, y = lerp(468, 262, sm(up)) + (s < 0.25 ? Math.sin(s * 90) * 9 * (1 - s * 4) : 0), x0 = 130, w = 820, h = 40, hp = P.hp(t), low = hp <= 1.01 && t < P.END, dark = t > P.DARK && t < P.ROAR ? 0.25 + 0.75 * (1 - sm((t - P.DARK) / 0.2)) + 0.75 * sm((t - P.ROAR + 0.05) / 0.05) : 1;
      g.save(); g.globalAlpha = clamp(dark); text(g, 'BOSS', x0 - 2, y - 14, 44, { align: 'left', ls: '5px', blur: 12, a: clamp(dark) }); text(g, `${Math.round(hp)} HP`, x0 + w + 2, y - 14, 44, { align: 'right', blur: 12, a: clamp(dark), c: low ? '#ff5a4a' : '#fff' });
      g.shadowColor = 'rgba(8,6,20,0.7)'; g.shadowBlur = 18; g.fillStyle = 'rgba(16,14,30,0.92)'; g.beginPath(); g.roundRect(x0 - 8, y - 2, w + 16, h + 16, 14); g.fill(); g.shadowBlur = 0;
      const full = w * hp / 20, gr = g.createLinearGradient(0, y + 6, 0, y + 6 + h); gr.addColorStop(0, '#ff6a5a'); gr.addColorStop(0.5, '#e8253c'); gr.addColorStop(1, '#a80f2e');
      if (s < 0.45) { g.fillStyle = '#fff'; g.globalAlpha = clamp(1 - s / 0.45); g.beginPath(); g.roundRect(x0, y + 6, Math.min(w, full + w / 20), h, 8); g.fill(); g.globalAlpha = clamp(dark); }
      if (full > 1) { g.fillStyle = gr; if (low) g.globalAlpha = 0.65 + 0.35 * Math.sin(t * 18); g.beginPath(); g.roundRect(x0, y + 6, Math.max(12, full), h, 8); g.fill(); }
      g.globalAlpha = 0.45; g.fillStyle = '#100e1e'; for (let i = 1; i < 20; i++) g.fillRect(x0 + i * w / 20 - 1.5, y + 6, 3, h); g.restore(); }
    // le compteur de versions
    const v = P.ver(t), n = v.b, since = v.k >= 0 && t < P.END ? t - P.L[v.k] : t >= P.END ? t - P.END - 0.25 : 9, f20 = n === 20, ca = f20 ? sm((t - P.ROAR) / 0.05) * (1 - sm((t - P.LINE1 + 0.2) / 0.2)) : since < 0 ? 0 : 1, s1 = f20 ? t - P.ROAR : since;
    if (ca > 0) { const y = 1548; text(g, 'VERSION', n > 9 ? 440 : 480, y - 74, 38, { a: ca, ls: '6px', w: 800, align: 'right', blur: 14 }); text(g, String(n), 540, y, 148, { a: ca, s: pop(s1), c: f20 ? GOLD : '#fff' }); text(g, '/ 20', n > 9 ? 648 : 606, y - 74, 38, { a: ca, ls: '2px', w: 800, align: 'left', blur: 14 });
      text(g, n === 1 || f20 ? P.NAMES[n - 1] : '+ ' + P.NAMES[n - 1], 540, y + 88, 64, { a: ca * sm(s1 / 0.08), s: pop(s1 - 0.04) || 1, c: GOLD }); }
    if (t > P.DARK + 0.45 && t < P.ROAR) { const u = t - P.DARK - 0.45, a = sm(u / 0.15); text(g, 'VERSION', 440, 1474, 38, { a, ls: '6px', w: 800, align: 'right', blur: 14 }); text(g, '20', 540, 1548, 148, { a, s: pop(u) }); text(g, '/ 20', 648, 1474, 38, { a, ls: '2px', w: 800, align: 'left', blur: 14 }); text(g, '???', 540, 1636, 64, { a, c: GOLD, ls: '6px' }); } // dans le noir
    // la fin
    if (t < P.END) { if (t > P.LINE1) text(g, '20 versions. All code.', 540, 1560, 88, { a: sm((t - P.LINE1) / 0.15), s: pop(t - P.LINE1) }); if (t > P.LINE2) text(g, 'By Claude Opus 5.6.', 540, 1664, 88, { a: sm((t - P.LINE2) / 0.15), s: pop(t - P.LINE2), c: GOLD }); }
    // l'éclat du dernier coup
    const fl = t - P.END; if (fl >= -0.034 && fl < 0.4) { g.save(); g.globalAlpha = fl < 0 ? 0.5 : Math.exp(-fl * 11); g.fillStyle = '#fff6e0'; g.fillRect(0, 0, 1080, 1920); g.restore(); }
  }
  window.UI = { draw };
})();
