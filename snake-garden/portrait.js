// Le portrait caché : Pixel de face, dessiné en code puis réduit à 72 × 96 carreaux, un par écaille.
(function () {
  function paint(g, W, H, wink) { // repère 720 × 960
    g.save(); g.scale(W / 720, H / 960); const rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const bg = g.createLinearGradient(0, 0, 0, 960); bg.addColorStop(0, '#1b1466'); bg.addColorStop(0.55, '#5a1f9a'); bg.addColorStop(1, '#d43f8d'); g.fillStyle = bg; g.fillRect(0, 0, 720, 960);
    { const h = g.createRadialGradient(360, 430, 220, 360, 430, 520); h.addColorStop(0, 'rgba(255,150,120,0.95)'); h.addColorStop(0.45, 'rgba(235,70,150,0.55)'); h.addColorStop(1, 'rgba(90,30,150,0)'); g.fillStyle = h; g.fillRect(0, 0, 720, 960); }
    for (const [x, y, r] of [[60, 70, 13], [655, 95, 15], [40, 640, 13], [680, 660, 13], [110, 30, 8], [600, 28, 9]]) { g.fillStyle = '#fff3c4'; g.fillRect(x - r, y - r, r * 2, r * 2); }
    // corps, écharpe
    rr(150, 760, 420, 260, 110, '#20264a'); rr(166, 776, 388, 260, 100, '#c9d3ea'); 
    // oreilles
    for (const s of [-1, 1]) { g.save(); g.translate(360 + s * 170, 236); g.rotate(s * 0.13); rr(-62, -170, 124, 260, 56, '#20264a'); rr(-44, -152, 88, 230, 42, '#dfe7f8'); rr(-20, -120, 40, 140, 20, '#ff7fae'); g.restore(); }
    rr(84, 206, 552, 500, 170, '#20264a'); rr(104, 226, 512, 460, 152, '#eef3ff'); rr(104, 560, 512, 126, 63, '#b9c6e6'); rr(104, 226, 512, 400, 152, '#eef3ff');
    rr(142, 300, 436, 290, 112, '#141a3c'); rr(160, 318, 400, 254, 98, '#0b1030');
    // yeux
    const eye = (x, w) => { if (w) { g.strokeStyle = '#55f2ff'; g.lineWidth = 30; g.lineCap = 'round'; g.beginPath(); g.arc(x, 452, 44, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); } else { rr(x - 38, 368, 76, 118, 34, '#55f2ff'); rr(x - 20, 382, 30, 38, 14, '#ffffff'); } }; eye(268, false); eye(452, wink);
    g.strokeStyle = '#55f2ff'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.arc(360, 498, 34, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    // joues, écharpe jaune
    for (const s of [-1, 1]) rr(360 + s * 222 - 30, 596, 60, 34, 17, '#ff9fc0');
    rr(130, 676, 460, 116, 56, '#20264a'); rr(146, 690, 428, 88, 44, '#ffc928'); rr(146, 740, 428, 38, 19, '#e79a12'); g.save(); g.translate(470, 760); g.rotate(-0.16); rr(-54, 0, 108, 190, 30, '#20264a'); rr(-40, 4, 80, 172, 22, '#ffc928'); rr(-40, 120, 80, 18, 4, '#e79a12'); g.restore(); g.restore();
  }
  function grid(wink, nx = 72, ny = 96) { // couleurs moyennes (linéaires) de chaque carreau
    const c = document.createElement('canvas'), S = 8; c.width = nx * S; c.height = ny * S; const g = c.getContext('2d', { willReadFrequently: true }); paint(g, nx * S, ny * S, wink); const d = g.getImageData(0, 0, nx * S, ny * S).data, o = new Float32Array(nx * ny * 3);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) s += (d[((y * S + j) * nx * S + x * S + i) * 4 + k] / 255) ** 2.2; o[(y * nx + x) * 3 + k] = s / (S * S); } return o;
  }
  window.PORTRAIT = { paint, grid };
})();
