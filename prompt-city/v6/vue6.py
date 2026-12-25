# La vue 3D de Blender, au même instant et sous le même angle que l'image finale (flow.cam) : matières simples et maillage apparent, comme quand on travaille.
import bpy, city, world, flow, math
from mathutils import Vector, Matrix
from bpy_extras import view3d_utils as U
D = bpy.data; G = {}; ST = {}; SK0 = [(x, .13) for x, y in world.SKYLINE]
def start():
    S = G['S']; v = G['top'].spaces[0]; sh = v.shading; D.objects['Cube'].hide_set(True); ov = v.overlay
    for a in ('Clouds', 'Far World', 'Traffic'): bpy.context.view_layer.layer_collection.children[a].exclude = True
    sh.type = 'SOLID'; sh.color_type = 'MATERIAL'; ov.show_wireframes = True; ov.wireframe_threshold = 1.; ov.wireframe_opacity = .55; ov.show_floor = ov.show_axis_x = ov.show_axis_y = False; ov.show_text = False
    S.plug()
def params(p):   # les réglages de flow.params, seulement quand ils changent (sinon Blender recalcule tout l'arbre)
    if ST.get('p') == p: return
    ST['p'] = p; S = G['S']; n = S.ng(); T = D.node_groups['City']
    S.val('Grow', 'Progress', p['grow']); S.val('Scatter', 'Density Factor', p['density'])
    if ST.get('sky') != p['skyline']: city.skyline(n['Skyline'], [(x, flow.lerp(f, y, p['skyline'])) for (x, f), (x, y) in zip(SK0, world.SKYLINE)]); ST['sky'] = p['skyline']; T.update_tag()
    for g in ('Islands', 'Bridges'): S.val(g, 'Islands', p['islands']); S.val(g, 'Rise', p['rise'])
def pose(eye, look, lens, roll=0.):   # la vue libre de Blender posée exactement sur la caméra du film
    v = G['top'].spaces[0]; r3 = v.region_3d; r3.view_perspective = 'PERSP'; v.lens = lens * 2.0834; e, a = Vector(eye), Vector(look); d = a - e
    r3.view_rotation = (d.to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_quaternion(); r3.view_distance = d.length; r3.view_location = a
FULL = dict(spire=1., grow=1., density=1., skyline=1., islands=9, rise=30.)
def propre():   # la tour centrale entière, les modèles d'exposition rangés
    D.objects['Spire'].scale = (1, 1, 1)
    for o in D.objects:
        if o.name[:7] == 'Design ': o.hide_viewport = True
def at(t, cam=None): propre(); p = flow.params(t); p.pop('sun', 0); p.pop('plugged', 0); params(p); pose(*(cam or flow.cam)(t))
def wave(T): propre(); a, d = math.radians(-72 - 8 * T), 27 - 3 * T; params(FULL); pose((d * math.cos(a), d * math.sin(a), 10.6 - 1.1 * T), (0, 0, 3.0), 25)   # la caméra du plan « wave » (../v2/flight.py)
def vol(T): import flight as FL; propre(); params(FULL); pose(*FL.camera_at('finale', T))
def modeles(t):   # l'île nue et les 14 modèles d'origine (../v4/shots4.py)
    import shots4 as S4, flow4 as F4
    if 'Design 01' not in D.objects: S4.showroom()
    params(dict(FULL, grow=0., islands=1, rise=1.6)); a, b = F4.SPIRE; D.objects['Spire'].scale = (1, 1, max(.001, S4.pop((t - a) / (b - a))))
    for i in range(14): o = D.objects[f'Design {i + 1:02d}']; z = S4.pop((t - F4.POP(i)) / .30); s = min(1., z * 1.6); o.hide_viewport = z < .004; o.scale = (o['w'] * s, o['w'] * s, o['h'] * max(.002, z))
    pose(*F4.cam('designs', t))
def where(p):   # un point du monde, en pixels d'écran
    a = G['top']; r = G['region'](a); q = U.location_3d_to_region_2d(r, a.spaces[0].region_3d, Vector(p)); return (r.x + q.x, G['win']().height - 1 - (r.y + q.y))
