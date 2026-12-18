// Le texte du clip « snowfall » : presque rien. Deux lignes douces au début, qui s'effacent ; le reste de la vidéo est sans texte.
// (version « clean » : ?ui=0)
(function () {
  const sm = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  const LINES = [
    { text: 'No camera. No footage.', y: 170, size: 54, w: 600, t0: 0.0, t1: 4.6 },
    { text: 'Every snowflake is code.', y: 245, size: 54, w: 600, t0: 0.9, t1: 4.6 },
  ];
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920);
    for (const L of LINES) {
      const a = (L.t0 === 0 ? 1 : sm((t - L.t0) / 0.8)) * (1 - sm((t - L.t1) / 1.2));
      if (a <= 0.001) continue;
      g.save();
      g.globalAlpha = a;
      g.font = `${L.w} ${L.size}px "Inter Display", "Inter", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = 'rgba(5, 6, 20, 0.85)'; g.shadowBlur = 22;
      g.fillStyle = 'rgba(255, 244, 228, 0.95)';
      g.fillText(L.text, 540, L.y + (1 - a) * 8);
      g.restore();
    }
  }
  window.UI = { draw };
})();
