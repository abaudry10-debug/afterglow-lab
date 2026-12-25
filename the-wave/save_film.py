"""Saves the 25 s film as an animated Blender project: sliders, camera and sun carry their real keyframes.   python save_film.py output.blend [still, in seconds]
Not in it as animation, because render.py computes them again for every picture: the small swell (two pictures), the drops and the brightness of each line of light.
They are saved as they are at the chosen moment (20.7 s by default); the drops only show on that frame."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import numpy as np, bpy
import scene as SC, film as PL, ribs
from gn import Shader
out, still = os.path.abspath(A[0]), float(A[1]) if len(A) > 1 else 20.7; L = 'B'
p = SC.params(L); S = SC.Scene(p, 1., L); W = p['wave']; sc = SC.settings(1080, 16, p['light']['exposure']); s = bpy.context.scene; s.render.fps = PL.FPS; s.frame_start, s.frame_end = 0, PL.N - 1; R = ribs.Ribs(S.tree, np.arange(-15.4, 64, 3.2), radius=.027, color=(1., .40, .05), light=1.)
def shape(t): return dict(Height=W['height'], Position=W['position'], Time=PL.tau(t), Peel=PL.peel(t))
def sliders(t): r = PL.ring(t); return dict(Wave=PL.wave(t), Chop=W['chop'] * PL.chop(t), Foam=W['foam'] * PL.foam(t), Flow=PL.flow(t), Ring=r[0], Ring_age=r[1], **shape(t))
def key_slider(name, f):
    k = S.tree.ids[name.replace('_', ' ')]
    try: S.ob.keyframe_insert(f'modifiers["{S.mod.name}"]["{k}"]', frame=f)
    except TypeError: getattr(S.mod.properties.inputs, k).keyframe_insert('value', frame=f)  # Blender 5.3 and later
S.images(PL.tau(still) * .9); S.tree.apply(S.mod, **sliders(still)); S.ob.update_tag(); S.spray.update(S.ob, PL.tau(still), p['spray']['rocks'], PL.force(still), PL.foam(still))
R.eye = np.array(PL.camera(0)[0]); R.draw(R.points(Wave=1., Chop=0., Foam=0., **shape(0.)), PL.cut(R.nv), grow=np.ones(R.nv))
for f in range(0, PL.N, 3):
    t = f / PL.FPS; v = sliders(t); S.tree.apply(S.mod, **v); [key_slider(k, f) for k in v if k not in ('Height', 'Position')]
    at, to, fov = PL.camera(t); SC.look_at(S.cam, at, to, fov); S.cam.keyframe_insert('location', frame=f); S.cam.keyframe_insert('rotation_quaternion', frame=f); S.cam.data.keyframe_insert('lens', frame=f)
    S.daylight(PL.sun(t)); S.lamp.keyframe_insert('rotation_quaternion', frame=f); S.lamp.data.keyframe_insert('energy', frame=f); S.lamp.data.keyframe_insert('color', frame=f); S.skynode.keyframe_insert('sun_elevation', frame=f); S.back.inputs[1].keyframe_insert('default_value', frame=f)
    if S.clouds: S.clouds.inputs[7].keyframe_insert('default_value', frame=f)
    for n in Shader.fog_mix: n.inputs[6].keyframe_insert('default_value', frame=f); n.inputs[7].keyframe_insert('default_value', frame=f)
    R.ob.hide_render = R.ob.hide_viewport = bool(PL.ribs(t, R.nv).max() < .5); R.ob.keyframe_insert('hide_render', frame=f); R.ob.keyframe_insert('hide_viewport', frame=f)
k = round(still * PL.FPS)
for name in ('Drops', 'White water'):
    o = bpy.data.objects[name]
    for f, off in ((0, True), (k, False), (k + 1, True)): o.hide_render = o.hide_viewport = off; o.keyframe_insert('hide_render', frame=f); o.keyframe_insert('hide_viewport', frame=f)
note = bpy.data.texts.new('LISEZ-MOI'); note.write(f'''The Wave, projet animé (25 s, {PL.FPS} images par seconde).

Objet "Sea", modificateur "The Wave" : les curseurs Wave, Chop et Foam sont animés, on peut les bouger à la main.
Caméra, soleil, ciel et brume : animés aussi.

Calculés par les scripts à chaque image, donc figés ici à {still} s : la petite houle, les gouttes (visibles sur l'image {k}), l'éclat de chaque ligne.
Les images du film viennent de render.py, avec les mêmes valeurs (film.py). Le relief des falaises, animé seulement dans la vue filmée, est à 1.
''')
s.frame_set(k); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('enregistré', out, round(os.path.getsize(out) / 1e6), 'Mo')
