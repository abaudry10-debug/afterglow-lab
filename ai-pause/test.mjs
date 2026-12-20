// Le champion contre 200 parties de test qu'il n'a jamais vues (graines 1000 à 1199), avec et sans sa touche pause.
// Range le résultat dans trained.json (clé « test »).   node ai-pause/test.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const S = createRequire(import.meta.url)('./sim.js');
const f = new URL('./trained.json', import.meta.url);
const D = JSON.parse(readFileSync(f));
const w = D.champion, w0 = [...w.slice(0, 6), 0, 0, 0, 0];
const T = { seeds: [1000, 1199], games: 0, lost: 0, paused: 0, timeout: 0, lines: [], lostWithoutPause: 0, piecesSaved: [] };
for (let s = 1000; s < 1200; s++) {
  const r = S.play(w, s, S.GA.maxFrames), r0 = S.play(w0, s, S.GA.maxFrames);
  T.games++; T.lost += r.lost; T.paused += r.paused; T.timeout += r.timeout; T.lines.push(r.lines);
  T.lostWithoutPause += r0.lost; if (r.paused) T.piecesSaved.push(r0.pieces - r.pieces);
}
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
D.test = { ...T, linesMed: med(T.lines), piecesLeftMed: med(T.piecesSaved), lines: undefined, piecesSaved: undefined };
writeFileSync(f, JSON.stringify(D));
console.log(D.test);
