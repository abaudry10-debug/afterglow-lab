// L'évolution du clip (réelle, rejouable) : 200 créatures par génération.
//   node fall-run/train.mjs <run|jump1|jump2> [graine] [générations] [taille max d'un bloc] [fichier.json]   (4 cœurs)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
const S = createRequire(import.meta.url)('./sim.js');
if (!isMainThread) {
  parentPort.on('message', ({ jobs, mode }) => parentPort.postMessage(jobs.map(([i, g]) => [i, S.run(g, { mode, seconds: mode === 'run' ? 10 : 5 }).fit])));
} else {
  const [mode = 'run', seed = '1', gens = '100', maxS = '3', file] = process.argv.slice(2);
  S.GA.maxS = +maxS;
  const rnd = S.rng(+seed * 7919), workers = Array.from({ length: 4 }, () => new Worker(fileURLToPath(import.meta.url)));
  const all = (pop) => new Promise((ok) => { const out = []; let left = 4;
    workers.forEach((w, k) => { w.once('message', (r) => { for (const [i, f] of r) out[i] = f; if (!--left) ok(out); });
      w.postMessage({ mode, jobs: pop.map((g, i) => [i, g]).filter((_, i) => i % 4 === k) }); }); });
  let pop = Array.from({ length: S.GA.pop }, () => S.randomGenome(rnd)); const hist = [];
  for (let g = 1; g <= +gens; g++) {
    const fit = await all(pop), ord = fit.map((_, i) => i).sort((a, b) => fit[b] - fit[a]), best = pop[ord[0]];
    const r = S.run(best, { mode, rec: true, seconds: mode === 'run' ? 10 : 5 });
    hist.push({ g, fit: +fit[ord[0]].toFixed(3), med: +fit[ord[100]].toFixed(3), H: +r.H0.toFixed(2), dist: +r.dist.toFixed(2), best });
    if (g < 4 || g % Math.ceil(+gens / 12) === 0) console.log(mode, 's' + seed, 'gen', g, 'fit', fit[ord[0]].toFixed(2), 'med', fit[ord[100]].toFixed(2), 'haut', r.H0.toFixed(1), 'n', best.length, 'maxC', r.maxC.toFixed(1), 'maxL', r.maxL.toFixed(1), 'soudés', best.filter((b, i) => i && b.weld).length);
    const pick = () => { let b = ord.length; for (let k = 0; k < S.GA.tour; k++) b = Math.min(b, Math.floor(rnd() * ord.length)); return pop[ord[b]]; };
    const nx = ord.slice(0, S.GA.elite).map((i) => pop[i]);
    while (nx.length < S.GA.pop) nx.push(rnd() < 0.3 ? S.mutate(S.cross(pick(), pick(), rnd), rnd) : S.mutate(pick(), rnd));
    pop = nx;
  }
  if (file) writeFileSync(file, JSON.stringify({ mode, seed: +seed, gens: +gens, ga: S.GA, hist }));
  process.exit(0);
}
