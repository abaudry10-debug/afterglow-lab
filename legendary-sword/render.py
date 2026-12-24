"""Calcule un niveau avec Cycles ; reprend là où il s'était arrêté. Dans le cloud, Blender est un module Python ; sur le Mac, c'est l'application, avec la carte graphique :
  python render.py NIVEAU SORTIE LARGEUR ÉCHANTILLONS [t1,t2,…]   ou   Blender --factory-startup -b -P render.py -- NIVEAU SORTIE … ; STEP=2 : une image sur deux ; LIMIT=secondes ; PART=0/2 ; THREADS=2 ; CAM=… : gros plan"""
import sys, os, time, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import numpy as np
import plan as P, kit as K, scenes
from kit import bpy, G
def settings(w, spp, expo=0.):
    s = bpy.context.scene; r = s.render; c = s.cycles; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, w * 16 // 9; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.diffuse_bounces = 2; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 32; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 20; c.use_light_tree = True; r.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - High Contrast'; s.view_settings.exposure = expo; r.image_settings.file_format = 'PNG'; r.image_settings.compression = 15
    if 'THREADS' in os.environ: r.threads_mode = 'FIXED'; r.threads = int(os.environ['THREADS'])
    pr = bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
    kinds = {'darwin': ['METAL'], 'win32': ['OPTIX', 'CUDA']}.get(sys.platform, []) if pr else []
    for k in kinds:  # la carte graphique, si la machine en a une ; même débruiteur partout (OpenImageDenoise), sinon les images de deux machines ne se ressemblent plus
        try: pr.compute_device_type = k; pr.refresh_devices(); [setattr(d, 'use', d.type == k) for d in pr.devices]
        except Exception as e: print('GPU', k, e, flush=True); continue
        if any(d.use for d in pr.devices): c.device = 'GPU'; c.denoising_use_gpu = k != 'METAL'; print('GPU', k, [d.name for d in pr.devices if d.use], flush=True); break
    return s
def shutter(objs, place, t):
    """flou de mouvement : place(t) pose les objets ; on fixe leur position au début, au milieu et à la fin de l'ouverture (la moitié d'une image)"""
    s = bpy.context.scene; M = []; [o.animation_data_clear() for o in objs]
    for k in (-1, 0, 1): place(t + k * .25 / P.FPS); M.append([o.matrix_world.copy() for o in objs])
    for i, o in enumerate(objs):
        o.rotation_mode = 'QUATERNION'; q0 = None
        for k in range(3):
            loc, q, sc = M[k][i].decompose(); q = -q if q0 is not None and q.dot(q0) < 0 else q; q0 = q; o.location, o.rotation_quaternion, o.scale = loc, q, sc; [o.keyframe_insert(c, frame=k + 1) for c in ('location', 'rotation_quaternion', 'scale')]
    s.frame_set(2)
if __name__ == '__main__':
    if sys.platform == 'win32': import ctypes; ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)  # pas de mise en veille pendant ce calcul seulement
    L, dst, w, spp = int(ARG[0]), ARG[1], int(ARG[2]), int(ARG[3]); os.makedirs(dst, exist_ok=True); step = int(os.environ.get('STEP', 1)); part, parts = map(int, os.environ.get('PART', '0/1').split('/')); a, b = P.span(L)
    todo = [float(x) for x in ARG[4].split(',')] if len(ARG) > 4 else [i / P.FPS for i in range(math.ceil(a * P.FPS), math.ceil(b * P.FPS)) if i % step == 0][part::parts]; name = lambda t: os.path.join(dst, f'{L:02d}_{round(t * P.FPS):04d}.png')
    if len(ARG) <= 4: todo = [t for t in todo if not os.path.exists(name(t))]
    if not todo: print('rien à faire'); sys.exit()
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); expo = scenes.build(L); s = settings(w, spp, expo); cam = K.obj('cam', bpy.data.cameras.new('cam')); s.camera = cam; cam.data.clip_end = 9000; cam.data.clip_start = .02; print('niveau', L, 'décor', round(time.time() - t0, 1), 's,', len(todo), 'images', flush=True); lim = float(os.environ.get('LIMIT', 1e9))
    s.render.use_motion_blur = True; s.render.motion_blur_shutter = 2.; s.render.motion_blur_position = 'CENTER'; cam.data.dof.use_dof = L >= 6; cam.data.dof.aperture_fstop = 4.; mv = [cam] + [bpy.data.objects[k] for k in ('epee', 'marteau')]
    def place(t):
        t = min(t, P.END - 1e-3) if L == 12 else t  # après le dernier coup, plus rien ne bouge ici : le bâton est ailleurs
        p, g, rl = P.camera(t); K.campose(cam, p, g, P.FOV, rl)
        if 'CAM' in os.environ: v = [float(x) for x in os.environ['CAM'].split(',')]; K.campose(cam, np.array(v[:3]), v[3:6], math.radians(v[6]))  # image d'essai de près : x,y,z,cible x,y,z,angle
        for f in G.move: f(t)
    for t in todo:
        if time.time() - t0 > lim: break
        q = time.time(); tw = P.warp(t); p, g, _ = P.camera(tw)
        if getattr(G, 'dome', None): K.setm(G.dome, K.tr(*p))
        for f in G.tick: f(tw)
        cam.data.dof.focus_distance = float(np.linalg.norm(g - p)); shutter(mv, place, tw)
        s.cycles.seed = round(t * P.FPS); s.render.filepath = name(t) + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(s.render.filepath, name(t)); print('IMG', L, round(t, 2), round(time.time() - q, 1), 's', flush=True)
