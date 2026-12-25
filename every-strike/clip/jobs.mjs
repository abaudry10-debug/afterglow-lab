// Ce que le programme de rendu (render/) doit calculer : une ligne par image et par version (6 à 20). Tout le réglage de l'image est ici.
//   node every-strike/clip/jobs.mjs "9.0:9,12.6:12" [échelle=0.5] [échantillons=4] [dossier=/tmp/es] > /tmp/jobs.txt     des images fixes « instant:version »
//   node every-strike/clip/jobs.mjs all [échelle=1] [échantillons=8] > /tmp/jobs.txt                                     tout le clip → film/every-strike/r/
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../plan.js'), { clamp, sm, lerp, h1, n1 } = P;
const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), mul = (a, k) => a.map((x) => x * k), mixv = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));
const dirOf = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];

// ── Pixel : les matrices de ses neuf morceaux (corps, tête, oreilles, queue, pattes) ──
const mm = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (x, y, z, ry, rz, sx, sy, sz) => { const c = Math.cos(ry), s = Math.sin(ry), d = Math.cos(rz), e = Math.sin(rz); return [c * d * sx, e * sx, -s * d * sx, 0, -c * e * sy, d * sy, s * e * sy, 0, s * sz, 0, c * sz, 0, x, y, z, 1]; }, rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
function dog(t) {
  const d = P.dog(t), vs = 0.084, sx = 1 + d.squash * 0.5, sy = 1 - d.squash, base = mm(trs(d.x, d.y + 0.55 + 0.010 * Math.sin(t * 7) - 0.10 * d.sit, 0, 0, d.rot + 0.30 * d.sit, sx, sy, sx), trs(0, -0.55, 0, 0, 0, 1, 1, 1));
  const piv = (b, x, y, rz, ry = 0, rx = 0) => mm(mm(mm(b, trs(x, y, 0, ry, rz, 1, 1, 1)), rotX(rx)), trs(-x, -y, 0, 0, 0, 1, 1, 1)), head = piv(base, 2.5 * vs, 7.5 * vs, d.headUp - 0.18 * d.sit, 0, d.tilt), er = Math.min(1.25, d.ear);
  const leg = (f) => piv(base, (f ? 3.5 : -2.5) * vs, 3 * vs, d.air ? (f ? 0.85 : -0.85) * (0.6 + 0.4 * d.vy) : f ? -0.28 * d.sit : 0.9 * d.sit);
  const M = [base, head, piv(head, 2.3 * vs, 12 * vs, er), piv(head, 5.3 * vs, 12 * vs, er * 0.92), piv(base, -5 * vs, 6 * vs, 0.2 - 0.3 * d.ear, 0.40 * Math.sin(t * 15) * d.wag), leg(1), leg(1), leg(0), leg(0)];
  return { M: M.flatMap((m) => [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10], m[12], m[13], m[14]]), head, ears: [[2.3 * vs, 14 * vs, -2 * vs], [5.3 * vs, 14 * vs, 2 * vs]].map((p) => [0, 1, 2].map((i) => head[i] * p[0] + head[4 + i] * p[1] + head[8 + i] * p[2] + head[12 + i])) };
}
const TOP = 0.955; // la cime de l'arbre calculé, en part de sa hauteur

// ── les lumières ──
const toy = { z: lin('#39498c'), m: lin('#5668ab'), hz: lin('#93a4d8'), hs: [0, 0, 0], ambU: [0.62, 0.66, 0.78], ambD: [0.34, 0.32, 0.36], sunD: dirOf(-2.1, 0.85), sunC: [0.62, 0.56, 0.44], sunR: 0.004, exp: 1, lin: 1 };
const MOOD = {
  toy,
  grey: { z: [0.115, 0.165, 0.29], m: [0.26, 0.33, 0.45], hz: [0.60, 0.66, 0.70], hs: [0.22, 0.18, 0.10], glowAz: -0.3, glowW: 0.9, ambU: [0.36, 0.44, 0.60], ambD: [0.13, 0.13, 0.11], sunD: dirOf(-2.0, 0.62), sunC: [1.75, 1.60, 1.30], sunR: 0.03, fogK: 0.00022, fogC: [0.48, 0.55, 0.63], exp: 0.98, sat: 1.08, vig: 0.25, grain: 0.020, gdry: 0.1 },
  storm: { z: [0.040, 0.055, 0.085], m: [0.11, 0.14, 0.18], hz: [0.46, 0.50, 0.47], hs: [0.26, 0.22, 0.10], glowAz: 0.45, glowW: 0.7, ambU: [0.125, 0.150, 0.190], ambD: [0.050, 0.050, 0.044], sunD: dirOf(0.45, 0.12), sunC: [0.16, 0.15, 0.10], sunR: 0.10, fogK: 0.00045, fogC: [0.27, 0.30, 0.32], exp: 1.45, sat: 1.05, vig: 0.35, grain: 0.024, gdry: 0.25,
    c: { cUp: [0.050, 0.060, 0.080], cDn: [0.020, 0.024, 0.032], cGlow: [0.30, 0.31, 0.27], cGlowD: [Math.sin(0.45), -0.02, -Math.cos(0.45)], cSun: [0, 0, 0], cHaze: [0.27, 0.30, 0.32], cHazeK: 0.00042 } },
  sunset: { z: [0.030, 0.038, 0.095], m: [0.17, 0.12, 0.20], hz: [0.95, 0.42, 0.18], hs: [2.3, 0.95, 0.22], glowAz: 0.62, glowW: 0.55, ambU: [0.125, 0.115, 0.185], ambD: [0.085, 0.055, 0.050], sunD: dirOf(0.62, 0.075), sunC: [2.4, 0.92, 0.26], sunR: 0.03, fogK: 0.00050, fogC: [0.34, 0.19, 0.17], exp: 1.22, sat: 1.10, vig: 0.35, grain: 0.024, gdry: 0.45,
    c: { cUp: [0.045, 0.046, 0.078], cDn: [0.026, 0.022, 0.036], cGlow: [1.55, 0.56, 0.20], cGlowD: [Math.sin(0.62), -0.03, -Math.cos(0.62)], cSun: [0.9, 0.30, 0.09], cHaze: [0.42, 0.20, 0.16], cHazeK: 0.00036 } },
  night: { z: [0.0060, 0.0090, 0.022], m: [0.018, 0.022, 0.050], hz: [0.075, 0.060, 0.085], hs: [0.26, 0.095, 0.045], glowAz: 0.72, glowW: 0.6, ambU: [0.022, 0.028, 0.056], ambD: [0.011, 0.011, 0.018], sunD: dirOf(-1.2, 0.9), sunC: [0.030, 0.040, 0.072], sunR: 0.05, fogK: 0.00060, fogC: [0.032, 0.032, 0.056], exp: 2.0, sat: 1.10, vig: 0.42, grain: 0.028, gdry: 0.4,
    c: { cUp: [0.012, 0.016, 0.034], cDn: [0.0050, 0.0062, 0.013], cGlow: [0.105, 0.042, 0.038], cGlowD: [Math.sin(0.72), -0.03, -Math.cos(0.72)], cSun: [0, 0, 0], cHaze: [0.034, 0.030, 0.052], cHazeK: 0.00040 } },
};
const moodOf = (v) => (v < 9 ? 'toy' : v < 13 ? 'grey' : v < 16 ? 'storm' : v < 19 ? 'sunset' : 'night');

export function job(t, v, o = {}) {
  const w = Math.round(1080 * (o.scale ?? 1)), h = Math.round(1920 * (o.scale ?? 1)), c = P.cam(t), a = P.age(t, v), st = P.stroke(a, v), m = MOOD[v === 20 ? 'night' : moodOf(v)], f20 = v === 20, tp = P.at(v), H = P.treeH(v), D = dog(t), sim = P.sim(t), J = { ver: v, t, seed: Math.round(t * 30), sim, w, h, spp: o.spp ?? 8, cam: c.pos, dir: c.dir, fov: P.FOV, dog: D.M };
  for (const k in m) if (k !== 'c') J[k] = m[k];
  const real = v >= 9, bz = P.project(c, [tp[0], H, tp[2]])[2], flash = st;
  // l'arbre et le sol
  J.terr = v < 9 ? 0 : f20 ? 2 : 1; J.toy = v < 9 ? 1 : 0; J.tree = v < 10 ? 1 : 2; const gy = f20 ? 0.68 : real ? 0.02 : 0; J.treeP = [tp[0], gy, tp[2]]; J.treeH = H; J.treeYaw = f20 ? 2.2 : 0.5; J.leafS = f20 ? 0.030 : 0.037; J.grass = v >= 12 ? 1 : 0; J.grassH = f20 ? 1.05 : 1.0; J.grassW = v >= 15 ? 0.75 : 0.4; J.windA = v >= 15 ? 1 : 0.4; J.wind = v >= 19 ? 1.3 : 1; J.snow = v < 13 ? 1 : 0.5; J.ao = v < 7 ? 0 : 1; J.shadows = v < 7 ? 0 : 1; J.wet = v >= 15 ? 1 : 0; J.dogM = v >= 15 ? 0.10 : 0.04; J.eye = v < 9 ? 1 : 1.2 + 2.5 * flash;
  const tip = [tp[0], gy + H * (v < 10 ? 0.99 : TOP), tp[2]];
  // l'éclair
  const right = [Math.cos(c.yaw), 0, Math.sin(c.yaw)], yTop = c.pos[1] + bz * (Math.tan(c.pitch + 0.5) + 0.10); let bolts = [];
  if (!f20) { const org = [0, 1, 2].map((i) => tip[i] + right[i] * (n1(v * 3.7) * 1.1 - 0.4)); org[1] = yTop; J.bz = bz * 0.985;
    if (v < 8 && st > 0) { J.zig = 0.26 * (1 + 0.5 * Math.exp(-a * 14)); J.zigO = org; J.zigT = tip; J.bez = v === 6 ? 1 : 1; }
    if (v >= 8 && v < 14 && st > 0.01) bolts.push([v * 7 + 3, 3, ...org, ...tip, v < 9 ? 17 : v < 11 ? 9 : 6.5, (v < 11 ? 3.2 : 26) * st, 1, 0, 0, 1, 0.8, 6]);
    if (v >= 14) { const pre = a < 0 && a > -0.17 ? 1 - (-a / 0.17) : a >= 0 ? 1.01 : 0; if (pre > 0.02) bolts.push([v * 13 + 5, 0, ...org, ...tip, v < 16 ? 3.0 : 3.4, (v === 14 ? 14 : 26) * st, pre, a < 0 ? 4.5 : 0, 0.35, 1.1, 0.70 * Math.exp(-Math.max(0, a) * 4) + 0.10, 0.11, 0.66, 0, 0.47, 0.0072]); }
    J.bCol = v < 9 ? lin('#ffe14a') : v < 14 ? [1.0, 0.93, 0.70] : [0.66, 0.74, 1.35]; J.lCol = [0.85, 0.55, 1.35];
    // ses lampes : quatre le long du canal
    if (v >= 7 && st > 0.004) { const n = 4, K = (v < 9 ? 2.4 : v < 11 ? 5 : v < 13 ? 26 : v < 16 ? 34 : 40) * st, col = v < 9 ? [1, 0.86, 0.35] : v < 14 ? [1, 0.93, 0.74] : [0.80, 0.87, 1.15]; J.nl = n; J.LP = []; J.LC = []; J.LR = 1.5; for (let i = 0; i < n; i++) { const u = (i + 0.35) / n; J.LP.push(lerp(tip[0], org[0], u) + 0.3 * n1(i * 3.1 + v), lerp(tip[1], yTop, u) + 0.12, lerp(tip[2], org[2], u) + 0.3 * n1(i * 5.3 + v + 9)); J.LC.push(...mul(col, K * (i ? 1 : 0.8))); } }
  }
  bolts.forEach((b, i) => { J['bolt' + i] = b; });
  // les nuages
  if (v >= 13) { Object.assign(J, m.c, { clouds: 1, cBase: 150, cThick: 150, cAmp: 15, cCover: 0.66, cDens: 0.055, cFar: 2600, cDetail: 0.62, cMam: 0.8, cAlb: 1, cScale: o.cs ?? 0.5, cWall: [2000, 2000] });
    const L = [[0.30, 330, 235], [0.62, 520, 250], [0.05, 700, 240]]; J.cNl = 3; J.cLP = L.flatMap(([az, r, y]) => [Math.sin(az) * r, y, -Math.cos(az) * r]); const k = (v < 14 ? 6000 : v < 16 ? 11000 : 15000) * st, g = [0.62, 0.70, 1.12]; J.cLC = [1.0, 0.55, 0.30].flatMap((q, i) => mul(g, k * q * (0.6 + 0.8 * h1(v * 5 + i)))); if (st > 0.004) { J.ambU = J.ambU.map((x, i) => x + 0.34 * g[i] * st); J.flash = mul(g, 0.10 * st); } }
  if (v >= 11) { J.bloom = v < 14 ? 0.40 : 0.30; J.bthr = 1.2; }
  if (v >= 15) { J.rainN = v >= 17 ? 5200 : 4200; J.rainA = v < 16 ? 0.55 : 0.5; J.rainC = J.ambU.map((x, i) => x * 1.6 + J.hs[i] * 0.05); J.rainE = 0.020; J.rainL = 0.35; J.fogK *= 2.2; J.rainP = 0.75; }
  if (v >= 17) J.water = f20 ? -0.13 : -0.085;
  if (v >= 18 && !f20) { J.spA = a; J.spN = 520; J.spO = tip; J.spV = 10; J.spL = 0.95; J.spR = 0.5; J.spD = 1.2; J.spI = 1.2; J.spW = 0.011; J.leafGlow = a > 0 ? 3.2 * Math.exp(-a * 3.2) : 0; }
  if (v >= 12 && !f20) { J.flyA = a > 0 ? a : -1; J.flyN = v >= 15 ? 130 : 60; J.flyO = [tip[0], tip[1] - 0.25 * H, tip[2]]; J.flyV = 7; J.flyS = 0.10; J.blast = a > 0 ? Math.exp(-a * 5) * (1 - Math.exp(-a * 40)) : 0; }
  return Object.assign(J, o.over ?? {});
}
export const line = (J, out) => `@out=${out} ` + Object.entries(J).map(([k, v]) => `${k}=${(Array.isArray(v) ? v : [v]).map((x) => (Number.isFinite(+x) ? +(+x).toFixed(6) : (() => { throw new Error(k + ' : ' + x); })())).join(',')}`).join(' ');
if (process.argv[1]?.endsWith('jobs.mjs')) {
  const [, , what = 'all', scale, spp, dir] = process.argv;
  if (what === 'all') { const R = new URL('../../film/every-strike/r', import.meta.url).pathname; for (let i = 0; i < P.DUR * 30; i++) { const t = i / 30, v = P.ver(t); for (const k of new Set([v.b, v.a])) if (k >= 6) console.log(line(job(t, k, { scale: +(scale ?? 1), spp: +(spp ?? 8) }), `${R}/${String(k).padStart(2, '0')}_${String(i).padStart(4, '0')}.png`)); } }
  else for (const e of what.split(',')) { const [t, v] = e.split(':'); console.log(line(job(+t, +(v ?? P.ver(+t).b), { scale: +(scale ?? 0.5), spp: +(spp ?? 4) }), `${dir ?? '/tmp/es'}/t${t}${v ? 'v' + v : ''}.png`)); }
}
