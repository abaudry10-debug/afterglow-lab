// Provisoire : les versions à plat seulement, composées dans le canvas.
(function () {
  let g, A;
  window.ENGINE = { async init(c) { g = c.getContext('2d'); A = document.createElement('canvas'); A.width = 1080; A.height = 1920; },
    render(t, v) { FLAT.draw(g, t, v.a); if (v.a !== v.b) { FLAT.draw(A.getContext('2d'), t, v.b); const q = FLAT.view(t); g.save(); g.beginPath(); g.arc(q.X(PLAN.V * PLAN.L[v.k]), q.Y(PLAN.HT[v.k]), v.u * 2000, 0, 7); g.clip(); g.drawImage(A, 0, 0); g.restore(); } } };
})();
