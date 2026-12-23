"""Calcule un monde avec Cycles (Blender en module Python, sans carte graphique) ; reprend là où il s'était arrêté.
  python render.py MONDE SORTIE LARGEUR ÉCHANTILLONS [part/parts] [t1,t2,…] ; LIMIT=secondes ; STEP=1"""
import sys, os, time
import numpy as np
import kit as K, sets, plan as P
from kit import bpy, G
k, dst, w, spp = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); part, parts = map(int, (sys.argv[5] if len(sys.argv) > 5 else '0/1').split('/')); os.makedirs(dst, exist_ok=True); step = int(os.environ.get('STEP', 1))
A = {**{j: P.topen(j) for j in range(5, 11)}, 11: P.T[11] - .35}[k]; B = P.T[k + 1] if k < 11 else P.DUR
todo = [float(x) for x in sys.argv[6].split(',')] if len(sys.argv) > 6 else [i / P.FPS for i in range(int(A * P.FPS) + 1, int(np.ceil(B * P.FPS)) + (k < 11)) if i % step == 0][part::parts]
name = lambda t: os.path.join(dst, f'{round(t * P.FPS):04d}.png'); lim = float(os.environ.get('LIMIT', 1e9)); t0 = time.time()
if len(sys.argv) <= 6: todo = [t for t in todo if not os.path.exists(name(t))]
if not todo: print('rien à faire'); sys.exit()
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; expo = sets.SETS[k](); r = s.render; c = s.cycles
r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, w * 16 // 9; r.film_transparent = True; c.samples = spp + (4 if k == 11 and w > 400 else 0); c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5; c.diffuse_bounces = 1 if k < 9 else 2; c.glossy_bounces = 2; c.transmission_bounces = 3; c.transparent_max_bounces = int(os.environ.get('TB', 24)); c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 14; c.use_light_tree = os.environ.get('LT', '1') == '1' and k in (7, 8, 9, 11)
s.cycles_curves.shape = 'RIBBONS'; s.cycles_curves.subdivisions = 1; r.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Punchy'; s.view_settings.exposure = expo; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.compression = 15
if 'PROCS' in os.environ or parts > 1: r.threads_mode = 'FIXED'; r.threads = max(1, (os.cpu_count() or 4) // int(os.environ.get('PROCS', parts)))
cam = K.obj('cam', bpy.data.cameras.new('cam')); s.camera = cam; cam.data.clip_end = 9000; cam.data.clip_start = .02
print('décor prêt', round(time.time() - t0, 1), 's,', len(todo), 'images', flush=True)
for t in todo:
    if time.time() - t0 > lim: break
    a = time.time(); q = P.cam(t); f, _, u = P.basis(q)
    if k == 11: sets.roomcam(t, cam)
    else: K.campose(cam, q['p'], f, u, P.FY)
    if hasattr(G, 'dome'): K.setm(G.dome, K.tr(*cam.matrix_world.translation))
    r.use_border = False
    if k < 11 and t < P.T[k] - .02:  # seulement ce qu'on voit par la porte
        x, y, z = P.project(q, [[P.X[k], sd * P.DW / 2, h] for sd in (-1, 1) for h in (0, P.DH)])
        if (z > .05).all(): r.use_border = True; r.border_min_x, r.border_max_x = max(0, x.min() / 1080 - .012), min(1, x.max() / 1080 + .012); r.border_min_y, r.border_max_y = max(0, 1 - y.max() / 1920 - .008), min(1, 1 - y.min() / 1920 + .008)
    for g in G.tick: g(t)
    c.seed = round(t * P.FPS); r.filepath = name(t) + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(r.filepath, name(t)); print('IMG', k, round(t, 2), round(time.time() - a, 1), 's', flush=True)
