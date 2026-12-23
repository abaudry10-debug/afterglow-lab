"""Calcule les images 3D avec Cycles (Blender en module Python, sans carte graphique), reprend là où il s'était arrêté.
  python render.py SORTIE LARGEUR ÉCHANTILLONS [une image sur=1] [part/parts] [t1,t2,…]"""
import sys, os, time
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan as P, scene as S
dst, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); step = int(sys.argv[4]) if len(sys.argv) > 4 else 1; part, parts = map(int, (sys.argv[5] if len(sys.argv) > 5 else '0/1').split('/')); os.makedirs(dst, exist_ok=True)
t0 = time.time(); G = S.build(85000 if w > 400 else 30000); s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, w * 16 // 9; c = s.cycles
c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 3; c.transparent_max_bounces = 40; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 12; c.use_light_tree = False
s.cycles_curves.shape = 'RIBBONS'; s.cycles_curves.subdivisions = 1; r.use_persistent_data = True; r.film_transparent = False; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Punchy'; s.view_settings.exposure = .25
r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 96
if parts > 1: r.threads_mode = 'FIXED'; r.threads = max(1, (os.cpu_count() or 4) // parts)
todo = [float(x) for x in sys.argv[6].split(',')] if len(sys.argv) > 6 else [i / P.FPS for i in range(0, P.NF3D, step)][part::parts]
print('scène prête', round(time.time() - t0, 1), 's', flush=True); lim = float(os.environ.get('LIMIT', 1e9))
for t in todo:
    f = os.path.join(dst, f'{round(t * P.FPS):04d}.jpg')
    if (os.path.exists(f) and len(sys.argv) <= 6) or time.time() - t0 > lim: continue
    a = time.time(); s.cycles.seed = round(t * P.FPS); S.set_time(t); r.filepath = f + '.tmp.jpg'; bpy.ops.render.render(write_still=True); os.replace(f + '.tmp.jpg', f); print('IMG', round(t, 2), round(time.time() - a, 1), 's', flush=True)
