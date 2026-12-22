// Les textes par-dessus l'image : l'accroche, les phrases, les étiquettes du miroir, le compteur de vitesse.
(function () {
  const P = window.PLAN, T = P.T, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f', RED = '#ff3b3b';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(4,6,22,0.7)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4; if (o.stroke !== 0) { g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.14; g.strokeStyle = 'rgba(12,10,26,0.94)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; } g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.24 * Math.exp(-u * 11) * Math.cos(u * 26)), win = (t, a, b) => sm((t - a) / 0.12) * (1 - sm((t - b + 0.16) / 0.16));
  const say = (g, t, a, b, s, y, size, c) => { const k = win(t, a, b); if (k > 0) text(g, s, 540, y, size, { a: k, s: pop(t - a), c }); };
  function pill(g, s, x, y, o = {}) { const z = o.size ?? 46; g.save(); g.globalAlpha = o.a ?? 1; g.font = `900 ${z}px ${FONT}`; g.letterSpacing = '3px'; const w = g.measureText(s).width + z * 1.1; g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1); g.shadowColor = 'rgba(4,6,22,.5)'; g.shadowBlur = 20; g.fillStyle = o.bg ?? '#fff'; g.beginPath(); g.roundRect(-w / 2, -z * 0.82, w, z * 1.64, z * 0.82); g.fill(); g.shadowBlur = 0; g.fillStyle = o.c ?? '#15131f'; g.textAlign = 'center'; g.fillText(s, 1.5, z * 0.36); g.restore(); }
  function draw(g, t, S) {
    g.clearRect(0, 0, 1080, 1920);
    // l'accroche, entière dès l'image 0 ; elle revient à la toute fin pour la boucle
    const ha = t < 12 ? 1 - sm((t - 2.35) / 0.15) : sm((t - 23.7) / 0.2); if (ha > 0) { text(g, 'What if light', 540, 300, 136, { a: ha }); text(g, 'was SLOW?', 540, 452, 172, { a: ha, c: GOLD }); }
    { const k = win(t, 2.55, T.off); if (k > 0) { const u = clamp((t - 3.1) / 0.25); text(g, '300,000 km/s', 540, 290, 104, { a: k * (1 - 0.35 * u), s: pop(t - 2.55) }); if (u > 0) { g.save(); g.globalAlpha = k; g.strokeStyle = RED; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(190, 262); g.lineTo(190 + 700 * u, 248); g.stroke(); g.restore(); } } say(g, t, 3.4, T.off, '43 km/h', 450, 170, GOLD); say(g, t, 3.9, T.off, '25 million times slower', 540, 58); }
    say(g, t, T.off, T.r1, 'Lamp OFF.', 300, 140, RED); say(g, t, T.off + 0.3, T.r1, 'Its light keeps going.', 420, 92);
    say(g, t, T.r1 + 0.1, 8.5, 'Every flash is', 290, 108); say(g, t, T.r1 + 0.35, 8.5, 'a bubble of light.', 412, 112, GOLD);
    say(g, t, 9.1, 12.5, 'Your reflection is', 270, 100); say(g, t, 9.35, 12.5, '1 SECOND LATE.', 392, 118, GOLD);
    say(g, t, 13.0, 14.5, 'Now chase the light.', 290, 100);
    say(g, t, 14.6, 16.6, 'Ahead, everything', 270, 96); say(g, t, 14.6, 16.6, 'turns BLUER.', 390, 128, '#8fd0ff');
    say(g, t, 16.8, 18.05, 'Behind you,', 270, 96); say(g, t, 16.8, 18.05, 'RED and dark.', 390, 128, '#ff7a5c');
    say(g, t, 18.15, 19.35, 'The world BENDS.', 330, 116);
    { const k = win(t, 14.6, 19.35); if (k > 0) { const b = P.beta(t), w = 620, x = 540 - w / 2, y = 1470; g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(8,10,28,.72)'; g.beginPath(); g.roundRect(x - 34, y - 104, w + 68, 176, 40); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(x, y + 10, w, 28, 14); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.roundRect(x, y + 10, Math.max(28, w * b), 28, 14); g.fill(); g.restore(); text(g, Math.round(b * 100) + '% of light speed', 540, y - 26, 62, { a: k, stroke: 0, blur: 0 }); text(g, 'artist’s view: real effects, softened', 540, y + 122, 34, { a: k * 0.85, w: 700, blur: 10, stroke: 5 }); } }
    say(g, t, 19.75, 21.1, 'In real life, sunlight is', 270, 84); say(g, t, 20.0, 21.1, '8 MINUTES OLD.', 396, 126, GOLD);
    say(g, t, 21.15, 23.68, 'If the Sun vanished…', 270, 96); say(g, t, T.dark + 0.05, 23.68, 'you’d know 8 min later.', 392, 90, GOLD);
  }
  window.UI = { draw };
})();
