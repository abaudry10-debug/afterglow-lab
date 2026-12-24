# La vue 3D de Blender, au même instant et sous le même angle que l'image finale (flow.cam) : matières simples et maillage apparent, comme quand on travaille.
import bpy, city, world, flow, math
from mathutils import Vector
from bpy_extras import view3d_utils as U
D = bpy.data; G = {}; ST = {}; SK0 = [(x, .13) for x, y in world.SKYLINE]
def start():
    S = G['S']; v = G['top'].spaces[0]; sh = v.shading; D.objects['Cube'].hide_set(True); ov = v.overlay
    for a in ('Clouds', 'Far World', 'Traffic'): bpy.context.view_layer.layer_collection.children[a].exclude = True
    sh.type = 'SOLID'; sh.color_type = 'MATERIAL'; ov.show_wireframes = True; ov.wireframe_threshold = 1.; ov.wireframe_opacity = .55; ov.show_floor = ov.show_axis_x = ov.show_axis_y = False; ov.show_text = False
    S.plug()
def params(t):
    S = G['S']; p = flow.params(t); n = S.ng(); T = D.node_groups['City']
    S.val('Grow', 'Progress', p['grow']); S.val('Scatter', 'Density Factor', p['density'])
    if ST.get('sky') != p['skyline']: city.skyline(n['Skyline'], [(x, flow.lerp(f, y, p['skyline'])) for (x, f), (x, y) in zip(SK0, world.SKYLINE)]); ST['sky'] = p['skyline']; T.update_tag()
    for g in ('Islands', 'Bridges'): S.val(g, 'Islands', p['islands']); S.val(g, 'Rise', p['rise'])
def at(t, cam=None):   # la vue libre de Blender posée exactement sur la caméra du film
    params(t); e, a, f = (cam or flow.cam)(t); v = G['top'].spaces[0]; r3 = v.region_3d; r3.view_perspective = 'PERSP'; v.lens = f * 2.0834
    e, a = Vector(e), Vector(a); d = a - e; r3.view_rotation = d.to_track_quat('-Z', 'Y'); r3.view_distance = d.length; r3.view_location = a
def where(p):   # un point du monde, en pixels d'écran
    a = G['top']; r = G['region'](a); q = U.location_3d_to_region_2d(r, a.spaces[0].region_3d, Vector(p)); return (r.x + q.x, G['win']().height - 1 - (r.y + q.y))
def wave(T):   # la caméra du plan « wave » (../v2/flight.py), la ville terminée
    a, d = math.radians(-72 - 8 * T), 27 - 3 * T; at(17.4, lambda _: ((d * math.cos(a), d * math.sin(a), 10.6 - 1.1 * T), (0, 0, 3.0), 25))
