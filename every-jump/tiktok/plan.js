// La version TikTok de « Every jump » : même course, mêmes 20 versions, autre montage (../plan.js reste celui du clip d'origine).
// Deux temps : T = le temps du clip (19,5 s), g = le temps de la course (celui de ../plan.js). M.at(T) donne g et la version affichée.
//   0,0  le monde fini, Pixel en plein bond vers le château (c'est la suite exacte de la dernière image : la boucle ne se voit pas)
//   1,0  tout se défait en une demi-seconde, version 20 → 1
//   1,5  les rectangles ; une version par demi-seconde jusqu'à la 8 (5,0), puis une par seconde
//   17,0 version 20 ; 19,1 le bond ; 19,5 fin
// Chargé après ../plan.js dans la page ; lu aussi par la bande-son (require).
(function () {
  const node = typeof module !== 'undefined';
  const P = node ? require('../plan.js') : window.PLAN, { clamp, sm, lerp, V, NJ, L, HT, dog: dog0, cam: cam0 } = P;
  const DUR = 19.5, FPS = 30, UNDO = 1.0, START = 1.5, FAST = 6; // FAST : sauts d'une demi-seconde
  // les atterrissages dans le temps du clip
  const R = L.map((_, k) => (k < FAST ? START + 0.5 * (k + 1) : START + 0.5 * (FAST + 1) + (k - FAST)));
  const A = R[NJ - 1], LEAP_T = A + 2.1, gA = L[NJ - 1], gLEAP = gA + (LEAP_T - A), gEND = gA + (DUR - A);

  // T → g pendant la course : une courbe sans à-coup qui passe par chaque atterrissage (Fritsch-Carlson)
  const XS = [START, ...R], YS = [0, ...L], SL = XS.slice(1).map((x, i) => (YS[i + 1] - YS[i]) / (x - XS[i]));
  const MS = XS.map((_, i) => (i === 0 ? 0.9 : i === XS.length - 1 ? 1 : 2 / (1 / SL[i - 1] + 1 / SL[i])));
  function race(T) {
    let i = 0; while (i < XS.length - 2 && T >= XS[i + 1]) i++;
    const h = XS[i + 1] - XS[i], u = (T - XS[i]) / h, u2 = u * u, u3 = u2 * u;
    return YS[i] * (2 * u3 - 3 * u2 + 1) + h * MS[i] * (u3 - 2 * u2 + u) + YS[i + 1] * (3 * u2 - 2 * u3) + h * MS[i + 1] * (u3 - u2);
  }
  const inv = (g) => { let a = START, b = A; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (race(m) < g) a = m; else b = m; } return (a + b) / 2; };

  // ce qui s'affiche à l'instant T : g, la version dehors (a), dans l'onde (b), l'onde (u)
  const UNDOING = [19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 7, 6, 4, 2]; // une version par image
  function at(T) {
    if (T < UNDO - 1e-6) return { g: gEND + T, a: 20, b: 20, u: 1, k: NJ - 1, n: 20 };
    if (T < START - 1e-6) { const v = UNDOING[Math.min(UNDOING.length - 1, Math.floor((T - UNDO) * FPS + 1e-3))]; return { g: v > 5 ? gEND + T : 0, a: v, b: v, u: 1, k: -1, n: v }; }
    const g = T < A ? race(T) : gA + T - A;
    return { g, ...P.ver(g), n: P.ver(g).b };
  }

  // la fin de la course : Pixel ralentit jusqu'au bord, se tasse et bondit vers le château (le bond dure jusque dans l'ouverture)
  const x0 = V * (gA + 0.1), XJ = P.XEND + 0.55, TD = gLEAP - gA - 0.1, V1 = 2 * (XJ - x0) / TD - V;
  function dog(g) {
    if (g < gA + 0.1) return dog0(g);
    const s = g - gLEAP, d = g - gA, h = HT[NJ - 1];
    if (s <= 0) {
      const e = g - gA - 0.1, x = x0 + V * e + (V1 - V) * e * e / (2 * TD), crouch = sm((s + 0.24) / 0.2);
      return { x, y: h, air: 0, vy: 0, stride: x * 1.35, run: lerp(1, 0.55, sm(e / TD)) * (1 - crouch), sit: 0, squash: Math.exp(-d * 9) * Math.cos(d * 24) * 0.22 + 0.24 * crouch, since: d };
    }
    return { x: XJ + V1 * s + (2.3 - V1) * (s - 0.25 * (1 - Math.exp(-s / 0.25))), y: h + 6.4 * s - 2.75 * s * s, air: 1, vy: clamp(1 - s / 1.16, -0.55, 1), stride: XJ * 1.35, run: 0, sit: 0, turn: 0.75 * sm(s / 0.55), squash: -0.10 * Math.exp(-s * 7), since: 9 };
  }
  // la caméra : celle d'origine, avec une arrivée plus courte, puis elle lève les yeux et avance avec le bond
  function cam(g) {
    if (g < gA - 0.15) return cam0(g);
    const d = dog(Math.min(g, gLEAP)), o = sm((g - gA + 0.15) / 2.2);
    const h = lerp(cam0(gA - 0.15).pos[1] - 3.4, HT[NJ - 1], o), slow = clamp((g - gA) / 4), s = Math.max(0, g - gLEAP), up1 = sm((g - gA - 0.5) / 1.6);
    const yaw = lerp(0.62, 1.42 + 0.07 * slow, o), D = lerp(12.5, 9.6 - 0.4 * slow, o), up = lerp(3.4, 2.0, o);
    const pitch = lerp(-0.105, -0.075, o) + 0.165 * up1 + 0.05 * sm(s / 1.2);
    const F = [d.x + lerp(1.5, -0.1, o), h + 0.3 * o, lerp(0, 0.4, o)];
    const adv = 1.5 * s * s / (s + 0.6);
    const pos = [F[0] - Math.sin(yaw) * D + adv, F[1] + up + 0.25 * sm(s / 1.2), F[2] + Math.cos(yaw) * D];
    const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    return { pos, target: pos.map((p, i) => p + dir[i] * 100), dir, fov: 0.99, open: o, yaw };
  }

  const LINE1 = A + 1.0, LINE2 = A + 1.45;
  const COINS_T = P.COINS.map((c, k) => (k ? inv(c.t) : START + 0.12)), TO = P.TO.map((t, k) => (k ? inv(t) : START));
  const M = { DUR, FPS, UNDO, START, A, LEAP: LEAP_T, LINE1, LINE2, L: R, TO, COINS_T, at, gEND, NAMES: P.NAMES };
  Object.assign(P, { dog, cam, EXPV: 16, M }); // la page dessine avec ces nouveaux dog et cam ; dès la version 16 l'image s'assombrit face au soleil
  if (node) module.exports = M; else window.MONTAGE = M;
})();
