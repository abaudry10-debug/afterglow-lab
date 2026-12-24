# Le rendu du plan « system » : le monde de ../v2/world.py, les réglages et la caméra de flow.py.
#   blender --factory-startup -b -P system.py -- SORTIE [% taille] [échantillons] [pas] [décalage]     (ou python3 system.py … avec bpy) ; reprend où il s'est arrêté
#   --stills t,t,t : seulement ces instants ; --count : écrit compte.json (immeubles vraiment présents, image par image) sans calculer d'image
import sys, os, json, time
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, world, city, flight, flow, tree
D = bpy.data; SK0 = [(x, .13) for x, y in world.SKYLINE]; LAST = {}; OVER = {}
def put(k, f, v):
    if LAST.get(k) != v: LAST[k] = v; f(v)
def settings(t):
    p = flow.params(t); p.update(OVER); N = D.node_groups['City'].nodes
    put('grow', lambda v: setattr(N['Grow'].inputs['Progress'], 'default_value', v), p['grow']); put('dens', lambda v: setattr(N['Scatter'].inputs['Density Factor'], 'default_value', v), p['density'])
    put('sky', lambda a: city.skyline(N['Skyline'], [(x, flow.lerp(f, y, a)) for (x, f), (x, y) in zip(SK0, world.SKYLINE)]), p['skyline'])
    for g in ('Islands', 'Bridges'):
        for q in ('islands', 'rise'): put(g + q, lambda v, g=g, q=q: setattr(N[g].inputs['Islands' if q == 'islands' else 'Rise'], 'default_value', v), p[q])
    D.node_groups['City'].update_tag(); D.objects['City'].update_tag()   # sans cela, une courbe modifiée n'est pas recalculée
    z = p['spire']; D.objects['Spire'].scale = (1, 1, z); world.set_power(p.get('power', .05)); world.set_sun(p['sun']); world.set_time((t - 6.0) * 12 / 11.5)
def camera(t, blur=True):
    c = D.objects['Camera']; sc = bpy.context.scene; sc.frame_set(1); c.animation_data_clear(); sc.render.use_motion_blur = blur
    if not blur: return world.look(*flow.cam(t))
    sc.render.motion_blur_shutter = .30
    for k in (0, 2, 1):
        r = c.rotation_euler.copy(); world.look(*flow.cam(t + (k - 1) / 30)); c.rotation_euler.make_compatible(r); c.keyframe_insert('location', frame=k); c.keyframe_insert('rotation_euler', frame=k)
    sc.frame_set(1)
def count():
    n = 0
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        if i.is_instance and i.parent and i.parent.name == 'City' and i.object.name[:5] in ('House', 'Tower'): n += 1
    return n
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; opt = lambda k: a.pop(a.index(k) + 1) if k in a else None; st = opt('--stills'); cnt = '--count' in a; a = [x for x in a if x not in ('--stills', '--count')]
    out = os.path.abspath(a.pop(0)); os.makedirs(out, exist_ok=True); pc, spp, step, off = [int(a[i]) if len(a) > i else d for i, d in enumerate((100, 28, 1, 0))]
    world.build(); tree.rewire(); flight.setup(pc, spp); flight.ships(-99); N = round((flow.B - flow.A) * 30)
    if cnt:
        r = {}
        for k in range(N): settings(flow.A + k / 30); bpy.context.view_layer.update(); r[k] = count()
        json.dump(r, open(f'{out}/compte.json', 'w')); print(sorted(set(r.values()))); sys.exit()
    for k in ([float(x) for x in st.split(',')] if st else range(off, N, step)):
        t = k if st else flow.A + k / 30; p = os.path.join(out, f'{k:05.2f}.png' if st else f'{k:04d}.png')
        if os.path.exists(p) and not st: continue
        q = time.time(); settings(t); camera(t, not st); bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); print(f'>> {k} {time.time() - q:.1f} s', flush=True)
