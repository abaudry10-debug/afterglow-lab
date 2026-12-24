# Le projet Blender du nouveau plan (6 à 17,5 s du clip), prêt à ouvrir : le monde, la caméra et tous les réglages posés en clés d'animation, images 1 à 345.
#   blender --factory-startup -b -P save_blend.py -- behind-the-prompt-01-integration.blend     (ou python3 save_blend.py SORTIE avec le module bpy)
# Une exception : Blender n'anime pas les points d'une courbe de nœud. La courbe « Skyline » est enregistrée dans sa forme finale ; le texte « courbe.py » (Alt+P) la règle pour l'image en cours.
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, world, flight, flow, tree, system
out = os.path.abspath((sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])[0]); D = bpy.data; sc = bpy.context.scene; N = round((flow.B - flow.A) * 30)
world.build(); tree.rewire(); flight.setup(100, 20); flight.ships(-99); T = D.node_groups['City'].nodes; cam = D.objects['Camera']; last = None
VAL = [(m.node_tree, n) for m in list(D.materials) + list(D.worlds) if m.use_nodes and m.node_tree for n in m.node_tree.nodes if n.type == 'VALUE']
KEYS = [T['Grow'].inputs['Progress'], T['Scatter'].inputs['Density Factor']] + [T[g].inputs[q] for g in ('Islands', 'Bridges') for q in ('Islands', 'Rise')] + [n.outputs[0] for _, n in VAL]
FOG = [m.node_tree.nodes['Fog'].inputs[i] for m in D.materials if m.use_nodes and m.node_tree and m.node_tree.nodes.get('Fog') for i in (6, 7)]; LUX = [D.objects['Sun'].data, D.objects['Fill'].data]; MOVE = list(D.collections['Traffic'].objects)
for k in range(N):
    t, f = flow.A + k / 30, k + 1; system.settings(t); r0 = last; world.look(*flow.cam(t)); r = cam.rotation_euler.copy(); r0 and r.make_compatible(r0); last = r.copy(); cam.rotation_euler = r
    cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f); cam.data.keyframe_insert('lens', frame=f); D.objects['Spire'].keyframe_insert('scale', frame=f); [s.keyframe_insert('default_value', frame=f) for s in KEYS + FOG]
    for l in LUX: l.keyframe_insert('energy', frame=f); l.keyframe_insert('color', frame=f)
    for o in MOVE: o.keyframe_insert('rotation_euler', frame=f)
for q, t in (('fleche', flow.SPIRE[0]), ('cable', flow.PLUG), ('densite', flow.DENS[0]), ('courbe', flow.SKY[0]), ('iles', flow.ISL[0]), ('lumiere', flow.SUN[0])): sc.timeline_markers.new(q, frame=1 + round((t - flow.A) * 30))
sc.camera = cam; sc.frame_start, sc.frame_end = 1, N; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .30; sc.render.filepath = '//rendu/####'
for p in ('../v2/make_world.py', '../v2/world.py', 'flow.py', 'tree.py', 'system.py', '../city.py'): D.texts.load(os.path.join(H, p), internal=True)
D.texts.new('courbe.py').write('''# La courbe « Skyline » a l'image en cours (Alt+P)
import bpy
P = %r
ramp = lambda t, a, b: (lambda q: q * q * (3 - 2 * q))(max(0., min(1., (t - a) / (b - a)))); t = %r + (bpy.context.scene.frame_current - 1) / 30; a = ramp(t, %r, %r)
g = bpy.data.node_groups['City']; m = g.nodes['Skyline'].mapping
for q, (x, y) in zip(m.curves[0].points, P): q.location = (x, .13 + (y - .13) * a)
m.update(); g.update_tag(); bpy.data.objects['City'].update_tag()
''' % (world.SKYLINE, flow.A, *flow.SKY))
sc.frame_set(1 + round((14.9 - flow.A) * 30)); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('enregistré', out, os.path.getsize(out) // 2 ** 20, 'Mo', N, 'images')
