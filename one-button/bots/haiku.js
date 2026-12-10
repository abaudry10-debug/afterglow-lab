// Mirror Drop : deux couloirs (x 150 / 390), la boule en y 790. Lumière = '#ffd45e', ombre = '#050308'.
window.BOT = (() => {
  let last = 0, deadT = 0;
  return (s, t) => {
    const orb = s.find((o) => o.op === 'arc' && o.fill === '#e8ffff' && o.r === 13);
    if (!orb) { if (t - deadT > 1.6) { deadT = t; window.__bot.tap(); } return; }
    // écran de fin : la boule reste dessinée ; on relance si rien ne bouge depuis longtemps (géré par la page de film)
    const lane = orb.x < 270 ? 0 : 1;
    const objs = s.filter((o) => o.op === 'arc' && (o.fill === '#ffd45e' || o.fill === '#050308'));
    const val = [0, 0];
    for (const o of objs) {
      const dy = 790 - o.y;
      if (dy < -10 || dy > 330) continue;
      const l = o.x < 270 ? 0 : 1;
      if (o.fill === '#050308') val[l] -= 100 / Math.max(20, dy);
      else val[l] += 10 / Math.max(20, dy);
    }
    if (val[1 - lane] > val[lane] + 0.05 && t - last > 0.12) { last = t; window.__bot.tap(); }
  };
})();
