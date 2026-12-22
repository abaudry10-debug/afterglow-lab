// Les créatures du clip : des blocs articulés dans un vrai moteur physique (planck.js 1.4.2, licence MIT, gravité 9,8 m/s²).
// Un génome = une liste de blocs ; chacun a sa taille, son point d'attache sur un bloc précédent, et un muscle (ou une soudure).
// Trois notes possibles (celles des deux expériences racontées) :
//   run   : vitesse moyenne au sol du centre de gravité pendant 10 s   (Sims, 1994)
//   jump1 : hauteur maximale du centre de gravité                     (Krčah, 1re note)
//   jump2 : hauteur maximale du bloc qui était le plus bas au départ  (Krčah, 2e note)
const pl = require('./planck.min.js');
const S = module.exports = {};
S.GA = { pop: 200, elite: 10, tour: 5, maxBlocks: 8, minS: 0.15, maxS: 3, muscle: +(process.env.MUSCLE ?? 3), vmax: +(process.env.VMAX ?? 5), seconds: 10, hz: 60 };
const G = S.GA;
S.rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const block = (r, i) => ({ w: 0.25 + 0.6 * r(), h: 0.25 + 0.6 * r(), p: Math.floor(r() * i), side: Math.floor(r() * 4), at: r() * 2 - 1,
  rot: (r() - 0.5) * 1.2, weld: r() < 0.3 ? 1 : 0, amp: r() * 1.2, f: 0.3 + 2 * r(), ph: r() * 6.283 });
S.randomGenome = (r) => { const n = 2 + Math.floor(r() * 4); return Array.from({ length: n }, (_, i) => block(r, Math.max(1, i))); };
S.mutate = (g0, r) => {
  const g = g0.map((b) => ({ ...b }));
  for (const b of g) {
    if (r() < 0.3) b.w = cl(b.w * Math.exp(0.2 * gauss(r)), G.minS, G.maxS);
    if (r() < 0.3) b.h = cl(b.h * Math.exp(0.2 * gauss(r)), G.minS, G.maxS);
    if (r() < 0.2) b.at = cl(b.at + 0.3 * gauss(r), -1, 1);
    if (r() < 0.2) b.rot = cl(b.rot + 0.2 * gauss(r), -1.2, 1.2);
    if (r() < 0.2) b.amp = cl(b.amp + 0.25 * gauss(r), 0, 1.4);
    if (r() < 0.2) b.f = cl(b.f * Math.exp(0.2 * gauss(r)), 0.2, 3);
    if (r() < 0.2) b.ph += 0.6 * gauss(r);
    if (r() < 0.05) b.weld = 1 - b.weld;
    if (r() < 0.04) b.side = Math.floor(r() * 4);
  }
  if (r() < 0.08 && g.length < G.maxBlocks) g.push(block(r, g.length));
  if (r() < 0.05 && g.length > 2) { const k = g.length - 1; if (!g.some((b, i) => i > 0 && b.p === k)) g.pop(); }
  return g;
};
S.cross = (a, b, r) => { const n = a.length; return a.map((x, i) => (i > 0 && i < b.length && r() < 0.3 ? { ...b[i], p: Math.min(b[i].p, i - 1) } : { ...x })); };

// place les blocs (l'enfant posé sur une face de son parent), le plus bas à 0
S.build = (g) => {
  const B = [];
  g.forEach((b, i) => {
    if (!i) { B.push({ x: 0, y: 0, a: 0, w: b.w, h: b.h }); return; }
    const p = B[b.p], s = b.side; // 0 haut, 1 droite, 2 gauche, 3 bas
    const lx = s === 1 ? p.w / 2 : s === 2 ? -p.w / 2 : b.at * p.w / 2, ly = s === 0 ? p.h / 2 : s === 3 ? -p.h / 2 : b.at * p.h / 2;
    const c = Math.cos(p.a), d = Math.sin(p.a), jx = p.x + lx * c - ly * d, jy = p.y + lx * d + ly * c;
    const out = p.a + [Math.PI / 2, 0, Math.PI, -Math.PI / 2][s] + b.rot, a = out - Math.PI / 2;
    B.push({ x: jx + Math.cos(out) * b.h / 2, y: jy + Math.sin(out) * b.h / 2, a, w: b.w, h: b.h, jx, jy, p: b.p });
  });
  let lo = 1e9, li = 0;
  B.forEach((b, i) => { const y = b.y - (Math.abs(Math.sin(b.a)) * b.w + Math.abs(Math.cos(b.a)) * b.h) / 2; if (y < lo) { lo = y; li = i; } });
  let M = 0, cx = 0; for (const b of B) { const m = b.w * b.h; M += m; cx += m * b.x; } cx /= M;
  for (const b of B) { b.y -= lo; b.x -= cx; if (b.jx !== undefined) { b.jy -= lo; b.jx -= cx; } }
  B.low = li; return B;
};
const bottom = (b, w, h) => { const a = b.getAngle(); return b.getPosition().y - (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2; };
const top = (b, w, h) => { const a = b.getAngle(); return b.getPosition().y + (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2; };
// joue un essai ; rec : garde les positions à 60 images/s
S.run = (g, { mode = 'run', rec = false, seconds = G.seconds } = {}) => {
  const B = S.build(g), world = new pl.World(new pl.Vec2(0, -9.8));
  world.createBody().createFixture(new pl.Edge(new pl.Vec2(-500, 0), new pl.Vec2(500, 0)), { friction: 0.9 });
  const bodies = B.map((b) => {
    const o = world.createBody({ type: 'dynamic', position: new pl.Vec2(b.x, b.y + 0.005), angle: b.a, angularDamping: 0.02 });
    o.createFixture(new pl.Box(b.w / 2, b.h / 2), { density: 1, friction: 0.9, restitution: 0.05, filterGroupIndex: -1 }); return o;
  });
  const J = [];
  g.forEach((b, i) => {
    if (!i) return; const A = bodies[b.p], C = bodies[i], pt = new pl.Vec2(B[i].jx, B[i].jy + 0.005);
    if (b.weld) world.createJoint(new pl.WeldJoint({}, A, C, pt));
    else { const s = Math.min(b.w, b.h, g[b.p].w, g[b.p].h);
      J.push([b, world.createJoint(new pl.RevoluteJoint({ enableMotor: true, maxMotorTorque: G.muscle * s * s, enableLimit: true, lowerAngle: -1.4, upperAngle: 1.4 }, A, C, pt))]); }
  });
  let M = 0; for (const b of bodies) M += b.getMass();
  const com = () => { let x = 0, y = 0; for (const b of bodies) { const p = b.getWorldCenter(), m = b.getMass(); x += m * p.x; y += m * p.y; } return [x / M, y / M]; };
  const c0 = com(), n = Math.round(seconds * G.hz), fr = [], cs = [], lw = [];
  const H0 = Math.max(...bodies.map((b, i) => top(b, B[i].w, B[i].h)));
  let maxC = c0[1], maxL = 0;
  const snap = () => { fr.push(bodies.map((b) => { const p = b.getPosition(); return [p.x, p.y, b.getAngle()]; })); const c = com(); cs.push(c); lw.push(bottom(bodies[B.low], B[B.low].w, B[B.low].h)); };
  if (rec) snap();
  for (let k = 0; k < n; k++) {
    const t = k / G.hz;
    for (const [b, j] of J) { const tgt = b.amp * (Math.sin(6.2832 * b.f * t + b.ph) - Math.sin(b.ph)); j.setMotorSpeed(cl(12 * (cl(tgt, -1.35, 1.35) - j.getJointAngle()), -G.vmax, G.vmax)); }
    world.step(1 / G.hz, 10, 6);
    if (mode !== 'run' || rec) { maxC = Math.max(maxC, com()[1]); maxL = Math.max(maxL, bottom(bodies[B.low], B[B.low].w, B[B.low].h)); }
    if (rec) snap();
  }
  const c1 = com(), dist = c1[0] - c0[0];
  let fit = mode === 'run' ? dist / seconds : mode === 'jump1' ? maxC : maxL;
  if (!Number.isFinite(fit) || Math.abs(dist) > 400) fit = -1;
  return { fit, dist, H0, maxC, maxL, com0: c0, low: B.low, blocks: B.map((b) => [b.w, b.h]), fr, cs, lw };
};
