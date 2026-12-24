# Building blocks for BEHIND THE PROMPT, episode 01. The real scene script (make_world.py) only has to call these, one per line, in this order:
#   ocean(depth=-11)                       the sea, far below
#   rock_island(radius=10, waterfalls=6)   the floating rock and its waterfalls
#   spire(height=13.6)                     the central tower
#   tower_kit()                            the 14 building models that get multiplied
#   geometry_nodes("City", islands=9)      the Geometry Nodes tree that builds the city from the kit
#   sunset()                               sky, clouds, sun, distant islands
# These values are the ones used in the episode.
# Épisode 01, version 2 : le monde final (île de roche, cascades, canal, huit quartiers d'immeubles, jardins, panorama de nuages).
# Part de city.py (prototype, intact) : même arbre Geometry Nodes, enrichi. Marche dans Blender 4.0 (interface filmée) et 5.x (rendu).
#   blender -b -P world.py -- sortie.blend
import bpy, bmesh, math, os, sys, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import city
from city import T, D, TAU, R, link, mesh_obj, prism, frac, named, store, group, island_place, coll, mat
from mathutils import Vector, Matrix, noise
Q = math.pi / 4
SUN_AZ, SUN_EL = math.radians(97), math.radians(5.2); city.SUN_AZ, city.SUN_EL = SUN_AZ, SUN_EL
S = (math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL))
CANAL = .62   # demi-largeur du canal, de la place centrale jusqu'à la grande cascade

# ───────── brume : couleur du ciel à l'horizon, chaude vers le soleil, violette ailleurs ─────────
FOGC = {'warm': (1.05, .36, .21, 1), 'cool': (.185, .108, .29, 1)}
def fog(t, shader, dens=.0017, low=.007, alpha=None):
    cd = t.n('ShaderNodeCameraData', 900, -300); g = t.n('ShaderNodeNewGeometry')
    z = t.n('ShaderNodeSeparateXYZ', ins={0: g.outputs['Position']}).outputs[2]
    lowm = t.m('MULTIPLY', t.m('POWER', 2.718, t.m('MULTIPLY', t.m('MAXIMUM', t.m('ADD', z, 11.0), 0.0), -.40)), low)
    far = t.m('MAXIMUM', t.m('SUBTRACT', cd.outputs['View Distance'], 9.0), 0.0)
    f = t.m('SUBTRACT', 1.0, t.m('POWER', 2.718, t.m('MULTIPLY', far, t.m('MULTIPLY', t.m('ADD', lowm, dens), -1.0))))
    f = t.m('MULTIPLY', f, t.n('ShaderNodeValue', label='Haze').outputs[0])
    mu = t.v('DOT_PRODUCT', g.outputs['Incoming'], tuple(-x for x in S)); k = t.m('POWER', t.m('MULTIPLY', t.m('ADD', mu, 1.0), .5, clamp=True), 5.0)
    c = t.n('ShaderNodeMix', label='Fog', data_type='RGBA', ins={0: k, 6: FOGC['cool'], 7: FOGC['warm']})
    em = t.n('ShaderNodeEmission', ins={'Color': c.outputs[2], 'Strength': .62})
    mx = t.n('ShaderNodeMixShader', 1200, 0, ins={0: f, 1: shader.outputs[0], 2: em.outputs[0]})
    if alpha is not None: mx = t.n('ShaderNodeMixShader', 1300, 0, ins={0: alpha, 1: t.n('ShaderNodeBsdfTransparent').outputs[0], 2: mx.outputs[0]})
    t.n('ShaderNodeOutputMaterial', 1400, 0, ins={'Surface': mx.outputs[0]})
city.fog = fog

def wave(t):  # l'allumage part du centre : 0 = tout éteint, 1,1 = tout allumé
    P = t.n('ShaderNodeSeparateXYZ', ins={0: t.n('ShaderNodeNewGeometry').outputs['Position']}); r = t.m('SQRT', t.m('ADD', t.m('MULTIPLY', P.outputs[0], P.outputs[0]), t.m('MULTIPLY', P.outputs[1], P.outputs[1])))
    pw = t.n('ShaderNodeValue', label='Power'); pw.outputs[0].default_value = 1.1
    return t.ss(t.m('SUBTRACT', pw.outputs[0], t.m('DIVIDE', r, t.m('ADD', r, 9.0))), 0.0, .07)
def add_wave(m, name):  # branche l'allumage sur les matières venues de city.py
    t = T(m.node_tree); v = m.node_tree.nodes[name]; L = [l.to_socket for l in v.outputs[0].links]; p = t.m('MULTIPLY', wave(t), v.outputs[0])
    for s in L: t.put(s, p)

# ───────── matières ─────────
def mat_tower():
    m, t = mat('Tower'); g = t.n('ShaderNodeNewGeometry', -1400, 0); P, N = g.outputs['Position'], g.outputs['True Normal']
    tan = t.v('NORMALIZE', t.v('CROSS_PRODUCT', N, (0, 0, 1.0))); u = t.v('DOT_PRODUCT', P, tan); sep = t.n('ShaderNodeSeparateXYZ', ins={0: P}); z = sep.outputs[2]
    oi = t.n('ShaderNodeObjectInfo'); rnd = oi.outputs['Random']; rk = lambda k: t.m('FRACT', t.m('MULTIPLY', rnd, k))
    CW, CH = .070, .092; uu, zz = t.m('DIVIDE', u, CW), t.m('DIVIDE', z, CH); fu, fz = t.m('FRACT', uu), t.m('FRACT', zz)
    nz = t.n('ShaderNodeSeparateXYZ', ins={0: N}).outputs[2]; side = t.m('LESS_THAN', t.m('ABSOLUTE', nz), .6); band = lambda f, a, b: t.m('MULTIPLY', t.m('GREATER_THAN', f, a), t.m('LESS_THAN', f, b))
    grid = t.m('MULTIPLY', band(fu, .16, .84), band(fz, .26, .80)); rib = t.m('MULTIPLY', band(fu, .04, .96), band(fz, .34, .78)); vert = t.m('MULTIPLY', band(fu, .30, .74), band(fz, .07, .93)); k = rk(5.7)
    pick = lambda a, b, c: t.m('ADD', t.m('MULTIPLY', a, t.m('LESS_THAN', k, .36)), t.m('ADD', t.m('MULTIPLY', b, band(k, .36, .70)), t.m('MULTIPLY', c, t.m('GREATER_THAN', k, .70))))
    win = t.m('MULTIPLY', pick(grid, rib, vert), side)
    face = t.m('FLOOR', t.m('MULTIPLY', t.v('DOT_PRODUCT', P, N), 3.0)); cell = t.n('ShaderNodeCombineXYZ', ins={0: t.m('FLOOR', uu), 1: t.m('FLOOR', zz), 2: face}); wn = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='3D', ins={'Vector': cell.outputs[0]})
    fl = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D', ins={'Vector': t.n('ShaderNodeCombineXYZ', ins={0: t.m('FLOOR', zz), 1: t.m('MULTIPLY', rnd, 977.0)}).outputs[0]})  # des étages entiers éclairés, d'autres éteints
    dn = t.m('ADD', .07, t.m('MULTIPLY', rk(3.3), .30)); lit = t.m('LESS_THAN', wn.outputs['Value'], t.m('ADD', dn, t.m('MULTIPLY', t.m('GREATER_THAN', fl.outputs['Value'], .80), .48)))
    cr = t.n('ShaderNodeValToRGB', label='Window colors', ins={0: rk(7.31)}); e = cr.color_ramp; e.interpolation = 'CONSTANT'; e.elements[0].color = (1, .43, .13, 1); e.elements[1].position = .50; e.elements[1].color = (1, .62, .30, 1); x = e.elements.new(.86); x.color = (.22, .68, 1, 1)
    glow = t.n('ShaderNodeValue', label='Windows'); glow.outputs[0].default_value = 1
    st = t.m('MULTIPLY', t.m('MULTIPLY', win, lit), t.m('MULTIPLY', t.m('ADD', .25, t.m('MULTIPLY', t.m('FRACT', t.m('MULTIPLY', wn.outputs['Value'], 91.7)), 1.25)), t.m('MULTIPLY', glow.outputs[0], wave(t))))
    pal = t.n('ShaderNodeValToRGB', label='Facades', ins={0: rk(11.9)}); e = pal.color_ramp; e.interpolation = 'CONSTANT'; e.elements[0].color = (.40, .37, .38, 1); e.elements[1].position = .22; e.elements[1].color = (.10, .12, .17, 1)
    for p, c in ((.44, (.27, .16, .10, 1)), (.60, (.55, .52, .54, 1)), (.76, (.055, .10, .14, 1)), (.88, (.20, .20, .26, 1))): e.elements.new(p).color = c
    line = t.m('LESS_THAN', fz, .10); wall = t.n('ShaderNodeMix', data_type='RGBA', ins={0: t.m('MULTIPLY', line, .55), 6: pal.outputs[0], 7: (.02, .02, .03, 1)})
    base = t.n('ShaderNodeMix', data_type='RGBA', ins={0: win, 6: wall.outputs[2], 7: (.018, .030, .055, 1)}); rough = t.m('SUBTRACT', .46, t.m('MULTIPLY', win, .38))
    b = t.n('ShaderNodeBsdfPrincipled', 0, -330, 'Glass and steel', ins={'Base Color': base.outputs[2], 'Metallic': t.m('MULTIPLY', t.m('SUBTRACT', 1.0, win), .45), 'Roughness': rough})
    # la rue éclaire le bas des façades
    street = t.m('MULTIPLY', t.m('MULTIPLY', t.m('POWER', 2.718, t.m('MULTIPLY', t.m('MAXIMUM', z, 0.0), -2.6)), .13), t.m('MULTIPLY', wave(t), side))
    colr = t.n('ShaderNodeMix', data_type='RGBA', ins={0: win, 6: (1, .50, .22, 1), 7: cr.outputs[0]})
    em = t.n('ShaderNodeEmission', 0, 0, 'Window lights', ins={'Color': colr.outputs[2], 'Strength': t.m('ADD', t.m('MULTIPLY', st, 2.7), street)})
    ad = t.n('ShaderNodeAddShader', 330, -40, 'Combine', ins={0: b.outputs[0], 1: em.outputs[0]}); colr.location = (-340, 0); glow.location = (-340, -330); fog(t, ad); return m

def on_main(t): return t.m('LESS_THAN', t.n('ShaderNodeAttribute', attribute_name='isl').outputs['Fac'], .5)
def mat_ground():  # rues, canal, jardins
    m, t = mat('Streets'); P = t.n('ShaderNodeAttribute', attribute_name='loc').outputs['Vector']; sep = t.n('ShaderNodeSeparateXYZ', ins={0: P}); r, a, d, av = city.road_dist(t, P, sep); main = on_main(t)
    ax = t.m('ABSOLUTE', sep.outputs[0]); south = t.m('MULTIPLY', t.m('LESS_THAN', sep.outputs[1], 0.0), main); incan = t.m('MULTIPLY', t.m('LESS_THAN', ax, CANAL), south); pool = t.m('MULTIPLY', t.m('LESS_THAN', r, 2.15), main); water = t.m('MAXIMUM', incan, pool)
    quay = t.m('MULTIPLY', t.m('MULTIPLY', t.m('SUBTRACT', 1.0, t.ss(t.m('ABSOLUTE', t.m('SUBTRACT', ax, CANAL + .05)), .012, .03)), south), t.m('GREATER_THAN', r, 2.15))
    rim = t.m('MULTIPLY', t.m('SUBTRACT', 1.0, t.ss(t.m('ABSOLUTE', t.m('SUBTRACT', r, 2.2)), .012, .03)), main)
    nw = t.m('SUBTRACT', 1.0, water); road = t.m('MULTIPLY', t.m('SUBTRACT', 1.0, t.ss(d, .15, .18)), nw); edge = t.m('MULTIPLY', t.m('MULTIPLY', t.ss(d, .15, .165), t.m('SUBTRACT', 1.0, t.ss(d, .175, .195))), nw)
    time = t.n('ShaderNodeValue', label='Traffic'); n1 = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D'); ph = t.m('ADD', t.m('MULTIPLY', a, 80 / TAU), time.outputs[0])
    t.put(n1.inputs['Vector'], t.n('ShaderNodeCombineXYZ', ins={0: t.m('MODULO', t.m('ADD', t.m('FLOOR', ph), 800.0), 80.0), 1: t.m('FLOOR', r)}).outputs[0]); car = t.m('MULTIPLY', t.m('MULTIPLY', t.m('MULTIPLY', t.m('GREATER_THAN', n1.outputs['Value'], .45), t.m('LESS_THAN', t.m('FRACT', ph), .4)), t.m('LESS_THAN', d, .06)), nw)
    gn = t.n('ShaderNodeTexNoise', ins={'Vector': P, 'Scale': 1.1}); green = t.m('MAXIMUM', t.ss(t.n('ShaderNodeAttribute', attribute_name='d').outputs['Fac'], .925, .945), t.ss(gn.outputs[0], .56, .60))
    c1 = t.n('ShaderNodeMix', data_type='RGBA', ins={0: green, 6: (.085, .080, .095, 1), 7: (.022, .055, .030, 1)}); c2 = t.n('ShaderNodeMix', data_type='RGBA', ins={0: road, 6: c1.outputs[2], 7: (.010, .012, .018, 1)}); c3 = t.n('ShaderNodeMix', data_type='RGBA', ins={0: water, 6: c2.outputs[2], 7: (.004, .020, .032, 1)})
    st = t.n('ShaderNodeValue', label='Road light'); st.outputs[0].default_value = 1; pw = t.m('MULTIPLY', st.outputs[0], wave(t)); cy = t.m('MAXIMUM', quay, rim)
    col = t.n('ShaderNodeMix', data_type='RGBA', ins={0: cy, 6: (1, .56, .24, 1), 7: (.05, .62, 1, 1)}); em = t.m('MULTIPLY', t.m('ADD', t.m('ADD', t.m('MULTIPLY', edge, 1.5), t.m('MULTIPLY', road, .16)), t.m('ADD', t.m('MULTIPLY', car, 9.0), t.m('MULTIPLY', cy, 6.0))), pw)
    wt = t.n('ShaderNodeValue', label='Sea time'); wv = t.n('ShaderNodeTexNoise', noise_dimensions='4D', ins={'Vector': t.v('ADD', P, t.n('ShaderNodeCombineXYZ', ins={1: t.m('MULTIPLY', wt.outputs[0], .35)}).outputs[0]), 'W': t.m('MULTIPLY', wt.outputs[0], .5), 'Scale': 7.0, 'Detail': 2.0})
    bp = t.n('ShaderNodeBump', ins={'Strength': .22, 'Distance': .05, 'Height': t.m('MULTIPLY', wv.outputs[0], water)})
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': c3.outputs[2], 'Roughness': t.m('SUBTRACT', .55, t.m('MULTIPLY', water, .50)), 'Normal': bp.outputs[0], 'Emission Color': col.outputs[2], 'Emission Strength': em}); fog(t, b); return m

def mat_rock():  # strates, mousse en haut, veines d'énergie, hublots
    m, t = mat('Rock'); P = t.n('ShaderNodeAttribute', attribute_name='loc').outputs['Vector']; sep = t.n('ShaderNodeSeparateXYZ', ins={0: P}); z = sep.outputs[2]; N = t.n('ShaderNodeNewGeometry').outputs['Normal']; nz = t.n('ShaderNodeSeparateXYZ', ins={0: N}).outputs[2]
    n1 = t.n('ShaderNodeTexNoise', ins={'Vector': P, 'Scale': .9, 'Detail': 6.0}); n2 = t.n('ShaderNodeTexNoise', ins={'Vector': t.v('MULTIPLY', P, (1, 1, 2.2)), 'Scale': 4.5, 'Detail': 6.0, 'Roughness': .62})
    lay = t.m('SINE', t.m('MULTIPLY', t.m('ADD', z, t.m('MULTIPLY', n1.outputs[0], .9)), 15.0))
    c1 = t.n('ShaderNodeValToRGB', ins={0: t.m('ADD', t.m('MULTIPLY', n2.outputs[0], .75), t.m('MULTIPLY', lay, .10))}); e = c1.color_ramp; e.elements[0].position = .22; e.elements[0].color = (.075, .058, .080, 1); e.elements[1].position = .72; e.elements[1].color = (.46, .33, .31, 1); e.elements.new(.45).color = (.215, .150, .165, 1)
    moss = t.m('MULTIPLY', t.ss(t.m('ADD', nz, t.m('MULTIPLY', n2.outputs[0], .5)), .45, .75), t.ss(z, -4.0, -.4)); c2 = t.n('ShaderNodeMix', data_type='RGBA', ins={0: moss, 6: c1.outputs[0], 7: (.030, .070, .035, 1)})
    vo = t.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE', ins={'Vector': t.v('ADD', P, t.v('SCALE', n1.outputs[1], scale=1.4)), 'Scale': .62}); msk = t.m('MULTIPLY', t.ss(n1.outputs[0], .55, .64), t.m('SUBTRACT', 1.0, t.ss(z, -4.5, -1.6)))
    crack = t.m('ADD', t.m('MULTIPLY', t.m('SUBTRACT', 1.0, t.ss(vo.outputs[0], .004, .015)), 3.2), t.m('MULTIPLY', t.m('SUBTRACT', 1.0, t.ss(vo.outputs[0], .0, .14)), .12)); st = t.n('ShaderNodeValue', label='Road light'); st.outputs[0].default_value = 1
    bp = t.n('ShaderNodeBump', ins={'Strength': .75, 'Distance': .16, 'Height': t.m('ADD', n2.outputs[0], t.m('MULTIPLY', lay, .10))})
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': c2.outputs[2], 'Roughness': .82, 'Normal': bp.outputs[0], 'Emission Color': (.05, .60, 1, 1), 'Emission Strength': t.m('MULTIPLY', t.m('MULTIPLY', crack, msk), t.m('MULTIPLY', st.outputs[0], wave(t)))}); fog(t, b); return m

def mat_fall():  # cascade : filets d'eau qui tombent, dissous en bruine vers le bas
    m, t = mat('Waterfall'); uv = t.n('ShaderNodeSeparateXYZ', ins={0: t.n('ShaderNodeAttribute', attribute_name='fall').outputs['Vector']}); u, v, w = uv.outputs   # u : travers (0-1), v : longueur parcourue, w : part du chemin (0-1)
    tm = t.n('ShaderNodeValue', label='Sea time'); fv = t.m('SUBTRACT', v, t.m('MULTIPLY', tm.outputs[0], 3.0)); P = t.n('ShaderNodeAttribute', attribute_name='isl').outputs['Fac']
    a = t.n('ShaderNodeTexNoise', noise_dimensions='3D', ins={'Vector': t.n('ShaderNodeCombineXYZ', ins={0: t.m('MULTIPLY', u, 9.0), 1: t.m('MULTIPLY', fv, .55), 2: P}).outputs[0], 'Scale': 1.0, 'Detail': 4.0, 'Roughness': .6})
    b = t.n('ShaderNodeTexNoise', noise_dimensions='3D', ins={'Vector': t.n('ShaderNodeCombineXYZ', ins={0: t.m('MULTIPLY', u, 30.0), 1: t.m('MULTIPLY', fv, 1.1), 2: P}).outputs[0], 'Scale': 1.0, 'Detail': 2.0})
    s = t.m('ADD', t.m('MULTIPLY', a.outputs[0], .65), t.m('MULTIPLY', b.outputs[0], .35)); side = t.m('MULTIPLY', t.ss(u, 0.0, .16), t.m('SUBTRACT', 1.0, t.ss(u, .84, 1.0)))
    lo = t.m('ADD', .30, t.m('MULTIPLY', w, .22)); al = t.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); [t.put(al.inputs[i], q) for i, q in enumerate((s, lo, t.m('ADD', lo, .20), 0.0, 1.0))]
    A = t.m('MULTIPLY', t.m('MULTIPLY', al.outputs[0], side), t.m('MULTIPLY', t.m('SUBTRACT', 1.0, t.ss(w, .72, 1.0)), .92))
    d = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': (.72, .82, .92, 1), 'Roughness': .35, 'Emission Color': (.42, .62, .95, 1), 'Emission Strength': t.m('ADD', .06, t.m('MULTIPLY', t.ss(s, .40, .68), .42))}); fog(t, d, alpha=A)
    for q, x in (('blend_method', 'HASHED'), ('shadow_method', 'NONE'), ('surface_render_method', 'DITHERED')):
        try: setattr(m, q, x)
        except Exception: pass
    return m

def simple(name, col, rough=.6, metal=0., emit=None):
    m, t = mat(name); b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': (*col, 1), 'Roughness': rough, 'Metallic': metal, **({'Emission Color': (*emit[:3], 1), 'Emission Strength': emit[3]} if emit else {})})
    if name == 'Trees': n = t.n('ShaderNodeTexNoise', ins={'Vector': t.n('ShaderNodeNewGeometry').outputs['Position'], 'Scale': 9.0}); r = t.n('ShaderNodeMix', data_type='RGBA', ins={0: n.outputs[0], 6: (.020, .062, .034, 1), 7: (.115, .190, .060, 1)}); t.put(b.inputs['Base Color'], r.outputs[2])
    fog(t, b); return m
CLAY = {**city.CLAY, 'Rock': (.23, .19, .42), 'Waterfall': (.45, .72, .95), 'Trees': (.15, .25, .36), 'Metal': (.62, .68, .88), 'Core': (.15, .75, 1), 'Streets': (.13, .17, .34), 'Ocean': (.015, .07, .17), 'Tower': (.50, .57, .82), 'Trim': (.62, .68, .88)}
def materials():
    if 'Tower' in D.materials: return D.materials
    city.mat_trim(); mat_tower(); city.mat_neon('Neon', (.05, .62, 1, 1), 5); city.mat_neon('Core', (.06, .52, 1, 1), 1.9); city.mat_neon('Tail lights', (1, .22, .05, 1), 7); mat_ground(); city.mat_hull(); city.mat_ocean(); city.mat_bridge(); mat_rock(); mat_fall()
    simple('Trees', (.03, .07, .03), .9); simple('Glass', (.01, .02, .04), .08); simple('Shuttle hull', (.035, .045, .075), .38, .85); simple('Shuttle canopy', (.01, .012, .02), .25, 0, (1, .55, .22, 1.6)); simple('Metal', (.62, .64, .70), .34, .35)
    for n, k in (('Trim', 'Windows'), ('Bridge', 'Road light'), ('Hull', 'Road light')): add_wave(D.materials[n], k)
    for n in ('Neon', 'Core', 'Tail lights'):
        nt = D.materials[n].node_tree; e = nt.nodes['Neon']; t = T(nt); v = t.n('ShaderNodeValue', label='Glow'); v.outputs[0].default_value = e.inputs['Strength'].default_value; t.put(e.inputs['Strength'], t.m('MULTIPLY', v.outputs[0], wave(t)))
    for n, c in CLAY.items(): D.materials[n].diffuse_color = (*c, 1)
    for m in D.materials:
        if m.use_nodes and 'Haze' in m.node_tree.nodes: m.node_tree.nodes['Haze'].outputs[0].default_value = 1
    o = D.materials['Ocean'].node_tree; b = next(n for n in o.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (.006, .030, .115, 1); t = T(o)
    cd = t.n('ShaderNodeCameraData'); t.put(b.inputs['Roughness'], t.m('ADD', .07, t.m('MULTIPLY', t.ss(cd.outputs['View Distance'], 30.0, 500.0), .16))); return D.materials

# ───────── modèles d'immeubles : pied en z = 0, hauteur 1 ; indices de matière : 0 façade, 1 liseré, 2 métal, 3 arbres ─────────
def loft(bm, zs, fn, mi=0, cap=True):
    rings = [[bm.verts.new((x, y, z)) for x, y in fn(z)] for z in zs]
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)): bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i])).material_index = mi
    if cap: bm.faces.new(rings[-1]).material_index = 2
def rr(w, d, a=0., n=4, p=5.): # rectangle arrondi (superellipse) tourné de a
    o = []
    for i in range(n * 4):
        q = TAU * (i + .5) / (n * 4); c, s = math.cos(q), math.sin(q); x = w * abs(c) ** (2 / p) * (1 if c > 0 else -1); y = d * abs(s) ** (2 / p) * (1 if s > 0 else -1); o.append((x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)))
    return o
lin = lambda a, b, n: [a + (b - a) * i / n for i in range(n + 1)]
def fins(bm, n, r, z0, z1, w=.018, l=.05, taper=1., mi=2, rot=0):
    for i in range(n):
        a = rot + TAU * i / n; c, s = math.cos(a), math.sin(a); vs = []
        for z, k in ((z0, 1), (z1, taper)):
            for x, y in ((r * k - l, -w), (r * k + l, -w), (r * k + l, w), (r * k - l, w)): vs.append(bm.verts.new((x * c - y * s, x * s + y * c, z)))
        for q in range(4): bm.faces.new((vs[q], vs[(q + 1) % 4], vs[4 + (q + 1) % 4], vs[4 + q])).material_index = mi
        bm.faces.new(vs[4:]).material_index = mi
def low_kit():
    P4 = lambda b, r, z0, z1, mi=0, **k: prism(b, 4, r, r, z0, z1, Q, mi=mi, **k)
    def a(b): P4(b, .66, 0, .62); P4(b, .67, .62, .66, 1); P4(b, .46, .66, 1); P4(b, .16, 1, 1.12, 2, ox=.12, oy=.1)
    def c(b): prism(b, 20, .56, .56, 0, .55); prism(b, 20, .58, .58, .55, .60, mi=1); [prism(b, 20, .54 * math.cos(k * .3), .54 * math.cos((k + 1) * .3), .60 + .4 * math.sin(k * .3), .60 + .4 * math.sin((k + 1) * .3), mi=2) for k in range(5)]; [setattr(q, 'smooth', True) for q in b.faces if q.material_index == 2 and q.calc_center_median().z > .6]
    def d(b): P4(b, .7, 0, .8, sx=.36, ox=-.32); P4(b, .7, 0, 1, sx=.36, ox=.32); P4(b, .5, 0, .5, sy=.5, oy=-.3); P4(b, .22, .8, .95, 2, ox=-.3)
    def e(b):
        for k in range(4): P4(b, .72 - .14 * k, k * .25, k * .25 + .22); P4(b, .74 - .14 * k, k * .25 + .22, k * .25 + .25, 3)
    def f(b): prism(b, 6, .6, .54, 0, .82); prism(b, 6, .56, .56, .82, .86, mi=1); prism(b, 6, .34, .3, .86, 1, mi=2)
    def g(b): [P4(b, r, 0, h, ox=x, oy=y) for r, h, x, y in ((.33, 1, -.26, .24), (.36, .7, .26, .22), (.30, .84, .24, -.27), (.34, .55, -.24, -.24))]; P4(b, .72, 0, .16, 2)
    return [a, c, d, e, f, g]
def tall_kit():
    def a(b):  # art déco à redents et nervures
        for z0, z1, r in ((0, .42, .52), (.42, .68, .42), (.68, .86, .31), (.86, .95, .20)): loft(b, (z0, z1), lambda z: rr(r, r, 0, 2, 9)); prism(b, 4, r * 1.36, r * 1.36, z1 - .006, z1, Q, mi=1)
        fins(b, 4, .50, 0, .74, .05, .06); prism(b, 4, .05, .01, .95, 1.13, mi=1)
    def c(b): loft(b, lin(0, 1, 26), lambda z: rr(.46 - .16 * z, .46 - .16 * z, z * 1.9, 3, 4)); prism(b, 12, .33, .33, 1, 1.01, mi=1)
    def d(b):  # voile courbe
        loft(b, lin(0, 1, 22), lambda z: rr(.56 * math.sqrt(max(.02, 1 - (z * .96) ** 2.6)), .24 + .05 * math.sin(z * 3), .35, 4, 3)); fins(b, 1, .0, .2, 1.1, .012, .05, mi=1, rot=.35)
    def e(b):  # jumelles et passerelles
        for s in (-1, 1): loft(b, lin(0, .86 + .14 * (s > 0), 8), lambda z: [(x + s * .34, y) for x, y in rr(.21, .36 - .06 * z, 0, 3, 6)]); prism(b, 4, .12, .02, .86 + .14 * (s > 0), .95 + .16 * (s > 0), ox=s * .34, mi=2)
        for z in (.30, .55, .76): prism(b, 4, .30, .30, z, z + .025, Q, mi=1 if z == .55 else 2, sy=.4)
    def f(b):  # blocs décalés
        z = 0; r = random.Random(7)
        for k in range(6): h = .19 - .012 * k; x, y = r.uniform(-.10, .10), r.uniform(-.10, .10); w = .46 - .035 * k; loft(b, (z, z + h * .94), lambda q: [(u + x, v + y) for u, v in rr(w, w * .92, 0, 1, 12)]); prism(b, 4, w * .8, w * .8, z + h * .94, z + h, Q, ox=x, oy=y, mi=1 if k % 2 else 2); z += h
    def g(b): prism(b, 10, .44, .36, 0, .93); fins(b, 10, .47, 0, 1.02, .016, .05, .80); prism(b, 10, .30, .12, .93, 1.0, mi=2); prism(b, 10, .40, .40, .60, .606, mi=1)
    def h(b):  # aiguille à anneaux
        loft(b, lin(0, 1, 14), lambda z: rr(.13 + .32 * (1 - z) ** 2.2, .13 + .32 * (1 - z) ** 2.2, 0, 3, 2)); [prism(b, 24, .30 - .08 * k, .30 - .08 * k, .66 + .12 * k, .675 + .12 * k, mi=1) for k in range(3)]; prism(b, 5, .03, .004, 1, 1.2, mi=1)
    def i(b):  # lame fendue, cœur lumineux
        for s in (-1, 1): loft(b, lin(0, 1 if s > 0 else .9, 16), lambda z: [(x + s * (.24 - .05 * z), y) for x, y in rr(.19 - .07 * z, .44 - .16 * z, 0, 3, 3)])
        prism(b, 4, .05, .05, 0, .86, Q, mi=1)
    return [a, c, d, e, f, g, h, i]

def hero(bm):  # la flèche : deux lames qui s'enroulent autour d'un cœur de lumière, dans deux anneaux
    H = 13.6
    for s in (0, math.pi):
        def blade(z, s=s):
            k = z / H; rad = .62 * (1 - k) ** .9 + .10; w = .50 * (1 - k) ** .75 + .05; a = s + k * 3.4; c, q = math.cos(a), math.sin(a)
            return [((rad + x) * c - y * q, (rad + x) * q + y * c) for x, y in rr(w * .42, w, 0, 4, 3)]
        loft(bm, lin(0, H if s == 0 else H * .93, 54), blade)
    prism(bm, 16, .085, .03, 0, H * .88, mi=1, steps=8); prism(bm, 24, 1.55, 1.42, 0, .22, mi=2); prism(bm, 24, 1.43, 1.43, .22, .25, mi=1); prism(bm, 16, 1.2, 1.05, .25, .55)
    def ring(z, r, w, h, tilt, spokes):  # anneau de métal à section arrondie, filet de lumière dessous et à l'intérieur, segments, rayons
        n = 120; M = Matrix.Rotation(tilt, 3, 'X'); O = Vector((0, 0, z)); at = lambda a, q, dz: bm.verts.new(M @ Vector((q * math.cos(a), q * math.sin(a), dz)) + O)
        S = [(-1, -.35), (-.55, -1), (-.22, -1), (.22, -1), (.55, -1), (1, -.35), (1, .35), (.55, 1), (-.55, 1), (-1, .35), (-1, .12), (-1, -.12)]; V = [[at(TAU * j / n, r + w * x * (1.18 if j % 15 < 2 else 1), h * y * (1.3 if j % 15 < 2 else 1)) for x, y in S] for j in range(n)]
        for j in range(n):
            for i in range(12): f = bm.faces.new((V[j][i], V[(j + 1) % n][i], V[(j + 1) % n][(i + 1) % 12], V[j][(i + 1) % 12])); f.material_index = 1 if i in (2, 10) and j % 15 > 1 else 2; f.smooth = False
        for k in range(spokes):
            a = TAU * k / spokes + .3; L = r - .25; X = Matrix.Translation((0, 0, z)) @ M.to_4x4() @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((.25 + L / 2, 0, 0)) @ Matrix.Diagonal((L, .022, .03, 1)); f = bmesh.ops.create_cube(bm, size=1, matrix=X); [setattr(q, 'material_index', 2) for v in f['verts'] for q in v.link_faces]
    ring(8.6, 1.75, .060, .042, .16, 6); ring(10.4, 1.15, .045, .032, -.12, 5)

# ───────── l'île : une montagne à l'envers ─────────
def fb(x, y, z, o=4, ridge=False):
    s, a = 0., .5
    for _ in range(o): n = noise.noise(Vector((x, y, z))); s += a * ((1 - abs(n) * 2) if ridge else n); x, y, z = x * 2.03 + 3.1, y * 2.03 - 1.7, z * 2.03 + .9; a *= .5
    return s
PEAKS = [(0.4, -.6, 8.2, 2.5), (-3.9, 1.6, 4.6, 1.7), (3.8, 2.4, 5.2, 1.6), (2.2, -4.0, 4.4, 1.5), (-2.6, -4.3, 3.6, 1.4), (-1.5, 4.6, 4.4, 1.5), (6.2, -1.3, 2.4, 1.2), (-6.4, -1.4, 2.3, 1.1)]
FALLS = [(-90, 1.24, .97), (-128, .55, .62), (-48, .7, .66), (-8, .5, .6), (172, .6, .62), (95, .8, .7)]   # angle°, largeur, part de la hauteur jusqu'à la mer
def rock_mesh(bm, levels=5):
    n, m = 300, 96; rings = []
    for j in range(m + 1):
        ring = []; e = j / m; rho = R * (1 - e ** 1.35) if j else R
        for i in range(n):
            a = TAU * i / n; c, s = math.cos(a), math.sin(a)
            if j == 0: ring.append(bm.verts.new((R * c, R * s, 0))); continue
            q = max(rho, .02); x, y = q * c, q * s; edge = 1 - q / R
            dep = 1.15 * min(1, (edge / .035)) ** .7 + 4.3 * edge ** .85 + sum(h * math.exp(-((x - px) ** 2 + (y - py) ** 2) / (w * w * 1.1)) for px, py, h, w in PEAKS)
            r1 = fb(x * .42, y * .42, 1.3, 5, True); dep *= .74 + .55 * r1; dep += .55 * fb(x * 1.5, y * 1.5, 7.7, 4) * min(1, edge * 14)
            st = .62; k = dep / st; f = k - math.floor(k); dep = dep * .5 + .5 * st * (math.floor(k) + min(1, max(0, (f - .35) / .3)) ** 1.0)   # strates
            bulge = .42 * math.exp(-((edge - .02) / .03) ** 2) * (1 + fb(c * 5, s * 5, 2.2, 3)) + .5 * fb(x * .8, y * .8, dep * .8, 3) * min(1, edge * 10)
            ring.append(bm.verts.new((x + c * bulge, y + s * bulge, -max(.02, dep) * min(1, levels / 5 + .2 * (edge < .1)))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(n): f = bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n])); f.smooth = False
    # quartiers en terrasses creusés dans la falaise : deux étages de fenêtres par niveau, une dalle au-dessus, l'ensemble suit le relief de la roche
    rnd = random.Random(4); CH = .092; rad_at = lambda a, z: max((math.hypot(v.co.x, v.co.y) for q in rings[1:40] for v in (q[int(round(a / TAU * n)) % n],) if abs(v.co.z - z) < .16), default=R - .3)
    free = lambda a: all(abs((math.degrees(a) - f + 180) % 360 - 180) > math.degrees(w / 2 / R) + 2.5 for f, w, _ in FALLS)
    for k in range(44):
        a0 = TAU * (k + rnd.uniform(-.3, .3)) / 44; half = math.radians(rnd.choice((1.6, 2.4, 3.4, 5.2, 6.4))); top = rnd.choice((2, 4, 5, 7, 9)); shift = 0
        for l in range(rnd.choice((1, 2, 3, 4, 6))):
            z1 = -CH * (top + 3 * l); z0 = z1 - 2 * CH; h = half * rnd.uniform(.40, 1.0); shift += rnd.uniform(-.55, .55) * half; m2 = max(2, int(h * 2 / math.radians(1.6))); A = [a0 + shift - h + 2 * h * i / m2 for i in range(m2 + 1)]
            if not all(free(a) for a in A): continue
            rr = [rad_at(a, (z0 + z1) / 2) for a in A]; rr = [sorted(rr[max(0, i - 2):i + 3])[len(rr[max(0, i - 2):i + 3]) // 2] + .07 for i in range(len(rr))]
            def band(za, zb, out, mi):   # un arc plein : mur, dessus, dessous, extrémités
                P = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in ((q - .8, za), (q + out, za), (q + out, zb), (q - .8, zb))] for a, q in zip(A, rr)]
                for p, q in zip(P, P[1:]):
                    for i in range(4): f = bm.faces.new((p[i], q[i], q[(i + 1) % 4], p[(i + 1) % 4])); f.material_index = mi if i == 1 else 1
                for p in (P[0][::-1], P[-1]): bm.faces.new(p).material_index = mi
            band(z0, z1, 0, 3); band(z1, z1 + .028, .075, 1); band(z0 - .028, z0, .045, 1)
def falls_mesh():
    vs, fs, at = [], [], []
    for ang, w, part in FALLS:
        a = math.radians(ang); c, s = math.cos(a), math.sin(a); n, m = 60, 14; L0 = len(vs); drop = 10.9 * part
        for i in range(n + 1):
            k = i / n; run = .75 * k ** .5 if k else 0; z = .015 - drop * max(0, (k - .04) / .96) ** 1.25; rad = R - .35 + 1.0 * min(1, k / .10) + run * .55
            for j in range(m + 1): u = j / m; x = (u - .5) * w * (1 - .18 * k + .7 * k * k); vs.append((rad * c - x * s, rad * s + x * c, z + .0)); at.append((u, k * drop * 1.0, k))
        for i in range(n):
            for j in range(m): q = L0 + i * (m + 1) + j; fs.append((q, q + 1, q + m + 2, q + m + 1))
    me = D.meshes.new('Waterfalls'); me.from_pydata(vs, [], fs); A = me.attributes.new('fall', 'FLOAT_VECTOR', 'POINT'); A.data.foreach_set('vector', [q for v in at for q in v]); return me

# ───────── les îles : mêmes nœuds que le prototype, avec une orientation propre pour chaque rocher ─────────
def islands():
    g, s, gi = group('Islands', [('Ground', 'Geometry'), ('Hull', 'Geometry'), ('Islands', 'Int'), ('Rise', 'Float')], [('Ground', 'Geometry'), ('Hull', 'Geometry')])
    ln = s.n('GeometryNodeMeshLine', ins={'Count': gi.outputs['Islands'], 'Offset': (0, 0, 0)}); i = s.n('GeometryNodeInputIndex'); pos, size = island_place(s, i, gi.outputs['Rise'])
    pts = store(s, store(s, s.n('GeometryNodeSetPosition', ins={'Geometry': ln.outputs[0], 'Position': pos}).outputs[0], 'isl', i, 'FLOAT'), 'size', size, 'FLOAT'); go = s.n('NodeGroupOutput', 1500, 0)
    for k in (0, 1):
        loc = store(s, gi.outputs[k], 'loc', s.n('GeometryNodeInputPosition').outputs[0]); io = s.n('GeometryNodeInstanceOnPoints', ins={'Points': pts, 'Instance': loc}); r = s.n('GeometryNodeRealizeInstances', ins={0: io.outputs[0]}); L = named(s, 'loc'); n, z = named(s, 'isl', 'FLOAT'), named(s, 'size', 'FLOAT'); L0 = L
        if k: vr = s.n('ShaderNodeVectorRotate', rotation_type='Z_AXIS', ins={'Vector': L, 'Angle': s.m('MULTIPLY', n, 2.13)}); L = vr.outputs[0]
        sp = s.n('ShaderNodeSeparateXYZ', ins={0: L}); ang = s.m('ARCTAN2', sp.outputs[1], sp.outputs[0]); far = s.m('GREATER_THAN', n, .5); lob = s.m('ADD', 2.0, s.m('FLOOR', s.m('MULTIPLY', frac(s, n, .59, .1), 4.0)))
        w = s.m('MULTIPLY', s.m('SINE', s.m('ADD', s.m('MULTIPLY', ang, lob), s.m('MULTIPLY', n, 2.4))), s.m('MULTIPLY', far, s.m('ADD', .10, s.m('MULTIPLY', frac(s, n, .31), .14)))); w = s.m('ADD', s.m('ADD', 1.0, w), s.m('ADD', s.m('MULTIPLY', s.m('SINE', s.m('ADD', s.m('MULTIPLY', ang, 3.0), .6)), .045), s.m('MULTIPLY', s.m('SINE', s.m('ADD', s.m('MULTIPLY', ang, 7.0), 2.0)), .018)))
        q = s.m('MULTIPLY', z, w); deep = s.m('MULTIPLY', z, s.m('ADD', .92, s.m('MULTIPLY', s.m('MULTIPLY', far, frac(s, n, .47, .33)), .75))); off = s.v('MULTIPLY', L, s.n('ShaderNodeCombineXYZ', ins={0: q, 1: q, 2: deep}).outputs[0])
        rad = s.m('DIVIDE', s.v('LENGTH', s.v('MULTIPLY', L, (1, 1, 0))), R); base = s.v('SUBTRACT', s.n('GeometryNodeInputPosition').outputs[0], L0)
        x = s.n('GeometryNodeSetPosition', ins={'Geometry': store(s, r.outputs[0], 'd', rad, 'FLOAT'), 'Position': s.v('ADD', base, off)}).outputs[0]; s.put(go.inputs[k], store(s, x, 'loc', s.v('SCALE', L, scale=z)))
    return g
city.islands = islands

CORES = [(5.0, 2.6, 1.9, 1.5), (-5.2, 1.0, 1.8, 1.25), (3.2, -4.6, 1.3, .8), (-3.6, -5.2, 1.2, .7)]   # quartiers d'affaires secondaires : x, y, rayon, hauteur ajoutée
def is_tall(s):  # gratte-ciel ou immeuble bas : le hasard tiré au centre, rarement au bord
    rv = s.n('FunctionNodeRandomValue', data_type='FLOAT', ins={'Seed': 21}); x = next(o for o in rv.outputs if o.enabled); d = named(s, 'd', 'FLOAT'); return s.m('LESS_THAN', x, s.m('ADD', s.m('SUBTRACT', 1.0, s.ss(d, .10, .72)), s.m('ADD', .10, cores(s)), clamp=True))
def cores(s):
    sp = s.n('ShaderNodeSeparateXYZ', ins={0: named(s, 'loc')}); o = None
    for x, y, r, h in CORES:
        a, b = s.m('SUBTRACT', sp.outputs[0], x), s.m('SUBTRACT', sp.outputs[1], y); g = s.m('MULTIPLY', s.m('POWER', 2.718, s.m('DIVIDE', s.m('ADD', s.m('MULTIPLY', a, a), s.m('MULTIPLY', b, b)), -r * r)), h); o = g if o is None else s.m('ADD', o, g)
    return s.m('MULTIPLY', o, s.m('LESS_THAN', named(s, 'isl', 'FLOAT'), .5))
NLOW, NTALL = 6, 8
def city_nodes():
    ng, W = city.city_nodes(); t = T(ng); W['hull'].label = 'Rock'
    st, s, _ = group('Street Map 2', [], [('Buildable', 'Float'), ('Gardens', 'Float')]); sp = s.n('ShaderNodeSeparateXYZ', ins={0: named(s, 'loc')}); r, a, d, av = city.road_dist(s, None, sp); far = s.m('GREATER_THAN', named(s, 'isl', 'FLOAT'), .5)
    dd = named(s, 'd', 'FLOAT'); up = s.m('GREATER_THAN', s.n('ShaderNodeSeparateXYZ', ins={0: s.n('GeometryNodeInputNormal').outputs[0]}).outputs[2], .8)
    canal = s.m('MULTIPLY', s.m('MULTIPLY', s.m('LESS_THAN', s.m('ABSOLUTE', sp.outputs[0]), CANAL + .42), s.m('LESS_THAN', sp.outputs[1], 0.0)), s.m('SUBTRACT', 1.0, far)); dry = s.m('SUBTRACT', 1.0, canal); out = s.m('GREATER_THAN', s.m('ADD', r, s.m('MULTIPLY', far, 9.0)), 3.6)
    ok = s.m('MULTIPLY', s.m('MULTIPLY', s.m('GREATER_THAN', d, .40), dry), s.m('MULTIPLY', out, s.m('LESS_THAN', dd, .90)))
    bank = s.m('MULTIPLY', s.m('MULTIPLY', canal, s.m('GREATER_THAN', s.m('ABSOLUTE', sp.outputs[0]), CANAL + .14)), s.m('GREATER_THAN', r, 2.4)); edge = s.m('GREATER_THAN', dd, .925); gn = s.n('ShaderNodeTexNoise', ins={'Vector': named(s, 'loc'), 'Scale': 1.1}); park = s.m('MULTIPLY', s.m('MULTIPLY', s.m('GREATER_THAN', gn.outputs[0], .57), s.m('GREATER_THAN', d, .24)), s.m('MULTIPLY', dry, out))
    s.n('NodeGroupOutput', 900, 0, ins={0: ok, 1: s.m('MAXIMUM', s.m('MULTIPLY', bank, .9), s.m('MAXIMUM', s.m('MULTIPLY', s.m('MULTIPLY', edge, s.m('LESS_THAN', dd, .985)), s.m('MAXIMUM', far, s.m('GREATER_THAN', s.m('ABSOLUTE', sp.outputs[0]), CANAL + .1))), s.m('MULTIPLY', park, .55)))})
    W['map'].node_tree = st; W['map'].label = 'Street Map'; ng.links.new(W['map'].outputs[0], W['dist'].inputs['Density Factor'])
    he, s, gi = group('Height 2', [('Height', 'Float')], [('Scale', 'Vector')]); k = is_tall(s); h = s.m('ADD', s.m('MULTIPLY', gi.outputs[0], s.m('ADD', .34, s.m('MULTIPLY', k, .66))), s.m('MULTIPLY', s.m('MULTIPLY', cores(s), k), s.m('MULTIPLY', gi.outputs[0], .92)))
    s.n('NodeGroupOutput', 900, 0, ins={0: s.n('ShaderNodeCombineXYZ', ins={0: 1.0, 1: 1.0, 2: s.m('MULTIPLY', h, s.m('POWER', named(s, 'size', 'FLOAT'), .7))}).outputs[0]}); W['hei'].node_tree = he; ng.links.new(W['curve'].outputs[0], W['hei'].inputs[0]); ng.links.new(W['hei'].outputs[0], W['scale'].inputs[0]); W['hei'].label = 'Height'
    di, s, _ = group('District', [], [('Index', 'Int')]); k = is_tall(s); rv = s.n('FunctionNodeRandomValue', data_type='FLOAT', ins={'Seed': 33}); x = next(o for o in rv.outputs if o.enabled)
    s.n('NodeGroupOutput', 900, 0, ins={0: s.m('FLOOR', s.m('ADD', s.m('MULTIPLY', s.m('SUBTRACT', 1.0, k), s.m('MULTIPLY', x, NLOW - .001)), s.m('MULTIPLY', k, s.m('ADD', float(NLOW), s.m('MULTIPLY', x, NTALL - .001)))))})
    W['district'] = t.n('GeometryNodeGroup', -1060, -250, 'District', node_tree=di); W['district'].width = 200; ng.links.new(W['district'].outputs[0], W['iop'].inputs['Instance Index'])
    # jardins : un deuxième semis, sur le même terrain
    W['trees'] = t.n('GeometryNodeDistributePointsOnFaces', 160, -420, 'Plant', distribute_method='POISSON', ins={'Distance Min': .10, 'Density Max': 95.0, 'Seed': 2}); W['treekit'] = t.n('GeometryNodeCollectionInfo', 160, -760, 'Tree Kit', ins={'Separate Children': True, 'Reset Children': True})
    rv = t.n('FunctionNodeRandomValue', 160, -960, 'Tree size', data_type='FLOAT', ins={'Seed': 4}); lo, hi = [i for i in rv.inputs if i.enabled][:2]; lo.default_value, hi.default_value = .55, 1.25; W['gard'] = t.n('GeometryNodeInstanceOnPoints', 420, -420, 'Gardens', ins={'Pick Instance': True}); ng.links.new(next(o for o in rv.outputs if o.enabled), W['gard'].inputs['Scale'])
    ng.links.new(W['isl'].outputs[0], W['trees'].inputs['Mesh']); ng.links.new(W['map'].outputs[1], W['trees'].inputs['Density Factor']); ng.links.new(W['trees'].outputs['Points'], W['gard'].inputs['Points']); ng.links.new(W['treekit'].outputs[0], W['gard'].inputs['Instance']); ng.links.new(W['gard'].outputs[0], W['join'].inputs[0])
    # cascades : posées avec le rocher de chaque île
    W['falls'] = t.n('GeometryNodeObjectInfo', -1600, 0, 'Waterfalls'); j = t.n('GeometryNodeJoinGeometry', -1400, -60); ng.links.new(W['hull'].outputs['Geometry'], j.inputs[0]); ng.links.new(W['falls'].outputs['Geometry'], j.inputs[0]); ng.links.new(j.outputs[0], W['isl'].inputs[1]); W['hull'].location = (-1600, 160)
    for q in ('trees', 'treekit', 'gard', 'falls'): W[q].width = 200
    return ng, W

# ───────── les fonctions appelées par make_world.py ─────────
def ocean(depth=-11):
    materials(); o = city.ocean(depth); o.scale = (30, 30, 1); return o   # assez grand pour toucher le vrai horizon
def rock_island(radius=10, waterfalls=6):
    M = materials(); o = mesh_obj('City', city.lot, [M['Streets']], bpy.context.scene.collection); o.scale = (radius / R,) * 3
    k = mesh_obj('Rock', rock_mesh, [M['Rock'], M['Metal'], M['Neon'], M['Tower']], coll('Parts')); w = link(D.objects.new('Waterfalls', falls_mesh()), coll('Parts')); w.data.materials.append(M['Waterfall']); return o
def spire(height=13.6):
    M = materials(); o = mesh_obj('Spire', hero, [M['Tower'], M['Core'], M['Metal']], coll('Parts')); o.scale.z = height / 13.6; return o
def tower_kit():
    M = materials(); kit = coll('Tower Kit')
    for i, f in enumerate(low_kit() + tall_kit()): mesh_obj(f'{"House" if i < NLOW else "Tower"} {i + 1:02d}', f, [M['Tower'], M['Trim'], M['Metal'], M['Trees']], kit)
    def tree(n):
        def f(bm):
            r = random.Random(n)
            for k in range(3 if n < 3 else 1):
                z = .07 + .035 * k if n < 3 else .10; v = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)['verts']; s = r.uniform(.034, .052) if n < 3 else .034
                for q in v: [setattr(f_, 'smooth', True) for f_ in q.link_faces]; q.co = Vector((q.co.x * s + r.uniform(-.004, .004) + (.026 * math.cos(k * 2.1) if n < 3 else 0), q.co.y * s + (.026 * math.sin(k * 2.1) if n < 3 else 0), q.co.z * s * (1 if n < 3 else 2.3) + z))
        return f
    tk = coll('Tree Kit'); [mesh_obj(f'Tree {n}', tree(n), [M['Trees']], tk) for n in range(4)]; return kit
SKYLINE = [(0, 1.0), (.24, .92), (.36, .62), (.52, .33), (.75, .20), (1, .11)]; HMAX = 7.6
def geometry_nodes(name='City', islands=9):
    M = materials()
    if 'Tower Kit' not in D.collections: tower_kit()
    ng, W = city_nodes(); W['base'].transform_space = 'RELATIVE'; W['coll'].inputs[0].default_value = D.collections['Tower Kit']; W['treekit'].inputs[0].default_value = D.collections['Tree Kit']; W['base'].inputs[0].default_value = D.objects['Spire']; W['hull'].inputs[0].default_value = D.objects['Rock']; W['falls'].inputs[0].default_value = D.objects['Waterfalls']
    W['dist'].inputs['Distance Min'].default_value = .36; W['dist'].inputs['Density Max'].default_value = 60; isl = D.objects['City']; md = isl.modifiers.new(name, 'NODES'); md.node_group = ng; city.skyline(W['curve'], SKYLINE)
    lo, hi = [i for i in W['rand'].inputs if i.enabled][:2]; lo.default_value = (.40, .40, .50 * HMAX); hi.default_value = (.70, .70, 1.12 * HMAX)
    for g in ('isl', 'br'): W[g].inputs['Islands'].default_value = islands
    traffic(M); far_world(M)
    for c in ('Tower Kit', 'Tree Kit', 'Parts', 'Far Kit'): bpy.context.view_layer.layer_collection.children[c].exclude = True
    return isl
FAR = [(-88, 250, 26, 2.3, .4), (120, 330, 58, 3.4, 2.0), (-210, 560, 92, 5.2, 3.6), (40, 640, 40, 3.8, 5.0), (300, 720, 70, 5.5, 1.2), (-30, 210, 62, 1.4, 4.4), (75, 190, 14, 1.1, .9)]
def hull_pod(bm, M, s=1., n=8):  # navette : fuselage effilé, ailes épaisses, filets lumineux, tuyères ; 0 coque, 1 lumière, 2 verre
    def ring(x, w, h, up=0): return [bm.verts.new(M @ Vector((s * w * math.cos(TAU * i / n), s * x, s * (up + h * math.sin(TAU * i / n) * (.62 if math.sin(TAU * i / n) < 0 else 1))))) for i in range(n)]
    P = [(-1.0, .12, .09), (-.96, .15, .11), (-.72, .22, .15), (-.35, .27, .18), (.05, .27, .18), (.42, .20, .13), (.75, .11, .075), (.96, .035, .03), (1.02, .008, .008)]; V = [ring(*p) for p in P]
    for k, (a, b) in enumerate(zip(V, V[1:])):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])); f.material_index = 0; f.smooth = True
            if n > 8 and k in (4, 5) and 2 <= i < n // 2 - 2: f.material_index = 2
    bm.faces.new(V[0]).material_index = 1; bm.faces.new(V[-1])
    for sx in (-1, 1):
        W = [(.22, .22, .0), (.86, -.70, .05), (.90, -.98, .05), (.20, -.78, .0)]; top = [bm.verts.new(M @ Vector((s * x * sx, s * y, s * (z + t)))) for t, k in ((.022, 1), (-.022, 1)) for x, y, z in W]
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)): bm.faces.new([top[i] for i in q]).material_index = 0
        def box(x, y, z, a, b, c, mi):
            f = bmesh.ops.create_cube(bm, size=1, matrix=M @ Matrix.Translation((s * x * sx, s * y, s * z)) @ Matrix.Diagonal((s * a, s * b, s * c, 1)))
            for v in f['verts']:
                for q in v.link_faces: q.material_index = mi
        box(.88, -.86, .05, .06, .44, .07, 0); box(.88, -1.085, .05, .045, .02, .05, 1)
        if n > 8: box(.262, -.22, .03, .03, .62, .016, 1); box(.12, -1.0, .0, .07, .05, .07, 1)
def traffic(M):  # files de navettes sur des anneaux inclinés
    c = coll('Traffic'); rnd = random.Random(4)
    for k, (r, z, tilt, n, sp) in enumerate(((3.9, 6.6, .10, 22, 1), (6.6, 4.4, -.07, 34, -1), (12.6, 1.6, .05, 46, 1), (15.0, 4.8, -.10, 38, -1))):
        def f(bm):
            for i in range(n): a = TAU * (i + rnd.random() * .7) / n; hull_pod(bm, Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r + rnd.uniform(-.10, .10), 0, rnd.uniform(-.08, .08))) @ Matrix.Rotation(0 if sp > 0 else math.pi, 4, 'Z'), rnd.uniform(.055, .085))
        o = mesh_obj(f'Sky lane {k + 1}', f, [M['Metal'], M['Tail lights' if k % 2 else 'Neon'], M['Glass']], c); o.location.z = z; o.rotation_mode = 'ZYX'; o.rotation_euler = (tilt, tilt * .6, 0); o['speed'] = sp * .85 / r
def far_world(M):  # d'autres villes, au loin dans la brume : le même rocher, d'autres tours
    kit = coll('Far Kit'); rnd = random.Random(3); link(D.objects.new('Far rock', D.objects['Rock'].data), kit); link(D.objects.new('Far falls', D.objects['Waterfalls'].data), kit); top = mesh_obj('Far top', lambda b: prism(b, 64, R, R, -.3, .01), [M['Metal']], kit)
    T_ = [o for o in D.collections['Tower Kit'].objects]; sp = link(D.objects.new('Far spire', D.objects['Spire'].data), kit); sp.scale = (1.8, 1.8, 1.25)
    for k in range(150):
        r = 9.0 * rnd.random() ** .6; a = rnd.uniform(0, TAU); o = link(D.objects.new(f'Far tower {k}', rnd.choice(T_[NLOW:] if r < 6 else T_).data), kit); h = (1.2 + 7.5 * math.exp(-(r / 3.6) ** 2)) * rnd.uniform(.5, 1.25); o.location = (r * math.cos(a), r * math.sin(a), 0); w = rnd.uniform(.7, 1.25); o.scale = (w, w, h); o.rotation_euler.z = rnd.uniform(0, 6)
    c = coll('Far World')
    for k, (x, y, z, s, a) in enumerate(FAR): e = D.objects.new(f'Far city {k + 1}', None); e.instance_type = 'COLLECTION'; e.instance_collection = kit; e.location = (x, y, z); e.scale = (s, s, s); e.rotation_euler.z = a; link(e, c)

CLOUDS = [(-46, 34, -9.5, 34, 0), (58, 62, -9.0, 44, 1), (26, 96, -8.5, 60, 2), (-80, 120, -7.0, 80, 3), (-14, 150, -8.0, 90, 1), (110, 170, -6.0, 110, 0), (-150, 230, -5.0, 150, 2), (60, 300, -6, 170, 3), (-26, 14, -11.5, 15, 3), (24, 24, -11.3, 17, 2), (170, 90, -8, 90, 1), (-120, 40, -9, 60, 2), (-70, -20, -10.5, 40, 1), (64, -8, -10.8, 34, 3)]
def clouds():  # cumulus de sky.py, en décors qui font toujours face à la caméra : de la profondeur entre les îles
    c = coll('Clouds')
    for k in range(4):
        m, t = mat(f'Cloud {k + 1}'); im = D.images.load(os.path.join(HERE, f'cloud{k}.exr')); tx = t.n('ShaderNodeTexImage', ins={0: t.n('ShaderNodeTexCoord').outputs['UV']}); tx.image = im; tx.extension = 'CLIP'; im.alpha_mode = 'PREMUL'
        sp = t.n('ShaderNodeAttribute', attribute_type='OBJECT', attribute_name='fade'); c0 = t.n('ShaderNodeMix', data_type='RGBA', blend_type='DIVIDE', ins={0: 1.0, 6: tx.outputs[0], 7: t.n('ShaderNodeCombineXYZ', ins={i: t.m('MAXIMUM', tx.outputs[1], .02) for i in range(3)}).outputs[0]}).outputs[2]
        lum = t.m('MULTIPLY', t.n('ShaderNodeSeparateColor', ins={0: c0}).outputs[1], .55); gray = t.n('ShaderNodeCombineColor', ins={0: t.m('ADD', lum, .22), 1: t.m('ADD', lum, .28), 2: t.m('ADD', lum, .36)}); k_ = t.n('ShaderNodeValue', label='Sunset amount'); k_.outputs[0].default_value = 1
        em = t.n('ShaderNodeEmission', ins={'Color': t.n('ShaderNodeMix', data_type='RGBA', ins={0: k_.outputs[0], 6: gray.outputs[0], 7: c0}).outputs[2], 'Strength': SKYLIGHT * .9})
        for q, x in (('blend_method', 'BLEND'), ('shadow_method', 'NONE')):
            try: setattr(m, q, x)
            except Exception: pass
        base = t.ss(t.m('ADD', t.n('ShaderNodeSeparateXYZ', ins={0: t.n('ShaderNodeTexCoord').outputs['UV']}).outputs[1], t.m('MULTIPLY', t.n('ShaderNodeTexNoise', ins={'Vector': t.n('ShaderNodeTexCoord').outputs['UV'], 'Scale': 7.0}).outputs[0], .16)), .10, .44)   # la base se dissout dans la brume
        fog(t, em, .0022, 0., alpha=t.m('MULTIPLY', t.m('MULTIPLY', tx.outputs[1], base), sp.outputs['Fac']))
    for i, (x, y, z, w, k) in enumerate(CLOUDS):
        me = D.meshes.new('Cloud'); me.from_pydata([(-.5, 0, 0), (.5, 0, 0), (.5, .5, 0), (-.5, .5, 0)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new().data
        for q, p in zip(uv, ((0, 0), (1, 0), (1, 1), (0, 1))): q.uv = p
        me.materials.append(D.materials[f'Cloud {k + 1}']); o = link(D.objects.new(f'Cloud {i + 1:02d}', me), c); o.location = (x, y, z); o.scale = (w, w, w); o['fade'] = 1.0; o.visible_shadow = False; o.visible_diffuse = False
        cs = o.constraints.new('LOCKED_TRACK'); cs.target = D.objects['Camera']; cs.track_axis = 'TRACK_Z'; cs.lock_axis = 'LOCK_Y'; o.rotation_euler.x = math.pi / 2
def world():  # panorama de sky.py ; « Sunset amount » passe d'un ciel de fin de journée, gris-bleu, au couchant
    w = D.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True; t = T(w.node_tree); t.t.nodes.clear(); V = t.v('NORMALIZE', t.n('ShaderNodeTexCoord').outputs['Generated']); sep = t.n('ShaderNodeSeparateXYZ', ins={0: V}); z = t.m('MAXIMUM', sep.outputs[2], .0004)
    u = t.m('FRACT', t.m('ADD', t.m('DIVIDE', t.m('ARCTAN2', sep.outputs[1], sep.outputs[0]), TAU), 1.0)); v = t.m('SQRT', t.m('DIVIDE', t.m('ARCSINE', z), math.pi / 2)); img = t.n('ShaderNodeTexImage', -260, -170, 'Sunset', ins={0: t.n('ShaderNodeCombineXYZ', ins={0: u, 1: v}).outputs[0]}); img.extension = 'EXTEND'; img.image = panorama()
    r = t.n('ShaderNodeValToRGB', -260, 60, 'Overcast', ins={0: t.m('POWER', z, .6)}); e = r.color_ramp.elements; e[0].color = (.34, .42, .52, 1); e[1].color = (.05, .09, .19, 1); e.new(.3).color = (.17, .24, .37, 1)
    k = t.n('ShaderNodeValue', -520, 60, 'Sunset amount'); k.outputs[0].default_value = 1; mx = t.n('ShaderNodeMix', 60, 60, 'Blend', data_type='RGBA', ins={0: k.outputs[0], 6: r.outputs[0], 7: img.outputs[0]}); bg = t.n('ShaderNodeBackground', 330, 60, label='Sky light', ins={0: mx.outputs[2], 1: SKYLIGHT}); t.n('ShaderNodeOutputWorld', ins={0: bg.outputs[0]}); return w
SKYLIGHT = .62
def panorama():
    p = os.path.join(HERE, 'sky.exr'); im = D.images.get('sky.exr') or D.images.load(p); im.name = 'sky.exr'; im.colorspace_settings.name = 'Linear Rec.709' if 'Linear Rec.709' in im.colorspace_settings.bl_rna.properties['name'].enum_items else im.colorspace_settings.name; return im
def set_sun(k):  # 0 : jour gris ; 1 : couchant
    o = D.objects['Sun']; o.rotation_euler = Vector(S).to_track_quat('Z', 'Y').to_euler(); o.data.color = (1, .47, .20); o.data.energy = 5.2 * k; D.worlds['Sky'].node_tree.nodes['Sunset amount'].outputs[0].default_value = k; f = D.objects['Fill'].data; f.energy = 1.5 + 3.4 * (1 - k); f.color = [a + (1 - a) * .75 * (1 - k) for a in (.36, .50, 1)]
    for m in D.materials:
        q = m.use_nodes and m.node_tree and m.node_tree.nodes.get('Sunset amount')
        if q: q.outputs[0].default_value = k
        f = m.use_nodes and m.node_tree and m.node_tree.nodes.get('Fog')
        if f:
            for i, q in ((6, 'cool'), (7, 'warm')): f.inputs[i].default_value = [a + (b - a) * k for a, b in zip((.33, .41, .51, 1), FOGC[q])]
def set_power(p):
    for m in D.materials:
        if m.use_nodes and m.node_tree:
            for n in m.node_tree.nodes:
                if n.label == 'Power': n.outputs[0].default_value = p
def sunset():
    su = link(D.objects.new('Sun', D.lights.new('Sun', 'SUN'))); su.data.angle = .03; fi = link(D.objects.new('Fill', D.lights.new('Fill', 'SUN'))); fi.data.use_shadow = False; fi.data.color = (.36, .50, 1); fi.data.energy = 1.5; fi.rotation_euler = Vector((-.45, -1, .35)).to_track_quat('Z', 'Y').to_euler(); world(); set_sun(1); set_time(0); clouds()
def set_time(t):
    for m in D.materials:
        if not (m.use_nodes and m.node_tree): continue
        for k, f in (('Traffic', 2.2), ('Sea time', 1.)):
            n = m.node_tree.nodes.get(k)
            if n: n.outputs[0].default_value = t * f
    for o in D.collections['Traffic'].objects: o.rotation_euler.z = o['speed'] * t

def build(script='make_world.py'):
    sc = bpy.context.scene
    for o in list(D.objects): D.objects.remove(o)
    for k in (D.collections, D.meshes, D.materials, D.lights, D.cameras, D.worlds):
        for x in list(k): k.remove(x)
    cam = link(D.objects.new('Camera', D.cameras.new('Camera'))); sc.camera = cam; cam.data.clip_end = 40000; cam.data.clip_start = .03; cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36; sys.modules['world'] = sys.modules[__name__]
    exec(open(os.path.join(HERE, script)).read(), {})
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast' if bpy.app.version >= (4, 0) else 'None'; sc.view_settings.exposure = 0
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.fps = 30
def look(eye, at, lens=26, roll=0.):
    c = D.objects['Camera']; q = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y'); c.location = eye; c.rotation_euler = (q.to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_euler(); c.data.lens = lens
if __name__ == '__main__':
    build()
    if '--' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
