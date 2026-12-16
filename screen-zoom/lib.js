// Outils communs et le compositeur du zoom (les mondes s'enregistrent dans ZOOM.layers par leur id).
(function () {
  const P = window.PLAN;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // fréquence calée sur la boucle : un nombre entier de cycles en DUR (aucune saute au raccord)
  const pw = (k) => (2 * Math.PI * Math.max(1, Math.round((k * P.DUR) / (2 * Math.PI)))) / P.DUR;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  window.U = { clamp, sm, lerp, mk, pw, hash };

  const layers = {};
  // mapping monde → image : q_image = q * s + o
  const childMap = (M, i) => { const m = P.toParent(i); return { s: M.s * m.s, ox: M.ox + m.ox * M.s, oy: M.oy + m.oy * M.s }; };
  const parentMap = (M, i) => { const m = P.toParent(i); const s = M.s / m.s; return { s, ox: M.ox - m.ox * s, oy: M.oy - m.oy * s }; };
  const prev = (i) => (i + P.NL - 1) % P.NL;
  let stats = { depth: 0 };

  // dessine le monde i avec le mapping M, dans le rectangle visible clip (pixels image), puis ses écrans emboîtés
  function drawLayer(g, i, M, clip, T, depth) {
    const L = P.L[i], ly = layers[L.id];
    const vis = { x: Math.max(clip.x, M.ox), y: Math.max(clip.y, M.oy), x1: Math.min(clip.x1, M.ox + L.W * M.s), y1: Math.min(clip.y1, M.oy + L.H * M.s) };
    if (vis.x1 - vis.x < 0.5 || vis.y1 - vis.y < 0.5) return;
    stats.depth = Math.max(stats.depth, depth);
    ly.draw(g, T, M, vis);
    // l'écran : le monde suivant
    const S = L.S, R = { x: M.ox + S.x * M.s, y: M.oy + S.y * M.s, w: S.w * M.s, h: S.h * M.s };
    const cvis = { x: Math.max(vis.x, R.x), y: Math.max(vis.y, R.y), x1: Math.min(vis.x1, R.x + R.w), y1: Math.min(vis.y1, R.y + R.h) };
    if (cvis.x1 - cvis.x < 0.5 || cvis.y1 - cvis.y < 0.5) return;
    if (ly.childVisible && !ly.childVisible(T)) { ly.screenOver?.(g, T, R, cvis); return; }
    if (R.w < 1.2 || depth > 5) { ly.screenFill?.(g, T, R); return; }
    g.save();
    g.beginPath(); g.rect(cvis.x, cvis.y, cvis.x1 - cvis.x, cvis.y1 - cvis.y); g.clip();
    drawLayer(g, P.child(i), childMap(M, i), cvis, T, depth + 1);
    g.restore();
    ly.screenOver?.(g, T, R, cvis);
  }

  function compose(g, T) {
    const { i, f } = P.state(T), V = P.view(i, f);
    const s = 1080 / V.w;
    let M = { s, ox: 540 - V.cx * s, oy: 960 - V.cy * s };
    let k = i;
    // si le cadrage dépasse du monde, on part de son parent (qui l'entoure)
    const L = P.L[i];
    if (V.cx - V.w / 2 < -1e-6 || V.cy - V.h / 2 < -1e-6 || V.cx + V.w / 2 > L.W + 1e-6 || V.cy + V.h / 2 > L.H + 1e-6) { k = prev(i); M = parentMap(M, k); }
    stats = { depth: 0, layer: i, f };
    drawLayer(g, k, M, { x: 0, y: 0, x1: 1080, y1: 1920 }, T, 0);
    return stats;
  }
  async function init() { for (const id in layers) await layers[id].init?.(); }
  window.ZOOM = { layers, compose, init, childMap, drawWorld: (g, i, M, clip, T, depth) => drawLayer(g, i, M, clip, T, depth), get stats() { return stats; } };

  // un monde dessiné en pixels à sa résolution native, agrandi sans lissage
  window.rasterLayer = (id, paint, extra = {}) => {
    const L = P.L.find((l) => l.id === id);
    const c = mk(L.W, L.H), cg = c.getContext('2d');
    let last = null;
    layers[id] = {
      draw(g, T, M) {
        if (last !== T) { cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, L.W, L.H); paint(cg, T); last = T; }
        g.save(); g.imageSmoothingEnabled = false; g.setTransform(M.s, 0, 0, M.s, M.ox, M.oy); g.drawImage(c, 0, 0); g.restore();
        extra.after?.(g, T, M);
      },
      ...extra,
    };
  };
  // un monde vectoriel : draw(g, T) dans ses coordonnées (net à tout grossissement)
  window.vectorLayer = (id, draw, extra = {}) => {
    layers[id] = {
      draw(g, T, M, vis) { g.save(); g.beginPath(); g.rect(vis.x, vis.y, vis.x1 - vis.x, vis.y1 - vis.y); g.clip(); g.setTransform(M.s, 0, 0, M.s, M.ox, M.oy); draw(g, T, M); g.restore(); },
      ...extra,
    };
  };
})();
