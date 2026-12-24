# Le projet Blender des deux plans nouveaux de la v4, prêt à ouvrir : images 1 à 120 = « open » (0 à 4 s du clip), images 121 à 189 = « designs » (6 à 8,3 s) ; monde, caméra et réglages posés en clés d'animation.
#   blender --factory-startup -b -P save_blend.py -- behind-the-prompt-01-2506.blend     (ou python3 save_blend.py SORTIE avec le module bpy)
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, world, flight, flow, tree, system, shots4
import flow4 as F4
out = os.path.abspath((sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])[0]); D = bpy.data; sc = bpy.context.scene
world.build(); tree.rewire(); flight.setup(100, 24); flight.ships(-99); shots4.showroom(); T = D.node_groups['City'].nodes; cam = D.objects['Camera']; cam.rotation_mode = 'XYZ'
VAL = [n for m in list(D.materials) + list(D.worlds) if m.use_nodes and m.node_tree for n in m.node_tree.nodes if n.type == 'VALUE']
KEYS = [T['Grow'].inputs['Progress'], T['Scatter'].inputs['Density Factor']] + [T[g].inputs[q] for g in ('Islands', 'Bridges') for q in ('Islands', 'Rise')] + [n.outputs[0] for n in VAL]
FOG = [m.node_tree.nodes['Fog'].inputs[i] for m in D.materials if m.use_nodes and m.node_tree and m.node_tree.nodes.get('Fog') for i in (6, 7)]; LUX = [D.objects[q].data for q in ('Sun', 'Fill', 'Showroom light', 'Showroom rim')]; MOVE = list(D.collections['Traffic'].objects); SHOW = [D.objects[f'Design {i + 1:02d}'] for i in range(14)]
SHOTS = [('open', k / 30) for k in range(120)] + [('designs', 6 + k / 30) for k in range(69)]; was = q0 = None
for f, (name, t) in enumerate(SHOTS, 1):
    if name != was: system.OVER.clear(); was, q0 = name, None; sc.timeline_markers.new(name, frame=f)
    shots4.settings(name, t); cam.rotation_mode = 'XYZ'; world.look(*F4.cam(name, t)); q = cam.rotation_euler.to_quaternion(); q0 and q.make_compatible(q0); q0 = q.copy(); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = q
    if name == 'open':
        for o in SHOW: o.hide_render = True
        for l in LUX[2:]: l.energy = 0
    for p in ('location', 'rotation_quaternion'): cam.keyframe_insert(p, frame=f)
    cam.data.keyframe_insert('lens', frame=f); D.objects['Spire'].keyframe_insert('scale', frame=f); sc.view_settings.keyframe_insert('exposure', frame=f); [s.keyframe_insert('default_value', frame=f) for s in KEYS + FOG]
    for l in LUX: l.keyframe_insert('energy', frame=f); l.keyframe_insert('color', frame=f)
    for o in MOVE: o.keyframe_insert('rotation_euler', frame=f)
    for o in SHOW: o.keyframe_insert('scale', frame=f); o.keyframe_insert('hide_render', frame=f)
sc.camera = cam; sc.frame_start, sc.frame_end = 1, len(SHOTS); sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .30; sc.render.filepath = '//rendu/####'
for p in ('../v2/make_world.py', '../v2/world.py', '../v3/tree.py', '../v3/system.py', 'flow4.py', 'shots4.py', '../city.py'):
    if os.path.exists(os.path.join(H, p)): D.texts.load(os.path.join(H, p), internal=True)
system.OVER.clear(); shots4.settings('open', 0)   # la courbe « Skyline » n'est pas animable : elle est enregistrée dans sa forme finale, celle de « open » (pendant « designs », aucun immeuble n'est sorti)
sc.frame_set(1); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('enregistré', out, os.path.getsize(out) // 2 ** 20, 'Mo', len(SHOTS), 'images')
