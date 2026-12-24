# Plans du montage n° 1 filmés dans la vraie fenêtre de Blender (CUT=build ou CUT=life avant ./run.sh N ; tournage : cut1_film.py)
#   build (5 s) : la vue 3D en grand ; océan, plateforme, coque étage par étage, tour. Chaque pièce est créée par les fonctions de city.py à cet instant.
#   life  (4 s) : matières, coucher de soleil, lumières, avec leurs nœuds.
import bpy, math
import city, cut1, stages as S
D = bpy.data; ST = {}
out, ramp, lerp = S.out, S.ramp, S.lerp
def start(kind):
    ST['kind'] = kind
    cut1.palette()
    if kind == 'build':
        for o in list(D.objects):
            if o.name not in ('Cube', 'Camera'): D.objects.remove(o)
        for c in (D.node_groups, D.meshes, D.lights): [c.remove(x) for x in list(c) if x.name != 'Cube']
        for c in list(D.collections): D.collections.remove(c)
        D.worlds.remove(D.worlds['Sky'])
        v = S.G['top'].spaces[0]; v.shading.show_cavity = True; D.objects['Cube'].hide_set(False); D.objects['Cube'].hide_viewport = False
        v.shading.background_color = (.012, .016, .032); D.materials['Ocean'].diffuse_color = (.05, .11, .20, 1); D.materials['Hull'].diffuse_color = (.36, .39, .50, 1)
B = dict(ocean=.55, platform=1.1, hull=1.65, tower=3.0)
def build(T):
    v = S.G['top'].spaces[0]; ov = v.overlay
    c = D.objects['Cube']; k = 1 - ramp(T, 1.0, 1.3); c.hide_set(k <= 0); c.scale = (max(k, .001) * 1.9,) * 3; c.rotation_euler.z = .5 + T * .7; c.location.z = .6
    if T >= B['ocean'] and 'Ocean' not in D.objects: city.ocean(depth=-11)
    if T >= B['platform'] and 'City' not in D.objects: city.platform(radius=10)
    n = min(5, 1 + int((T - B['hull']) / .24)) if T >= B['hull'] else 0
    if n != ST.get('n', 0):
        if 'Hull' in D.objects: m = D.objects['Hull'].data; D.objects.remove(D.objects['Hull']); D.meshes.remove(m)
        if n: city.hull(levels=n)
        ST['n'] = n
    if T >= B['tower'] and 'Hero' not in D.objects: city.tower(height=12)
    if 'Ocean' in D.objects: D.objects['Ocean'].location.z = lerp(-26, -11, out((T - B['ocean']) / .7))
    if 'City' in D.objects: q = max(.001, out((T - B['platform']) / .5)); D.objects['City'].scale = (q, q, 1)
    if 'Hero' in D.objects: q = max(.001, out((T - B['tower']) / 1.0)); D.objects['Hero'].scale = (lerp(.3, 1, q), lerp(.3, 1, q), q)
    for o in D.objects: o.select_set(False)
    act = next((o for o, k in (('Hero', 'tower'), ('Hull', 'hull'), ('City', 'platform'), ('Ocean', 'ocean'), ('Cube', None)) if o in D.objects and (k is None or T >= B[k])), None)
    if T < 4.5: D.objects[act].select_set(True); bpy.context.view_layer.objects.active = D.objects[act]
    ov.show_outline_selected = act not in ('Ocean',); ov.show_floor = ov.show_axis_x = ov.show_axis_y = T < B['ocean']
    ov.show_wireframes = 1.1 < T < 4.6; ov.wireframe_threshold = 1; ov.wireframe_opacity = .55 * (1 - ramp(T, 4.1, 4.6))
    a = lerp(-128, -84, S.sm(T / 5)); d = lerp(11, 17.5, ramp(T, .3, 1.8)) + 1.5 * ramp(T, 3.0, 4.6); z = lerp(4.5, 1.2, ramp(T, 1.0, 2.4)) + 4.5 * ramp(T, 3.0, 5.0); S.view(*S.orbit(a, d, z, lerp(.6, -1.6, ramp(T, .8, 2.0)) + 5.0 * ramp(T, 2.9, 4.0)), 30)

def life(T):  # 0-1 matières · 1-2,4 coucher de soleil · 2,4-4 lumières
    t = 13.5 + T * .8 if T < 1 else 15.6 + (T - 1) if T < 2.4 else 17.3 + (T - 2.4) * 1.0
    S.at(t, False); a = lerp(-97, -108, S.sm(T / 4)); S.view(*S.orbit(a, lerp(20, 17.5, T / 4), lerp(5.5, 4, T / 4), 2.6), 30)
def at(T): (life if ST.get('kind') == 'life' else build)(T)
