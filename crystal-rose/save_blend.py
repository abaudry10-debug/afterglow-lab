"""Fabrique le projet Blender modifiable : python save_blend.py crystal-rose.blend [style]. Tous les réglages montrés dans le clip y sont, animés image par image (clés posées sur les vrais curseurs)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, scene, flow
S = scene.build(sys.argv[2] if len(sys.argv) > 2 else 'ruby', 96, 56); s = scene.settings(1080, 32); s.render.fps = flow.FPS; s.frame_start, s.frame_end = 0, flow.N - 1; S.set(**flow.params(0)); scene.camera(S, **flow.camera(0)); bpy.data.node_groups['CRYSTAL ROSE'].use_fake_user = True
if 'cles' in sys.argv:   # version animée, à livrer : une clé tous les deux images sur chaque curseur et sur la caméra
    n = S.nodes; sk = lambda nd, k: nd.inputs[[x.name for x in nd.inputs].index(k)]; C = [(sk(n['spiral'], 'Petals')), sk(n['spiral'], 'Angle'), sk(n['spiral'], 'Bloom'), sk(n['petal'], 'Curl'), sk(n['petal'], 'Cup'), sk(n['veins'], 'Grow'), S.crystal.node_tree.nodes['Crystal'].inputs['Transmission Weight'], S.core_m.node_tree.nodes['Core'].inputs[1], sk(n['dust'], 'Amount')]
    for f in range(0, flow.N, 2):
        S.set(**dict(flow.params(f / flow.FPS), outline=3., link=1)); scene.camera(S, **flow.camera(f / flow.FPS)); [k.keyframe_insert('default_value', frame=f) for k in C]; [S.cam.keyframe_insert(p, frame=f) for p in ('location', 'rotation_quaternion')]; S.cam.data.keyframe_insert('shift_y', frame=f); [S.studio and o.data.keyframe_insert('energy', frame=f) for o in S.studio]; S.root.keyframe_insert('location', index=2, frame=f); [(o.keyframe_insert('hide_render', frame=f)) for o in S.mech]
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]), compress=True); print('ok', os.path.getsize(sys.argv[1]) // 1024, 'Ko')
