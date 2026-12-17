// Le plan du clip « Why did PS1 games look like THIS? » : durée, caméra, étapes, textes.
// 80 BPM, une mesure (3 s) par limite réparée : chaque balayage se termine sur le temps fort.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const BPM = 80, BAR = 3, DUR = 27;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };

  // les 6 limites de la PlayStation (1994), dans l'ordre où le clip les répare, puis la lumière moderne
  const FLAGS = ['snap', 'affine', 'nozb', 'dither', 'lowres', 'lotex'];
  const FIXES = [
    { k: 1, flag: 'snap', name: 'NO DECIMALS', line: 'Every corner snaps to a whole pixel.' },
    { k: 2, flag: 'affine', name: 'NO PERSPECTIVE', line: 'Textures ignore depth, so they warp.' },
    { k: 3, flag: 'nozb', name: 'NO DEPTH BUFFER', line: 'It guesses what\u2019s in front.' },
    { k: 4, flag: 'dither', name: '15-BIT COLOR', line: '32 shades per color, then dithering.' },
    { k: 5, flag: 'lowres', name: '320 \u00d7 240', line: 'Your phone has 27\u00d7 more pixels.' },
    { k: 6, flag: 'lotex', name: '1 MB OF VIDEO RAM', line: 'Screen AND textures had to fit.' },
  ];
  const WIPE = 0.8; // durée d'un balayage
  const T_OF = (k) => BAR * k; // fin du balayage de la limite k (3, 6, … 18 s)
  const LIGHT0 = 19.9, LIGHT1 = 21.0; // la lumière moderne arrive (cercle depuis le soleil)
  const SAME = 22.7; // « Same triangles. 30 years apart. »
  const BACK0 = 26.1, BACK1 = 26.7; // retour à la PS1 (raccord de boucle)

  const flagsFor = (n) => { const f = {}; FLAGS.forEach((k, i) => { f[k] = i >= n; }); return f; };
  const MODERN = { modern: true };
  // état du rendu à l'instant t : { A, B, wipe, mode, glow, fixed (nombre de limites réparées, continu) }
  function state(t) {
    t = ((t % DUR) + DUR) % DUR;
    if (t >= BACK0) {
      if (t < BACK1) { const u = sm((t - BACK0) / (BACK1 - BACK0)); return { A: MODERN, B: flagsFor(0), wipe: u, mode: 2, glow: Math.sin(Math.PI * u), fixed: 0, phase: 'back' }; }
      return { A: flagsFor(0), wipe: 0, fixed: 0, phase: 'hook' };
    }
    if (t >= LIGHT0) {
      if (t < LIGHT1) { const u = (t - LIGHT0) / (LIGHT1 - LIGHT0); return { A: flagsFor(6), B: MODERN, wipe: sm(u), mode: 1, glow: Math.sin(Math.PI * clamp(u * 1.1)) ** 0.6, fixed: 6, phase: 'light' }; }
      return { A: MODERN, wipe: 0, fixed: 6, phase: 'final' };
    }
    for (let k = 1; k <= 6; k++) {
      const t1 = T_OF(k), t0 = t1 - WIPE;
      if (t < t0) return { A: flagsFor(k - 1), wipe: 0, fixed: k - 1, phase: k === 1 ? 'hook' : 'hold' };
      if (t < t1) { const u = (t - t0) / WIPE; return { A: flagsFor(k - 1), B: flagsFor(k), wipe: sm(u), mode: 0, glow: Math.sin(Math.PI * clamp(u)) ** 0.5, fixed: k - 1 + sm(u), phase: 'fix', k }; }
    }
    return { A: flagsFor(6), wipe: 0, fixed: 6, phase: 'hold' };
  }

  // la caméra : une petite boucle fermée en DUR secondes (mouvement constant : c'est lui qui fait trembler la PS1)
  function cam(t) {
    const a = (t / DUR) * Math.PI * 2;
    // plus un léger balancement « à la main » (20 et 27 allers-retours par boucle)
    const hx = 0.05 * Math.sin(a * 20) + 0.03 * Math.sin(a * 27 + 1), hy = 0.035 * Math.sin(a * 23 + 2);
    return {
      pos: [-0.15 + 1.05 * Math.sin(a) + hx, 1.5 + 0.14 * Math.sin(2 * a + 0.4) + hy, 7.3 - 0.75 * Math.cos(a)],
      target: [0.05 + 0.35 * Math.sin(a + 0.6) + hx * 2, 2.55 + 0.1 * Math.sin(a * 2) + hy * 2, -12],
      fov: (58 * Math.PI) / 180,
    };
  }

  // repères pour le son et le montage
  const CUE = { hook: 0 };
  FIXES.forEach((F) => { CUE['fix' + F.k] = T_OF(F.k); });
  Object.assign(CUE, { light: LIGHT0, lit: LIGHT1, same: SAME, back: BACK0 });

  const PLAN = { BPM, BAR, DUR, FIXES, FLAGS, WIPE, T_OF, LIGHT0, LIGHT1, SAME, BACK0, BACK1, state, cam, CUE, sm, clamp, flagsFor };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
