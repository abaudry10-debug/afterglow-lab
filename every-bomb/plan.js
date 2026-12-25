// Le plan du clip « Every bomb, Opus 5.6 makes the boom more real. » : les bombes, les têtes de Pixel, les 20 explosions, la caméra.
// 120 BPM : un BOUM par seconde (0,5 s, 1,5 s…), chaque BOUM est l'explosion de la version suivante ; une tête de Pixel 0,45 s avant.
// Repère : Pixel est en (0, 0, 0) au bord d'un lac gelé et regarde vers +x ; les bombes tombent sur le lac ; le sol est à y = 0.
// Lu par la page (window.PLAN), par le rendu du feu et par la bande-son (require).
(function () {
  const DUR = 28, FPS = 30, NV = 20;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const NAMES = ['PIXELS', 'COLOR', 'A HERO', 'PIXEL ART', 'A WORLD', '3D', 'LIGHT', 'DEBRIS', 'MOUNTAINS', 'SMOKE',
    'A FOREST', 'FIRE', 'SUNSET', 'REAL PHYSICS', 'FIRELIGHT', 'A SHOCK WAVE', 'ICE', 'SPARKS', 'NIGHT', 'THE BIG ONE'];
  const NB = 19, T = [...Array(NB).keys()].map((k) => 0.5 + k); // les BOUMS 1 à 19 (T[k-1] : version k)
  const BIG = 21.5, FAR = 19.55, LAND = 20.3, STOP = 20.85, SHOCK = 22.4; // la grande : la tête, la bombe touche la glace, la mèche s'éteint, BOUM, le souffle arrive
  const LINE1 = 23.7, LINE2 = 24.55, WHITE = 26.75, END = 27.4; // le nuage de neige avale la caméra ; retour à la version 1
  const HEAD = 0.45, WAVE = 0.5;
  // la taille des explosions (demi-largeur, en mètres) et l'endroit où elles éclatent
  const Rf = (s) => 1.15 + 0.16 * (s - 1) + 0.0055 * (s - 1) * (s - 1), R = (k) => (k === 20 ? 30 : Rf(k)), dist = (s) => 2.1 + 0.95 * Rf(s);
  const E20 = [113, 0, -33], D20 = Math.hypot(113, 33); // la grande éclate loin sur le lac, un peu à gauche du regard de Pixel
  const at = (k) => (k === 20 ? E20 : [dist(k), 0, 0]);

  // la version affichée : a (dehors), b (dedans), u = avancée ; mode : 'wave' (onde) ou 'night' (la nuit tombe)
  function ver(t) {
    if (t >= END) return { a: 1, b: 1, u: 1, k: 0, mode: 'wave' };
    if (t >= FAR) { const u = clamp((t - FAR) / 1.05); return u < 1 ? { a: 19, b: 20, u, k: 19, mode: 'night' } : { a: 20, b: 20, u: 1, k: 20, mode: 'wave' }; }
    let n = 0; while (n < NB && t >= T[n]) n++;
    if (n <= 1) return { a: 1, b: 1, u: 1, k: n, mode: 'wave' };
    const u = (t - T[n - 1]) / WAVE; return u < 1 ? { a: n - 1, b: n, u, k: n, mode: 'wave' } : { a: n, b: n, u: 1, k: n, mode: 'wave' };
  }
  // l'explosion d'une version à l'instant t : âge en secondes (< 0 : pas encore)
  const age = (t, v) => (v === 20 ? t - BIG : t >= END ? -1 : t - T[v - 1]);

  // les têtes : contact à T - 0,45 (et FAR pour la dernière) ; la bombe tombe du ciel juste avant
  const HITS = [...T.map((x, k) => ({ c: x - HEAD, T: x, to: at(k + 1), k: k + 1 })), { c: FAR, T: BIG, to: E20, k: 20 }, { c: DUR + 0.05, T: DUR + 0.5, to: at(1), k: 21 }];
  const NOSE = [0.80, 1.34];
  function bomb(t) {
    if (t >= BIG && t < END) return null;
    const H = HITS.find((h) => t < h.T); if (!H) return null; const u = t - H.c;
    if (u < 0) { if (u < -0.52) return null; const s = -u; return { p: [NOSE[0] + 0.05 * s, NOSE[1] + 7.5 * s + 15 * s * s, 0], rot: s * 5, lit: 1, k: H.k }; }
    if (H.k !== 20) { const w = u / HEAD, A = 0.9 + 0.35 * H.to[0] / 2.5; return { p: [lerp(NOSE[0], H.to[0], w), lerp(NOSE[1], 0.28, w) + 4 * A * w * (1 - w), 0], rot: -u * 13, lit: 1, k: H.k }; }
    if (t < LAND) { const w = u / (LAND - FAR); return { p: [lerp(NOSE[0], E20[0] * 0.38, w), lerp(NOSE[1], 0.28, w) + 4 * 6.5 * w * (1 - w), lerp(0, E20[2] * 0.38, w)], rot: -u * 13, lit: 1, k: 20 }; }
    const w = clamp((t - LAND) / (STOP - LAND)), e = 1 - Math.pow(1 - w, 2.2), hop = Math.abs(Math.sin(w * 9)) * 1.6 * Math.pow(1 - w, 3);
    return { p: [E20[0] * lerp(0.38, 1, e), 0.28 + hop, E20[2] * lerp(0.38, 1, e)], rot: -9.7 - 18 * e, lit: t < STOP ? 1 : Math.max(0, 1 - (t - STOP) * 9), k: 20 };
  }
  // Pixel : il saute pour faire une tête, puis recule sous le souffle
  function dog(t) {
    const G = { x: 0, y: 0, rot: 0, squash: 0, air: 0, vy: 0, ear: 0, tilt: 0, wag: 1, headUp: 0, slide: 0, sit: 0 };
    const H = HITS.filter((h) => t > h.c - 0.36).pop(); // la tête en cours
    if (H) { const u = t - H.c, up = 0.30, dn = 0.24; // il part 0,20 s avant le contact
      if (u < -0.2) G.squash = 0.20 * sm((u + 0.36) / 0.14); else if (u < dn) { const a = (u + 0.2) / (0.2 + dn), y = 4 * a * (1 - a); G.y = up * y; G.air = 1; G.vy = 1 - 2 * a; G.squash = -0.10 * (1 - a); G.rot = 0.30 * Math.sin(a * Math.PI) - 0.12 * a; G.headUp = 0.35 * Math.sin(Math.min(1, a * 1.25) * Math.PI); }
      else { const s = u - dn; G.squash = 0.22 * Math.exp(-s * 13) * Math.cos(s * 22); } }
    const last = t >= BIG ? null : HITS.filter((h) => h.k < 20 && t >= h.T).pop();
    if (last) { const s = t - last.T, a = 0.10 + 0.022 * last.k; G.x -= a * Math.sin(Math.min(1, s / 0.5) * Math.PI) * (s < 0.5 ? 1 : 0); G.ear = Math.exp(-s * 5) * (0.35 + 0.06 * last.k); G.rot += 0.02 * last.k * Math.exp(-s * 9) * (G.air ? 0.3 : 1); }
    if (t > FAR + 0.24 && t < END) { // la grande : il regarde partir la bombe, penche la tête, puis prend tout
      G.wag = t < STOP ? 1 : t < BIG ? 0 : t > 24.3 ? 1 : 0; G.tilt = 0.48 * sm((t - 21.0) / 0.22) * (1 - sm((t - BIG - 0.02) / 0.10));
      const s = t - SHOCK; if (t >= BIG) { const f = t - BIG; G.squash += -0.10 * sm(f / 0.08) * Math.exp(-f * 3); G.ear = 0.10 * sm(f / 0.1); }
      if (s > 0) { G.slide = 0.62 * (1 - Math.exp(-s * 4.5)); G.ear = 0.15 + 1.15 * Math.exp(-s * 1.7) * (1 + 0.14 * Math.sin(t * 47)); G.rot += 0.26 * Math.exp(-s * 2.6); G.squash += 0.13 * Math.exp(-s * 3) * Math.cos(s * 16); G.sit = sm((s - 1.15) / 0.4); }
      G.x -= G.slide; }
    return G;
  }

  // la caméra : de côté, elle tourne et recule quand les explosions grandissent ; pour la dernière, elle passe derrière Pixel
  const FOV = 1.0, TY = Math.tan(FOV / 2), h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; };
  // le cadrage de côté : Pixel reste à gauche, l'explosion à droite, quels que soient l'angle et la taille (table calculée une fois)
  const TAB = []; for (let i = 0; i <= 100; i++) { const s = 0.4 + 0.19 * i, q = Math.max(1, s), R0 = Rf(q), d = dist(q), yaw = 0.74 * sm((s - 5.2) / 14), c = Math.cos(yaw), n = Math.sin(yaw), tx = TY * 0.5625, L = -0.72, Rg = 0.93; let x = d / 2, D = 8;
    // un point (px, 0) : écran = ((px - x)·c) / (D + (px - x)·n) / tx ; on cherche x et D pour que la queue de Pixel soit en L et le bord de l'explosion en Rg
    for (let k = 0; k < 60; k++) { const a = -0.55, z = d, dz = D + (z - x) * n, need = ((z - x) * c + R0 * 1.02) / tx / Rg - (z - x) * n; D = lerp(D, need, 0.5); void dz; x = lerp(x, (a * c - L * tx * (D + a * n) ) / (c - L * tx * n), 0.5); } TAB.push([x, D, yaw]); }
  const frame = (s) => { const u = clamp((s - 0.4) / 0.19, 0, 99.999), i = Math.floor(u), w = u - i; return TAB[i].map((v, j) => lerp(v, TAB[i + 1][j], w)); };
  function cam(t) {
    const T0 = t >= END ? t - DUR : t, s = clamp(T0 + 0.5, 0.4, 19.4), [x1, D1, yaw1] = frame(s);
    const o = t >= END ? 0 : sm((t - 18.95) / 1.75), slow = clamp((t - 20.2) / 7), yaw = lerp(yaw1, 1.275 - 0.03 * slow, o), D = lerp(D1, 7.4 - 0.6 * slow, Math.pow(o, 0.7));
    const F = [lerp(x1, 0.30, o), 0, lerp(0, 0.88, o)];
    const up = lerp(1.25 + 0.075 * D1, 1.42, o), scrY = lerp(1300, 1452, o), pitch = Math.atan((scrY - 960) / 960 * TY) - Math.atan(up / D);
    // les secousses : chaque BOUM, puis le souffle
    let a = 0, f = 17; const k = T.filter((x) => t >= x).length; if (k && t < BIG) { const q = t - T[k - 1]; a = (0.004 + 0.0011 * k) * Math.exp(-q * 5.5); }
    if (t >= BIG && t < END) { a = 0.0035 * Math.exp(-(t - BIG) * 3) + (t >= SHOCK ? 0.034 * Math.exp(-(t - SHOCK) * 2.5) + 0.0022 : 0); f = 13; }
    const sh = [a * n1(t * f + 3), a * n1(t * f + 57)], y2 = yaw + sh[0], p2 = pitch + sh[1];
    const pos = [F[0] - Math.sin(yaw) * D, up, F[2] + Math.cos(yaw) * D], dir = [Math.sin(y2) * Math.cos(p2), Math.sin(p2), -Math.cos(y2) * Math.cos(p2)];
    return { pos, dir, target: pos.map((p, i) => p + dir[i] * 100), fov: FOV, yaw: y2, pitch: p2, open: o, D };
  }
  const CUE = { hits: HITS.map((h) => h.c), booms: T, big: BIG, far: FAR, land: LAND, stop: STOP, shock: SHOCK, line1: LINE1, line2: LINE2, white: WHITE, end: END };
  const PLAN = { DUR, FPS, NV, NAMES, NB, T, BIG, FAR, LAND, STOP, SHOCK, LINE1, LINE2, WHITE, END, WAVE, HEAD, HITS, R, Rf, dist, at, E20, D20, NOSE, ver, age, bomb, dog, cam, FOV, CUE, clamp, sm, lerp, h1, n1 };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
