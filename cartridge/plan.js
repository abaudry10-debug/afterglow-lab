// Le déroulé du clip « Blowing in the cartridge NEVER fixed it. » (Gaming Myths #1),
// partagé par la page (index.html) et la bande-son (clip/music.mjs).
// Un seul plan, sans coupe : une console à cartouche devant une télé, puis la console devient transparente
// et la caméra plonge sur les 72 broches du connecteur. 120 à la noire : un temps = 0,5 s ; 22 s = 11 mesures.
// Ce qui est dessiné est une illustration (signalée à l'écran) ; les faits sont dans README.md.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.BPM = 120; P.BEAT = 0.5; P.DUR = 22; P.FPS = 30;
  P.NF = 36;                 // doigts de contact visibles (face avant) ; 36 de l'autre côté = 72 broches
  P.TOL = 14;                // un doigt qui remonte de plus de 14 px (monde) ne touche plus sa lame
  P.CROOK = 0.042;           // angle (rad, ~2,4°) de la cartouche mise de travers au 1er essai

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const seg = (T, a, b) => sm((T - a) / (b - a));
  P.sm = sm; P.seg = seg; P.clamp = clamp;
  // corrosion propre à chaque doigt (fixe) : certains s'abîment beaucoup, d'autres peu
  const hash = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
  P.corrOf = (i) => hash(i);
  P.CORR_FAIL = 0.62; // au-delà, le doigt corrodé ne conduit plus

  // ---------- les moments du clip (secondes) ----------
  P.K = {
    insert0: 0.8, seat0: 1.1, boot: 1.35,          // on souffle, on enfonce, ça démarre
    xray0: 2.2, xray1: 3.6,                         // la console devient transparente, la caméra plonge
    rw0: 4.0, rw1: 4.5, crook: 4.85,                // ◀◀ le 1er essai : enfoncée de travers
    pull1: 6.8, blow1: [7.1, 8.25], push1: 8.6,     // on ressort, on souffle, on renfonce droit
    pull2: 9.6, push2: 10.3,                        // sans souffler : pareil
    pull3: 12.2, blow3: [12.5, 15.5], push3: 15.9,  // 300 souffles : la corrosion
    out0: 18.2, out1: 19.2, stamp: 19.0,            // la caméra recule, l'avertissement officiel
    up0: 20.4, up1: 21.3, last: 20.5,               // la cartouche remonte vers la bouche : la boucle
  };
  const K = P.K;

  // ---------- la cartouche ----------
  // lift : de combien elle dépasse du logement (px monde) ; ang : de travers (rad, côté gauche relevé)
  P.cart = (T) => {
    // la pose « on souffle » : levée de 230 px, penchée de -0,16 rad (le bas vers la bouche)
    const BLOW = { lift: 230, ang: -0.16 };
    const rise = (a, b, lift = 150) => seg(T, a, b) * lift;
    if (T < K.insert0) return { ...BLOW, seat: 0 };
    if (T < K.seat0) { const k = seg(T, K.insert0, K.seat0); return { lift: BLOW.lift * (1 - k * k), ang: BLOW.ang * (1 - k), seat: k >= 1 ? 1 : 0 }; }
    if (T < K.rw0) return { lift: 0, ang: 0, seat: 1 };
    if (T < K.rw1) return { lift: rise(K.rw0, K.rw1), ang: P.CROOK * seg(T, K.rw0 + 0.2, K.rw1), seat: 0 };
    if (T < K.crook) { const k = seg(T, K.rw1, K.crook); return { lift: 150 * (1 - k * k), ang: P.CROOK, seat: k >= 1 ? 1 : 0 }; }
    if (T < K.pull1) return { lift: 0, ang: P.CROOK, seat: 1 };
    if (T < K.blow1[1]) return { lift: rise(K.pull1, K.pull1 + 0.3), ang: P.CROOK * (1 - seg(T, K.pull1, K.pull1 + 0.3)), seat: 0 };
    if (T < K.push1) { const k = seg(T, K.blow1[1] + 0.05, K.push1); return { lift: 150 * (1 - k * k), ang: 0, seat: k >= 1 ? 1 : 0 }; }
    if (T < K.pull2) return { lift: 0, ang: 0, seat: 1 };
    if (T < K.push2) {
      const up = seg(T, K.pull2, K.pull2 + 0.3), dn = seg(T, K.push2 - 0.3, K.push2);
      return { lift: 150 * up * (1 - dn * dn), ang: 0, seat: dn >= 1 ? 1 : 0 };
    }
    if (T < K.pull3) return { lift: 0, ang: 0, seat: 1 };
    if (T < K.blow3[1]) return { lift: rise(K.pull3, K.pull3 + 0.3), ang: 0, seat: 0 };
    if (T < K.push3) { const k = seg(T, K.blow3[1] + 0.1, K.push3); return { lift: 150 * (1 - k * k), ang: 0, seat: k >= 1 ? 1 : 0 }; }
    if (T < K.up0) return { lift: 0, ang: 0, seat: 1 };
    { const k = seg(T, K.up0, K.up1); return { lift: BLOW.lift * k, ang: BLOW.ang * k, seat: 0 }; }
  };

  // la corrosion (0 … 1) : monte pendant les 300 souffles, s'efface quand la caméra recule (pour la boucle)
  P.corr = (T) => (T < K.blow3[0] ? 0 : T < K.out0 ? seg(T, K.blow3[0] + 0.2, K.blow3[1]) : 1 - seg(T, K.out1, K.up0));
  // le nombre de souffles affiché (1 → 300, de plus en plus vite)
  P.blows = (T) => (T < K.blow3[0] ? 0 : Math.max(1, Math.round(300 * clamp((T - K.blow3[0]) / (K.blow3[1] - K.blow3[0] - 0.2)) ** 2.2)));
  // l'instant de chaque souffle pendant les 300 (pour l'image et le son : un « pff » par souffle, regroupés quand ça va vite)
  P.blowTimes = () => {
    const a = K.blow3[0], b = K.blow3[1] - 0.2, out = [];
    for (let n = 1; n <= 300; n++) out.push({ n, T: a + (b - a) * (n / 300) ** (1 / 2.2) });
    return out;
  };

  // ---------- les doigts de contact : lequel touche sa lame ? ----------
  const PITCH = 380 / (P.NF - 1);
  P.fingerX = (i) => 350 + i * PITCH;   // x monde du centre du doigt i (la cartouche va de 340 à 740)
  // remontée du doigt i quand la cartouche pivote autour de son coin bas droit (740) : côté gauche relevé
  P.raise = (i, c) => c.lift + Math.max(0, (740 - P.fingerX(i)) * Math.sin(c.ang));
  P.touch = (i, c, corr) => c.seat && P.raise(i, c) <= P.TOL && !(P.corrOf(i) * corr > P.CORR_FAIL);
  P.count = (c, corr) => { let n = 0; for (let i = 0; i < P.NF; i++) if (P.touch(i, c, corr)) n++; return 2 * n; };

  // le balayage des contacts juste après chaque mise en place (de gauche à droite, 0,4 s)
  P.SEATS = [K.seat0, K.crook, K.push1, K.push2, K.push3];
  P.scan = (T) => { let s = -1; for (const t of P.SEATS) if (T >= t) s = t; return s < 0 ? 1 : clamp((T - s) / 0.4); };

  // ---------- la télé : 'garbage' (parasites), 'game', 'black' ----------
  P.tv = (T) => {
    if (T < K.boot) return 'garbage';
    if (T < K.rw0) return 'game';
    if (T < K.crook) return 'rewind';
    if (T < K.pull1) return 'garbage';
    if (T < K.push1) return 'black';
    if (T < K.pull2) return 'game';
    if (T < K.push2) return 'black';
    if (T < K.pull3) return 'game';
    if (T < K.push3) return 'black';
    return 'garbage';
  };

  // ---------- la caméra (centre et zoom, en px monde) ----------
  P.cam = (T) => {
    const A = { x: 530, y: 1090, s: 1.12 }, Z = { x: 540, y: 1360, s: 2.35 }, Z2 = { x: 545, y: 1335, s: 2.75 };
    const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, s: p.s * (q.s / p.s) ** k });
    if (T < K.xray0) return A;
    if (T < K.pull3) return lerp(A, Z, seg(T, K.xray0, K.xray1));
    if (T < K.out0) return lerp(Z, Z2, seg(T, K.pull3, K.pull3 + 0.8));
    return lerp(Z2, A, seg(T, K.out0, K.out1));
  };
  // la transparence de la console (0 : plastique, 1 : rayons X)
  P.xray = (T) => seg(T, K.xray0, K.xray0 + 0.9) * (1 - seg(T, K.out0 + 0.3, K.out1));
  // la bouche (0 … 1)
  P.mouth = (T) => {
    if (T < K.insert0 + 0.3) return 1 - seg(T, K.insert0, K.insert0 + 0.3);
    if (T >= K.blow1[0] - 0.15 && T < K.blow1[1] + 0.2) return seg(T, K.blow1[0] - 0.15, K.blow1[0]) * (1 - seg(T, K.blow1[1], K.blow1[1] + 0.2));
    if (T >= K.blow3[0] - 0.15 && T < K.blow3[1] + 0.2) return seg(T, K.blow3[0] - 0.15, K.blow3[0]) * (1 - seg(T, K.blow3[1], K.blow3[1] + 0.2));
    return seg(T, K.up1 - 0.4, K.up1);
  };
  // le souffle (0 … 1) : dès l'image 0, puis aux deux souffles, puis dans la boucle
  P.breath = (T) => {
    if (T < K.insert0) return 1;
    if (T < K.insert0 + 0.25) return 1 - seg(T, K.insert0, K.insert0 + 0.25);
    if (T >= K.blow1[0] && T < K.blow1[1] + 0.15) return seg(T, K.blow1[0], K.blow1[0] + 0.15) * (1 - seg(T, K.blow1[1], K.blow1[1] + 0.15));
    if (T >= K.blow3[0] && T < K.blow3[1] + 0.15) return seg(T, K.blow3[0], K.blow3[0] + 0.15) * (1 - seg(T, K.blow3[1], K.blow3[1] + 0.15));
    return seg(T, K.up1 - 0.2, K.up1 + 0.1);
  };
  return P;
});
