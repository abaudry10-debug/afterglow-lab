// Rejoue les créatures montrées dans le clip depuis leurs génomes et enregistre leurs mouvements.
//   node fall-run/pick.mjs            : trained.json → creatures.js (60 images/s, positions au mm)
//   node fall-run/pick.mjs a b c      : d'abord, réunit les sorties de train.mjs (run, jump1, jump2) dans trained.json
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const S = createRequire(import.meta.url)('./sim.js'), D = new URL('.', import.meta.url).pathname;
const SHOW = [['g1', 'run', 1, 10], ['g10', 'run', 10, 10], ['g20', 'run', 20, 10], ['g50', 'run', 50, 10], ['j1', 'jump1', 40, 5], ['j2', 'jump2', 50, 5]];
if (process.argv.length > 4) {
  const T = {}; for (const f of process.argv.slice(2)) { const d = JSON.parse(readFileSync(f)); T[d.mode] = d; for (const h of d.hist) for (const b of h.best) for (const k in b) b[k] = +b[k]; }
  writeFileSync(D + 'trained.json', JSON.stringify(T));
}
const T = JSON.parse(readFileSync(D + 'trained.json')), out = {};
const r3 = (x) => +x.toFixed(3);
for (const [id, mode, gen, seconds] of SHOW) {
  const h = T[mode].hist[gen - 1], r = S.run(h.best, { mode, rec: true, seconds });
  if (Math.abs(r.fit - h.fit) > 0.002) throw new Error(`${id} : le rejeu donne ${r.fit}, l'entraînement ${h.fit}`);
  const low = (q, [w, hh]) => q[1] - (Math.abs(Math.sin(q[2])) * w + Math.abs(Math.cos(q[2])) * hh) / 2;
  // chocs : un bloc touche le sol en tombant ; et le jeu sous la créature (a-t-elle quitté le sol ?)
  const hits = []; let air = 0, airT = 0;
  for (let k = 1; k < r.fr.length; k++) {
    let mn = 1e9;
    r.fr[k].forEach((q, i) => { const a = low(r.fr[k - 1][i], r.blocks[i]), b = low(q, r.blocks[i]); mn = Math.min(mn, b);
      const v = (low(r.fr[Math.max(0, k - 3)][i], r.blocks[i]) - b) * 60 / 3, m = r.blocks[i][0] * r.blocks[i][1];
      if (b < 0.04 && a >= 0.04 && v > 0.8) hits.push([r3(k / 60), r3(q[0]), r3(v), r3(m)]); });
    if (mn > 0.03) { airT += 1 / 60; air = Math.max(air, mn); }
  }
  const s = r.fit * (mode === 'run' ? 10 : 1);
  console.log(id, 'gen', gen, 'hauteur', r.H0.toFixed(1), 'score', s.toFixed(2), 'arrêt', (r.cs.findIndex((c) => Math.abs(c[0] - r.cs.at(-1)[0]) < 0.05) / 60).toFixed(1), 's | quitte le sol', airT.toFixed(2), 's, max', air.toFixed(2), 'm | chocs', hits.filter((h) => h[2] * h[3] > 1).map((h) => h[0].toFixed(2) + ':' + (h[2] * h[3]).toFixed(0)).join(' '), '| maxC t', (r.cs.findIndex((c) => c[1] === r.maxC) / 60).toFixed(2), 'maxL t', (r.lw.indexOf(Math.max(...r.lw)) / 60).toFixed(2));
  out[id] = { gen, mode, H: r3(r.H0), score: r3(s), low: r.low, blocks: r.blocks.map((b) => b.map(r3)), parent: h.best.map((b, i) => (i ? b.p : -1)), joints: h.best.map((b) => b.weld), hits,
    fr: r.fr.map((f) => f.flatMap((q) => q.map(r3))), cs: r.cs.map((c) => c.map(r3)), lw: r.lw.map(r3) };
}
writeFileSync(D + 'creatures.js', `(function (r, d) { if (typeof module === 'object') module.exports = d; else r.CREATURES = d; })(this, ${JSON.stringify(out)});\n`);
