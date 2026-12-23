// Les textes : l'accroche, le compteur de survivants, les 8 couleurs et leurs effectifs, l'annonce du gagnant.
(function () {
  const P = window.PLAN, { clamp, sm, lerp } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    if ((o.a ?? 1) <= 0) return; g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.6)'; g.shadowBlur = o.blur ?? 24; g.shadowOffsetY = 4; g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.14; g.strokeStyle = 'rgba(16,14,30,0.94)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u, k = 0.16) => (u < 0 ? 0 : 1 + k * Math.exp(-u * 11) * Math.cos(u * 26)), fmt = (n) => (n >= 1000 ? '1,000' : String(n));
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function face(g, x, y, r, col, out) { // la tête de Pixel, à la couleur de l'équipe
    g.save(); g.translate(x, y); g.scale(r / 50, r / 50); const c = out ? '#6a6878' : col; g.lineWidth = 9; g.strokeStyle = 'rgba(16,14,30,0.94)'; g.lineJoin = 'round';
    const shape = () => { g.beginPath(); g.roundRect(-36, -66, 20, 40, 9); g.roundRect(16, -66, 20, 40, 9); g.roundRect(-46, -40, 92, 80, 26); }; shape(); g.stroke(); g.fillStyle = c; g.fill(); g.fillStyle = 'rgba(255,255,255,0.28)'; rr(g, -34, -34, 68, 12, 6); g.fill(); g.fillStyle = '#12121f'; rr(g, -34, -20, 68, 44, 15); g.fill();
    if (out) { g.strokeStyle = '#ff5a5a'; g.lineWidth = 6; g.lineCap = 'round'; for (const s of [-15, 15]) { g.beginPath(); g.moveTo(s - 7, -6); g.lineTo(s + 7, 8); g.moveTo(s + 7, -6); g.lineTo(s - 7, 8); g.stroke(); } } else { g.fillStyle = '#6df3ff'; rr(g, -22, -10, 13, 22, 5); g.fill(); rr(g, 9, -10, 13, 22, 5); g.fill(); } g.restore();
  }
  let outT = null; const prep = () => { if (outT) return; const R = P.race; outT = P.COL.map((_, c) => { const d = R.last.filter((x) => x.c === c); return d[0].dead > 90 ? 99 : P.filmT(d[0].dead); }); };
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920); prep(); const s = P.simT(t), n = P.count(s), by = P.counts(s), R = P.race, win = R.last[0].c, tw = P.TW, end = t >= tw;
    const ha = 1 - sm((t - 3.6) / 0.35); // l'accroche reste le temps d'être lue
    text(g, '1,000 dogs. 1 survivor.', 540, 268, 84, { a: ha }); text(g, 'Pick your color.', 540, 372, 96, { a: ha, c: GOLD });
    // le compteur, gros, puis les couleurs dessous
    const up = sm((t - 3.7) / 0.4), ca = up * (1 - sm((t - tw) / 0.12)), n0 = P.count(P.simT(Math.max(0, t - 0.07))), beat = n < n0 ? 1 + (n < 20 ? 0.12 : 0.035) : 1;
    text(g, fmt(n), 540, 360, n > 99 ? 190 : 214, { a: ca, s: beat, c: n <= 8 ? GOLD : '#fff' }); text(g, n === 1 ? 'SURVIVOR' : 'DOGS LEFT', 540, 420, 40, { a: ca, ls: '7px', w: 800, blur: 14 });
    // la rangée des couleurs : grande en bas pendant l'accroche, puis en haut
    const a2 = 1 - sm((t - tw) / 0.15), k = sm((t - 3.6) / 0.5); if (a2 > 0) for (let c = 0; c < 8; c++) {
      const x0 = 114 + c * 121.7, y0 = 1490, x1 = 114 + c * 121.7, y1 = 520, x = lerp(x0, x1, k), y = lerp(y0, y1, k), r = lerp(50, 41, k), out = by[c] === 0, u = t - outT[c]; g.save(); g.globalAlpha = a2 * (out ? 0.75 : 1);
      face(g, x, y, r * (out && u < 0.5 ? pop(u, 0.5) : 1), P.COL[c][1], out); g.restore();
      text(g, out ? 'OUT' : String(by[c]), x, y + 80, out ? 32 : 40, { a: k * a2, w: 800, blur: 10, c: out ? '#ff7a7a' : '#fff' });
    }
    if (end) { const u = t - tw, col = P.COL[win][1]; text(g, P.COL[win][0], 540, 350, 190, { c: col, s: pop(u, 0.3), a: 1 - sm((t - P.DUR + 0.3) / 0.2) }); text(g, 'WINS', 540, 480, 130, { s: pop(u - 0.08, 0.3), a: 1 - sm((t - P.DUR + 0.3) / 0.2) }); }
  }
  window.UI = { draw };
})();
