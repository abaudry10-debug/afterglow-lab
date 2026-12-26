// Le plan du clip « Every drift makes this car more real. » : le minutage, la conduite, la caméra, les 20 versions.
// 120 BPM : un coup de volant par seconde (0,5 s, 1,5 s…) ; le dérapage n° k fait apparaître la version k, voiture ET décor.
// Repère : la voiture roule vers +x, y vers le haut, z vers la droite. Mètres et secondes. Lu par l'image et par la bande-son.
(function () {
  const DUR = 28, FPS = 30, NV = 20, NB = 19, V0 = 20;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u, h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; };
  const NAMES = ['A RED RECTANGLE', 'COLOR', 'WHEELS', 'PIXEL ART', 'A CITY', '3D', 'LIGHT', 'SMOKE', 'REAL CURVES', 'DETAILS', 'A REAL STREET', 'REFLECTIONS', 'SUNSET', 'REAL SMOKE', 'NIGHT', 'NEONS', 'RAIN', 'PUDDLES', 'SPEED', 'SLOW MOTION'];
  const T = [...Array(NB).keys()].map((k) => 0.5 + k); // les coups de volant 1 à 19 (T[k-1] : version k)
  // la fin : le noir, les phares, les néons un par un, le moteur, le dernier dérapage au ralenti, puis le rouge remplit l'écran
  const DARK = 19.34, EYES = 19.92, NEON = [20.5, 21.0, 21.5], REV = 21.25, GO = 22.0, BIG = 22.5, LINE1 = 24.0, LINE2 = 24.85, RUSH = 25.0, RED = 26.86, END = 27.4, WAVE = 0.36;

  // la version affichée : a (dehors), b (dedans), u = avancée du nuage
  function ver(t) { if (t >= END) return { a: 1, b: 1, u: 1, k: 0 }; if (t >= DARK) return { a: 20, b: 20, u: 1, k: 20 }; let n = 0; while (n < NB && t >= T[n] - 1e-6) n++; if (n <= 1) return { a: 1, b: 1, u: 1, k: n }; const u = (t - T[n - 1]) / WAVE; return u < 1 ? { a: n - 1, b: n, u, k: n } : { a: n, b: n, u: 1, k: n }; }

  // ── la conduite : la voiture balance d'un bord à l'autre ──
  const amp = (k) => lerp(0.62, 0.86, clamp(k / 14)), Zm = 1.55, seg = (t) => Math.floor(t - 0.5) + 1, side = (k) => (((k % 2) + 2) % 2 ? 1 : -1); // side(k) > 0 : nez à gauche
  const snap = (u) => (u <= 0 ? 0 : 1 - Math.exp(-u * 11) * (Math.cos(u * 12) + 0.75 * Math.sin(u * 12)));
  const yawD = (t) => { const q = t + 0.09, k = seg(q), u = q - (k - 0.5); return lerp(side(k - 1) * amp(k - 1), side(k) * amp(k), snap(u)) + 0.035 * Math.sin(q * 9.3) * sm(u * 3); };
  const zD = (t) => { const k = seg(t), u = t - (k - 0.5); return side(k) * Zm * 4 * u * (1 - u); };
  function drive(t) { // l'état de la voiture pendant la course (t peut être négatif : le raccord de la boucle)
    if (t >= END) t -= DUR; const e = 1 / 240, z = zD(t), vz = (zD(t + e) - zD(t - e)) / (2 * e), yaw = yawD(t), chi = Math.atan2(-vz, V0), k = seg(t), u = t - (k - 0.5), lean = lerp(side(k - 1), side(k), sm((u + 0.02) / 0.22));
    return { x: V0 * t, z, y: 0, yaw, roll: 0.050 * lean + 0.012 * Math.sin(t * 31) * Math.exp(-u * 5), pitch: 0.012 + 0.006 * Math.sin(t * 17), steer: clamp(chi - yaw, -0.62, 0.62), vx: V0, vz, wf: V0 * t / 0.345, wr: V0 * 1.75 * t / 0.362, slip: 0.55 + 0.75 * Math.exp(-u * 4.5), kick: Math.exp(-Math.max(0, u) * 6), side: side(k) };
  }

  // ── le dernier dérapage ──
  const key = (K) => (t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = clamp((t - b[0]) / h), m0 = i === 0 ? 0 : (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = i === K.length - 2 ? 0 : (d[1] - b[1]) / (d[0] - b[0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[1] + (u3 - u2) * m1; };
  const FX = key([[19, -19], [21.9, -19], [22.15, -17.3], [22.5, -11.2], [23.2, -9.3], [24.4, -7.9], [25.2, -6.7], [26.0, -4.3], [26.6, -2.35], [27.05, -1.38], [27.6, -1.30]]), FZ = key([[19, -0.55], [21.9, -0.55], [22.5, -0.55], [23.4, -0.25], [24.6, 0.05], [25.6, 0.1], [26.6, -0.12], [27.6, -0.15]]), FY = key([[19, 0.10], [21.9, 0.10], [22.25, 0.22], [22.55, 0.66], [23.3, 0.86], [24.6, 1.06], [25.6, 1.28], [26.6, 1.50], [27.05, 1.57], [27.6, 1.57]]);
  const rate = (t) => (t < BIG - 0.12 ? 1 : t < RUSH ? lerp(1, 0.095, sm((t - BIG + 0.12) / 0.30)) : lerp(0.095, 0.34, sm((t - RUSH) / 1.0))), TT = [0]; for (let i = 0; i < DUR * 240; i++) TT.push(TT[i] + rate(i / 240) / 240);
  const sim = (t) => { const x = clamp(t * 240, 0, DUR * 240), i = Math.floor(x); return i >= DUR * 240 ? TT[DUR * 240] : lerp(TT[i], TT[i + 1], x - i); }; // le temps de la pluie, de l'eau et de la fumée
  function last(t) { const e = 1 / 240, w = sim(t), sp = sm((t - REV) / 0.25) * (1 - 0.35 * sm((t - RUSH) / 1.5)), r = rate(t), yaw = FY(t), lean = sm((t - GO - 0.2) / 0.5); return { x: FX(t), z: FZ(t), y: 0, yaw, roll: 0.055 * lean, pitch: 0.012 + 0.03 * sm((t - GO) / 0.15) * (1 - sm((t - GO - 0.3) / 0.4)) + 0.004 * Math.sin(w * 90) * sm((t - REV) / 0.2) * (1 - lean), steer: -clamp(yaw - 0.12, 0, 0.60), vx: (FX(t + e) - FX(t - e)) / (2 * e) / r, vz: (FZ(t + e) - FZ(t - e)) / (2 * e) / r, wf: 14 * Math.max(0, w - sim(GO)) / 0.345, wr: 60 * Math.max(0, w - sim(REV)), slip: 1.25 * sp, kick: Math.exp(-Math.max(0, t - BIG) * 1.2) * (t > GO ? 1 : 0), side: 1 }; }
  const car = (t) => (t >= DARK && t < END ? last(t) : drive(t));

  // ── la caméra : vue du dessus au début, elle descend et passe devant la voiture ──
  const KC = [ // version (continue), plongée (°), tour (0 : derrière, 180 : devant), distance, champ (°)
    [0, 90, 0, 36, 46], [5.5, 90, 0, 36, 46], [6.0, 84, 0, 32, 46], [6.6, 68, 3, 24, 46], [7.5, 53, 9, 16.6, 46], [8.5, 42, 20, 14, 46], [9.5, 33, 38, 12.2, 46], [10.5, 26.5, 62, 11.8, 46], [11.5, 21.5, 87, 11.2, 47], [12.5, 17, 112, 11, 48], [13.5, 12.5, 138, 11.3, 48], [14.5, 9.5, 153, 11.3, 48], [15.5, 7, 158, 11, 48], [16.5, 4, 161, 10.4, 49], [17.5, 0, 164, 9.9, 50], [18.5, -2.4, 166, 9.3, 52], [19.9, -3.2, 169, 8.3, 56]];
  const KF = [1, 2, 3, 4].map((j) => key(KC.map((r) => [r[0], r[j]])));
  function cam(t) {
    if (t >= DARK && t < END) { const c = last(t), q = key([[19, 1.05], [22.3, 0.85], [24, 0.55], [25.6, 0.2], [27, 0], [27.6, 0]])(t), yy = key([[19, 0.62], [22.3, 0.46], [24.4, 0.42], [25.8, 0.55], [27, 0.60], [27.6, 0.60]])(t); let a = 0.0012; if (t >= BIG) a += 0.014 * Math.exp(-(t - BIG) * 3.2); const pos = [key([[19, 0.9], [22.3, 0.2], [27.6, 0]])(t), yy + a * n1(t * 13), q + a * n1(t * 11 + 40)], w = sm((t - 25.2) / 1.6), tgt = [c.x + 0.2, lerp(key([[19, 0.95], [22.4, 0.95], [23.4, 1.02], [25, 0.86], [27.6, 0.60]])(t), 0.60, w), lerp(lerp(c.z - 0.15, c.z - 0.9 * Math.sin(c.yaw) * 0.35, sm((t - 22.3) / 0.8)), 0, w)]; return { pos, tgt, fov: key([[19, 50], [22.2, 52], [22.8, 60], [27.6, 62]])(t) * Math.PI / 180, up: [0, 1, 0.035 * sm((t - 22.2) / 0.5) * (1 - w)] }; }
    const T0 = t >= END ? t - DUR : t, s = clamp(T0 + 0.5, 0, 19.9), c = drive(T0), [ph, az, D, fv] = KF.map((f) => f(s)), p = ph * Math.PI / 180, a = az * Math.PI / 180, lo = sm((s - 6) / 8), k = Math.floor(s), q = s - k; let sh = (0.0004 + 0.0011 * clamp(s / 19)) * Math.exp(-q * 6) * (s > 1 ? 1 : 0) * D; sh += s > 18.5 ? 0.012 * sm((s - 18.5) / 0.4) : 0;
    const tgt = [c.x + lerp(1.2, 0.15, lo), lerp(0, 0.62, lo), c.z * lerp(0.35, 0.72, lo)], cp = Math.cos(p), pos = [tgt[0] - D * cp * Math.cos(a) + sh * n1(t * 17), tgt[1] + D * Math.sin(p) + sh * n1(t * 19 + 9), tgt[2] + D * cp * Math.sin(a) + sh * n1(t * 15 + 30)], rz = lerp(0, 0.95, lo) * 0.55; tgt[1] += rz; pos[1] += rz * sm((s - 14) / 4); // le haut de l'image : vers l'avant quand on regarde du dessus
    const w = sm((ph - 60) / 30); return { pos, tgt, fov: fv * Math.PI / 180, up: ph > 89.9 ? [1, 0, 0] : [w, 1 - 0.999 * w, 0], ph };
  }
  const S2D = 960 / Math.tan(23 * Math.PI / 180) / 28; // pixels par mètre des versions 1 à 5
  function project(c, p, W = 1080, H = 1920) { const { norm, sub, cross, dot } = window.GEO, f = norm(sub(c.tgt, c.pos)), r = norm(cross(f, c.up)), u = cross(r, f), d = sub(p, c.pos), z = dot(d, f), k = H / 2 / Math.tan(c.fov / 2); return [W / 2 + dot(d, r) / z * k, H / 2 - dot(d, u) / z * k, z]; }
  window.PLAN = { DUR, FPS, NV, NB, V0, NAMES, T, DARK, EYES, NEON, REV, GO, BIG, LINE1, LINE2, RUSH, RED, END, WAVE, ver, car, drive, last, cam, S2D, project, sim, rate, seg, side, clamp, sm, lerp, h1, n1, key };
})();
