// Monte le clip « mer de nuages » à partir des images filmées (node cloudsea/clip/render.cjs : 960 images, 0 → 32 s) :
//   - la boucle : les 2 dernières secondes calculées (30 → 32 s) sont fondues dans les 2 premières ; tout le reste
//     (caméra, herbe, pin, oiseaux, Pixel, poussières) est périodique sur 30 s, seuls les nuages coulent ;
//   cloudsea/export/extra-49-T-cloudsea-clean.mp4    : l'image seule, sans texte ni son (la base pour la musique de l'auteur)
//   cloudsea/export/extra-49-T-cloudsea.mp4          : 2 lignes de texte au début + l'ambiance (vent, herbe), à -30 LUFS
//   cloudsea/export/extra-49-T-cloudsea-ambiance.wav : l'ambiance seule, en boucle de 30 s
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { renderAmbience, SR } from './sound.mjs';
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const FR = `${ROOT}/film/cloudsea/frames`, EXP = `${ROOT}/cloudsea/export`, TMP = `${ROOT}/film/cloudsea`;
mkdirSync(EXP, { recursive: true });
const FPS = 30, DUR = 30, XF = 2, NF = DUR * FPS, NX = XF * FPS;
if (readdirSync(FR).filter((f) => /^\d{4}\.png$/.test(f)).length !== NF + NX) throw new Error('filmer d\'abord : node cloudsea/clip/render.cjs');

// 1. la boucle d'images (sans perte) : début fondu = mélange de [30 → 32 s] et [0 → 2 s]
const S = `(st(0,clip(N/${NX - 1},0,1));ld(0)*ld(0)*(3-2*ld(0)))`;
execFileSync('ffmpeg', ['-v', 'error', '-y',
  '-framerate', String(FPS), '-start_number', '0', '-i', `${FR}/%04d.png`,
  '-framerate', String(FPS), '-start_number', String(NF), '-i', `${FR}/%04d.png`,
  '-filter_complex',
  `[0:v]split[a][b];[a]trim=end_frame=${NX},setpts=PTS-STARTPTS,format=gbrp[ah];[b]trim=start_frame=${NX}:end_frame=${NF},setpts=PTS-STARTPTS[rest];` +
  `[1:v]trim=end_frame=${NX},setpts=PTS-STARTPTS,format=gbrp[bh];[ah][bh]blend=all_expr='B+(A-B)*${S}',format=rgb24[head];[head][rest]concat=n=2:v=1,format=rgb24[v]`,
  '-map', '[v]', '-c:v', 'ffv1', `${TMP}/loop.mkv`], { stdio: 'inherit' });

// 2. l'ambiance : -30 LUFS (un fond discret sous une musique)
function writeWav(file, l, r) {
  const n = l.length, wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28);
  wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4); }
  writeFileSync(file, wav);
}
const loud = (f) => { const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const last = (re) => +[...log.matchAll(re)].pop()?.[1]; return { I: last(/I:\s+(-?[\d.]+) LUFS/g), peak: last(/Peak:\s+(-?[\d.]+) dBFS/g) }; };
const amb = renderAmbience(), WAV = `${EXP}/extra-49-T-cloudsea-ambiance.wav`;
let g = 0.5, m;
for (let k = 0; k < 5; k++) {
  writeWav(WAV, amb.l.map((x) => x * g), amb.r.map((x) => x * g));
  m = loud(WAV); console.log(`ambiance : ${m.I} LUFS, crête ${m.peak} dBFS`);
  if (Math.abs(m.I + 30) < 0.2) break;
  g *= 10 ** ((-30 - m.I) / 20);
}

// 3. les deux vidéos (gradfun : pas de bandes dans le dégradé du ciel)
const common = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${TMP}/loop.mkv`, '-vf', 'gradfun=1.6:24', ...common, '-an', `${EXP}/extra-49-T-cloudsea-clean.mp4`], { stdio: 'inherit' });
const FONT = `${process.env.CLIPS_FONTS ?? '/usr/share/fonts/opentype/inter'}/InterDisplay-SemiBold.otf`;
const line = (txt, y, t0, t1, size) => `drawtext=fontfile=${FONT}:text='${txt}':fontsize=${size}:fontcolor=0xFBF4E6:x=(w-text_w)/2:y=${y}:shadowcolor=0x0A0C18@0.55:shadowx=0:shadowy=3:` +
  `alpha='if(lt(t,${t0}),0,if(lt(t,${t0 + 0.6}),(t-${t0})/0.6,if(lt(t,${t1 - 0.8}),1,if(lt(t,${t1}),(${t1}-t)/0.8,0))))'`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${TMP}/loop.mkv`, '-i', WAV,
  '-vf', `gradfun=1.6:24,${line('No camera. No footage.', 250, 0, 5.4, 62)},${line('Every blade of grass is code.', 335, 0.7, 5.6, 50)}`,
  ...common, '-c:a', 'aac', '-b:a', '256k', '-t', String(DUR), `${EXP}/extra-49-T-cloudsea.mp4`], { stdio: 'inherit' });
for (const f of ['extra-49-T-cloudsea.mp4', 'extra-49-T-cloudsea-clean.mp4']) {
  const fr = +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', `${EXP}/${f}`], { encoding: 'utf8' });
  console.log(`→ ${f} : ${fr} images`);
  if (fr !== NF) throw new Error('nombre d\'images inattendu');
}
