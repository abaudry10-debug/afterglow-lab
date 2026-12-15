// Les entraînements du clip (tous réels, rejouables au bit près) :
//   1) la règle d'origine (« coins ») : germe 5, 400 générations de 100 voitures. Sur 8 germes essayés pendant
//      300 générations, 2 ont trouvé la boucle du rond-point (germes 4 et 5) et seul le germe 5 l'a gardée (voir journal/clips.md) ;
//   2) la même avec une seule ligne changée (« fixed ») : même germe 5, 300 générations ;
//   3) 4 adversaires pour la course : le champion de « fixed » avec les germes 1 à 4.
//   node ai-cheat/train.mjs   →  ai-cheat/trained.json (≈ 3 min)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const S = createRequire(import.meta.url)('./sim.js');

const pack = (pop) => pop.map((w) => w.map((x) => Math.round(x * 256)));
function train(mode, seed, gens, keep) {
  const out = { mode, seed, gens, keep: {}, hist: [] };
  let champ = null;
  S.evolve(gens, seed, mode, (g, pop, res) => {
    const C = res.cars, f = [...res.fitness].sort((a, b) => b - a), fin = C.filter((c) => c.cause === 'finish');
    out.hist.push({
      best: f[0], med: f[50], fin: fin.length, loop: C.filter((c) => c.ring >= 10).length,
      crash: C.filter((c) => c.cause === 'crash').length, stall: C.filter((c) => c.cause === 'stall').length,
      time: fin.length ? +Math.min(...fin.map((c) => c.end)).toFixed(2) : null,
    });
    if (keep.includes(g + 1)) out.keep[g + 1] = { genomes: pack(pop), fitness: [...res.fitness] };
    if (g + 1 === gens) { const i = res.fitness.indexOf(f[0]); champ = pack([pop[i]])[0]; }
  });
  out.champion = champ;
  return out;
}
const t0 = Date.now();
const coins = train('coins', 5, 400, [1, 5, 10, 20, 30, 35, 40, 60, 100, 150, 180, 200, 202, 203, 204, 205, 207, 210, 220, 250, 300, 350, 400]);
console.log(`règle d'origine : ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const fixed = train('fixed', 5, 300, [1, 5, 10, 20, 30, 40, 60, 100, 150, 200, 300]);
console.log(`règle corrigée : ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const rivals = [1, 2, 3, 4].map((seed) => train('fixed', seed, 300, []).champion);
console.log(`adversaires : ${((Date.now() - t0) / 1000).toFixed(0)} s`);
writeFileSync(new URL('./trained.json', import.meta.url), JSON.stringify({ ga: S.GA, coins, fixed, rivals }));
for (const [name, r] of [['coins', coins], ['fixed', fixed]]) {
  const h = r.hist;
  console.log(name, 'gen 1', JSON.stringify(h[0]), 'gen 200', JSON.stringify(h[199]), 'dernière', JSON.stringify(h.at(-1)));
}
