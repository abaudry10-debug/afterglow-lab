# La mise en scène dans Blender : at(T) règle TOUT (vue, valeurs, éditeur du bas) pour l'instant T du clip.
# Chaque prise (shot) se prépare avec shot(nom) : on peut donc en refilmer une seule.
import bpy, math, os
from mathutils import Vector, Quaternion, Matrix
import city
G = {}; D = bpy.data; ST = {}
clamp = lambda x, a=0., b=1.: max(a, min(b, x))
def sm(x): x = clamp(x); return x * x * (3 - 2 * x)
def ramp(T, a, b): return sm((T - a) / (b - a))
def lerp(a, b, k): return a + (b - a) * k
def out(x): x = clamp(x); return 1 - (1 - x) ** 3
ng = lambda: D.node_groups['City'].nodes if 'City' in D.node_groups else None

# ── les temps (120 BPM : un temps = 0,5 s) ──
SHOTS = dict(open=(1.0, 2.0), python=(2.0, 5.0), wire=(5.0, 7.0), density=(7.0, 8.5), curve=(8.5, 10.5), seed=(10.5, 12.0), islands=(12.0, 13.5),
             material=(13.5, 15.5), sun=(15.5, 17.0), lights=(17.0, 19.0), camera=(19.0, 21.0), render=(21.0, 22.4))
CODE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_city.py')).read().rstrip()
LINES = CODE.split('\n')
T0, T1 = 2.05, 4.55   # frappe du script
def typed(T): return int(round(len(CODE) * clamp((T - T0) / (T1 - T0))))
def line_time(n): # instant où la ligne n est finie
    k = len('\n'.join(LINES[:n + 1])); return T0 + (T1 - T0) * k / len(CODE)
LT = {k: line_time(next(i for i, l in enumerate(LINES) if l.startswith(k))) for k in ('ocean', 'platform', 'hull', 'tower', 'geometry')}

def init():
    sc = bpy.context.scene; o = D.objects['City']; bpy.context.view_layer.objects.active = o
    v = G['top'].spaces[0]; v.shading.type = 'SOLID'; sh = v.shading; sh.color_type = 'MATERIAL'; sh.light = 'STUDIO'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = False; sh.cavity_ridge_factor = 1.6; sh.cavity_valley_factor = 1.4; sh.curvature_ridge_factor = 1.4
    sh.background_type = 'VIEWPORT'; sh.background_color = (.018, .021, .03); v.clip_end = 3000; v.lens = 30
    ov = v.overlay; ov.show_relationship_lines = ov.show_cursor = ov.show_text = ov.show_object_origins = ov.show_extras = False; ov.show_outline_selected = False
    ov.show_floor = ov.show_axis_x = ov.show_axis_y = True
    with ctx(G['top']): v.show_region_toolbar = False; v.show_region_tool_header = False; v.show_region_ui = False; v.show_gizmo = True
    sc.render.engine = 'BLENDER_EEVEE'; e = sc.eevee; e.use_bloom = True; e.bloom_intensity = .06; e.bloom_threshold = 1.2; e.taa_samples = 5; e.use_ssr = True; e.shadow_cascade_size = '2048'
    bm = city.bmesh.new(); city.bmesh.ops.create_cube(bm, size=2); me = D.meshes.new('Cube'); bm.to_mesh(me); bm.free(); city.link(D.objects.new('Cube', me)); m = D.materials.new('Default'); m.diffuse_color = (.62, .64, .68, 1); me.materials.append(m)
    t = D.texts.new('make_city.py'); ST['text'] = t
    for x in D.objects: x.select_set(False)
    # caméra animée : de vraies courbes, lues par l'éditeur de courbes
    cam = D.objects['Camera']; sc.frame_start, sc.frame_end = 0, 180
    for k in range(5):
        f = k * 45; city.look(*city.fly(city.FLY0 + (city.FLY1 - city.FLY0) * k / 4)); cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
    ST['cam'] = cam.animation_data.action; cam.animation_data.action = None

def low(kind):
    a = G['low']
    if ST.get('low') == kind: return a.spaces[0]
    ST['low'] = kind; a.ui_type = kind; s = a.spaces[0]
    with ctx(a):
        if s.type == 'NODE_EDITOR': bpy.ops.wm.tool_set_by_id(name='builtin.select')
        for q in ('show_region_ui', 'show_region_toolbar', 'show_region_footer'):
            if hasattr(s, q): setattr(s, q, False)
    return s
def ctx(a): return bpy.context.temp_override(window=G['win'](), screen=G['win']().screen, area=a, region=G['region'](a))
UI = 1.55
def frame2d(cx, cy, w):  # cadre l'éditeur de nœuds : centre (cx, cy) et largeur visible, en unités de nœuds
    a = G['low']; r = G['region'](a); v = r.view2d; sc = bpy.context.preferences.system.ui_scale
    cx, cy, w = cx * sc, cy * sc, w * sc
    with ctx(a):
        for _ in range(3):
            x0, y0 = v.region_to_view(0, 0); x1, y1 = v.region_to_view(r.width, r.height); W = x1 - x0; k = r.width / W
            if abs(W / w - 1) > .004:
                px, py = (cx - x0) * k, (cy - y0) * k; hw = w * k / 2; hh = hw * r.height / r.width
                bpy.ops.view2d.zoom_border(xmin=round(px - hw), xmax=round(px + hw), ymin=round(py - hh), ymax=round(py + hh), wait_for_input=False)
        x0, y0 = v.region_to_view(0, 0); x1, y1 = v.region_to_view(r.width, r.height); k = r.width / (x1 - x0)
        dx, dy = round((cx - (x0 + x1) / 2) * k), round((cy - (y0 + y1) / 2) * k)
        if dx or dy: bpy.ops.view2d.pan(deltax=dx, deltay=dy)
def px(x, y):  # position d'un point de l'éditeur de nœuds, en pixels d'écran (origine en haut)
    a = G['low']; r = G['region'](a); sc = bpy.context.preferences.system.ui_scale; f = r.view2d.view_to_region(x * sc, y * sc, clip=False)
    return r.x + f[0], G['win']().height - 1 - (r.y + f[1])

def view(eye, at, lens=30):  # la vue 3D (perspective libre) prend la place d'une caméra
    v = G['top'].spaces[0]; r3 = v.region_3d; r3.view_perspective = 'PERSP'; v.lens = lens
    eye, at = Vector(eye), Vector(at); d = at - eye; r3.view_rotation = d.to_track_quat('-Z', 'Y'); r3.view_distance = d.length; r3.view_location = at
def orbit(a, d, z, tz): a = math.radians(a); return (d * math.cos(a), d * math.sin(a), z), (0, 0, tz)

KEYS = [ # T, angle, distance, hauteur, hauteur visée
    (1.0, -89, 30, 8, 1.0), (2.0, -84, 8, 3.8, .3), (3.0, -80, 13, 4, -.4), (4.6, -76, 17.5, 4.2, 2.6), (5.6, -74, 16, 6.5, 1.0), (7.0, -70, 15.5, 7, .8), (8.5, -66, 16, 6, 1.4), (10.5, -74, 18, 4.5, 2.8),
    (12.0, -84, 17.5, 6.5, 2.0), (13.5, -97, 27, 7, 2.6), (15.5, -101, 25, 5, 2.2), (17.0, -103, 23, 4, 2.4), (19.0, -105, 21, 5, 2.4), (20.0, -128, 46, 20, 0), (21.2, 0, 0, 0, 0)]
def spline(T, j):
    K = KEYS[:-1]; T = clamp(T, K[0][0], K[-1][0]); i = max(0, min(len(K) - 2, next((q for q in range(len(K) - 1) if T <= K[q + 1][0]), 0)))
    a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = (T - a[0]) / h
    m = lambda q: 0 if q in (0, len(K) - 1) else (K[q + 1][j] - K[q - 1][j]) / (K[q + 1][0] - K[q - 1][0])
    return (2*u**3 - 3*u*u + 1) * a[j] + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * b[j] + (u**3 - u*u) * h * m(i + 1)
def cam_at(T):
    e, a = orbit(*[spline(T, j) for j in (1, 2, 3, 4)]); L = 30.
    if T > 20.0: # la vue entre dans la caméra
        k = ramp(T, 20.15, 21.0); e2, a2, _ = city.fly(cam_time(T)); e = Vector(e).lerp(Vector(e2), k); a = Vector(a).lerp(Vector(a2), k)
    if T < 1.6: k = ramp(T, 1.0, 1.6); e2, a2, _ = city.fly(1.0); e = Vector(e2).lerp(Vector(e), k); a = Vector(a2).lerp(Vector(a), k)
    return e, a, L
def cam_time(T): # position de la caméra sur sa courbe pendant la prise « camera » : un aller rapide, puis elle se met en place
    return lerp(city.FLY0, city.FLY1, 1 - sm(clamp((T - 19.35) / 1.0))) if T < 20.4 else city.FLY0
def flight(): return lerp

def put(sock, v):  # n'écrit que si la valeur change : sinon Blender recalcule toute la ville pour rien
    old = sock.default_value; same = all(abs(p - q) < 1e-6 for p, q in zip(old, v)) if hasattr(v, '__len__') else abs(old - v) < 1e-6
    if not same: sock.default_value = v
def val(node, name, v): put(ng()[node].inputs[name], v)
def random_h(lo, hi):
    a, b = [i for i in ng()['Random'].inputs if i.enabled][:2]; a.default_value[2] = lo * city.HMAX; b.default_value[2] = hi * city.HMAX
SEEDS = [3, 11, 27, 42, 58, 64, 3]
def at(T, draw=True):
    n = ng(); v = G['top'].spaces[0]; solid = 1.42 <= T < 13.9
    v.shading.type = 'SOLID' if solid else 'RENDERED'; v.overlay.show_overlays = True; v.overlay.show_floor = v.overlay.show_axis_x = v.overlay.show_axis_y = 1.42 <= T < 2.9
    view(*cam_at(T))
    if 'Sky' in D.worlds: city.set_time(T)
    if 2 <= T < 5: script(T)
    else:
        c = D.objects['Cube']; k = ramp(T, 1.45, 1.85); c.hide_set(not 1.45 < T < 2); c.scale = (max(k, .001) * 1.6,) * 3; c.rotation_euler.z = .5 + T * .7; c.location.z = .8
        D.objects['City'].hide_set(1.75 < T < 2); D.objects['Ocean'].hide_set(1.6 < T < 2)
    for i in range(4):
        if f'Sky lane {i+1}' in D.objects: D.objects[f'Sky lane {i+1}'].hide_set(1.3 < T < 13.9)
    if 'City' in D.node_groups: nodes(T, ng())
    if 'Sky' in D.worlds: sky(T)
    if 'Sun' in D.objects: D.objects['Sun'].data.use_shadow = T < 17   # ombres rasantes invisibles à contre-jour, et très lentes sans carte graphique
    lower(T)
    if draw: G['redraw']()


def script(T):  # le vrai script s'exécute ligne par ligne dans Blender ; chaque objet créé se déploie en une demi-seconde
    if 'env' not in ST:
        for o in list(D.objects):
            if o.name not in ('Cube', 'Camera'): D.objects.remove(o)
        for c in (D.node_groups, D.meshes, D.lights): [c.remove(x) for x in list(c) if x.name != 'Cube']
        for c in list(D.collections): D.collections.remove(c)
        D.worlds.remove(D.worlds['Sky']); ST['env'] = {}; ST['done'] = 0; exec('from city import *', ST['env'])
    for i, l in enumerate(LINES):
        if i >= ST['done'] and l and not l.startswith('from') and T >= line_time(i):
            exec(l, ST['env']); ST['done'] = i + 1; print('exécuté :', l)
            if l.startswith('geometry'):  # la ville démarre avec une seule île et le câble des immeubles débranché
                unplug(); n = ng(); [(val(g, 'Islands', 1), val(g, 'Rise', 99)) for g in ('Islands', 'Bridges')]
    grow = lambda k, d=.45: out((T - LT[k]) / d)
    for o, k, f in (('City', 'platform', lambda q: (q, q, 1)), ('Hull', 'hull', lambda q: (lerp(.6, 1, q), lerp(.6, 1, q), q)), ('Hero', 'tower', lambda q: (lerp(.3, 1, q), lerp(.3, 1, q), q))):
        if o in D.objects: D.objects[o].scale = [max(1e-3, x) for x in f(grow(k))]
    if 'Ocean' in D.objects: D.objects['Ocean'].location.z = lerp(-24, -11, grow('ocean', .6))
    c = D.objects['Cube']; k = 1 - ramp(T, LT['platform'] - .05, LT['platform'] + .25); c.hide_set(k <= 0); c.scale = (max(k, .001) * 1.6,) * 3; c.rotation_euler.z = .5 + T * .7; c.location.z = .8
def dark():
    t = D.materials['Tower'].node_tree; [t.links.remove(l) for l in list(t.links) if l.from_node.name == 'Window lights']
def light():
    t = D.materials['Tower'].node_tree; t.links.new(t.nodes['Window lights'].outputs[0], t.nodes['Combine'].inputs[1])
def lit(): return any(l.from_node.name == 'Window lights' for l in D.materials['Tower'].node_tree.links)
def wire():
    t = D.node_groups['City']; return next((l for l in t.links if l.to_node.name == 'Build' and l.to_socket.name == 'Points'), None)
def unplug():
    l = wire()
    if l: D.node_groups['City'].links.remove(l)
def plug():
    t = D.node_groups['City']
    if not wire(): t.links.new(t.nodes['Scatter'].outputs['Points'], t.nodes['Build'].inputs['Points'])

def nodes(T, n):
    # Geometry Nodes
    grow = 1.0
    if T < 2: grow = 1 - ramp(T, 1.0, 1.42)
    elif T < 7.0: grow = clamp((T - ST.get('plug', 6.0)) / .8)
    val('Grow', 'Progress', grow)
    val('Scatter', 'Density Max', 45. if T < 2 else .35 * (45 / .35) ** ramp(T, 7.3, 8.3))
    a = 1. if T < 2 else ramp(T, 8.95, 10.1)
    flat = [(0, .10), (.20, .10), (.34, .10), (.55, .10), (.75, .10), (1, .10)]
    if ST.get('sky') != a: city.skyline(n['Skyline'], [(x, lerp(f, y, a)) for (x, f), (x, y) in zip(flat, city.SKY)]); ST['sky'] = a
    n['Skyline'].mapping.curves[0].points[1].select = False
    val('Scatter', 'Seed', SEEDS[int(clamp((T - 10.75) / .1875 + .0, 0, 6))] if T > 10.75 else 3)
    k = 9 if (T < 1.3 or T > 13.2) else 1 if T < 12.25 else 1 + int(round(8 * ramp(T, 12.25, 13.15)))
    rise = 99 if T < 2 or T > 14 else 1.6 + max(0, (T - 12.25) * 8.5)
    for g in ('Islands', 'Bridges'): val(g, 'Islands', k); val(g, 'Rise', rise)
def sky(T):  # ciel et matières
    day = 0 if 13 < T < 15.9 else ramp(T, 15.9, 16.8) if T < 17 else 1
    if T < 2: day = 1
    for m in D.materials:
        f = m.use_nodes and m.node_tree.nodes.get('Fog')
        if f: put(f.inputs['Color'], [lerp(x, y, day) for x, y in zip((.50, .64, .80, 1), city.FOG)])
    city.set_sun(lerp(math.radians(38), city.SUN_EL, day), day)
    put(D.materials['Tower'].node_tree.nodes['Windows'].outputs[0], 1 if T < 2 else lerp(.35, 1, ramp(T, 18.05, 18.6)))
    L = 1 if T < 2 else ramp(T, 17.85, 18.2)
    for m in ('Trim',): put(D.materials[m].node_tree.nodes['Windows'].outputs[0], L)
    for m in ('Streets', 'Hull', 'Bridge'): put(D.materials[m].node_tree.nodes['Road light'].outputs[0], L)
    for m, s in (('Neon', 7), ('Tail lights', 9)): put(D.materials[m].node_tree.nodes['Neon'].inputs['Strength'], lerp(.15, s, L))

def only(names, tree):  # nœuds choisis : aucun, sauf ceux qu'on manipule
    for q in tree.nodes: q.select = q.name in names
    if names: tree.nodes.active = tree.nodes[names[0]]
def nodeframe(T, keys):
    for (a, *A), (b, *B) in zip(keys, keys[1:]):
        if a <= T <= b: k = ramp(T, a, b); return frame2d(*[lerp(p, q, k) for p, q in zip(A, B)])
    frame2d(*(keys[0] if T < keys[0][0] else keys[-1])[1:])
NODEKEYS = [(5.0, -480, -60, 660), (6.9, -480, -60, 660), (7.25, -700, -30, 560), (8.4, -700, -30, 560), (8.8, -700, -660, 640), (10.35, -700, -660, 640), (10.7, -700, -30, 560), (11.95, -700, -30, 560), (12.2, -960, -30, 560)]
def lower(T):
    if T < 5.0:
        s = low('TEXT_EDITOR'); s.text = ST['text']; s.font_size = 26; s.show_line_numbers = True; s.show_syntax_highlight = True; s.show_word_wrap = False; s.show_line_highlight = True; s.top = 0
        t = ST['text']; q = CODE[:typed(T)]
        if T < 2: q = ''
        if t.as_string().rstrip('\n') != q.rstrip('\n') or not q: t.clear(); t.write(q)
    elif T < 13.5:
        s = low('GeometryNodeTree'); t = D.node_groups['City']; bpy.context.view_layer.objects.active = D.objects['City']; s.pin = True; s.node_tree = t
        only(['Scatter'] if T < 8.4 or 10.6 < T < 12 else ['Skyline'] if T < 10.6 else ['Islands'], t); nodeframe(T, NODEKEYS)
    elif T < 15.5:
        s = low('ShaderNodeTree'); s.shader_type = 'OBJECT'; s.pin = True; s.node_tree = D.materials['Tower'].node_tree; only(['Glass and steel'], s.node_tree); frame2d(130, -300, 640)
    elif T < 17:
        s = low('ShaderNodeTree'); s.shader_type = 'WORLD'; s.pin = True; s.node_tree = D.worlds['Sky'].node_tree; only(['Sunset amount'], s.node_tree); frame2d(*ST.get('worldframe', (-150, -150, 760)))
    elif T < 19:
        s = low('ShaderNodeTree'); s.shader_type = 'OBJECT'; s.pin = True; s.node_tree = D.materials['Tower'].node_tree; only(['Window lights'], s.node_tree); frame2d(70, -150, 700)
    else:
        s = low('FCURVES'); cam = D.objects['Camera']; sc = bpy.context.scene
        if not cam.animation_data.action:
            cam.animation_data.action = ST['cam']
        for x in D.objects: x.select_set(x == cam)
        bpy.context.view_layer.objects.active = cam; s.dopesheet.show_only_selected = True
        sc.frame_set(int(round(180 * (cam_time(T) - city.FLY0) / (city.FLY1 - city.FLY0))))
        G['top'].spaces[0].overlay.show_extras = T < 20.7
        with ctx(G['low']): bpy.ops.graph.view_all()
