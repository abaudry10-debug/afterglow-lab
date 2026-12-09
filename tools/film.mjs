// Filme une page d'un mini-projet pour les clips : vidéo 936×912 (l'écran du cadre), son WebAudio, repères.
//   node tools/film.mjs <dossier du projet> --out <dossier> --seconds 12 [--query "a=1&b=2"]
// La page marque ses moments avec window.__mark('nom') ; elle sait qu'on la filme grâce à ?film.
// Sortie : video.webm, audio.webm, capture.json (le format de vesper/tools/clips/run-scene.mjs).
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync, renameSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = resolve(args[0]);
const out = resolve(opt('--out', join(dir, 'film')));
const seconds = Number(opt('--seconds', 12));
const query = opt('--query', '');
const [VW, VH] = [936, 912];
// Playwright : celui des outils de clips de Vesper (son Chromium est déjà installé)
const { chromium } = createRequire(resolve(process.env.CLIPS_TOOLS ?? '/home/user/vesper/tools/clips/package.json'))('playwright');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ttf': 'font/ttf' };
const server = await new Promise((ok) => {
  const s = createServer((req, res) => {
    let f = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(dir)) return res.writeHead(403).end();
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  s.listen(0, '127.0.0.1', () => ok(s));
});

// la prise branchée sur la sortie WebAudio (comme run-scene.mjs)
const TAP = () => {
  let tap = null;
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    const r = connect.call(this, target, ...rest);
    if (target instanceof AudioDestinationNode) {
      if (!tap) {
        const dest = target.context.createMediaStreamDestination();
        const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus' });
        tap = { dest, rec, chunks: [], start: performance.timeOrigin + performance.now() };
        rec.ondataavailable = (e) => e.data.size && tap.chunks.push(e.data);
        rec.start(500);
      }
      connect.call(this, tap.dest);
    }
    return r;
  };
  window.__marks = {};
  window.__mark = (name) => (window.__marks[name] = performance.timeOrigin + performance.now());
  window.__audioStop = async () => {
    if (!tap) return null;
    await new Promise((ok) => ((tap.rec.onstop = ok), tap.rec.stop()));
    const bytes = new Uint8Array(await new Blob(tap.chunks).arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { start: tap.start, data: btoa(bin) };
  };
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, recordVideo: { dir: out, size: { width: VW, height: VH } } });
await ctx.addInitScript(TAP);
const page = await ctx.newPage();
const t0 = Date.now();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/?film${query ? '&' + query : ''}`);
await page.waitForTimeout(seconds * 1000);
const marks = await page.evaluate(() => window.__marks);
const audio = await page.evaluate(() => window.__audioStop());
const video = page.video();
await ctx.close();
await browser.close();
server.close();
renameSync(await video.path(), join(out, 'video.webm'));
const rel = (ms) => Math.max(0, (ms - t0) / 1000);
const m = Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, +rel(v).toFixed(2)]));
m.end ??= seconds;
if (audio?.data) writeFileSync(join(out, 'audio.webm'), Buffer.from(audio.data, 'base64'));
writeFileSync(join(out, 'capture.json'), JSON.stringify({ scene: out, viewport: [VW, VH], screen: { x: 0, y: 0, w: VW, h: VH }, marks: m, hero: {}, audio: audio?.data ? 'audio.webm' : null, audioOffset: audio?.data ? rel(audio.start) : null, errors }, null, 2));
console.log(`→ ${out} ${JSON.stringify(m)}${errors.length ? ' ERREURS : ' + errors.join(' | ') : ''}`);
