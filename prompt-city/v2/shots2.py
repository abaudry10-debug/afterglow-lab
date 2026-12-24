# Les plans filmés dans la vraie fenêtre de Blender, sur le monde final. CUT=build|nodes|life avant ./run2.sh N ; tournage : film2.py
#   build (3,6 s) : océan, île de roche, cascades, flèche ; nodes (6,2 s) : câble, densité, courbe des hauteurs, îles ; life (2 s) : matières, puis couchant.
import bpy, math, json
import city, world, stages as S
D = bpy.data; ST = {}; out, ramp, lerp, sm = S.out, S.ramp, S.lerp, S.sm
def start(kind):
    ST['kind'] = kind; v = S.G['top'].spaces[0]; sh = v.shading; sh.background_type = 'THEME'; g = bpy.context.preferences.themes[0].view_3d.space.gradients; g.background_type = 'LINEAR'; g.gradient = (.012, .016, .050); g.high_gradient = (.105, .060, .200); sh.show_cavity = True; sh.show_shadows = False; sh.studio_light = 'studio.sl'; v.overlay.show_floor = v.overlay.show_axis_x = v.overlay.show_axis_y = False; v.clip_end = 20000; v.clip_start = .05
    for a, b in (('Clouds', kind == 'build'), ('Far World', kind == 'build'), ('Traffic', True)): bpy.context.view_layer.layer_collection.children[a].exclude = b
    if kind == 'build':
        for o in list(D.objects):
            if o.name not in ('Cube', 'Camera'): D.objects.remove(o)
        for c in (D.node_groups, D.meshes, D.lights): [c.remove(x) for x in list(c) if x.name != 'Cube']
        for c in list(D.collections): D.collections.remove(c)
        D.worlds.remove(D.worlds['Sky'])
        import os; s = S.G['low'].spaces[0]; s.text = D.texts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_world.py')); s.font_size = 36; s.show_line_numbers = True; s.show_line_highlight = True; s.show_syntax_highlight = True; s.show_word_wrap = False; s.show_margin = False; ST['lines'] = [l.body for l in s.text.lines]
    else: D.objects['Cube'].hide_set(True)
    if kind == 'nodes': set_wire(False)
def water(on):  # en vue maquette, l'eau n'est qu'un ruban plat : elle arrive avec les matières
    t = D.node_groups['City']; n = t.nodes['Waterfalls']; L = [l for l in t.links if l.from_node == n]
    if on and not L: t.links.new(n.outputs['Geometry'], next(l.from_node for l in t.links if l.to_node.name == 'Islands' and l.to_socket.name == 'Hull').inputs[0])
    if not on: [t.links.remove(l) for l in L]
MAT = 3.12   # à cet instant du plan « nodes », la vue passe de la maquette aux matières, sous un ciel gris-bleu
wire, unplug, plug = S.wire, S.unplug, S.plug
def set_wire(on): (plug if on else unplug)()
def solid(on): S.G['top'].spaces[0].shading.type = 'SOLID' if on else 'RENDERED'
B = dict(ocean=.35, rock=.75, spire=2.0)
def pop(x): x = max(0., min(1., x)); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2   # petit dépassement
def line(word):  # l'éditeur de texte surligne l'instruction en cours d'exécution
    s = S.G['low'].spaces[0]; k = next(i for i, l in enumerate(ST['lines']) if l.startswith(word)); s.text.cursor_set(k, character=0); s.top = max(0, k - 2); s.text.select_set(k, 0, k, 0)
def build(T):
    line('from' if T < B['ocean'] else 'ocean' if T < B['rock'] else 'rock' if T < B['spire'] else 'spire')
    v = S.G['top'].spaces[0]; ov = v.overlay; solid(True); c = D.objects['Cube']; k = 1 - ramp(T, .65, .85); c.hide_set(k <= 0); c.scale = (max(k, .001) * 1.9,) * 3; c.rotation_euler.z = .5 + T * .9; c.location.z = .6
    if T >= B['ocean'] and 'Ocean' not in D.objects: world.ocean(depth=-11)
    if T >= B['rock'] and 'Rock' not in D.objects: world.rock_island(radius=10, waterfalls=6)
    if T >= B['spire'] and 'Spire' not in D.objects: world.spire(height=13.6)
    if 'Ocean' in D.objects: D.objects['Ocean'].location.z = lerp(-26, -11, out((T - B['ocean']) / .7))
    if 'Rock' in D.objects:
        q = max(.001, pop((T - B['rock']) / .8)); z = max(.02, pop((T - B['rock'] - .15) / 1.1)); D.objects['Rock'].scale = (q, q, z); D.objects['City'].scale = (q, q, 1); D.objects['Waterfalls'].hide_set(True)
    if 'Spire' in D.objects: q = max(.001, out((T - B['spire']) / .9)); D.objects['Spire'].scale = (lerp(.4, 1, q), lerp(.4, 1, q), q)
    for o in D.objects: o.select_set(False)
    act = next(n for n, k in (('Spire', 'spire'), ('Rock', 'rock'), ('Ocean', 'ocean'), ('Cube', None)) if n in D.objects and (k is None or T >= B[k]))
    if T < 3.0: D.objects[act].select_set(True); bpy.context.view_layer.objects.active = D.objects[act]
    ov.show_outline_selected = act != 'Ocean'; ov.show_floor = ov.show_axis_x = ov.show_axis_y = T < B['ocean']; ov.show_wireframes = B['rock'] <= T < 2.0; ov.wireframe_threshold = .7; ov.wireframe_opacity = .5 * (1 - ramp(T, 1.5, 1.95))
    a = lerp(-126, -74, sm(T / 3.6)); d = lerp(11, 17, ramp(T, .2, 1.3)) + 1.5 * ramp(T, 1.9, 3.2); z = lerp(4.5, -1.5, ramp(T, .5, 1.4)) + 7.5 * ramp(T, 1.7, 3.6); S.view(*S.orbit(a, d, z, lerp(.6, -3.4, ramp(T, .6, 1.4)) + 6.2 * ramp(T, 1.8, 2.8)), 30)

# plan « nodes » : tout est réglé dans l'arbre City
SK0 = [(x, .13) for x, y in world.SKYLINE]
KEYS = [(0, -480, -60, 660), (1.3, -480, -60, 660), (1.75, -700, -30, 560), (2.9, -700, -30, 560), (3.25, -700, -660, 640), (4.45, -700, -660, 640), (4.8, -960, -30, 560), (6.3, -960, -30, 560)]
def sky_parts(on):  # nuages et îles lointaines : seulement avec les matières (en maquette, un nuage n'est qu'un panneau gris)
    for a in ('Clouds', 'Far World'):
        c = bpy.context.view_layer.layer_collection.children[a]
        if c.exclude == on: c.exclude = not on
def nodes(T):
    n = S.ng(); on = T >= MAT; solid(not on); sky_parts(on); water(on); world.set_power(-.05); world.set_sun(0); world.set_time(T); t = D.node_groups['City']; s = S.low('GeometryNodeTree'); bpy.context.view_layer.objects.active = D.objects['City']; s.pin = True; s.node_tree = t
    S.val('Grow', 'Progress', max(0., min(1., (T - ST.get('plug', 1.0)) / 1.0))); S.val('Scatter', 'Density Max', 1.2 * (60 / 1.2) ** ramp(T, 1.9, 2.95)); a = ramp(T, 3.4, 4.4)
    if ST.get('sky') != a: city.skyline(n['Skyline'], [(x, lerp(f, y, a)) for (x, f), (x, y) in zip(SK0, world.SKYLINE)]); ST['sky'] = a
    n['Skyline'].mapping.curves[0].points[1].select = False; k = 1 if T < 4.95 else 1 + int(round(8 * ramp(T, 4.95, 5.75))); rise = 1.6 + max(0, (T - 4.95) * 10)
    for g in ('Islands', 'Bridges'): S.val(g, 'Islands', k); S.val(g, 'Rise', rise)
    S.only(['Scatter'] if T < 3.1 else ['Skyline'] if T < 4.6 else ['Islands'], t); S.nodeframe(T, KEYS)
    a = lerp(-104, -70, T / 6.2); d = lerp(14.5, 16.5, ramp(T, 0, 3)) + 10 * ramp(T, 4.7, 5.9); z = lerp(7.5, 6.2, ramp(T, 1, 3)) - 1.5 * ramp(T, 3.2, 4.4) + 6 * ramp(T, 4.7, 5.9); S.view(*S.orbit(a, d, z, lerp(1.6, 3.0, ramp(T, 3, 4.4)) + .4 * ramp(T, 4.7, 5.9)), 30)
def framed(T):
    a = S.G['low']; r = S.G['region'](a); v = r.view2d; sc = bpy.context.preferences.system.ui_scale; x, y = v.region_to_view(r.width / 2, r.height / 2); A = next(((a1, b1) for a1, b1 in zip(KEYS, KEYS[1:]) if a1[0] <= T <= b1[0])); k = ramp(T, A[0][0], A[1][0]); return abs(x / sc - lerp(A[0][1], A[1][1], k)) < 4 and abs(y / sc - lerp(A[0][2], A[1][2], k)) < 4
def count():  # immeubles vraiment présents dans la scène évaluée
    dg = bpy.context.evaluated_depsgraph_get(); n = 0
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name == 'City' and i.object.name[:5] in ('House', 'Tower'): n += 1
    return n

def life(T):  # 0-0,3 maquette ; matières et ciel gris ; 0,7-1,7 couchant
    solid(T < .3); sky_parts(T >= .3); world.set_power(-.05); world.set_sun(ramp(T, .75, 1.65)); world.set_time(T + 8); s = S.low('ShaderNodeTree'); s.shader_type = 'WORLD'; s.pin = True; s.node_tree = D.worlds['Sky'].node_tree; S.only(['Sunset amount'], s.node_tree); S.frame2d(-150, -110, 780)
    a = -72 - 2.0 * T; S.view(*S.orbit(a, lerp(31, 29, T / 2), 12.5, 2.4), 30); S.G['top'].spaces[0].overlay.show_overlays = True
def at(T): dict(build=build, nodes=nodes, life=life)[ST['kind']](T)
