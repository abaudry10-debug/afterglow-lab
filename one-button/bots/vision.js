// Joueur automatique « qui regarde l'écran » : il ne touche pas au code du jeu.
// Il note ce que le jeu dessine (cercles, couleurs, positions) à chaque image, puis appuie sur Espace
// comme un joueur (vrais événements clavier sur la fenêtre). Chaque jeu a son petit cerveau (BOT).
(() => {
  const P = CanvasRenderingContext2D.prototype;
  let cur = [], tf = [];
  window.__seen = [];
  const T = () => tf.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
  const _arc = P.arc, _tr = P.translate, _save = P.save, _restore = P.restore, _st = P.setTransform;
  P.arc = function (x, y, r, ...a) {
    const o = T();
    cur.push({ op: 'arc', x: x + o[0], y: y + o[1], r, fill: typeof this.fillStyle === 'string' ? this.fillStyle : null, stroke: typeof this.strokeStyle === 'string' ? this.strokeStyle : null });
    return _arc.call(this, x, y, r, ...a);
  };
  P.translate = function (x, y) { const o = T(); cur.push({ op: 'tr', x: x + o[0], y: y + o[1], fill: typeof this.fillStyle === 'string' ? this.fillStyle : null, stroke: typeof this.strokeStyle === 'string' ? this.strokeStyle : null }); if (tf.length) tf[tf.length - 1] = [tf[tf.length - 1][0] + x, tf[tf.length - 1][1] + y]; return _tr.call(this, x, y); };
  const _ft = P.fillText;
  P.fillText = function (txt, ...a) { cur.push({ op: 'text', text: String(txt) }); return _ft.call(this, txt, ...a); };
  P.save = function () { tf.push([0, 0]); return _save.call(this); };
  P.restore = function () { tf.pop(); return _restore.call(this); };
  P.setTransform = function (...a) { tf = []; return _st.apply(this, a); };
  let down = false;
  const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true }));
  window.__bot = {
    tap() { key('keydown'); key('keyup'); window.__taps = (window.__taps || 0) + 1; },
    hold(v) { if (v && !down) key('keydown'); if (!v && down) key('keyup'); down = v; },
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    cur = []; tf = [];
    cb(t);
    window.__seen = cur;
    // écran titre ou de fin (son texte peut clignoter : on le garde en mémoire 0,8 s)
    if (cur.some((o) => o.op === 'text' && /again|to start|LIGHT OUT|CLICK  \/  TAP/i.test(o.text))) window.__overSeen = t;
    if (window.__overSeen && t - window.__overSeen < 800) {
      window.__bot.hold(false);
      if (!window.__overAt) { window.__overAt = t; window.__mark && window.__mark('over' + (window.__runs = (window.__runs || 0) + 1)); }
      if (t - window.__overAt > 1400) { window.__overAt = 0; window.__overSeen = 0; window.__bot.tap(); window.__mark && window.__mark('restart' + window.__runs); }
      return;
    }
    window.__overAt = 0;
    try { window.BOT && window.BOT(cur, t / 1000); } catch (e) { console.error('bot', e); }
  });
})();
