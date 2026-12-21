// Le plan du clip « Every jump, Opus 5.6 makes this game prettier. » : la course de Pixel, la caméra, les 20 versions.
// 120 BPM : un saut par seconde, chaque atterrissage tombe sur un temps et fait passer le monde à la version suivante.
// La course (plateformes, sauts, pièces) est la même dans toutes les versions : seul le rendu change.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const DUR = 24, FPS = 30, V = 5, NV = 20;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const lerp = (a, b, u) => a + (b - a) * u;

  // ce que chaque version ajoute à la précédente
  const NAMES = ['RECTANGLES', 'COLOR', 'A HERO', 'PIXEL ART', 'A WORLD', '3D', 'LIGHT', 'SHADOWS', 'MOUNTAINS', 'REAL ROCK',
    'WATER', 'TREES', 'GRASS', 'SUNSET', 'CLOUDS', 'MIST', 'FLOWERS', 'FLOATING ISLANDS', 'LIFE', 'CINEMATIC CAMERA'];

  // les sauts : atterrissage k à 0,5 + k secondes ; le premier est déjà en l'air à l'image 0
  const NJ = 19, AIR = 0.55;
  const L = [...Array(NJ).keys()].map((k) => 0.5 + k);
  const TO = L.map((l, k) => (k ? l - AIR : -0.35)); // décollage
  const HT = [0, 0.6, 1.1, 0.5, 0, 0.8, 1.6, 1.0, 0.3, 0.9, 1.7, 2.3, 1.5, 0.8, 1.4, 2.2, 1.6, 2.4, 3.0]; // hauteur des plateformes
  const STOP = 20.5, LEAP = 23.55; // Pixel s'arrête au bord, puis bondit (l'image suivante est l'image 0)
  const xAt = (t) => {
    const t0 = L[NJ - 1] + 0.1; if (t <= t0) return V * t;
    const d = STOP - t0, u = clamp((t - t0) / d); // freinage doux
    let x = V * t0 + V * d * (u - u * u / 2);
    if (t > LEAP) x += 6.5 * (t - LEAP);
    return x;
  };
  const XEND = V * (L[NJ - 1] + 0.1) + V * (STOP - L[NJ - 1] - 0.1) / 2; // où Pixel s'arrête
  // plateforme k : [x0, x1], hauteur, demi-profondeur
  const PF = HT.map((h, k) => ({ k, x0: V * L[k] - 0.4, x1: k < NJ - 1 ? V * TO[k + 1] + 0.4 : XEND + 1.1, h, w: k < NJ - 1 ? 1.5 + 0.4 * Math.sin(k * 2.3) : 5 }));
  PF.unshift({ k: -1, x0: -7, x1: V * -0.35 + 0.4, h: 0.3, w: 1.6 });

  function dog(t) {
    const x = xAt(t);
    let y, air = 0, u = 0, stride = 0, sit = 0, since = 9, vy = 0;
    const k = L.findIndex((l) => t < l); // prochain atterrissage
    if (k >= 0 && t >= TO[k]) { // en l'air
      u = (t - TO[k]) / (L[k] - TO[k]);
      const h0 = k ? HT[k - 1] : 0.3, A = k ? 1.25 : 1.7;
      y = lerp(h0, HT[k], u) + 4 * A * u * (1 - u); vy = 1 - 2 * u; air = 1;
    } else if (t > LEAP) { const s = t - LEAP; y = HT[NJ - 1] + 6.2 * s - 7 * s * s; air = 1; vy = 0.8; u = s; }
    else { const j = k < 0 ? NJ - 1 : k - 1; y = j >= 0 ? HT[j] : 0.3; since = j >= 0 ? t - L[j] : 9; }
    const run = 1 - sm((t - L[NJ - 1] - 0.6) / (STOP - L[NJ - 1] - 0.6));
    stride = x * 1.35; // les pattes suivent le sol
    sit = sm((t - STOP) / 0.35) * (1 - sm((t - LEAP + 0.3) / 0.2));
    const squash = air ? 0 : Math.exp(-since * 9) * Math.cos(since * 24) * 0.22 + (t > LEAP - 0.25 ? 0.2 * sm((t - LEAP + 0.25) / 0.2) : 0);
    return { x, y, air, vy, stride, run, sit, squash, since };
  }

  // la version affichée : A (dehors), B (dans l'onde), r = avancée de l'onde 0 → 1
  const WAVE = 0.5;
  function ver(t) {
    let n = 0; while (n < NJ && t >= L[n]) n++;
    const u = n ? (t - L[n - 1]) / WAVE : 1;
    return n && u < 1 ? { a: n, b: n + 1, u, k: n - 1 } : { a: n + 1, b: n + 1, u: 1, k: n - 1 };
  }

  // la caméra : de côté, puis elle tourne peu à peu vers l'avant ; à la version 20 elle s'ouvre derrière Pixel
  const hSmooth = (t) => { let s = 0, w = 0; for (let i = -12; i <= 12; i++) { const tt = clamp(t + i * 0.09, 0, 19.5), k = Math.floor(tt - 0.5 + AIR), g = Math.exp(-i * i / 60); s += HT[clamp(k, 0, NJ - 1)] * g; w += g; } return s / w; };
  function cam(t) {
    const d = dog(Math.min(t, LEAP)), h = hSmooth(t);
    const yaw1 = 0.62 * sm((t - 5.6) / 12.5), o = sm((t - 18.35) / 2.9), slow = clamp((t - 18.4) / 5.6);
    const yaw = lerp(yaw1, 1.42 + 0.07 * slow, o);
    const D = lerp(12.5, 9.8 - 0.5 * slow, o), up = lerp(3.4, 2.9 + 0.2 * slow, o), pitch = lerp(-0.105, -0.075, o);
    const F = [d.x + lerp(1.5, -0.1, o), h + 0.3 * o, lerp(0, 0.4, o)];
    const pos = [F[0] - Math.sin(yaw) * D, F[1] + up, F[2] + Math.cos(yaw) * D];
    const s = 100, dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    return { pos, target: pos.map((p, i) => p + dir[i] * s), dir, fov: 0.99, open: o, yaw };
  }
  // les pièces : une au sommet de chaque saut
  const COINS = L.map((l, k) => { const u = 0.5, tt = k ? lerp(TO[k], l, u) : 0.12, d = dog(tt); return { t: tt, x: d.x + 0.85, y: d.y + 0.72, z: 0 }; });
  const LINE1 = 20.9, LINE2 = 22.0;
  const CUE = { land: L, coins: COINS.map((c) => c.t), open: 18.5, line1: LINE1, line2: LINE2, leap: LEAP };
  const PLAN = { DUR, FPS, V, NV, NAMES, L, TO, HT, PF, NJ, AIR, STOP, LEAP, XEND, WAVE, LINE1, LINE2, COINS, CUE, dog, ver, cam, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
