// Les textes par-dessus l'image : l'accroche, les deux compteurs, l'écart qui fond, l'étiquette de la balle, la fin.
(function () {
  const P = window.PLAN, T = P.T, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', RED = '#ff5b8d', BLUE = '#6cc4ff', GOLD = '#ffd23f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; if (o.tab) g.fontVariantCaps = 'normal';
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(4,6,22,0.75)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4;
    if (o.stroke !== 0) { g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(10,12,32,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; }
    g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.28 * Math.exp(-u * 11) * Math.cos(u * 26)), win = (t, a, b) => sm((t - a) / 0.12) * (1 - sm((t - b + 0.2) / 0.2)), nf = (n) => n.toLocaleString('en-US');
  const say = (g, t, a, b, s, y, size, c) => { const k = win(t, a, b); if (k > 0) text(g, s, 540, y, size, { a: k, s: pop(t - a), c }); };
  function draw(g, t, S) {
    g.clearRect(0, 0, 1080, 1920);
    // l'accroche : entière dès l'image 0
    const ha = 1 - sm((t - 2.45) / 0.2);
    if (ha > 0) { text(g, 'POKÉMON RED & BLUE', 540, 176, 46, { a: ha, ls: '5px', w: 800, c: GOLD, blur: 14 }); text(g, 'Holding B', 540, 300, 132, { a: ha, c: RED }); text(g, 'NEVER caught', 540, 420, 112, { a: ha }); text(g, 'a Pokémon.', 540, 532, 112, { a: ha }); }
    // le test : deux compteurs, l'écart entre les deux
    const ca = sm((t - 2.7) / 0.2) * (1 - sm((t - T.rewind) / 0.3));
    if (ca > 0) {
      { const q = g.createLinearGradient(0, 0, 0, 760); q.addColorStop(0, `rgba(6,10,32,${0.72 * ca})`); q.addColorStop(0.7, `rgba(6,10,32,${0.5 * ca})`); q.addColorStop(1, 'rgba(6,10,32,0)'); g.fillStyle = q; g.fillRect(0, 0, 1080, 760); }
      const n = P.count(t), b = P.CB[n], m = P.CN[n], same = t >= T.same, pb = n ? b / n * 100 : 0, pm = n ? m / n * 100 : 0;
      text(g, n < 1 ? 'So we tested it.' : `${nf(n)} ${n === 1 ? 'throw' : 'throws'} each`, 540, 206, 66, { a: ca, c: GOLD });
      for (const [x, l, k, p, c] of [[285, 'HOLDING B', b, pb, RED], [795, 'NO B', m, pm, BLUE]]) {
        text(g, l, x, 292, 44, { a: ca, ls: '4px', w: 800, c, blur: 14 }); text(g, nf(k), x, 412, 124, { a: ca }); text(g, 'caught', x, 460, 38, { a: ca, w: 700, blur: 12 });
        // la jauge du taux de capture
        g.save(); g.globalAlpha = ca * 0.55; g.fillStyle = '#0a0c20'; g.beginPath(); g.roundRect(x - 200, 486, 400, 26, 13); g.fill(); g.globalAlpha = ca; g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 18; g.beginPath(); g.roundRect(x - 200, 486, Math.max(26, 400 * clamp(p / 80)), 26, 13); if (n) g.fill(); g.restore();
      }
      const gap = pb - pm, G = win(t, P.landT(4), T.same);
      if (G > 0) text(g, Math.abs(gap) < 0.05 ? 'Gap: 0.0 pts' : `${gap > 0 ? 'B' : 'No B'} leads by ${Math.abs(gap).toFixed(1)} pts`, 540, 602, 60, { a: G * ca, c: Math.abs(gap) < 1.5 ? '#fff' : gap > 0 ? RED : BLUE });
      if (same) { text(g, `${pb.toFixed(1)}%  =  ${pm.toFixed(1)}%`, 540, 624, 92, { a: ca, s: pop(t - T.same), c: GOLD }); if (t > T.same + 0.45) text(g, 'B did nothing.', 540, 1480, 118, { a: ca, s: pop(t - T.same - 0.45) }); }
    }
    // pourquoi : le résultat voyage déjà avec la balle
    say(g, t, T.back - 0.1, T.flyEnd + 0.25, 'Already decided', 300, 112, GOLD); say(g, t, T.back + 0.35, T.flyEnd + 0.25, 'before the ball even flies.', 412, 80);
    const la = win(t, T.back + 0.75, T.flyEnd + 0.1);
    if (la > 0) {
      const q = S.project(S.ball), bx = clamp(q[0], 330, 750), r = 900 / q[2] * 0.95, y = Math.max(500, q[1] - r - 175), s = pop(t - T.back - 0.75);
      g.save(); g.globalAlpha = la; g.translate(bx, y + 60); g.scale(s, s); g.translate(-bx, -y - 60); g.shadowColor = 'rgba(4,6,22,.6)'; g.shadowBlur = 24; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(bx - 280, y - 10, 560, 148, 26); g.fill(); g.beginPath(); g.moveTo(bx - 24, y + 136); g.lineTo(bx + 24, y + 136); g.lineTo(bx, y + 168); g.fill(); g.restore();
      text(g, 'ESCAPES', bx, y + 70, 72, { a: la, stroke: 0, blur: 0, c: '#e0245e' }); text(g, 'rolled 201, needed 85 or less', bx, y + 114, 37, { a: la, stroke: 0, blur: 0, w: 700, c: '#23253a' });
    }
    say(g, t, T.sh1 - 0.2, T.burst2 + 0.2, 'The shakes?', 320, 124); say(g, t, T.sh2 - 0.1, T.burst2 + 0.2, 'Just a show.', 446, 112, GOLD);
    say(g, t, T.read, T.still, 'The game never', 320, 118); say(g, t, T.read + 0.3, T.still, 'checks B.', 450, 132, RED);
    say(g, t, T.still, 24.6, 'And you’ll still', 320, 118); say(g, t, T.still + 0.25, 24.6, 'hold it.', 450, 132, GOLD);
  }
  window.UI = { draw };
})();
