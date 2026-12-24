"""Calcule les images : python render.py SORTIE LARGEUR ÉCHANTILLONS   ou   Blender -b --factory-startup -P render.py -- SORTIE LARGEUR ÉCHANTILLONS
STEP=2 : une image sur deux ; PART=0/2 : partager entre deux calculs ; LIMIT=secondes ; ONLY=12,40 : ces images ; THREADS=2 ; STYLE=ruby. Reprend là où il s'était arrêté."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import bpy, scene, flow
out, w, spp = ARG[0], int(ARG[1]), int(ARG[2]); os.makedirs(out, exist_ok=True); E_ = os.environ.get; a, b = map(int, E_('PART', '0/1').split('/')); step = int(E_('STEP', 1))
F = [int(x) for x in E_('ONLY').split(',')] if E_('ONLY') else [f for f in range(flow.N) if f % step == 0]; F = [f for f in F if not os.path.exists(f'{out}/{f:04d}.png')][a::b]; t0 = time.time()
S = scene.build(E_('STYLE', 'ruby'), *((96, 56) if w < 600 else (160, 84))); s = scene.settings(w, spp); s.render.fps = flow.FPS
if E_('THREADS'): s.render.threads_mode = 'FIXED'; s.render.threads = int(E_('THREADS'))
P = bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
for k in {'darwin': ['METAL'], 'win32': ['OPTIX', 'CUDA']}.get(sys.platform, []) if P else []:
    P.compute_device_type = k; P.refresh_devices(); [setattr(d, 'use', d.type == k) for d in P.devices]
    if any(d.use for d in P.devices): s.cycles.device = 'GPU'; s.cycles.denoising_use_gpu = k != 'METAL'; print('GPU', k, flush=True); break
for f in F:
    if time.time() - t0 > float(E_('LIMIT', 1e9)): break
    q = time.time(); t = f / flow.FPS; s.frame_set(f); S.set(**flow.params(t)); scene.camera(S, **flow.camera(t)); s.cycles.seed = f; s.render.filepath = f'{out}/{f:04d}.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(s.render.filepath, f'{out}/{f:04d}.png'); print('IMG', f, round(time.time() - q, 1), flush=True)
print('FINI', len(F), round(time.time() - t0), flush=True)
