# Rendu des deux plans nouveaux de la v4, et des masques « quel modèle est ce bâtiment ? » (sans calcul de lumière) pour les plans nouveaux et pour le plan « system » de la v3.
#   blender --factory-startup -b -P shots4.py -- open|designs SORTIE [% taille] [échantillons] [pas] [décalage]     (ou python3 shots4.py … avec bpy) ; reprend où il s'est arrêté
#   ids:open | ids:designs | ids:system | ids:wave : un PNG gris par image, valeur = 16 x numéro du modèle (1 à 14, 0 = autre chose) ;  --stills t,t,t : seulement ces instants
import sys, os, time, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2'), os.path.join(H, '..')]
import bpy, world, flight, flow, tree, system
import flow4 as F4
D = bpy.data; sm = F4.sm; NAMES = sorted(o.name for o in D.objects if o.name[:5] in ('House', 'Tower'))
def models(): return sorted((o for o in D.objects if o.name[:6] in ('House ', 'Tower ') and o.name[6:].isdigit()), key=lambda o: o.name[6:])
def showroom():   # les 14 modèles d'origine (mêmes maillages, mêmes matières), posés en grand sur l'île nue ; une lumière d'appoint côté caméra
    c = bpy.context.scene.collection
    for k, m in enumerate(models()):
        o = D.objects.new(f'Design {k + 1:02d}', m.data); c.objects.link(o); x, y, _ = F4.SPOT[k]; o.location = (x, y, 0); o.rotation_euler.z = [.5, .5, .4, -.4, -.5, -.5][k] if k < 6 else .45 * (-1 if x > 0 else 1); o['h'] = 1.2 if k < 6 else 4.7; o['w'] = .74 if k < 6 else .86; o.pass_index = k + 1
    a = D.objects.new('Showroom light', D.lights.new('Showroom light', 'AREA')); a.data.shape = 'DISK'; a.data.size = 7; a.data.color = (1, .80, .62); c.objects.link(a); a.location = (-5.5, -13.5, 7.5); world_look(a, (0, -5, 1.2))
    b = D.objects.new('Showroom rim', D.lights.new('Showroom rim', 'AREA')); b.data.size = 6; b.data.color = (.35, .62, 1); c.objects.link(b); b.location = (8, -11, 5); world_look(b, (0, -5, 1.2))
def world_look(o, at):
    from mathutils import Vector
    o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler()
def pop(u): u = max(0., min(1., u)); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2 if u > 0 else 0.
def settings(name, t):
    V = bpy.context.scene.view_settings
    if name == 'open': system.OVER.update(spire=1., grow=1., density=1., skyline=1., islands=9, rise=30., sun=1., power=.5); system.settings(t); world.set_time(t); V.exposure = .5; return
    if name == 'system': system.OVER.clear(); system.settings(t); return
    if name == 'wave': flight.shot('wave', t); return   # la vague de lumières de la v2, même caméra
    a, b = F4.SPIRE; k = 1 - sm((t - 7.7) / .5); system.OVER.update(spire=max(.001, pop((t - a) / (b - a)))); system.OVER.update(power=.05 + .65 * k, sun=1 - (1 - flow.DUSK) * F4.ramp(t, 7.2, 8.2)); system.settings(t); V.exposure = .25 * k
    for i in range(14):
        o = D.objects[f'Design {i + 1:02d}']; z = pop((t - F4.POP(i)) / .30) * (1 - sm((t - F4.GONE(i)) / .15)); s = min(1., z * 1.6); o.hide_render = z < .004; o.scale = (o['w'] * s, o['w'] * s, o['h'] * max(.002, z))
    D.objects['Showroom light'].data.energy = 1100 * k; D.objects['Showroom rim'].data.energy = 900 * k
def camera(name, t, blur=True):
    c = D.objects['Camera']; sc = bpy.context.scene; sc.frame_set(1); c.animation_data_clear(); sc.render.use_motion_blur = blur; 
    if name == 'wave': return
    f = flow.cam if name == 'system' else lambda q: F4.cam(name, q)
    c.rotation_mode = 'XYZ'
    if not blur: return world.look(*f(t))
    sc.render.motion_blur_shutter = .30; q = None
    for k in (0, 2, 1):   # en quaternions : avec des angles d'Euler, les images 46 et 47 de « open » faisaient un tour complet pendant la pose
        world.look(*f(t + (k - 1) / 30)); r = c.rotation_euler.to_quaternion()
        if q: r.make_compatible(q)
        q = r.copy(); c.rotation_quaternion = r; c.keyframe_insert('location', frame=k); c.keyframe_insert('rotation_quaternion', frame=k)
    c.rotation_mode = 'QUATERNION'; sc.frame_set(1)
def ids():   # chaque surface devient un gris uni : 16 x numéro du modèle ; un seul rayon par pixel, aucun lissage
    for k, m in enumerate(models()): m.pass_index = k + 1
    for o in D.objects:
        if o.name[:6] not in ('House ', 'Tower ', 'Design'): o.pass_index = 0
    m = D.materials.new('Which design'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); i, x, e, o = [n.new('ShaderNode' + q) for q in ('ObjectInfo', 'Math', 'Emission', 'OutputMaterial')]; x.operation = 'MULTIPLY'; x.inputs[1].default_value = 16 / 255
    l.new(i.outputs['Object Index'], x.inputs[0]); l.new(x.outputs[0], e.inputs['Color']); l.new(e.outputs[0], o.inputs['Surface']); bpy.context.view_layer.material_override = m; sc = bpy.context.scene; v = sc.view_settings; v.view_transform = 'Raw'; v.look = 'None'; v.exposure = 0
    sc.world = None; sc.render.dither_intensity = 0; c = sc.cycles; c.samples = 1; c.use_denoising = False; c.max_bounces = 0; c.pixel_filter_type = 'BOX'; c.filter_width = .01; sc.render.image_settings.color_mode = 'BW'
    for q in ('Clouds', 'Traffic', 'Far World'):
        if q in bpy.context.view_layer.layer_collection.children: bpy.context.view_layer.layer_collection.children[q].exclude = True
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; st = a.pop(a.index('--stills') + 1) if '--stills' in a else None; a = [x for x in a if x != '--stills']
    name, out = a.pop(0), os.path.abspath(a.pop(0)); idm = name.startswith('ids:'); name = name[4:] if idm else name; os.makedirs(out, exist_ok=True); pc, spp, step, off = [int(a[i]) if len(a) > i else d for i, d in enumerate((100, 28, 1, 0))]
    t0, t1 = dict(open=(0, 4.0), designs=(6.0, 8.3), system=(flow.A, flow.B), wave=(0, 2.5))[name]
    world.build(); tree.rewire(); flight.setup(pc, spp); flight.ships(-99)
    if name == 'designs': showroom()
    if idm: ids()
    for k in ([float(x) for x in st.split(',')] if st else range(off, round((t1 - t0) * 30), step)):
        t = k if st else t0 + k / 30; p = os.path.join(out, f'{k:05.2f}.png' if st else f'{k:04d}.png')
        if os.path.exists(p): continue
        q = time.time(); settings(name, t); camera(name, t, not st and not idm)
        if idm: bpy.context.scene.view_settings.exposure = 0
        bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); print(f'>> {k} {time.time() - q:.1f} s', flush=True)
