// La course : 1 000 chiens, 8 couleurs, une vraie simulation (aucun gagnant écrit à l'avance).
// Chaque chien a la même intelligence ; seuls changent sa place, sa vitesse, son adresse, tirés au sort sans regarder sa couleur.
// Déterministe : même graine = même course, dans la page comme dans Node (le son lit les mêmes événements).
(function () {
  const G = 24, DT = 1 / 60, CELL = 2.5, ROWS = 57, Z4 = 145.5, PITCH = 7, Y0 = 0, N = 1000;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ── le parcours ── le sol qui s'effondre derrière la meute (temps de chute d'une ligne z)
  const FRONT = [[0, 0.9], [22, 3.6], [57.5, 7.3], [105, 12.5], [142.5, 15.6], [200, 20.4]];
  const frontT = (z) => { for (let i = 1; i < FRONT.length; i++) if (z <= FRONT[i][0]) { const a = FRONT[i - 1], b = FRONT[i]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); } return 99; };
  const ROT = [{ z: 68.5, x: -1.5, R: 6.9, w: 1.75, a0: 0.4, arms: 2 }, { z: 88, x: 1.5, R: 6.9, w: -1.8, a0: 1.3, arms: 2 }]; // bras tournants
  const PEN = [ // marteaux (h) et boulets (b) qui se balancent d'un bord à l'autre
    { z: 78.5, L: 15, H: 16.2, A: 0.80, w: 2.0, p: 0.3, r: 1.9, k: 'h' }, { z: 98.5, L: 15, H: 16.2, A: 0.80, w: 2.0, p: 2.2, r: 1.9, k: 'h' },
    { z: 114, L: 16, H: 17.2, A: 0.72, w: 1.8, p: 1.0, r: 1.6, k: 'b' }, { z: 123.5, L: 16, H: 17.2, A: 0.72, w: 1.8, p: 3.0, r: 1.6, k: 'b' }, { z: 133, L: 16, H: 17.2, A: 0.72, w: 1.8, p: 5.0, r: 1.6, k: 'b' }];
  const penPos = (q, t) => { const a = q.A * Math.sin(q.w * t + q.p); return { a, x: q.L * Math.sin(a), y: q.H - q.L * Math.cos(a), v: q.L * q.A * q.w * Math.cos(q.w * t + q.p) }; };
  const DISC = { z: Z4 + 7 * PITCH + 8.6, y: 12.8, s: 1.42 }, NR = 7;
  const rowY = (k) => 1.5 * (k + 1);
  // la lave monte
  const lavaY = (t) => -9 + 19.2 * Math.pow(clamp((t - 12) / 9.3), 1.25);

  function course(R) {
    const P = [], grid = [];
    for (let r = 0; r < ROWS; r++) {
      const z = (r + 0.5) * CELL, w = r < 23 ? 12 : r < 42 ? 7 : 0, row = { x0: -(w - 1) / 2 * CELL, w, id: [] };
      if (w) for (let c = 0; c < w; c++) { row.id.push(P.length); P.push({ k: r < 23 ? 0 : 1, x: row.x0 + c * CELL, y: 0, z, hx: CELL / 2, hz: CELL / 2, r, c, fall: frontT(z) + (R() - 0.5) * 0.35 }); }
      else for (const x of [-7.5, 0, 7.5]) { row.id.push(P.length); P.push({ k: 2, x, y: 0, z, hx: CELL / 2, hz: CELL / 2, r, c: 0, fall: frontT(z) + (R() - 0.5) * 0.2 }); }
      grid.push(row);
    }
    // des dalles lâchent aussi au milieu de la foule
    const holes = [[14.5, 0.45, 7], [6, 0.3, 7], [7, 0.9, 9], [10, 1.6, 9], [13, 2.4, 10], [15, 3.0, 11], [17, 3.6, 10], [19, 4.2, 10], [21, 4.8, 8]];
    for (const [r0, t, n] of holes) for (let i = 0; i < n; i++) { const r = clamp(Math.round(r0 + (R() - 0.5) * (r0 === 14.5 ? 2.4 : 7)), 1, 22), c = Math.floor(R() * 12), p = P[grid[r].id[c]]; p.fall = Math.min(p.fall, t + R() * 0.7); }
    const st = [];
    for (let k = 0; k < NR; k++) { const xs = k % 2 ? [-3.7, 3.7] : [-7, 0, 7], z = Z4 + k * PITCH; st.push(xs.map((x) => { P.push({ k: 3, x, y: rowY(k), z, hx: 2.3, hz: 2.2, r: k, fall: frontT(z) + 0.4 + (R() - 0.5) * 0.5 }); return P.length - 1; })); }
    const hex = []; for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) if (Math.abs(q + r) <= 4) hex.push([q, r]);
    const ring = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    const side = R() < 0.5, ord = hex.map(([q, r]) => { let o = ring(q, r) + R() * 1.7; const key = q + ',' + r; if (key === '0,0') o = -1; if (key === '-1,0') o = side ? -3 : -2; if (key === '1,0') o = side ? -2 : -3; return { q, r, o }; }).sort((a, b) => b.o - a.o);
    const dt = []; ord.forEach((h, i) => { const n = ord.length, left = n - i; let f; if (left > 3) { const u = i / (n - 4); f = 18.9 + 2.5 * Math.pow(u, 0.92); } else f = [0, 99, 23.05, 21.75][left]; h.fall = f; P.push({ k: 4, x: DISC.s * Math.sqrt(3) * (h.q + h.r / 2), z: DISC.z + DISC.s * 1.5 * h.r, y: DISC.y, hx: 0, hz: 0, r: ring(h.q, h.r), fall: f, left }); dt.push(P.length - 1); });
    return { P, grid, st, disc: dt };
  }
  const inHex = (dx, dz, s) => { dx = Math.abs(dx); dz = Math.abs(dz); return dx <= s * 0.866 && dz + dx * 0.577 <= s; };

  function run(seed, o = {}) {
    const R = rng(seed), C = course(R), P = C.P, FPS = o.fps ?? 60, TEND = o.end ?? 25, NF = Math.round(TEND / DT) + 1, rec = o.rec !== false;
    const D = [], ev = [], cols = []; for (let i = 0; i < N; i++) cols.push(i % 8); for (let i = N - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cols[i], cols[j]] = [cols[j], cols[i]]; }
    const NX = 29, NZ = Math.ceil(N / NX);
    for (let i = 0; i < N; i++) { const a = i % NX, b = Math.floor(i / NX); D.push({ i, c: cols[i], x: (a - (NX - 1) / 2) * 0.98 + (b % 2 ? 0.25 : -0.25) + (R() - 0.5) * 0.85, z: 3 + b * 0.93 + (R() - 0.5) * 0.8, y: 0, vx: 0, vy: 0, vz: 8, st: 0, sp: 9.0 + R() * 1.1, sk: R(), lane: 0, yaw: 0, pit: 0, rol: 0, wp: 0, wr: 0, ph: R() * 6.28, sq: 0, gr: true, tm: 0, dec: -1, dead: 99, tgt: -1, think: 0, row: -1, off: R() - 0.5, splash: false }); D[i].lane = D[i].x / 14.5; }
    const F = rec ? { A: new Float32Array(NF * N * 9) } : null, alive = new Int16Array(NF), byCol = new Int16Array(NF * 8);
    const pieceAt = (x, z, t) => { // le morceau de sol sous (x, z), s'il tient encore
      if (z < 0) return -1;
      if (z < ROWS * CELL) { const r = Math.floor(z / CELL), g = C.grid[r]; let id = -1; if (g.w) { const c = Math.round((x - g.x0) / CELL); if (c < 0 || c >= g.w) return -1; id = g.id[c]; } else for (const j of g.id) if (Math.abs(P[j].x - x) <= CELL / 2 + 0.05) id = j; return id >= 0 && t < P[id].fall ? id : -1; }
      if (z < Z4 + 7 * PITCH - 3) { const k = Math.round((z - Z4) / PITCH); if (k < 0 || k >= NR) return -1; for (const j of C.st[k]) if (t < P[j].fall && Math.abs(P[j].x - x) <= P[j].hx && Math.abs(P[j].z - z) <= P[j].hz) return j; return -1; }
      for (const j of C.disc) if (t < P[j].fall && inHex(x - P[j].x, z - P[j].z, DISC.s)) return j; return -1;
    };
    const knows = (d, id, t) => id >= 0 && t < P[id].fall - 0.10 - 0.32 * d.sk; // les plus adroits voient la dalle trembler plus tôt
    const HS = 1.0, map = new Map(); let left = N;
    const tumble = (d, vx, vy, vz, why, t) => { d.st = 1; d.gr = false; d.vx = vx; d.vy = vy; d.vz = vz; d.wp = (R() - 0.5) * 22; d.wr = (R() - 0.5) * 22; d.tm = 0; ev.push({ t, k: why, x: d.x, y: d.y, z: d.z, c: d.c }); };
    const die = (d, t) => { if (d.dead < 99) return; d.dead = t; left--; ev.push({ t, k: 'out', x: d.x, y: d.y, z: d.z, c: d.c }); };
    for (let f = 0; f < NF; f++) {
      const t = f * DT, lv = lavaY(t);
      map.clear(); for (const d of D) { if (d.st === 3 || d.y < -3) continue; const k = Math.floor(d.x / HS) * 4096 + Math.floor(d.z / HS); const l = map.get(k); if (l) l.push(d); else map.set(k, [d]); }
      for (const d of D) {
        if (d.st === 3) continue;
        const id = pieceAt(d.x, d.z, t), fy = id >= 0 ? P[id].y : -99;
        if (d.st === 0) {
          if (d.gr) {
            if (id < 0 || d.y < fy - 0.6) { d.gr = false; d.wp = 2 + R() * 5; d.wr = (R() - 0.5) * 6; }
            else {
              d.y = fy; let vx = 0, vz = d.sp, k = 9;
              if (d.z < 142.5) {
                const zz = d.z + 7, w = zz < 57 ? 14.3 : 8.1; let tx = d.lane * w;
                if (d.z > 93) { const b = d.lane < -0.33 ? -7.5 : d.lane > 0.33 ? 7.5 : 0; tx = b + d.off * 1.0; }
                vx = clamp((tx - d.x) * 1.7, -5.5, 5.5);
                if (d.z > 93 && d.z < 107 && Math.abs(tx - d.x) > 0.8) vz *= 0.55; if (d.z > 104) vx = clamp((tx - d.x) * 4, -5.5, 5.5);
                // les trous : contourner, sinon sauter
                const ahead = pieceAt(d.x + vx * 0.2, d.z + 2.1, t);
                if (d.z < 104 && !knows(d, ahead, t)) { let best = 0, bd = 99; for (const q of [-2.5, 2.5, -4.5, 4.5]) if (knows(d, pieceAt(d.x + q, d.z + 2.0, t), t) && Math.abs(q - vx * 0.3) < bd) { bd = Math.abs(q - vx * 0.3); best = q; } if (best) { vx = Math.sign(best) * 7; vz *= 0.8; } }
                const near = pieceAt(d.x + d.vx * 0.07, d.z + 0.55, t);
                if (near < 0 && d.z < 141) { let far = false; for (const q of [2.4, 3.2, 4.2]) if (pieceAt(d.x + d.vx * 0.4, d.z + q, t) >= 0) far = true; if (far && d.dec !== Math.floor(d.z)) { d.dec = Math.floor(d.z); if (R() < 0.45 + 0.5 * d.sk) { d.vy = 6.6; d.gr = false; d.sq = -0.25; } } }
                if (d.z > 139.2) { if (d.z > 141.6) jumpTo(d, C.st[0], t); }
                // les bras tournants : sauter au bon moment
                for (const q of ROT) { const dx = d.x - q.x, dz = d.z - q.z, r = Math.hypot(dx, dz); if (r > q.R + 0.3 || r < 1) continue; const a = Math.atan2(dz, dx), st = Math.PI * 2 / q.arms, th = q.a0 + q.w * t; let g = (a - th) * Math.sign(q.w); g = ((g % st) + st) % st; const eta = g / Math.abs(q.w); if (eta < 0.19 && eta > 0.10 && d.tm < t) { d.tm = t + 0.35; if (R() < 0.62 + 0.36 * d.sk) { d.vy = 6.6; d.gr = false; d.sq = -0.3; } } }
                // les marteaux et boulets : les plus adroits freinent quand l'un d'eux va passer
                for (const q of PEN) { const dz = q.z - q.r - 0.7 - d.z; if (dz < 0 || dz > 2.2) continue; const h = penPos(q, t + (dz + q.r) / 8), h2 = penPos(q, t + (dz + q.r * 2) / 8); if ((Math.abs(h.x - d.x) < q.r + 1.3 || Math.abs(h2.x - d.x) < q.r + 1.3) && d.sk > 0.12) vz *= 0.1; }
              } else if (d.z < DISC.z - 9.5) {
                const kk = Math.round((d.z - Z4) / PITCH), p = P[id]; const nx = kk + 1 < NR ? C.st[kk + 1] : null;
                if (d.row !== kk) { d.row = kk; d.off = (R() - 0.5); }
                vx = clamp((pick(d, nx, t) - d.x) * 2, -5, 5); if (Math.abs(d.x + vx * 0.1 - p.x) > p.hx - 0.4) vx = 0; vz = d.sp * 0.9;
                if (d.z > p.z + p.hz - 0.55) { if (nx) jumpTo(d, nx, t); else jumpTo(d, null, t); }
              } else { // la dernière plateforme : courir vers une dalle qui tient encore
                k = 12; const here = P[id];
                if (t > d.think || !knows(d, d.tgt, t)) { d.think = t + 0.25 + 0.4 * R(); let bs = 1e9; for (const j of C.disc) { if (!knows(d, j, t)) continue; const q = P[j], ds = Math.hypot(q.x - d.x, q.z - d.z); let cr = 0; for (const e of D) if (e.st < 2 && e !== d && e.dead === 99 && Math.abs(e.x - q.x) < 1.2 && Math.abs(e.z - q.z) < 1.2) cr++; const s = ds + cr * 0.9 + R() * 2.6 + (ds > 5.5 ? 50 : 0); if (s < bs) { bs = s; d.tgt = j; } } d.off = R() * 6.28; }
                const q = d.tgt >= 0 ? P[d.tgt] : here, tx = q.x + 0.55 * Math.cos(d.off), tz = q.z + 0.55 * Math.sin(d.off), dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz) || 1, s = Math.min(7.5, l * 6); vx = dx / l * s; vz = dz / l * s;
                if (l > 1.2 && pieceAt(d.x + dx / l * 0.55, d.z + dz / l * 0.55, t) < 0) { if (pieceAt(tx, tz, t) >= 0 && l < 5.4) { d.vy = 7.2; const T = 0.6; d.vx = dx / T * (1 + (R() - 0.5) * 0.24); d.vz = dz / T * (1 + (R() - 0.5) * 0.24); d.gr = false; d.sq = -0.3; } else { vx = vz = 0; } }
                if (t > d.tm && t > 19) { d.tm = t + 0.3 + 0.5 * R(); for (const e of D) if (e !== d && e.st === 0 && e.gr && Math.hypot(e.x - d.x, e.z - d.z) < 1.15 && R() < (t > 21.3 ? 0.85 : 0.42)) { const a = Math.atan2(e.z - d.z, e.x - d.x); e.vx = Math.cos(a) * 9; e.vz = Math.sin(a) * 9; e.vy = 3.4; e.gr = false; ev.push({ t, k: 'bump', x: e.x, y: e.y, z: e.z, c: e.c }); break; } }
              }
              if (d.gr) { const a = 1 - Math.exp(-k * DT); d.vx += (vx - d.vx) * a; d.vz += (vz - d.vz) * a; d.vy = 0; }
            }
          }
          if (!d.gr) { d.vy -= G * DT; }
        } else if (d.st === 1) { d.vy -= G * DT; }
        d.x += d.vx * DT; d.z += d.vz * DT; if (!d.gr) d.y += d.vy * DT;
        if (!d.gr && d.vy < 0) { // retomber sur quelque chose
          const j = pieceAt(d.x, d.z, t); if (j >= 0 && d.y <= P[j].y && d.y > P[j].y - 0.75) {
            d.y = P[j].y;
            if (d.st === 1) { if (d.vy < -4) { d.vy *= -0.38; d.vx *= 0.72; d.vz *= 0.72; d.wp *= 0.6; d.wr *= 0.6; } else { d.vy = 0; d.vx *= 0.86; d.vz *= 0.86; d.wp *= 0.7; d.wr *= 0.7; d.tm += DT; if (d.tm > 0.22) { d.st = 0; d.gr = true; d.tm = t + 0.2; d.sq = 0.3; } } }
            else { d.gr = true; d.vy = 0; d.sq = 0.28; d.wp = d.wr = 0; }
          }
        }
        // les coups
        if (d.st < 2 && d.y > -1 && d.z > 58 && d.z < 141) {
          for (const q of ROT) { if (d.y > 0.95 || t > frontT(q.z) - 0.4 || Math.abs(d.z - q.z) > q.R + 1) continue; const dx = d.x - q.x, dz = d.z - q.z, r = Math.hypot(dx, dz); if (r > q.R + 0.2) continue; if (r < 1.2) { d.x = q.x + dx / r * 1.25; d.z = q.z + dz / r * 1.25; continue; } for (let m = 0; m < q.arms; m++) { const th = q.a0 + q.w * t + m * Math.PI * 2 / q.arms, ux = Math.cos(th), uz = Math.sin(th), al = dx * ux + dz * uz, pe = -dx * uz + dz * ux; if (al > 0 && Math.abs(pe) < 0.45 && d.y < 0.8 && d.st === 0) { const s = q.w * r * 0.95, up = 6 + 7 * R(); tumble(d, -uz * s + (R() - 0.5) * 3 + ux * 4, up, ux * s + (R() - 0.5) * 3 + uz * 4, 'hit', t); } } }
          for (const q of PEN) { if (Math.abs(d.z - q.z) > q.r + 0.3 || t > frontT(q.z) - 1.15) continue; const h = penPos(q, t), dx = d.x - h.x, dy = d.y + 0.4 - h.y, dz = d.z - q.z; if (d.st === 0 && dx * dx + dy * dy + dz * dz < (q.r + 0.35) ** 2) tumble(d, h.v * (0.75 + 0.3 * R()), 6 + 6 * R(), dz * 3 + (R() - 0.5) * 5, 'hit', t); }
        }
        const base = d.z < 142.5 ? 0 : d.z < DISC.z - 10 ? rowY(clamp(Math.round((d.z - Z4) / PITCH), 0, 6)) : DISC.y;
        if (d.y < base - 2.2) { die(d, t); }
        if (d.y < -60 || (d.z > 139 && d.y < lv - 0.2)) { if (d.z > 139) ev.push({ t, k: 'splash', x: d.x, y: lv, z: d.z, c: d.c }); die(d, t); d.st = 3; d.end = t; }
      }
      // la foule : les chiens se poussent
      for (const d of D) { if (d.st !== 0 || !d.gr) continue; const cx = Math.floor(d.x / HS), cz = Math.floor(d.z / HS); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = map.get((cx + a) * 4096 + cz + b); if (l) for (const e of l) { if (e.i <= d.i || e.st !== 0 || !e.gr) continue; const dx = e.x - d.x, dz = e.z - d.z, r2 = dx * dx + dz * dz; if (r2 < 0.64 && r2 > 1e-6) { const r = Math.sqrt(r2), p = (0.8 - r) * 0.22 / r; d.x -= dx * p; d.z -= dz * p; e.x += dx * p; e.z += dz * p; } } } }
      // l'allure
      for (let i = 0; i < N; i++) { const d = D[i]; const sp = Math.hypot(d.vx, d.vz); if (d.st === 0 && sp > 0.8) { let w = Math.atan2(d.vx, d.vz) - d.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); d.yaw += w * 0.16; }
        d.sq *= 0.86; d.ph += (d.st === 0 && d.gr ? 6 + sp * 1.9 : 12) * DT;
        const lost = d.st === 1 || (d.st === 0 && !d.gr && d.dead < 99); if (lost) { d.pit += d.wp * DT; d.rol += d.wr * DT; } else if (!d.gr) { d.pit += (-d.vy * 0.055 - d.pit) * 0.25; d.rol *= 0.8; } else { d.pit = Math.atan2(Math.sin(d.pit), Math.cos(d.pit)) * 0.8; d.rol = Math.atan2(Math.sin(d.rol), Math.cos(d.rol)) * 0.8; }
        if (rec) { const q = (f * N + i) * 9; F.A[q] = d.x; F.A[q + 1] = d.st === 3 ? -999 : d.y; F.A[q + 2] = d.z; F.A[q + 3] = d.yaw; F.A[q + 4] = d.pit; F.A[q + 5] = d.rol; F.A[q + 6] = d.ph; F.A[q + 7] = d.sq; F.A[q + 8] = lost ? 2 : d.gr ? Math.min(1, sp / 6) : 3; }
        if (d.dead === 99) byCol[f * 8 + d.c]++; }
      alive[f] = left;
      if (o.stop && left <= 1) break;
    }
    function pick(d, nx, t) { if (!nx) return d.off * 6; let b = 0, bd = 99; for (const j of nx) { const q = Math.abs(P[j].x - d.x - d.off * 5); if (t < P[j].fall && q < bd) { bd = q; b = P[j].x; } } return clamp(d.x, b - 1.6, b + 1.6); }
    function jumpTo(d, nx, t) { let tx, tz, ty; if (nx) { let j = -1, bd = 99; for (const q of nx) { const e = Math.abs(P[q].x - d.x - d.off * 4); if (e < bd) { bd = e; j = q; } } const p = P[j]; tx = clamp(d.x, p.x - 1.5, p.x + 1.5); tz = p.z - 0.8; ty = p.y; } else { tx = clamp(d.x, -5, 5) * 0.8; tz = DISC.z - 6.3; ty = DISC.y; } const vy = 9.6, h = ty - d.y, T = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * G * h))) / G, er = () => 1 + (R() + R() + R() - 1.5) * (0.25 - 0.15 * d.sk); d.vy = vy; d.vx = (tx - d.x) / T * er(); d.vz = (tz - d.z) / T * er(); d.gr = false; d.sq = -0.3; }
    const win = D.filter((d) => d.dead === 99), last = [...D].sort((a, b) => b.dead - a.dead);
    return { seed, C, D, F, ev, alive, byCol, NF, DT, N, last, win };
  }
  const API = { run, penPos, ROT, PEN, DISC, frontT, lavaY, CELL, Z4, PITCH, G, N, DT, rowY, rng };
  if (typeof module !== 'undefined') module.exports = API; else window.SIM = API;
})();
