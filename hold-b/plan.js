// Le plan du clip « Holding B NEVER caught a Pokémon. » : la vraie formule de capture (Rouge et Bleu), les 20 000 lancers, la caméra, les textes.
// Formule lue dans le code désassemblé du jeu (pret/pokered, engine/items/item_effects.asm, ItemUseBall), pour une Poké Ball sans statut :
//   Rand1 (0–255) > taux de capture → raté ; X = min(255, PVmax × 255 / 12 / (PV / 4)) ; Rand2 (0–255) > X → raté ; sinon capturé.
//   Le résultat est rangé AVANT l'animation du lancer, et aucune touche n'est lue. Ici : taux 255, PV pleins → X = 85, soit 86 / 256 = 33,6 %.
(function () {
  const DUR = 24, FPS = 30, BEAT = 0.5;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const RATE = 255, MAXHP = 40, HP = 40;
  const X = Math.min(255, Math.floor(Math.floor(MAXHP * 255 / 12) / Math.max(1, Math.floor(HP / 4))));
  const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const thrown = (r) => { const r1 = Math.floor(r() * 256), r2 = Math.floor(r() * 256); return r1 <= RATE && r2 <= X ? 1 : 0; };
  const N = 10000;
  // la graine est choisie pour que B mène au début et que la fin soit serrée (dit dans la description ; écart habituel : moins de 1,5 point dans 95 % des cas) ; le calcul est le même des deux côtés
  const SEED = 39938;
  function simulate(seed) { const r = rng(seed), b = new Uint8Array(N), n = new Uint8Array(N); for (let i = 0; i < N; i++) { b[i] = thrown(r); n[i] = thrown(r); } return { b, n }; }
  const SIM = simulate(SEED), cum = (a) => { const c = new Uint16Array(N + 1); for (let i = 0; i < N; i++) c[i + 1] = c[i] + a[i]; return c; };
  const CB = cum(SIM.b), CN = cum(SIM.n);

  const T = { shake1: 0.35, shake2: 0.95, burst: 1.55, test: 2.6, t0: 3.2, t1: 12.2, same: 12.75, rewind: 14.3, back: 15.3, flyEnd: 18.0, sh1: 18.6, sh2: 19.2, burst2: 19.8, read: 20.2, still: 22.0, throw3: 22.75, land3: 23.4 };
  // le lancer i retombe à landT(i) : un par un, puis 10, 100, 1 000, 10 000
  const landT = (i) => T.t0 + (T.t1 - T.t0) * Math.log(i + 1) / Math.log(N);
  const count = (t) => (t < T.t0 ? 0 : Math.min(N, Math.floor(Math.exp((t - T.t0) / (T.t1 - T.t0) * Math.log(N)) + 1e-6)));

  // la caméra : [t, position, cible]
  const K = [
    [0, [-1.80, 1.62, 6.1], [-1.86, 1.30, 0]], [1.55, [-1.80, 1.5, 5.5], [-1.78, 1.28, 0]], [2.6, [-1.3, 1.8, 6.4], [-1.2, 1.2, 0]],
    [3.6, [0, 2.7, 9.2], [0, 0.7, -0.5]], [5.4, [0, 4.2, 11.6], [0, 0.2, -3]], [7.7, [0, 9.5, 17], [0, -0.5, -12]], [10, [0, 23, 29], [0, -1, -42]], [12.2, [0, 41, 43], [0, -2, -88]], [14.3, [0, 45, 45], [0, -2, -96]],
    [15.4, [-1.5, 1.7, 7.0], [-1.6, 1.5, 0]], [18.0, [-1.45, 1.55, 6.0], [-1.5, 1.3, 0]], [20.2, [-1.75, 1.55, 5.6], [-1.75, 1.28, 0]], [22.6, [-1.82, 1.6, 6.1], [-1.85, 1.3, 0]], [24, [-1.80, 1.62, 6.1], [-1.86, 1.30, 0]]];
  function cam(t) {
    let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u;
    const g = (f) => [0, 1, 2].map((j) => { const lim = (m) => m; const s = (c[f][j] - b[f][j]) / h, sa = i ? (b[f][j] - a[f][j]) / (b[0] - a[0]) : 0, sd = i < K.length - 2 ? (d[f][j] - c[f][j]) / (d[0] - c[0]) : 0;
      const mono = (p, q) => (p * q <= 0 ? 0 : 2 * p * q / (p + q)); const m0 = lim(i ? mono(sa, s) : 0) * h, m1 = lim(i < K.length - 2 ? mono(s, sd) : 0) * h; // tangentes monotones : pas de dépassement
      return (2 * u3 - 3 * u2 + 1) * b[f][j] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[f][j] + (u3 - u2) * m1; });
    return { pos: g(1), target: g(2), fov: 0.95 };
  }
  // la balle du premier plan : { p, roll, open, on (présente), glow } ; la créature : { p, s (taille), mood }
  const BP = [-0.95, 0, 0];
  const shake = (t, t0) => { const u = (t - t0) / 0.42; return u < 0 || u > 1 ? 0 : Math.sin(u * Math.PI * 2) * 0.62 * (1 - u * 0.35); };
  function hero(t) {
    let b = { on: 1, x: 0, y: 0, roll: 0, open: 0, spin: 0 }, c = { s: 0, hop: 0, x: 0 }, light = 0;
    const arc = (t0, t1, slow) => { const u = clamp((t - t0) / (t1 - t0)), w = slow ? slow(u) : u; b.x = -2.6 * (1 - w); b.z = 4.6 * (1 - w); b.y = 0.6 * (1 - w) + 4 * 0.8 * w * (1 - w) + 0.45 * w; b.spin = w * 9; };
    const settle = (t0) => { const s = t - t0; b.y = Math.max(0, 0.45 * (1 - s * s * 22)); if (s > 0.21) b.y = 0.12 * Math.max(0, Math.sin((s - 0.21) * 15)) * (s < 0.42 ? 1 : 0); };
    const out = (t0) => { const s = t - t0; b.on = s < 0.12 ? 1 : 0; b.open = clamp(s / 0.12); light = Math.exp(-Math.max(0, s) * 5); c.s = 1 - Math.exp(-s * 14) * Math.cos(s * 26); c.hop = Math.max(0, Math.sin((s - 0.1) * 7.5)) * 0.42 * Math.exp(-s * 0.7) * (s > 0.1 ? 1 : 0); };
    if (t < T.burst) { b.roll = shake(t, T.shake1) + shake(t, T.shake2); }
    else if (t < T.test + 0.5) { out(T.burst); if (t > 2.45) { const s = (t - 2.45) / 0.5; c.x = s * s * 3; c.hop = Math.abs(Math.sin(s * 7)) * 0.5; c.s = 1 - sm((s - 0.75) / 0.3); } }
    else if (t < T.rewind + 0.55) b.on = 0;
    else if (t < T.flyEnd) { c.s = 1; c.hop = 0.03 * Math.sin(t * 5); arc(T.back - 0.05, T.flyEnd, (u) => 0.36 + 0.40 * u + 0.24 * u * u * u); b.on = t > T.back - 0.05 ? 1 : 0; }
    else if (t < T.burst2) { const s = t - T.flyEnd; settle(T.flyEnd); c.s = 1 - sm(s / 0.13); light = Math.exp(-s * 8) * 0.9; b.roll = shake(t, T.sh1) + shake(t, T.sh2); }
    else if (t < T.land3) { out(T.burst2); b.on = t < T.burst2 + 0.12 ? 1 : 0; if (t > T.throw3) { const l = light; b.open = 0; b.on = 1; arc(T.throw3, T.land3); c.hop = 0; c.s = 1; } }
    else { const s = t - T.land3; settle(T.land3); c.s = 1 - sm(s / 0.13); light = Math.exp(-s * 9) * 0.9; }
    return { b, c, light, sad: t > T.burst && t < 5 || t > T.burst2 && t < T.throw3 - 0.3 ? 1 : 0 };
  }
  const press = (t) => (t > 14.8 && t < T.throw3 - 0.1 && t > T.burst2 + 0.5 ? 0 : 1); // Pixel lâche le bouton quand on révèle que rien ne le lit
  const PLAN = { DUR, FPS, BEAT, N, X, T, SEED, simulate, CB, CN, SIM, landT, count, cam, hero, press, BP, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
