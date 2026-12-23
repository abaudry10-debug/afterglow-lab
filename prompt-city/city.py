# La ville flottante, construite dans Blender par ce script : formes, Geometry Nodes, matières, ciel, océan.
# blender -b -P city.py -- sortie.blend
import bpy, bmesh, math, sys, os, random
from mathutils import Matrix, Vector
D = bpy.data
TAU = math.tau

# ───────── petits outils ─────────
def link(obj, coll=None): (coll or bpy.context.scene.collection).objects.link(obj); return obj
class T:  # un arbre de nœuds, écrit court
    def __init__(s, tree): s.t = tree
    def n(s, kind, x=None, y=0, label=None, **kw):
        nd = s.t.nodes.new(kind); s.k = getattr(s, 'k', -1) + 1
        nd.location = (x, y) if x is not None else (-900 - 190 * (s.k // 9), 400 - 170 * (s.k % 9))  # calculs annexes : rangés en colonnes à gauche
        if label: nd.label = label; nd.name = label
        ins = kw.pop('ins', {})
        for k, v in kw.items(): setattr(nd, k, v)
        for k, v in ins.items(): s.put(nd.inputs[k], v)
        return nd
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(next(o for o in v.outputs if o.enabled), sock)
        else: sock.default_value = v
    def m(s, op, a, b=None, c=None, clamp=False, x=None, y=0):
        nd = s.n('ShaderNodeMath', x, y, operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None: s.put(nd.inputs[i], v)
        return nd.outputs[0]
    def v(s, op, a, b=None, scale=None, x=None, y=0):
        nd = s.n('ShaderNodeVectorMath', x, y, operation=op); s.put(nd.inputs[0], a)
        if b is not None: s.put(nd.inputs[1], b)
        if scale is not None: s.put(nd.inputs['Scale'], scale)
        return nd.outputs['Value'] if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else nd.outputs['Vector']
    def ss(s, a, lo, hi): # rampe douce
        nd = s.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.put(nd.inputs[0], a)
        for i, v in ((1, lo), (2, hi), (3, 0.0), (4, 1.0)): s.put(nd.inputs[i], v)
        return nd.outputs[0]

# ───────── plan de la ville : trois boulevards en anneau, huit avenues ─────────
R = 10.0
RINGS = (2.5, 5.0, 7.5)
def road_dist(t, P, sep):  # distance à la route la plus proche (même formule pour les nœuds géométrie et le sol)
    r = t.m('SQRT', t.m('ADD', t.m('MULTIPLY', sep.outputs[0], sep.outputs[0]), t.m('MULTIPLY', sep.outputs[1], sep.outputs[1])))
    d = None
    for q in RINGS:
        e = t.m('ABSOLUTE', t.m('SUBTRACT', r, q)); d = e if d is None else t.m('MINIMUM', d, e)
    a = t.m('ARCTAN2', sep.outputs[1], sep.outputs[0])
    w = t.m('PINGPONG', a, TAU / 16)
    e = t.m('MULTIPLY', t.m('SINE', w), r)
    e = t.m('ADD', e, t.m('MULTIPLY', t.m('LESS_THAN', r, RINGS[0]), 9.0))
    return r, a, t.m('MINIMUM', d, e), e

# ───────── matières ─────────
FOG = (0.52, 0.17, 0.20, 1)
def fog(t, shader, dens=0.0042, low=.012):  # brume du soir : la couleur du ciel gagne avec la distance
    cd = t.n('ShaderNodeCameraData', 900, -300)
    z = t.n('ShaderNodeSeparateXYZ', ins={0: t.n('ShaderNodeNewGeometry').outputs['Position']}).outputs[2]
    lowm = t.m('MULTIPLY', t.m('POWER', 2.718, t.m('MULTIPLY', t.m('MAXIMUM', t.m('ADD', z, 11.0), 0.0), -.45)), low)
    f = t.m('SUBTRACT', 1.0, t.m('POWER', 2.718, t.m('MULTIPLY', cd.outputs['View Distance'], t.m('MULTIPLY', t.m('ADD', lowm, dens), -1.0))))
    f = t.m('MULTIPLY', f, t.n('ShaderNodeValue', label='Haze').outputs[0])
    em = t.n('ShaderNodeEmission', label='Fog', ins={'Color': FOG, 'Strength': 0.55})
    mx = t.n('ShaderNodeMixShader', 1200, 0, ins={0: f, 1: shader.outputs[0], 2: em.outputs[0]})
    t.n('ShaderNodeOutputMaterial', 1400, 0, ins={'Surface': mx.outputs[0]})
def mat(name):
    m = D.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, T(m.node_tree)

def mat_tower():
    m, t = mat('Tower')
    g = t.n('ShaderNodeNewGeometry', -1400, 0)
    P, N = g.outputs['Position'], g.outputs['True Normal']
    tan = t.v('NORMALIZE', t.v('CROSS_PRODUCT', N, (0, 0, 1.0)))
    u = t.v('DOT_PRODUCT', P, tan); sep = t.n('ShaderNodeSeparateXYZ', ins={0: P}); z = sep.outputs[2]
    CW, CH = 0.075, 0.105
    uu, zz = t.m('DIVIDE', u, CW), t.m('DIVIDE', z, CH)
    cell = t.n('ShaderNodeCombineXYZ', ins={0: t.m('FLOOR', uu), 1: t.m('FLOOR', zz), 2: t.m('FLOOR', t.v('DOT_PRODUCT', P, N))})
    wn = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='3D', ins={'Vector': cell.outputs[0]})
    fu, fz = t.m('FRACT', uu), t.m('FRACT', zz)
    win = t.m('MULTIPLY', t.m('MULTIPLY', t.m('GREATER_THAN', fu, .18), t.m('LESS_THAN', fu, .82)), t.m('MULTIPLY', t.m('GREATER_THAN', fz, .25), t.m('LESS_THAN', fz, .8)))
    sn = t.n('ShaderNodeSeparateXYZ', ins={0: N})
    side = t.m('LESS_THAN', t.m('ABSOLUTE', sn.outputs[2]), 0.6)
    win = t.m('MULTIPLY', win, side)
    # la part de fenêtres allumées change d'un immeuble à l'autre
    oi = t.n('ShaderNodeObjectInfo')
    lit = t.m('GREATER_THAN', wn.outputs['Value'], t.m('SUBTRACT', 0.93, t.m('MULTIPLY', oi.outputs['Random'], 0.38)))
    cr = t.n('ShaderNodeValToRGB', label='Window colors', ins={0: t.m('FRACT', t.m('MULTIPLY', oi.outputs['Random'], 7.31))})
    e = cr.color_ramp; e.interpolation = 'CONSTANT'; e.elements[0].color = (1, .46, .14, 1); e.elements[1].position = .62; e.elements[1].color = (1, .68, .36, 1)
    x = e.elements.new(.84); x.color = (.16, .75, 1, 1)
    glow = t.n('ShaderNodeValue', label='Windows'); glow.outputs[0].default_value = 1
    st = t.m('MULTIPLY', t.m('MULTIPLY', win, lit), t.m('MULTIPLY', t.m('ADD', .35, wn.outputs['Value']), glow.outputs[0]))
    base = t.n('ShaderNodeMix', data_type='RGBA', ins={0: win, 6: (.20, .20, .25, 1), 7: (.03, .045, .075, 1)})
    rough = t.m('SUBTRACT', .42, t.m('MULTIPLY', win, .34))
    b = t.n('ShaderNodeBsdfPrincipled', 0, -330, 'Glass and steel', ins={'Base Color': base.outputs[2], 'Metallic': .55, 'Roughness': rough})
    e = t.n('ShaderNodeEmission', 0, 0, 'Window lights', ins={'Color': cr.outputs[0], 'Strength': t.m('MULTIPLY', st, 3.0)})
    ad = t.n('ShaderNodeAddShader', 330, -40, 'Combine', ins={0: b.outputs[0], 1: e.outputs[0]})
    cr.location = (-340, 0); glow.location = (-340, -330)
    fog(t, ad); return m

def mat_neon(name, col, strength):
    m, t = mat(name)
    e = t.n('ShaderNodeEmission', label='Neon', ins={'Color': col, 'Strength': strength}); fog(t, e, .002); return m

def mat_trim():  # lisérés de lumière : seulement un immeuble sur quatre
    m, t = mat('Trim'); r = t.n('ShaderNodeObjectInfo').outputs['Random']
    st = t.n('ShaderNodeValue', label='Windows'); st.outputs[0].default_value = 1
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': (.2, .2, .24, 1), 'Metallic': .6, 'Roughness': .35, 'Emission Color': (.05, .62, 1, 1), 'Emission Strength': t.m('MULTIPLY', t.m('MULTIPLY', t.m('LESS_THAN', t.m('FRACT', t.m('MULTIPLY', r, 13.7)), .24), 5.0), st.outputs[0])})
    fog(t, b); return m

def mat_ground():
    m, t = mat('Streets')
    tc = t.n('ShaderNodeAttribute', attribute_name='loc'); P = tc.outputs['Vector']; sep = t.n('ShaderNodeSeparateXYZ', ins={0: P})
    r, a, d, av = road_dist(t, P, sep)
    road = t.m('SUBTRACT', 1.0, t.ss(d, .17, .20)); edge = t.m('MULTIPLY', t.ss(d, .17, .195), t.m('SUBTRACT', 1.0, t.ss(d, .21, .24)))
    time = t.n('ShaderNodeValue', label='Traffic'); 
    # circulation : phares blancs dans un sens, feux rouges dans l'autre
    s = t.m('MULTIPLY', a, t.m('MULTIPLY', r, 1.9))
    n1 = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D')
    ph = t.m('ADD', t.m('MULTIPLY', a, 40 / TAU * 2), time.outputs[0])
    t.put(n1.inputs['Vector'], t.n('ShaderNodeCombineXYZ', ins={0: t.m('MODULO', t.m('ADD', t.m('FLOOR', ph), 800.0), 80.0), 1: t.m('FLOOR', r)}).outputs[0])
    car = t.m('MULTIPLY', t.m('GREATER_THAN', n1.outputs['Value'], .45), t.m('LESS_THAN', t.m('FRACT', ph), .4))
    car = t.m('MULTIPLY', car, t.m('LESS_THAN', d, .08))
    base = t.n('ShaderNodeMix', data_type='RGBA', ins={0: road, 6: (.035, .045, .06, 1), 7: (.008, .01, .015, 1)})
    st = t.n('ShaderNodeValue', label='Road light'); st.outputs[0].default_value = 1
    col = t.n('ShaderNodeMix', data_type='RGBA', ins={0: car, 6: (.03, .62, 1, 1), 7: (1, .75, .45, 1)})
    em = t.m('MULTIPLY', t.m('ADD', t.m('MULTIPLY', edge, 9.0), t.m('MULTIPLY', car, 14.0)), st.outputs[0])
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': base.outputs[2], 'Roughness': .3, 'Emission Color': col.outputs[2], 'Emission Strength': em})
    fog(t, b); return m

def mat_hull():
    m, t = mat('Hull')
    tc = t.n('ShaderNodeAttribute', attribute_name='loc'); sep = t.n('ShaderNodeSeparateXYZ', ins={0: tc.outputs['Vector']})
    a = t.m('ARCTAN2', sep.outputs[1], sep.outputs[0])
    uv = t.n('ShaderNodeCombineXYZ', ins={0: t.m('MULTIPLY', a, 7.6), 1: t.m('MULTIPLY', sep.outputs[2], 2.2)})
    br = t.n('ShaderNodeTexBrick', ins={'Vector': uv.outputs[0], 'Color1': (.10, .11, .14, 1), 'Color2': (.045, .05, .07, 1), 'Mortar': (.006, .007, .01, 1), 'Scale': 1.0, 'Mortar Size': .02})
    wn = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D', ins={'Vector': t.v('FLOOR', t.v('MULTIPLY', uv.outputs[0], (6, 7, 1)))})
    st = t.n('ShaderNodeValue', label='Road light'); st.outputs[0].default_value = 1
    em = t.m('MULTIPLY', t.m('GREATER_THAN', wn.outputs['Value'], .97), st.outputs[0])
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': br.outputs[0], 'Metallic': .7, 'Roughness': .38, 'Emission Color': (1, .6, .28, 1), 'Emission Strength': t.m('MULTIPLY', em, 2.2)})
    fog(t, b); return m

def mat_bridge():  # pont : chaussée sombre, deux rives de lumière, des phares qui passent
    m, t = mat('Bridge'); sep = t.n('ShaderNodeSeparateXYZ', ins={0: t.n('ShaderNodeAttribute', attribute_name='way').outputs['Vector']})
    edge = t.m('GREATER_THAN', t.m('ABSOLUTE', sep.outputs[0]), .78); time = t.n('ShaderNodeValue', label='Traffic')
    s = t.m('ADD', t.m('MULTIPLY', sep.outputs[1], 1.3), t.m('MULTIPLY', time.outputs[0], .5)); wn = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='1D', ins={'W': t.m('FLOOR', s)})
    car = t.m('MULTIPLY', t.m('MULTIPLY', t.m('GREATER_THAN', wn.outputs['Value'], .4), t.m('LESS_THAN', t.m('FRACT', s), .35)), t.m('LESS_THAN', t.m('ABSOLUTE', sep.outputs[0]), .3))
    st = t.n('ShaderNodeValue', label='Road light'); st.outputs[0].default_value = 1
    col = t.n('ShaderNodeMix', data_type='RGBA', ins={0: car, 6: (.05, .62, 1, 1), 7: (1, .7, .4, 1)})
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': (.10, .11, .14, 1), 'Metallic': .5, 'Roughness': .4, 'Emission Color': col.outputs[2], 'Emission Strength': t.m('MULTIPLY', t.m('ADD', t.m('MULTIPLY', edge, 5.0), t.m('MULTIPLY', car, 14.0)), st.outputs[0])})
    fog(t, b); return m

def mat_ocean():
    m, t = mat('Ocean')
    g = t.n('ShaderNodeNewGeometry'); P = g.outputs['Position']
    tm = t.n('ShaderNodeValue', label='Sea time')
    h = None
    for sc, w, k in ((.16, 1.0, 1), (.55, .42, 2), (1.9, .13, 3)):
        n = t.n('ShaderNodeTexNoise', noise_dimensions='4D', ins={'Vector': t.v('MULTIPLY', P, (1, .55, 1)), 'W': t.m('MULTIPLY', tm.outputs[0], .35 * k), 'Scale': sc, 'Detail': 3.0})
        q = t.m('MULTIPLY', n.outputs[0], w); h = q if h is None else t.m('ADD', h, q)
    bp = t.n('ShaderNodeBump', ins={'Strength': 1.0, 'Distance': 1.1, 'Height': h})
    b = t.n('ShaderNodeBsdfPrincipled', ins={'Base Color': (.006, .022, .04, 1), 'Roughness': .09, 'IOR': 1.33, 'Normal': bp.outputs[0]})
    fog(t, b, .0020, .0022); return m

def world():
    w = D.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True; t = T(w.node_tree); t.t.nodes.clear()
    tc = t.n('ShaderNodeTexCoord'); V = t.v('NORMALIZE', tc.outputs['Generated']); sep = t.n('ShaderNodeSeparateXYZ', ins={0: V}); z = sep.outputs[2]
    def ramp(label, stops):
        r = t.n('ShaderNodeValToRGB', label=label, ins={0: t.m('POWER', t.m('MAXIMUM', z, 0.0), .6)}); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
        return r
    day = ramp('Noon', [(0, (.55, .68, .80)), (.25, (.30, .50, .78)), (1, (.07, .19, .50))])
    eve = ramp('Sunset', [(0, (1.0, .36, .13)), (.14, (.90, .25, .17)), (.30, (.40, .15, .25)), (.50, (.085, .085, .22)), (1, (.012, .03, .085))])
    k = t.n('ShaderNodeValue', label='Sunset amount'); k.outputs[0].default_value = 1
    mx = t.n('ShaderNodeMix', label='Blend', data_type='RGBA', ins={0: k.outputs[0], 6: day.outputs[0], 7: eve.outputs[0]})
    sd = t.n('ShaderNodeCombineXYZ', label='Sun dir'); s = t.v('DOT_PRODUCT', V, sd.outputs[0])
    sun = t.m('ADD', t.m('MULTIPLY', t.m('POWER', t.m('MAXIMUM', s, 0.0), 9.0), .55), t.m('ADD', t.m('MULTIPLY', t.m('POWER', t.m('MAXIMUM', s, 0.0), 260.0), 3.0), t.m('MULTIPLY', t.ss(s, .99965, .9998), 30.0)))
    # nuages : un bruit étiré, projeté sur un plafond plat
    inv = t.m('DIVIDE', 1.0, t.m('ADD', t.m('MAXIMUM', z, 0.0), .09))
    cp = t.v('SCALE', V, scale=inv)
    drift = t.n('ShaderNodeValue', label='Cloud time')
    cn = t.n('ShaderNodeTexNoise', noise_dimensions='4D', ins={'Vector': t.v('MULTIPLY', cp, (.55, 1.15, 0)), 'W': drift.outputs[0], 'Scale': 1.15, 'Detail': 8.0, 'Roughness': .56, 'Distortion': .35})
    cl = t.m('MULTIPLY', t.ss(cn.outputs[0], .47, .70), t.ss(z, .015, .12))
    lit = t.n('ShaderNodeMix', data_type='RGBA', ins={0: t.ss(s, .2, .97), 6: (.30, .13, .22, 1), 7: (1.5, .52, .20, 1)})
    litd = t.n('ShaderNodeMix', data_type='RGBA', ins={0: k.outputs[0], 6: (.86, .90, .95, 1), 7: lit.outputs[2]})
    c2 = t.n('ShaderNodeMix', data_type='RGBA', ins={0: t.m('MULTIPLY', cl, .8), 6: mx.outputs[2], 7: litd.outputs[2]})
    sc = t.n('ShaderNodeMix', data_type='RGBA', ins={0: k.outputs[0], 6: (1, .95, .85, 1), 7: (1, .45, .16, 1)})
    add = t.n('ShaderNodeVectorMath', operation='MULTIPLY_ADD', ins={0: sc.outputs[2], 1: t.n('ShaderNodeCombineXYZ', ins={0: sun, 1: sun, 2: sun}).outputs[0], 2: c2.outputs[2]})
    # étoiles
    vn = t.n('ShaderNodeTexVoronoi', ins={'Vector': V, 'Scale': 160.0})
    star = t.m('MULTIPLY', t.m('MULTIPLY', t.m('LESS_THAN', vn.outputs['Distance'], .05), t.ss(z, .42, .9)), t.m('MULTIPLY', k.outputs[0], t.m('SUBTRACT', 1.0, cl)))
    a2 = t.v('ADD', add.outputs[0], t.n('ShaderNodeCombineXYZ', ins={0: star, 1: star, 2: star}).outputs[0])
    for q, p in ((day, (-260, 60)), (eve, (-260, -170)), (k, (-520, 60)), (mx, (60, 60)), (sd, (60, -230))): q.location = p
    bg = t.n('ShaderNodeBackground', 330, 60, label='Sky light', ins={0: a2, 1: 1.0})
    t.n('ShaderNodeOutputWorld', ins={0: bg.outputs[0]}); return w

# ───────── modèles d'immeubles : pied en z = 0, hauteur 1, largeur 1 ─────────
def prism(bm, n, r0, r1, z0, z1, rot=0, twist=0, mi=0, steps=1, sx=1, sy=1, ox=0, oy=0):
    rings = []
    for k in range(steps + 1):
        f = k / steps; r = r0 + (r1 - r0) * f; a0 = rot + twist * f
        rings.append([bm.verts.new((ox + sx * r * math.cos(a0 + TAU * i / n), oy + sy * r * math.sin(a0 + TAU * i / n), z0 + (z1 - z0) * f)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])).material_index = mi
    bm.faces.new(rings[-1]).material_index = mi
Q = math.pi / 4
def variants():
    def a(b): prism(b, 4, .70, .70, 0, .55, Q); prism(b, 4, .54, .54, .55, .82, Q); prism(b, 4, .36, .36, .82, 1, Q); prism(b, 4, .71, .71, .545, .555, Q, mi=1); prism(b, 4, .02, .01, 1, 1.16, mi=1)
    def b_(b): prism(b, 14, .52, .40, 0, .93); prism(b, 14, .43, .43, .93, .95, mi=1); prism(b, 14, .34, .12, .95, 1)
    def c(b): prism(b, 4, .66, .44, 0, 1, Q, twist=1.25, steps=18); prism(b, 4, .46, .46, 1, 1.012, Q + 1.25, mi=1)
    def d(b): prism(b, 4, .66, .66, 0, 1, Q, sx=.42, ox=-.27); prism(b, 4, .66, .66, 0, .84, Q, sx=.42, ox=.27); prism(b, 4, .3, .3, .6, .64, Q, mi=1)
    def e(b): prism(b, 6, .56, .56, 0, .7); prism(b, 6, .56, .18, .7, 1); prism(b, 6, .575, .575, .69, .705, mi=1)
    def f(b):
        for k in range(5): prism(b, 8, .58 - .07 * k, .52 - .07 * k, k * .19, k * .19 + .17); prism(b, 8, .50 - .07 * k, .50 - .07 * k, k * .19 + .17, k * .19 + .19, mi=1)
        prism(b, 6, .05, .01, .95, 1.2)
    def g(b): prism(b, 4, .68, .68, 0, .97, Q); prism(b, 4, .6, .6, .97, 1, Q)
    def h(b): prism(b, 3, .72, .5, 0, 1, steps=8, twist=.5); prism(b, 3, .5, .5, 1, 1.012, .5, mi=1)
    return [a, b_, c, d, e, f, g, h]

def mesh_obj(name, build, mats, coll):
    bm = bmesh.new(); build(bm); me = D.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return link(D.objects.new(name, me), coll)

def lathe(bm, prof, n=96):
    rings = [[bm.verts.new((r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), z)) for i in range(n)] for r, z, _ in prof]
    for (a, b, p) in zip(rings, rings[1:], prof[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n])).material_index = p[2]
    return rings

def hull_mesh(bm, levels):  # la coque sous la ville : rebord, étages, anneaux de lumière, réacteur
    P = [(R, 0, 0), (R + .28, -.05, 0), (R + .34, -.22, 0), (R + .34, -.30, 1), (R + .28, -.5, 0), (9.2, -.8, 0), (9.0, -1.3, 0), (8.95, -1.36, 1), (7.6, -1.75, 0), (6.3, -2.1, 0), (6.1, -2.8, 0), (6.05, -2.88, 1),
         (4.7, -3.3, 0), (3.5, -3.7, 0), (3.3, -4.6, 0), (3.25, -4.7, 1), (2.2, -5.1, 0), (1.5, -5.7, 0), (1.35, -6.3, 0), (.9, -6.5, 1), (.02, -6.55, 1)]
    lathe(bm, P[:4 * levels + 1])

def hero(bm):  # la tour centrale
    prism(bm, 8, 1.15, .95, 0, 1.2); prism(bm, 8, .98, .98, 1.2, 1.24, mi=1)
    prism(bm, 6, .82, .34, 1.24, 9.2, steps=30, twist=1.5); prism(bm, 6, .36, .36, 9.2, 9.25, 1.5, mi=1); prism(bm, 6, .28, .10, 9.25, 10.2, 1.5); prism(bm, 5, .04, .008, 10.2, 12.6, mi=1)
    for k, (z, r) in enumerate(((3.1, 1.25), (5.7, 1.0), (8.1, .78))):
        for j in range(64):
            a, b2 = TAU * j / 64, TAU * (j + 1) / 64; vs = []
            for (rr, zz) in ((r, z), (r + .09, z), (r + .09, z + .05), (r, z + .05)):
                vs.append((bm.verts.new((rr * math.cos(a), rr * math.sin(a), zz)), bm.verts.new((rr * math.cos(b2), rr * math.sin(b2), zz))))
            for i in range(4): p, q = vs[i], vs[(i + 1) % 4]; bm.faces.new((p[0], p[1], q[1], q[0])).material_index = 1

# ───────── l'arbre Geometry Nodes ─────────
def named(s, name, kind='FLOAT_VECTOR'):
    nd = s.n('GeometryNodeInputNamedAttribute', data_type=kind, ins={'Name': name}); return next(o for o in nd.outputs if o.enabled)
def store(s, geo, name, value, kind='FLOAT_VECTOR', domain='POINT'):
    nd = s.n('GeometryNodeStoreNamedAttribute', data_type=kind, domain=domain); nd.inputs['Name'].default_value = name; s.put(nd.inputs[0], geo)
    s.put(next(i for i in nd.inputs if i.enabled and i.name == 'Value'), value); return nd.outputs[0]
def frac(s, i, k, add=0.0): return s.m('FRACT', s.m('ADD', s.m('MULTIPLY', i, k), add))
def group(name, ins, outs):
    g = D.node_groups.new(name, 'GeometryNodeTree')
    for n, k in ins: g.interface.new_socket(n, in_out='INPUT', socket_type='NodeSocket' + k)
    for n, k in outs: g.interface.new_socket(n, in_out='OUTPUT', socket_type='NodeSocket' + k)
    s = T(g); return g, s, (s.n('NodeGroupInput', -800, 0) if ins else None)

def island_place(s, i, rise):  # où se trouve l'île n° i, et sa taille (la n° 0 est au centre)
    first = s.m('LESS_THAN', i, .5); far = s.m('SUBTRACT', 1.0, first)
    side = s.m('SUBTRACT', s.m('MULTIPLY', s.m('MODULO', i, 2.0), 2.0), 1.0)
    py = s.m('MULTIPLY', s.m('ADD', 15.0, s.m('MULTIPLY', i, 10.5)), far); dep = s.m('ADD', py, 34.0)
    px = s.m('MULTIPLY', s.m('MULTIPLY', s.m('MULTIPLY', side, dep), s.m('ADD', .15, s.m('MULTIPLY', frac(s, i, .38, .4), .21))), far)
    z = s.m('MULTIPLY', s.m('ADD', -1.5, s.m('MULTIPLY', dep, s.m('MULTIPLY', frac(s, i, .618), .17))), far)
    size = s.m('ADD', first, s.m('MULTIPLY', far, s.m('ADD', .34, s.m('MULTIPLY', frac(s, i, .73, .42), .42))))
    up = s.ss(s.m('SUBTRACT', rise, i), 0.0, 1.6)   # chaque île sort de la mer à son tour
    pos = s.n('ShaderNodeCombineXYZ', ins={0: px, 1: py, 2: s.m('SUBTRACT', z, s.m('MULTIPLY', s.m('SUBTRACT', 1.0, up), 32.0))})
    return pos.outputs[0], size

def islands():  # N îles, chacune avec sa taille, son contour et sa profondeur ; sorties : le sol à bâtir, la coque, les centres
    g, s, gi = group('Islands', [('Ground', 'Geometry'), ('Hull', 'Geometry'), ('Islands', 'Int'), ('Rise', 'Float')], [('Ground', 'Geometry'), ('Hull', 'Geometry')])
    ln = s.n('GeometryNodeMeshLine', ins={'Count': gi.outputs['Islands'], 'Offset': (0, 0, 0)}); i = s.n('GeometryNodeInputIndex')
    pos, size = island_place(s, i, gi.outputs['Rise'])
    pts = store(s, store(s, s.n('GeometryNodeSetPosition', ins={'Geometry': ln.outputs[0], 'Position': pos}).outputs[0], 'isl', i, 'FLOAT'), 'size', size, 'FLOAT')
    go = s.n('NodeGroupOutput', 1500, 0)
    for k in (0, 1):
        loc = store(s, gi.outputs[k], 'loc', s.n('GeometryNodeInputPosition').outputs[0])
        io = s.n('GeometryNodeInstanceOnPoints', ins={'Points': pts, 'Instance': loc}); r = s.n('GeometryNodeRealizeInstances', ins={0: io.outputs[0]})
        L = named(s, 'loc'); n, z = named(s, 'isl', 'FLOAT'), named(s, 'size', 'FLOAT'); sp = s.n('ShaderNodeSeparateXYZ', ins={0: L})
        ang = s.m('ARCTAN2', sp.outputs[1], sp.outputs[0]); far = s.m('GREATER_THAN', n, .5)
        lob = s.m('ADD', 2.0, s.m('FLOOR', s.m('MULTIPLY', frac(s, n, .59, .1), 4.0)))   # 2 à 5 lobes, selon l'île
        w = s.m('MULTIPLY', s.m('SINE', s.m('ADD', s.m('MULTIPLY', ang, lob), s.m('MULTIPLY', n, 2.4))), s.m('MULTIPLY', far, s.m('ADD', .10, s.m('MULTIPLY', frac(s, n, .31), .14))))
        w = s.m('ADD', s.m('ADD', 1.0, w), s.m('MULTIPLY', s.m('SINE', s.m('ADD', s.m('MULTIPLY', ang, 3.0), .6)), .035))
        q = s.m('MULTIPLY', z, w); deep = s.m('MULTIPLY', z, s.m('ADD', .85, s.m('MULTIPLY', frac(s, n, .47, .33), .8)))
        off = s.v('MULTIPLY', L, s.n('ShaderNodeCombineXYZ', ins={0: q, 1: q, 2: deep}).outputs[0])
        rad = s.m('DIVIDE', s.v('LENGTH', s.v('MULTIPLY', L, (1, 1, 0))), R)
        base = s.v('SUBTRACT', s.n('GeometryNodeInputPosition').outputs[0], L)
        x = s.n('GeometryNodeSetPosition', ins={'Geometry': store(s, r.outputs[0], 'd', rad, 'FLOAT'), 'Position': s.v('ADD', base, off)}).outputs[0]
        s.put(go.inputs[k], store(s, x, 'loc', s.v('SCALE', L, scale=z)))
    return g

def bridges():  # de l'île i à l'île i - 2 (les deux premières rejoignent la ville centrale)
    g, s, gi = group('Bridges', [('Islands', 'Int'), ('Rise', 'Float'), ('Material', 'Material')], [('Bridges', 'Geometry')])
    ln = s.n('GeometryNodeMeshLine', ins={'Count': s.m('SUBTRACT', gi.outputs[0], 1.0), 'Offset': (0, 0, 0)}); i = s.m('ADD', s.n('GeometryNodeInputIndex').outputs[0], 1.0)
    late = s.m('SUBTRACT', gi.outputs[1], .9)
    A, ra = island_place(s, i, late); B, rb = island_place(s, s.m('MAXIMUM', s.m('SUBTRACT', i, 2.0), 0.0), late)
    dirv = s.v('NORMALIZE', s.v('MULTIPLY', s.v('SUBTRACT', B, A), (1, 1, 0)))
    A2 = s.v('ADD', A, s.v('SCALE', dirv, scale=s.m('MULTIPLY', ra, 8.2))); B2 = s.v('SUBTRACT', B, s.v('SCALE', dirv, scale=s.m('MULTIPLY', rb, 9.4)))
    p = store(s, store(s, ln.outputs[0], 'a', A2), 'b', B2)
    cl = s.n('GeometryNodeCurvePrimitiveLine'); rs = s.n('GeometryNodeResampleCurve', ins={'Curve': cl.outputs[0], 'Count': 48})
    par = s.n('GeometryNodeSplineParameter'); cu = store(s, rs.outputs[0], 't', par.outputs['Factor'], 'FLOAT')
    r = s.n('GeometryNodeRealizeInstances', ins={0: s.n('GeometryNodeInstanceOnPoints', ins={'Points': p, 'Instance': cu}).outputs[0]}); f = named(s, 't', 'FLOAT')
    a, b = named(s, 'a'), named(s, 'b'); span = s.v('SUBTRACT', b, a)
    arch = s.m('MULTIPLY', s.m('MULTIPLY', s.m('MULTIPLY', f, s.m('SUBTRACT', 1.0, f)), 4.0), s.m('MULTIPLY', s.v('LENGTH', span), .055))
    P = s.v('ADD', s.v('ADD', a, s.v('SCALE', span, scale=f)), s.n('ShaderNodeCombineXYZ', ins={2: s.m('ADD', arch, .03)}).outputs[0])
    sp = s.n('GeometryNodeSetPosition', ins={'Geometry': r.outputs[0], 'Position': P}); sp = s.n('GeometryNodeSetCurveNormal', ins={'Curve': sp.outputs[0]})
    if hasattr(sp, 'mode'): sp.mode = 'Z_UP'
    else: sp.inputs['Mode'].default_value = 'Z Up'   # Blender 5
    ql = s.n('GeometryNodeCurvePrimitiveQuadrilateral', ins={0: .62, 1: .10}); qr = store(s, s.n('GeometryNodeResampleCurve', ins={'Curve': ql.outputs[0], 'Count': 24}).outputs[0], 'side', s.n('GeometryNodeInputPosition').outputs[0])
    sl = s.n('GeometryNodeSplineParameter').outputs['Length']; ways = store(s, sp.outputs[0], 'len', sl, 'FLOAT')
    cm = s.n('GeometryNodeCurveToMesh', ins={'Curve': ways, 'Profile Curve': qr}); side = s.n('ShaderNodeSeparateXYZ', ins={0: named(s, 'side')})
    w = s.n('ShaderNodeCombineXYZ', ins={0: s.m('DIVIDE', side.outputs[0], .31), 1: named(s, 'len', 'FLOAT')})
    m = s.n('GeometryNodeSetMaterial', ins={'Geometry': store(s, cm.outputs[0], 'way', w.outputs[0]), 'Material': gi.outputs[2]})
    s.n('NodeGroupOutput', 1500, 0, ins={0: m.outputs[0]}); return g

def city_nodes():
    ng = D.node_groups.new('City', 'GeometryNodeTree'); ng.is_modifier = True
    for d in ('INPUT', 'OUTPUT'): ng.interface.new_socket('Geometry', in_out=d, socket_type='NodeSocketGeometry')
    t = T(ng); W = {}
    # sous-groupe : terrain constructible (tout sauf les routes, la place centrale et le bord)
    st, s, _ = group('Street Map', [], [('Buildable', 'Float')])
    r, a, d, av = road_dist(s, None, s.n('ShaderNodeSeparateXYZ', ins={0: named(s, 'loc')})); far = s.m('GREATER_THAN', named(s, 'isl', 'FLOAT'), .5)
    ok = s.m('MULTIPLY', s.m('GREATER_THAN', d, .42), s.m('MULTIPLY', s.m('GREATER_THAN', s.m('ADD', r, s.m('MULTIPLY', far, 9.0)), 1.55), s.m('LESS_THAN', named(s, 'd', 'FLOAT'), .96)))
    s.n('NodeGroupOutput', 900, 0, ins={0: ok})
    # sous-groupe : distance au centre de son île, 0 à 1
    dc, s, _ = group('Distance to Center', [], [('Distance', 'Float')]); s.n('NodeGroupOutput', 900, 0, ins={0: named(s, 'd', 'FLOAT')})
    # sous-groupe : hauteur × taille de l'île
    he, s, gi = group('Height', [('Height', 'Float')], [('Scale', 'Vector')])
    s.n('NodeGroupOutput', 900, 0, ins={0: s.n('ShaderNodeCombineXYZ', ins={0: 1.0, 1: 1.0, 2: s.m('MULTIPLY', gi.outputs[0], s.m('POWER', named(s, 'size', 'FLOAT'), .7))}).outputs[0]})
    # sous-groupe : les tours poussent en vague depuis le centre
    gr, s, gi = group('Grow', [('Instances', 'Geometry'), ('Progress', 'Float')], [('Instances', 'Geometry')])
    rv = s.n('FunctionNodeRandomValue', data_type='FLOAT', ins={'Seed': 5}); rnd = next(o for o in rv.outputs if o.enabled)
    q = s.m('DIVIDE', s.m('SUBTRACT', s.m('MULTIPLY', gi.outputs[1], 1.5), s.m('ADD', named(s, 'd', 'FLOAT'), s.m('MULTIPLY', rnd, .22))), .26, clamp=True)
    q1 = s.m('SUBTRACT', q, 1.0); el = s.m('ADD', 1.0, s.m('ADD', s.m('MULTIPLY', s.m('POWER', q1, 3.0), 2.6), s.m('MULTIPLY', s.m('POWER', q1, 2.0), 1.6)))   # petit dépassement élastique
    si = s.n('GeometryNodeScaleInstances', ins={'Instances': gi.outputs[0], 'Scale': s.n('ShaderNodeCombineXYZ', ins={0: s.ss(q, 0.0, .15), 1: s.ss(q, 0.0, .15), 2: s.m('MAXIMUM', el, .001)}).outputs[0]})
    s.n('NodeGroupOutput', 900, 0, ins={0: si.outputs[0]})

    gi = t.n('NodeGroupInput', -1340, 140, 'Ground'); W['in'] = gi
    W['hull'] = t.n('GeometryNodeObjectInfo', -1340, 0, 'Hull')
    W['isl'] = t.n('GeometryNodeGroup', -1060, 140, 'Islands', node_tree=islands(), ins={'Islands': 9, 'Rise': 99.0})
    W['dist'] = t.n('GeometryNodeDistributePointsOnFaces', -760, 140, 'Scatter', distribute_method='POISSON', ins={'Distance Min': .40, 'Density Max': 45.0, 'Seed': 3})
    W['map'] = t.n('GeometryNodeGroup', -1060, -80, 'Street Map', node_tree=st)
    W['dc'] = t.n('GeometryNodeGroup', -1140, -480, 'Distance', node_tree=dc)
    W['curve'] = t.n('ShaderNodeFloatCurve', -880, -480, 'Skyline')
    W['hei'] = t.n('GeometryNodeGroup', -560, -480, 'Height', node_tree=he)
    W['rand'] = t.n('FunctionNodeRandomValue', -560, -640, 'Random', data_type='FLOAT_VECTOR', ins={'Seed': 8})
    W['scale'] = t.n('ShaderNodeVectorMath', -320, -480, 'Size', operation='MULTIPLY')
    W['coll'] = t.n('GeometryNodeCollectionInfo', -760, -170, 'Tower Kit', ins={'Separate Children': True, 'Reset Children': True})
    W['iop'] = t.n('GeometryNodeInstanceOnPoints', -400, 140, 'Build', ins={'Pick Instance': True})
    W['grow'] = t.n('GeometryNodeGroup', -120, 140, 'Grow', node_tree=gr, ins={'Progress': 1.0})
    W['join'] = t.n('GeometryNodeJoinGeometry', 420, 60, 'Join')
    W['base'] = t.n('GeometryNodeObjectInfo', 160, -200, 'Central tower')
    W['br'] = t.n('GeometryNodeGroup', 160, 0, 'Bridges', node_tree=bridges(), ins={'Islands': 9, 'Rise': 99.0, 'Material': D.materials['Bridge']})
    W['out'] = t.n('NodeGroupOutput', 680, 60)
    for nd in W.values(): nd.width = 200
    W['curve'].width = 280
    rot = t.n('ShaderNodeCombineXYZ', -320, -760, 'Face center'); p = named(t, 'loc'); sp = t.n('ShaderNodeSeparateXYZ', -820, -1000, ins={0: p})
    p.node.location = (-1040, -1000); t.put(rot.inputs[2], t.m('ARCTAN2', sp.outputs[1], sp.outputs[0], x=-600, y=-1000)); W['rot'] = rot
    L = lambda a, b: ng.links.new(a, b)
    rmin, rmax = [i for i in W['rand'].inputs if i.enabled][:2]; rmin.default_value = (.38, .38, .45); rmax.default_value = (.72, .72, 1.5)
    L(gi.outputs[0], W['isl'].inputs[0]); L(W['hull'].outputs['Geometry'], W['isl'].inputs[1]); L(W['isl'].outputs[0], W['dist'].inputs['Mesh']); L(W['map'].outputs[0], W['dist'].inputs['Density Factor'])
    L(W['dist'].outputs['Points'], W['iop'].inputs['Points']); L(W['coll'].outputs[0], W['iop'].inputs['Instance'])
    L(W['dc'].outputs[0], W['curve'].inputs['Value']); L(W['curve'].outputs[0], W['hei'].inputs[0]); L(W['hei'].outputs[0], W['scale'].inputs[0]); L(next(o for o in W['rand'].outputs if o.enabled), W['scale'].inputs[1])
    L(W['scale'].outputs[0], W['iop'].inputs['Scale']); L(rot.outputs[0], W['iop'].inputs['Rotation']); L(W['iop'].outputs[0], W['grow'].inputs[0])
    for q in (W['br'].outputs[0], W['base'].outputs['Geometry'], W['isl'].outputs[1], W['isl'].outputs[0], W['grow'].outputs[0]): L(q, W['join'].inputs[0])
    L(W['join'].outputs[0], W['out'].inputs[0]); skyline(W['curve'], SKY); return ng, W

SKY = [(0, 1.0), (.20, .80), (.34, .46), (.55, .25), (.75, .17), (1, .07)]
HMAX = 7.4
def skyline(node, pts):
    m = node.mapping; c = m.curves[0]
    while len(c.points) > 2: c.points.remove(c.points[1])
    while len(c.points) < len(pts): c.points.new(.5, .5)
    for q, (x, y) in zip(c.points, pts): q.location = (x, y)
    m.update()

# ───────── le trafic aérien : des files de lumières sur des anneaux ─────────
def traffic(neon, red, coll):
    objs = []; rnd = random.Random(4)
    for k, (r, z, tilt, n, m, sp) in enumerate(((3.6, 5.4, .10, 26, neon, 1), (6.4, 3.5, -.07, 44, red, -1), (12.3, 1.2, .05, 60, neon, 1), (14.5, 4.2, -.10, 46, red, -1))):
        bm = bmesh.new()
        for i in range(n):
            a = TAU * (i + rnd.random() * .7) / n; l = .11 + .05 * rnd.random()
            M = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r + rnd.uniform(-.08, .08), 0, rnd.uniform(-.05, .05))) @ Matrix.Diagonal((.03, l, .022, 1))
            bmesh.ops.create_cube(bm, size=1, matrix=M)
        me = D.meshes.new('Traffic'); bm.to_mesh(me); bm.free(); me.materials.append(m)
        o = link(D.objects.new(f'Sky lane {k+1}', me), coll); o.location.z = z; o.rotation_mode = 'ZYX'; o.rotation_euler = (tilt, tilt * .6, 0); o['speed'] = sp * 1.5 / r; objs.append(o)
    return objs

SUN_AZ, SUN_EL = math.radians(97), math.radians(3.4)
def set_sun(el, amount):
    d = Vector((math.cos(SUN_AZ) * math.cos(el), math.sin(SUN_AZ) * math.cos(el), math.sin(el)))
    n = D.worlds['Sky'].node_tree.nodes
    for i in range(3): n['Sun dir'].inputs[i].default_value = d[i]
    n['Sunset amount'].outputs[0].default_value = amount
    o = D.objects['Sun']; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.data.color = (1, .95 - .50 * amount, .88 - .66 * amount); o.data.energy = 4.2 - .4 * amount

def set_time(t):  # tout ce qui bouge dans la ville finie
    for m in ('Streets', 'Bridge'): D.materials[m].node_tree.nodes['Traffic'].outputs[0].default_value = t * 5
    D.materials['Ocean'].node_tree.nodes['Sea time'].outputs[0].default_value = t
    D.worlds['Sky'].node_tree.nodes['Cloud time'].outputs[0].default_value = t * .02
    for o in D.collections['Traffic'].objects: o.rotation_euler.z = o['speed'] * t

CLAY = {'Tower': (.62, .64, .68), 'Trim': (.62, .64, .68), 'Streets': (.30, .32, .36), 'Hull': (.42, .44, .49), 'Bridge': (.55, .60, .68), 'Ocean': (.10, .15, .21), 'Neon': (.10, .62, 1), 'Tail lights': (1, .45, .2)}
def coll(n):
    c = D.collections.get(n)
    if not c: c = D.collections.new(n); bpy.context.scene.collection.children.link(c)
    return c
def materials():
    if 'Tower' in D.materials: return D.materials
    mat_trim(); mat_tower(); mat_neon('Neon', (.05, .62, 1, 1), 7); mat_neon('Tail lights', (1, .22, .05, 1), 9); mat_ground(); mat_hull(); mat_ocean(); mat_bridge()
    for n, c in CLAY.items(): D.materials[n].diffuse_color = (*c, 1); h = D.materials[n].node_tree.nodes['Haze']; h.outputs[0].default_value = 1
    return D.materials

# ── les fonctions appelées par make_city.py (le script montré à l'écran) ──
def ocean(depth=-11):
    def sea(bm): bmesh.ops.create_circle(bm, cap_ends=True, segments=64, radius=900)
    o = mesh_obj('Ocean', sea, [materials()['Ocean']], bpy.context.scene.collection); o.location.z = depth; return o
def lot(bm): lathe(bm, [(.01 + (R - .01) * i / 90, 0, 0) for i in range(90, -1, -1)], 180)  # terrain quadrillé fin : la carte des rues y est lue point par point
def platform(radius=10):
    materials(); o = mesh_obj('City', lot, [materials()['Streets']], bpy.context.scene.collection); o.scale = (radius / R,) * 3; return o
def hull(levels=5):
    M = materials(); return mesh_obj('Hull', lambda bm: hull_mesh(bm, levels), [M['Hull'], M['Neon']], coll('Parts'))
def tower(height=12):
    M = materials(); o = mesh_obj('Hero', hero, [M['Tower'], M['Neon']], coll('Parts')); o.scale.z = height / 12; return o
def geometry_nodes(name='City'):
    M, sc = materials(), bpy.context.scene; kit = coll('Tower Kit')
    for i, f in enumerate(variants()): mesh_obj(f'Tower {i+1}', f, [M['Tower'], M['Trim']], kit)
    ng, W = city_nodes(); W['coll'].inputs[0].default_value = kit; W['base'].inputs[0].default_value = D.objects['Hero']; W['hull'].inputs[0].default_value = D.objects['Hull']
    isl = D.objects['City']; md = isl.modifiers.new(name, 'NODES'); md.node_group = ng
    # la courbe va de 0 à 1 ; la hauteur maximale est portée par le hasard
    rmin, rmax = [i for i in W['rand'].inputs if i.enabled][:2]; rmin.default_value[2] = .45 * HMAX; rmax.default_value[2] = 1.15 * HMAX
    W['isl'].inputs['Islands'].default_value = 9
    traffic(M['Neon'], M['Tail lights'], coll('Traffic'))
    for c in ('Tower Kit', 'Parts'): bpy.context.view_layer.layer_collection.children[c].exclude = True
    return isl
def sunset():
    su = link(D.objects.new('Sun', D.lights.new('Sun', 'SUN'))); su.data.angle = .02
    world(); set_sun(SUN_EL, 1); set_time(0)

def build():
    sc = bpy.context.scene   # scène vide, en gardant les préférences d'interface
    for o in list(D.objects): D.objects.remove(o)
    for k in (D.collections, D.meshes, D.materials, D.lights, D.cameras, D.worlds):
        for x in list(k): k.remove(x)
    cam = link(D.objects.new('Camera', D.cameras.new('Camera'))); sc.camera = cam; cam.data.clip_end = 3000; cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36
    here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.modules['city'] = sys.modules[__name__]
    exec(open(os.path.join(here, 'make_city.py')).read(), {})
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - High Contrast'; sc.view_settings.exposure = -.25
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.fps = 30

# ───────── le vol final : un seul mouvement, qui passe par-dessus la boucle du clip ─────────
FLY0, FLY1, DUR = 22.4, 28.2, 27.0
def fly(T):  # T en secondes du clip ; le début (0 à 1,2 s) prolonge la fin
    if T < 5: T += DUR
    u = (T - FLY0) / (FLY1 - FLY0); u = min(1, max(0, u)); s = u + .10 * math.sin(math.pi * u) * (1 - u)
    a = math.radians(-116 + 24 * s); d = 40 - 5 * s; z = -1.5 + 9 * s
    return (d * math.cos(a), d * math.sin(a), z), (0, 0, 1.9 + .3 * s), 30

def look(eye, at, lens=26):
    c = D.objects['Camera']; c.location = eye; c.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lens

if __name__ == '__main__':
    build(); look(*fly(0.4))
    if '--' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
