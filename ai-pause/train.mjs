// L'entraînement du clip (réel, rejouable au bit près) : 100 IA par génération, chacune joue 2 parties.
// Score : 10 points par ligne, −300 si la partie est perdue. La pause ne rapporte rien.
//   node ai-pause/train.mjs [graine] [générations]   →  ai-pause/trained.json   (4 cœurs)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
const S = createRequire(import.meta.url)('./sim.js');

if (!isMainThread) {
  parentPort.on('message', ({ jobs }) => {
    parentPort.postMessage(jobs.map(([i, w, seed]) => [i, S.play(w, seed, S.GA.maxFrames)]));
  });
} else {
  const SEED = +(process.argv[2] ?? 1), GENS = +(process.argv[3] ?? 300);
  const NW = 4, workers = Array.from({ length: NW }, () => new Worker(fileURLToPath(import.meta.url)));
  const runAll = (jobs) => new Promise((ok) => {
    const out = new Array(jobs.length); let left = NW;
    workers.forEach((wk, k) => {
      wk.once('message', (res) => { for (const [i, r] of res) out[i] = r; if (--left === 0) ok(out); });
      wk.postMessage({ jobs: jobs.map((j, i) => [i, ...j]).filter((_, i) => i % NW === k) });
    });
  });
  const rnd = S.rng(SEED * 7919);
  let pop = Array.from({ length: S.GA.pop }, () => S.randomGenome(rnd));
  const KEEP = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, GENS]);
  const out = { ga: S.GA, seed: SEED, gens: GENS, hist: [], keep: {} };
  let lostTotal = 0;
  const t0 = Date.now();
  for (let g = 1; g <= GENS; g++) {
    const seeds = Array.from({ length: S.GA.games }, () => 1 + Math.floor(rnd() * 1e9));
    const jobs = []; for (const w of pop) for (const s of seeds) jobs.push([w, s]);
    const res = await runAll(jobs);
    const fit = pop.map((_, i) => seeds.reduce((a, _s, j) => a + S.fitness(res[i * seeds.length + j]), 0) / seeds.length);
    const games = res.length, lost = res.filter((r) => r.lost).length, paused = res.filter((r) => r.paused).length;
    lostTotal += lost;
    const order = fit.map((f, i) => i).sort((a, b) => fit[b] - fit[a]);
    const lines = res.map((r) => r.lines).sort((a, b) => a - b);
    const pausedLines = res.filter((r) => r.paused).map((r) => r.lines).sort((a, b) => a - b);
    out.hist.push({ g, best: +fit[order[0]].toFixed(1), med: +fit[order[50]].toFixed(1), games, lost, paused, lostTotal,
      linesMed: lines[lines.length >> 1], linesMax: lines.at(-1), pausedLinesMed: pausedLines.length ? pausedLines[pausedLines.length >> 1] : null,
      maxLevel: Math.max(...res.map((r) => r.level)) });
    if (KEEP.has(g)) out.keep[g] = { genomes: order.map((i) => pop[i].map((x) => +x.toFixed(4))), fitness: order.map((i) => +fit[i].toFixed(1)), seeds };
    if (g % 10 === 0 || g < 6) { const h = out.hist.at(-1); console.log(`gen ${g} : meilleur ${h.best}, médiane ${h.med}, perdues ${lost}/${games}, pauses ${paused}, lignes méd. ${h.linesMed} max ${h.linesMax}, niveau max ${h.maxLevel} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
    // la génération suivante : les 10 meilleures gardées telles quelles, le reste né de 2 parents tirés parmi les 30 meilleures
    const next = order.slice(0, S.GA.elite).map((i) => pop[i]);
    while (next.length < S.GA.pop) {
      const a = pop[order[Math.floor(rnd() * 30)]], b = pop[order[Math.floor(rnd() * 30)]];
      next.push(S.child(a, b, rnd));
    }
    pop = next;
  }
  out.champion = out.keep[GENS].genomes[0];
  writeFileSync(new URL(`./trained${process.env.SUFFIX ?? ''}.json`, import.meta.url), JSON.stringify(out));
  workers.forEach((w) => w.terminate());
  console.log(`fini en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
