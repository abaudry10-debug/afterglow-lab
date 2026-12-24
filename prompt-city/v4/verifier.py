# Vérifie dans la vraie scène Blender ce que valent « 2,506 » et « 14 » : combien d'immeubles, de combien de modèles, combien de fois chacun.   python3 verifier.py SORTIE.json
import sys, os, json, collections
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, world, system, tree
world.build(); tree.rewire(); system.settings(16.9); bpy.context.view_layer.update(); D = bpy.data
kit = [o.name for o in D.collections['Tower Kit'].objects]; city, other = collections.Counter(), collections.Counter(); isl = collections.Counter()
for i in bpy.context.evaluated_depsgraph_get().object_instances:
    o = i.object
    if i.is_instance and i.parent and i.parent.name == 'City' and o.name in kit: city[o.name] += 1; p = i.matrix_world.translation; isl['centrale' if p.xy.length < 10.5 and abs(p.z) < 1 else 'autres'] += 1
    elif i.is_instance and i.parent and i.parent.name == 'City': other[o.name] += 1
meshes = {k: (len(D.objects[k].data.vertices), len(D.objects[k].data.polygons)) for k in kit}
r = dict(modeles=len(kit), maillages_differents=len({D.objects[k].data.name for k in kit}), immeubles=sum(city.values()), par_modele={k: city[k] for k in kit}, par_ile=dict(isl), autres_objets_de_la_ville=dict(other), fleche_centrale='objet a part « Spire », ni dans les 14 ni dans les 2 506', sommets_faces=meshes,
         decor_lointain=dict(villes=len(world.FAR), tours_par_ville=sum(o.name.startswith('Far tower') for o in D.collections['Far Kit'].objects), modeles='les memes 14, non comptes'))
json.dump(r, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1); print(json.dumps(r, ensure_ascii=False, indent=1))
