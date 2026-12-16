// Le plan du clip « How a game draws ONE frame » : durée, caméra, couches, textes.
// 120 BPM, une mesure (2 s) par couche : chaque balayage se termine sur un temps fort.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const BPM = 120, BAR = 2, DUR = 24;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };

  // les 10 couches, dans l'ordre où le moteur les calcule
  const LAYERS = [
    { k: 1, name: 'TRIANGLES', line: 'Everything is made of triangles.' },
    { k: 2, name: 'DEPTH', line: 'How far away is each pixel?' },
    { k: 3, name: 'NORMALS', line: 'Which way each surface faces.' },
    { k: 4, name: 'COLOR', line: 'Pure paint. No light yet.' },
    { k: 5, name: 'SUNLIGHT', line: 'Facing the sun = brighter.' },
    { k: 6, name: 'SHADOWS', line: 'Drawn again… from the sun.' },
    { k: 7, name: 'SKY LIGHT', line: 'The sky fills the shadows.' },
    { k: 8, name: 'REFLECTIONS', line: 'The world, redrawn upside down.' },
    { k: 9, name: 'FOG + LIGHT RAYS', line: 'The air catches the light.' },
    { k: 10, name: 'GLOW + COLOR', line: 'Bright spots bleed. Film look.' },
  ];
  // la couche k (2 à 10) se pose en balayant de haut en bas, de 2k − 0,5 s à 2k s
  const SWEEP = 0.5;
  const T_OF = (k) => 2 * k; // fin du balayage de la couche k
  const UP_SPEED = 0.48; // le balayage qui remonte (fin → début, à travers la boucle) : 0,48 écran par seconde
  const UP_START = DUR - 1; // 23 s : le fil de fer remonte depuis le bas
  const SPLIT = 1 - UP_SPEED * (DUR - UP_START); // 0,52 : la position de la ligne à l'instant 0
  const T1 = SPLIT / UP_SPEED; // 1,08 s : le fil de fer couvre toute l'image

  function state(t) {
    t = ((t % DUR) + DUR) % DUR;
    // la remontée : en bas le fil de fer (1), en haut l'image finale (10)
    if (t >= UP_START) return { stageA: 1, stageB: 10, wipe: 1 - UP_SPEED * (t - UP_START), scanA: 1, layer: 10, phase: 'up' };
    if (t < T1) return { stageA: 1, stageB: 10, wipe: SPLIT - UP_SPEED * t, scanA: 1, layer: 1, phase: 'up' };
    for (let k = 2; k <= 10; k++) {
      const t1 = T_OF(k), t0 = t1 - SWEEP;
      if (t < t0) return { stageA: k - 1, stageB: k - 1, wipe: 0, scanA: 0, layer: k - 1, phase: 'hold' };
      if (t < t1) { const u = (t - t0) / SWEEP; return { stageA: k - 1, stageB: k, wipe: sm(u) * 1.0, scanA: Math.sin(Math.PI * clamp(u * 1.0)) ** 0.5, layer: k, phase: 'sweep' }; }
    }
    return { stageA: 10, stageB: 10, wipe: 0, scanA: 0, layer: 10, phase: 'final' };
  }

  // la caméra fait une petite boucle fermée en DUR secondes (la vidéo boucle sans raccord)
  function cam(t) {
    const a = (t / DUR) * Math.PI * 2;
    const H = (typeof window !== 'undefined' && window.SCENE) ? window.SCENE.terrainH : () => 0;
    const x = 2.4 + 0.75 * Math.sin(a), z = 27 - 1.1 * Math.cos(a);
    const y = H(x, z) + 2.6 + 0.12 * Math.sin(a * 2 + 0.6);
    return { pos: [x, y, z], target: [1.8 + 0.45 * Math.sin(a + 0.4), 3.2, -60], fov: (50 * Math.PI) / 180 };
  }

  // repères pour le son et le montage
  const CUE = { hook: 0, triangles: T1 };
  LAYERS.forEach((L) => { if (L.k > 1) CUE['layer' + L.k] = T_OF(L.k); });
  CUE.finalText = 20.6; CUE.sixty = 21.7; CUE.up = UP_START;

  const PLAN = { BPM, BAR, DUR, LAYERS, SWEEP, T_OF, T1, SPLIT, UP_START, state, cam, CUE, sm, clamp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
