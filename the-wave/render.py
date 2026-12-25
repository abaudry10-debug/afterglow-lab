"""Computes the prototype's pictures, resumes where it stopped.  python render.py B OUTPUT WIDTH SAMPLES QUALITY   or   Blender --factory-startup -b -P render.py -- B OUTPUT …
STEP=3: one picture in three; PART=0/2; LIMIT=seconds; T=1.5,3: only these times"""
import sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import scene as SC, ribs, bpy, importlib
PL = importlib.import_module(os.environ.get('PLAN', 'film'))  # film (25 s) or plan (the 7 s prototype)
def main():
    L, out, w, spp, q = A[0], A[1], int(A[2]), int(A[3]), float(A[4]); os.makedirs(out, exist_ok=True); step = int(os.environ.get('STEP', 1)); a, b = map(int, os.environ.get('PART', '0/1').split('/')); lim = float(os.environ.get('LIMIT', 1e9)); t0 = time.time(); name = lambda f: f'{out}/{f:04d}.png'
    F = [round(float(x) * PL.FPS) for x in os.environ['T'].split(',')] if 'T' in os.environ else [f for f in range(0, PL.N, step) if not getattr(PL, 'hidden', lambda t: False)(f / PL.FPS)][a::b]; F = [f for f in F if not os.path.exists(name(f))]
    if not F: return print('rien à faire')
    p = SC.params(L); S = SC.Scene(p, q, L); sc = SC.settings(w, spp, p['light']['exposure']); W = p['wave']; R = ribs.Ribs(S.tree, np.arange(-15.4, 64, 3.2), radius=.027, color=(1., .40, .05), light=1.0); sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .5; print(len(F), 'images', flush=True)
    for f in F:
        if time.time() - t0 > lim: break
        t = f / PL.FPS; q0 = time.time(); at, to, fov = PL.camera(t); SC.look_at(S.cam, at, to, fov); R.eye = np.array(at); T = getattr(PL, 'tau', float)(t); same = dict(Height=W['height'], Position=W['position'], Time=T, Peel=PL.peel(t)); S.images(T * .9); ring = getattr(PL, 'ring', lambda t: (0., 0.))(t); S.tree.apply(S.mod, Wave=PL.wave(t), Chop=W['chop'] * PL.chop(t), Foam=W['foam'] * PL.foam(t), Flow=PL.flow(t), Ring=ring[0], Ring_age=ring[1], **same); S.ob.update_tag(); n = S.spray.update(S.ob, T, p['spray']['rocks'], PL.force(t), PL.foam(t) if hasattr(PL, 'sun') else 1.); S.daylight(PL.sun(t)) if hasattr(PL, 'sun') else None; g = PL.ribs(t, R.nv); V = R.points(Wave=1., Chop=0., Foam=0., **same) if g.max() > .02 else np.zeros((R.nu, R.nv, 3)); R.draw(V, np.where(g > .02, PL.cut(R.nv) if hasattr(PL, 'cut') else 1., 0.), grow=g); q1 = time.time()
        sc.cycles.seed = f; x0, x1 = getattr(PL, 'seen', lambda t: (0., 1.))(t) if step == 1 else (0., 1.); sc.render.use_border = x0 > 0 or x1 < 1; sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 0., 1.; sc.render.filepath = name(f) + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(sc.render.filepath, name(f)); print('IMG', f, 'gouttes', n, 'scène', round(q1 - q0, 1), 'image', round(time.time() - q1, 1), 's', flush=True)
main()
