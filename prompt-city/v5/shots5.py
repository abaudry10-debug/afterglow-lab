# Rendu de la version « cinéma » : la caméra et les réglages viennent de flow5.py.
#   blender --factory-startup -b -P shots5.py -- SORTIE T0 T1 [% taille] [échantillons] [pas] [décalage] [--ids] [--camera nom]   (ou python3 shots5.py … avec bpy) ; un PNG par image du clip (0000 = 0 s) ; reprend où il s'est arrêté
#   --stills t,t,t : seulement ces instants ; --ids : quel modèle est chaque immeuble (gris = 16 x numéro du modèle) ; --count FICHIER : immeubles sortis du sol, image par image, sans calculer d'image
import sys, os, time, json
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H] + [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2', '')]
import bpy, world, flight, tree, tree5, system, shots4
import flow5 as F5
D = bpy.data
def build(pc, spp):
    global W; world.build(); tree.rewire(); W = tree5.rewire(); flight.setup(pc, spp); c = bpy.context.scene.cycles; c.denoising_use_gpu = c.device == 'GPU'; flight.ships(-99); shots4.showroom(); system.OVER.update(spire=1., grow=0., density=1., skyline=1., islands=9, rise=30.)
def settings(t):
    p = F5.params(t); system.OVER.update(sun=p['sun'], power=p['power']); tree5.progress(W, p['progress']); system.settings(2.); world.set_time(p['time']); bpy.context.scene.view_settings.exposure = p['exposure']; D.node_groups['City'].update_tag(); D.objects['City'].update_tag()
    for i, z in enumerate(p['models']):
        o = D.objects[f'Design {i + 1:02d}']; s = min(1., z * 1.6); o.hide_render = z < .004; o.scale = (o['w'] * s, o['w'] * s, o['h'] * max(.002, z))
    D.objects['Showroom light'].data.energy = 1100 * p['show']; D.objects['Showroom rim'].data.energy = 900 * p['show']
def camera(t, blur=True, f=None):
    f = f or F5.cam; c = D.objects['Camera']; sc = bpy.context.scene; sc.frame_set(1); c.animation_data_clear(); sc.render.use_motion_blur = blur; c.rotation_mode = 'XYZ'
    if not blur: return world.look(*f(t))
    a, b = F5.SEG[F5.seg(t)] if f is F5.cam else (-1e9, 1e9); sc.render.motion_blur_shutter = .5; q = None; eps = 1 / 30
    for k in (0, 2, 1):   # la pose ne déborde jamais sur le plan voisin ; à la boucle, elle passe de 24 s à 0
        u = t + (k - 1) * eps; u = max(u, a) if a > 0 else u; u = min(u, b - 1e-6) if b < F5.DUR else u - F5.DUR if u >= F5.DUR else u; c.rotation_mode = 'XYZ'; world.look(*f(u + F5.DUR if u < 0 and f is F5.cam else u)); r = c.rotation_euler.to_quaternion()
        if q: r.make_compatible(q)
        q = r.copy(); c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = r; c.keyframe_insert('location', frame=k); c.keyframe_insert('rotation_quaternion', frame=k)
    sc.frame_set(1)
def heights():
    bpy.context.view_layer.update(); r = {}
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        if i.is_instance and i.parent and i.parent.name == 'City' and i.object.name[:5] in ('House', 'Tower'): m = i.matrix_world; r[round(m[0][3], 3), round(m[1][3], 3), round(m[2][3], 2)] = m.to_scale().z
    return r
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv[:6] and sys.argv[0].endswith('blender') else sys.argv[1:]; a = a[a.index('--') + 1:] if '--' in a else a; opt = lambda k: a.pop(a.index(k) + 1) if k in a else None
    st, cnt, cams = opt('--stills'), opt('--count'), opt('--camera'); idm = '--ids' in a; a = [x for x in a if not x.startswith('--')]; out = os.path.abspath(a.pop(0)); os.makedirs(out, exist_ok=True); t0, t1 = (float(a.pop(0)), float(a.pop(0))) if not st else (0, 0); pc, spp, step, off = [int(a[i]) if len(a) > i else d for i, d in enumerate((100, 20, 1, 0))]
    f = None
    if cams: import hooks5; f = hooks5.CAMS[cams]
    build(pc, spp)
    if cnt:
        settings(0.); full = heights(); r = {}
        for k in range(round(t0 * 30), round(t1 * 30)): settings(k / 30); h = heights(); r[k] = sum(v >= .5 * full[p] for p, v in h.items() if p in full)
        json.dump(dict(total=len(full), debout=r), open(cnt, 'w')); print(len(full), sorted(set(r.values()))[:5], max(r.values())); sys.exit()
    if idm: shots4.ids()
    for k in ([float(x) for x in st.split(',')] if st else range(round(t0 * 30) + off, round(t1 * 30), step)):
        t = k if st else k / 30; p = os.path.join(out, f'{k:05.2f}.png' if st else f'{k:04d}.png')
        if os.path.exists(p) and not st: continue
        q = time.time()
        if cams: hooks5.settings(sys.modules['__main__'], cams, t)
        else: settings(t)
        camera(t, not st and not idm, f)
        if idm: bpy.context.scene.view_settings.exposure = 0
        bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); print(f'>> {k} {time.time() - q:.1f} s', flush=True)
