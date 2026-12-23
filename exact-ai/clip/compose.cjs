// Pose l'habillage (overlay.html) sur les images 3D, en plusieurs navigateurs, puis assemble la vidéo muette.
//   node exact-ai/clip/compose.cjs [navigateurs=4] [une image sur=1] [dossier des images 3D] [t1,t2,… : images seules]
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../..'), P = JSON.parse(fs.readFileSync(path.join(__dirname, '../plan.json'))), W = +(process.argv[2] ?? 4), STEP = +(process.argv[3] ?? 1), DIR = path.resolve(process.argv[4] ?? path.join(ROOT, 'film/exact-ai/3d')), ONLY = process.argv[5]?.split(',').map(Number);
const OUT = path.join(ROOT, 'film', STEP > 1 || ONLY ? 'exact-ai-brouillon' : 'exact-ai'), FR = path.join(OUT, 'frames'); fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
(async () => {
  const NF = Math.round(P.DUR * P.FPS), todo = ONLY ? ONLY.map((t) => Math.round(t * P.FPS)) : [...Array(NF).keys()].filter((i) => i % STEP === 0), t0 = Date.now();
  await Promise.all([...Array(W).keys()].map(async (w) => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('erreur', e.message.slice(0, 400)));
    await p.goto(`file://${ROOT}/exact-ai/overlay.html?dir=${DIR}&step=${STEP}`); await p.waitForFunction(() => window.__ready);
    for (let k = w; k < todo.length; k += W) { await p.evaluate((t) => window.__render(t), todo[k] / P.FPS); await p.screenshot({ path: path.join(FR, String(ONLY ? k : todo[k] / STEP).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 97 }); } await b.close(); }));
  if (!ONLY) execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(P.FPS / STEP), '-i', path.join(FR, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', path.join(OUT, 'video.mp4')]);
  console.log(todo.length, 'images en', Math.round((Date.now() - t0) / 1000), 's →', OUT);
})();
