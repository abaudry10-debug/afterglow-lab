// Le plan du clip « Your life, as a video game. » : le niveau (= l'âge), la marche, le chemin, la caméra, les événements.
// Tout dépend du temps seul : chaque image se recalcule à l'identique. Lu par la page (window.PLAN) et par le son (require).
// Le monde est un seul chemin : s = distance depuis la naissance (s = -z). Au bout (s = L), le monde de l'enfance recommence : la boucle est dans le décor.
(function () {
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const BEAT = 0.6, DUR = 26.4, FPS = 30; // 100 BPM, 44 temps
  // interpolation lisse et monotone (Fritsch-Carlson) entre des clés [t, v]
  function curve(K) {
    const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    return (t) => { if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; };
  }
  // ── les moments ──
  const T = { child: 3.0, teen: 7.2, leave: 9.6, city: 11.4, meet: 13.2, one: 14.4, fam: 15.6, off: 18.6, hill: 19.8, stop: 21.0, view: 22.0, down: 24.0, baby: 25.2, END: DUR };
  // ── le niveau : un an puis des dizaines ──
  const LV = [[0, 1], [0.9, 2], [1.8, 3], [2.4, 4], [3.0, 5], [7.2, 12], [9.6, 18], [11.4, 21], [13.2, 26], [15.6, 36], [18.6, 58], [19.8, 68], [21.0, 80]];
  function age(t) { if (t >= T.baby) return 1; if (t >= T.stop) return 80; let i = 0; while (t >= LV[i + 1][0]) i++; return lerp(LV[i][1], LV[i + 1][1], (t - LV[i][0]) / (LV[i + 1][0] - LV[i][0])); }
  const level = (t) => Math.floor(age(t) + 1e-6);
  // ── la vitesse le long du chemin (m/s) → la distance s(t) ──
  const speed = curve([[0, 1.1], [2.6, 1.3], [3.4, 3.2], [7.0, 3.4], [7.9, 8.4], [10.6, 8.4], [11.9, 4.8], [15.2, 4.8], [17.4, 8.0], [19.2, 10.5], [20.2, 5.0], [21.0, 0]]);
  const DT = 1 / 240, SS = [0]; for (let i = 0; i < T.stop / DT + 2; i++) SS.push(SS[i] + speed((i + 0.5) * DT) * DT);
  const sRaw = (t) => { const x = clamp(t, 0, T.stop) / DT, i = Math.min(SS.length - 2, Math.floor(x)); return lerp(SS[i], SS[i + 1], x - i); };
  const TOP = sRaw(T.stop), L = Math.round(TOP) + 5; // le sommet, et le point où le monde recommence
  const heroS = (t) => sRaw(t);
  const babyS = (t) => L + (t >= T.baby ? (t - DUR) * 1.1 : (T.baby - DUR) * 1.1); // le bébé arrive à s = L pile à la dernière image (= image 0)
  const BS0 = babyS(0);
  // ── les zones, en distance : chaque limite est l'endroit où l'on passe à l'instant voulu ──
  const Z = { child: heroS(3.6), teen: heroS(7.2), city: heroS(10.7), park: heroS(15.0), hill: heroS(19.2) };
  // les saisons : des bandes de plus en plus courtes
  const SEAS = [['spring', heroS(15.0)], ['summer', heroS(16.35)], ['autumn', heroS(17.35)], ['winter', heroS(18.15)], ['spring', heroS(18.8)], ['end', heroS(19.4)]].map((x) => x[1]);
  // ── le chemin : il serpente, reste droit en ville, monte la colline ──
  const px = (s) => { if (s > L - 3) s -= L; const w = sm((s - 6) / 14) * sm((L - 6 - s) / 16); return w * (4.6 * Math.sin((s - 8) * 0.098) + 2.6 * Math.sin((s - 3) * 0.047 + 1)); };
  const HILL = 9, cityA = Z.city - 3, cityB = Z.park + 2;
  const A0 = 7, py = (s) => s >= TOP + 1 ? HILL - A0 * sm((s - L - 10) / 33) + (s > L ? pz(s - L) : 0) : A0 * (1 - sm((s - 10) / 33)) + pz(s);
  const pz = (s) => { const c = sm((s - cityA + 5) / 6) * sm((cityB + 8 - s) / 8); return HILL * sm((s - (Z.park + 12)) / (TOP - Z.park - 12)) + (1 - c) * 0.35 * Math.sin(s * 0.21) * sm((s - 7) / 6) * sm((L - 10 - s) / 10); };
  const tangent = (s) => { const e = 0.6, x = px(s + e) - px(s - e), y = py(s + e) - py(s - e), l = Math.hypot(x, 2 * e); return { x: x / l, z: -2 * e / l, y: y / (2 * e), yaw: Math.atan2(-x, 2 * e) }; };
  const smoothYaw = (s) => { let a = 0, w = 0; for (let i = -6; i <= 8; i++) { const q = Math.exp(-(i - 1) * (i - 1) / 18); a += tangent(s + i * 0.55).yaw * q; w += q; } return a / w; };
  // un point du chemin décalé sur le côté (x > 0 : à droite)
  const at = (s, off = 0) => { const t = tangent(s); return [px(s) - t.z * off, py(s), -s + t.x * off]; };
  // ── les pas : un par temps ; plus rapides pour l'enfant qui court ── (phase en cycles : 1 cycle = 2 pas)
  const CAD = [[0, 1.6667], [T.child, 1.6667], [T.child, 1.6667], [T.teen, 1.6667], [T.teen, 0.8333]]; // cycles / s
  const phase = (t) => (t < T.teen ? t / 0.6 : T.teen / 0.6 + (t - T.teen) / 1.2) * 1; // bébé et enfant : 2 pas par temps ; ensuite 1 pas par temps
  // ── la caméra : derrière, de plus en plus haute avec l'âge ; au sommet elle tourne autour de lui, découvre toute la vie, puis redescend derrière le bébé ──
  const cD = curve([[0, 2.0], [2.4, 2.15], [4.2, 4.0], [7.0, 4.3], [8.4, 5.2], [9.2, 5.6], [10.15, 13.2], [10.5, 13.6], [11.75, 4.9], [12.6, 4.6], [15.0, 4.7], [16.2, 5.2], [19.6, 5.6], [21.0, 5.0]]); // à 18 ans, la caméra reste un moment avec les parents
  const cH = curve([[0, 0.78], [2.4, 0.85], [4.2, 1.35], [7.0, 1.4], [8.2, 1.9], [11.0, 1.75], [12.4, 1.25], [15.0, 1.3], [16.2, 1.7], [19.6, 1.75], [21.0, 1.7]]);
  const cT = curve([[0, 0.72], [2.4, 0.8], [4.2, 1.30], [7.0, 1.30], [8.2, 1.7], [11.0, 1.75], [12.4, 1.85], [15.0, 1.8], [16.2, 1.75], [19.6, 1.75], [21.0, 1.7]]);
  const walkCam = (s, D, H, Tt) => { const a = smoothYaw(s), dx = -Math.sin(a), dz = -Math.cos(a), p = [px(s), py(s), -s], b = s - D, far = sm((D - 5.6) / 4); return { pos: [lerp(p[0] - dx * D, px(b), far), lerp(py(b), p[1], 0.35 * (1 - far)) + H, lerp(p[2] - dz * D, -b, far)], target: [p[0] + dx * 2, p[1] + Tt + tangent(s).y * 1.2, p[2] + dz * 2], fov: 0.90 }; };
  const ANG = curve([[20.4, 0], [21.2, 0.7], [22.2, Math.PI * 0.985], [24.0, Math.PI * 1.02], [24.7, Math.PI * 1.55], [25.35, Math.PI * 2]]);
  function cam(t) {
    if (t < 20.4) return walkCam(heroS(t), cD(t), cH(t), cT(t));
    if (t >= 25.35) { const u = t - DUR; return walkCam(L + u * 1.1, cD(0), cH(0), cT(0)); }
    const up = sm((t - 21.0) / 1.6) * (1 - sm((t - 23.75) / 1.45)), a = ANG(t), h = sm((t - 23.6) / 1.5), C = at(TOP), Bb = at(babyS(t));
    const base0 = walkCam(heroS(Math.min(t, T.stop)), cD(t), cH(t), cT(t)), base1 = walkCam(babyS(Math.max(t, T.baby)), cD(0), cH(0), cT(0));
    const c = [0, 1, 2].map((i) => lerp(C[i], Bb[i], h)), pv = [0, 1, 2].map((i) => lerp(base0.pos[i], base1.pos[i], h)), tv = [0, 1, 2].map((i) => lerp(base0.target[i], base1.target[i], h));
    const rel = [pv[0] - c[0], pv[1] - c[1], pv[2] - c[2]], R = Math.hypot(rel[0], rel[2]) + 28 * up, a0 = Math.atan2(rel[0], rel[2]) + a;
    const pos = [c[0] + Math.sin(a0) * R, c[1] + rel[1] + 24 * up, c[2] + Math.cos(a0) * R];
    const tr = [tv[0] - c[0], tv[1] - c[1], tv[2] - c[2]], ra = Math.hypot(tr[0], tr[2]) + 26 * up, ta = Math.atan2(tr[0], tr[2]) + a;
    return { pos, target: [c[0] + Math.sin(ta) * ra, c[1] + tr[1] + 9.5 * up, c[2] + Math.cos(ta) * ra], fov: 0.90 + 0.06 * up };
  }
  const VIEWS = []; for (let t = 0; t < 20.4; t += 0.04) { const c = cam(t), s = heroS(t); VIEWS.push([c.pos[0], c.pos[2], px(s), -s]); }
  const clearOf = (x, z) => { let m = 1e9; for (const [a, b, c, d] of VIEWS) { const ex = c - a, ez = d - b, u = clamp(((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez)); m = Math.min(m, Math.hypot(x - a - ex * u, z - b - ez * u)); } return m; }; // distance à ce que voit la caméra entre elle et le héros : rien ne doit s'y trouver
  // ── le style, selon l'endroit : 0 crayon, 1 peinture, 2 réaliste ──
  const LIM = curve([[0, 21], [3.5, 22], [6.6, 24], [8.0, 21], [9.3, 21], [10.4, 36], [16.5, 60]]), lim = (t) => (t > 16.4 ? 1e4 : heroS(t) + LIM(t)); // le monde se construit devant lui
  const limPark = (t) => (t > 15.8 ? 1e4 : t < 12.7 ? 60 : heroS(t) + lerp(0, 60, sm((t - 12.7) / 3.1))); // les arbres fleurissent quand l'autre arrive
  const STY = [heroS(2.6), heroS(4.8), heroS(6.0), heroS(8.0)]; // 0 → 1 entre les deux premiers, 1 → 2 entre les deux derniers
  const styleAt = (s) => sm((s - STY[0]) / (STY[1] - STY[0])) + sm((s - STY[2]) / (STY[3] - STY[2]));
  const waveR = (t) => (t < T.baby ? -1 : 0.2 + 5 * (t - T.baby) + 46 * (t - T.baby) ** 2.2); // le crayon revient, à partir du premier pas
  // ── ce que dit le jeu ──
  const MSG = [[T.child, 'PET UNLOCKED', '🐶'], [T.teen, 'BIKE UNLOCKED', ''], [T.leave, 'TUTORIAL COMPLETE', ''], [T.meet, 'PLAYER 2 JOINED', ''], [T.fam, 'PLAYER 3 JOINED', '']];
  const UPS = [T.child, T.teen, T.leave, T.meet, T.fam, T.stop]; // montées de niveau importantes
  const P = { BEAT, DUR, FPS, T, LV, age, level, speed, heroS, babyS, TOP, L, Z, SEAS, px, py, tangent, smoothYaw, at, phase, cam, clearOf, lim, limPark, STY, styleAt, waveR, MSG, UPS, HILL, cityA, cityB, curve, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = P; else window.PLAN = P;
})();
