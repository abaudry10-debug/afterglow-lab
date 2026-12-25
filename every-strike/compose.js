// L'image à l'instant t : la version d'avant, et la nouvelle qui s'ouvre de part et d'autre de l'éclair, comme une déchirure.
// Les versions 1 à 5 sont dessinées par flat.js ; les versions 6 à 20 sont calculées d'avance par render/ (film/every-strike/r/vv_iiii.png).
(function () {
  const P = window.PLAN, { clamp, sm, lerp, h1, n1 } = P, W = 1080, H = 1920; let dir = '/film/every-strike/r', ext = 'png';
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const tg = tmp.getContext('2d');
  const load = (v, i) => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => no(new Error(`image absente : version ${v}, image ${i}`)); m.src = `${dir}/${String(v).padStart(2, '0')}_${String(i).padStart(4, '0')}.${ext}`; });
  async function layer(g, t, v) { if (v < 6) FLAT.draw(g, t, v); else { const m = await load(v, Math.round(t * P.FPS)); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(m, 0, 0, W, H); } }
  // le bord de la déchirure : en escalier pour les pixels, en éclats pour les polygones, électrique ensuite
  function edge(t, b, u, s) {
    const c = P.cam(t), e = P.at(b), tip = P.project(c, [e[0], P.treeH(b) * 0.95, e[2]]), foot = P.project(c, e), w = 1180 * (1 - Math.pow(1 - u, 2.3)) + 26, k = Math.floor(t * 30), pts = [];
    if (b < 6) { const q = b < 4 ? 72 : b < 5 ? 36 : 24; for (let y = 0; y < H; y += q) { const x = Math.round((tip[0] + s * (w + (h1(y * 0.37 + s * 5 + k) - 0.5) * q * 4)) / q) * q; pts.push([x, y], [x, y + q]); } return pts; }
    const st = b < 9 ? 160 : 20, am = b < 9 ? 90 : 60; for (let y = -st; y <= H + st; y += st) { const x0 = y < tip[1] ? tip[0] : lerp(tip[0], foot[0], clamp((y - tip[1]) / (foot[1] - tip[1]))), o = b < 9 ? (h1(y * 0.13 + s * 7 + b) - 0.5) * 2 * am : (n1(y * 0.004 + s * 9 + b * 3) * 1.6 + n1(y * 0.013 + s * 5 + k * 0.35) * 0.9 + n1(y * 0.05 + s * 3 + k) * 0.42) * am; pts.push([x0 + s * (w + o), y]); }
    return pts;
  }
  const COL = (b) => (b < 2 ? ['#ffffff', '#dddddd'] : b < 6 ? ['#fff7b8', '#ffd21f'] : b < 14 ? ['#ffffff', '#ffe27a'] : ['#ffffff', '#a88bff']);
  async function draw(g, t) {
    const v = P.ver(t); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.shadowBlur = 0; await layer(g, t, v.a);
    if (v.u < 1) { await layer(tg, t, v.b); const L = edge(t, v.b, v.u, -1), R = edge(t, v.b, v.u, 1), path = (A) => A.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.save(); g.beginPath(); path([...L, ...R.slice().reverse()]); g.closePath(); g.clip(); g.drawImage(tmp, 0, 0); g.restore();
      const [c, h] = COL(v.b), a = 1 - sm((v.u - 0.45) / 0.5); if (a > 0) { g.save(); g.lineJoin = v.b < 9 ? 'miter' : 'round'; if (v.b < 6) { for (const A of [L, R]) { g.globalAlpha = a; g.strokeStyle = h; g.lineWidth = v.b < 4 ? 15 : 9; g.beginPath(); path(A); g.stroke(); g.strokeStyle = c; g.lineWidth = v.b < 4 ? 6 : 3; g.stroke(); } } else { g.globalCompositeOperation = 'lighter'; for (const A of [L, R]) for (const [w, k, s, o] of [[26, h, 60, 0.16], [9, h, 26, 0.45], [3.2, c, 10, 0.95]]) { g.globalAlpha = a * o; g.strokeStyle = k; g.shadowColor = h; g.shadowBlur = s; g.lineWidth = w; g.beginPath(); path(A); g.stroke(); } } g.restore(); } }
    // le noir avant la finale ; le blanc de la dernière salve, qui se casse en carrés
    if (t >= P.DARK && t < P.REVEAL) { g.globalAlpha = sm((t - P.DARK) / 0.09); g.fillStyle = '#020205'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (t > P.LAST && t < P.END) { g.globalAlpha = sm((t - P.LAST - 0.28) / 0.50); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (t >= P.END) { const s = Math.floor((t - P.END) * 15 + 1e-6) / 15, q = 120; g.fillStyle = '#ffffff'; for (let y = 0; y < H; y += q) for (let x = 0; x < W; x += q) if (h1(x * 0.17 + y * 0.71) > s / 0.33) g.fillRect(x, y, q, q); }
  }
  window.COMPOSE = { draw, set(d, e) { dir = d; ext = e ?? 'png'; } };
})();
