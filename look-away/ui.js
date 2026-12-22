// Les textes. Pendant la course, ils restent collés à Pixel : un texte ailleurs ferait bouger les yeux et gâcherait l'expérience.
(function () {
  const P = window.PLAN, T = P.T, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(4,6,22,0.7)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4; if (o.stroke !== 0) { g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.14; g.strokeStyle = 'rgba(12,10,26,0.94)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; } g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.24 * Math.exp(-u * 11) * Math.cos(u * 26)), win = (t, a, b) => sm((t - a) / 0.12) * (1 - sm((t - b + 0.16) / 0.16));
  const say = (g, t, a, b, s, y, size, c) => { const k = win(t, a, b); if (k > 0) text(g, s, 540, y, size, { a: k, s: pop(t - a), c }); };
  function draw(g, t, S) {
    g.clearRect(0, 0, 1080, 1920);
    // l'accroche, entière dès l'image 0 ; elle revient à la toute fin pour la boucle
    const h = t < 12 ? 1 - sm((t - 1.95) / 0.2) : sm((t - 22.7) / 0.25), Y = 690;
    if (h > 0) { text(g, 'Don’t look away', 540, Y, 128, { a: h }); text(g, 'from the dog.', 540, Y + 126, 128, { a: h, c: GOLD }); }
    say(g, t, T.count, 3.7, 'Count his jumps.', 1455, 104);
    say(g, t, 5.6, 7.2, 'Eyes on him.', 1455, 92);
    say(g, t, 9.0, 11.2, 'Still counting?', 1455, 92);
    say(g, t, T.answer, T.notice - 0.05, '10 jumps.', 1455, 128, GOLD);
    say(g, t, T.notice, T.castle, 'Did you notice', 1440, 116); say(g, t, T.notice + 0.45, T.castle, 'everything else?', 1562, 116, GOLD);
    say(g, t, T.castle, T.vr - 0.05, 'That cat', 1440, 116); say(g, t, T.castle + 0.4, T.vr - 0.05, 'was a castle.', 1562, 116, GOLD);
    say(g, t, T.vr, T.sharp, 'No Man’s Sky in VR', 1440, 104); say(g, t, T.vr + 0.3, T.sharp, 'does this on purpose.', 1552, 92, GOLD);
    say(g, t, T.sharp, T.rewind, 'Sharp only where', 1440, 104); say(g, t, T.sharp + 0.3, T.rewind, 'you look.', 1556, 112, GOLD);
    say(g, t, T.rewind + 0.05, 22.75, 'Watch it again.', 1455, 116);
    // le rembobinage : deux flèches
    const k = win(t, T.rewind, 22.75); if (k > 0) { g.save(); g.globalAlpha = k * 0.95; g.fillStyle = '#fff'; g.shadowColor = 'rgba(4,6,22,.7)'; g.shadowBlur = 24; for (const x of [430, 540]) { const dx = -14 * ((t * 5) % 1); g.beginPath(); g.moveTo(x + dx, 1290); g.lineTo(x + 100 + dx, 1230); g.lineTo(x + 100 + dx, 1350); g.closePath(); g.fill(); } g.restore(); }
  }
  window.UI = { draw };
})();
