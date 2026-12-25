# Recompte tout dans la vraie scène Blender : îles, immeubles, modèles, copies par modèle et par île, statut de la tour centrale.   python3 verifier5.py SORTIE.json
import sys, os, json, collections
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, numpy as np, world, system, tree
world.build(); tree.rewire(); system.settings(16.9); bpy.context.view_layer.update(); D = bpy.data; dg = bpy.context.evaluated_depsgraph_get()
kit = sorted((o.name for o in D.collections['Tower Kit'].objects), key=lambda n: n[-2:])
me = D.objects['City'].evaluated_get(dg).data; n = len(me.vertices); isl = np.zeros(n, np.float32); me.attributes['isl'].data.foreach_get('value', isl) if me.attributes['isl'].domain == 'POINT' else None; co = np.zeros(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); ids = np.unique(isl.round().astype(int))
C = {int(i): (co[isl.round() == i].min(0), co[isl.round() == i].max(0)) for i in ids}; C[0] = (np.array([-10., -10, C[0][0][2]]), np.array([10., 10, 0.]))   # l'île centrale, sans les ponts qui portent aussi le numéro 0
centre = {i: (a + b) / 2 for i, (a, b) in C.items()}
P, M = [], []
for i in dg.object_instances:
    o = i.object
    if i.is_instance and i.parent and i.parent.name == 'City' and o.name in kit: P.append(tuple(i.matrix_world.translation)); M.append(o.name)
P = np.array(P); T = np.stack([(C[i][0] + C[i][1]) / 2 for i in sorted(C)]); near = np.argmin(((P[:, None, :2] - T[None, :, :2]) ** 2).sum(-1), 1); keys = sorted(C); per = collections.defaultdict(collections.Counter)
for k, m in zip(near, M): per[keys[k]][m] += 1
sp = D.objects['Spire']; tot = collections.Counter(M)
def shape(k): v = np.array([x.co for x in D.objects[k].data.vertices]).round(4); return hash(v[np.lexsort(v.T)].tobytes())
r = dict(immeubles=len(M), modeles=len(kit), formes_differentes=len({shape(k) for k in kit}), iles=len(C), copies_par_modele={k: tot[k] for k in kit}, moyenne_par_modele=round(len(M) / len(kit), 1),
         immeubles_par_ile={i: sum(per[i].values()) for i in keys}, modeles_presents_par_ile={i: len(per[i]) for i in keys}, copies_sur_l_ile_centrale={k: per[0][k] for k in kit}, iles_centre_et_taille={i: dict(centre=centre[i].round(1).tolist(), largeur=round(float(C[i][1][0] - C[i][0][0]), 1), dessus=round(float(np.median(P[near == j][:, 2])), 2)) for j, i in enumerate(keys)},
         tour_centrale=dict(objet=sp.name, maillage=sp.data.name, dans_les_14=sp.name in kit, dans_les_2506=False, hauteur=round(sp.dimensions.z, 2)), lointain=dict(villes=len(world.FAR), remarque='silhouettes au loin, faites des memes 14 modeles, jamais comptees'))
json.dump(r, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1, default=float); print(json.dumps(r, ensure_ascii=False, indent=1, default=float))
