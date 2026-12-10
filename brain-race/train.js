// Entraîne la bille « IA » (algorithme génétique de race.js) et garde trois générations pour le clip.
//   node brain-race/train.js  →  brain-race/trained.json
const B = require('./race.js'), fs = require('fs'), path = require('path');
const KEEP = [0, 29, 399], out = { gens: {}, hist: [] };
const { hist } = B.evolve(400, 100, 3, (g, scored) => {
  if (KEEP.includes(g)) out.gens[g + 1] = scored.slice(0, 60).map((s) => s.gen.map((a) => +a.toFixed(4)));
});
out.hist = hist.map((h) => ({ done: h.done, time: h.time ? +h.time.toFixed(3) : null }));
fs.writeFileSync(path.join(__dirname, 'trained.json'), JSON.stringify(out));
console.log('gardé', Object.keys(out.gens), 'meilleur temps', hist[hist.length - 1].time);
