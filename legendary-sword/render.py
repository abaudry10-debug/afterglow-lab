"""Calcule un niveau avec Cycles (Blender en module Python, sans carte graphique) ; reprend là où il s'était arrêté.
  python render.py NIVEAU SORTIE LARGEUR ÉCHANTILLONS [t1,t2,…]   ; STEP=2 : une image sur deux ; LIMIT=secondes ; PART=0/2 ; THREADS=2 ; CAM=… : gros plan"""
import sys, os, time, math
import numpy as np
import plan as P, kit as K, scenes
from kit import bpy, G
def settings(w, spp, expo=0.):
    s = bpy.context.scene; r = s.render; c = s.cycles; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, w * 16 // 9; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.diffuse_bounces = 2; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 32; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 20; c.use_light_tree = True; r.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - High Contrast'; s.view_settings.exposure = expo; r.image_settings.file_format = 'PNG'; r.image_settings.compression = 15
    if 'THREADS' in os.environ: r.threads_mode = 'FIXED'; r.threads = int(os.environ['THREADS'])
    return s
if __name__ == '__main__':
    L, dst, w, spp = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(dst, exist_ok=True); step = int(os.environ.get('STEP', 1)); part, parts = map(int, os.environ.get('PART', '0/1').split('/')); a, b = P.span(L)
    todo = [float(x) for x in sys.argv[5].split(',')] if len(sys.argv) > 5 else [i / P.FPS for i in range(math.ceil(a * P.FPS), math.ceil(b * P.FPS)) if i % step == 0][part::parts]; name = lambda t: os.path.join(dst, f'{L:02d}_{round(t * P.FPS):04d}.png')
    if len(sys.argv) <= 5: todo = [t for t in todo if not os.path.exists(name(t))]
    if not todo: print('rien à faire'); sys.exit()
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); expo = scenes.build(L); s = settings(w, spp, expo); cam = K.obj('cam', bpy.data.cameras.new('cam')); s.camera = cam; cam.data.clip_end = 9000; cam.data.clip_start = .02; print('niveau', L, 'décor', round(time.time() - t0, 1), 's,', len(todo), 'images', flush=True); lim = float(os.environ.get('LIMIT', 1e9))
    for t in todo:
        if time.time() - t0 > lim: break
        q = time.time(); p, g, rl = P.camera(t); K.campose(cam, p, g, P.FOV, rl)
        if 'CAM' in os.environ:  # image d'essai de près : x,y,z,cible x,y,z,angle
            v = [float(x) for x in os.environ['CAM'].split(',')]; p = np.array(v[:3]); K.campose(cam, p, v[3:6], math.radians(v[6])); cam.data.dof.use_dof = True; cam.data.dof.focus_distance = float(np.linalg.norm(np.array(v[3:6]) - p)); cam.data.dof.aperture_fstop = 5.6
        if getattr(G, 'dome', None): K.setm(G.dome, K.tr(*p))
        for f in G.tick: f(t)
        s.cycles.seed = round(t * P.FPS); s.render.filepath = name(t) + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(s.render.filepath, name(t)); print('IMG', L, round(t, 2), round(time.time() - q, 1), 's', flush=True)
