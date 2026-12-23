// Les textes : l'accroche, le niveau (= l'âge) et sa barre d'expérience, les événements du jeu, la question.
(function () {
  const P = window.PLAN, { T, clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    if ((o.a ?? 1) <= 0) return; g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px';
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1); g.shadowColor = 'rgba(8,6,20,0.55)'; g.shadowBlur = o.blur ?? 22; g.shadowOffsetY = 4;
    g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.14; g.strokeStyle = 'rgba(22,18,36,0.95)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.20 * Math.exp(-u * 10) * Math.cos(u * 24)), band = (t, a, b, f = 0.15) => sm((t - a) / f) * sm((b - t) / f);
  const MSG = [[T.child, '+ PET UNLOCKED', 2.0], [T.teen, '+ BIKE UNLOCKED', 1.9], [T.leave, 'TUTORIAL COMPLETE', 1.7], [T.meet, 'PLAYER 2 JOINED', 2.0], [T.fam, 'PLAYER 3 JOINED', 2.0]];
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920);
    const back = sm((t - 25.85) / 0.25), ha = Math.max(1 - sm((t - 2.6) / 0.3), back); // l'accroche est déjà là à la première et à la dernière image
    text(g, 'YOUR LIFE,', 540, 318, 146, { a: ha }); text(g, 'as a video game.', 540, 428, 102, { a: ha, c: GOLD });
    text(g, 'Coded by Opus 5.6', 540, 712, 36, { a: ha, w: 800, blur: 8 });
    // le niveau
    const lv = P.level(t), aLv = t < T.stop + 0.75 ? 1 - sm((t - T.stop - 0.5) / 0.25) : sm((t - T.baby) / 0.05), y = 604;
    if (aLv > 0) {
      let last = 9; const u0 = [...P.UPS, T.baby].filter((x) => x <= t).pop(); if (u0 !== undefined) last = t - u0; const frac = t >= T.baby ? 0 : lv >= 80 ? 1 : P.age(t) - lv, s = pop(last), small = t < T.child ? 0 : 0;
      g.save(); g.font = `900 132px ${FONT}`; const wn = g.measureText(String(lv)).width; g.font = `800 58px ${FONT}`; g.letterSpacing = '4px'; const wl = g.measureText('LEVEL').width; g.restore();
      const w = wl + 22 + wn, x0 = 540 - w / 2; text(g, 'LEVEL', x0, y, 58, { a: aLv, w: 800, ls: '4px', align: 'left', blur: 12 }); text(g, String(lv), x0 + wl + 22 + wn / 2, y, 132, { a: aLv, s, c: GOLD });
      const bw = 420, bx = 540 - bw / 2, by = y + 30; g.save(); g.globalAlpha = aLv; g.shadowColor = 'rgba(8,6,20,0.5)'; g.shadowBlur = 12; g.fillStyle = 'rgba(22,18,36,0.92)'; g.beginPath(); g.roundRect(bx - 6, by - 6, bw + 12, 30, 15); g.fill(); g.shadowBlur = 0; const f = Math.max(0.045, frac); g.fillStyle = GOLD; g.beginPath(); g.roundRect(bx, by, bw * f, 18, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.roundRect(bx + 5, by + 3, Math.max(4, bw * f - 10), 5, 2.5); g.fill(); g.restore();
      // les années accélèrent
      const sp = t < 16.5 ? 0 : t < 17.5 ? 2 : t < 18.6 ? 4 : 8, fa = band(t, 16.5, T.stop - 0.1, 0.12); if (fa > 0 && sp) { const c = [16.5, 17.5, 18.6].filter((x) => x <= t).pop(), k = pop(t - c); g.save(); g.globalAlpha = fa; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(22,18,36,0.95)'; g.lineWidth = 9; g.lineJoin = 'round'; for (let i = 0; i < 2; i++) { const x = 446 + i * 36, yy = by + 74; g.beginPath(); g.moveTo(x, yy - 22); g.lineTo(x + 34, yy); g.lineTo(x, yy + 22); g.closePath(); g.stroke(); g.fill(); } g.restore(); text(g, '×' + sp, 582, by + 95, 60, { a: fa, s: k, blur: 10 }); }
    }
    for (const [a, s, d] of MSG) { const u = t - a; if (u < 0 || u > d) continue; text(g, s, 540, 402, s.length > 15 ? 84 : 90, { a: sm(u / 0.06) * sm((d - u) / 0.2), s: pop(u) }); }
    text(g, 'Which level', 540, 566, 138, { a: band(t, T.view + 0.05, 24.15), s: pop(t - T.view - 0.05) }); text(g, 'are you?', 540, 704, 138, { a: band(t, T.view + 0.3, 24.15), s: pop(t - T.view - 0.3), c: GOLD });
    text(g, 'NEW GAME +', 540, 604, 104, { a: band(t, 24.4, T.baby, 0.08), s: pop(t - 24.4) });
  }
  window.UI = { draw };
})();
