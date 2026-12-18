// Calcule les images [a, b) du clip « coast » et les envoie brutes (RGBA 1080 × 1920) sur la sortie standard.
// Lancé en 4 exemplaires par make-clip.mjs (un par cœur).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const D = new URL('..', import.meta.url).pathname;
require(D + 'pixel-dog.js'); require(D + 'lib.js'); const S = require(D + 'scenes.js');
const [a, b, fps] = process.argv.slice(2).map(Number);
const buf = new Uint8ClampedArray(S.OW * S.OH * 4);
for (let i = a; i < b; i++) {
  S.render(i / fps, buf);
  if (!process.stdout.write(Buffer.from(buf))) await new Promise((r) => process.stdout.once('drain', r));
}
