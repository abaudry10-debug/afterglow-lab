// Le plan du clip « aurora » : une nuit d'hiver au bord d'un lac, sous une aurore boréale. 30 s, une seule prise, en boucle.
// Pas d'étapes, pas de musique : la caméra dérive lentement sur une petite boucle fermée (la fin rejoint le début),
// l'aurore ondule, la neige tombe, les fenêtres du chalet vacillent. Tout ce qui bouge fait un nombre entier de cycles en 30 s.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const WD = typeof window !== 'undefined' ? window.WORLD : require('./world.js');
  const DUR = 30;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const lerp = (a, b, u) => a + (b - a) * u;

  // la caméra : sur la rive, à hauteur d'homme un peu plus haut, tournée vers le lac et l'aurore (au nord, −z)
  const C = { pos: [-38, 19.5, -212], target: [-30, -10, -700] };
  function cam(t) {
    const a = (2 * Math.PI * t) / DUR;
    const pos = [C.pos[0] + 3.2 * Math.sin(a), C.pos[1] + 0.35 * Math.sin(a + 1.1), C.pos[2] - 1.6 * (1 - Math.cos(a))];
    const target = [C.target[0] + 14 * Math.sin(a - 0.5), C.target[1] + 3 * Math.cos(a), C.target[2]];
    return { pos, target, fov: 1.2 };
  }

  // Pixel, assis au bord de l'eau, de dos, tourné vers l'aurore
  const DOGP = [WD.DOG.x, WD.height(WD.DOG.x, WD.DOG.z) - 0.03, WD.DOG.z];
  const dogDir = [0.75, -0.66]; // la tête regarde vers −z, un peu à gauche
  const DOGM = (() => { const l = Math.hypot(...dogDir), c = dogDir[0] / l, s = -dogDir[1] / l; const k = 1.45; return new Float32Array([c * k, 0, -s * k, 0, 0, k, 0, 0, s * k, 0, c * k, 0, DOGP[0], DOGP[1], DOGP[2], 1]); })();
  // le chalet : façade (−z local) tournée vers la caméra et le lac
  const CAB = WD.CABIN;
  const CABM = (() => {
    const f = [-0.15, 1], l = Math.hypot(...f); f[0] /= l; f[1] /= l; // où regarde la façade (x, z)
    const zx = -f[0], zz = -f[1]; // l'axe z local
    const xx = zz, xz = -zx; // l'axe x local = haut × z
    const y = WD.height(CAB.x, CAB.z) + 0.05;
    return new Float32Array([xx, 0, xz, 0, 0, 1, 0, 0, zx, 0, zz, 0, CAB.x, y, CAB.z, 1]);
  })();

  function frame(t) {
    t = ((t % DUR) + DUR) % DUR;
    const c = cam(t);
    return {
      t, loop: DUR, cam: c, fog: 1.5, wind: 0.35, grain: 0.014,
      dog: DOGM, cabin: CABM, lake: true, aur: 1, lampK: 2.2, ripple: 0.25,
      sel: { cull: true, d: [70, 200, 650], fade: 30 },
      shadow: { c: [-34, 4, -250], size: 80 },
      snow: { c: [C.pos[0] - 2, C.pos[1] + 2, C.pos[2] - 20], s: [44, 26, 42], k: 1 },
      tune: { expo: 1.0, curve: 0.35, sat: 1.05, bloom: 0.05, rays: 0 },
    };
  }

  const PLAN = { DUR, frame, cam, C, DOGM, CABM, sm, clamp, lerp, CUE: {} };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
