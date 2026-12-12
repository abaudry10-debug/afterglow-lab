// L'entraînement du clip : 1 000 générations de 100 Pixel, germe 2 (choisi parmi 30 essais : c'est celui qui bloque le
// plus longtemps sous le plafond à piques ; tous les essais sont réels, voir journal/clips.md).
//   node learn-jump/train.mjs   →  learn-jump/trained.json (≈ 20 s)
// On garde les réseaux des 100 Pixel de quelques générations (poids × 256, entiers) et, pour chaque génération,
// les chiffres : arrivés, meilleur temps, où l'on meurt (tête dans le plafond, pique au sol…).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const S = createRequire(import.meta.url)('./sim.js');

const SEED = 2, GENS = 1000;
const KEEP = [1, 2, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 85, 89, 90, 91, 92, 95, 100, 110, 125, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
// où meurt-on : sous le plafond à piques (tête / pique au sol), ailleurs
const ceilHead = (h) => h && h[2] === 3;
const ceilFeet = (h) => h && h[2] === 2 && h[0] === 6 && h[1] === 10;
const out = { seed: SEED, gens: GENS, ga: S.GA, keep: {}, hist: [] };
const t0 = Date.now();
S.evolve(GENS, SEED, (g, pop, res) => {
  const A = res.agents, done = A.filter((a) => a.done);
  out.hist.push({
    best: +Math.max(...A.map((a) => a.best)).toFixed(1),
    done: done.length,
    time: done.length ? +(Math.min(...done.map((a) => a.end)) / 60).toFixed(3) : null,
    head: A.filter((a) => ceilHead(a.hit)).length,
    feet: A.filter((a) => ceilFeet(a.hit)).length,
    stall: A.filter((a) => a.cause === 'stall').length,
  });
  if (KEEP.includes(g + 1)) out.keep[g + 1] = { genomes: pop.map((w) => w.map((x) => Math.round(x * 256))), fitness: res.fitness };
});
writeFileSync(new URL('./trained.json', import.meta.url), JSON.stringify(out));
const h = out.hist, first = h.findIndex((x) => x.done > 0) + 1;
console.log(`${GENS} générations en ${((Date.now() - t0) / 1000).toFixed(1)} s ; 1re arrivée gen ${first} ; gen 1000 : ${h.at(-1).done} arrivés, ${h.at(-1).time} s`);
for (const g of [1, 10, 30, 50, 70, 89, 90, 91, 100, 150, 1000]) console.log(`  gen ${String(g).padStart(4)}`, JSON.stringify(h[g - 1]));
