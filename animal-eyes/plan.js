// Le plan du clip « Your dog sees this game like THIS. » : la course de Pixel, la balle, le vol de la caméra, les yeux empruntés et leurs transitions.
// Un seul plan, sans coupe : la caméra suit Pixel, monte avec l'aigle, plonge dans les fleurs, se couche dans l'herbe la nuit, puis repart avec Pixel.
// 120 BPM : une pièce tous les demi-temps de course (2,5 m), un tronc à sauter toutes les 2 s. Lu par la page (window.PLAN) et la bande-son (require).
(function () {
  const DUR = 24, FPS = 30, V = 5;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  // les moments : chaque œil s'ouvre à son temps
  const T = { sweep: 1.3, dog: 2.15, lost: 3.75, found: 4.6, eagle: 5.5, zoom: 7.35, sharp: 8.5, bee: 10.0, guide: 11.6, night: 13.3, heat: 14.5, shrimp: 17.5, truth: 19.5, human: 22.0, split: 23.0 };
  const SWAP = 6.6; // la caméra est haut dans le ciel : Pixel repart de plus loin, pour arriver en x = 0 à la dernière image (boucle)
  const dogX = (t) => V * (t < SWAP ? t : t - DUR);
  const JUMP = 0.72; // un tronc à x = 5, 15, 25… : le saut est centré dessus
  function dog(t) {
    const x = dogX(t), c = Math.round((x - 5) / 10) * 10 + 5, u = (x - c) / V / JUMP + 0.5;
    const air = u > 0 && u < 1, y = air ? 4 * 1.25 * u * (1 - u) : 0, since = u >= 1 ? (u - 1) * JUMP : 9;
    return { x, y, air, vy: air ? 1 - 2 * u : 0, stride: x * 1.35, squash: air ? 0 : Math.exp(-since * 9) * Math.cos(since * 24) * 0.2 };
  }
  // la balle rouge rebondit devant lui, un rebond par temps
  const hop = (t, h) => { const u = ((t * 2) % 1 + 1) % 1; return 4 * h * u * (1 - u); };
  function ball(t) { return { x: dogX(t) + 2.7 + 0.25 * Math.sin(t * Math.PI / 2), y: hop(t, 0.85), z: -0.25 + 0.35 * Math.sin(t * Math.PI / 3) }; }
  // la deuxième balle, orange, n'est là que pour l'épreuve de la crevette-mante
  function ball2(t) { const a = sm((t - 17.6) / 1.1), b = sm((t - 22.35) / 0.7); return { on: t > 17.6 && t < 23.05, x: dogX(t) + 2.75 + 0.25 * Math.sin(t * Math.PI / 2) + 5 * b, y: hop(t + 0.25, 0.85), z: 0.95 + 0.2 * Math.sin(t * 2) + (1 - a) * 7 + b * 7 }; }
  const RAB = [-37, -1.7], FLOWERS = [-43.3, -3.3], LANE = [[-41.2, -4.2], [-36.4, -1.2]];
  const RABBITS = [{ x: RAB[0], z: RAB[1], s: 1, ry: 2.6, go: 16.35 }, { x: RAB[0] + 0.02, z: RAB[1] - 0.66, s: 0.62, ry: 3.4, go: 16.2 }, { x: RAB[0] - 0.38, z: RAB[1] + 0.56, s: 0.56, ry: 2.2, go: 16.28 }];
  function rabbit(r, t) { // ils broutent, puis filent quand Pixel arrive
    const s = Math.max(0, t - r.go), n = s / 0.36, u = n % 1; if (t < SWAP) return { x: r.x, y: 0, z: r.z, ry: r.ry, ear: 0, nod: 0 };
    return { x: r.x + 2.7 * s, z: r.z - 1.35 * s, y: s ? 4 * 0.42 * u * (1 - u) : 0, ry: s ? lerp(r.ry, 0.46, sm(s / 0.2)) : r.ry, ear: s ? -0.5 : 0.12 * Math.max(0, Math.sin(t * 5 + r.x * 7)) , nod: s ? 0 : 0.10 * sm(Math.sin(t * 1.7 + r.z * 5)) };
  }

  // la caméra : [t, position, cible, champ] ; « d » = relatif à Pixel
  const D = (t, p, q, f) => { const x = dogX(t); return [t, [x + p[0], p[1], p[2]], [x + q[0], q[1], q[2]], f]; };
  const K0 = [[-4.3, 2.0, 4.3], [2.5, 1.45, -0.6], 1.02];
  const K = [
    D(0, ...K0), D(2.0, [-4.2, 1.8, 4.0], [2.5, 1.35, -0.5], 1.0), D(3.6, [-3.2, 1.35, 3.6], [2.3, 1.15, -0.4], 0.97), D(5.2, [-3.0, 1.35, 3.7], [2.1, 1.2, -0.4], 0.98),
    [6.1, [8, 26, 6], [62, 6, -6], 1.0], [7.2, [-128, 116, 14], [-6, 6, -6], 0.98], [7.9, [-133, 114, 13], [-33, 0.8, -1.9], 0.30], [8.7, [-134, 113, 12], [RAB[0], 0.32, RAB[1]], 0.030], [9.7, [-133, 111, 10], [RAB[0], 0.32, RAB[1]], 0.026],
    [10.65, [-47.6, 2.1, -4.7], [-43.3, 0.45, -3.3], 0.95], [11.5, [-45.2, 1.28, -4.1], [-43.0, 0.45, -3.25], 0.90], [12.5, [-44.2, 1.12, -3.7], [-42.0, 0.45, -3.0], 0.88], [13.4, [-42.3, 1.05, -4.1], [-38.2, 0.42, -2.1], 0.85],
    [15.2, [-40.3, 0.68, -3.75], [-37.05, 0.42, -1.72], 0.86], [16.4, [-40.1, 0.78, -3.75], [-36.4, 0.62, -0.95], 0.92], [17.0, [-39.9, 1.0, -3.6], [-34.9, 1.15, -0.25], 1.0], [17.6, [-37.6, 1.4, -2.7], [-30.6, 1.05, -0.05], 0.98],
    D(18.5, [-4.4, 1.7, -1.6], [3.0, 1.1, 0.2], 0.95), D(19.7, [-3.4, 1.7, 1.9], [2.7, 0.95, 0.2], 0.92), D(21.6, [-2.6, 1.6, 2.9], [2.5, 0.85, 0.1], 0.88), D(22.7, [-3.8, 1.85, 3.8], [2.5, 1.3, -0.4], 0.98), D(24, ...K0)];
  function cam(t) {
    let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u;
    const H = (A, B, C, D0, end) => { const s = (C - B) / h, sa = i ? (B - A) / (b[0] - a[0]) : end, sd = i < K.length - 2 ? (D0 - C) / (d[0] - c[0]) : end, mono = (p, q) => (p * q <= 0 ? 0 : 2 * p * q / (p + q));
      const m0 = (i ? mono(sa, s) : end) * h, m1 = (i < K.length - 2 ? mono(s, sd) : end) * h; return (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * C + (u3 - u2) * m1; };
    const g = (f) => [0, 1, 2].map((j) => H(a[f][j], b[f][j], c[f][j], d[f][j], j ? 0 : V));
    const pos = g(1), target = g(2), fov = Math.exp(H(Math.log(a[3]), Math.log(b[3]), Math.log(c[3]), Math.log(d[3]), 0));
    const bz = sm((t - 10.4) / 0.4) * (1 - sm((t - 13.2) / 0.5)); // le vol de l'abeille tremble
    pos[1] += bz * 0.035 * Math.sin(t * 11); pos[2] += bz * 0.05 * Math.sin(t * 7.3);
    return { pos, target, fov };
  }

  // les yeux : 0 toi, 1 chien, 2 aigle, 3 abeille, 4 nuit noire, 5 chaleur (serpent), 6 couleurs promises, 7 crevette-mante
  // la forme de la transition : 1 ligne, 2 pupille ronde, 3 facettes, 4 fondu, 5 fente, 6 douze bandes, 7 œil humain
  const VIEWS = [[T.dog, 1, 0, 0], [T.eagle, 2, 2, 0.55], [T.bee, 3, 3, 0.65], [T.night, 4, 4, 0.55], [T.heat, 5, 5, 0.6], [T.shrimp, 6, 6, 0.8], [T.truth, 7, 6, 0.55], [T.human, 0, 7, 0.55]]; // [début, œil, forme, durée]
  const divider = (t) => (t < T.dog ? lerp(0.5, -0.03, sm((t - T.sweep) / (T.dog - T.sweep))) : t > T.split ? lerp(1.03, 0.5, sm((t - T.split) / (DUR - T.split - 0.05))) : -1);
  function view(t) {
    if (t < T.dog) return { a: 0, b: 1, shape: 1, k: divider(t) };
    if (t > T.split) return { a: 0, b: 1, shape: 1, k: divider(t) };
    let i = 0; while (i < VIEWS.length - 1 && t >= VIEWS[i + 1][0]) i++;
    const [t0, b, shape, d] = VIEWS[i], k = d ? (t - t0) / d : 1;
    return k < 1 ? { a: VIEWS[i - 1][1], b, shape, k } : { a: b, b, shape: 0, k: 1 };
  }
  const youBlur = (t) => sm((t - T.zoom) / 0.6) * (1 - sm((t - T.sharp) / 0.12)); // ce que tu verrais, avant la netteté de l'aigle
  const PLAN = { DUR, FPS, V, T, SWAP, RAB, FLOWERS, LANE, RABBITS, dogX, dog, ball, ball2, rabbit, cam, view, divider, youBlur, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
