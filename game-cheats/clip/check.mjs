// Contrôle des scénarios sans rien dessiner : événements de chaque monde, et pour les piques,
// la profondeur de recouvrement des boîtes et l'écart réel entre les pixels dessinés.
//   node game-cheats/clip/check.mjs            → résumé
//   node game-cheats/clip/check.mjs scan       → cherche les bons points de saut (piques, coin)
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const S = req('../sim.js');
const SP = req('../sprites.js');

const opaque = (rows) => { const p = []; rows.forEach((r, y) => [...r].forEach((ch, x) => ch !== '.' && p.push([x, y]))); return p; };
const SPIKE_PX = opaque(SP.SPIKE);
const DOG_PX = Object.fromEntries(Object.entries(SP.DOG).map(([k, v]) => [k, opaque(v)]));
// écart (Tchebychev) entre les pixels de Pixel et ceux du pic, négatif s'ils se recouvrent
function pixelGap(st, sp) {
  const fr = DOG_PX[SP.dogFrame({ ...st, moving: true })];
  const ox = st.x - 8, oy = st.y - 14, sx = sp.c * 16, sy = sp.r * 16;
  let best = Infinity;
  for (const [dx, dy] of fr) for (const [px, py] of SPIKE_PX) {
    const gx = Math.max(sx + px - (ox + dx + 1), ox + dx - (sx + px + 1));
    const gy = Math.max(sy + py - (oy + dy + 1), oy + dy - (sy + py + 1));
    best = Math.min(best, Math.max(gx, gy));
  }
  return best;
}
const depth = (a, b) => Math.min(a.x1 - b.x0, b.x1 - a.x0, a.y1 - b.y0, b.y1 - a.y0); // > 0 : recouvrement
function spikeStats(sc) {
  const L = S.LEVELS[sc.level], sp = L.spikes[0];
  const R = S.simulate(sc, { hitbox: true });
  let minPix = Infinity, maxFull = -Infinity, maxSmall = -Infinity, atFull = null;
  for (let i = 0; i <= R.n; i += 2) {
    const st = S.stateAt(R, i * S.DT);
    if (Math.abs(st.x - (sp.c * 16 + 8)) > 24) continue;
    const dog = S.boxAt(S.DOG_BOX, st.x, st.y), spike = S.boxAt(S.SPIKE_BOX, sp.c * 16, sp.r * 16);
    const dF = depth(dog, spike), dS = depth(S.shrink(dog, 3), S.shrink(spike, 5));
    if (dF > maxFull) { maxFull = dF; atFull = st; }
    maxSmall = Math.max(maxSmall, dS);
    minPix = Math.min(minPix, pixelGap(st, sp));
  }
  return { minPix, maxFull, maxSmall, atFull };
}

const f = (x) => (x === Infinity ? '∞' : x.toFixed(3));
if (process.argv[2] === 'scan') {
  console.log('piques : x du saut → écart pixels, recouvrement boîtes entières, boîtes réduites (négatif = écart)');
  for (let jx = 4; jx <= 26; jx += 1) {
    const sc = { ...S.SCEN.hitbox, presses: [(jx - S.SCEN.hitbox.x) / S.RUN] };
    const r = spikeStats(sc);
    const off = S.simulate(sc, {});
    console.log(`  x=${jx}  pixels ${f(r.minPix)}  entières ${f(r.maxFull)}  réduites ${f(r.maxSmall)}  honnête: ${off.dead ? 'mort' : 'vivant'}`);
  }
  console.log('coin : x du saut → hauteur sous le rebord au contact');
  for (let jx = -12; jx <= 2; jx += 0.5) {
    const sc = { ...S.SCEN.corner, presses: [(jx - S.SCEN.corner.x) / S.RUN] };
    const off = S.simulate(sc, {}), on = S.simulate(sc, { corner: true });
    const w = off.events.find((e) => e.type === 'wall'), c = on.events.find((e) => e.type === 'corner');
    console.log(`  x=${jx}  honnête: ${w ? 'bute ' + w.below.toFixed(2) + ' px sous le rebord' : 'passe'}${off.fell ? ', tombe' : ''}  triche: ${c ? 'remonté de ' + c.lift.toFixed(2) + ' px' : '—'}${on.fell ? ', tombe' : ''}`);
  }
  process.exit(0);
}

const all = S.runAll();
for (const [k, { sc, off, on }] of Object.entries(all)) {
  console.log(`\n== ${k} (appuis ${sc.presses.map(f).join(', ')})`);
  for (const [name, R] of [['honnête', off], ['triche ', on]]) {
    const evs = R.events.map((e) => `${e.type}@${e.t.toFixed(3)}(x${e.x.toFixed(1)},y${e.y.toFixed(1)}${e.since !== undefined ? ',depuis ' + (e.since === Infinity ? '∞' : (e.since * 1000).toFixed(1) + 'ms') : ''}${e.lift !== undefined ? ',+' + e.lift.toFixed(2) : ''}${e.below !== undefined ? ',sous ' + e.below.toFixed(2) : ''})`);
    console.log(`  ${name} : ${evs.join(' ')}${R.dead ? '  MORT' : ''}${R.fell ? '  TOMBÉ' : ''}  fin x=${R.x[R.n].toFixed(1)} y=${R.y[R.n].toFixed(1)}`);
  }
  if (k === 'hitbox') { const r = spikeStats(sc); console.log(`  pixels ${f(r.minPix)} px, boîtes entières ${f(r.maxFull)} px, réduites ${f(r.maxSmall)} px`); }
}
