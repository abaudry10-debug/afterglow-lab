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

// ── la finale (version 20) : la supercellule, le traceur qui descend au ralenti, l'éclair, puis tout l'orage qui s'allume ──
const pulse = (t, t0, d, up = 0.03) => (t < t0 ? 0 : (1 - Math.exp(-(t - t0) / up)) * Math.exp(-(t - t0) / d));
const STORM = 420, onYaw = (r, y, dy = 0, off = 0) => [Math.sin(P.YAW20 + dy) * r + Math.cos(P.YAW20) * off, y, -Math.cos(P.YAW20 + dy) * r + Math.sin(P.YAW20) * off];
const CL = [onYaw(STORM - 10, 262, 0.02), onYaw(STORM - 130, 150, 0.42), onYaw(STORM - 20, 330, -0.42), onYaw(268, 262, -0.10)]; // quatre lampes dans les nuages
function finale(J, t, tip, D, c, o) {
  const { BIG, SHOCK, LEADER, REVEAL, LAST, WHITE, END } = P, a = t - BIG, S = P.stroke(a, 20), sl = P.sim(t) - P.sim(BIG), g = [0.60, 0.66, 1.20], pv = [0.95, 0.55, 1.30], wall = onYaw(STORM, 0);
  const lead = t < LEADER ? 0 : a < 0 ? 0.05 + 0.95 * Math.pow((t - LEADER) / (BIG - LEADER), 1.12) : 1.01, last = t > LAST ? sm((t - LAST) / (WHITE - LAST)) : 0;
  Object.assign(J, MOOD.night.c, { clouds: 1, cSuper: 1, cWall: [wall[0], wall[2]], cR0: 104, cY0: 168, cRot: 0.05 * P.sim(t), cHole: 70, cBase: 168, cThick: 150, cAmp: 15, cCover: 0.66, cDens: 0.055, cFar: 2400, cDetail: 0.62, cMam: 0.8, cAlb: 1, cScale: 0.6, cNs: o.cns ?? 4, gA0: 0.70, gA1: 1.85 });
  J.hs = [1.15, 0.36, 0.09]; J.hz = [0.13, 0.060, 0.075]; J.cGlow = [0.42, 0.145, 0.060]; J.cHaze = [0.050, 0.032, 0.048]; J.glowAz = 1.36; J.glowW = 0.42; J.cGlowD = [Math.sin(1.36) * 0.99, -0.12, -Math.cos(1.36) * 0.99];
  // les lueurs dans les nuages : trois avant l'éclair, puis l'éclair, puis l'orage entier
  const F = [0.10 + 0.9 * pulse(t, 19.72, 0.30) + 0.8 * pulse(t, 20.55, 0.16) + 0.5 * pulse(t, 20.72, 0.2) + 0.7 * pulse(t, 23.55, 0.35) + 0.9 * pulse(t, 25.2, 0.3), 0.7 * pulse(t, 20.15, 0.22) + 0.55 * pulse(t, 21.05, 0.25) + 0.8 * pulse(t, 24.1, 0.35) + 0.7 * pulse(t, 25.75, 0.3), 0.6 * pulse(t, 20.9, 0.25) + 0.9 * pulse(t, 23.9, 0.4) + 0.8 * pulse(t, 24.75, 0.3), 0];
  const kc = 11000, C = F.map((f, i) => mul(i === 1 ? pv : g, kc * (f * [1.1, 0.8, 1.3, 0][i] + S * [0.8, 1.1, 1.0, 0][i] + last * 3)));
  C[3] = mul(pv, 700 * Math.min(1, lead) * (a < 0 ? 0.35 + 0.65 * lead : 1) + 1500 * S + 6000 * last); J.cNl = 4; J.cLP = CL.flat(); J.cLC = C.flat();
  const amb = 0.05 * (F[0] + F[1] + F[2]) + 0.30 * S + 0.6 * last; J.ambU = J.ambU.map((x, i) => x + amb * g[i] * 0.55); J.ambD = J.ambD.map((x, i) => x + amb * g[i] * 0.12); J.flash = mul(g, 0.050 * amb);
  // le traceur, puis le coup
  const bolts = [], org = onYaw(250, 0, -0.045); org[1] = c.pos[1] + 262 * Math.tan(c.pitch + 0.53); const dz = 1 / 250; void dz; J.bz = 74;
  J.bCol = [0.66, 0.74, 1.35]; J.lCol = [0.85, 0.50, 1.40]; const flick = 0.86 + 0.14 * Math.sin(t * 70);
  if (lead > 0.01) bolts.push([102, 0, ...org, ...tip, 3.0, 19 * S + 22 * last, lead, a < 0 ? 5.5 * flick : 5.5 * Math.exp(-a * 9), 0.35, 1.2, 0.70 * Math.exp(-Math.max(0, a) * 0.8) + 0.14 + 0.3 * last, 0.13, 0.60, 0.50, 0.50, 0.0066]);
  // les traceurs montants : de la cime, et des oreilles de Pixel
  if (a < 0.10 && t > 21.85) { const u = clamp((t - 21.85) / (BIG - 21.85)), f = a < 0 ? 1 : 1 - a / 0.10; for (const [i, s, o] of [[0, 6.5, tip], [1, 3.8, [tip[0] + 1.6, tip[1] - 2.1, tip[2] + 3.4]], [2, 3.4, [tip[0] - 1.0, tip[1] - 2.4, tip[2] - 3.6]]]) bolts.push([31 + i, 2, ...o, s, s, s, 2.6, 0, Math.pow(u, 1.5), 4.5 * f * flick, 0.7, 1.0, 1, 0.10, 0.5, 0, 0.7, 0.012]); }
  if (a < 0.06 && t > 21.45) { const u = clamp((t - 21.45) / 0.8), f = (0.7 + 0.3 * Math.sin(t * 91)) * (a < 0 ? 1 : 1 - a / 0.06), sd = Math.floor(t * 15); D.ears.forEach((e, i) => bolts.push([60 + i * 7 + sd % 9, 2, ...e, 0.42, 0.42, 0.42, 1.6, 0, 0.25 + 0.75 * u, 3.0 * f, 0.7, 1.0, 1, 0.12, 0.55, 0, 0.7, 0.014])); }
  // après le coup : l'orage rampe sous les nuages
  for (const [i, t0, dur, r, y, dy, sc] of [[0, 23.45, 1.6, 255, 163, 0.13, 210], [1, 24.0, 1.5, 300, 176, -0.20, 220], [2, 25.1, 1.3, 230, 160, 0.02, 230]]) { const u = (t - t0) / dur; if (u > 0 && u < 1.6) bolts.push([80 + i * 3, 1, ...onYaw(r, y, dy), sc, sc * 0.35, sc, 3.0, 13 * Math.exp(-Math.max(0, u - 0.5) * 3.2), Math.min(1, 0.1 + u * 1.15), 0, 0.5, 1.0, 0.75, 0.10, 0.55, 0, 0.8, 0.006, 6]); }
  // la dernière salve
  if (t > LAST) for (const [i, d, dy, r] of [[0, 0, 0.17, 170], [1, 0.07, -0.19, 200], [2, 0.15, 0.27, 120], [3, 0.22, -0.10, 150], [4, 0.28, 0.08, 230]]) { const q = t - LAST - d; if (q < 0) continue; const f = onYaw(r, 0.1, dy), o2 = onYaw(r * 1.9, 0, dy - 0.03); o2[1] = c.pos[1] + r * 1.9 * Math.tan(c.pitch + 0.47); bolts.push([[105, 100, 106, 103, 101][i], 0, ...o2, ...f, 2.7 * Math.sqrt(150 / r), 20 * (0.55 + 0.45 * Math.exp(-q * 6)), 1.01, 0, 0.35, 1.2, 0.6, 0.13, 0.60, 0.50, 0.50, 0.0066]); }
  // ses lampes : le pied de l'éclair, puis de plus en plus haut (la lumière qui rase la plaine)
  const E = S + 1.6 * last, lp = [[...tip.slice(0, 1), tip[1] + 2.5, tip[2]], [tip[0], tip[1] + 22, tip[2]], onYaw(120, 75, -0.02), onYaw(170, 130, -0.03)]; J.LP = lp.flat(); J.LC = [150, 1500, 9000, 16000].flatMap((k) => mul([0.74, 0.80, 1.18], k * E)); J.nl = 4; J.LR = 6;
  if (E < 0.004) { J.nl = 2; J.LP = [tip[0], tip[1] + 6 + 40 * (1 - Math.min(1, lead)), tip[2], ...D.ears[0]]; J.LC = [...mul(pv, 40 * lead ** 3), ...mul(pv, t > 21.45 ? 0.16 * sm((t - 21.45) / 0.6) * flick : 0)]; }
  // l'arbre s'embrase, les feuilles et les braises s'envolent, l'onde court sur l'eau
  J.leafGlow = a > 0 ? 3.4 * Math.exp(-a * 1.1) + 0.55 * Math.exp(-a * 0.25) : 0.0; if (a > 0) { J.spA = sl; J.spN = 1500; J.spO = [tip[0], tip[1] - 2, tip[2]]; J.spV = 30; J.spL = 1.7; J.spR = 2.4; J.spD = 5; J.spI = 1.6; J.spW = 0.050; J.spE = 0.010; J.spG = 7; J.flyA = sl; J.flyN = 420; J.flyO = [tip[0], tip[1] - 5, tip[2]]; J.flyV = 26; J.flyS = 0.34; J.flyG = 2.0; J.blast = Math.exp(-sl * 4) * (1 - Math.exp(-sl * 40)); J.shockR = 78 * a / (SHOCK - BIG); J.shockA = 0.15 * Math.exp(-Math.max(0, a - 0.75) * 1.2) * sm((J.shockR - 48) / 26); J.shockC = [P.E20[0], P.E20[2]]; }
  // la pluie se fige
  const r = P.rate(t); J.rainE = Math.max(0.0007, 0.007 * r); J.rainN = 6500; J.rainA = lerp(1.1, 0.5, sm((r - 0.05) / 0.9)); J.rainL = 0.9; J.rainR = lerp(1.5, 1, sm((r - 0.05) / 0.6)); J.dof = 0.010 * (1 - sm((r - 0.05) / 0.9)); J.rainF = 7.5; J.rainC = J.ambU.map((x, i) => x * 1.2 + 0.10 * J.cGlow[i]);
  // l'œil s'habitue au noir, puis l'éclair l'éblouit
  J.exp = 2.1 * sm((t - REVEAL) / 0.5) * lerp(1, 0.62, a > 0 ? Math.exp(-a * 0.55) : 0); J.eye = 0.9 + 2 * S;
  return bolts;
}

export function job(t, v, o = {}) {
  const w = Math.round(1080 * (o.scale ?? 1)), h = Math.round(1920 * (o.scale ?? 1)), c = P.cam(t), a = P.age(t, v), st = P.stroke(a, v), m = MOOD[v === 20 ? 'night' : moodOf(v)], f20 = v === 20, tp = P.at(v), H = P.treeH(v), D = dog(t), sim = P.sim(t), J = { ver: v, t, seed: Math.round(t * 30), sim, w, h, spp: o.spp ?? 8, cam: c.pos, dir: c.dir, fov: P.FOV, dog: D.M };
  for (const k in m) if (k !== 'c') J[k] = m[k];
  const real = v >= 9, bz = P.project(c, [tp[0], H, tp[2]])[2], flash = st;
  // l'arbre et le sol
  J.terr = v < 9 ? 0 : f20 ? 2 : 1; J.toy = v < 9 ? 1 : 0; J.mount = v >= 9 && v < 13 ? 1 : 0; J.tree = v < 10 ? 1 : 2; const gy = f20 ? 0.68 : real ? 0.02 : 0; J.treeP = [tp[0], gy, tp[2]]; J.treeH = H; J.treeYaw = f20 ? 2.2 : 0.5; J.leafS = f20 ? 0.030 : 0.037; J.grass = v >= 12 ? 1 : 0; J.grassH = f20 ? 1.05 : 1.0; J.grassW = v >= 15 ? 0.75 : 0.4; J.windA = v >= 15 ? 1 : 0.4; J.wind = f20 ? lerp(0.45, 1.2, sm((P.rate(t) - 0.05) / 0.9)) : v >= 19 ? 1.3 : 1; J.snow = v < 13 ? 1 : 0.5; J.ao = v < 7 ? 0 : 1; J.shadows = v < 7 ? 0 : 1; J.wet = v >= 15 ? 1 : 0; J.dogM = f20 ? 0.18 : v >= 15 ? 0.10 : 0.04; J.eye = v < 9 ? 1 : 1.2 + 2.5 * flash;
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
  else bolts = finale(J, t, tip, D, c, o);
  bolts.forEach((b, i) => { J['bolt' + i] = b; });
  // les nuages
  if (v >= 13 && !f20) { Object.assign(J, m.c, { clouds: 1, cBase: 150, cThick: 150, cAmp: 15, cCover: 0.66, cDens: 0.055, cFar: 2600, cDetail: 0.62, cMam: 0.8, cAlb: 1, cScale: o.cs ?? 0.5, cNs: 2, cWall: [2000, 2000] });
    const L = [[0.30, 330, 235], [0.62, 520, 250], [0.05, 700, 240]]; J.cNl = 3; J.cLP = L.flatMap(([az, r, y]) => [Math.sin(az) * r, y, -Math.cos(az) * r]); const k = (v < 14 ? 6000 : v < 16 ? 11000 : 15000) * st, g = [0.62, 0.70, 1.12]; J.cLC = [1.0, 0.55, 0.30].flatMap((q, i) => mul(g, k * q * (0.6 + 0.8 * h1(v * 5 + i)))); if (st > 0.004) { J.ambU = J.ambU.map((x, i) => x + 0.34 * g[i] * st); J.flash = mul(g, 0.10 * st); } }
  if (v >= 11) { J.bloom = v < 14 ? 0.40 : 0.30; J.bthr = 1.2; }
  if (v >= 15) J.fogK *= f20 ? 1 : 2.2;
  if (v >= 15) J.rainP = 0.75;
  if (v >= 15 && !f20) { J.rainN = v >= 17 ? 5200 : 4200; J.rainA = v < 16 ? 0.55 : 0.5; J.rainC = J.ambU.map((x, i) => x * 1.6 + J.hs[i] * 0.05); J.rainE = 0.020; J.rainL = 0.35; }
  if (v >= 17) J.water = f20 ? -0.13 : -0.085;
  if (v >= 18 && !f20) { J.spA = a; J.spN = 520; J.spO = tip; J.spV = 10; J.spL = 0.95; J.spR = 0.5; J.spD = 1.2; J.spI = 1.2; J.spW = 0.011; J.leafGlow = a > 0 ? 1.7 * Math.exp(-a * 3.2) : 0; }
  if (v >= 12 && !f20) { J.flyA = a > 0 ? a : -1; J.flyN = v >= 15 ? 130 : 60; J.flyO = [tip[0], tip[1] - 0.25 * H, tip[2]]; J.flyV = 7; J.flyS = 0.10; J.blast = a > 0 ? Math.exp(-a * 5) * (1 - Math.exp(-a * 40)) : 0; }
  return Object.assign(J, o.over ?? {});
}
export const line = (J, out) => `@out=${out} ` + Object.entries(J).map(([k, v]) => `${k}=${(Array.isArray(v) ? v : [v]).map((x) => (Number.isFinite(+x) ? +(+x).toFixed(6) : (() => { throw new Error(k + ' : ' + x); })())).join(',')}`).join(' ');
if (process.argv[1]?.endsWith('jobs.mjs')) {
  const [, , what = 'all', scale, spp, dir] = process.argv;
  if (what === 'all') { const R = new URL('../../film/every-strike/r', import.meta.url).pathname; const I = [...Array(P.DUR * 30).keys()]; for (const i of [...I.filter((i) => P.ver(i / 30).b === 20), ...I.filter((i) => P.ver(i / 30).b !== 20)]) { const t = i / 30, v = P.ver(t); for (const k of new Set([v.b, v.a])) if (k >= 6) console.log(line(job(t, k, { scale: +(scale ?? 1), spp: +(spp ?? (k === 20 ? 12 : 10)) }), `${R}/${String(k).padStart(2, '0')}_${String(i).padStart(4, '0')}.png`)); } }
  else for (const e of what.split(',')) { const [t, v] = e.split(':'); console.log(line(job(+t, +(v ?? P.ver(+t).b), { scale: +(scale ?? 0.5), spp: +(spp ?? 4) }), `${dir ?? '/tmp/es'}/t${t}${v ? 'v' + v : ''}.png`)); }
}
