// 2001 : une salle d'arcade en 3D « années 2000 » (polygones plats, dégradés, brouillard violet), dessinée en Canvas 2D vectoriel.
// Caméra fixe, de face : l'écran de la borne du milieu tombe exactement sur le rectangle S du plan (640 × 480).
(function () {
  const P = window.PLAN, { clamp, lerp, pw, hash } = window.U;
  const F = 500, PX0 = 320, PY0 = 205.6, CAMY = 1.6;
  const pr = (x, y, z) => [PX0 + (x * F) / z, PY0 - ((y - CAMY) * F) / z];
  const poly = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y, z], k) => { const [a, b] = pr(x, y, z); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fillStyle = fill; g.fill(); };
  const quadG = (g, pts, c0, c1) => { // dégradé vertical entre le haut et le bas du polygone (l'éclairage « Gouraud » de l'époque)
    const ys = pts.map(([x, y, z]) => pr(x, y, z)[1]);
    const gr = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys)); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    poly(g, pts, gr);
  };
  // une borne d'arcade : x centre, z face avant (le moniteur est à z), couleur du fronton
  function cabinet(g, cx, z, col, T, k, center) {
    const w = 0.42, d = 0.75;
    const sideX = cx < 0 ? cx + w : cx - w; // le côté visible (vers le centre)
    // flanc
    if (Math.abs(cx) > 0.1) quadG(g, [[sideX, 0, z - 0.2], [sideX, 0, z + d], [sideX, 2.05, z + d], [sideX, 2.05, z - 0.2]], '#1d1640', '#0b0920');
    // façade : bas, panneau de contrôle, moniteur, fronton
    quadG(g, [[cx - w, 0, z - 0.2], [cx + w, 0, z - 0.2], [cx + w, 0.95, z - 0.2], [cx - w, 0.95, z - 0.2]], '#2a2060', '#120c30');
    quadG(g, [[cx - w, 0.95, z - 0.2], [cx + w, 0.95, z - 0.2], [cx + w, 1.08, z - 0.02], [cx - w, 1.08, z - 0.02]], '#5a4aa8', '#3a2c80');
    // boutons et manette
    for (let b = 0; b < 3; b++) { const [bx, by] = pr(cx + 0.05 + b * 0.09, 1.03, z - 0.1); g.fillStyle = ['#ff4b8b', '#4be0ff', '#ffd23f'][b]; g.beginPath(); g.ellipse(bx, by, 0.022 * F / z, 0.012 * F / z, 0, 0, 7); g.fill(); }
    { const [jx, jy] = pr(cx - 0.15, 1.04, z - 0.1); const [jx2, jy2] = pr(cx - 0.15 + 0.02 * Math.sin(T * pw(3) + k), 1.16, z - 0.1); g.strokeStyle = '#222'; g.lineWidth = 0.012 * F / z; g.beginPath(); g.moveTo(jx, jy); g.lineTo(jx2, jy2); g.stroke(); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(jx2, jy2, 0.025 * F / z, 0, 7); g.fill(); }
    quadG(g, [[cx - w, 1.08, z], [cx + w, 1.08, z], [cx + w, 1.78, z], [cx - w, 1.78, z]], '#1a1438', '#0c0a1e');
    // fronton lumineux
    const [mx0, my0] = pr(cx - w, 2.05, z - 0.05), [mx1, my1] = pr(cx + w, 1.8, z - 0.05);
    const mg = g.createLinearGradient(mx0, 0, mx1, 0); mg.addColorStop(0, col[0]); mg.addColorStop(1, col[1]);
    g.fillStyle = mg; g.fillRect(mx0, my0, mx1 - mx0, my1 - my0);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + 0.1 * Math.sin(T * pw(2) + k);
    const hg = g.createRadialGradient((mx0 + mx1) / 2, (my0 + my1) / 2, 2, (mx0 + mx1) / 2, (my0 + my1) / 2, (mx1 - mx0) * 0.9);
    hg.addColorStop(0, col[0]); hg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hg; g.fillRect(mx0 - 80, my0 - 60, mx1 - mx0 + 160, my1 - my0 + 120); g.restore();
    // écran (le jeu des bornes voisines : des formes qui défilent ; celle du milieu est posée par le compositeur)
    const [sx0, sy0] = pr(cx - 0.25, 1.7375, z), [sx1, sy1] = pr(cx + 0.25, 1.3625, z);
    if (!center) {
      g.fillStyle = '#05030f'; g.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
      g.save(); g.beginPath(); g.rect(sx0, sy0, sx1 - sx0, sy1 - sy0); g.clip();
      for (let i = 0; i < 14; i++) {
        const yy = sy0 + (((i * 0.137 + (T / P.DUR) * 6) % 1) * (sy1 - sy0));
        const xx = sx0 + hash(i + k * 20) * (sx1 - sx0);
        g.fillStyle = i % 3 ? col[0] : '#ffffff'; g.fillRect(xx, yy, 3, 3);
      }
      g.fillStyle = col[1]; g.fillRect(sx0 + (sx1 - sx0) * (0.45 + 0.2 * Math.sin(T * pw(1.5) + k)), sy1 - 10, 8, 6);
      g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(120,140,255,0.08)'; g.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0); g.restore();
    } else {
      // le cadre du moniteur du milieu (le jeu est posé dedans)
      g.fillStyle = '#000'; g.fillRect(sx0 - 3, sy0 - 3, sx1 - sx0 + 6, sy1 - sy0 + 6);
    }
  }
  function draw(g, T) {
    const W = 640, H = 480;
    // mur du fond, sol, plafond (la pièce : x ±3.2, sol 0, plafond 3, fond z 6)
    const ZB = 6;
    quadG(g, [[-3.2, 0, ZB], [3.2, 0, ZB], [3.2, 3, ZB], [-3.2, 3, ZB]], '#2a1850', '#160c34');
    // bandeau néon sur le mur du fond
    { const [a, b] = pr(-3.2, 2.35, ZB), [c, d] = pr(3.2, 2.3, ZB); g.fillStyle = '#ff4bd8'; g.fillRect(a, b, c - a, d - b); g.save(); g.globalCompositeOperation = 'lighter'; const ng = g.createLinearGradient(0, b - 30, 0, d + 30); ng.addColorStop(0, 'rgba(255,75,216,0)'); ng.addColorStop(0.5, 'rgba(255,75,216,0.35)'); ng.addColorStop(1, 'rgba(255,75,216,0)'); g.fillStyle = ng; g.fillRect(a, b - 30, c - a, d - b + 60); g.restore(); }
    // plafond
    quadG(g, [[-3.2, 3, 1.2], [3.2, 3, 1.2], [3.2, 3, ZB], [-3.2, 3, ZB]], '#07051a', '#1a1238');
    for (let i = 0; i < 4; i++) { const z0 = 1.8 + i * 1.1; poly(g, [[-0.7, 2.99, z0], [0.7, 2.99, z0], [0.7, 2.99, z0 + 0.35], [-0.7, 2.99, z0 + 0.35]], `rgba(200,220,255,${0.75 - i * 0.12})`); }
    // murs latéraux
    quadG(g, [[-3.2, 0, 1.2], [-3.2, 0, ZB], [-3.2, 3, ZB], [-3.2, 3, 1.2]], '#1c1040', '#0a0620');
    quadG(g, [[3.2, 0, 1.2], [3.2, 0, ZB], [3.2, 3, ZB], [3.2, 3, 1.2]], '#1c1040', '#0a0620');
    // sol : moquette sombre à motifs fluo
    quadG(g, [[-3.2, 0, ZB], [3.2, 0, ZB], [3.2, 0, 1.2], [-3.2, 0, 1.2]], '#1a1040', '#0c0828');
    for (let i = 0; i < 90; i++) {
      const x0 = (hash(i) - 0.5) * 6.2, z0 = 1.3 + hash(i + 50) * 4.6, c = ['#ff4bd8', '#4be0ff', '#ffd23f', '#7cff6b'][i % 4];
      const s = 0.07 + 0.06 * hash(i + 99);
      if (i % 2) poly(g, [[x0, 0.001, z0], [x0 + s, 0.001, z0 + s * 0.6], [x0 - s * 0.3, 0.001, z0 + s]], c);
      else { const [a, b] = pr(x0, 0.001, z0), [a2] = pr(x0 + s, 0.001, z0); g.strokeStyle = c; g.lineWidth = Math.max(0.6, (a2 - a) * 0.25); g.beginPath(); g.moveTo(a, b); g.lineTo(a + (a2 - a), b - (a2 - a) * 0.1); g.stroke(); }
    }
    // reflet des bornes sur le sol brillant
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [cx, c] of [[-1.15, 'rgba(255,90,180,0.10)'], [0, 'rgba(120,200,255,0.14)'], [1.15, 'rgba(255,210,80,0.10)']]) {
      const [a, b] = pr(cx - 0.35, 0, 2.8), [c2, d] = pr(cx + 0.35, 0, 2.2); g.fillStyle = c; g.fillRect(a, b, c2 - a, d - b + 30);
    }
    g.restore();
    // trois bornes (de la plus lointaine à la plus proche)
    cabinet(g, -1.15, 3.25, ['#ff4b8b', '#ff9a3b'], T, 1, false);
    cabinet(g, 1.15, 3.25, ['#ffd23f', '#ff6b3b'], T, 2, false);
    cabinet(g, 0, 2.98, ['#4be0ff', '#7c6bff'], T, 0, true);
    // un joueur à la borne de gauche, de dos (polygones taillés à la main, éclairés par l'écran)
    {
      const bob = 0.01 * Math.sin(T * pw(2.5));
      const X = -1.12, Z = 2.75;
      const body = (pts, c0, c1) => quadG(g, pts, c0, c1);
      body([[X - 0.16, 0, Z], [X - 0.06, 0, Z], [X - 0.08, 0.85, Z], [X - 0.18, 0.85, Z]], '#2c3a70', '#151c3c');
      body([[X + 0.06, 0, Z], [X + 0.16, 0, Z], [X + 0.18, 0.85, Z], [X + 0.08, 0.85, Z]], '#2c3a70', '#151c3c');
      body([[X - 0.22, 0.82 + bob, Z], [X + 0.22, 0.82 + bob, Z], [X + 0.25, 1.42 + bob, Z], [X - 0.25, 1.42 + bob, Z]], '#c8344c', '#6a1a2c');
      body([[X - 0.25, 1.42 + bob, Z], [X - 0.32, 1.12 + bob, Z - 0.05], [X - 0.25, 1.08 + bob, Z - 0.1], [X - 0.2, 1.38 + bob, Z]], '#a02a40', '#5a1424');
      body([[X + 0.25, 1.42 + bob, Z], [X + 0.32, 1.12 + bob, Z - 0.05], [X + 0.25, 1.08 + bob, Z - 0.1], [X + 0.2, 1.38 + bob, Z]], '#a02a40', '#5a1424');
      body([[X - 0.04, 1.42 + bob, Z], [X + 0.04, 1.42 + bob, Z], [X + 0.04, 1.5 + bob, Z], [X - 0.04, 1.5 + bob, Z]], '#d89a78', '#a06a50');
      body([[X - 0.11, 1.5 + bob, Z], [X + 0.11, 1.5 + bob, Z], [X + 0.12, 1.7 + bob, Z], [X + 0.05, 1.76 + bob, Z], [X - 0.05, 1.76 + bob, Z], [X - 0.12, 1.7 + bob, Z]], '#3a2418', '#1c120c');
      // casquette à l'envers
      body([[X - 0.12, 1.68 + bob, Z - 0.01], [X + 0.12, 1.68 + bob, Z - 0.01], [X + 0.1, 1.74 + bob, Z - 0.01], [X - 0.1, 1.74 + bob, Z - 0.01]], '#2a6aff', '#1a40a0');
      // le bord éclairé par l'écran
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25;
      body([[X + 0.18, 0.85 + bob, Z], [X + 0.25, 1.42 + bob, Z], [X + 0.2, 1.42 + bob, Z], [X + 0.14, 0.85 + bob, Z]], '#ff8ac0', '#ff4b8b');
      g.restore();
    }
    // brume violette et halo d'époque
    g.save(); g.globalCompositeOperation = 'lighter';
    const fg = g.createRadialGradient(PX0, 214, 20, PX0, 214, 300); fg.addColorStop(0, 'rgba(90,120,255,0.18)'); fg.addColorStop(1, 'rgba(90,40,160,0)');
    g.fillStyle = fg; g.fillRect(0, 0, W, H); g.restore();
  }
  vectorLayer('y2001', draw, {
    screenOver(g, T, R) {
      // le verre bombé du moniteur et ses lignes, qui s'effacent quand on entre
      const a = 1 - U.sm((R.w - 250) / 700);
      if (a <= 0) return;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      const gr = g.createRadialGradient(R.x + R.w * 0.3, R.y + R.h * 0.25, 0, R.x + R.w * 0.3, R.y + R.h * 0.25, R.w * 0.8);
      gr.addColorStop(0, `rgba(255,255,255,${0.12 * a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(R.x, R.y, R.w, R.h);
      const vg = g.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, R.w * 0.35, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.5 * a})`);
      g.fillStyle = vg; g.fillRect(R.x, R.y, R.w, R.h);
      g.restore();
    },
  });
})();
