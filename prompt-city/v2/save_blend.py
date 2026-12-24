# Le projet Blender final, prêt à ouvrir : le monde + les cinq caméras animées (repères de la ligne de temps) + tout ce qui bouge, posé en clés d'animation.
#   blender --factory-startup -b -P save_blend.py -- behind-the-prompt-01.blend      (ou python3 save_blend.py SORTIE avec le module bpy)
# Images 1-150 accroche, 151-225 vague de lumière, 226-285 révélation, 286-495 vol final, 496-585 accroche B. Ctrl+F12 recalcule la séquence avec les réglages du rendu final.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, world, flight
out = os.path.abspath((sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])[0]); D = bpy.data; sc = bpy.context.scene
world.build(); flight.setup(100, 28); base = D.objects['Camera']; F = 1
VAL = [(m.node_tree, n) for m in D.materials if m.use_nodes and m.node_tree for n in m.node_tree.nodes if n.type == 'VALUE' and (n.label == 'Power' or n.name in ('Traffic', 'Sea time'))]
flight.ships(0); MOVE = list(D.collections['Traffic'].objects) + [o for o in D.objects if o.name.startswith('Shuttle')]; grow = D.node_groups['City'].nodes['Grow'].inputs['Progress']
for name, dur in (('hook', 5), ('wave', 2.5), ('reveal', 2), ('finale', 7), ('scale', 3)):
    c = D.objects.new(f'Camera {name}', base.data.copy()); sc.collection.objects.link(c); D.cameras[c.data.name].name = f'Camera {name}'; mk = sc.timeline_markers.new(name, frame=F); mk.camera = c; last = None
    for k in range(round(dur * 30)):
        f = F + k; world.set_power(1.15); flight.grow(1); flight.shot(name, k / 30); r = base.rotation_euler.copy(); last and r.make_compatible(last); last = r; c.location, c.rotation_euler, c.data.lens = base.location, r, base.data.lens
        c.keyframe_insert('location', frame=f); c.keyframe_insert('rotation_euler', frame=f); c.data.keyframe_insert('lens', frame=f); grow.keyframe_insert('default_value', frame=f); D.objects['Spire'].keyframe_insert('scale', frame=f)
        for t, n in VAL: n.outputs[0].keyframe_insert('default_value', frame=f)
        for o in MOVE: o.keyframe_insert('rotation_euler', frame=f); o.name.startswith('Shuttle') and (o.keyframe_insert('location', frame=f), o.keyframe_insert('hide_render', frame=f))
    F += round(dur * 30)
sc.frame_start, sc.frame_end = 1, F - 1; sc.camera = D.objects['Camera hook']; D.objects.remove(base); sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .30; sc.render.filepath = '//rendu/####'
for p in ('make_world.py', 'world.py', 'flight.py', '../city.py'): D.texts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), p), internal=True)
sc.frame_set(110); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('enregistré', out, os.path.getsize(out) // 2 ** 20, 'Mo', F - 1, 'images')
