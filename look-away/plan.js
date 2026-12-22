// Le plan du clip « Don't look away from the dog. » : la course de Pixel, les sauts à compter, la caméra,
// et la dégradation : deux rayons autour de Pixel (formes, couleurs) qui rétrécissent très lentement, puis un disque net qui se promène.
// Un seul plan. À la fin, tout le clip repasse à l'envers en 2 s jusqu'à l'image 0 : boucle parfaite, et on voit enfin les changements.
// 120 BPM. Lu par la page (window.PLAN) et la bande-son (require).
(function () {
  const DUR = 23, FPS = 30, V = 5, X0 = -45;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const T = { count: 1.1, brake: 13.5, answer: 13.5, notice: 14.75, wide: 14.75, castle: 16.25, wink: 16.75, vr: 18.0, sharp: 19.5, rewind: 21.0 };
  // le temps du monde : normal, puis rembobiné
  const world = (t) => { if (t < T.rewind) return t; const u = clamp((t - T.rewind) / (DUR - T.rewind)), a = 0.13; /* départ doux, vitesse constante, arrêt doux */ const d = 1 / (1 - a); const s = u < a ? d * u * u / (2 * a) : u > 1 - a ? 1 - d * (1 - u) * (1 - u) / (2 * a) : d * (u - a / 2); return T.rewind * (1 - s); };
  const STOP = 1.0; // durée du freinage
  const dogX = (t) => { if (t < T.brake) return X0 + V * t; const u = Math.min(t - T.brake, STOP); return X0 + V * (T.brake + u - u * u / (2 * STOP)); };
  const speed = (t) => (t < T.brake ? 1 : clamp(1 - (t - T.brake) / STOP));
  const JUMPS = [2.5, 4, 5, 6.5, 7.5, 8.25, 9.5, 10.5, 12, 12.75], JUMP = 0.7; // dix sauts, dont deux doublés pour tromper le compte
  const LOGS = JUMPS.map((t) => X0 + V * t);
  function dog(t) {
    const x = dogX(t); let c = JUMPS[0]; for (const j of JUMPS) if (t > j - JUMP / 2 - 0.02) c = j;
    const u = (t - c) / JUMP + 0.5, air = u > 0 && u < 1, y = air ? 4 * 1.2 * u * (1 - u) : 0, since = u >= 1 ? (u - 1) * JUMP : 9;
    return { x, y, air, vy: air ? 1 - 2 * u : 0, stride: x * 1.35, run: speed(t), squash: air ? 0 : Math.exp(-since * 9) * Math.cos(since * 24) * 0.2 };
  }
  // la caméra accompagne Pixel, toujours au même endroit de l'écran ; puis elle recule pour montrer le reste
  function cam(t) {
    const x = dogX(t), w = sm((t - T.wide) / 1.5), k = sm(t / 13), z = lerp(7.9, 7.1, k);
    const p = [x - 1.2 + 0.5 * k, 2.05, z], q = [x + 0.15, 1.40, 0];
    const p2 = [x - 0.6, 5.2, 16.5], q2 = [x - 1.3, 2.45, 0];
    return { pos: p.map((a, i) => lerp(a, p2[i], w)), target: q.map((a, i) => lerp(a, q2[i], w)), fov: lerp(0.95, 1.02, w) };
  }
  // la dégradation : au-delà du rayon, le monde grossier ; en deçà, le beau. En pixels d'une image de 1080 × 1920.
  function decay(t) {
    const a = clamp((t - 2.4) / 11.1), c = clamp((t - 2.0) / 11.5), w = sm((t - T.wide) / 0.9);
    return { rg: lerp(lerp(1245, 300, a), 175, w), sg: lerp(lerp(520, 480, a), 14, w), rc: lerp(lerp(1300, 340, c), 175, w), sc: lerp(lerp(620, 520, c), 14, w), ring: w };
  }
  // le regard : le disque net quitte Pixel, visite les arbres, le chat, la droite, et revient [t, x, y, rayon] (null = sur Pixel)
  const GAZE = [[T.vr - 0.2, null, 0, 175], [T.vr + 0.55, 270, 1060, 235], [T.vr + 1.35, 'cat', 0, 330], [T.vr + 2.0, 'cat', 0, 330], [T.vr + 2.55, 860, 960, 235], [T.rewind + 0.0, null, 0, 175]];
  const PLAN = { DUR, FPS, V, X0, T, JUMPS, JUMP, LOGS, GAZE, world, dogX, speed, dog, cam, decay, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
