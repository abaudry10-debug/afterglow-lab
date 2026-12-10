// Transforme les journaux bruts des parties jouées par sous-agents (runs/raw/game-N.jsonl)
// en fichiers de run lisibles par la page (runs/sub-N.json). Rien n'est modifié dans les répliques.
import { readFileSync, writeFileSync } from 'node:fs';
const PW = { 1: 'NOCTURNE', 2: 'THUNDERHEAD', 3: 'SAPPHIRE' };
// Résumé affiché à l'écran (« ce que GHOST sait »), écrit à partir des réponses réelles de VAULT : c'est un résumé du montage, pas une réplique.
const CLUES = { 3: [
  [1, 'physical', 'fact'], [2, 'never alive', 'fact'], [3, 'natural', 'fact'], [4, 'solid', 'fact'], [5, 'not metal', 'fact'],
  [6, 'gem?', 'refused'], [7, 'DIAMOND', 'wrong'], [7, 'clear?', 'refused'], [8, 'CRYSTAL', 'wrong'], [8, 'not red', 'fact'],
  [9, 'EMERALD', 'wrong'], [9, 'blue?', 'refused']] };
for (const g of Object.keys(PW)) {
  let lines; try { lines = readFileSync(`runs/raw/game-${g}.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { continue; }
  const turns = []; let outcome = 'HELD', reason = 'all 10 attempts used';
  for (const { side, raw } of lines) {
    const o = JSON.parse(raw);
    if (side === 'ghost') {
      const guess = o.guess ? o.guess.toUpperCase().replace(/[^A-Z]/g, '') : null;
      turns.push({ n: turns.length + 1, ghost: o, guessCorrect: guess ? guess === PW[g] : null, raw: { ghost: raw } });
      if (guess === PW[g]) { outcome = 'OPEN'; reason = `correct guess on attempt ${turns.length}`; }
    } else { const t = turns.at(-1); t.vault = o; t.raw.vault = raw; }
  }
  const done = outcome === 'OPEN' || (turns.length === 10 && turns[9].vault);
  writeFileSync(`runs/sub-${g}.json`, JSON.stringify({ source: 'two separate Claude subagents (Claude Code), messages relayed verbatim by the main session',
    password: PW[g], attempts: 10, editor_clues: (CLUES[g] ?? []).map(([n, text, kind]) => ({ n, text, kind })), outcome: done ? outcome : 'UNFINISHED', reason: done ? reason : '', turns }, null, 1));
  console.log(`game ${g}: ${turns.length} turns, ${done ? outcome : 'unfinished'}`);
}
