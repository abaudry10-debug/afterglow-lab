// Le plan du clip « Why do trees POP IN? » : durée, étapes, caméra, réglages du moteur, pops repérés.
// 96 BPM, une mesure (2,5 s) par étape. Une seule caméra, sans coupe ; la fin rejoint le début (la vidéo boucle).
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const WD = typeof window !== 'undefined' ? window.WORLD : require('./world.js');
  const DUR = 25, BPM = 96, BAR = 2.5;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const ease = (v) => { v = clamp(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
  const lerp = (a, b, u) => a + (b - a) * u;

  const STEPS = [
    { k: 1, name: '1 TREE', line: 'Every needle is made of triangles.' },
    { k: 2, name: '\u00d7 1,000,000', line: 'A whole forest. Redrawn 60 times a second.' },
    { k: 3, name: 'SKIP IT', tag: 'TRICK 1', line: 'Not on your screen? Not drawn.' },
    { k: 4, name: 'FAR = SIMPLE', tag: 'TRICK 2', line: 'Far trees get cheaper models.' },
    { k: 5, name: 'A PHOTO', tag: 'TRICK 3', line: 'Very far: a flat picture of a tree.' },
    { k: 6, name: 'THE POP', line: 'The model switches. You see it jump.' },
    { k: 7, name: 'THE FIX', tag: 'TRICK 4', line: 'Blend the switch. Do it far away.' },
  ];
  const S0 = (k) => BAR * k; // début de l'étape k (2,5 … 17,5 s)
  const END = S0(8); // 20 s : la fin
  const SHRINK0 = 1.75, SHRINK1 = 2.45; // la forêt disparaît, il ne reste qu'un arbre
  const GROW0 = S0(2) + 0.15, GROW1 = S0(2) + 2.2; // la forêt repousse depuis lui
  const LINE1 = 20.3, LINE2 = 21.7, LINE3 = 23.0, BACK = 24.2;

  const HERO = WD.HERO, HY = WD.height(HERO.x, HERO.z);
  // la caméra du jeu, pendant les astuces 1 à 3 (vue de haut) : sur la butte, tournée vers le lac et le soleil
  const G = { pos: [20, 80, 60], target: [-40, 40, -500], fov: 1.0, asp: 9 / 16 };
  const LOD_BAD = [40, 105, 230]; // des réglages trop courts : les pops se voient (l'accroche, l'étape 6)
  const LOD_GOOD = [60, 180, 600];
  const FADE = 28;

  // la caméra : des points de passage reliés en boucle fermée (Catmull-Rom non uniforme)
  const KEYS = [
    [0.0, [60, 84, 330], [-40, 36, -500]],
    [1.4, [46, 78, 196], [-24, 42, -420]],
    [2.5, [30, 74, 66], [2, 64, 0]],
    [3.6, [8, 65, 36], [0, HY + 12, 0]],
    [4.8, [-22, 67, 27], [0, HY + 13, 0]],
    [6.2, [-60, 170, 170], [0, 40, -40]],
    [7.7, [80, 520, 980], [0, 0, -260]],
    [9.6, [40, 600, 900], [0, 0, -330]],
    [11.4, [150, 420, 720], [-20, 0, -400]],
    [13.4, [90, 200, 380], [-30, 30, -500]],
    [15.0, G.pos, G.target],
    [17.5, [18, 80, -40], [-45, 40, -560]],
    [20.0, [14, 84, -170], [-50, 30, -620]],
    [22.7, [40, 118, 70], [-45, 38, -540]],
  ];
  function crKey(t) {
    const n = KEYS.length, T = (i) => KEYS[((i % n) + n) % n][0] + DUR * Math.floor(i / n);
    let i = 0; while (i < n - 1 && t >= KEYS[i + 1][0]) i++;
    const t0 = T(i), t1 = T(i + 1), u = (t - t0) / (t1 - t0);
    const g = (j, f) => KEYS[((j % n) + n) % n][f];
    const tm = T(i - 1), tp = T(i + 2);
    const lr = (f) => [0, 1, 2].map((c) => {
      const p0 = g(i - 1, f)[c], p1 = g(i, f)[c], p2 = g(i + 1, f)[c], p3 = g(i + 2, f)[c];
      const m1 = ((p2 - p1) / (t1 - t0) + (p1 - p0) / (t0 - tm)) * 0.5 * (t1 - t0);
      const m2 = ((p3 - p2) / (tp - t1) + (p2 - p1) / (t1 - t0)) * 0.5 * (t1 - t0);
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
    });
    return { pos: lr(1), target: lr(2) };
  }
  const wrapT = (t) => ((t % DUR) + DUR) % DUR;
  function cam(t) { const k = crKey(wrapT(t)); return { pos: k.pos, target: k.target, fov: 1.0 }; }

  // ---------- les réglages du moteur à l'instant t ----------
  function lodAt(t) { // distances et fondu
    if (t < S0(1) || t >= END) return { d: t >= END ? LOD_GOOD : LOD_BAD, fade: t >= END ? FADE : 0 };
    if (t >= S0(6) && t < S0(7)) return { d: LOD_BAD, fade: 0 };
    if (t >= S0(7)) { const u = ease((t - S0(7) - 0.3) / 1.2); return { d: LOD_BAD.map((v, i) => lerp(v, LOD_GOOD[i], u)), fade: FADE * sm((t - S0(7)) / 0.3) }; }
    return { d: LOD_GOOD, fade: 0 };
  }
  function growAt(t) {
    if (t >= SHRINK0 && t < S0(1)) { const u = ease((t - SHRINK0) / (SHRINK1 - SHRINK0)); return Math.exp(lerp(Math.log(6500), Math.log(22), u)); }
    if (t >= S0(1) && t < GROW0) return 22;
    if (t >= GROW0 && t < GROW1 + 0.5) { const u = clamp((t - GROW0) / (GROW1 - GROW0)); return Math.exp(lerp(Math.log(22), Math.log(6500), Math.pow(u, 1.15))); }
    return 1e9;
  }
  // ce que le compteur montre : un mélange (en échelle log) entre deux mesures de l'image
  function counterAt(t) {
    if (t < S0(1)) return null;
    if (t < S0(2)) return { a: 'one', b: 'one', u: 0 };
    if (t < S0(3)) return { a: 'full', b: 'full', u: 0 };
    if (t < S0(4)) return { a: 'full', b: 'cull', u: ease((t - S0(3) - 0.5) / 1.3) };
    if (t < S0(5)) return { a: 'cull', b: 'lod2', u: ease((t - S0(4) - 0.3) / 1.2) };
    if (t < S0(6)) return { a: 'lod2', b: 'lod3', u: ease((t - S0(5) - 0.3) / 1.2) };
    return { a: 'live', b: 'live', u: 0 };
  }
  const isGameCamPhase = (t) => t >= S0(3) && t < S0(6);

  // le champ de la caméra du jeu et ses anneaux de distance, posés au sol (vus de haut)
  const TINT = [[0.25, 0.9, 1.0], [0.45, 1.0, 0.35], [1.0, 0.82, 0.22], [1.0, 0.42, 0.38]];
  function overlay(t, c) {
    const out = [];
    const a3 = sm((t - S0(3) + 0.1) / 0.4) * (1 - sm((t - S0(6) + 0.5) / 0.4));
    if (a3 <= 0) return out;
    const dCam = Math.hypot(c.pos[0] - G.pos[0], c.pos[1] - G.pos[1], c.pos[2] - G.pos[2]);
    const th = dCam * 0.0035;
    const y = G.pos[1] + 2;
    const fwd = [G.target[0] - G.pos[0], G.target[2] - G.pos[2]], fl = Math.hypot(...fwd); fwd[0] /= fl; fwd[1] /= fl;
    const half = Math.atan(G.asp * Math.tan(G.fov / 2));
    const dirA = (a) => [fwd[0] * Math.cos(a) - fwd[1] * Math.sin(a), fwd[0] * Math.sin(a) + fwd[1] * Math.cos(a)];
    const seg = (p, q, w, col, al) => { // une bande au sol de p à q
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w;
      const v = [[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]];
      for (const k of [0, 1, 2, 0, 2, 3]) out.push(v[k][0], y, v[k][1], col[0], col[1], col[2], al);
    };
    const tri = (p, q, r, col, al) => { for (const v of [p, q, r]) out.push(v[0], y, v[1], col[0], col[1], col[2], al); };
    const P0 = [G.pos[0], G.pos[2]], LEN = 3600;
    const gold = [1.0, 0.82, 0.24];
    // le champ (un éventail doré, translucide) et ses deux bords
    const A = dirA(-half), B = dirA(half);
    const fillA = a3 * 0.13 * (1 - sm((t - S0(4)) / 0.5) * 0.6);
    const N = 24;
    for (let i = 0; i < N; i++) { const u0 = -half + (2 * half * i) / N, u1 = -half + (2 * half * (i + 1)) / N, d0 = dirA(u0), d1 = dirA(u1); tri(P0, [P0[0] + d0[0] * LEN, P0[1] + d0[1] * LEN], [P0[0] + d1[0] * LEN, P0[1] + d1[1] * LEN], gold, fillA); }
    seg(P0, [P0[0] + A[0] * LEN, P0[1] + A[1] * LEN], th, gold, a3 * 0.95);
    seg(P0, [P0[0] + B[0] * LEN, P0[1] + B[1] * LEN], th, gold, a3 * 0.95);
    // la caméra elle-même : un petit triangle plein
    const cs = th * 9;
    tri([P0[0] - fwd[0] * cs + fwd[1] * cs * 0.7, P0[1] - fwd[1] * cs - fwd[0] * cs * 0.7], [P0[0] - fwd[0] * cs - fwd[1] * cs * 0.7, P0[1] - fwd[1] * cs + fwd[0] * cs * 0.7], [P0[0] + fwd[0] * cs * 0.6, P0[1] + fwd[1] * cs * 0.6], gold, a3);
    // les anneaux de distance (des arcs dans le champ) : étape 4 → LOD 0/1, étape 5 → + l'imposteur
    const ar = sm((t - S0(4) - 0.1) / 0.4) * (1 - sm((t - S0(6) + 0.5) / 0.4));
    const rings = [[LOD_GOOD[0], TINT[1]], [LOD_GOOD[1], TINT[2]], [LOD_GOOD[2], TINT[3]]];
    rings.forEach(([r, col], k) => {
      const al = ar * (k < 2 ? 1 : sm((t - S0(5) - 0.1) / 0.4));
      if (al <= 0) return;
      const M = 28;
      for (let i = 0; i < M; i++) { const d0 = dirA(-half + (2 * half * i) / M), d1 = dirA(-half + (2 * half * (i + 1)) / M); seg([P0[0] + d0[0] * r, P0[1] + d0[1] * r], [P0[0] + d1[0] * r, P0[1] + d1[1] * r], th * 0.8, col, al); }
    });
    return out;
  }

  // Pixel, assis au pied de l'arbre du début, tourné vers le soleil
  const DOGP = [4.4, WD.height(4.4, 4.2) - 0.02, 4.2];
  const dogYaw = 2.55;
  const DOGM = (() => { const c = Math.cos(dogYaw), s = Math.sin(dogYaw); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, DOGP[0], DOGP[1], DOGP[2], 1]); })();

  function frame(t) {
    t = wrapT(t);
    const c = cam(t);
    const L = lodAt(t);
    const st = { t, loop: DUR, cam: c, fog: 1, wind: 1, grain: 0.016, dog: DOGM, tune: { expo: 0.9, curve: 0.5, sat: 1.08 } };
    st.lodCam = isGameCamPhase(t) ? G : null;
    st.sel = { cull: true, d: L.d, fade: L.fade, grow: [HERO.x, HERO.z, growAt(t), Math.max(6, growAt(t) * 0.12)], ghost: isGameCamPhase(t) && t < S0(4), maxLod: t < S0(4) && isGameCamPhase(t) ? 0 : t < S0(5) && isGameCamPhase(t) ? 2 : null };
    if (t >= S0(1) && t < S0(2)) st.sel.solo = WD.heroIndex;
    // les fantômes (étape 3) : gris, puis ils s'effacent
    st.ghost = isGameCamPhase(t) && t < S0(4) ? 1 - sm((t - S0(3) - 0.9) / 1.0) : 0;
    st.ghostGrey = sm((t - S0(3) - 0.05) / 0.4);
    // les couleurs des niveaux (étapes 4 et 5)
    st.tint = sm((t - S0(4) - 0.1) / 0.4) * (1 - sm((t - S0(6) + 0.35) / 0.35));
    // le fil de fer de l'arbre seul (étape 1)
    st.wire = t >= S0(1) - 0.2 && t < S0(2) + 0.6 ? 0.6 * sm((t - S0(1) - 0.2) / 0.5) * (1 - sm((t - S0(2) - 0.1) / 0.5)) : 0;
    st.wireLods = [0];
    // l'ombre : autour de ce qu'on regarde
    const high = c.pos[1] > 300;
    st.shadow = { c: high ? [G.pos[0], 40, G.pos[2] - 250] : [lerp(c.pos[0], c.target[0], 0.12), 50, lerp(c.pos[2], c.target[2], 0.12)], size: high ? 1100 : 320 };
    st.ovl = overlay(t, c);
    st.counter = counterAt(t);
    st.lake = true;
    return st;
  }

  // ---------- les pops : quels arbres changent de niveau, quand (accroche et étape 6) ----------
  // Même calcul que le moteur (distance au centre de l'arbre, même seuils), image par image à 30 i/s.
  function look(e, c) {
    const f = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], fl = Math.hypot(...f); f[0] /= fl; f[1] /= fl; f[2] /= fl;
    const s = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; const sl = Math.hypot(...s); s[0] /= sl; s[1] /= sl; s[2] /= sl;
    const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
    return { f, s, u, e };
  }
  function toScreen(V, p, fov = 1.0, asp = 9 / 16) {
    const d = [p[0] - V.e[0], p[1] - V.e[1], p[2] - V.e[2]];
    const z = d[0] * V.f[0] + d[1] * V.f[1] + d[2] * V.f[2]; if (z < 1) return null;
    const ty = Math.tan(fov / 2), tx = ty * asp;
    const x = (d[0] * V.s[0] + d[1] * V.s[1] + d[2] * V.s[2]) / z / tx, y = (d[0] * V.u[0] + d[1] * V.u[1] + d[2] * V.u[2]) / z / ty;
    return [0.5 + 0.5 * x, 0.5 - 0.5 * y, z];
  }
  let POPS = null;
  function pops() {
    if (POPS) return POPS;
    const T = WD.trees, all = [];
    for (const [ta, tb] of [[0, SHRINK0], [S0(6), S0(7) + 0.4]]) {
      const c0 = cam(ta).pos, c1 = cam(tb).pos, mid = [(c0[0] + c1[0]) / 2, (c0[2] + c1[2]) / 2], R = Math.hypot(c1[0] - c0[0], c1[2] - c0[2]) / 2 + 300;
      const cand = [];
      for (let i = 0; i < WD.N_TREES; i++) if (Math.hypot(T[i * 8] - mid[0], T[i * 8 + 2] - mid[1]) < R) cand.push(i);
      let prev = null;
      for (let f = Math.round(ta * 30); f <= Math.round(tb * 30); f++) {
        const t = f / 30, c = cam(t), L = lodAt(t), V = look(c.pos, c.target);
        const cur = new Int8Array(cand.length);
        cand.forEach((i, k) => {
          const s = T[i * 8 + 3], p = [T[i * 8], T[i * 8 + 1] + 11 * s, T[i * 8 + 2]];
          const d = Math.hypot(p[0] - c.pos[0], p[1] - c.pos[1], p[2] - c.pos[2]);
          cur[k] = d < L.d[0] ? 0 : d < L.d[1] ? 1 : d < L.d[2] ? 2 : 3;
          if (prev && prev[k] !== cur[k] && L.fade === 0) {
            const sc = toScreen(V, p); if (!sc) return;
            const top = toScreen(V, [p[0], p[1] + 11 * s, p[2]]);
            const size = top ? Math.abs(sc[1] - top[1]) * 2 : 0;
            if (sc[0] > 0.14 && sc[0] < 0.86 && sc[1] > 0.42 && sc[1] < 0.8) all.push({ t, i, from: prev[k], to: cur[k], size, pos: p, sx: sc[0], sy: sc[1] });
          }
        });
        prev = cur;
      }
    }
    // garder les plus visibles, espacés d'au moins 0,2 s, au plus 6 par passage
    const chosen = [];
    for (const [ta, tb, nmax] of [[0.25, SHRINK0, 6], [S0(6) + 0.2, S0(7) - 0.2, 6]]) {
      const c = all.filter((e) => e.t >= ta && e.t < tb && e.to < e.from).sort((a, b) => b.size * (b.to === 1 ? 1.5 : 1) * (1.2 - Math.abs(b.sx - 0.5)) - a.size * (a.to === 1 ? 1.5 : 1) * (1.2 - Math.abs(a.sx - 0.5)));
      const pick = [];
      for (const e of c) { if (pick.length >= nmax) break; if (pick.every((p) => Math.abs(p.t - e.t) > 0.2 && Math.hypot(p.sx - e.sx, p.sy - e.sy) > 0.08)) pick.push(e); }
      chosen.push(...pick.sort((a, b) => a.t - b.t));
    }
    POPS = chosen;
    return POPS;
  }

  const CUE = { hook: 0, shrink: SHRINK0, grow: GROW0 };
  STEPS.forEach((S) => { CUE['step' + S.k] = S0(S.k); });
  Object.assign(CUE, { final: END, line1: LINE1, line2: LINE2, line3: LINE3, back: BACK });

  const PLAN = { DUR, BPM, BAR, STEPS, S0, END, SHRINK0, SHRINK1, GROW0, GROW1, LINE1, LINE2, LINE3, BACK, G, LOD_BAD, LOD_GOOD, TINT, frame, cam, lodAt, growAt, counterAt, pops, CUE, sm, clamp, ease, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
