// L'entraînement du clip (réel, rejouable au bit près) : germe 6, 100 oiseaux par génération, jusqu'à la 1re
// génération où un oiseau passe les 50 portes (la 11e). Sur 10 germes essayés, le 1er oiseau arrivé est apparu entre
// la génération 4 et la 11 ; le germe 6 est gardé pour son plateau : de la génération 4 à la 10, personne ne passe
// la porte 49 (voir README.md). SEED=n pour en essayer un autre.
//   node ai-flight/train.mjs   →  ai-flight/trained.json (< 1 s)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const S = createRequire(import.meta.url)('./sim.js');
const SEED = +(process.env.SEED ?? 6), KEEP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const pack = (pop) => pop.map((w) => w.map((x) => Math.round(x * 256)));
const out = { seed: SEED, ga: S.GA, course: S.COURSE_SEED, hist: [], keep: {} };
S.evolve(200, SEED, (g, pop, birds) => {
  const gates = birds.map((b) => b.gates), fin = birds.filter((b) => b.done).length;
  const alive = []; for (let k = 0; k <= S.NG; k++) alive.push(gates.filter((x) => x >= k).length);
  out.hist.push({ best: Math.max(...gates), fin, med: [...gates].sort((a, b) => a - b)[50], alive });
  if (KEEP.includes(g + 1)) out.keep[g + 1] = pack(pop);
  if (fin) { out.first = g + 1; return false; }
});
writeFileSync(new URL('./trained.json', import.meta.url), JSON.stringify(out));
console.log('1re génération avec un oiseau arrivé :', out.first);
console.log('meilleur nombre de portes par génération :', out.hist.map((h) => h.best).join(' '));
console.log('génération', out.first, ': vivants après chaque porte', out.hist.at(-1).alive.join(','));
