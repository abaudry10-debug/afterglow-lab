// Le plan du clip : la partition (une note = un rebond), la spirale de bassins, la bille, la caméra, les 24 améliorations.
// Tout dépend du temps seul : chaque image se recalcule à l'identique. Lu par la page (window.PLAN) et par le son (require).
(function () {
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const DUR = 24, T0 = 0.5;

  // ── la partition : le Canon de Pachelbel (vers 1680, domaine public), voix de violon ; un accord par seconde ──
  // 8 notes longues, puis 16 deux fois plus vite, puis la célèbre variation rapide : la musique accélère toute seule.
  const NOTES = [];
  [78, 76, 74, 73, 71, 69, 71, 73].forEach((m, i) => NOTES.push({ t: T0 + i, d: 1, m }));
  [74, 78, 81, 79, 78, 74, 78, 76, 74, 71, 74, 81, 79, 83, 81, 79].forEach((m, i) => NOTES.push({ t: T0 + 8 + i / 2, d: 0.5, m }));
  { let t = T0 + 16; const q = 0.25, h = 0.125, run = (ms, ds) => ms.forEach((m, i) => { NOTES.push({ t, d: ds[i], m }); t += ds[i]; }), D = [q, h, h, q, h, h, h, h, h, h, h, h, h, h];
    run([81, 78, 79, 81, 78, 79, 81, 69, 71, 73, 74, 76, 78, 79], D); run([78, 74, 76, 78, 66, 67, 69, 71, 69, 67, 69, 66, 67, 69], D);
    run([67, 71, 69, 67, 66, 64, 66, 64, 62, 64, 66, 67, 69, 71], D); run([67, 71, 69, 71, 73, 74, 69, 71, 73, 74, 76, 78, 79, 81], D); }
  const LAST = NOTES.findIndex((n) => n.t >= T0 + 22 - 1e-6); // le rebond dans le bassin central
  const BN = NOTES.slice(0, LAST + 1); // les rebonds ; les 13 notes suivantes sont les ondes qui partent du centre
  const NV = 24, WHITE = 23.62;        // 24 améliorations ; retour au monde gris (l'image 0 vaut t = 24)
  const NAMES = ['COLOR', 'LIGHT', 'SHADOWS', 'GLASS', 'WATER', 'REFLECTIONS', 'REAL STONE', 'FLOWERS', 'LEAVES', 'CLOUDS', 'WATERFALLS', 'SUNSET', 'PETALS', 'KOI', 'NIGHT', 'STARS', 'GLOW', 'FIREFLIES', 'MOON', 'LANTERNS', 'AURORA', 'JELLYFISH', 'STARDUST', 'GALAXY'];

  // ── la spirale : vue d'en haut une spirale logarithmique (une galaxie), de côté un entonnoir ──
  const R0 = 18, RE = 2.6, BR = 0.42;
  const sp = (n, k) => (k < 8 ? 4.2 : k < 24 ? 3.05 : n.d > 0.2 ? 2.0 : 1.38), dr = (n, k) => (k < 8 ? 1.45 : k < 24 ? 1.0 : n.d > 0.2 ? 0.5 : 0.36);
  const S = [0], Y = [0]; for (let k = 0; k < LAST; k++) { S.push(S[k] + sp(BN[k], k)); Y.push(Y[k] - dr(BN[k], k)); }
  const ST = S[LAST - 1], K = (R0 - RE) / ST;
  const rad = (s) => R0 - K * s, ang = (s) => Math.log(R0 / rad(s)) / K; // dθ = ds / r
  const at = (s) => { const r = rad(s), a = ang(s); return [Math.cos(a) * r, Math.sin(a) * r]; };
  const POOLS = BN.map((n, k) => { if (k === LAST) return { k, x: 0, z: 0, y: Y[k] - 0.6, R: 1.75, t: n.t, s: S[k], u: 1 };
    const [x, z] = at(S[k]); return { k, x, z, y: Y[k], R: k < 8 ? 1.62 : k < 24 ? 1.22 : n.d > 0.2 ? 0.80 : 0.60, t: n.t, s: S[k], u: k / LAST }; });

  // ── la bille ──
  const seg = (t) => { let k = -1; while (k + 1 < BN.length && t >= BN[k + 1].t - 1e-9) k++; return k; };
  function ball(t) {
    if (t >= WHITE) t -= DUR;
    const k = seg(t);
    if (k === LAST) { const p = POOLS[LAST], u = t - p.t; return { x: 0, z: 0, y: p.y + BR + 0.55 * Math.abs(Math.sin(u * 4.2)) * Math.exp(-u * 1.6), k, u, sq: 0.25 * Math.exp(-u * 14), vy: 0 }; }
    const a = k < 0 ? { s: -4.2, y: 1.45, t: T0 - 1 } : POOLS[k], b = POOLS[k + 1], T = b.t - a.t, u = t - a.t, H = a.y - b.y, rise = k < 8 ? 1.35 : k < 24 ? 0.75 : T > 0.2 ? 0.32 : 0.18;
    const g = ((Math.sqrt(2 * rise) + Math.sqrt(2 * (rise + H))) / T) ** 2, v = Math.sqrt(2 * g * rise);
    let x, z; if (k + 1 === LAST) { x = lerp(a.x, 0, u / T); z = lerp(a.z, 0, u / T); } else [x, z] = at(lerp(a.s, b.s, u / T));
    const near = Math.min(k < 0 ? 9 : u, T - u);
    return { x, z, y: a.y + BR + v * u - g * u * u / 2, k, u, vy: (v - g * u) / v, sq: 0.24 * Math.exp(-near * 26) * (k < 0 && u < T / 2 ? 0 : 1) - 0.10 * Math.exp(-Math.abs(near - 0.09) * 18) };
  }
  // ── la caméra : elle suit la descente (jamais le rebond), puis s'envole au-dessus de la galaxie et plonge au centre ──
  const flow = (t) => { const k = Math.min(seg(t), LAST - 2), a = k < 0 ? { s: -4.2, y: 1.45, t: T0 - 1 } : POOLS[k], b = POOLS[k + 1], u = (t - a.t) / (b.t - a.t); return [lerp(a.s, b.s, Math.min(u, 1)), lerp(a.y, b.y, Math.min(u, 1))]; };
  function smooth(t) { let s = 0, y = 0, w = 0; for (let i = -12; i <= 12; i++) { const q = Math.exp(-i * i / 50), f = flow(t + i * 0.05); s += f[0] * q; y += f[1] * q; w += q; } return [s / w, y / w]; }
  const heading = (t) => { const s = smooth(t)[0], a = ang(s); return Math.atan2(Math.cos(a), -Math.sin(a)); }; // direction de marche (azimut atan2(z, x))
  const PULL = 16.35, DIVE = 22.15;
  function cam(t) {
    if (t >= WHITE) t -= DUR;
    const [s, y] = smooth(Math.min(t, 21)), [x, z] = at(s), h = heading(Math.min(t, 21)), T = [Math.cos(h), Math.sin(h)], I = [-x, -z].map((v) => v / Math.hypot(x, z));
    const up = sm((t - 9.3) / 1.3), sky = sm((t - 8.4) / 2.0), near = 1 - 0.12 * sm((t - 7.5) / 2);
    const B = lerp(6.0, 6.3, sky) * near, U = lerp(5.3, 3.5, sky) - 0.45 * up, O = lerp(1.7, 1.2, sky), A = lerp(1.2, 3.0, sky), J = lerp(0.0, 0.3, sky), D = lerp(0.35, 0.15, sky) - 0.55 * up;
    const pos = [x - T[0] * B - I[0] * O, y + U, z - T[1] * B - I[1] * O], tar = [x + T[0] * A + I[0] * J, y - D + 0.4, z + T[1] * A + I[1] * J];
    let fov = 1.08;
    if (t > PULL) {
      const w = sm((t - PULL) / 3.9) ** 0.9, a = 2.2 + (t - PULL) * 0.17, dive = clamp((t - DIVE) / (WHITE - DIVE)), dv = dive * dive * (1.6 - 0.6 * dive), yc = POOLS[LAST].y, rr = lerp(21, 0.6, dv), top = [Math.cos(a) * rr, lerp(yc + 88, yc + 2.2, dv), Math.sin(a) * rr], tt = [0, lerp(yc + 10, yc, sm(dv * 1.6)), 0];
      for (let i = 0; i < 3; i++) { pos[i] = lerp(pos[i], top[i], w); tar[i] = lerp(tar[i], tt[i], sm((t - PULL) / 2.6)); }
      fov = lerp(1.08, 0.98, w) + 0.35 * dv;
    }
    return { pos, target: tar, fov };
  }
  // ── les améliorations : chaque rebond envoie une onde ──
  const waveR = (k, u) => { const q = u / (k < 8 ? 0.85 : 0.5); return u < 0 ? -1 : 0.4 + 6 * q + 30 * q * q * q; }; // rayon de l'onde dans le monde
  function ver(t) { if (t >= WHITE) t -= DUR; return Math.min(NV, seg(t) + 1); }
  const LINE1 = 19.6, LINE2 = 20.7;
  const P = { DUR, T0, NOTES, BN, LAST, NV, WHITE, NAMES, POOLS, BR, R0, RE, K, ST, rad, ang, at, seg, ball, cam, smooth, heading, waveR, ver, PULL, DIVE, LINE1, LINE2, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = P; else window.PLAN = P;
})();
