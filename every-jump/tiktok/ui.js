// Les textes de la version TikTok, en temps du clip. Tous les mots sont dans TEXTS : une autre langue = une autre entrée (?lang=…).
// Placés dans la zone que TikTok laisse libre : sous 108 px, au-dessus de 1600 px (légende), et à gauche des boutons (x < 960) en bas.
(function () {
  const M = window.MONTAGE, { clamp, sm } = window.PLAN, FONT = '"Inter Display", "Inter", sans-serif', GOLD = '#ffd23f';
  const TEXTS = {
    en: { hook: ['Every jump, Opus 5.6', 'makes this game prettier.'], version: 'VERSION', names: M.NAMES, end: ['20 versions. All code.', 'By Claude Opus 5.6.'] },
  };
  const X = TEXTS[new URLSearchParams(location.search).get('lang') ?? 'en'];
  function text(g, s, x, y, size, o = {}) {
    g.save(); g.font = `${o.w ?? 900} ${size}px ${FONT}`; g.textAlign = o.align ?? 'center'; g.letterSpacing = o.ls ?? '0px';
    if (o.max) { const w = g.measureText(s).width; if (w > o.max) g.font = `${o.w ?? 900} ${Math.floor(size * o.max / w)}px ${FONT}`; }
    g.globalAlpha = clamp(o.a ?? 1); g.translate(x, y); g.scale(o.s ?? 1, o.s ?? 1);
    g.shadowColor = 'rgba(8,6,20,0.75)'; g.shadowBlur = o.blur ?? 26; g.shadowOffsetY = 4;
    g.lineJoin = 'round'; g.lineWidth = size * 0.13; g.strokeStyle = 'rgba(16,14,30,0.92)'; g.strokeText(s, 0, 0); g.shadowBlur = 0;
    g.fillStyle = o.c ?? '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  const pop = (u) => (u < 0 ? 0 : 1 + 0.28 * Math.exp(-u * 11) * Math.cos(u * 26));
  const two = (g, l, i, o = {}) => text(g, l[i], 540, i ? 364 : 262, i ? 80 : 88, { max: 960, c: i ? GOLD : '#fff', ...o });
  function draw(g, T) {
    g.clearRect(0, 0, 1080, 1920);
    // l'accroche : là d'un coup, dès l'image 0
    const ha = 1 - sm((T - 5.6) / 0.35);
    if (ha > 0) { two(g, X.hook, 0, { a: ha }); two(g, X.hook, 1, { a: ha }); }
    // le compteur : 20 sur le monde fini, il redescend à 1 pendant que tout se défait, puis remonte à chaque saut
    const v = M.at(T), n = v.n, racing = T >= M.START - 1e-6, since = racing && v.k >= 0 ? T - M.L[v.k] : 9, ca = racing ? 1 - sm((T - M.A - 0.75) / 0.2) : 1;
    if (ca > 0) {
      const y = 1455;
      text(g, X.version, n > 9 ? 440 : 480, y - 74, 38, { a: ca, ls: '6px', w: 800, align: 'right', blur: 14 });
      text(g, String(n), 540, y, 148, { a: ca, s: pop(since), c: n === 20 ? GOLD : '#fff' });
      text(g, '/ 20', n > 9 ? 648 : 606, y - 74, 38, { a: ca, ls: '2px', w: 800, align: 'left', blur: 14 });
      if (racing) text(g, n === 1 ? X.names[0] : '+ ' + X.names[n - 1], 540, y + 92, 62, { a: ca * sm(since / 0.08), s: pop(since - 0.03) || 1, c: GOLD, max: 820 });
      for (let i = 0; i < 20; i++) { g.save(); g.globalAlpha = ca * (i < n ? 1 : 0.4); g.fillStyle = i < n ? GOLD : '#fff'; g.shadowColor = 'rgba(8,6,20,0.7)'; g.shadowBlur = 10; g.beginPath(); g.roundRect(150 + i * 39.2, y + 132, 31, 12, 6); g.fill(); g.restore(); }
    }
    // la fin, à la place de l'accroche : la boucle les échange
    [M.LINE1, M.LINE2].forEach((t, i) => { if (T >= t) two(g, X.end, i, { a: sm((T - t) / 0.12), s: pop(T - t) }); });
  }
  window.UI = { draw };
})();
