// Les textes par-dessus l'image : l'accroche et ses deux étiquettes, le nom de l'animal, ce que ses yeux changent, les repères dessinés.
(function () {
  const P = window.PLAN, T = P.T, { clamp, sm } = P, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f', RED = '#ff3b3b', ORANGE = '#ff8a1f';
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(4,6,22,0.7)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4; if (o.stroke !== 0) { g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.14; g.strokeStyle = 'rgba(12,10,26,0.94)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; } g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.24 * Math.exp(-u * 11) * Math.cos(u * 26)), win = (t, a, b) => sm((t - a) / 0.12) * (1 - sm((t - b + 0.16) / 0.16));
  const say = (g, t, a, b, s, y, size, c) => { const k = win(t, a, b); if (k > 0) text(g, s, 540, y, size, { a: k, s: pop(t - a), c }); };
  function pill(g, s, x, y, o = {}) { const z = o.size ?? 46; g.save(); g.globalAlpha = o.a ?? 1; g.font = `900 ${z}px ${FONT}`; g.letterSpacing = '3px'; const w = g.measureText(s).width + z * 1.1; g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1); g.shadowColor = 'rgba(4,6,22,.5)'; g.shadowBlur = 20; g.fillStyle = o.bg ?? '#fff'; g.beginPath(); g.roundRect(-w / 2, -z * 0.82, w, z * 1.64, z * 0.82); g.fill(); g.shadowBlur = 0; g.fillStyle = o.c ?? '#15131f'; g.textAlign = 'center'; g.fillText(s, 1.5, z * 0.36); g.restore(); }
  function animal(g, t, a, b, icon, name) { const k = win(t, a, b); if (k <= 0) return; const s = pop(t - a); g.save(); g.globalAlpha = k; g.font = '132px "Noto Color Emoji"'; g.textAlign = 'center'; g.translate(540, 200); g.scale(s, s); g.fillStyle = 'rgba(255,255,255,0.94)'; g.shadowColor = 'rgba(4,6,22,.5)'; g.shadowBlur = 22; g.beginPath(); g.arc(0, -4, 104, 0, 7); g.fill(); g.shadowBlur = 0; g.fillText(icon, 0, 42); g.restore(); pill(g, name, 540, 330, { a: k, s, bg: GOLD }); }
  function ring(g, q, r, t, c, a = 1) { g.save(); g.globalAlpha = a; g.lineWidth = 9; g.strokeStyle = c; g.shadowColor = 'rgba(4,6,22,.8)'; g.shadowBlur = 14; g.setLineDash([r * 0.42, r * 0.2]); g.lineDashOffset = -t * 60; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke(); g.restore(); }
  function draw(g, t, S) {
    g.clearRect(0, 0, 1080, 1920);
    // l'accroche, entière dès l'image 0 ; elle revient à la toute fin pour la boucle
    const ha = t < 12 ? 1 - sm((t - 2.0) / 0.15) : sm((t - 23.55) / 0.25);
    if (ha > 0) { text(g, 'Your dog sees', 540, 262, 124, { a: ha }); text(g, 'this game like THIS.', 540, 382, 102, { a: ha, c: GOLD }); }
    const x = P.divider(t) * 1080, la = t < 12 ? 1 - sm((t - 2.0) / 0.15) : sm((t - 23.1) / 0.2); // les étiquettes suivent la ligne
    if (la > 0 && x > -400) { pill(g, 'YOU', x - 150, 520, { a: la * sm((x - 60) / 200) }); pill(g, 'YOUR DOG', x + 220, 520, { a: la * sm((1180 - x) / 200), bg: '#ffe27a' }); }
    animal(g, t, T.dog + 0.05, T.eagle, '🐶', 'DOG'); say(g, t, T.dog + 0.2, T.lost, 'No red.', 490, 122); say(g, t, T.dog + 0.6, T.lost, 'Only blue and yellow.', 600, 86);
    say(g, t, T.lost, T.eagle, 'Where’s the red ball?', 490, 92); if (t > T.found && t < T.eagle) { const k = win(t, T.found, T.eagle), r = 560 / S.ball[2] * 1.15; ring(g, S.ball, Math.max(70, r) * (1 + 0.8 * Math.exp(-(t - T.found) * 9)), t, '#fff', k); text(g, 'here', S.ball[0], S.ball[1] - Math.max(70, r) - 26, 54, { a: k }); }
    animal(g, t, T.eagle + 0.45, T.bee, '🦅', 'EAGLE'); say(g, t, T.eagle + 0.65, T.zoom + 0.05, 'Can you see the rabbit?', 490, 86);
    { const k = win(t, T.zoom - 0.75, T.sharp - 0.45); if (k > 0) ring(g, S.rab, 60 + 190 * sm((t - T.zoom + 0.2) / 0.9) + 120 * Math.exp(-(t - T.zoom + 0.75) * 8), t, '#fff', k); }
    say(g, t, T.zoom + 0.2, T.sharp, 'With your eyes…', 490, 96); say(g, t, T.sharp, T.bee, '2× sharper', 500, 128, GOLD); say(g, t, T.sharp + 0.3, T.bee, 'than yours.', 612, 104);
    animal(g, t, T.bee + 0.35, T.night, '🐝', 'BEE'); say(g, t, T.bee + 0.5, T.guide, 'Sees ultraviolet.', 490, 104); say(g, t, T.guide, T.night, 'Flowers turn into targets.', 490, 80);
    say(g, t, T.night + 0.15, T.heat, 'Now, total darkness.', 490, 96);
    animal(g, t, T.heat + 0.25, T.shrimp, '🐍', 'PIT VIPER'); say(g, t, T.heat + 0.4, 16.1, 'Sees body heat.', 490, 112); say(g, t, 16.1, T.shrimp, 'You can’t hide.', 490, 116, GOLD);
    animal(g, t, T.shrimp + 0.35, T.human, '🦐', 'MANTIS SHRIMP'); say(g, t, T.shrimp + 0.5, T.truth, '12 color sensors.', 490, 108, GOLD); say(g, t, T.shrimp + 1.1, T.truth, 'You have 3.', 610, 104);
    say(g, t, T.truth + 0.1, T.human, 'Yet it’s WORSE than you', 490, 82); say(g, t, T.truth + 0.35, T.human, 'at telling colors apart.', 590, 82);
    { const k = win(t, 20.5, T.human - 0.05); if (k > 0) { const a = S.ball, b = S.ball2; ring(g, a, 760 / a[2], t, '#fff', k); ring(g, b, 760 / b[2], t, '#fff', k); const w = pop(t - 20.5); text(g, 'Red ball.', 452, 1390, 80, { a: k, s: w, c: RED, align: 'right' }); text(g, 'Orange ball.', 482, 1390, 80, { a: k, s: w, c: ORANGE, align: 'left' }); say(g, t, 21.0, T.human, 'To it, nearly the same.', 1486, 78, GOLD); } }
    say(g, t, T.human + 0.2, 23.55, 'Your dog will never', 300, 100); say(g, t, T.human + 0.4, 23.55, 'see this red.', 416, 122, RED);
    // l'honnêteté : ces couleurs sont traduites
    const fa = Math.max(win(t, T.bee + 0.6, T.night), win(t, T.heat + 0.5, T.shrimp), win(t, T.shrimp + 0.6, 20.4)); if (fa > 0) text(g, t > T.shrimp ? 'artist’s view' : t > T.heat ? 'false colors: heat is invisible to us' : 'false colors: UV is invisible to us', 540, 1500, 38, { a: fa * 0.85, w: 700, blur: 10, stroke: 5 });
  }
  window.UI = { draw };
})();
