// Prépare la liste des images de feu à calculer pour la page : une par image du clip et par version (14 à 20), plus son reflet dans la glace (17 à 20).
//   node every-bomb/clip/jobs.mjs [dossier des calculs=/tmp/vol] > /tmp/jobs.txt      puis   render /tmp/jobs.txt
//   ONLY="20" (versions), EVERY=10 (une image sur dix), OUT=dossier
import { createRequire } from 'node:module'; import { mkdirSync, readdirSync } from 'node:fs';
const rq = createRequire(import.meta.url), P = rq('../plan.js'), SIMS = rq('../sims.js'), { MOODS, moodOf } = rq('../moods.js');
const VOL = process.argv[2] ?? '/tmp/vol', ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), OUT = process.env.OUT ?? `${ROOT}/film/every-bomb/layers`, ONLY = (process.env.ONLY ?? '14,15,16,17,18,19,20').split(',').map(Number), EVERY = +(process.env.EVERY ?? 1); mkdirSync(OUT, { recursive: true });
const f = (a) => a.map((x) => +x.toFixed(5)).join(','), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
// l'éclat du feu, réglé pour l'exposition de chaque lumière
const EXPO = { sunset: 5.8, dusk: 3.9, night: 2.9, final: 3.7 };
for (const v of ONLY) {
  const Z = SIMS[v], n = readdirSync(`${VOL}/${Z.sim}`).filter((x) => x.endsWith('.vol')).length, t0 = v === 20 ? P.BIG : P.T[v - 1], t1 = v === 20 ? P.END : v === 19 ? P.FAR + 1.06 : P.T[v] + P.WAVE, m = MOODS[moodOf(v)], at = P.at(v);
  for (let i = Math.ceil(t0 * 30 - 1e-6), k = 0; i <= t1 * 30 + 1e-6; i++, k++) {
    if (k % EVERY) continue; const t = i / 30, c = P.cam(t), fr = Math.min(n - 1, Math.round((t - t0) * 30)), ty = Math.tan(c.fov / 2), F = norm(c.dir), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), final = v === 20;
    const late = P.sm((t - 24.3) / 1.8); // le feu s'éteint : la lune et l'aurore reprennent la fumée
    const com = `vol=${VOL}/${Z.sim}/${String(fr).padStart(4, '0')}.vol tan=${(ty * 0.5625).toFixed(6)},${ty.toFixed(6)} at=${f(at)} yaw=${Z.yaw} mir=${Z.mir} scl=${Z.scl.toFixed(4)} sun=${f(m.sun)} sunC=${f(m.sunC.map((x) => x * (final ? 1 + 1.6 * late : 1)))} skyC=${f(m.ambU.map((x) => x * (final ? 1.5 + 1.8 * late : 1)))} gndC=${f(m.ambD)} tmin=300 tmax=1640 gam=.8 expo=${final ? EXPO.final : EXPO[moodOf(v)]} dens=${final ? 2.2 : 8} densP=${final ? 0.45 : 2.2} nd=48`;
    const cam = (s) => `pos=${f([c.pos[0], s * c.pos[1], c.pos[2]])} fwd=${f([F[0], s * F[1], F[2]])} right=${f(R)} up=${f([U[0] * 1, U[1] * 1, U[2] * 1].map((x, j) => (j === 1 ? s * x : x)))}`, key = `${v}_${String(i).padStart(4, '0')}`;
    console.log(`${com} out=${OUT}/${key}.hf wh=1080,1920 ss=3 ${cam(1)}`); if (v >= 17) console.log(`${com} out=${OUT}/m${key}.hf wh=540,960 ss=3 ${cam(-1)}`);
  }
}
