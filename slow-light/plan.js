// Le plan du clip « What if light was SLOW? » : la vitesse de la lumière (12 m/s), l'histoire de la lampe et du soleil, Pixel, la caméra.
// 120 BPM. Tout ce qui est éclairé l'est avec le retard distance / C. Lu par la page (window.PLAN) et la bande-son (require).
(function () {
  const DUR = 24, FPS = 30, C = 12;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const T = { on: -0.25, crawl: 2.5, off: 5.0, r1: 6.0, r2: 6.5, r3: 7.0, on2: 8.5, mirror: 9.0, jump1: 9.75, jump2: 11.25, dawn: 14.6, pan: 12.5, run: 13.0, warp: 15.0, flash: 19.4, sun: 19.5, old: 20.75, dark: 22.25, relight: 23.75 };
  const FLOOR = 1.2, LAMP = [0, 5.0, -2.6], BTN = [0, FLOOR, -0.4], LANE = 3.2, MIRROR = -7.6, SPOT = -1.6; // la lampe, le bouton, l'axe de la digue, le miroir, la place de Pixel devant lui
  const LAG = 2 * (SPOT - MIRROR) / C; // aller-retour jusqu'au miroir : 1 seconde
  const WARM = [1.0, 0.60, 0.26];
  // la lampe : [allumée à, éteinte à, couleur]
  const SEG = [[T.on, T.off, WARM], [T.r1, T.r1 + 0.20, [1.7, 0.10, 0.16]], [T.r2, T.r2 + 0.20, [0.10, 1.35, 0.40]], [T.r3, T.r3 + 0.20, [0.16, 0.42, 2.2]], [T.on2, 17, WARM], [T.relight, 99, WARM]];
  const CLICKS = [T.on, T.off, T.r1, T.r2, T.r3, T.on2, T.relight];
  const SUN = (() => { const v = [0.86, 0.36, -0.36], l = Math.hypot(...v); return v.map((x) => x / l); })();
  // la course : part de lumière atteinte (β), et le chemin parcouru
  const beta = (t) => { if (t < T.run + 0.35 || t > T.flash + 0.1) return 0; const K = [[13.35, 0], [14.6, 0.34], [15.6, 0.50], [16.8, 0.72], [18.0, 0.90], [19.0, 0.97], [19.6, 0.985]]; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); };
  const RX = []; { let x = SPOT; for (let i = 0; i <= 24 * 240; i++) { RX.push(x); x += beta(i / 240) * C / 240; } }
  const runX = (t) => RX[Math.min(RX.length - 1, Math.max(0, Math.round(t * 240)))];
  const warp = (t) => beta(t) * sm((t - 14.0) / 1.2); // la vue relativiste, installée en douceur
  const SEAT = [6.0, 1.3]; // face au soleil, sur la digue
  function dog(t) {
    if (t > T.flash && t < 23.05) { const u = sm((t - 22.45) / 0.6), rn = u > 0 && u < 1 ? 1 : 0, sx = lerp(SEAT[0], BTN[0], u), dn = t - T.dark; return { x: sx, y: FLOOR + 0.2 * sm(u * 4 - 3), z: lerp(SEAT[1], BTN[2], u), ry: rn ? lerp(0.4, 2.72, sm(u * 6)) - 1.57 * sm(u * 5 - 4) : u >= 1 ? 1.15 : 0.4, air: 0, vy: 0, stride: sx * 0.75, run: rn, tail: 1, squash: dn > 0 && !rn ? 0.10 * Math.exp(-dn * 8) : 0, press: 0, sit: 0 }; }
    let x = BTN[0], z = BTN[2], y = FLOOR + 0.20, ry = 1.15, air = 0, vy = 0, run = 0, tail = 1, sit = 0;
    const arc = (t0, d, h) => { const u = (t - t0) / d; if (u > 0 && u < 1) { y += 4 * h * u * (1 - u); air = 1; vy = 1 - 2 * u; } };
    if (t < 8.75 || t > T.flash) { for (const c of CLICKS) arc(c - 0.42, 0.42, c === T.r2 || c === T.r3 ? 0.55 : 0.85); const since = Math.min(...CLICKS.map((c) => (t >= c ? t - c : 9))); return { x, y: y - (air ? 0 : 0.12 * Math.exp(-since * 7)), z, ry, air, vy, stride: 0, run, tail, squash: air ? 0 : Math.exp(-since * 9) * Math.cos(since * 24) * 0.22, press: Math.exp(-since * 7), sit }; }
    const u = sm((t - 8.75) / 0.6); x = lerp(BTN[0], SPOT, u); z = lerp(BTN[2], LANE, u); y = lerp(FLOOR + 0.2, FLOOR, sm(u * 3)); arc(8.75, 0.4, 0.5); run = u > 0 && u < 1 ? 1 : 0; ry = lerp(1.15, Math.PI + 0.7, sm((t - 8.8) / 0.4));
    if (t > 9.4) { arc(T.jump1, 0.55, 1.15); arc(T.jump2, 0.55, 1.15); ry = Math.PI + 0.7; }
    if (t > T.run) { ry = lerp(Math.PI + 0.7, Math.PI * 2, sm((t - T.run) / 0.4)); x = runX(t); run = t > 13.35 ? 1 : 0; }
    const lj = t > 9.4 ? Math.min(...[T.jump1, T.jump2].map((j) => (t >= j + 0.55 ? t - j - 0.55 : 9))) : 9;
    return { x, y, z, ry, air, vy, stride: x * 0.75, run, tail: 1, squash: air ? 0 : Math.exp(-lj * 9) * Math.cos(lj * 24) * 0.2, press: 0, sit };
  }
  const D = (t, p, q, f) => { const x = runX(t); return [t, [x + p[0], p[1], LANE + p[2]], [x + q[0], q[1], LANE + q[2]], f]; };
  const K0 = [[3.6, 4.6, 14.6], [-0.4, 6.6, -8], 0.92];
  const s60 = SUN.map((v) => v * 60), look = (p, dy = 0) => [p[0] + s60[0], p[1] + s60[1] + dy, p[2] + s60[2]];
  const K = [[0, ...K0], [2.2, [2.8, 6.4, 16.4], [-0.8, 8.2, -12], 0.97], [4.8, [1.0, 13, 19], [-1.5, 11.5, -22], 1.04], [7.2, [-1.0, 19, 25], [-1, 9.5, -20], 1.06], [8.4, [2.0, 9, 15], [-0.6, 5, -6], 1.0], [9.5, [5.4, 4.7, 4.75], [-7.6, 1.95, 2.95], 0.68], [12.2, [4.9, 4.4, 4.6], [-7.6, 1.85, 3.0], 0.64],
    [12.85, [-0.4, 3.9, 9.6], [-1.4, 2.6, 0], 0.86], [13.5, [-5.8, 3.4, 7.2], [2.5, 4.2, -5.0], 1.0], D(14.5, [-5.6, 2.7, 2.0], [7, 3.0, -1.6], 1.05), D(15.6, [-4.9, 2.3, 1.1], [7, 2.2, -0.2], 1.08), D(16.35, [-4.7, 2.25, 0.9], [7, 2.1, -0.1], 1.10), D(19.4, [-4.2, 2.1, 0.6], [7, 2.1, 0.0], 1.14)];
  const P2 = [0.0, 2.9, 4.7], P3 = [-0.7, 3.2, 5.1], K2 = [[19.4, P2, look(P2, -13), 0.98], [22.2, P3, look(P3, -12), 0.94], [22.7, [0.4, 3.3, 6.6], [30, 12, -34], 0.96], [23.4, [3.6, 4.3, 12.6], [1.2, 6.8, -9], 0.95], [24, ...K0]];
  function spline(K, t) {
    let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = clamp((t - b[0]) / h), u2 = u * u, u3 = u2 * u;
    const H = (A, B, C0, D0) => { const s = (C0 - B) / h, sa = i ? (B - A) / (b[0] - a[0]) : s * 0.4, sd = i < K.length - 2 ? (D0 - C0) / (d[0] - c[0]) : s, mono = (p, q) => (p * q <= 0 ? 0 : 2 * p * q / (p + q)); return (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * mono(sa, s) * h + (3 * u2 - 2 * u3) * C0 + (u3 - u2) * mono(s, sd) * h; };
    const g = (f) => [0, 1, 2].map((j) => H(a[f][j], b[f][j], c[f][j], d[f][j])); return { pos: g(1), target: g(2), fov: H(a[3], b[3], c[3], d[3]) };
  }
  function cam(t) { // pendant la course, la caméra est portée par Pixel : même vitesse que lui
    if (t >= T.flash) return spline(K2, t); if (t < 14.5) return spline(K, t);
    const R = K.filter((k) => k[0] >= 14.5).map((k) => { const x = runX(k[0]); return [k[0], [k[1][0] - x, k[1][1], k[1][2]], [k[2][0] - x, k[2][1], k[2][2]], k[3]]; }), c = spline(R, t), x = runX(t);
    // le regard en arrière : un demi-tour autour de Pixel, puis retour
    const k = sm((t - 15.3) / 0.8) * (1 - sm((t - 18.6) / 0.7)), th = Math.PI * (sm((t - 16.2) / 0.9) - sm((t - 17.65) / 0.9)), co = Math.cos(th), si = Math.sin(th), O = [-4.7 * co, 2.2, LANE + 0.9 + 1.6 * si], G = [O[0] + 12 * co, 2.1, O[2] - 0.9 - 11 * si];
    if (k > 0) for (let i = 0; i < 3; i++) { c.pos[i] = lerp(c.pos[i], O[i], k); c.target[i] = lerp(c.target[i], G[i], k); }
    return { pos: [c.pos[0] + x, c.pos[1], c.pos[2]], target: [c.target[0] + x, c.target[1], c.target[2]], fov: c.fov };
  }
  const flash = (t) => (t < T.flash ? Math.pow(clamp((t - 19.0) / 0.4), 2.2) : Math.exp(-(t - T.flash) * 3.6));
  const PLAN = { DUR, FPS, C, T, FLOOR, LAMP, BTN, LANE, MIRROR, SPOT, LAG, SEG, CLICKS, SUN, beta, warp, runX, dog, cam, flash, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
