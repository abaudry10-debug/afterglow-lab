// Le plan du clip « Every wave, Opus 5.6 makes the next one prettier. » : 20 vagues, Pixel sur sa planche, la caméra.
// 120 BPM : une vague casse à chaque seconde (1 s, 2 s… 19 s) et son éclat découvre la version suivante. La 20e est géante, au ralenti.
// Repère : Pixel est en x = 0, z = 0 ; la mer calme est à y = 0 ; la vague arrive de la droite (+x), la caméra regarde vers -z.
// Lu par le moteur (clip/frames.cjs écrit l'état de chaque image), par la page des textes et par la bande-son.
(function () {
  const DUR = 28, FPS = 30, NV = 20;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const NAMES = ['PIXELS', 'COLOR', 'A HERO', 'PIXEL ART', 'A WORLD', '3D', 'LIGHT', 'SPLASHES', 'REAL PHYSICS', 'REFLECTIONS',
    'CLEAR WATER', 'AN ISLAND', 'FOAM', 'SUNSET', 'SPRAY', 'GLOW', 'WIND', 'DOLPHINS', 'POWER', 'THE BIG ONE'];
  const T = [...Array(19).keys()].map((k) => k + 1); // la vague k casse à T[k-1] = k secondes
  const CALM = 19, RISE = 20.6, BIG = 22.0, LINE1 = 23.9, LINE2 = 24.7, WHITE = 26.55, END = 27.3, WAVE = 0.5;
  const h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; };
  // quelle version : a (dehors), b (dedans), u = avancée de l'éclat
  function ver(t) {
    if (t >= END) return { a: 20, b: 1, u: clamp((t - END) / 0.35), k: 1 };
    let n = 0; while (n < 19 && t >= T[n]) n++;
    if (n === 0) return { a: 1, b: 1, u: 1, k: 1 };
    const u = (t - T[n - 1]) / WAVE; return u < 1 ? { a: n, b: n + 1, u, k: n + 1 } : { a: n + 1, b: n + 1, u: 1, k: n + 1 };
  }
  // la taille des vagues, en mètres
  const Hv = (v) => (v >= 20 ? 11 : 2.2 + 0.2 * (v - 1) + (v === 19 ? 0.5 : 0));
  const TE = 8.40, UT = 0.92, DTAU = 2.35, CP = 1.0, XT = 4.40; // instant du contact, à quel moment de la seconde, chemin parcouru en 1 s, vitesse de Pixel, sa place dans le tube
  const PLAN = { DUR, FPS, NV, NAMES, T, CALM, RISE, BIG, LINE1, LINE2, WHITE, END, WAVE, Hv, TE, UT, DTAU, CP, XT, ver, clamp, sm, lerp, h1, n1 };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
