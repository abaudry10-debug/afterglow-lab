// Le plan du clip « Every shot makes this space battle more real. » : le minutage, le vol, les tirs, la caméra, les 20 versions.
// 120 BPM : un tir par seconde, l'explosion tombe à 0,5 s, 1,5 s… ; l'explosion n° k fait apparaître la version k, vaisseaux ET décor.
// Repère : tout le monde vole vers +x (le héros reste près de l'origine), y vers le haut, z vers la droite. Mètres et secondes. Lu par l'image et par la bande-son.
(function () {
  const DUR = 28, FPS = 30, NV = 20, NB = 19, CLOSE = 40; // CLOSE : la vitesse à laquelle les restes d'une explosion reviennent vers nous
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u, h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; };
  const NAMES = ['BIG PIXELS', 'COLOR', 'SPACESHIPS', 'PIXEL ART', 'A PLANET', '3D', 'LIGHT', 'DEBRIS', 'REAL SHIPS', 'DETAILS', 'DEEP SPACE', 'REAL METAL', 'REAL FIRE', 'A REAL PLANET', 'ASTEROIDS', 'SUNRISE', 'A FLEET', 'SHOCKWAVES', 'A FULL BATTLE', 'SLOW MOTION'];
  const T = [...Array(NB).keys()].map((k) => 0.5 + k); // les impacts 1 à 19 (T[k-1] : version k)
  // la fin : l'ombre du croiseur, ses lumières rangée par rangée, la charge, le tir, l'impact, le cœur qui saute, puis le blanc remplit l'écran
  const DARK = 19.5, ROWS = [20.5, 21.0, 21.5], CHARGE = 21.25, FIRE = 22.0, BIG = 22.5, CORE = 23.5, LINE1 = 24.5, LINE2 = 25.25, WHITE = 26.9, END = 27.4, WAVE = 0.36, FLY = 0.20;

  // la version affichée : a (dehors), b (dedans), u = avancée du souffle
  function ver(t) { if (t >= END) return { a: 1, b: 1, u: 1, k: 0 }; if (t >= DARK) return { a: 20, b: 20, u: 1, k: 20 }; let n = 0; while (n < NB && t >= T[n] - 1e-6) n++; if (n <= 1) return { a: 1, b: 1, u: 1, k: n }; const u = (t - T[n - 1]) / WAVE; return u < 1 ? { a: n - 1, b: n, u, k: n } : { a: n, b: n, u: 1, k: n }; }
  const key = (K) => (t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = clamp((t - b[0]) / h), m0 = i === 0 ? 0 : (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = i === K.length - 2 ? 0 : (d[1] - b[1]) / (d[0] - b[0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[1] + (u3 - u2) * m1; };
  const key3 = (K) => { const f = [1, 2, 3].map((j) => key(K.map((r) => [r[0], r[j]]))); return (t) => f.map((g) => g(t)); };

  // ── les cibles : où se trouve l'ennemi n° k au moment de l'impact ──
  const side = (k) => (((k % 2) + 2) % 2 ? 1 : -1), DX = (k) => lerp(23, 48, sm((k - 4.5) / 8)), EY = (k) => lerp(0, 3.5 + 3 * h1(k + 3), sm((k - 6) / 6)), EZ = (k) => side(k) * lerp(4.0, 5.0, h1(k * 3 + 1)) * lerp(1, 1.25, sm((k - 9) / 4));
  const target = (k) => [DX(k), EY(k), EZ(k)];
  // l'ennemi arrive de loin, se cale, puis prend le tir
  function enemy(k, t) { const u = t - T[k], b = 1 + u, far = lerp(34, 95, sm((k - 5) / 7)), e = clamp((b - 0.10) / 0.62), q = (1 - e) ** 2.6, c = target(k), s = side(k); if (u > 0 || b < 0.10) return null; const z = c[2] - s * 16 * q * lerp(0.4, 1, sm((k - 5) / 5)) + 0.5 * Math.sin(t * 5 + k), y = c[1] + q * lerp(0, 9, sm((k - 6) / 6)) * (h1(k + 9) < 0.5 ? 1 : -0.6); return { p: [c[0] + far * q, y, z], yaw: Math.PI, roll: s * (0.75 * Math.sin(Math.PI * clamp(e * 1.05)) + 0.10 * Math.sin(t * 6.1)), pitch: 0.04 * Math.sin(t * 4), k }; }
  // après l'impact : le lieu de l'explosion recule vers nous
  const boomPos = (k, t) => { const c = target(k), a = t - T[k]; const far = sm((k - 8) / 3); return [c[0] - CLOSE * a * lerp(0.35, 1, sm((k - 5) / 6)), c[1] + 3 * a * a * far, c[2] + side(k) * (5 * a + 5 * a * a) * far]; };

  // ── le héros : il glisse d'un bord à l'autre pour s'aligner sur chaque cible ──
  const HZ = (t) => { const k = Math.floor(t + 0.5), u = t + 0.5 - k; /* k : la cible suivante, u = 0…1 jusqu'à l'impact */ return lerp(EZ(k - 1), EZ(k), sm((u - 0.10) / 0.62)); };
  const HY = (t) => { const k = Math.floor(t + 0.5), u = t + 0.5 - k; return 0.45 * lerp(EY(k - 1), EY(k), sm((u - 0.10) / 0.62)) + 0.18 * Math.sin(t * 2.3); };
  function flight(t) { if (t >= END) t -= DUR; const e = 1 / 120, z = HZ(t), vz = (HZ(t + e) - HZ(t - e)) / (2 * e), k = Math.floor(t + 0.5), kick = Math.exp(-Math.max(0, t - (T[0] + k - 1) + FLY) * 9) * (t - (k - 0.5) + FLY > 0 ? 1 : 0), f0 = t - (k + 0.5 - FLY), rec = f0 > 0 ? Math.exp(-f0 * 14) : 0; void kick; return { p: [-0.7 * rec, HY(t), z], yaw: -vz * 0.012, roll: clamp(vz * 0.052, -0.95, 0.95) + 0.03 * Math.sin(t * 7), pitch: 0.02 * Math.sin(t * 3.1), thrust: 1 + 0.25 * Math.sin(t * 41) * 0.3 }; }

  // ── la finale ──
  const rate = (t) => (t < BIG - 0.06 ? 1 : t < WHITE ? lerp(1, 0.22, sm((t - BIG + 0.06) / 0.22)) : 0.22), TT = [0]; for (let i = 0; i < DUR * 240; i++) TT.push(TT[i] + rate(i / 240) / 240);
  const sim = (t) => { const x = clamp(t * 240, 0, DUR * 240), i = Math.floor(x); return i >= DUR * 240 ? TT[DUR * 240] : lerp(TT[i], TT[i + 1], x - i); }; // le temps des étincelles et des débris
  const SHIP = { c: [330, 78, 30], yaw: 2.62, pitch: 0.10, roll: 0.16, L: 420 }; // le croiseur géant : son milieu, son cap
  const HIT = [300, 60, 30]; // le point visé (recalé par monde.js sur la coque)
  // le croiseur glisse devant le soleil, puis ne bouge presque plus
  const shipOff = (t) => { const q = 1 - sm((t - (DARK - 0.6)) / 1.7); return [150 * q * q - 6 * (t - 22), 70 * q * q, -120 * q * q + 1.2 * (t - 22)]; };
  // le héros : il tire, encaisse le recul, vire sur l'aile et revient plein pot vers nous, l'explosion dans le dos
  const HP = key3([[19, 0, 0, 0], [21.9, 0, 0, 0], [22.06, -1.3, 0, 0], [22.5, 3.0, 0.3, 0.3], [23.1, 11, 0.6, -2.4], [23.7, 18, 0.2, -6.0], [24.2, 17, 0.2, -7.6], [24.7, 10, 0.4, -6.4], [25.2, 0, 0.6, -2.6], [25.7, -9.5, 0.9, 1.2], [26.2, -17.5, 1.2, 3.4], [26.7, -23.8, 1.7, 4.4], [27.2, -29.4, 2.3, 4.8], [27.6, -34, 3.0, 5.0]]);
  function last(t) { const e = 0.02, p = HP(t), a = HP(t - e), b = HP(t + e), v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map((x) => x / (2 * e)), turn = sm((t - 22.55) / 0.5), sp = Math.hypot(...v) || 1; const yv = Math.atan2(-v[2], v[0]), yaw = lerp(0, t < 23 ? yv : yv < -0.6 ? yv + 2 * Math.PI : yv, turn), roll = key([[22.4, 0], [22.9, -0.75], [23.6, -1.25], [24.2, -1.05], [24.9, -0.55], [25.7, 0.10], [27.6, 0.42]])(t); return { p: [p[0], p[1] + 0.12 * Math.sin(t * 2.3), p[2]], yaw, roll: roll + 0.02 * Math.sin(t * 5), pitch: lerp(0.05 * sm((t - 20.6) / 1) * (1 - turn), Math.asin(clamp(v[1] / sp, -0.6, 0.6)), turn), thrust: 0.5 + 0.9 * sm((t - 22.6) / 0.5) }; }
  const hero = (t) => (t >= DARK && t < END ? last(t) : flight(t));

  // ── la caméra : vue du dessus au début, elle descend derrière le héros ──
  const KC = [ // version (continue), hauteur (°), tour (°), distance, champ (°), visée devant (m), visée haut (m)
    [0, 90, 0, 80.1, 46, 11, 0], [5.5, 90, 0, 80.1, 46, 11, 0], [6.0, 84, 0, 75, 46, 9, 0], [7.0, 66, 6, 62, 46, 8.2, 0], [8.0, 51, 8, 56, 47, 12.0, 0.6], [9.0, 40, 11, 51, 47, 15, 1], [10.0, 31, 12, 47, 48, 18.5, 2.4], [11.0, 24, 10, 44, 48, 22, 3.6], [12.0, 18, 5, 42, 49, 24, 4.2], [13.0, 14, -2, 41, 49, 25, 4.8], [14.0, 12, -7, 41, 49, 25, 5], [15.0, 10, -10, 40, 50, 25, 5], [16.0, 8, -9, 40, 50, 25, 5.5], [17.0, 7, -5, 40, 51, 25, 6], [18.0, 7, 2, 40, 51, 25, 6.5], [19.0, 6, 8, 39, 52, 25, 7], [20, 5, 9, 38, 53, 25, 7.5]];
  const KF = [1, 2, 3, 4, 5, 6].map((j) => key(KC.map((r) => [r[0], r[j]])));
  const FC = key3([[19, -37, 1.5, 6.0], [20.5, -38, 0.4, 5.0], [22.3, -38.5, -0.8, 4.2], [22.9, -39, -1.0, 4.0], [24.5, -40, -0.8, 3.4], [27.6, -42, 0.2, 2.6]]), FT = key3([[19, 26, 9, 2], [20.4, 40, 13.0, 6.2], [22.3, 42, 12.6, 6.6], [23.4, 42, 12.2, 6.8], [25.0, 42, 12.0, 7.4], [27.6, 42, 12.0, 7.0]]);
  function cam(t) {
    if (t >= DARK && t < END) { let a = 0.0006; if (t >= BIG) a += 0.010 * Math.exp(-(t - BIG) * 5); if (t >= CORE) a += 0.022 * Math.exp(-(t - CORE - 0.05) * 2.2); const j = (s) => a * n1(t * 14 + s), p = FC(t), g = FT(t), w = sm((t - DARK) / 0.9), P0 = lerpCam(t); return { pos: p.map((x, i) => lerp(P0.pos[i], x, w)), tgt: g.map((x, i) => lerp(P0.tgt[i], x, w) + 60 * j(i * 37)), fov: lerp(P0.fov, key([[19, 57], [20.5, 58], [22.4, 58], [22.8, 60], [27.6, 62]])(t) * Math.PI / 180, w), up: [0, 1, 0.05 * w] }; }
    return lerpCam(t);
  }
  function lerpCam(t) {
    const T0 = t >= END ? t - DUR : t, s = clamp(T0 + 0.5, 0, 20), c = flight(T0), [ph, az, D, fv, L, U] = KF.map((f) => f(s)), p = ph * Math.PI / 180, a = az * Math.PI / 180, lo = sm((s - 5.5) / 7), k = Math.floor(s), q = s - k, sh = s > 1 && t < DARK ? (0.0003 + 0.0021 * clamp(s / 19)) * Math.exp(-q * 5) + 0.0006 * sm((s - 18.5) / 0.4) : 0;
    const fz = c.p[2] * lerp(0, 0.80, lo), tgt = [L, U, fz * 0.92], piv = [0, c.p[1] * 0.5 * lo, fz], cp = Math.cos(p), top = lerp(11, 0, sm((s - 5.5) / 3)), pos = [piv[0] + top - D * cp * Math.cos(a), piv[1] + D * Math.sin(p), piv[2] + D * cp * Math.sin(a)], j = (m) => sh * n1(t * 17 + m * 31) * 60; tgt[0] = lerp(11, tgt[0], sm((s - 5.5) / 2.5));
    const w = sm((ph - 60) / 30); return { pos, tgt: [tgt[0] + j(0), tgt[1] + j(1), tgt[2] + j(2)], fov: fv * Math.PI / 180, up: ph > 89.9 ? [1, 0, 0] : [w, 1 - 0.999 * w, 0.0], ph };
  }
  const S2D = 960 / 34; // pixels par mètre des versions 1 à 5
  function project(c, p, W = 1080, H = 1920) { const { norm, sub, cross, dot } = window.GEO, f = norm(sub(c.tgt, c.pos)), r = norm(cross(f, c.up)), u = cross(r, f), d = sub(p, c.pos), z = dot(d, f), k = H / 2 / Math.tan(c.fov / 2); return [W / 2 + dot(d, r) / z * k, H / 2 - dot(d, u) / z * k, z]; }

  // ── les lasers du héros à l'instant t : du bout des canons vers la cible ──
  const GUN = [3.9, -0.35, 5.35]; // le canon droit, dans le repère du héros
  function shot(t) { if (t >= END) return null; const k = Math.floor(t + 0.5), t1 = k + 0.5; if (k > 18 || t < t1 - FLY || t >= t1) return null; return { k, u: (t - t1 + FLY) / FLY, from: flight(t1 - FLY), to: target(k) }; }
  window.PLAN = { DUR, FPS, NV, NB, CLOSE, NAMES, T, DARK, ROWS, CHARGE, FIRE, BIG, CORE, LINE1, LINE2, WHITE, END, WAVE, FLY, ver, side, target, enemy, boomPos, hero, flight, last, shot, GUN, SHIP, HIT, shipOff, cam, S2D, project, sim, rate, clamp, sm, lerp, h1, n1, key, key3 };
})();
