"""Calcule une version avec Cycles ; reprend là où il s'était arrêté (même méthode et mêmes réglages que l'épée). Dans le cloud, Blender est un module Python ; sur le Mac, c'est l'application, avec la carte graphique :
  python render.py VERSION SORTIE LARGEUR ÉCHANTILLONS [t1,t2,…]   ou   Blender --factory-startup -b -P render.py -- VERSION SORTIE … ; STEP=2 : une image sur deux ; LIMIT=secondes ; PART=0/2 ; THREADS=2 ; CAM=x,y,z,cx,cy,cz,angle : gros plan"""
import sys, os, time, math, importlib.util
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import numpy as np
import plan as P, kit as K, decor
from kit import bpy, G
_s = importlib.util.spec_from_file_location('render_epee', os.path.join(P.EPEE, 'render.py')); RE = importlib.util.module_from_spec(_s); _s.loader.exec_module(RE)  # settings() : les réglages de l'épée
def shutter(objs, place, t):
    """flou de mouvement, comme dans l'épée ; ici certaines pièces sont attachées au bouclier : on retient leur position dans son repère"""
    s = bpy.context.scene; M = []; [o.animation_data_clear() for o in objs]
    for k in (-1, 0, 1): place(t + k * .25 / P.FPS); M.append([o.matrix_basis.copy() for o in objs])
    for i, o in enumerate(objs):
        o.rotation_mode = 'QUATERNION'; q0 = None
        for k in range(3):
            loc, q, sc = M[k][i].decompose(); q = -q if q0 is not None and q.dot(q0) < 0 else q; q0 = q; o.location, o.rotation_quaternion, o.scale = loc, q, sc; [o.keyframe_insert(c, frame=k + 1) for c in ('location', 'rotation_quaternion', 'scale')]
    s.frame_set(2)
def name(dst, L, i): return os.path.join(dst, f'{L:02d}_{i:04d}.png')
if __name__ == '__main__':
    L, dst, w, spp = int(ARG[0]), ARG[1], int(ARG[2]), int(ARG[3]); os.makedirs(dst, exist_ok=True); step = int(os.environ.get('STEP', 1)); part, parts = map(int, os.environ.get('PART', '0/1').split('/'))
    todo = [round(float(x) * P.FPS) for x in ARG[4].split(',')] if len(ARG) > 4 else [i for i in [i for i in P.frames(L) if i % step == 0][part::parts] if not os.path.exists(name(dst, L, i))]
    if not todo: print('rien à faire'); sys.exit()
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); expo = decor.build(L); s = RE.settings(w, spp, expo); cam = K.obj('cam', bpy.data.cameras.new('cam')); s.camera = cam; cam.data.clip_end = 9000; cam.data.clip_start = .02; print('version', L, 'décor', round(time.time() - t0, 1), 's,', len(todo), 'images', flush=True); lim = float(os.environ.get('LIMIT', 1e9))
    s.render.use_motion_blur = True; s.render.motion_blur_shutter = 2.; s.render.motion_blur_position = 'CENTER'; cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = 4.; cam.data.dof.focus_distance = float(np.linalg.norm(P.AIM - P.CAM)) - .20
    fixe = [cam] + [bpy.data.objects[k] for k in ('bouclier', 'marteau')]; mob = [(G.shield.parts[nm], a, b) for nm, a, b, *_ in decor.Anim(G.shield).pieces()]
    def place(t):
        p, g, rl = P.camera(t); K.campose(cam, p, g, P.FOV, rl)
        if 'CAM' in os.environ: v = [float(x) for x in os.environ['CAM'].split(',')]; K.campose(cam, np.array(v[:3]), v[3:6], math.radians(v[6]))
        for f in G.move: f(t)
        bpy.context.view_layer.update()
    for i in todo:
        if time.time() - t0 > lim: break
        q = time.time(); t = i / P.FPS; tw = P.warp(t); K.setm(G.dome, K.tr(*P.CAM))
        for f in G.tick: f(tw)
        mv = fixe + [o for o, a, b in mob if a - .05 < tw < a + b + .05] + ([G.shield.sword.root] if L == 9 else []); [o.animation_data_clear() for o, *_ in mob]; shutter(mv, place, tw)
        s.cycles.seed = i; s.render.filepath = name(dst, L, i) + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(s.render.filepath, name(dst, L, i)); print('IMG', L, round(t, 2), round(time.time() - q, 1), 's', flush=True)
