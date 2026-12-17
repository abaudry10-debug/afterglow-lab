// Le plan du clip « Every game ocean starts FLAT. » : durée, étapes, caméra, barque, phare.
// 96 BPM, une mesure (2,5 s) par technique : chaque technique s'allume sur le temps fort de sa mesure.
// La fin (toutes les techniques) est aussi le début : la vidéo boucle sans raccord.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const WV = typeof window !== 'undefined' ? window.WAVES : require('./waves.js');
  const DUR = WV.DUR, BPM = 96, BAR = 2.5;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const ease = (v) => { v = clamp(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };

  // les 7 techniques, dans l'ordre où le clip les allume
  const STEPS = [
    { k: 1, name: '1 MILLION TRIANGLES', line: 'A flat grid. Every corner can move.' },
    { k: 2, name: 'ONE WAVE', line: 'Each corner bobs up and down.' },
    { k: 3, name: '40 WAVES', line: 'Big swells + tiny ripples, added up.' },
    { k: 4, name: 'SHARP CRESTS', line: 'Each corner rolls in a little circle.' },
    { k: 5, name: 'FRESNEL', line: 'Far away: a mirror. Up close: deep.' },
    { k: 6, name: 'LIGHT INSIDE', line: 'The sun shines through thin crests.' },
    { k: 7, name: 'FOAM', line: 'Where the water squeezes: white.' },
  ];
  const S0 = (k) => BAR * k; // début de la technique k (2,5 … 17,5 s)
  const MORPH = 1.2; // durée de l'allumage d'une technique
  const DRAIN0 = 1.45, DRAIN1 = 2.45; // l'océan se vide (accroche → feuille plate)
  const END = S0(8); // 20 s : tout est allumé, la fin
  const LINE1 = 20.25, LINE2 = 21.9; // « Not a single drop of water. » puis « Just math. »
  const BACK = 24.2; // l'accroche revient (raccord de boucle)

  const FULL = { amp1: 1, ampN: 1, chop: 1, fres: 1, sss: 1, foam: 1, wire: 0, detail: 1 };
  const on = (t, k) => ease((t - S0(k) - 0.05) / MORPH); // 0 → 1 pendant l'allumage de la technique k
  // l'état du rendu à l'instant t : { w (réglages de l'océan), step (technique en cours, continue), phase }
  function state(t) {
    t = ((t % DUR) + DUR) % DUR;
    if (t < DRAIN0) return { w: { ...FULL }, step: 7, phase: 'hook' };
    if (t < S0(1)) { // tout s'éteint d'un coup : la mer s'aplatit
      const u = ease((t - DRAIN0) / (DRAIN1 - DRAIN0)), v = 1 - u;
      return { w: { amp1: v, ampN: v, chop: v, fres: v, sss: v, foam: v, wire: sm((t - DRAIN1 + 0.45) / 0.4), detail: v }, step: 7 * v, phase: 'drain', drain: u };
    }
    if (t >= END) return { w: { ...FULL }, step: 7, phase: 'final' };
    const w = {
      amp1: 2.2 * on(t, 2) - 1.2 * on(t, 3),
      ampN: on(t, 3), detail: on(t, 3),
      chop: on(t, 4), fres: on(t, 5), sss: on(t, 6), foam: on(t, 7),
      wire: 1 - 0.6 * on(t, 3) - 0.25 * on(t, 4) - 0.15 * on(t, 5),
    };
    let step = ease((t - S0(1) - 0.05) / 0.6); for (let k = 2; k <= 7; k++) step += on(t, k);
    return { w, step, phase: 'step', k: Math.min(7, Math.floor(t / BAR)) };
  }

  // la caméra : des points de passage, reliés en boucle fermée (Catmull-Rom périodique)
  // [t, position, cible] ; t = 0 et t = DUR sont le même point
  const KEYS = [
    [0.0, [2.6, 2.3, 8.2], [-0.6, 1.6, -60]],
    [2.2, [1.1, 3.3, 13.0], [0.4, 0.9, -60]],
    [4.6, [0.2, 7.2, 17.5], [0.6, -1.5, -40]],
    [8.0, [-0.4, 5.6, 16.0], [0.9, -0.4, -50]],
    [11.5, [0.6, 3.9, 14.2], [0.6, 0.6, -60]],
    [15.0, [1.9, 2.9, 11.0], [-0.2, 1.3, -60]],
    [19.0, [3.0, 2.25, 8.0], [-0.3, 1.6, -60]],
    [22.5, [2.2, 2.4, 8.6], [-0.9, 1.6, -60]],
  ];
  function crKey(t) {
    const n = KEYS.length, T = (i) => KEYS[((i % n) + n) % n][0] + DUR * Math.floor(i / n);
    let i = 0; while (i < n - 1 && t >= KEYS[i + 1][0]) i++;
    const t0 = T(i), t1 = T(i + 1), u = (t - t0) / (t1 - t0);
    const g = (j, f) => KEYS[((j % n) + n) % n][f];
    const tm = T(i - 1), tp = T(i + 2);
    // Catmull-Rom non uniforme (tangentes selon les durées) : pas d'à-coup aux points de passage
    const lerp = (f) => [0, 1, 2].map((c) => {
      const p0 = g(i - 1, f)[c], p1 = g(i, f)[c], p2 = g(i + 1, f)[c], p3 = g(i + 2, f)[c];
      const m1 = ((p2 - p1) / (t1 - t0) + (p1 - p0) / (t0 - tm)) * 0.5 * (t1 - t0);
      const m2 = ((p3 - p2) / (tp - t1) + (p2 - p1) / (t1 - t0)) * 0.5 * (t1 - t0);
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
    });
    return { pos: lerp(1), target: lerp(2) };
  }
  function cam(t) {
    t = ((t % DUR) + DUR) % DUR;
    const k = crKey(t);
    // la caméra flotte un peu avec la houle (comme si on était sur une autre barque)
    const s = state(t).w;
    const h = WV.height(k.pos[0], k.pos[2], t, s.amp1, s.ampN, 12);
    k.pos[1] += h.y * 0.45; k.target[1] += h.y * 0.25;
    return { pos: k.pos, target: k.target, fov: 0.95 };
  }

  // la barque flotte sur les mêmes vagues (seulement celles plus longues qu'elle)
  function boatMatrix(t, amp1, ampN) {
    const B = (typeof window !== 'undefined' ? window.SCENE : { BOAT: { x: 2.4, z: 0, yaw: 0.62 } }).BOAT, L = 1.6, Wd = 0.6;
    const yaw = B.yaw + 0.07 * Math.sin((2 * Math.PI * t) / DUR + 0.5); // la barque tourne un peu sur elle-même
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = [-sy, 0, -cy], side = [cy, 0, -sy];
    const h = (dx, dz) => WV.height(B.x + dx, B.z + dz, t, amp1, ampN, 3.5).y;
    const yc = h(0, 0), yf = h(fwd[0] * L, fwd[2] * L), yb = h(-fwd[0] * L, -fwd[2] * L), yr = h(side[0] * Wd, side[2] * Wd), yl = h(-side[0] * Wd, -side[2] * Wd);
    const y = (yc * 2 + yf + yb + yr + yl) / 6;
    const pitch = Math.atan2(yf - yb, 2 * L) * 0.8, roll = Math.atan2(yr - yl, 2 * Wd) * 0.6;
    const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    // axe local z : vers l'arrière de la barque (la proue du maillage est en -z)
    const Z = norm([-fwd[0] * Math.cos(pitch), -Math.sin(pitch), -fwd[2] * Math.cos(pitch)]);
    let X = norm([side[0], Math.sin(roll), side[2]]);
    const Y = norm(cross(Z, X)); X = norm(cross(Y, Z));
    return new Float32Array([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, B.x, y - 0.12, B.z, 1]);
  }

  // le phare : un tour complet par boucle ; le pinceau passe sur la caméra au début de la fin (20,5 s)
  const BEAM_HIT = 20.5, BEAM_A = 1.373;
  const beam = (t) => BEAM_A + (2 * Math.PI * (t - BEAM_HIT)) / DUR;

  // repères pour le son et le montage
  const CUE = { hook: 0, drain: DRAIN0, flat: DRAIN1 };
  STEPS.forEach((S) => { CUE['step' + S.k] = S0(S.k); });
  Object.assign(CUE, { final: END, line1: LINE1, line2: LINE2, back: BACK });

  const PLAN = { DUR, BPM, BAR, STEPS, S0, MORPH, DRAIN0, DRAIN1, END, LINE1, LINE2, BACK, FULL, state, cam, boatMatrix, beam, CUE, sm, clamp, ease };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
