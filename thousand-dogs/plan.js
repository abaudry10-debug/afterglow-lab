// Le plan du clip : la graine de la course, le ralenti de la fin, la lumière qui passe du jour à la nuit, la caméra.
(function () {
  const S = typeof module !== 'undefined' ? require('./sim.js') : window.SIM;
  const SEED = 3165, DUR = 26.5, FPS = 30;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, u) => a + (b - a) * u, sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  // temps du film → temps de la course : au ralenti pour le duel (22,5 → 23,55 à demi-vitesse), avec des raccords doux
  const SLOW = [22.75, 23.85], RATE = 0.5; const TM = [0]; for (let i = 1; i <= DUR * 240; i++) { const s = TM[i - 1], k = sm((s - SLOW[0]) / 0.18) * (1 - sm((s - SLOW[1]) / 0.2)); TM.push(s + (1 - (1 - RATE) * k) / 240); }
  const simT = (t) => { const x = clamp(t, 0, DUR) * 240, i = Math.min(Math.floor(x), TM.length - 2); return lerp(TM[i], TM[i + 1], x - i); };
  const filmT = (s) => { let a = 0, b = TM.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (TM[m] < s) a = m; else b = m; } return b / 240; };
  let race = null, FZ = null;
  function load(seed = SEED) { // la course, puis la position lissée de la meute (la caméra la suit)
    race = S.run(seed, { end: 25.2 }); const n = 253, raw = [];
    for (let k = 0; k < n; k++) { const f = Math.min(k * 6, race.NF - 1), z = []; for (let i = 0; i < S.N; i++) { const q = (f * S.N + i) * 9; if (race.D[i].dead > f * S.DT) z.push(race.F.A[q + 2]); } z.sort((a, b) => a - b); raw.push([z[Math.floor(z.length * 0.35)], z[Math.floor(z.length * 0.9)]]); }
    FZ = raw.map((_, k) => { let a = 0, b = 0, w = 0; for (let j = -14; j <= 14; j++) { const g = Math.exp(-j * j / 60), r = raw[clamp(k + j, 0, n - 1)]; a += r[0] * g; b += r[1] * g; w += g; } return [a / w, b / w]; });
    const l = race.last[1]; let f = Math.round(l.dead / S.DT); while (f > 0 && race.F.A[(f * S.N + l.i) * 9 + 1] < S.DISC.y - 0.35) f--; API.TW = filmT(f * S.DT) + 0.05; // l'instant où le 2e bascule dans le vide
    return race;
  }
  const pack = (s) => { const x = clamp(s * 10, 0, FZ.length - 1.001), i = Math.floor(x); return [0, 1].map((c) => lerp(FZ[i][c], FZ[i + 1][c], x - i)); };
  const count = (s) => race.alive[Math.min(Math.round(s * 60), race.NF - 1)], counts = (s) => { const f = Math.min(Math.round(s * 60), race.NF - 1) * 8; return race.byCol.subarray(f, f + 8); };
  const key = (K, t) => { if (t <= K[0][0]) return K[0].slice(1); for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i], u = sm((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => (Array.isArray(v) ? v.map((x, c) => lerp(x, b[j + 1][c], u)) : lerp(v, b[j + 1], u))); } return K[K.length - 1].slice(1); };
  // la même chose sans marquer d'arrêt à chaque clé (spline de Hermite) : pour la caméra
  const spline = (K, t) => { const n = K.length; if (t <= K[0][0]) return K[0].slice(1); let i = 1; while (i < n - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp((t - a[0]) / h), T = (k, j) => (k === 0 || k === n - 1 ? 0 : (K[k + 1][j] - K[k - 1][j]) / (K[k + 1][0] - K[k - 1][0])); return a.slice(1).map((v, q) => { const j = q + 1, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * T(i - 1, j) + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * h * T(i, j); }); };
  // caméra : [t, azimut (0 = derrière, π = devant), distance, hauteur, avance du point visé, hauteur visée, champ]
  const CAM = [[0, 3.02, 25, 9.5, -3, 0.2, 52], [1.7, 2.8, 26, 12, 0, 0, 54], [3.0, 1.55, 25, 17, 2, -1, 58], [4.4, 0.45, 28, 17, 6, 0, 58], [7.5, -0.12, 27, 15.5, 8, 0, 60], [10, -0.38, 22, 12.5, 7, 0, 60], [13, 0.25, 19, 11, 6, 0, 60], [15.5, 0.42, 20, 11.5, 5, 1, 58], [18.2, -0.25, 31, 19, 2, 0, 56]];
  function cam(t) {
    const s = simT(t), D = S.DISC; const [az, di, hi, ah, ty, fov] = spline(CAM, Math.min(t, 18.2)), [a, b] = pack(s), z = lerp(a, b, lerp(0.35, 0.55, sm((t - 1.5) / 3))); let y = 0; if (z > 142) y = clamp((z - 142) / 49) * 10.5;
    const k = sm((t - 17.2) / 2.2); let T = [0, y + ty, z + ah], P = [Math.sin(az) * di, y + hi, z + ah * 0.35 - Math.cos(az) * di];
    if (k > 0) { // autour de la dernière plateforme, de plus en plus près
      const u = sm((t - 19) / 4), v = sm((t - API.TW) / 1.0), az2 = -0.25 - 0.42 * Math.sin(clamp((t - 17.2) / 6.6) * Math.PI) + 0.30 * sm((t - 22) / 4), d2 = lerp(lerp(33, 12.5, u), 8.5, v), h2 = lerp(lerp(20, 6.6, u), 3.4, v), T2 = [0, D.y + lerp(-1, 0.6, u), D.z], P2 = [Math.sin(az2) * d2, D.y + h2, D.z - Math.cos(az2) * d2];
      if (t > 21) { // cadrer les deux derniers, puis le gagnant
        const m = [0, 0]; let w = 0; for (let j = -8; j <= 8; j++) { const q = clamp(Math.round((s + j * 0.05) * 60), 0, race.NF - 1) * S.N, g = Math.exp(-j * j / 22); for (let c = 0; c < 2; c++) { const A = race.last[c], x = race.F.A[(q + A.i) * 9 + 1] < D.y - 1 ? race.last[0] : A, r = (q + x.i) * 9, k2 = c ? 1 - v : 1; m[0] += race.F.A[r] * g * k2; m[1] += race.F.A[r + 2] * g * k2; w += g * k2; } }
        const e = sm((t - 21) / 1.5), dx = m[0] / w * e, dz = (m[1] / w - D.z) * e; T2[0] += dx; T2[2] += dz; P2[0] += dx; P2[2] += dz; }
      T = T.map((x, i) => lerp(x, T2[i], k)); P = P.map((x, i) => lerp(x, P2[i], k)); return { pos: P, target: T, fov: lerp(fov, lerp(54, 46, u), k) * Math.PI / 180, z };
    }
    return { pos: P, target: T, fov: fov * Math.PI / 180, z };
  }
  // la lumière : [t, élévation, azimut du soleil, soleil, zénith, milieu, horizon, horizon côté soleil, ambiance haut, ambiance bas, étoiles, exposition]
  const SKY = [
    [0, 0.72, 0.95, [3.4, 3.0, 2.5], [0.035, 0.15, 0.55], [0.10, 0.34, 0.88], [0.36, 0.62, 0.98], [0.62, 0.74, 0.95], [0.52, 0.66, 0.98], [0.48, 0.42, 0.44], 0, 0.80],
    [4, 0.50, 0.90, [3.6, 2.8, 2.0], [0.045, 0.14, 0.50], [0.18, 0.33, 0.78], [0.58, 0.68, 0.95], [1.3, 0.92, 0.66], [0.50, 0.58, 0.90], [0.50, 0.40, 0.38], 0, 0.82],
    [8.5, 0.20, 0.78, [3.9, 2.0, 0.95], [0.11, 0.14, 0.42], [0.50, 0.32, 0.55], [1.10, 0.50, 0.34], [2.0, 0.85, 0.30], [0.46, 0.42, 0.74], [0.46, 0.28, 0.30], 0, 0.88],
    [12, 0.10, 0.70, [2.4, 0.95, 0.60], [0.045, 0.055, 0.22], [0.26, 0.13, 0.36], [0.72, 0.24, 0.30], [1.3, 0.42, 0.24], [0.34, 0.28, 0.60], [0.28, 0.17, 0.28], 0.4, 1.0],
    [15.5, 0.62, 0.70, [0.72, 0.88, 1.35], [0.010, 0.018, 0.075], [0.035, 0.045, 0.15], [0.12, 0.085, 0.20], [0.20, 0.13, 0.24], [0.20, 0.25, 0.50], [0.16, 0.10, 0.16], 1, 1.12],
    [24.9, 0.62, 0.70, [0.76, 0.92, 1.40], [0.012, 0.022, 0.085], [0.04, 0.055, 0.17], [0.13, 0.095, 0.21], [0.22, 0.14, 0.24], [0.22, 0.27, 0.52], [0.17, 0.11, 0.16], 1, 1.15],
    [26.5, 0.42, 0.75, [2.6, 1.9, 1.4], [0.05, 0.10, 0.32], [0.26, 0.26, 0.52], [0.95, 0.55, 0.42], [1.7, 0.9, 0.5], [0.42, 0.44, 0.72], [0.40, 0.28, 0.28], 0.1, 1.0]];
  function light(t) { let e = SKY; if (t > 12 && t < 15.5) { const a = key(SKY, t), u = (t - 12) / 3.5, d = u < 0.5 ? [lerp(0.10, 0.03, u * 2), 0.70] : [0.62, 0.70], f = Math.pow(Math.abs(u * 2 - 1), 0.8); return pack2([...d, a[2].map((c, i) => (u < 0.5 ? SKY[3][3][i] : SKY[4][3][i]) * f), ...a.slice(3)]); } return pack2(key(e, t)); }
  const pack2 = ([el, az, sun, zen, mid, hor, hs, au, ad, st, ex]) => ({ dir: [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], sun, zen, mid, hor, hs, au, ad, st, ex });
  const COL = [['RED', '#ff3344'], ['ORANGE', '#ff8a1c'], ['YELLOW', '#ffd91f'], ['GREEN', '#2fc957'], ['BLUE', '#2b7dff'], ['PURPLE', '#9d4bff'], ['PINK', '#ff70c8'], ['WHITE', '#f6f8ff']];
  const API = { SEED, DUR, FPS, clamp, lerp, sm, simT, filmT, load, pack, count, counts, cam, light, COL, TW: 0, get race() { return race; }, SLOW };
  if (typeof module !== 'undefined') module.exports = API; else window.PLAN = API;
})();
