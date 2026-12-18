// Le texte du clip « aurora » : presque rien. Une phrase douce au début, qui s'efface (le reste de la vidéo est sans texte).
(function () {
  const sm = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  function draw(g, t) {
    g.clearRect(0, 0, 1080, 1920);
  }
  window.UI = { draw };
})();
