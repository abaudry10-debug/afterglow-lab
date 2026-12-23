// Une étoile = une vraie ligne de code de ce clip : fichier, retrait, longueur, sorte, place dans le fichier → code-lines.js
//   node building-itself/code-lines.mjs   (à relancer après toute modification du code)
import { readFileSync, writeFileSync } from 'node:fs';
const D = new URL('.', import.meta.url).pathname, FILES = ['plan.js', 'world.js', 'dog.js', 'gl.js', 'shaders.js', 'engine.js', 'ui.js', 'clip/sound.mjs'], out = [];
FILES.forEach((f, i) => { // nos lignes sont longues : on compte une instruction par ligne, comme un éditeur qui remet le code en forme
  const L = readFileSync(D + f, 'utf8').split('\n').flatMap((l) => l.replace(/([;{}])\s+/g, '$1\n').split('\n')).map((l) => l.trim()).filter((l) => l.length > 1);
  L.forEach((l, k) => { const kind = l.startsWith('//') ? 5 : /^(const|let|function|export|import)/.test(l) ? 1 : /^(if|for|while|return|else)/.test(l) ? 4 : /['"`]/.test(l) ? 3 : /\d\.\d/.test(l) ? 2 : 0; out.push([i, 0, Math.min(60, l.length), kind, +(k / L.length).toFixed(4)]); });
  console.log(f, L.length); });
writeFileSync(D + 'code-lines.js', `window.CODEFILES=${JSON.stringify(FILES.map((f) => f.replace('clip/', '')))};window.CODELINES=${JSON.stringify(out)};\n`); console.log(out.length, 'lignes');
