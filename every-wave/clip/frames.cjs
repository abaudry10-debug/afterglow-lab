// L'état de chaque image (caméra, vague, Pixel) → un fichier binaire lu par le moteur C++.
//   node every-wave/clip/frames.cjs film/every-wave/frames.bin
const fs = require('fs'), path = require('path'), P = require('../plan.js'), { clamp, sm, lerp, h1, n1 } = P;
const buf = fs.readFileSync(path.join(__dirname, '../water/breaker.bin')), nt = buf.readInt32LE(0), M = 1024, F = new Float32Array(buf.buffer.slice(buf.byteOffset + 8, buf.byteOffset + buf.length)), row = 1 + M * 5;
const col = (tau) => { tau = Math.min(tau, F[(nt - 3) * row]); let k = 0; while (k < nt - 4 && F[(k + 1) * row] <= tau) k++; const f = clamp((tau - F[k * row]) / (F[(k + 1) * row] - F[k * row])), g = (j, c) => lerp(F[k * row + 1 + j * 5 + c], F[(k + 1) * row + 1 + j * 5 + c], f); return g; };
function lower(tau, X) { const g = col(tau); for (let j = M - 2; j > 0; j--) if (g(j, 0) <= X) { const x0 = g(j, 0), x1 = g(j + 1, 0), w = (X - x0) / Math.max(1e-6, x1 - x0); return [lerp(g(j, 1), g(j + 1, 1), w), (g(Math.min(M - 1, j + 3), 1) - g(j - 2, 1)) / (g(Math.min(M - 1, j + 3), 0) - g(j - 2, 0))]; } return [0, 0]; }
const crest = (tau) => { const g = col(tau); let b = 0, y = -1; for (let j = 0; j < M; j++) if (g(j, 1) > y) { y = g(j, 1); b = j; } return g(b, 0); };
const G = 9.81, key = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const [a, p] = K[i - 1], [b, q] = K[i]; return lerp(p, q, (t - a) / (b - a)); } return K[K.length - 1][1]; };
const keyS = (t, K) => { // courbe lisse (Catmull) à travers des clés
  if (t <= K[0][0]) return K[0][1]; const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 1; while (t >= K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i], h = b - a, u = (t - a) / h, sl = (j) => { if (j <= 0 || j >= n - 1) return 0; const l = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), r = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); }; const m0 = sl(i - 1) * h, m1 = sl(i) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * q + (u3 - u2) * m1; };
const V = { add: (a, b, s = 1) => a.map((x, i) => x + b[i] * s), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm: (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
// ── la 20e vague : quand elle monte, où est Pixel ──
const K20 = { tau: [[19, 5.4], [20.4, 6.4], [21.2, 7.10], [22.1, 7.66], [23.0, 8.14], [24.0, 8.37], [26.0, 8.415], [27.7, 8.425]], dist: [[19, 4.6], [20.4, 2.9], [21.3, 1.45], [22.1, 0.78], [23.0, 0.42], [24.2, 0.30], [27.7, 0.28]], slow: [[19, 1], [21.8, 1], [22.8, 0.42], [27.7, 0.38]], V: [[19, 1.5], [21.5, 3], [23, 13], [27.7, 13.5]] };
const CL = []; { let tp = 0, sc = 0; for (let i = 0; i <= 30 * 9; i++) { const t = 19 + i / 30, s = key(t, K20.slow); CL.push([tp, sc]); tp += s / 30; sc += key(t, K20.V) * s / 30; } }
const clock = (t) => { const x = clamp((t - 19) * 30, 0, CL.length - 1.001), i = Math.floor(x); return [0, 1].map((k) => lerp(CL[i][k], CL[i + 1][k], x - i)); };
const HT = (v) => { const S = P.Hv(v) / 0.6; return lower(P.TE, P.XT)[0] * S; };
function state(v, t) {
  const s = new Float32Array(40), H = P.Hv(v), S = H / 0.6; s[0] = v; s[3] = H; s[31] = 1; s[14 + 1] = 1;
  let tau, Xp, tp, slow, scroll, kap, obl;
  if (v < 20) { const u = v === 1 && t > 14 ? t - P.DUR : t - (v - 1); tau = P.TE - P.DTAU * (P.UT - u); Xp = P.XT - P.CP * (P.TE - tau); if (tau > P.TE) tau = P.TE + 0.30 * (1 - Math.exp(-(tau - P.TE) / 0.30)); /* après le choc, la vague se fige presque : seules les gouttes volent */ const w = Math.sqrt(S / G); tp = tau * w; slow = P.DTAU * w; const q = sm((v - 6) / 13); kap = v < 6 ? 0 : lerp(-0.04, -0.12, q) / H; s[33] = lerp(0.22, 0.05, q); obl = 0; scroll = 1.2 * tp;
    const [y, sl] = lower(Math.min(tau, P.TE), Xp); let Y = y * S, air = 0, hop = 0; const h0 = v === 1 ? 0 : HT(v - 1), vy = 2.3 + 0.12 * v, gg = 12 + 0.8 * v;
    if (v > 1) { const f = h0 + vy * Math.max(0, u) - gg * u * u / 2; if (f > Y && u < 0.6) { Y = f; air = 1; hop = u; } let q = u; if (!air) { let lo = 0, hi = 0.6; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, tm = P.TE - P.DTAU * (P.UT - m); if (h0 + vy * m - gg * m * m / 2 > lower(Math.min(tm, P.TE), P.XT - P.CP * (P.TE - tm))[0] * S) lo = m; else hi = m; } q = u - lo; s[17] = 0.26 * Math.exp(-q * 9) * Math.cos(q * 20); } else s[17] = -0.10; }
    s[9] = Y; const ang = air ? lerp(-0.25, 0.30, sm(hop / 0.35)) : Math.atan(-sl) * 0.85 * 0 + 0; const N = V.norm([-(-sl), 1, 0].map((x, i) => (i === 0 ? sl : x))); // la vague monte vers la droite de l'écran
    const hd = v < 6 ? 0 : 0.35 + 0.35 * sm((v - 6) / 8); // il se tourne vers nous
    let up = air ? V.norm([0.25 * Math.sin(hop * 9), 1, 0]) : V.norm([lerp(0, N[0], 0.8), 1, 0]); let f = [-Math.cos(hd), 0, Math.sin(hd)]; f = V.norm(V.add(f, up, -V.dot(f, up))); if (air) { const k = 0.35 * Math.cos(Math.min(1, hop / 0.4) * Math.PI); f = V.norm(V.add(f, up, k)); up = V.norm(V.add(up, f, -V.dot(up, f))); }
    s.set(f, 11); s.set(up, 14); s[22] = air; s[18] = 0.25 + 0.35 * Math.abs(n1(t * 7)) * 1; s[19] = air ? 0.3 : 0.15 * sm(u * 2 - 0.6); s[21] = 1; s[23] = v < 14 ? 1 : 0.72; s[30] = 0.78;
  } else {
    tau = keyS(t, K20.tau); const d = keyS(t, K20.dist); [tp, scroll] = clock(t); slow = key(t, K20.slow); Xp = crest(tau) + d; kap = -0.030 * sm((t - 20.4) / 1.4); obl = 0.22; const ride = sm((t - 21.6) / 1.4);
    const [y, sl] = lower(tau, Xp); let Y = y * S; const u = t - 19, h0 = HT(19), f0 = h0 + 3 * u - 14 * u * u / 2; let air = 0; if (f0 > Y && u < 0.8) { Y = f0; air = 1; } s[9] = Y + (air ? 0 : 0.05 * Math.sin(t * 3.1) * (1 - ride)); if (!air && u < 2) { const q = u - 0.55; s[17] = 0.26 * Math.exp(-Math.max(0, q) * 7) * Math.cos(q * 18); }
    const turn = sm((t - 19.35) / 0.9), hd = lerp(0.7, -Math.PI / 2 + 0.10, turn) - 0.10 * Math.sin((t - 22) * 1.7) * ride, up = V.norm([0.62 * sl * ride + 0.05 * Math.sin(t * 2.2), 1, 0]); let f = [-Math.cos(hd), 0, Math.sin(hd)]; f = V.norm(V.add(f, up, -V.dot(f, up))); s.set(f, 11); s.set(up, 14);
    s[22] = air; s[18] = 0.15 + ride * (0.45 + 0.25 * n1(t * 6)); s[20] = 0.42 * sm((t - 20.25) / 0.2) * (1 - sm((t - 20.95) / 0.2)); s[19] = 0.30 * sm((t - 20.9) / 0.3) * (1 - sm((t - 22.6) / 0.6)); s[21] = t < 20.2 || t > 23 ? 1 : 0.15; s[23] = lerp(0.12, 0.8, sm((t - 20.4) / 1.6)); s[30] = 1; s[26] = sm((t - 23.0) / 0.5); s[29] = clamp((t - 26.15) / 0.95); s[32] = sm((t - 19.7) / 0.3) * (1 - sm((t - 21.3) / 0.4));
  }
  s[1] = tau; s[2] = kap; s[4] = Xp; s[5] = obl; s[6] = tp; s[7] = scroll; s[27] = slow; return s;
}
// ── la caméra, la même pour les deux versions affichées ──
const FOV = 1.0;
function camera(t) {
  const T0 = t >= P.END ? t - P.DUR : t, k = clamp(T0, -0.7, 19), H = 2.2 + 0.2 * k, D = lerp(2.5, 2.25, sm((k - 5) / 13)) * H, psi = -0.13 * sm((k - 5) / 9), py = 1385, px = 400, TY = Math.tan(FOV / 2);
  let pos = [Math.sin(psi) * D, 0.30 * H, Math.cos(psi) * D], yaw = -psi - Math.atan((px - 540) / 960 * TY), pitch = Math.atan((py - 960) / 960 * TY) - Math.atan(pos[1] / D), fov = FOV;
  const o = t >= P.END ? 0 : sm((t - 19.1) / 1.5); if (o > 0) { const st = state(20, t), dy = st[9], K = (...k) => keyS(t, k); // le final : on recule pour voir la vague monter, puis on entre dans le tube avec Pixel
    const q = [K([19, -0.6], [20.5, -1.6], [21.7, -3.4], [22.9, -1.7]), dy * K([20.5, 1], [21.7, 0.55], [22.9, 1]) + K([19, 1.35], [20.5, 1.3], [21.7, 1.5], [22.9, 1.75]), K([19, 5.6], [20.5, 8.5], [21.7, 12.5], [23.0, 6.4])];
    pos = pos.map((x, i) => lerp(x, q[i], o)); yaw = lerp(yaw, K([19, 0.08], [20.4, 0.14], [21.5, 0.50], [22.0, 0.50], [23.0, 0.20]), o); pitch = lerp(pitch, K([19, -0.02], [20.4, 0.02], [21.6, 0.26], [22.9, 0.10]), o); fov = lerp(FOV, K([19, 1.05], [20.5, 1.12], [21.7, 1.22]), o); }
  let a = 0, f = 15; const n = P.T.filter((x) => t >= x).length; if (n && t < 19.8) { const q = t - P.T[n - 1]; a = (0.002 + 0.0009 * n) * Math.exp(-q * 6); } if (t > 21 && t < P.END) { a = 0.004 * sm((t - 21) / 1.5) + 0.02 * sm((t - 25.9) / 0.8); f = 6; }
  return [...pos, yaw + a * n1(t * f + 3), pitch + a * n1(t * f + 57), fov];
}
const project = (c, p) => { const d = [0, 1, 2].map((i) => p[i] - c[i]), cy = Math.cos(c[3]), sy = Math.sin(c[3]), cp = Math.cos(c[4]), sp = Math.sin(c[4]), f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = V.cross(r, f), z = V.dot(d, f), k = 960 / Math.tan(c[5] / 2) / z; return [540 + V.dot(d, r) * k, 960 - V.dot(d, u) * k]; };
if (require.main === module) {
  const n = P.DUR * P.FPS, HD = 16, o = new Float32Array(n * (HD + 80)); for (let i = 0; i < n; i++) { const t = i / P.FPS, v = P.ver(t), c = camera(t), H = P.Hv(v.a), lip = v.a < 20 ? project(c, [-(4.72 - P.XT) * H / 0.6, 0.1 * H, 0]) : [540, 1100]; const b = i * (HD + 80); o.set([t, ...c, v.a, v.b, v.u, ...lip, v.k], b); o.set(state(v.a, v.a === 1 ? t : t), b + HD); o.set(state(v.b, t), b + HD + 40); }
  const out = process.argv[2] || 'film/every-wave/frames.bin'; fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.concat([Buffer.from(new Int32Array([n, HD, 40]).buffer), Buffer.from(o.buffer)])); console.log(`${n} images → ${out}`);
  if (process.argv[3]) for (const t of process.argv[3].split(',').map(Number)) { const v = P.ver(t), s = state(v.b, t); console.log(t, 'v', v.a, v.b, v.u.toFixed(2), 'tau', s[1].toFixed(2), 'Xp', s[4].toFixed(2), 'y', s[9].toFixed(2), 'up', [...s.slice(14, 17)].map((x) => x.toFixed(2)).join(), 'cam', camera(t).map((x) => x.toFixed(2)).join()); }
}
module.exports = { state, camera, project, lower, col, M };
