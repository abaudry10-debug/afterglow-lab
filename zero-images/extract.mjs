// Prépare les données de la page : les sprites de Vesper, rendus par le code du jeu (dist/js/engine/sprites.js).
//   node extract.mjs   → sprites-data.js
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const DIST = '/home/user/vesper/dist';
const { chromium } = createRequire('/home/user/vesper/tools/clips/package.json')('playwright');
const NAMES = [
  ['dog', "m.dogSprite('right', { pose: 'stand' })"], ['hero', "m.hero('down', 0)"],
  ...['tree', 'car', 'thermometer', 'shed', 'panel', 'houseFront', 'houseDoor', 'labFront', 'labEmblem', 'resFront', 'metroSign',
    'stairs', 'desk', 'shelf', 'book', 'bed', 'toybox', 'lampBox', 'counter', 'musicBox', 'heatAlert', 'turbine', 'telescope',
    'locker', 'terminal', 'fence', 'rubble', 'signLeft', 'grass', 'sand', 'road', 'deadPlants', 'plantsSign', 'ladder', 'dogBasket'].map((n) => [n, `m.tile('${n}', 0)`]),
  ['dogSit', "m.dogSprite('left', { pose: 'sit', eye: 'happy', tail: 0 })"], ['heroR', "m.hero('right', 1)"],
];
const server = createServer((q, r) => {
  const f = join(DIST, decodeURIComponent(q.url.split('?')[0]));
  if (!existsSync(f) || statSync(f).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html' }[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(0);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${server.address().port}/index.html`);
const res = await page.evaluate(async (names) => {
  const m = await import('/js/engine/sprites.js');
  const out = [];
  for (const [name, call] of names) {
    const cv = new Function('m', `return ${call}`)(m);
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const px = [];
    for (let i = 0; i < d.length; i += 4) px.push(d[i + 3] < 128 ? 0 : '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''));
    out.push({ name, w: cv.width, h: cv.height, px });
  }
  return out;
}, NAMES);
await browser.close(); server.close();
writeFileSync('sprites-data.js', `// Les sprites de Vesper, calculés par le code du jeu (src/engine/sprites.ts). Aucun fichier image.\nwindow.SPRITES = ${JSON.stringify(res)};\n`);
console.log(res.map((s) => `${s.name} ${s.w}x${s.h}`).join(', '));
