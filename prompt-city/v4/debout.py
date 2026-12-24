# Pendant la première vague (8 à 9,1 s du plan « system »), combien d'immeubles sont vraiment sortis du sol ? Compté dans Blender : un immeuble compte dès la moitié de sa hauteur.   python3 debout.py debout.json
import sys, os, json
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, world, system, tree
def heights(t):
    system.settings(t); bpy.context.view_layer.update(); r = {}
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        if i.is_instance and i.parent and i.parent.name == 'City' and i.object.name[:5] in ('House', 'Tower'): m = i.matrix_world; r[round(m[0][3], 3), round(m[1][3], 3)] = m.to_scale().z
    return r
world.build(); tree.rewire(); full = heights(9.0); out = {}
for k in range(60, 91): h = heights(6.0 + k / 30); out[k] = sum(v >= .5 * full[p] for p, v in h.items() if p in full)
json.dump(out, open(sys.argv[1], 'w')); print(len(full), out)
