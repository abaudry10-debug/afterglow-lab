// Filme une page d'un mini-projet pour les clips : vidéo 936×912 (l'écran du cadre), son WebAudio, repères.
//   node tools/film.mjs <dossier du projet> --out <dossier> --seconds 12 [--query "a=1&b=2"] [--size 1080x1920] [--frames]
// --frames : image par image (net, sans saccades) pour une page qui sait se dessiner à l'instant t :
//   window.__render(t) dessine l'instant t, window.__plan donne ses repères ({ nom: secondes }) ;
//   le son vient d'un second passage en temps réel (?film), recalé sur son repère « start ».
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
const [VW, VH] = opt('--size', '936x912').split('x').map(Number);
const FRAMES = args.includes('--frames');
const AUDIO_ONLY = args.includes('--audio-only'); // avec --frames : refait seulement le son, garde video.mp4
const FPS = 30;
// --init a.js,b.js : scripts ajoutés à la page avant les siens (ex. un joueur automatique)
const INIT = opt('--init', '') ? opt('--init', '').split(',').map((f) => readFileSync(resolve(f), 'utf8')) : [];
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

if (FRAMES) {
  const { spawn } = await import('node:child_process');
  if (!AUDIO_ONLY) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const base = `http://127.0.0.1:${server.address().port}/?film${query ? '&' + query : ''}`;
  const errors = [];
  // 1. le son, en temps réel
  const actx = await browser.newContext({ viewport: { width: VW, height: VH } });
  await actx.addInitScript(TAP);
  const ap = await actx.newPage();
  ap.on('pageerror', (e) => errors.push(String(e)));
  await ap.goto(base + '&audioonly');
  await ap.waitForTimeout(seconds * 1000 + 1500);
  const amarks = await ap.evaluate(() => window.__marks);
  const audio = await ap.evaluate(() => window.__audioStop());
  await actx.close();
  if (AUDIO_ONLY) {
    const cap = JSON.parse(readFileSync(join(out, 'capture.json'), 'utf8'));
    writeFileSync(join(out, 'audio.webm'), Buffer.from(audio.data, 'base64'));
    cap.audio = 'audio.webm'; cap.audioOffset = +((audio.start - amarks.start) / 1000).toFixed(3); cap.errors = errors;
    writeFileSync(join(out, 'capture.json'), JSON.stringify(cap, null, 2));
    await browser.close(); server.close();
    console.log(`→ son seul ${out}, décalé de ${cap.audioOffset} s${errors.length ? ' ERREURS : ' + errors.join(' | ') : ''}`);
    process.exit(0);
  }
  // 2. l'image, instant par instant
  const vctx = await browser.newContext({ viewport: { width: VW, height: VH } });
  const vp = await vctx.newPage();
  vp.on('pageerror', (e) => errors.push(String(e)));
  await vp.goto(base + '&frames');
  await vp.waitForFunction(() => window.__render && window.__plan);
  const plan = await vp.evaluate(() => window.__plan);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', join(out, 'video.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(seconds * FPS);
  for (let i = 0; i < n; i++) {
    await vp.evaluate((t) => window.__render(t), i / FPS);
    const png = await vp.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) await new Promise((ok) => ff.stdin.once('drain', ok));
    if (i % 150 === 0) process.stdout.write(`  image ${i}/${n}\r`);
  }
  ff.stdin.end();
  await new Promise((ok) => ff.on('close', ok));
  await vctx.close();
  await browser.close();
  server.close();
  const m = { ...plan, end: seconds };
  if (audio?.data) writeFileSync(join(out, 'audio.webm'), Buffer.from(audio.data, 'base64'));
  const audioOffset = audio?.data && amarks.start ? +((audio.start - amarks.start) / 1000).toFixed(3) : null;
  writeFileSync(join(out, 'capture.json'), JSON.stringify({ scene: out, viewport: [VW, VH], screen: { x: 0, y: 0, w: VW, h: VH }, video: 'video.mp4', marks: m, hero: {}, audio: audio?.data ? 'audio.webm' : null, audioOffset, errors }, null, 2));
  console.log(`→ ${out} ${JSON.stringify(m)} son décalé de ${audioOffset} s${errors.length ? ' ERREURS : ' + errors.join(' | ') : ''}`);
  process.exit(0);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, recordVideo: { dir: out, size: { width: VW, height: VH } } });
await ctx.addInitScript(TAP);
for (const content of INIT) await ctx.addInitScript({ content });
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
