// Les textes et les schémas par-dessus l'image : l'accroche, les pops entourés, l'étape en cours, le compteur de triangles
// (les vrais nombres de l'image, calculés par le moteur), un petit schéma par astuce, la fin.
// Tout est dessiné à l'instant t (la vidéo est filmée image par image).
(function () {
  const P = window.PLAN, { clamp, sm } = P;
  const FONT = '"Inter Display", "Inter", sans-serif';
  const W = 1080, H = 1920;
  const GOLD = '#ffd23f', INK = '#14161f', PAPER = '#f3ecdc';
  const TINTS = P.TINT.map((c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`);
  function text(g, s, X, Y, size, o = {}) {
    g.save();
    g.font = `${o.weight ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.textBaseline = 'alphabetic';
    if (o.letter) g.letterSpacing = o.letter;
    let sc = o.scale ?? 1;
    const w = g.measureText(s).width; if (o.maxW && w * sc > o.maxW) sc = o.maxW / w;
    g.globalAlpha *= clamp(o.alpha ?? 1);
    if (o.shadow !== false) { g.shadowColor = 'rgba(10,6,16,0.85)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 3; }
    g.fillStyle = o.color ?? '#f7f3ea';
    g.translate(X, Y); g.scale(sc, sc); g.fillText(s, 0, 0);
    g.restore();
  }
  function mark(g, s, X, Y, size, alpha, scale = 1, bg = GOLD) {
    g.save(); g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width;
    g.globalAlpha *= clamp(alpha); g.translate(X, Y); g.scale(scale, scale);
    g.shadowColor = 'rgba(10,6,16,0.5)'; g.shadowBlur = 28;
    g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2 - size * 0.16, -size * 0.88, w + size * 0.32, size * 1.12, size * 0.2); g.fill();
    g.shadowBlur = 0; g.fillStyle = INK; g.textAlign = 'center'; g.fillText(s, 0, 0); g.restore();
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const short = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : fmt(n));
  const TAU = Math.PI * 2;

  // ---------- les pops entourés ----------
  function popRings(g, t, r) {
    const list = P.pops();
    for (const e of list) {
      const u = (t - e.t) / 0.7; if (u < 0 || u > 1) continue;
      const q = r.project(e.pos); if (q[2] < 0) continue;
      const x = q[0] * W, y = q[1] * H;
      const top = r.project([e.pos[0], e.pos[1] + 10, e.pos[2]]);
      const rad = Math.max(48, Math.min(150, Math.abs(top[1] - q[1]) * H * 1.25)) * (0.8 + 0.5 * sm(u / 0.5));
      g.save();
      g.globalAlpha = (1 - sm((u - 0.55) / 0.45)) * sm(u / 0.08);
      g.strokeStyle = GOLD; g.lineWidth = 7 * (1 - u * 0.5); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 14;
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.stroke();
      // un petit éclat : 8 traits
      const b = sm(u / 0.25) * (1 - sm((u - 0.2) / 0.3));
      if (b > 0) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.3; g.lineWidth = 5; g.beginPath(); g.moveTo(x + Math.cos(a) * rad * (1.1 + 0.1 * b), y + Math.sin(a) * rad * (1.1 + 0.1 * b)); g.lineTo(x + Math.cos(a) * rad * (1.25 + 0.35 * b), y + Math.sin(a) * rad * (1.25 + 0.35 * b)); g.stroke(); }
      if (t >= P.S0(6)) text(g, `LOD ${e.from} \u2192 ${e.to}`, x, y - rad - 18, 34, { weight: 800, color: GOLD, alpha: 1 });
      g.restore();
    }
  }

  // ---------- le compteur ----------
  const CARD = { x: 50, y: 1560, w: 980, h: 300 };
  function card(g, a) {
    const { x, y, w, h } = CARD;
    g.save(); g.globalAlpha *= clamp(a);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 30;
    g.fillStyle = 'rgba(12,10,20,0.78)'; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  function counterValue(r, c) {
    const s = r.stats, a = Math.max(1, s[c.a]), b = Math.max(1, s[c.b]);
    return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * c.u);
  }
  // un petit sapin dessiné (pour les schémas) : n étages, couleur
  function treeIcon(g, x, y, h, n, col, wire) {
    g.save();
    g.fillStyle = col; g.strokeStyle = wire ? 'rgba(255,255,255,0.65)' : col; g.lineWidth = 1.5;
    g.fillRect(x - h * 0.025, y - h * 0.12, h * 0.05, h * 0.12);
    for (let k = 0; k < n; k++) {
      const t0 = k / n, y0 = y - h * (0.1 + 0.85 * t0), y1 = y - h * (0.1 + 0.85 * (t0 + 1.6 / n)), w = h * 0.36 * (1 - t0 * 0.85);
      g.beginPath(); g.moveTo(x - w, y0); g.lineTo(x, Math.max(y - h, y1)); g.lineTo(x + w, y0); g.closePath(); g.fill(); if (wire) g.stroke();
    }
    g.restore();
  }
  function diagLod(g, u, info) {
    const X = CARD.x + 60, Y = CARD.y + 232, items = [[0, 9, 'NEAR'], [1, 5, 'MID'], [2, 2, 'FAR']];
    items.forEach(([k, n, lab], i) => {
      const a = sm((u - i * 0.15) / 0.3); if (a <= 0) return;
      g.save(); g.globalAlpha *= a;
      const x = X + i * 140;
      treeIcon(g, x, Y - 40, 150 - i * 22, n, TINTS[k], false);
      text(g, fmt(info.lodTris[k]), x, Y + 10, 30, { color: '#fff', shadow: false });
      text(g, lab, x, Y + 44, 22, { weight: 800, color: TINTS[k], shadow: false, letter: '2px' });
      g.restore();
    });
  }
  function diagPhoto(g, u, info) {
    // une photo de sapin sur 2 triangles, qui tourne : de face, puis de profil (toute plate)
    const cx = CARD.x + 200, cy = CARD.y + 140, w = 120, h = 210;
    const ang = sm((u - 0.9) / 0.6) * 1.35 - sm((u - 1.9) / 0.4) * 1.35, k = Math.cos(ang);
    g.save();
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.strokeStyle = TINTS[3]; g.lineWidth = 3;
    const sk = Math.sin(ang) * 24;
    const quad = [[cx - w * k, cy - h / 2 - sk], [cx + w * k, cy - h / 2 + sk], [cx + w * k, cy + h / 2 - sk * 0.4], [cx - w * k, cy + h / 2 + sk * 0.4]];
    g.beginPath(); quad.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.stroke();
    // la diagonale : 2 triangles
    g.beginPath(); g.moveTo(quad[0][0], quad[0][1]); g.lineTo(quad[2][0], quad[2][1]); g.stroke();
    g.save(); g.translate(cx, 0); g.scale(Math.max(0.02, k), 1); treeIcon(g, 0, cy + h / 2 - 8, h - 30, 9, '#3d7a3f', false); g.restore();
    text(g, '2 triangles', cx, CARD.y + 290, 28, { weight: 800, color: TINTS[3], shadow: false, alpha: sm((u - 0.3) / 0.3) });
    g.restore();
  }
  function diagFade(g, u) {
    // deux modèles qui se fondent : un damier de pixels, l'un remplace l'autre
    const X = CARD.x + 70, Y = CARD.y + 50, S = 200, n = 10, f = sm((u - 0.2) / 1.6);
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const th = (B[(j % 4) * 4 + (i % 4)] + 0.5) / 16;
      g.fillStyle = th < f ? TINTS[1] : TINTS[2];
      g.fillRect(X + i * (S / n), Y + j * (S / n), S / n - 2, S / n - 2);
    }
    text(g, 'pixel by pixel', X + S / 2, CARD.y + 290, 26, { weight: 800, color: '#ddd', shadow: false });
  }
  function counter(g, t, r, st, info) {
    const c = st.counter; if (!c) return;
    const k = Math.floor(t / P.BAR);
    const a = sm((t - P.S0(1) + 0.05) / 0.3) * (t > P.LINE1 + 0.2 ? 1 - sm((t - P.BACK + 0.3) / 0.3) : 1);
    if (a <= 0) return;
    card(g, a);
    g.save(); g.globalAlpha *= a;
    const v = counterValue(r, c);
    const hasDiag = k === 4 || k === 5 || k === 7;
    const cx = hasDiag ? CARD.x + CARD.w - 270 : CARD.x + CARD.w / 2;
    text(g, 'TRIANGLES PER FRAME', cx, CARD.y + 66, 30, { weight: 800, color: '#cfc9bb', shadow: false, letter: '3px' });
    const big = v >= 1e8;
    const col = v >= 1e9 ? '#ff6b5b' : v >= 1e8 ? '#ffb15b' : '#ffffff';
    text(g, fmt(v), cx, CARD.y + 168, hasDiag ? 76 : 104, { color: col, shadow: false, maxW: hasDiag ? 500 : 900 });
    let sub = '';
    if (k === 1) sub = 'for this one tree';
    else if (k === 2) sub = `${fmt(r.stats.trees)} trees \u00d7 ${fmt(info.lodTris[0])}`;
    else if (k === 3) sub = `${fmt(r.stats.inView)} trees on screen`;
    else if (k >= 4 && k < 8) sub = big ? '' : 'what the game really draws';
    else if (k >= 8) sub = `${fmt(r.stats.trees)} trees on the map`;
    text(g, sub, cx, CARD.y + 236, 32, { weight: 700, color: GOLD, shadow: false, maxW: hasDiag ? 500 : 900 });
    // les schémas
    const u = t - P.S0(k);
    if (k === 4) diagLod(g, u, info);
    if (k === 5) diagPhoto(g, u, info);
    if (k === 7) diagFade(g, u);
    g.restore();
  }

  function hook(g, a) {
    if (a <= 0) return;
    text(g, 'Why do trees', W / 2, 262, 92, { alpha: a });
    mark(g, 'POP IN?', W / 2, 412, 140, a);
  }

  function draw(g, t, r, st) {
    g.clearRect(0, 0, W, H);
    t = ((t % P.DUR) + P.DUR) % P.DUR;
    const info = window.__info;
    popRings(g, t, r);
    // ── l'accroche ──
    const hookA = t < P.S0(1) - 0.2 ? 1 : t < P.S0(1) + 0.05 ? 1 - sm((t - (P.S0(1) - 0.2)) / 0.25) : t > P.BACK ? sm((t - P.BACK) / 0.45) : 0;
    hook(g, hookA);
    // ── les 4 astuces : la jauge ──
    const tricks = t < P.S0(3) ? 0 : t < P.S0(4) ? 1 : t < P.S0(5) ? 2 : t < P.S0(7) ? 3 : 4;
    const gA = sm((t - P.S0(3) + 0.2) / 0.3) * (1 - sm((t - P.END + 0.2) / 0.3));
    if (gA > 0) {
      const n = 4, sw = 120, gap = 14, h = 14, w = n * sw + (n - 1) * gap, X = W / 2 - w / 2, Y = 148;
      text(g, `${tricks} / 4 TRICKS`, W / 2, 128, 30, { alpha: gA, letter: '5px', weight: 800, color: '#efe9dc' });
      g.save(); g.globalAlpha *= gA;
      for (let i = 0; i < n; i++) {
        const x = X + i * (sw + gap);
        g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.roundRect(x, Y, sw, h, 7); g.fill();
        if (i < tricks) { g.fillStyle = GOLD; g.shadowColor = GOLD; g.shadowBlur = 16; g.beginPath(); g.roundRect(x, Y, sw, h, 7); g.fill(); g.shadowBlur = 0; }
      }
      g.restore();
    }
    // ── l'étape en cours ──
    for (const S of P.STEPS) {
      const t0 = P.S0(S.k), t1 = t0 + P.BAR;
      if (t < t0 - 0.05 || t >= t1) continue;
      const a = sm((t - t0 + 0.05) / 0.2) * (1 - sm((t - (t1 - 0.2)) / 0.2));
      const pop = 1 + 0.1 * (1 - sm((t - t0) / 0.3));
      if (S.tag) text(g, S.tag, W / 2, 232, 34, { alpha: a, weight: 800, color: GOLD, letter: '6px' });
      text(g, S.name, W / 2, 340, S.name.length > 10 ? 100 : 118, { alpha: a, scale: pop, maxW: 1000 });
      text(g, S.line, W / 2, 418, 44, { alpha: a * sm((t - t0 - 0.12) / 0.2), weight: 700, maxW: 1000, color: PAPER });
    }
    // ── le compteur ──
    if (window.__info) counter(g, t, r, st, info);
    // ── la fin ──
    if (t >= P.LINE1 - 0.05 && t < P.BACK + 0.2) {
      const out = 1 - sm((t - (P.BACK - 0.25)) / 0.4);
      const a1 = sm((t - (P.LINE1 - 0.05)) / 0.3) * out;
      text(g, `${fmt(r.stats.trees)} trees.`, W / 2, 300, 96, { alpha: a1, maxW: 1000 });
      const a2 = sm((t - P.LINE2) / 0.2) * out;
      // le rapport de l'image où la phrase apparaît (gardé ensuite : la caméra bouge, le nombre aussi)
      if (!window.__ratio || t < P.LINE2 - 0.1) window.__ratio = r.stats.full / Math.max(1, r.stats.live);
      const ratio = window.__ratio, pw = Math.pow(10, Math.floor(Math.log10(ratio)) - 1), rr = Math.round(ratio / pw) * pw;
      text(g, 'Only 1 triangle in', W / 2, 410, 64, { alpha: a2, maxW: 1000 });
      mark(g, `${fmt(rr)} is drawn.`, W / 2, 540, 100, a2, 1 + 0.08 * (1 - sm((t - P.LINE2) / 0.3)));
      text(g, 'Now you\u2019ll spot the pop in every game.', W / 2, 1500, 46, { alpha: sm((t - P.LINE3) / 0.3) * out, weight: 800, color: PAPER, maxW: 1000, blur: 30 });
    }
  }
  window.UI = { draw, CARD };
})();
