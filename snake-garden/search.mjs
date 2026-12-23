// Cherche une belle partie : beaucoup de tirages de fruits, on garde les parties courtes, pleines de frôlements, et qui finissent
// dans la position du départ (pour la boucle). Toutes suivent les mêmes règles.   node snake-garden/search.mjs [graines]
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { createRequire } from 'node:module';
const G = createRequire(import.meta.url)('./game.js'), M = +(process.argv[3] ?? 256), BW = 90, PK = 9, NF = 23;
if (isMainThread) {
  const n = +(process.argv[2] ?? 8), all = []; let left = 4;
  for (let w = 0; w < 4; w++) new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { w, n } }).on('message', (x) => all.push(x)).on('exit', () => { if (--left) return; all.sort((a, b) => b.graze - a.graze); for (const x of all.slice(0, 6)) console.log(JSON.stringify(x)); console.log(all.length, 'parties'); });
} else for (let seed = workerData.w + 1; seed <= workerData.n * 4; seed += 4) {
  let beam = [{ g: G.start(seed), picks: [] }]; const done = [];
  for (let i = 0; i < NF + 2 && beam.length; i++) {
    const nx = []; for (const b of beam) for (let k = 0; k < PK; k++) { const g = G.fruit(G.clone(b.g), k, 2500), F = g.fruits[g.fruits.length - 1], picks = b.picks.concat(k); if (g.over) { if (g.m === M && G.closed(g)) done.push({ seed, picks, graze: g.graze, m: g.m, d: g.fruits.map((f) => f.eat - f.from).join(' ') }); continue; } if (g.m > M) continue;
      // au même nombre de fruits : proche du rythme voulu, beaucoup de frôlements, pas de fruit trop loin ; et la tête doit pouvoir finir au bon endroit
      const endAt = g.seq[G.L0 - 1], ahead = g.route.indexOf(endAt), toEnd = ahead > 0 ? ahead : g.route.length - 1 + g.seq.slice(g.tail).lastIndexOf(endAt), want = M - g.m, o1 = toEnd - want, off = o1 >= 0 ? o1 : g.len > 150 ? 400 : o1 + 192; // cases à « sauter » d'ici la fin
      nx.push({ g, picks, s: g.graze * 1.2 - Math.abs(g.m - (i + 1) * (M / NF)) * 0.5 - Math.max(0, F.eat - F.from - 20) * 0.6 - off * (0.06 + 0.30 * Math.min(1, g.len / 150) ** 2) + Math.random() * 3 }); }
    nx.sort((a, b) => b.s - a.s); beam = nx.slice(0, BW);
  }
  done.sort((a, b) => b.graze - a.graze); done.slice(0, 2).forEach((x) => parentPort.postMessage(x));
}
