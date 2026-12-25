"""Saves the scene as a Blender project that can be opened by hand.  python save_blend.py B 5.4 output.blend
In it: the object "Sea" carries the "The Wave" modifier, move its Wave slider from 0 to 1."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import numpy as np, bpy
import scene as SC, plan as PL, ribs
L, t, out = A[0], float(A[1]), os.path.abspath(A[2]); p = SC.params(L); S = SC.Scene(p, 1., L); W = p['wave']; SC.settings(1080, 32, p['light']['exposure']); at, to, fov = PL.camera(t); SC.look_at(S.cam, at, to, fov); S.images(t * .9)
same = dict(Height=W['height'], Position=W['position'], Time=t, Peel=PL.peel(t)); S.tree.apply(S.mod, Wave=PL.wave(t), Chop=W['chop'] * PL.chop(t), Foam=W['foam'] * PL.foam(t), Flow=PL.flow(t), **same); S.spray.update(S.ob, t, p['spray']['rocks'], PL.force(t)); R = ribs.Ribs(S.tree, np.arange(-15.4, 64, 3.2), radius=.027, color=(1., .40, .05), light=1.); R.eye = np.array(at); R.draw(R.points(Wave=1., Chop=0., Foam=0., **same)); R.ob.hide_render = t > 5
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('enregistré', out, round(os.path.getsize(out) / 1e6), 'Mo')
