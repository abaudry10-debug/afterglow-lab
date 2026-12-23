"""Construit le monde dans Blender (tout en code, aucun fichier 3D extérieur) et le règle à l'instant t : SCENE.set(t)."""
import math, warnings
import bpy
import numpy as np
from mathutils import Matrix
import plan as P, dog as D
warnings.filterwarnings('ignore')
sm, ramp, lerp = P.sm, P.ramp, P.lerp
TAU = 2 * math.pi

# ── outils ──
def lin(h): return np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
def mkmesh(name, V, F, mat=None, smooth=True, col=None, mats=None, midx=None):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); k = F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32))
    if col is not None: a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[col, np.ones(len(V))].astype(np.float32).ravel())
    for m in (mats or [mat]):
        if m: me.materials.append(m)
    if midx is not None: me.polygons.foreach_set('material_index', np.asarray(midx, np.int32))
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(F), smooth)); return me
def obj(name, data, coll=None):
    o = bpy.data.objects.new(name, data); (coll or bpy.context.scene.collection).objects.link(o); return o
def setm(o, M): o.matrix_world = Matrix(np.asarray(M).tolist())
def join(parts):
    V, F, C, n, I = [], [], [], 0, []
    for k, p in enumerate(parts): V.append(p[0]); F.append(np.asarray(p[1]) + n); C.append(np.broadcast_to(p[2], (len(p[0]), 3))); I.append(np.full(len(p[1]), p[3] if len(p) > 3 else 0)); n += len(p[0])
    return np.concatenate(V), np.concatenate(F), np.concatenate(C), np.concatenate(I)
def rbox(c, h, r, seg=4):
    """boîte aux bords ronds : cube subdivisé ramené sur un noyau + rayon"""
    g = np.concatenate([np.linspace(-1, -.0001, seg + 1), np.linspace(.0001, 1, seg + 1)]); n = len(g); V, F = [], []
    inn = np.maximum(np.array(h) - r, 0)
    for ax in range(3):
        for s in (1, -1):
            a, b = np.meshgrid(g, g, indexing='ij'); p = np.zeros((n * n, 3)); p[:, ax] = s; p[:, (ax + 1) % 3] = a.ravel(); p[:, (ax + 2) % 3] = b.ravel()
            q = np.sign(p) * inn; e = np.sign(p) * np.maximum(0, np.abs(p)); a1, a2 = (ax + 1) % 3, (ax + 2) % 3; e = p.copy()
            for k in (a1, a2): e[:, k] = np.tan((np.abs(p[:, k])) * math.pi / 4) * np.sign(p[:, k])
            e /= np.linalg.norm(e, axis=1)[:, None]; b0 = sum(len(v) for v in V); V.append(q + e * r + np.array(c)); i, j = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing='ij'); k = (i * n + j).ravel() + b0; f = np.stack([k, k + n, k + n + 1, k + 1], 1); F.append(f if s > 0 else f[:, ::-1])
    return np.concatenate(V), np.concatenate(F)
def lathe(prof, n=20, c=(0, 0, 0)):
    p = np.asarray(prof, float); m = len(p); a = np.arange(n) / n * TAU; V = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (n, 1))], -1).reshape(-1, 3) + np.array(c); i, j = np.meshgrid(np.arange(n), np.arange(m - 1), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (i + 1) % n; return V, np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1)[:, ::-1] if p[0, 1] > p[-1, 1] else np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1)
def tube(A, B, r0, r1, n=10, cap=True):
    A, B = np.array(A, float), np.array(B, float); d = B - A; l = np.linalg.norm(d); d /= l; x = np.cross(d, [0, 0, 1]) if abs(d[2]) < .9 else np.cross(d, [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x)
    pr = [(0, 0), (r0, 0), (r1, l), (0, l)] if cap else [(r0, 0), (r1, l)]; V, F = lathe(pr, n); return A + V[:, :1] * x + V[:, 1:2] * y + V[:, 2:] * d, F
def ball(c, r, n=16):
    k = np.linspace(-math.pi / 2, math.pi / 2, n // 2 + 1); r = np.broadcast_to(r, 3); V, F = lathe(np.c_[np.cos(k), np.sin(k)], n); return V * r + np.array(c), F
_r = np.random.default_rng(11).random((256, 256))
def vn(x, y):
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); f, g = x - i, y - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); q = lambda a, b: _r[a & 255, b & 255]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g
def fbm(x, y, o=5):
    s, a = 0, .5
    for _ in range(o): s = s + a * vn(x, y); x, y, a = x * 1.62 + y * 1.18 + 3.1, -x * 1.18 + y * 1.62 + 7.7, a * .5
    return s
def ground(x, y):
    """relief : un couloir plat pour la piste, des collines, puis des montagnes au fond"""
    ay = np.abs(y + 1.2 * np.sin(x * .05) * sm((np.abs(y) - 4) / 8)); w = sm((ay - 3.2) / 22); h = w * (9 * fbm(x * .035 + 5, y * .035 + 9, 4) - 2.6) + .16 * sm((ay - 2) / 3) * (vn(x * .6, y * .6)); d = np.hypot(x - P.WX, y)
    h = np.maximum(h, -.1 * w) + sm((ay - 28) / 60) * 10 * fbm(x * .02, y * .02, 4); end = sm((np.abs(x - 78) - 75) / 60); h = h * (1 - .3 * end) + end * (1 - w) * 3 * fbm(x * .03, y * .03, 4)
    m = sm((d - 150) / 170); rid = 1 - np.abs(2 * fbm(x * .0085 + 31, y * .0085 + 2, 6) - .98); return h + m * ((40 + 62 * sm((np.abs(y) - 40) / 160)) * rid ** 2.1 + 4)

# ── matières ──
class N:  # petit assembleur de nœuds
    def __init__(s, tree): s.t = tree
    def __call__(s, kind, *inp, **kw):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(n, k, v)
        for i, v in enumerate(inp): s.set(n, i, v)
        return n
    def set(s, n, i, v):
        if v is None: return
        if hasattr(v, 'outputs'): v = v.outputs[0]
        if hasattr(v, 'is_output'): s.t.links.new(v, n.inputs[i])
        else: n.inputs[i].default_value = v if not isinstance(v, (np.ndarray, tuple, list)) or len(v) != 3 or n.inputs[i].type != 'RGBA' else (*v, 1)
    def m(s, op, a, b=None, c=None, cl=False): return s('Math', a, b, c, operation=op, use_clamp=cl)
    def mix(s, f, a, b):  # mélange de couleurs
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; s.set(n, 0, f); s.set(n, 6, a); s.set(n, 7, b); return n.outputs[2]
    def rampf(s, x, a, b): n = s('MapRange', x, a, b, 0., 1.); n.interpolation_type = 'SMOOTHSTEP'; return n
def newtree(mat): mat.use_nodes = True; t = mat.node_tree; t.nodes.clear(); return N(t)

class SCENE: pass
G = SCENE()

def group(name, ins, outs):
    g = bpy.data.node_groups.new(name, 'ShaderNodeTree')
    for n, k in ins: g.interface.new_socket(n, in_out='INPUT', socket_type='NodeSocket' + k)
    for n, k in outs: g.interface.new_socket(n, in_out='OUTPUT', socket_type='NodeSocket' + k)
    return g, N(g), g.nodes.new('NodeGroupInput'), g.nodes.new('NodeGroupOutput')
def make_groups():
    # valeurs communes, réglées à chaque image
    vals = ['R1', 'R2', 'R3', 'L', 'SX1', 'SX2', 'SX3', 'FOG']; g, n, _, o = group('VALS', [], [(v, 'Float') for v in vals]); G.vals = {}
    for i, v in enumerate(vals): k = n('Value'); G.vals[v] = k; g.links.new(k.outputs[0], o.inputs[i])
    G.gvals = g
    def V(n, name): q = n.t.nodes.new('ShaderNodeGroup'); q.node_tree = G.gvals; return q.outputs[name]
    G.V = V
    # brume : se mélange à tout selon la distance
    g, n, i, o = group('FOG', [('S', 'Shader')], [('S', 'Shader')]); cd = n('CameraData'); f = n.m('SUBTRACT', 1., n.m('EXPONENT', n.m('MULTIPLY', n.m('MAXIMUM', n.m('SUBTRACT', cd.outputs['View Distance'], 6.), 0.), n.m('MULTIPLY', V(n, 'FOG'), -1.))))
    geo = n('NewGeometry'); inc = geo.outputs['Incoming']; sund = n('VectorMath', inc, tuple(-x for x in SUNB), operation='DOT_PRODUCT').outputs['Value']; glow = n.m('POWER', n.m('MAXIMUM', sund, 0.), 5.)
    warm = n.mix(glow, (.50, .62, .80), (1.5, .86, .42)); c = n.mix(V(n, 'L'), GREYBG, warm); lp = n('LightPath'); f = n.m('MULTIPLY', n.m('MULTIPLY', f, .93), lp.outputs['Is Camera Ray']); mx = n('MixShader', f, i.outputs[0], n('Emission', c, 1.)); g.links.new(mx.outputs[0], o.inputs[0]); G.gfog = g
    # étapes de construction : maquette grise → fil de fer → volumes → matières
    g, n, i, o = group('STAGE', [('Final', 'Shader'), ('Grey', 'Color')], [('S', 'Shader')]); geo = n('NewGeometry'); sp = n('SeparateXYZ', geo.outputs['Position']); dx = n.m('SUBTRACT', sp.outputs[0], float(P.WX)); d = n.m('SQRT', n.m('ADD', n.m('MULTIPLY', dx, dx), n.m('MULTIPLY', sp.outputs[1], sp.outputs[1]))); jag = n('TexNoise', geo.outputs['Position'], None, 1.4); d = n.m('ADD', d, n.m('MULTIPLY', n.m('SUBTRACT', jag.outputs[0], .5), n.m('ADD', .5, n.m('MULTIPLY', d, .10))))
    grey = n('BsdfDiffuse', i.outputs[1]); wf = n('Wireframe', .8, use_pixel_size=True); wire = n('MixShader', wf, n('BsdfDiffuse', (.012, .02, .05)), n('Emission', (.08, .62, 1.), 1.5)); clay = n('BsdfDiffuse', (.80, .78, .76))
    st = lambda r: n.m('LESS_THAN', d, r); a = n('MixShader', st(V(n, 'R3')), clay, i.outputs[0]); b = n('MixShader', st(V(n, 'R2')), wire, a); c = n('MixShader', st(V(n, 'R1')), grey, b)
    def edge(r, w): return n.m('EXPONENT', n.m('MULTIPLY', n.m('DIVIDE', n.m('ABSOLUTE', n.m('SUBTRACT', d, r)), n.m('ADD', w, n.m('MULTIPLY', d, w * .22))), -1.))
    e1 = n('Emission', (.25, .85, 1.), n.m('MULTIPLY', edge(V(n, 'R1'), .13), 7.)); e3 = n('Emission', (1., .62, .18), n.m('MULTIPLY', edge(V(n, 'R3'), .12), 6.)); s = n('AddShader', c, n('AddShader', e1, e3)); act = n.m('MULTIPLY', n.m('GREATER_THAN', V(n, 'R1'), .01), n.m('LESS_THAN', V(n, 'R3'), 4000.)); s = n('MixShader', act, c, s); g.links.new(s.outputs[0], o.inputs[0]); G.gstage = g
def grp(n, g, *inp): q = n.t.nodes.new('ShaderNodeGroup'); q.node_tree = g; [n.set(q, i, v) for i, v in enumerate(inp)]; return q
def bsdf(n, col, rough=.6, **kw):
    b = n('BsdfPrincipled'); n.set(b, 'Base Color', col); n.set(b, 'Roughness', rough)
    for k, v in kw.items(): n.set(b, k.replace('_', ' '), v)
    return b
def out(n, s, stage=None, fog=True):
    if stage is not None: s = grp(n, G.gstage, s, tuple(stage))
    if fog: s = grp(n, G.gfog, s)
    n('OutputMaterial', s)
def mat(name, col, rough=.6, stage=None, fog=True, attr=False, trans=0, emit=None, **kw):
    m = bpy.data.materials.new(name); n = newtree(m); c = n('Attribute', attribute_name='col').outputs['Color'] if attr else tuple(col)
    if emit is not None: s = n('Emission', c, emit)
    else:
        s = bsdf(n, c, rough, **kw)
        if trans: s = n('MixShader', trans, s, n('BsdfTranslucent', c))
    out(n, s, stage, fog); return m
GREYBG = (.215, .225, .245)
SUNAZ, SUNEL = math.radians(20), math.radians(17); SUNB = np.array([math.cos(SUNAZ) * math.cos(SUNEL), math.sin(SUNAZ) * math.cos(SUNEL), math.sin(SUNEL)])

def world():
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); n = N(w.node_tree); G.world = n; v = n('TexCoord').outputs['Generated']
    sp = n('SeparateXYZ', v); z = sp.outputs[2]; hor = n.mix(n.rampf(z, 0., .16), (.98, .60, .36), (.52, .56, .74)); sky = n.mix(n.rampf(z, .10, .62), hor, (.085, .22, .60)); sd = n('VectorMath', v, tuple(SUNB), operation='DOT_PRODUCT').outputs['Value']; sd = n.m('MAXIMUM', sd, 0.)
    sky = n.mix(n.m('MULTIPLY', n.m('POWER', sd, 7.), .75, cl=True), sky, (1.55, .84, .40))
    # nuages peints : bruit étiré sur un plafond, dorés près du soleil
    zz = n.m('ADD', n.m('MAXIMUM', z, 0.), .11); cx = n('CombineXYZ', n.m('DIVIDE', sp.outputs[0], zz), n.m('DIVIDE', sp.outputs[1], zz), 0.); tx = n('TexNoise', cx, None, 1.25, 7., .56); tx.inputs['Distortion'].default_value = .35; cl = n.m('MULTIPLY', n.rampf(tx.outputs[0], .50, .72), n.rampf(z, .015, .14)); cc = n.mix(n.m('POWER', sd, 3.), (1.02, .74, .74), (2.1, 1.35, .80)); sky = n.mix(n.m('MULTIPLY', cl, .88), sky, cc)
    disc = n.m('MULTIPLY', n.rampf(sd, .9986, .9992), 22.); disc = n.m('ADD', disc, n.m('MULTIPLY', n.m('POWER', sd, 420.), 2.2)); add = n.t.nodes.new('ShaderNodeMix'); add.data_type = 'RGBA'; add.blend_type = 'ADD'; n.set(add, 0, 1.); n.set(add, 6, sky); em = n('VectorMath', (1., .74, .42), None, operation='SCALE'); n.set(em, 3, disc); n.set(add, 7, em.outputs[0]); sky = add.outputs[2]
    grey = n.mix(n.rampf(z, -.1, .75), GREYBG, (.10, .105, .12)); amb = n.mix(n.rampf(z, -.3, .9), (.40, .41, .44), (.80, .82, .86)); lp = n('LightPath'); grey = n.mix(lp.outputs['Is Camera Ray'], amb, grey)
    lv = n('Value'); G.wL = lv; f = n.rampf(n.m('SUBTRACT', n.m('MULTIPLY', lv, 1.5), n.m('MULTIPLY', n.m('MAXIMUM', z, 0.), .5)), 0., 1.); c = n.mix(f, grey, sky); st = n.m('ADD', 1., n.m('MULTIPLY', n.m('SUBTRACT', 1., lp.outputs['Is Camera Ray']), n.m('MULTIPLY', lv, .55))); n('OutputWorld', n('Background', c, st))
    w.cycles.sampling_method = 'NONE'

# ── instances ──
def scatter(name, protos, pos, idx, rz, base):
    """des milliers de copies par nœuds de géométrie : un point = une copie, taille relue à chaque image"""
    coll = bpy.data.collections.new(name)
    for k, me in enumerate(protos): o = bpy.data.objects.new(f'{name}_{k:02d}', me); coll.objects.link(o)
    me = bpy.data.meshes.new(name + 'P'); me.vertices.add(len(pos)); me.vertices.foreach_set('co', pos.astype(np.float32).ravel())
    for a, k, d in (('idx', 'INT', idx.astype(np.int32)), ('rz', 'FLOAT', rz.astype(np.float32)), ('sc', 'FLOAT', np.zeros(len(pos), np.float32))): me.attributes.new(a, k, 'POINT').data.foreach_set('value', d)
    o = obj(name, me); g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); nn = g.nodes.new; a, b = nn('NodeGroupInput'), nn('NodeGroupOutput')
    i = nn('GeometryNodeInstanceOnPoints'); ci = nn('GeometryNodeCollectionInfo'); ci.inputs[0].default_value = coll; ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    def na(nm, k): q = nn('GeometryNodeInputNamedAttribute'); q.data_type = k; q.inputs[0].default_value = nm; return q.outputs[0]
    c = nn('ShaderNodeCombineXYZ'); l = g.links.new; l(na('rz', 'FLOAT'), c.inputs[2]); mp = nn('GeometryNodeMeshToPoints'); l(a.outputs[0], mp.inputs[0]); l(mp.outputs[0], i.inputs['Points']); l(ci.outputs[0], i.inputs['Instance']); i.inputs['Pick Instance'].default_value = True; l(na('idx', 'INT'), i.inputs['Instance Index']); er = nn('FunctionNodeEulerToRotation'); l(c.outputs[0], er.inputs[0]); l(er.outputs[0], i.inputs['Rotation']); l(na('sc', 'FLOAT'), i.inputs['Scale']); l(i.outputs[0], b.inputs[0])
    o.modifiers.new('g', 'NODES').node_group = g; o.visible_shadow = name != 'foret'; G.scat.append(dict(o=o, base=base, tp=P.tpass(np.hypot(pos[:, 0] - P.WX, pos[:, 1])) + .05, last=None)); return coll

def grass_mesh(seed, n, rad, hgt, mat):
    r = np.random.default_rng(seed); V, F, C = [], [], []
    for k in range(n):
        a, q = r.uniform(0, TAU), rad * math.sqrt(r.random()); x, y = q * math.cos(a), q * math.sin(a); b = r.uniform(0, TAU); h = hgt * r.uniform(.55, 1.15); w = .0085 * r.uniform(.8, 1.4) * (hgt / .2) ** .5; lean = h * r.uniform(.15, .75); d = np.array([math.cos(b), math.sin(b), 0]); s = np.array([-d[1], d[0], 0]); g = r.random(); b0 = len(V); tip = lin('#b9d94a') * r.uniform(.85, 1.15) if g > .12 else lin('#e8d68a'); root = lin('#2f6b22')
        for u, ww in ((0, 1), (.4, .92), (.75, .6), (1, .06)): p = np.array([x, y, 0]) + d * lean * u * u + np.array([0, 0, h * u * (1 - .18 * u * lean / h)]); V += [p - s * w * ww, p + s * w * ww]; c = root * (1 - u) + tip * u; C += [c, c]
        F += [[b0 + 2 * i, b0 + 2 * i + 1, b0 + 2 * i + 3, b0 + 2 * i + 2] for i in range(3)]
    me = mkmesh('grass', V, F, mat, True, np.array(C)); G.sway.append((me, np.array(V, np.float32), seed)); return me
def flower_mesh(kind, mat, seed):
    r = np.random.default_rng(seed); parts = []
    for k in range(r.integers(3, 6)):
        x, y = r.normal(0, .10, 2); h = r.uniform(.17, .32); top = np.array([x + r.normal(0, .02), y + r.normal(0, .02), h]); parts.append((*tube([x, y, 0], top, .005, .004, 5, False), lin('#4f8a2c')))
        col, cen, np_, L_, cup = {0: ('#fff8ee', '#ffc21f', 9, .040, .15), 1: ('#ff3b2f', '#2a1010', 5, .046, .75), 2: ('#ff8fd0', '#ffe27a', 6, .042, .5), 3: ('#8b6cff', '#ffe27a', 6, .036, .45), 4: ('#ffd21f', '#e08a00', 7, .036, .3)}[kind]
        L_ *= r.uniform(.9, 1.35); w = L_ * math.sin(math.pi / np_) * 1.35; tl = r.normal(0, .35, 2)
        for i in range(np_):
            a = i / np_ * TAU + r.uniform(-.08, .08); d, s = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]); q = [d * .006 - s * w * .25, d * .006 + s * w * .25, d * L_ * .65 - s * w + [0, 0, cup * L_ * .45], d * L_ * .65 + s * w + [0, 0, cup * L_ * .45], d * L_ - s * w * .5 + [0, 0, cup * L_], d * L_ + s * w * .5 + [0, 0, cup * L_]]; q = np.array(q); q[:, 2] += q[:, 0] * tl[0] + q[:, 1] * tl[1]
            parts.append((q + top, [[0, 1, 3, 2], [2, 3, 5, 4]], lin(col) * r.uniform(.85, 1.05)))
        parts.append((*ball(top + [0, 0, .006], (.013, .013, .010), 8), lin(cen)))
    V, F, C, _ = join(parts); return mkmesh('flower', V, F, mat, True, C)
def tree_mesh(seed, pal, mat, H=4.2, leaves=5200):
    r = np.random.default_rng(seed); parts = []; tk = lin('#6b4630'); pts = [np.zeros(3)]; lean = r.normal(0, .10, 2)
    for i in range(1, 6): pts.append(np.array([lean[0] * i * .55 + r.normal(0, .05), lean[1] * i * .55 + r.normal(0, .05), H * .1 * i]))
    for i in range(5): parts.append((*tube(pts[i], pts[i + 1], .20 * (1 - i * .13) + (.09 if i == 0 else 0), .20 * (1 - (i + 1) * .13), 10, False), tk * r.uniform(.8, 1.1)))
    blobs = []
    for i in range(11):
        a = i * 2.4 + r.uniform(-.3, .3); q = H * .27 * math.sqrt((i + .4) / 11) * 1.15; z = H * (.62 + .26 * (1 - (q / (H * .33)) ** 2) + r.uniform(-.07, .07)); c = np.array([pts[-1][0] + q * math.cos(a), pts[-1][1] + q * math.sin(a), z]); R_ = H * r.uniform(.12, .175); blobs.append((c, R_)); parts.append((*tube(pts[3 + i % 3], c, .055, .02, 6, False), tk))
    pal = [lin(c) for c in pal]; cs = np.array([b[0] for b in blobs]); rs = np.array([b[1] for b in blobs]); k = r.choice(len(blobs), leaves, p=rs ** 2 / (rs ** 2).sum()); n = r.normal(size=(leaves, 3)); n /= np.linalg.norm(n, axis=1)[:, None]; p = cs[k] + n * rs[k, None] * r.uniform(.72, 1.08, (leaves, 1)) * np.array([1.08, 1.08, .82])
    d = r.normal(size=(leaves, 3)) + n * .8; d /= np.linalg.norm(d, axis=1)[:, None]; s = np.cross(d, n + r.normal(0, .5, (leaves, 3))); s /= np.linalg.norm(s, axis=1)[:, None]; sz = (.085 * r.uniform(.7, 1.35, leaves))[:, None]; q = np.stack([p - d * sz * .5, p + s * sz * .5, p + d * sz * .8, p - s * sz * .5], 1).reshape(-1, 3); col = np.array(pal)[r.integers(0, len(pal), leaves)] * r.uniform(.8, 1.15, (leaves, 1)); parts.append((q, np.arange(leaves * 4).reshape(-1, 4), np.repeat(col, 4, 0)))
    for c, R_ in blobs: V_, F_ = ball(c, (R_ * .86, R_ * .86, R_ * .7), 10); parts.append((V_, F_, pal[0] * .55))
    V, F, C, _ = join(parts); return mkmesh('tree', V, F, mat, True, C)
def conifer_mesh(seed, mat, H=6.5, near=True):
    r = np.random.default_rng(seed); parts = [(*tube([0, 0, 0], [0, 0, H * .95], .15, .03, 8, False), lin('#5a3b28'))]; Q, C = [], []
    for l in range(15 if near else 8):
        u = l / (15 if near else 8); z = H * (.13 + .84 * u); R_ = H * .25 * (1 - u) ** .85 + .12; m = int((30 if near else 11) * (1 - u * .6))
        for i in range(m):
            a = i / m * TAU + r.uniform(-.1, .1) + l; d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); L_ = R_ * r.uniform(.8, 1.1); w = L_ * (.16 if near else .34); dz = -L_ * .42; p = np.array([0, 0, z]); Q += [p, p + d * L_ * .6 + s * w + [0, 0, dz * .55], p + d * L_ + [0, 0, dz], p + d * L_ * .6 - s * w + [0, 0, dz * .55]]; c = lin('#2f6a46') * r.uniform(.75, 1.3) + lin('#7fae4a') * .12 * (1 - u); C += [c * .55, c, c * 1.25, c]
    Q = np.array(Q); parts.append((Q, np.arange(len(Q)).reshape(-1, 4), np.array(C))); V, F, C, _ = join(parts); return mkmesh('con', V, F, mat, True, C)

def build(nhair=85000):
    bpy.ops.wm.read_factory_settings(use_empty=True); G.scat, G.sway, G.grow = [], [], []; make_groups(); world(); r = np.random.default_rng(4)
    g1, g2, g3 = (.30, .305, .32), (.44, .445, .46), (.36, .365, .38)
    MF = mat('feuille', None, .55, g1, attr=True, trans=.35); MG = mat('herbe', None, .5, g1, attr=True, trans=.45); MFl = mat('fleur', None, .5, g1, attr=True, trans=.35)
    # sol : piste + terrain (deux grilles)
    m = bpy.data.materials.new('sol'); n = newtree(m); pos = n('NewGeometry').outputs['Position']; at = n('Attribute', attribute_name='col').outputs['Color']; no = n('TexNoise', pos, None, 1.7, 6., .6); c = n.mix(n.m('MULTIPLY', no.outputs[0], .55), at, (.05, .16, .03)); G_final = bsdf(n, c, .85)
    # la grille d'éditeur, sur le gris
    sp = n('SeparateXYZ', pos)
    def grid(step, w): 
        o = None
        for k in (0, 1): f = n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', n.m('ADD', n.m('DIVIDE', sp.outputs[k], step), .5)), .5)); q = n.m('LESS_THAN', n.m('MULTIPLY', f, step), w); o = q if o is None else n.m('MAXIMUM', o, q)
        return o
    gcol = n.mix(n.m('MULTIPLY', grid(1., .012), .55), (.205, .21, .225), (.42, .44, .48)); gcol = n.mix(n.m('MULTIPLY', grid(5., .026), .8), gcol, (.55, .58, .64)); st = grp(n, G.gstage, G_final, gcol); n('OutputMaterial', grp(n, G.gfog, st)); MS = m
    def terr(name, X, Y):
        nx, ny = X.shape; z = ground(X, Y); V = np.stack([X, Y, z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); k = (i * ny + j).ravel(); F = np.stack([k, k + ny, k + ny + 1, k + 1], 1); gx = np.gradient(z, axis=0) / (np.gradient(X, axis=0) + np.gradient(Y, axis=0) * 0 + 1e-6) if name == 'pres' else np.gradient(z, axis=0) / 4; gy = np.gradient(z, axis=1) / (np.gradient(Y, axis=1) + 1e-6) if name == 'pres' else np.gradient(z, axis=1) / 4
        sl = np.hypot(gx, gy).ravel(); zz = z.ravel(); nz = fbm(X * .05, Y * .05, 4).ravel(); col = lin('#5d9a34') * (1 - nz[:, None]) + lin('#a7bf4a') * nz[:, None]; rock = sm((sl - .55) / .5) * sm((zz - 16) / 20); col = col * (1 - rock[:, None]) + lin('#7c6f78') * rock[:, None]; sn = sm((zz - 34 + 26 * (nz - .5)) / 16) * (1 - .55 * sm((sl - 1.0) / .8)); col = col * (1 - sn[:, None]) + np.array([.92, .93, 1.]) * sn[:, None]
        me = mkmesh(name, V, F, MS, True, col); o = obj(name, me); o.visible_shadow = name == 'pres'; G.grow.append(dict(me=me, V=V.astype(np.float32), tp=P.tpass(np.hypot(V[:, 0] - P.WX, V[:, 1])), last=None)); return o
    ys = np.concatenate([-np.geomspace(3, 98, 60)[::-1], np.linspace(-2.8, 2.8, 12), np.geomspace(3, 98, 60)]); terr('pres', *np.meshgrid(np.linspace(-45, 200, 200), ys, indexing='ij'))
    an, rr = np.meshgrid(np.linspace(0, TAU, 361), np.concatenate([np.linspace(96, 200, 24), np.geomspace(206, 620, 60)]), indexing='ij'); X, Y = P.WX + 22 + rr * np.cos(an), rr * np.sin(an); terr('loin', X, Y); 
    # la piste
    m = bpy.data.materials.new('piste'); n = newtree(m); pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, 3.2, 6., .65); vo = n('TexVoronoi', pos, None, 2.1, feature='DISTANCE_TO_EDGE'); st = n.rampf(vo.outputs[0], .015, .05); c = n.mix(no.outputs[0], (.62, .40, .20), (.95, .70, .40)); c = n.mix(st, (.34, .30, .13), c); bp = n('Bump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .03; n.set(bp, 'Height', n.m('ADD', st, n.m('MULTIPLY', no.outputs[0], .4))); b = bsdf(n, c, .8); n.set(b, 'Normal', bp); out(n, b, g2)
    gx, gy = np.meshgrid(np.arange(-60, 190, .5), np.array([-1.56, -1.55, -1.5, -1, -.5, 0, .5, 1, 1.5, 1.55, 1.56]), indexing='ij'); gz = np.where(np.abs(gy) > 1.555, -.2, np.where(np.abs(gy) > 1.52, .012, .025)); V = np.stack([gx, gy, gz], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(gx.shape[0] - 1), np.arange(10), indexing='ij'); k = (i * 11 + j).ravel(); F = np.stack([k, k + 11, k + 12, k + 1], 1); obj('piste', mkmesh('piste', V, F, m))
    # ── maquette : décor et obstacles gris ──
    MA, MB, MC = mat('gA', g2, .7, g2), mat('gB', g3, .7, g3), mat('gC', (.56, .565, .58), .6, (.56, .565, .58))
    cube = rbox((0, 0, 0), (.4, .4, .4), .035, 2); prim = dict(cube=mkmesh('cube', *cube, MC), ball=mkmesh('ball', *ball((0, 0, 0), .6, 32), MC)); sp_ = [(*lathe([(.001, 0), (.24, 0), (.24, .02), (.001, .55)], 4, (0, y, 0)), g2) for y in np.linspace(-1.05, 1.05, 5)] + [(*rbox((0, 0, .03), (.36, 1.3, .035), .02, 2), g2)]; V, F, _, _ = join(sp_); prim['spikes'] = mkmesh('spikes', V, F, MC, False)
    V, F, _, _ = join([(*rbox((0, 0, .52), (.07, 1.3, .06), .03, 2), g2), (*rbox((0, 1.15, .26), (.10, .08, .26), .03, 2), g2), (*rbox((0, -1.15, .26), (.10, .08, .26), .03, 2), g2)]); prim['hurdle'] = mkmesh('hurdle', V, F, MC)
    V, F = rbox((0, 0, .625), (.3, 1.0, .625), .05, 2); prim['wall'] = mkmesh('wall', V, F, MC); V, F, _, _ = join([(*rbox((0, 0, .95), (.12, .12, .95), .04, 2), g2), (*rbox((0, 0, 1.35), (.09, 1.3, .09), .04, 2), g2), (*rbox((0, 1.05, 1.35), (.34, .28, .34), .08, 3), g2), (*rbox((0, -1.05, 1.35), (.34, .28, .34), .08, 3), g2)]); prim['hammer'] = mkmesh('hammer', V, F, MC)
    G.obst = [(o, obj('o', prim[o['k']])) for o in P.OBST]
    tr1 = join([(*lathe([(.001, 0), (.16, 0), (.16, 1.1), (.001, 1.1)], 10), g2), (*lathe([(.001, .9), (1.0, .9), (.001, 3.1)], 12), g2)]); tr2 = join([(*lathe([(.001, 0), (.16, 0), (.16, 1.3), (.001, 1.3)], 10), g2), (*ball((0, 0, 1.9), .95, 14), g2)]); blk = join([(*rbox((0, 0, .8), (.9, .9, .8), .04, 2), g2)]); pr = [mkmesh('p', a[0], a[1], MA if i != 2 else MB, False) for i, a in enumerate((tr1, tr2, blk))]
    G.props = []; cams = [(P.cam(t)[0], np.array([P.xat(t), 0, .5])) for t in np.arange(0, 7.5, .1)]; cams2 = [(P.cam(t)[0], np.array([P.xat(t), 0, .6])) for t in np.arange(7.3, 22, .1)]
    def free(p, rad, cs):  # rien entre la caméra et Pixel
        for c, d in cs:
            v = d[:2] - c[:2]; u = min(1.05, max(-.25, (p[:2] - c[:2]) @ v / (v @ v + 1e-6)))
            if np.linalg.norm(p[:2] - c[:2] - u * v) < rad: return False
        return True
    G.free = free
    for i in range(420):
        p = np.array([r.uniform(-34, 118), r.choice([-1, 1]) * (3.0 + 24 * r.random() ** 1.5), 0]); s = r.uniform(.8, 1.7)
        if abs(p[1]) < 2.4 + s or not free(p, 1.3 * s + .4, cams) or any(np.hypot(*(p[:2] - q[0][:2])) < 1.7 for q in G.props): continue
        k = r.choice([0, 0, 1, 1, 2]); o = obj('prop', pr[k]); G.props.append((p, o, s * (1 if k < 2 else r.uniform(.6, 1.2)), r.uniform(0, 6.28)))
    # ── le beau monde ──
    x0, x1 = 34, 128
    def field(nb, y0, y1, pw=1.4): x_ = r.uniform(x0 - 12, x1, nb); y_ = r.choice([-1, 1], nb) * (y0 + (y1 - y0) * r.random(nb) ** pw); return np.c_[x_, y_, ground(x_, y_) - .01]
    gp = field(60000, 1.45, 17); far = field(26000, 13, 52, 1.2); gm = [grass_mesh(i, 13, .15, .20, MG) for i in range(5)] + [grass_mesh(9 + i, 20, .42, .42, MG) for i in range(3)]
    allp = np.concatenate([gp, far]); ed = sm((np.abs(allp[:, 1]) - 1.4) / 1.3); scatter('herbe', gm, allp, np.concatenate([r.integers(0, 5, len(gp)), r.integers(5, 8, len(far))]), r.uniform(0, 6.28, len(allp)), (r.uniform(.75, 1.35, len(allp)) * (.55 + .6 * ed) * (.75 + .6 * fbm(allp[:, 0] * .3, allp[:, 1] * .3, 2))))
    fp = field(9500, 1.6, 26, 1.5); zone = fbm(fp[:, 0] * .16, fp[:, 1] * .16 + 40, 3); keep = r.random(len(fp)) < .25 + 1.5 * (zone > .45); fp = fp[keep]; kind = (np.floor(fbm(fp[:, 0] * .09 + 70, fp[:, 1] * .09, 2) * 9 + r.uniform(-.9, .9, len(fp))) % 5).astype(int); fm = [flower_mesh(k % 5, MFl, 50 + k) for k in range(15)]; scatter('fleurs', fm, fp, kind + 5 * r.integers(0, 3, len(fp)), r.uniform(0, 6.28, len(fp)), r.uniform(1.0, 1.7, len(fp)))
    pinks, greens = ['#ff9fc8', '#ffc4dd', '#ff7fb4', '#ffe3ee'], ['#6fae3a', '#8cc24a', '#4f9436', '#b5d35a']; tm = [tree_mesh(1, pinks, MF), tree_mesh(2, pinks, MF), tree_mesh(3, pinks, MF, 3.6), tree_mesh(4, greens, MF, 4.6), tree_mesh(5, greens, MF, 4.0)] + [conifer_mesh(i, MF) for i in (6, 7)]; tp, ti = [], []
    for i in range(1500):
        p = np.array([r.uniform(30, 150), r.choice([-1, 1]) * (4.6 + 40 * r.random() ** 1.35), 0])
        if len(tp) > 150: break
        gap = 2.9 if abs(p[1]) < 12 else 3.6
        if any(np.hypot(p[0] - q[0], p[1] - q[1]) < gap for q in tp) or not free(p, 2.5, cams2): continue
        p[2] = ground(p[0], p[1]) - .05; tp.append(p); ti.append(r.choice([0, 1, 2]) if (abs(p[1]) < 14 and r.random() < .72) else (r.choice([3, 4]) if r.random() < .5 else r.choice([5, 6])))
    scatter('arbres', tm, np.array(tp), np.array(ti), r.uniform(0, 6.28, len(tp)), r.uniform(.85, 1.25, len(tp)))
    a, q = r.uniform(0, TAU, 5200), 55 + 130 * r.random(5200) ** .7; x_, y_ = P.WX + 25 + q * np.cos(a), q * np.sin(a); z_ = ground(x_, y_); ok = (z_ < 42) & (np.abs(y_) > 14 + .10 * np.abs(x_ - 78)) & (fbm(x_ * .03, y_ * .03, 3) > .40); fpos = np.c_[x_, y_, z_ - .2][ok]; scatter('foret', [conifer_mesh(20 + i, MF, 6.5, False) for i in range(3)], fpos, r.integers(0, 3, len(fpos)), r.uniform(0, 6.28, len(fpos)), r.uniform(.8, 1.6, len(fpos)))
    # îles volantes, cascades, montgolfières
    MI = mat('ile', None, .85, g3, attr=True); MW = mat('eau', (.85, .93, 1.), .3, g3, Emission_Color=(.9, .95, 1., 1.), Emission_Strength=.35)
    def island(seed):
        q = np.random.default_rng(seed); nn, mm = 48, 26; u, a = np.meshgrid(np.linspace(0, 1, mm), np.arange(nn) / nn * TAU, indexing='ij'); rim = 1 + .16 * np.sin(a * 3 + seed) + .09 * np.sin(a * 7 + 2 * seed); rad = np.where(u < .4, u / .4, 1 - ((u - .4) / .6) ** 1.25 * .97); z = np.where(u < .4, .07 * (1 - (u / .4) ** 2), -1.25 * ((u - .4) / .6) ** .85); nz = fbm(np.cos(a) * 3 + 9 + seed, np.sin(a) * 3 + u * 6, 4); rad = rad * rim * np.where(u < .42, 1, .72 + .6 * nz); V = np.stack([rad * np.cos(a), rad * np.sin(a), z + np.where(u > .42, .28 * (nz - .5), 0)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(mm - 1), np.arange(nn), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j + 1) % nn; F = np.stack([i * nn + j, (i + 1) * nn + j, (i + 1) * nn + k, i * nn + k], 1); C = np.where((u < .43).reshape(-1, 1), lin('#7db53f'), (lin('#8a6a5c') * (.6 + .8 * nz.reshape(-1, 1)))); return mkmesh('ile', V, F, MI, True, C)
    G.isl = []
    for k, (x_, y_, z_, s) in enumerate([(212, 6, 42, 12), (235, -34, 50, 13), (170, -50, 27, 8), (175, 58, 33, 9), (300, 62, 70, 17)]):
        o = obj('ile', island(k + 1)); o.visible_shadow = False; G.isl.append((o, np.array([x_, y_, z_]), s, k)); q = np.random.default_rng(k)
        for i in range(9): a, rr_ = q.uniform(0, TAU), .75 * math.sqrt(q.random()); c = obj('ia', tm[q.integers(0, 7)]); c.parent = o; c.visible_shadow = False; c.location = (rr_ * math.cos(a), rr_ * math.sin(a), .05); c.scale = [1.25 / s * q.uniform(.8, 1.3)] * 3
        yy = -.75 if y_ > 0 else .75; u = np.linspace(0, 1, 14); W_ = np.concatenate([np.stack([np.full(14, -.72 - .0) - .12 * u ** .5, yy * .45 + sd * (.045 + .05 * u), .04 - 1.9 * u ** 1.5], 1) for sd in (-1, 1)]); wf = obj('chute', mkmesh('chute', W_, [[i, i + 1, i + 15, i + 14] for i in range(13)], MW)); wf.parent = o
    MBa = mat('ballon', None, .6, g2, attr=True, trans=.25); G.ball = []
    for k, (x_, y_, z_, c1, c2) in enumerate([(118, 15, 13, '#ff5a4a', '#fff1dc'), (128, -17, 19, '#ffb42e', '#ff6f91'), (140, 21, 27, '#4fb6ff', '#ffffff'), (66, 34, 13, '#a06bff', '#ffe27a')]):
        th = np.linspace(0, math.pi, 20); pr_ = np.c_[np.sin(th) * np.where(np.cos(th) < 0, 1 - .34 * np.cos(th) ** 2, 1) * 2.1 + .002, -np.cos(th) * np.where(np.cos(th) > 0, 2.9, 2.1)]; V, F = lathe(pr_, 32); sec = (np.repeat(np.arange(32), 20) // 4) % 2; C = np.where(sec[:, None] == 0, lin(c1), lin(c2)); V2, F2 = rbox((0, 0, -4.1), (.42, .42, .32), .08, 2); V, F, C, _ = join([(V, F, C), (V2, F2, lin('#8a5a34'))] + [(*tube((a, b, -3.9), (a * 1.6, b * 1.6, -2.5), .02, .02, 5), lin('#4a3020')) for a in (-.35, .35) for b in (-.35, .35)]); G.ball.append((obj('ballon', mkmesh('ballon', V, F, MBa, True, C)), np.array([x_, y_, z_])))
    # pièces, pétales, papillons
    MCo = mat('piece', (1., .66, .12), .22, None, Metallic=1., Emission_Color=(1., .55, .08, 1.), Emission_Strength=.5); V, F = lathe([(.001, -.035), (.13, -.035), (.15, -.05), (.19, -.05), (.21, -.03), (.21, .03), (.19, .05), (.15, .05), (.13, .035), (.001, .035)], 28); cm = mkmesh('piece', V, F, MCo); G.coins = [(obj('c', cm), x_) for x_ in np.arange(57.5, 86, 2.75)]
    MP = mat('petale', (1., .62, .78), .5, None, trans=.5); pm = mkmesh('pet', [[-.028, 0, 0], [0, -.018, .006], [.03, 0, 0], [0, .018, .006]], [[0, 1, 2, 3]], MP); q = np.random.default_rng(8); G.pet = [(obj('pt', pm), q.random(8)) for _ in range(130)]
    G.bugs = []; bc = [('#ff8a1f', '#2a0f05'), ('#39c6ff', '#08233f'), ('#ffe14a', '#4a3000'), ('#ff6fb5', '#40102c'), ('#b48cff', '#1f1040')]; bm = []
    for c1, c2 in bc:
        wing = np.array([[0, .10], [.05, .16], [.15, .185], [.20, .13], [.17, .04], [.115, .0], [.15, -.06], [.12, -.13], [.06, -.12], [.01, -.05]]); cen = np.array([[.085, .06]]); V = np.concatenate([cen, wing, wing + (cen - wing) * .30]); V = np.c_[V[:, 1], V[:, 0], np.zeros(len(V))]; F, C = [], []
        for i in range(10): j = (i + 1) % 10; F += [[1 + i, 1 + j, 11 + j, 11 + i], [11 + i, 11 + j, 0, 0]]
        C = np.r_[[lin(c1) * 1.15], [lin(c2)] * 10, [lin(c1)] * 10]; F3 = [[a, b, c] for f in F for a, b, c in ([(f[0], f[1], f[2]), (f[0], f[2], f[3])] if f[2] != f[3] else [(f[0], f[1], f[2])])]
        mt = bpy.data.materials.new('aile'); n = newtree(mt); cc = n('Attribute', attribute_name='col').outputs['Color']; out(n, n('AddShader', n('MixShader', .5, n('BsdfDiffuse', cc), n('BsdfTranslucent', cc)), n('Emission', cc, .55))); bm.append(mkmesh('aile', V, F3, mt, False, C))
    MK = mat('noir', (.015, .013, .02), .4); bd = mkmesh('bcorps', *ball((0, 0, 0), (.095, .014, .014), 10), MK)
    for b in P.BUGS: G.bugs.append((obj('w1', bm[b['c']]), obj('w2', bm[b['c']]), obj('bb', bd)))
    dogs(nhair); glass()
    # caméra, soleil, lumière d'appoint
    S = bpy.context.scene; c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24; c.clip_end = 3000; c.shift_y = P.SHIFT; G.cam = obj('cam', c); S.camera = G.cam
    l = bpy.data.lights.new('sun', 'SUN'); G.sun = obj('sun', l); f = bpy.data.lights.new('fill', 'SUN'); G.fill = obj('fill', f)
    return G

def dogs(nhair):
    # ── le jouet : ses matières s'effacent derrière le balayage SX1 ──
    def toymat(name, col, rough=.35, emit=0, **kw):
        m = bpy.data.materials.new('t' + name); n = newtree(m); b = n('Emission', tuple(col), emit) if emit else bsdf(n, tuple(col), rough, **kw); x = n('SeparateXYZ', n('NewGeometry').outputs['Position']).outputs[0]; d = n.m('SUBTRACT', x, G.V(n, 'SX1')); s = n('MixShader', n.m('GREATER_THAN', d, 0.), n('BsdfTransparent'), b); e = n('Emission', (.2, .85, 1.), n.m('MULTIPLY', n.m('EXPONENT', n.m('MULTIPLY', n.m('ABSOLUTE', d), -38.)), 9.)); on = n.m('GREATER_THAN', d, 0.); s = n('MixShader', on, s, n('AddShader', s, e)); n('OutputMaterial', s); return m
    col = dict(coat=toymat('coat', lin('#ff7a1c'), .32, Coat_Weight=.5, Coat_Roughness=.12), cream=toymat('cream', lin('#fff3e0'), .4), red=toymat('red', lin('#c0332e'), .5), gold=toymat('gold', lin('#ffc928'), .55), screen=toymat('screen', lin('#0d1020'), .08, Coat_Weight=1.), black=toymat('black', lin('#17131c'), .2)); G.toy = []
    for nm, c, h, r_, m_, g_ in D.TOY: G.toy.append((obj(nm, mkmesh(nm, *rbox(c, h, r_, 6), col[m_])), g_))
    # le foulard qui vole
    G.scarf = obj('foulard', mkmesh('foulard', np.zeros((24, 3)), [[i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j] for i in range(7) for j in range(2)], col['gold'])); G.scarf.modifiers.new('s', 'SOLIDIFY').thickness = .018; G.scarf.modifiers.new('b', 'SUBSURF').render_levels = 2
    # les yeux : une forme par expression, posée sur l'écran
    ME = toymat('yeux', (.32, .93, 1.), 0, 4.5); MH = toymat('coeur', (1., .16, .32), 0, 4.5); X = .513
    def poly(P2): P2 = np.array(P2); c = P2.mean(0); V = np.r_[[c], P2]; n = len(P2); return np.c_[np.full(n + 1, X), V], [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]
    def band(L, w=.017):
        L = np.array(L, float); d = np.gradient(L, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; q = np.c_[-d[:, 1], d[:, 0]] * w; n = len(L); V = np.r_[L + q, L - q]; F = []
        for i in range(n - 1): F += [[i, i + 1, n + i], [i + 1, n + i + 1, n + i]]
        return np.c_[np.full(2 * n, X), V], F
    a = np.linspace(0, TAU, 28, endpoint=False); sup = lambda rx, rz, e=.6: np.c_[rx * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e, rz * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e]; ht = np.c_[.0036 * 16 * np.sin(a) ** 3, .0036 * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)) + .008]
    arc = lambda up: [(.055 * math.cos(q), up * (.055 * math.sin(q) - .03)) for q in np.linspace(.15, math.pi - .15, 12)]
    def pair(f): return join([(*f(s), (0, 0, 0)) for s in (1, -1)])[:2]
    def mv(VF, s, z=0): return VF[0] + np.array([0, s * .095, .812 + z]), VF[1]
    shapes = dict(o=lambda s: mv(poly(sup(.036, .058)), s), big=lambda s: mv(poly(sup(.055, .076, .9)), s), happy=lambda s: mv(band(arc(1)), s), flat=lambda s: mv(band([(-.05, 0), (0, 0), (.05, 0)], .015), s), love=lambda s: mv(poly(ht), s), worry=lambda s: mv(poly(sup(.036, .05) + np.c_[np.zeros(28), .0 * a]), s, .012), sad=lambda s: mv(band([(.052 * -s, .022), (0, -.004), (.052 * s, -.026)], .017), s, -.01), cross=lambda s: mv(poly(sup(.03, .05) + np.array([-s * .03, -.02])), s)); G.eyes = {k: obj('yeux_' + k, mkmesh('y' + k, *pair(f), MH if k == 'love' else ME, False)) for k, f in shapes.items()}
    # ── le vrai chien ──
    G.real = R_ = D.Real(nhair); m = bpy.data.materials.new('corps'); n = newtree(m); x = n('SeparateXYZ', n('NewGeometry').outputs['Position']).outputs[0]; at = n('Attribute', attribute_name='col').outputs['Color']; rp = n('Attribute', attribute_name='rest').outputs['Vector']
    mp = n('Mapping', rp); mp.inputs['Scale'].default_value = (9, 34, 22); fib = n('TexNoise', mp, None, 2.2, 4., .6); mus = n.mix(n.rampf(fib.outputs[0], .38, .62), (.42, .030, .028), (.86, .24, .19)); vo = n('TexVoronoi', rp, None, 7.5, feature='DISTANCE_TO_EDGE'); bm = bsdf(n, mus, .33, Coat_Weight=.35); sk = bsdf(n, at, .8); s = n('MixShader', n.m('LESS_THAN', x, G.V(n, 'SX3')), bm, sk); d2 = n.m('SUBTRACT', x, G.V(n, 'SX2')); s = n('MixShader', n.m('LESS_THAN', d2, 0.), n('BsdfTransparent'), s)
    e = n('Emission', (1., .30, .20), n.m('MULTIPLY', n.m('LESS_THAN', d2, 0.), n.m('MULTIPLY', n.m('EXPONENT', n.m('MULTIPLY', d2, 40.)), 7.))); e2 = n('Emission', (1., .72, .3), n.m('MULTIPLY', n.m('EXPONENT', n.m('MULTIPLY', n.m('ABSOLUTE', n.m('SUBTRACT', x, G.V(n, 'SX3'))), -38.)), 5.)); n('OutputMaterial', n('AddShader', s, n('AddShader', e, e2))); me = mkmesh('corps', R_.V, R_.F, m, True, R_.col); q = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); q.data.foreach_set('vector', R_.V.astype(np.float32).ravel()); G.rbody = obj('corps', me)
    m = bpy.data.materials.new('poil'); n = newtree(m); at = n('Attribute', attribute_name='hc').outputs['Color']; hi = n('HairInfo'); c = n.mix(n.rampf(hi.outputs['Intercept'], 0., .9), n.mix(.45, at, (.02, .01, .005)), at); s = n('MixShader', .30, bsdf(n, c, .55, Specular_IOR_Level=.3), n('BsdfTranslucent', c)); n('OutputMaterial', s); hc = bpy.data.hair_curves.new('poil'); nh = len(R_.root); hc.add_curves([4] * nh); hc.materials.append(m); a_ = hc.attributes.new('hc', 'FLOAT_COLOR', 'CURVE'); a_.data.foreach_set('color', np.c_[R_.hc, np.ones(nh)].astype(np.float32).ravel()); a_ = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT'); a_.data.foreach_set('value', np.tile(np.array([.0016, .0015, .0010, .0002], np.float32), nh)); G.fur = obj('poil', hc)
    MK, MN = toymat('oeil', (.02, .012, .01), .05, Coat_Weight=1.), None
    b = mat('oeil', (.022, .011, .008), .06, None, False, Coat_Weight=1.); w = mat('reflet', (1, 1, 1), emit=3., fog=False); G.reye = []
    for s in (1, -1): G.reye.append((obj('re', mkmesh('re', *ball((0, 0, 0), (.021, .024, .025), 20), b)), obj('rl', mkmesh('rl', *band3([(0, -.026, .004), (.006, -.013, -.007), (.008, 0, -.011), (.006, .013, -.007), (0, .026, .004)], .0045), b)), obj('rw', mkmesh('rw', *ball((.019, -.007, .010), .0055, 8), w)), s))
    G.rnose = obj('truffe', mkmesh('truffe', *ball((0, 0, 0), (.022, .030, .021), 20), b)); G.rmouth = obj('gueule', mkmesh('gueule', *band3([(-.05, .043, -.045), (-.02, .030, -.052), (.0, .012, -.045), (.004, 0, -.030), (.0, -.012, -.045), (-.02, -.030, -.052), (-.05, -.043, -.045)], .0035), b))
    G.rscarf = obj('foulard2', bpy.data.meshes.new('f2')); mg = mat('foulard2', lin('#ffc928'), .6, None, False); V, F = lathe([(.80, -.16), (1.0, -.20), (1.07, -.02), (1.0, .17), (.82, .18), (.88, 0), (.80, -.16)], 32); G.rscarf.data = mkmesh('f2', V, F, mg)
    # ── le squelette ── un os par segment, des vertèbres, des côtes, un crâne
    mo = bpy.data.materials.new('os'); n = newtree(mo); fr = n('LayerWeight', .35); xs = n('SeparateXYZ', n('NewGeometry').outputs['Position']).outputs[0]; n('OutputMaterial', n('MixShader', n.m('LESS_THAN', xs, G.V(n, 'SX1')), n('BsdfTransparent'), n('AddShader', bsdf(n, (.95, .90, .78), .4), n('Emission', (.10, .70, 1.), n.m('MULTIPLY', fr.outputs['Facing'], .8))))); G.bones = []
    pr = np.array([(.0, -.03), (.75, -.015), (1.0, .05), (.72, .12), (.40, .22), (.34, .5), (.40, .78), (.72, .88), (1.0, .95), (.75, 1.015), (.0, 1.03)]); V, F = lathe(pr, 12); V = V[:, [2, 0, 1]]; F = F
    for i, (a_, b_, r0, r1) in enumerate(D.BONES):
        if a_ in ('hip', 'mid', 'chest', 'neck', 'head', 't1', 't2', 't3'): continue
        G.bones.append((obj('os', mkmesh('os', V * [1, 1.0 * r0 * .55 + .016, 1.0 * r0 * .55 + .016], F, mo)), i, None))
    vt = join([(*ball((0, 0, 0), (.026, .032, .028), 10), (1, 1, 1)), (*ball((0, 0, .035), (.010, .008, .034), 8), (1, 1, 1)), (*ball((0, .03, .01), (.010, .026, .009), 8), (1, 1, 1)), (*ball((0, -.03, .01), (.010, .026, .009), 8), (1, 1, 1))]); vm = mkmesh('vert', vt[0], vt[1], mo)
    for i, k in ((0, 5), (1, 5), (2, 3), (3, 4), (5, 2), (6, 3), (7, 3), (8, 2)):
        for j in range(k): G.bones.append((obj('vert', vm), i, ((j + .5) / k, .075 if i in (0, 1, 2) else .02, 1. if i < 5 else .62)))
    for j in range(7):
        a_ = np.linspace(.15, math.pi - .1, 12); rr_ = .150 - .012 * abs(j - 4); L_ = np.c_[-.05 * np.sin(a_), rr_ * .86 * np.sin(a_), rr_ * 1.12 * np.cos(a_) - .02]; pp = join([(*band3(L_ * [1, s, 1], .0095), (1, 1, 1)) for s in (1, -1)]); G.bones.append((obj('cote', mkmesh('cote', pp[0], pp[1], mo)), 1, (j / 6 * 1.12 - .08, -.035, 1.)))
    sk = join([(*ball((.0, 0, .02), (.105, .088, .085), 20), (1, 1, 1)), (*ball((.12, 0, -.022), (.115, .042, .036), 16), (1, 1, 1)), (*ball((.085, 0, -.075), (.12, .036, .014), 14), (1, 1, 1)), (*ball((.055, .068, .0), (.055, .016, .013), 10), (1, 1, 1)), (*ball((.055, -.068, .0), (.055, .016, .013), 10), (1, 1, 1))]); G.bones.append((obj('crane', mkmesh('crane', sk[0], sk[1], mo)), 4, 'skull')); hk = join([(*ball((.075, s * .056, .03), (.026, .026, .028), 12), (0, 0, 0)) for s in (1, -1)] + [(*ball((.225, 0, -.01), (.014, .018, .014), 10), (0, 0, 0))]); G.bones.append((obj('orbite', mkmesh('orbite', hk[0], hk[1], b)), 4, 'skull'))
def band3(L, r):
    parts = [(*tube(L[i], L[i + 1], r, r, 8, False), (0, 0, 0)) for i in range(len(L) - 1)] + [(*ball(p, r, 8), (0, 0, 0)) for p in L]; return join(parts)[:2]
def glass():
    m = bpy.data.materials.new('verre'); n = newtree(m); fr = n('Fresnel', 1.5); g = n('BsdfGlossy', (1, 1, 1), .02); t = n('BsdfTransparent', (.975, .99, .993)); n('OutputMaterial', n('MixShader', n.m('MULTIPLY', fr, .42), t, g)); e = mat('arete', (.55, .92, 1.), emit=2.2, fog=False); B = P.BOX; lx, h, y = (B['x1'] - B['x0']) / 2, B['h'], B['y']; cx = (B['x0'] + B['x1']) / 2; G.panes = []
    def pane(hx, hy, hz):
        ax = [hx, hy, hz].index(min(hx, hy, hz)); parts = [(*rbox((0, 0, 0), (hx, hy, hz), .006, 1), (0, 0, 0), 0)]; a, b = [k for k in range(3) if k != ax]; H_ = [hx, hy, hz]
        for k, q in ((a, b), (b, a)):
            for s in (1, -1): p = np.zeros(3); p[q] = s * H_[q]; d = np.zeros(3); d[k] = H_[k]; parts.append((*tube(p - d, p + d, .013, .013, 8), (0, 0, 0), 1))
        V, F, _, I = join(parts); return mkmesh('vitre', V, F, None, False, mats=[m, e], midx=I)
    for hs, c, frm in [((lx, .01, h / 2), (cx, y, h / 2), (0, 9, 0)), ((.01, y, h / 2), (B['x0'], 0, h / 2), (-9, 0, 0)), ((lx, .01, h / 2), (cx, -y, h / 2), (0, 0, 7)), ((.01, y, h / 2), (B['x1'], 0, h / 2), (0, 0, 7)), ((lx, y, .01), (cx, 0, h), (0, 0, 5))]: G.panes.append((obj('vitre', pane(*hs)), np.array(c), np.array(frm)))

# ── réglage à l'instant t ──
def show(o, v):
    if o.hide_render == bool(v): o.hide_render = not v
def set_time(t):
    tr, sc, rot = D.tr, D.sc, D.rot; b = P.body(t); X = b['x']; L = P.light(t); V = G.vals
    for k, lag in (('R1', 0), ('R2', P.LAG1), ('R3', P.LAG2)): V[k].outputs[0].default_value = P.R(t - lag) if t - lag > P.WAVE0 else 0.
    V['L'].outputs[0].default_value = L; G.wL.outputs[0].default_value = L; V['FOG'].outputs[0].default_value = lerp(.020, .0034, L)
    for k, s in (('SX1', P.SW1), ('SX2', P.SW2), ('SX3', P.SW3)): V[k].outputs[0].default_value = X + P.sweep(t, s) if t > s[0] else X - 50
    # soleil : lampe de studio douce → soleil doré rasant
    d0 = np.array([.45, -.55, .85]); d0 /= np.linalg.norm(d0); d = d0 * (1 - L) + (SUNB + np.array([0, 0, .10])) * L; f = ramp(t, 13.6, 15.2); d = d * (1 - f) + np.array([.52, .56, .62]) * f; d /= np.linalg.norm(d)
    def aim(o, d): z = -np.array(d); G_ = np.eye(4); x = np.cross([0, 0, 1.], -z); x /= np.linalg.norm(x); y = np.cross(-z, x); G_[:3, 0], G_[:3, 1], G_[:3, 2] = x, y, -z; setm(o, G_)
    aim(G.sun, d); G.sun.data.energy = lerp(3.0, 6.5, L) * (1 - .34 * f); G.sun.data.color = tuple(lerp(np.array([1, .98, .95]), np.array([1., .74, .46]), L * (1 - .35 * f))); G.sun.data.angle = lerp(.22, .035, L); C = P.cam(t); aim(G.fill, -C[1] * np.array([1, 1, 0]) + np.array([0, 0, .55])); G.fill.data.energy = lerp(.25, 1.7, L) * (1 - .68 * f); G.fill.data.color = (.86, .90, 1.); G.fill.data.angle = 1.2
    # caméra
    p, fw, r_, u, fov = C; M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = r_, u, -fw, p; setm(G.cam, M); G.cam.data.lens = 12 / math.tan(fov / 2); do = G.cam.data.dof; k = ramp(t, 13.4, 15) ; do.use_dof = k > .01; do.focus_distance = float(np.linalg.norm(np.array([X + .15, 0, .6]) - p)) - .25; do.aperture_fstop = lerp(16, 1.6, k)
    # instances et terrain qui poussent au passage de la vague
    for s in G.scat:
        ph = 0 if t < P.WAVE0 else 1
        if ph == 0: show(s['o'], False); continue
        show(s['o'], True); v = (s['base'] * P.back((t - s['tp']) / .55)).astype(np.float32); v[t < s['tp']] = 0
        if s['last'] is None or np.abs(v - s['last']).max() > 1e-3: me = s['o'].data; me.attributes['sc'].data.foreach_set('value', v); me.update(); s['last'] = v
    for s in G.grow:
        w = P.sm((t - s['tp']) / .7).astype(np.float32)
        if s['last'] is None or np.abs(w - s['last']).max() > 1e-4: V_ = s['V'].copy(); V_[:, 2] = V_[:, 2] * w - .03; s['me'].vertices.foreach_set('co', V_.ravel()); s['me'].update(); s['last'] = w
    if P.WAVE0 < t:
        for me, V0, sd in G.sway: V_ = V0.copy(); q = V0[:, 2] ** 1.4; V_[:, 0] += q * (.32 * math.sin(t * 2.1 + sd) + .16 * math.sin(t * 4.7 + sd * 2)); V_[:, 1] += q * .22 * math.sin(t * 2.7 + sd * 1.7); me.vertices.foreach_set('co', V_.ravel()); me.update()
    # maquette
    for o, ob in G.obst:
        if o['mode'] == 'crush': p_, w = P.crush_state(o, t); on = t < 4.4; k = o['h'] / .8 * (1 - ramp(t, 4.1, 4.4)); M = tr(*p_) @ rot('z', w[2]) @ rot('x', w[0]) @ rot('y', w[1]) @ sc(k * (1 if o['k'] != 'ball' else .8)); M = M @ tr(0, 0, -.3) if o['k'] == 'spikes' else M
        elif o['mode'] == 'keep': on = t < 5; M = tr(o['x'], 0, 0)
        else: u = t - o['pop']; on = u < .16; k = 1 + .25 * u / .05 if u > 0 else 1; k = max(.01, k * (1 - max(0, u - .05) / .11)); M = tr(o['x'], o['y'], .6 * (1 - k) + (.6 if o['k'] == 'ball' else 0)) @ (rot('z', t * 2.6) if o['k'] == 'hammer' else np.eye(4)) @ sc(k)
        show(ob, on)
        if on: setm(ob, M)
    for p_, ob, s, a in G.props:
        u = t - (4.75 + P.clamp((p_[0] - 35) / 75) * 1.55 + .25 * (abs(p_[1]) - 3) / 24); on = u < .3; show(ob, on)
        if on: k = max(.01, (1 + .12 * float(P.sm(u / .08))) * (1 - float(P.sm((u - .06) / .24)))) if u > 0 else 1; sh = .02 * b['s'] / 6 * math.exp(-((P.gait(t) / math.pi) % 1) * 5) if b['s'] > 2 else 0; setm(ob, tr(p_[0], p_[1], sh * 8) @ rot('z', a) @ sc(s * k))
    for o, p_, s, k in G.isl: q = float(P.back((t - P.tpass(np.hypot(p_[0] - P.WX, p_[1])) - .1) / .9)); show(o, q > .01); [show(c, q > .01) for c in o.children]; setm(o, tr(p_[0], p_[1], p_[2] - 14 * (1 - q) + .5 * math.sin(t * .8 + k)) @ rot('z', .4 * k) @ sc(max(.01, q) * s))
    for i, (o, p_) in enumerate(G.ball): q = float(P.back((t - P.tpass(np.hypot(p_[0] - P.WX, p_[1])) - .3) / .8)); show(o, q > .01); setm(o, tr(p_[0], p_[1] + .25 * t * (-1) ** i, p_[2] + .35 * (t - 9) + .15 * math.sin(t + i)) @ rot('z', t * .1 + i) @ sc(max(.01, q)))
    for o, x_ in G.coins: k = float(P.back((t - P.tpass(abs(x_ - P.WX)) - .5) / .5)); on = t > P.WAVE0 and k > .01 and x_ > X + .45 and t < 14.2; show(o, on); on and setm(o, tr(x_, 0, .62 + .05 * math.sin(t * 4 + x_)) @ rot('z', t * 4 + x_ * .4) @ rot('y', math.pi / 2) @ sc(k))
    for o, q in G.pet: k = ramp(t, 9, 10); show(o, k > 0); k and setm(o, tr(P.xat(t) - 5 + ((q[0] * 13 - t * .5 - X * 1.0) % 13), -5 + 10 * q[1] + .4 * math.sin(t * 1.3 + q[2] * 6), ((q[3] * 4.2 - t * (.35 + .3 * q[4])) % 4.2) + .02) @ rot('z', q[5] * 6 + t) @ rot('x', q[6] * 6 + t * (1.5 + 2 * q[7])) @ sc(k * (.8 + .6 * q[2])))
    for i, (w1, w2, bd) in enumerate(G.bugs):
        p_, fl, yaw, k, on = P.bug(i, t)
        for o in (w1, w2, bd): show(o, on)
        if on: B = tr(*p_) @ rot('z', yaw) @ sc(k); setm(w1, B @ rot('x', fl)); setm(w2, B @ sc(1, -1, 1) @ rot('x', fl)); setm(bd, B)
    # Pixel
    toy = t < P.SW1[1] + .02; Gm = D.toy_groups(t); fc = P.face(t)
    for o, g in G.toy: show(o, toy); toy and setm(o, Gm[g])
    blink = 1 - sum(math.exp(-((t - q) / .045) ** 2) for q in (2.95, 6.35, 6.6, 8.35, 10.7, 13.1, 14.3))
    for k, o in G.eyes.items(): show(o, toy and k == fc); k == fc and toy and setm(o, Gm['head'] @ tr(0, 0, .812) @ sc(1, 1, max(.08, blink)) @ tr(0, 0, -.812))
    show(G.scarf, toy)
    if toy:
        pts = []; fly = b['run']
        for i in range(8):
            u = i / 7; wv = .10 * u * math.sin(b['g'] * 1.6 - u * 4.2 + t * 3); hang = 1 - fly; cx = .10 - (.50 * u) * (.35 + .65 * fly); cz = .60 + .10 * u * fly + wv * fly - .34 * u * hang; cy = .16 + .06 * u + .5 * wv
            for w in (-1, 0, 1): pts.append([cx + .03 * w * hang, cy + .02 * w, cz + .062 * w * (1 + .3 * u) * (1 - .6 * hang)])
        G.scarf.data.vertices.foreach_set('co', np.array(pts, np.float32).ravel()); G.scarf.data.update(); setm(G.scarf, Gm['body'])
    real = t > P.SW1[0] - .01; O = tr(X, 0, 0)
    body_on = t > P.SW2[0]; fur_on = t > P.SW3[0]; sk_on = real and t < P.SW3[1]
    for o in [G.rbody, G.rnose, G.rmouth]: show(o, body_on)
    show(G.fur, fur_on); show(G.rscarf, t > P.SW3[0] + .2)
    for q in G.bones: show(q[0], sk_on)
    for a, l, w, s in G.reye: show(a, t > P.SW2[1] - .1); show(l, t > P.SW2[1] - .1); show(w, t > P.SW2[1] - .1)
    if real:
        Vb, Xf = G.real.mesh_at(t); J = D.joints(t); Oo, A = D.frames_of(J)
        if body_on: G.rbody.data.vertices.foreach_set('co', Vb.astype(np.float32).ravel()); G.rbody.data.update(); setm(G.rbody, O)
        if fur_on:
            gr = P.sm((P.sweep(t, P.SW3) - G.real.root[:, 0]) / .22) if t < P.SW3[1] else np.ones(len(G.real.root)); pt = G.real.fur_at(t, Xf, np.maximum(gr, .02)); G.fur.data.attributes['position'].data.foreach_set('vector', pt.astype(np.float32).ravel()); G.fur.data.update_tag(); setm(G.fur, O)
        H = O @ G.real.headm(Xf); e = P.eyes(t); yw = math.exp(-((t - 16.52) / .16) ** 2)
        for a, l, w, s in G.reye: E_ = H @ tr(*D.EYE[s]) @ rot('z', s * .55); setm(a, E_ @ sc(max(.05, e))); setm(l, E_ @ tr(.007, 0, 0) @ sc(1 if e < .6 else .01)); setm(w, E_ @ sc(max(.02, e))); 
        setm(G.rnose, H @ tr(*D.NOSE)); setm(G.rmouth, H @ tr(D.NOSE[0] - .010, 0, D.NOSE[2] - .004 - .01 * yw))
        nk, hd = J['neck'], J['head']; ax = hd - nk; ax = ax / np.linalg.norm(ax); y_ = np.array([0, 1., 0]); x_ = np.cross(y_, ax); x_ /= np.linalg.norm(x_); Q = np.eye(4); Q[:3, 0], Q[:3, 1], Q[:3, 2], Q[:3, 3] = x_, np.cross(ax, x_), ax, nk + ax * .035; k = float(P.back((t - P.SW3[0] - .2) / .5)) * (1 - .16 * P.lie(t) * (1 - P.lift(t))); setm(G.rscarf, O @ Q @ sc(.160 * max(.01, k), .156 * max(.01, k), .16 * max(.01, k)))
        if sk_on:
            for o, i, q in G.bones:
                M = np.eye(4); a = A[i]; ln = np.linalg.norm(a[:, 0]); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = a[:, 0] / ln, a[:, 1], a[:, 2], Oo[i]
                if q is None: M[:3, 0] = a[:, 0]
                elif q != 'skull': M = M @ tr(q[0] * ln, 0, q[1]) @ sc(q[2])
                setm(o, O @ M)
    for i, (o, c, f_) in enumerate(G.panes): u = P.pane(i, t); show(o, u > 0); u and setm(o, tr(*(np.array([X, 0, 0]) + c + f_ * (1 - u) * .45 + np.array([0, 0, .03 * math.exp(-max(0, t - P.PANES[i] - .24) * 14) * (u >= 1)]))))
