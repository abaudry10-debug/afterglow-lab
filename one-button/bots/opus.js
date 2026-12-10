// Lanternwing : lanterne en (270, 500), le papillon = le translate de drawMoth, pollen = cercle '#fff8dc' r 3,
// ombres = cercle '#0b0214' r 14, bord de la lumière = grand cercle centré. Maintenir = vers la flamme.
window.BOT = (() => {
  const CX = 270, CY = 500, SINGE = 70;
  let prev = null, deadT = 0;
  return (s, t) => {
    const moths = s.filter((o) => o.op === 'tr' && Math.hypot(o.x - CX, o.y - CY) > 20 && Math.hypot(o.x - CX, o.y - CY) < 400 && !(o.x === CX && o.y === CY + 6));
    const me = moths[moths.length - 1];
    const playing = s.some((o) => o.op === 'arc' && o.r === SINGE);
    if (!me || !playing) { window.__bot.hold(false); if (t - deadT > 1.8) { deadT = t; window.__bot.tap(); } return; }
    const rm = Math.hypot(me.x - CX, me.y - CY), am = Math.atan2(me.y - CY, me.x - CX);
    let dir = 1;
    if (prev) { let d = am - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) > 0.001) dir = Math.sign(d); }
    prev = am;
    const rings = s.filter((o) => o.op === 'arc' && Math.abs(o.x - CX) < 1 && Math.abs(o.y - CY) < 1 && o.r > 90 && o.r < 260 && o.stroke);
    const L = rings.length ? Math.min(...rings.map((o) => o.r)) : 200;
    let target = Math.min(L - 35, 150);
    let best = 1e9;
    for (const o of s) {
      if (!(o.op === 'arc' && o.fill === '#fff8dc' && o.r === 3)) continue;
      const r = Math.hypot(o.x - CX, o.y - CY);
      let da = (Math.atan2(o.y - CY, o.x - CX) - am) * dir;
      while (da < 0) da += 2 * Math.PI;
      if (da < best && r > SINGE + 12 && r < L - 15) { best = da; target = r; }
    }
    for (const o of s) {
      if (!(o.op === 'arc' && o.fill === '#0b0214' && o.r === 14)) continue;
      const r = Math.hypot(o.x - CX, o.y - CY);
      let da = (Math.atan2(o.y - CY, o.x - CX) - am) * dir;
      while (da < 0) da += 2 * Math.PI;
      if (da < 0.9 && Math.abs(r - target) < 55) target = r > (SINGE + L) / 2 ? r - 70 : r + 70;
    }
    target = Math.max(SINGE + 18, Math.min(L - 22, target));
    window.__bot.hold(rm > target + 4);
  };
})();
