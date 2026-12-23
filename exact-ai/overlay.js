// L'habillage : la barre de consigne, le trait de lumière, les poignées, les boîtes de collision, les contours, les textes.
// Tout se cale sur plan.json (positions projetées par la même caméra que l'image 3D).
(function () {
  const FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f', NEON = '#4dff9d', ORANGE = '#ff9a2e', CYAN = '#6fe9ff';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u, ramp = (t, a, b) => sm((t - a) / (b - a));
  const pop = (u) => (u < 0 ? 0 : 1 + 0.28 * Math.exp(-u * 11) * Math.cos(u * 26)), rnd = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
  let P;
  // le film se rembobine de UNDO à DUR : quel instant de l'image 3D montrer
  const back = (t) => { const u = clamp((t - P.UNDO) / (P.DUR - P.UNDO)), a = 0.16, k = 1 / (1 - a), e = u < a ? k * u * u / (2 * a) : u < 1 - a ? k * (u - a / 2) : 1 - k * (1 - u) * (1 - u) / (2 * a); return P.UNDO * (1 - e); };
  const src = (t) => (t < P.UNDO ? t : back(t));
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px'; g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.75)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4; g.lineJoin = 'round'; g.lineWidth = o.stroke ?? size * 0.13; g.strokeStyle = 'rgba(16,14,30,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0; g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const line = (g, a, b) => { if (a[2] < 0.2 || b[2] < 0.2) return; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]], FACES = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  function wire(g, p, col, a, w = 5, fill = 0) {
    g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = col; g.shadowBlur = 22;
    if (fill && p.every((q) => q[2] > 0.2)) { g.save(); g.globalAlpha = a * fill; g.fillStyle = col; g.shadowBlur = 0; for (const f of FACES) { g.beginPath(); f.forEach((k, i) => (i ? g.lineTo(p[k][0], p[k][1]) : g.moveTo(p[k][0], p[k][1]))); g.fill(); } g.restore(); }
    for (const [i, j] of EDGES) line(g, p[i], p[j]); g.restore();
  }
  function hull(pts) { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (q) => { const r = []; for (const x of q) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], x) <= 0) r.pop(); r.push(x); } r.pop(); return r; }; return [...h(p), ...h(p.reverse())]; }

  const BAR = { x: 62, y: 1396, w: 872, h: 124 };
  function prompt(g, t, bg) {
    // la consigne en cours ; à la fin elle s'efface lettre par lettre et la 1re recommence à se taper
    let k = 0; P.PROMPTS.forEach((p, i) => { if (t >= p[1] - 0.12) k = i; }); let tt = t; if (t >= P.DUR - 0.9) { k = 0; tt = t - P.DUR; }
    const [s, a, b, send, hit] = P.PROMPTS[k], prev = k ? P.PROMPTS[k - 1][0] : null; let n = Math.round(s.length * clamp((tt - a) / (b - a))), txt = s.slice(0, n), sent = tt - send;
    if (k === 6 && t > 23.0) txt = s.slice(0, Math.round(s.length * (1 - clamp((t - 23) / 0.1))));
    if (tt < a && prev) txt = prev.slice(0, Math.round(prev.length * clamp((a - tt) / 0.12)));
    const { x, y, w, h } = BAR, press = sent >= 0 ? Math.exp(-sent * 9) : 0, sc = 1 - 0.035 * press, active = sent < 0 && n > 0;
    g.save(); g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-x - w / 2, -y - h / 2);
    const rr = () => { g.beginPath(); g.roundRect(x, y, w, h, h / 2); };
    g.save(); g.shadowColor = `rgba(120,150,255,${0.45 + 0.5 * press})`; g.shadowBlur = 46; g.fillStyle = 'rgba(14,16,32,0.9)'; rr(); g.fill(); g.restore();
    g.save(); rr(); g.clip(); g.filter = 'blur(26px) brightness(0.62) saturate(1.3)'; g.drawImage(bg, 0, 0, 1080, 1920); g.filter = 'none'; g.fillStyle = 'rgba(16,18,38,0.62)'; g.fillRect(x, y, w, h);
    const gl = g.createLinearGradient(0, y, 0, y + h); gl.addColorStop(0, 'rgba(255,255,255,0.20)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.03)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(x, y, w, h); if (press > 0.02) { g.fillStyle = `rgba(190,225,255,${press * 0.65})`; g.fillRect(x, y, w, h); } g.restore();
    const an = t * 1.4, bd = g.createLinearGradient(x + w / 2 - Math.cos(an) * w / 2, y, x + w / 2 + Math.cos(an) * w / 2, y + h); bd.addColorStop(0, '#7fe8ff'); bd.addColorStop(0.5, '#a58bff'); bd.addColorStop(1, '#ffb86b'); g.strokeStyle = bd; g.lineWidth = 5 + 4 * press; g.shadowColor = '#8fa8ff'; g.shadowBlur = 18; rr(); g.stroke(); g.shadowBlur = 0;
    // l'étincelle de l'IA
    const cx = x + 66, cy = y + h / 2, r = 27 * (1 + 0.35 * press + (active ? 0.05 * Math.sin(t * 20) : 0)); g.save(); g.translate(cx, cy); g.rotate(sent >= 0 && sent < 0.6 ? sm(sent / 0.6) * Math.PI : 0); const sg = g.createLinearGradient(-r, -r, r, r); sg.addColorStop(0, '#9ff0ff'); sg.addColorStop(1, '#c39bff'); g.fillStyle = sg; g.shadowColor = '#a9c8ff'; g.shadowBlur = 24; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, R = i % 2 ? r * 0.30 : r; g[i ? 'lineTo' : 'moveTo'](Math.cos(q) * R, Math.sin(q) * R); } g.closePath(); g.fill(); g.restore();
    g.font = `800 ${txt.length > 22 || s.length > 22 ? 53 : 63}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 10; g.fillText(txt, x + 116, cy + 3); const tw = g.measureText(txt).width; g.shadowBlur = 0;
    if (sent < 0 || sent > 0.5) if (active || Math.floor(t * 2.4) % 2) { g.fillStyle = CYAN; g.fillRect(x + 121 + tw, cy - 32, 6, 64); }
    g.restore();
  }
  function streak(g, t) { // la phrase devient un trait de lumière qui file dans la scène
    for (const [k, [, , , send, hit]] of P.PROMPTS.entries()) {
      const u = (t - send) / (hit - send); if (u < 0 || t > hit + 0.45) continue; const F = P.frames[Math.min(P.frames.length - 1, Math.round(hit * P.FPS))], D = k === 6 ? [540, 800] : k === 1 ? [600, 560] : F.dog, A = [BAR.x + BAR.w * 0.5, BAR.y], C = [k % 2 ? 1000 : 90, 1020];
      const at = (v) => [(1 - v) ** 2 * A[0] + 2 * v * (1 - v) * C[0] + v * v * D[0], (1 - v) ** 2 * A[1] + 2 * v * (1 - v) * C[1] + v * v * D[1]];
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      if (u <= 1.25) for (let i = 0; i < 26; i++) { const a = clamp(Math.pow(clamp(u), 1.3) - i * 0.022), b = clamp(a - 0.024), q = at(a), z = at(b), f = 1 - i / 26, al = f * (1 - ramp(u, 1, 1.25)); g.strokeStyle = `rgba(${lerp(150, 235, f)},${lerp(130, 245, f)},255,${al})`; g.lineWidth = 3 + 20 * f * f; g.shadowColor = '#8fb4ff'; g.shadowBlur = 30; g.beginPath(); g.moveTo(...q); g.lineTo(...z); g.stroke(); }
      const e = t - hit; if (e >= 0) { const f = Math.exp(-e * 9), R = 60 + 620 * (1 - Math.exp(-e * 7)), gr = g.createRadialGradient(...D.slice(0, 2), 0, ...D.slice(0, 2), 260); gr.addColorStop(0, `rgba(225,240,255,${0.6 * f})`); gr.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1920); g.strokeStyle = `rgba(190,225,255,${0.7 * f})`; g.lineWidth = 10 * f; g.beginPath(); g.arc(D[0], D[1], R, 0, 7); g.stroke();
        for (let i = 0; i < 22; i++) { const q = rnd(i + k * 40) * 6.28, v = 150 + 520 * rnd(i + 99 + k), d = v * (1 - Math.exp(-e * 6)) / 1.5; g.fillStyle = `rgba(200,230,255,${f})`; g.beginPath(); g.arc(D[0] + Math.cos(q) * d, D[1] + Math.sin(q) * d, 7 * f, 0, 7); g.fill(); } }
      g.restore();
    }
  }
  // une étiquette d'éditeur en haut : un mot, un nombre
  function chip(g, label, val, t0, t1, t, col = '#fff', bump = t0) { const a = Math.min(ramp(t, t0, t0 + 0.1), 1 - ramp(t, t1 - 0.12, t1)); if (a <= 0) return; if (val === null) return text(g, label, 540, 330, 112, { a, s: pop(t - t0), c: col, ls: '2px' }); text(g, label, 540, 262, 50, { a, w: 800, ls: '7px', blur: 16 }); text(g, String(val), 540, 428, 158, { a, s: pop(t - bump), c: col }); }

  function draw(g, t, bg) {
    const F = P.frames[Math.min(P.frames.length - 1, Math.round(t * P.FPS))], live = t < P.UNDO;
    if (live) {
      // poignées d'échelle
      const sa = ramp(t, 0.6, 0.72) * (1 - ramp(t, 2.3, 2.6));
      if (sa > 0) { wire(g, F.dbox, ORANGE, sa, 5); g.save(); g.globalAlpha = sa; for (const p of F.dbox) if (p[2] > 0.2) { const r = 15; g.fillStyle = '#fff'; g.strokeStyle = ORANGE; g.lineWidth = 6; g.shadowColor = ORANGE; g.shadowBlur = 16; g.beginPath(); g.roundRect(p[0] - r, p[1] - r, 2 * r, 2 * r, 5); g.fill(); g.stroke(); } g.restore();
        const last = P.STEPS.filter((s) => t >= s[0]).pop(); text(g, `×${F.s.toFixed(1)}`, 830, 1330, 120, { a: sa, c: ORANGE, s: last ? pop(t - last[0]) : 1 }); }
      // boîtes de collision
      if (F.obs) { const on = (i) => clamp((t - 3.88 - i * 0.045) / 0.08); F.obs.map((o, i) => [o, i]).reverse().forEach(([o, i]) => { const u = t - o.pop, z = o.p.reduce((s, q) => s + q[2], 0) / 8; if (z < 0.6) return; if (u < 0.09) wire(g, o.p, u > 0 ? '#ffffff' : NEON, on(i), clamp(60 / z, 3, 8), u > 0 ? 0.5 : 0.07); if (u >= 0 && u < 0.5) { const c = [0, 1].map((k) => o.p.reduce((s, q) => s + q[k], 0) / 8), R = clamp(900 / z, 40, 260), f = Math.exp(-u * 8); g.save(); g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 14; j++) { const a = rnd(j + i * 31) * 6.28, d = R * (0.3 + rnd(j * 3 + i)) * (1 - Math.exp(-u * 9)), s = clamp(110 / z, 5, 20) * f; g.fillStyle = NEON; g.globalAlpha = f; g.fillRect(c[0] + Math.cos(a) * d - s / 2, c[1] + Math.sin(a) * d - s / 2, s, s); } g.restore(); } });
        const da = ramp(t, 3.9, 4.0) * (1 - ramp(t, 4.7, 5.0)); if (da > 0) wire(g, F.dbox, CYAN, da, 5); }
      const left = P.pops.filter((p) => p > t).length, lp = P.pops.filter((p) => p <= t).pop() ?? 4.35; chip(g, 'OBSTACLES', left, 4.35, 6.85, t, left ? '#fff' : NEON, lp);
      // la construction du monde
      [['WIREFRAME', 7.62, 8.0, CYAN], ['SHAPES', 8.0, 8.38, '#fff'], ['MATERIALS', 8.38, 9.0, '#ff9fcb'], ['LIGHT', 9.0, 10.3, GOLD]].forEach(([s, a, b, c]) => chip(g, s, null, a, b, t, c));
      // les « bugs »
      if (F.bugs) F.bugs.forEach((b, i) => { const u = t - b.pop, a = clamp((t - 11.7 - i * 0.012) / 0.06), z = b.c[2]; if (z < 0.4) return;
        if (u < 0) { const h = hull(b.p), c = b.c, k = 1 + 16 / Math.max(30, Math.hypot(h[0][0] - c[0], h[0][1] - c[1])); g.save(); g.globalAlpha = a; g.strokeStyle = ORANGE; g.lineWidth = 5; g.lineJoin = 'round'; g.shadowColor = '#ff6a00'; g.shadowBlur = 18; g.beginPath(); h.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k)); g.closePath(); g.stroke(); g.restore(); }
        else if (u < 0.45) { const f = Math.exp(-u * 7), R = 330 / z; g.save(); for (let j = 0; j < 16; j++) { const q = rnd(j + i * 17) * 6.28, d = R * rnd(j * 5 + i) * (0.4 + 1.6 * (1 - Math.exp(-u * 7))), s = clamp(70 / z, 6, 22) * f; g.globalAlpha = f; g.fillStyle = ['#ff9a2e', '#5ed4ff', '#ffe45a', '#ff86c2', '#c0a0ff'][b.col]; g.fillRect(b.c[0] + Math.cos(q) * d - s / 2, b.c[1] + Math.sin(q) * d - s / 2 + 60 * u * u, s, s); } g.restore(); } });
      const nb = P.bugpops.filter((p) => p > t).length, bp = P.bugpops.filter((p) => p <= t).sort((a, b) => a - b).pop() ?? 11.75; chip(g, 'BUGS', nb, 11.75, 14.1, t, nb ? ORANGE : NEON, bp);
      [['SKELETON', 14.8, 15.32, CYAN], ['MUSCLES', 15.32, 15.82, '#ff7a6b'], ['FUR', 15.82, 16.7, '#ffb163']].forEach(([s, a, b, c]) => chip(g, s, null, a, b, t, c));
      // il dort
      for (let i = 0; i < 6; i++) { const u = (t - 17.55 - i * 0.42) / 1.5; if (u > 0 && u < 1 && t < 20.1) text(g, 'z', F.nose[0] - 20 + 60 * u + 26 * Math.sin(u * 7 + i), F.nose[1] - 260 * u - 60, 60 + 60 * u, { a: Math.min(1, 5 * u, 3 * (1 - u)), c: '#fff', blur: 10 }); }
      if (t > 19.86 && F.glass) { const e = t - 19.86, f = Math.exp(-e * 5); if (f > 0.02) wire(g, F.glass, '#d8fbff', f, 9); }
      chip(g, 'WAYS TO LOSE', 0, 19.98, 20.72, t, NEON); chip(g, 'WAYS TO PLAY', 0, 20.76, 22.0, t, '#ff6b6b');
    } else { // rembobinage
      const u = (t - P.UNDO) / (P.DUR - P.UNDO), a = Math.min(1, u * 12, (1 - u) * 10); g.save(); g.globalAlpha = 0.10 * a; g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const y = ((rnd(i + Math.floor(t * 30)) * 1920)); g.fillRect(0, y, 1080, 3 + 9 * rnd(i * 7 + Math.floor(t * 30))); } g.restore();
      const la = Math.min(ramp(t, 22.12, 22.22), 1 - ramp(t, 23.72, 23.8)); text(g, 'It heard your words.', 540, 262, 92, { a: la, s: pop(t - 22.12) }); text(g, 'Not what you meant.', 540, 370, 92, { a: Math.min(la, ramp(t, 22.62, 22.72)), s: pop(t - 22.62), c: GOLD });
    }
    // l'accroche : là dès l'image 0
    const ha = t > 23.8 ? 1 : 1 - ramp(t, 3.5, 3.8); if (ha > 0) { text(g, 'This AI does', 540, 252, 96, { a: ha }); text(g, 'EXACTLY what you say.', 540, 356, 86, { a: ha, c: GOLD }); }
    streak(g, t); prompt(g, t, bg);
  }
  window.OV = { load: (p) => { P = p; }, draw, src, back };
  if (typeof module !== 'undefined') module.exports = window.OV;
})();
