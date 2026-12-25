// Le plan du clip « Every strike, Opus 5.6 makes the lightning more real. » : les éclairs, Pixel, les 20 versions, la caméra.
// 120 BPM : un éclair par seconde (0,5 s, 1,5 s…) ; l'éclair n° k fait apparaître la version k, et c'est l'éclair de cette version.
// Repère : Pixel est en (0, 0, 0) et regarde vers +x, l'arbre foudroyé est devant lui, le sol est à y ≈ 0. Mètres et secondes.
// Lu par la page (window.PLAN), par clip/jobs.mjs (le rendu) et par la bande-son (require).
(function () {
  const DUR = 28, FPS = 30, NV = 20;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const NAMES = ['PIXELS', 'COLOR', 'A HERO', 'PIXEL ART', 'A WORLD', '3D', 'LIGHT', 'BRANCHES', 'MOUNTAINS', 'A REAL TREE',
    'GLOW', 'GRASS', 'STORM CLOUDS', 'REAL PHYSICS', 'RAIN', 'SUNSET', 'A FLOOD', 'SPARKS', 'NIGHT', 'SLOW MOTION'];
  const NB = 19, T = [...Array(NB).keys()].map((k) => 0.5 + k); // les éclairs 1 à 19 (T[k-1] : version k)
  // la fin : le noir, l'orage se devine, le temps ralentit, le traceur descend, l'éclair, puis le tonnerre
  const DARK = 19.34, REVEAL = 19.62, SLOW = 20.75, LEADER = 21.0, BIG = 22.5, SHOCK = 23.25, LINE1 = 24.0, LINE2 = 24.85, LAST = 26.4, WHITE = 26.95, END = 27.4;
  const WAVE = 0.42;
  // l'arbre : largeur du feuillage (demi), hauteur, distance à Pixel ; il grandit avec les versions
  const Rf = (s) => 1.05 + 0.105 * (s - 1), Hf = (s) => 1.72 * Rf(s) + 0.1, dist = (s) => 1.55 + 1.12 * Rf(s);
  const YAW20 = 1.262, D20 = 78, E20 = [Math.sin(YAW20) * D20, 0, -Math.cos(YAW20) * D20], H20 = 15.5;
  const at = (k) => (k === 20 ? E20 : [dist(k), 0, 0]), treeH = (k) => (k === 20 ? H20 : Hf(k));

  // la version affichée : a (dehors), b (dedans), u = avancée de l'onde
  function ver(t) {
    if (t >= END) return { a: 1, b: 1, u: 1, k: 0 };
    if (t >= REVEAL - 0.1) return { a: 20, b: 20, u: 1, k: 20 };
    let n = 0; while (n < NB && t >= T[n] - 1e-6) n++;
    if (n <= 1) return { a: 1, b: 1, u: 1, k: n };
    const u = (t - T[n - 1]) / WAVE; return u < 1 ? { a: n - 1, b: n, u, k: n } : { a: n, b: n, u: 1, k: n };
  }
  const age = (t, v) => (v === 20 ? t - BIG : t >= END ? -1 : t - T[v - 1]); // âge de l'éclair d'une version (< 0 : pas encore)

  // la force de l'éclair : le coup, puis deux ou trois reprises qui faiblissent
  function stroke(a, v) {
    if (a < 0) return 0;
    if (v === 20) return Math.min(1.0, 1.35 * Math.exp(-a * 5.5) + 0.52 * Math.exp(-a * 0.55) + (a > 1.02 ? 0.42 * Math.exp(-(a - 1.02) * 4.2) : 0) + (a > 2.35 ? 0.34 * Math.exp(-(a - 2.35) * 3.6) : 0)) * (1 - 0.10 * Math.sin(a * 41) * Math.exp(-a * 1.1));
    if (v < 8) return a < 0.62 ? 1 : 0;
    const k = Math.exp(-a * 9) + (a > 0.13 ? 0.48 * Math.exp(-(a - 0.13) * 9) : 0) + (a > 0.30 ? 0.26 * Math.exp(-(a - 0.30) * 8) : 0) + 0.16 * (1 - sm((a - 0.35) / 0.35)); return Math.min(1, k) * (1 - sm((a - 0.62) / 0.12));
  }
  // le temps de la pluie, des feuilles et des étincelles : il ralentit pour la fin
  const rate = (t) => (t < SLOW ? 1 : lerp(1, 0.035, sm((t - SLOW) / 0.55)) + 0.13 * sm((t - BIG) / 0.12) + 0.10 * sm((t - SHOCK) / 0.2)), ST = [0]; for (let i = 0; i < DUR * 240; i++) ST.push(ST[i] + rate(i / 240) / 240);
  const sim = (t) => { const x = clamp(t * 240, 0, DUR * 240), i = Math.floor(x); return i >= DUR * 240 ? ST[DUR * 240] : lerp(ST[i], ST[i + 1], x - i); };

  // Pixel : il lève la tête et hurle, l'éclair tombe, il bondit de surprise
  function dog(t) {
    const G = { x: 0, y: 0, rot: 0, squash: 0, air: 0, vy: 0, ear: 0, tilt: 0, wag: 1, headUp: 0, sit: 0 };
    const S = [...T, DUR + 0.5], nx = S.find((x) => x >= t - 1e-6), last = t < END ? T.filter((x) => t >= x).pop() : undefined;
    if (t < DARK || t >= END) {
      if (nx !== undefined) { const u = nx - t; if (u < 0.44) { const w = sm((0.44 - u) / 0.2); G.headUp = 0.62 * w; G.sit = 0.55 * w; G.squash = -0.05 * w * (0.6 + 0.4 * Math.sin(t * 60)); G.wag = 0.3; } }
      if (last !== undefined) { const s = t - last, k = 1 + (last * 0.02), J = 0.36; if (s < J) { const a = s / J; G.y = 0.36 * k * 4 * a * (1 - a); G.air = 1; G.vy = 1 - 2 * a; G.squash = -0.14 * (1 - a); G.rot = 0.16 * Math.sin(a * Math.PI); G.ear = 0.75 * Math.exp(-s * 3); G.headUp = 0.62 * Math.exp(-s * 22); G.sit = 0; } else { const q = s - J; G.squash += 0.24 * Math.exp(-q * 13) * Math.cos(q * 22); G.ear += 0.3 * Math.exp(-q * 8); } }
    } else { // la fin : il s'assoit, regarde l'orage, penche la tête, hurle, puis prend tout
      G.sit = sm((t - 19.9) / 0.4); G.wag = t < 20.6 ? 0.6 : t > 25 ? 1 : 0; G.tilt = 0.46 * sm((t - 20.35) / 0.2) * (1 - sm((t - 21.1) / 0.18)); G.headUp = 0.30 * sm((t - LEADER) / 0.3) + 0.12 * sm((t - BIG) / 0.1);
      const f = t - BIG, s = t - SHOCK; if (f > 0) { G.ear = 0.12 * sm(f / 0.1); G.squash = -0.07 * sm(f / 0.08) * Math.exp(-f * 2); }
      if (s > 0) { G.ear = 0.15 + 1.1 * Math.exp(-s * 1.6) * (1 + 0.14 * Math.sin(t * 47)); G.x = -0.16 * (1 - Math.exp(-s * 5)); G.rot = 0.14 * Math.exp(-s * 2.6); G.squash += 0.12 * Math.exp(-s * 3) * Math.cos(s * 16); }
    }
    return G;
  }

  // la caméra : de côté, elle tourne et recule quand l'arbre grandit ; pour la fin, elle est derrière Pixel, face à l'orage
  const FOV = 1.0, TY = Math.tan(FOV / 2), h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; };
  const TAB = []; for (let i = 0; i <= 100; i++) { const s = 0.4 + 0.19 * i, q = Math.max(1, s), R0 = Rf(q), d = dist(q), yaw = 0.62 * sm((s - 5.2) / 14), c = Math.cos(yaw), n = Math.sin(yaw), tx = TY * 0.5625, L = -0.74, Rg = 0.95; let x = d / 2, D = 8;
    for (let k = 0; k < 60; k++) { const a = -0.55, need = ((d - x) * c + R0 * 1.02) / tx / Rg - (d - x) * n; D = lerp(D, need, 0.5); x = lerp(x, (a * c - L * tx * (D + a * n)) / (c - L * tx * n), 0.5); } TAB.push([x, D, yaw]); }
  const frame = (s) => { const u = clamp((s - 0.4) / 0.19, 0, 99.999), i = Math.floor(u), w = u - i; return TAB[i].map((v, j) => lerp(v, TAB[i + 1][j], w)); };
  function cam(t) {
    if (t >= REVEAL - 0.1 && t < END) {
      const u = clamp((t - REVEAL) / (END - REVEAL)), D = 7.7 - 1.5 * u, yaw = YAW20 - 0.030 + 0.030 * u, up = 1.34 - 0.10 * u, F = [Math.sin(yaw) * 0.5 + Math.cos(yaw) * 0.137 * D, 0, -Math.cos(yaw) * 0.5 + Math.sin(yaw) * 0.137 * D], scrY = 1262, pitch = Math.atan((scrY - 960) / 960 * TY);
      let a = 0.0010; if (t >= SHOCK) a += 0.022 * Math.exp(-(t - SHOCK) * 2.6); if (t >= LAST) a += 0.004; const y2 = yaw + a * n1(t * 13 + 3), p2 = pitch + a * n1(t * 13 + 57), pos = [F[0] - Math.sin(yaw) * D, up + 0.42, F[2] + Math.cos(yaw) * D];
      return { pos, dir: [Math.sin(y2) * Math.cos(p2), Math.sin(p2), -Math.cos(y2) * Math.cos(p2)], fov: FOV, yaw: y2, pitch: p2, D };
    }
    const T0 = t >= END ? t - DUR : t, s = clamp(T0 + 0.5, 0.4, 19.4), [x1, D, yaw] = frame(s), up = 1.15 + 0.055 * D, scrY = 1300, pitch = Math.atan((scrY - 960) / 960 * TY) - Math.atan(up / D);
    let a = 0; const k = T.filter((x) => t >= x).length; if (k && t < END) { const q = t - T[k - 1]; a = (0.003 + 0.0009 * k) * Math.exp(-q * 6); }
    const y2 = yaw + a * n1(t * 17 + 3), p2 = pitch + a * n1(t * 17 + 57), pos = [x1 - Math.sin(yaw) * D, up, Math.cos(yaw) * D];
    return { pos, dir: [Math.sin(y2) * Math.cos(p2), Math.sin(p2), -Math.cos(y2) * Math.cos(p2)], fov: FOV, yaw: y2, pitch: p2, D };
  }
  // un point du monde → l'image (pixels)
  function project(c, p) { const F = c.dir, S = [-F[2], 0, F[0]].map((v, i, a) => v / Math.hypot(a[0], a[2])), U = [S[1] * F[2] - S[2] * F[1], S[2] * F[0] - S[0] * F[2], S[0] * F[1] - S[1] * F[0]], d = p.map((v, i) => v - c.pos[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = dot(d, F); return [540 + dot(d, S) / z / TY * 960, 960 - dot(d, U) / z / TY * 960, z]; }
  const PLAN = { DUR, FPS, NV, NAMES, NB, T, DARK, REVEAL, SLOW, LEADER, BIG, SHOCK, LINE1, LINE2, LAST, WHITE, END, WAVE, Rf, Hf, dist, at, treeH, E20, D20, YAW20, H20, ver, age, stroke, sim, rate, dog, cam, project, FOV, clamp, sm, lerp, h1, n1 };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
