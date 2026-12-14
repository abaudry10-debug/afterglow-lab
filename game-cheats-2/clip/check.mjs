// Contrôle des scénarios sans rien dessiner : les événements de chaque monde, et les marges qui décident
// (la balle au-dessus de la tête, le saut au-dessus du trou, la presse derrière Pixel).
//   node game-cheats-2/clip/check.mjs          → résumé
//   node game-cheats-2/clip/check.mjs scan     → cherche le bon point de saut au-dessus du trou
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../sim.js');

const f = (x, d = 3) => (x === Infinity ? '∞' : x === null || x === undefined ? '—' : x.toFixed(d));
if (process.argv[2] === 'scan') {
  console.log('trou : x de l\'appui → honnête / triche (x des pieds au contact, marge sur le rebord)');
  for (let jx = -12; jx <= 0; jx += 1) {
    const sc = { ...S.SCEN.gap, run: 9, presses: [(jx - S.SCEN.gap.x) / S.RUN] };
    const res = ['honnête', 'triche'].map((name, k) => {
      const R = S.simulate(sc, k ? { hang: true } : {});
      const land = R.events.find((e) => e.type === 'land'), wall = R.events.find((e) => e.type === 'wall');
      return `${name}: ${land ? `posé x=${land.x.toFixed(1)} (marge ${(land.x + 6 - 80).toFixed(1)} px)` : wall ? `mur à y=${wall.y.toFixed(1)}` : '—'}${R.fell ? ' TOMBÉ' : ''}`;
    });
    console.log(`  x=${jx}  ${res.join('   ')}`);
  }
  process.exit(0);
}

const all = S.runAll();
for (const [k, { sc, off, on }] of Object.entries(all)) {
  console.log(`\n== ${k}`);
  for (const [name, R] of [['honnête', off], ['triche ', on]]) {
    const evs = R.events.map((e) => `${e.type}@${e.t.toFixed(3)}(x${e.x.toFixed(1)},y${e.y.toFixed(1)}${e.dmg !== undefined ? ',−' + e.dmg + '→' + e.hp : ''}${e.by !== undefined ? ',b' + e.bx.toFixed(1) + ',' + e.by.toFixed(1) : ''}${e.cause ? ',' + e.cause : ''})`);
    console.log(`  ${name} : ${evs.join(' ')}${R.dead ? '  MORT' : ''}${R.fell ? '  TOMBÉ' : ''}  fin x=${R.x[R.n].toFixed(1)} y=${R.y[R.n].toFixed(1)}`);
    for (const b of R.bullets) console.log(`     balle ${b.id} : ${b.t0.toFixed(3)} → ${f(b.t1)} (${b.end}) au plus près ${f(b.near, 1)} px à ${f(b.nearT)}`);
  }
  if (k === 'gap') {
    const lo = on.events.find((e) => e.type === 'land');
    if (lo) console.log(`  triche : posé à x=${lo.x.toFixed(1)}, ${(lo.x + 6 - 80).toFixed(1)} px du corps sur le rebord`);
    // hauteur au sommet et temps passé avec |vy| < 80 (la zone où la gravité est divisée par 2)
    for (const [name, R] of [['honnête', off], ['triche', on]]) {
      let top = 0, tz = 0;
      for (let i = 0; i < R.n; i++) { if (!R.ground[i]) { top = Math.min(top, R.y[i]); if (Math.abs(R.vy[i]) < 80) tz += S.DT; } }
      console.log(`  ${name} : sommet ${(-top).toFixed(1)} px, ${(tz * 1000).toFixed(0)} ms près du sommet`);
    }
  }
  if (k === 'crusher') {
    const d = off.dead, sOn = on.events.find((e) => e.type === 'crush_fall');
    console.log(`  presse (triche) : chute à ${f(sOn?.t)} quand Pixel est à x=${f(sOn?.x, 1)} (bloc ${S.CRUSH.x0}…${S.CRUSH.x1}, Pixel ±8)`);
    if (d) console.log(`  honnête : écrasé à ${f(d.t)} à x=${f(d.x, 1)}`);
  }
}
