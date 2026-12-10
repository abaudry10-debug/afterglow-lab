// Duskloop : centre (270, 470), anneaux 118 / 205, l'étincelle = cercle blanc r 9, sens des angles croissants.
// Pollen doré = '#ffe9a8' ; éclat rouge = un translate posé sur un anneau.
window.BOT = (() => {
  const CX = 270, CY = 470, R = [118, 205];
  let last = 0, deadT = 0;
  const ring = (x, y) => { const d = Math.hypot(x - CX, y - CY); return Math.abs(d - R[0]) < 10 ? 0 : Math.abs(d - R[1]) < 10 ? 1 : -1; };
  return (s, t) => {
    const me = s.find((o) => o.op === 'arc' && o.fill === '#ffffff' && o.r === 9);
    if (!me) { if (t - deadT > 1.6) { deadT = t; window.__bot.tap(); } return; }
    const d = Math.hypot(me.x - CX, me.y - CY);
    const cur = Math.abs(d - R[0]) < Math.abs(d - R[1]) ? 0 : 1;
    const a0 = Math.atan2(me.y - CY, me.x - CX);
    const val = [0, 0];
    for (const o of s) {
      let kind = null;
      if (o.op === 'arc' && o.fill === '#ffe9a8') kind = 'm';
      else if (o.op === 'tr') kind = 's';
      if (!kind) continue;
      const r = ring(o.x, o.y); if (r < 0) continue;
      let da = Math.atan2(o.y - CY, o.x - CX) - a0;
      while (da < -0.3) da += Math.PI * 2;
      while (da > Math.PI * 2 - 0.3) da -= Math.PI * 2;
      if (da > 1.6) continue;
      const near = Math.max(0.08, da);
      if (kind === 's') val[r] -= 3 / near; else val[r] += 0.4 / near;
    }
    if (val[1 - cur] > val[cur] + 0.2 && t - last > 0.18) { last = t; window.__bot.tap(); }
  };
})();
