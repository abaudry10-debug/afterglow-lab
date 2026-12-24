"""La boîte à outils Blender : maillages, matières, semis, brume, portes, chiens, réglages de rendu (reprise et simplifiée de exact-ai/scene.py)."""
import math, warnings
import bpy
import numpy as np
from mathutils import Matrix
import plan as P, toy, dog as D
from geom import *
warnings.filterwarnings('ignore')
sm, ramp, lerp = P.sm, P.ramp, P.lerp
rot, tr, sc = toy.rot, toy.tr, toy.sc
class Bag: pass
G = Bag(); G.tick = []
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

def grp(n, g, *inp): q = n.t.nodes.new('ShaderNodeGroup'); q.node_tree = g; [n.set(q, i, v) for i, v in enumerate(inp)]; return q
def bsdf(n, col, rough=.6, **kw):
    b = n('BsdfPrincipled'); n.set(b, 'Base Color', col); n.set(b, 'Roughness', rough)
    for k, v in kw.items(): n.set(b, k.replace('_', ' '), v)
    return b
def fogsetup(col, dens, start=3., glow=None, gdir=(1, 0, 0), gpow=6., height=None, mx=.96):
    """brume selon la distance (rayons de la caméra seulement), teintée vers le soleil ; height = (z0, z1) : plus dense en bas"""
    g = bpy.data.node_groups.new('FOG', 'ShaderNodeTree'); g.interface.new_socket('S', in_out='INPUT', socket_type='NodeSocketShader'); g.interface.new_socket('S', in_out='OUTPUT', socket_type='NodeSocketShader'); n = N(g); i, o = g.nodes.new('NodeGroupInput'), g.nodes.new('NodeGroupOutput')
    d = n.m('MAXIMUM', n.m('SUBTRACT', n('CameraData').outputs['View Distance'], start), 0.); geo = n('NewGeometry')
    if height: z = n('SeparateXYZ', geo.outputs['Position']).outputs[2]; d = n.m('MULTIPLY', d, n.m('SUBTRACT', 1., n.m('MULTIPLY', n.rampf(z, *height), .85)))
    f = n.m('SUBTRACT', 1., n.m('EXPONENT', n.m('MULTIPLY', d, -float(dens)))); c = tuple(col)
    if glow is not None: s = n('VectorMath', geo.outputs['Incoming'], tuple(-np.array(gdir)), operation='DOT_PRODUCT').outputs['Value']; c = n.mix(n.m('POWER', n.m('MAXIMUM', s, 0.), gpow), c, tuple(glow))
    f = n.m('MULTIPLY', n.m('MULTIPLY', f, mx), n('LightPath').outputs['Is Camera Ray']); g.links.new(n('MixShader', f, i.outputs[0], n('Emission', c, 1.)).outputs[0], o.inputs[0]); G.fog = g
def out(n, s, fog=True, disp=None):
    if fog and getattr(G, 'fog', None): s = grp(n, G.fog, s)
    if getattr(G, 'clip', None) is not None: s = n('MixShader', n('NewGeometry').outputs['Backfacing'], s, n('Emission', (1., .62, .22), 2.2))  # la coupe rayonne : on ne voit jamais l'intérieur creux
    if getattr(G, 'clip', None) is not None: s = n('MixShader', n.m('LESS_THAN', n('SeparateXYZ', n('NewGeometry').outputs['Position']).outputs[0], float(G.clip)), s, n('BsdfTransparent'))
    n('OutputMaterial', s)
def newmat(name): m = bpy.data.materials.new(name); return m, newtree(m)
def mat(name, col, rough=.6, fog=True, attr=False, trans=0, emit=None, bump=None, **kw):
    """bump = (échelle, force, détail) : relief de surface procédural"""
    m, n = newmat(name); c = n('Attribute', attribute_name='col').outputs['Color'] if attr else tuple(col)
    if emit is not None: s = n('Emission', c, emit)
    else:
        s = bsdf(n, c, rough, **kw)
        if bump: b = n('Bump'); b.inputs['Strength'].default_value = bump[1]; b.inputs['Distance'].default_value = .02; n.set(b, 'Height', n('TexNoise', n('TexCoord').outputs['Object'], None, bump[0], bump[2], .6)); n.set(s, 'Normal', b)
        if trans: s = n('MixShader', trans, s, n('BsdfTranslucent', c))
    out(n, s, fog); return m
def stone(name, c1, c2, scale=1.4, rough=(.5, .9), wet=0., brick=None, moss=None, bump=.6, fog=True):
    """pierre : deux teintes, fissures, joints ; wet : flaques (plat = miroir) ; moss : mousse sur le dessus"""
    m, n = newmat(name); pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, scale, 8., .62); c = n.mix(n.rampf(no.outputs[0], .3, .7), c1, c2); h = no.outputs[0]
    if brick: br = n('TexBrick', n('VectorMath', pos, brick[0], operation='MULTIPLY')); br.inputs['Mortar Size'].default_value = brick[1]; br.inputs['Mortar Smooth'].default_value = .4; br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.62, .62, .62, 1); br.inputs['Mortar'].default_value = (.12, .12, .12, 1); br.inputs['Scale'].default_value = 1.; mx = n.t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; n.set(mx, 0, 1.); n.set(mx, 6, c); n.set(mx, 7, br.outputs[0]); c = mx.outputs[2]; h = n.m('ADD', n.m('MULTIPLY', h, .5), n.m('MULTIPLY', n.m('SUBTRACT', 1., br.outputs[1]), .8))
    nz = n('SeparateXYZ', n('NewGeometry').outputs['Normal']).outputs[2]
    if moss is not None: f = n.m('MULTIPLY', n.rampf(nz, .2, .9), n.rampf(n('TexNoise', pos, None, 2.3, 5., .7).outputs[0], .42, .58)); c = n.mix(f, c, tuple(moss))
    r = n('MapRange', no.outputs[0], .3, .7, rough[0], rough[1]).outputs[0]; b = n('Bump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .05; hh = h
    if wet: pd = n.m('MULTIPLY', n.rampf(n('TexNoise', pos, None, .75, 3., .5).outputs[0], .56 - .16 * wet, .60 - .10 * wet), n.rampf(nz, .9, .98)); hh = n.mix(pd, h, (.9, .9, .9)); r = n.mix(pd, r, (.03, .03, .03)); dk = n.t.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; n.set(dk, 0, n.m('MULTIPLY', pd, .75)); n.set(dk, 6, c); n.set(dk, 7, (.35, .35, .38)); c = dk.outputs[2]
    n.set(b, 'Height', hh); s = bsdf(n, c, r); n.set(s, 'Normal', b); out(n, s, fog); return m
def add(name, parts, m, smooth=True, M=None):
    """parts : liste de (V, F[, couleur]) en un seul objet"""
    qs = [p if len(p) > 2 else (*p, (1, 1, 1)) for p in parts]; k4 = [(V, F if np.shape(F)[1] == 4 else np.c_[np.asarray(F), np.asarray(F)[:, 2]], c) for V, F, c in qs]
    V, F, C, _ = join(k4); tri_ = (F[:, 2] == F[:, 3]).all(); F = F[:, :3] if tri_ else F; o = obj(name, mkmesh(name, V, F, m, smooth, C))
    if M is not None: setm(o, M)
    return o
def cube(c, h, rz=0.): V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * h; q = math.cos(rz), math.sin(rz); V = np.stack([V[:, 0] * q[0] - V[:, 1] * q[1], V[:, 0] * q[1] + V[:, 1] * q[0], V[:, 2]], 1) + c; return V, np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [1, 5, 7, 3], [0, 2, 6, 4]])
def bev(c, h, r=.03, rz=0., seg=2):
    V, F = rbox((0, 0, 0), h, min(r, min(h) * .9), seg); q = math.cos(rz), math.sin(rz); return np.stack([V[:, 0] * q[0] - V[:, 1] * q[1], V[:, 0] * q[1] + V[:, 1] * q[0], V[:, 2]], 1) + np.array(c), F
def gridm(X, Y, Z): nx, ny = X.shape; i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); k = (i * ny + j).ravel(); return np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([k, k + ny, k + ny + 1, k + 1], 1)
def scatter(name, protos, pos, idx, rz, scale, shadow=True):
    coll = bpy.data.collections.new(name)
    for k, me in enumerate(protos): coll.objects.link(bpy.data.objects.new(f'{name}_{k:02d}', me))
    n_ = len(pos); me = bpy.data.meshes.new(name + 'P'); me.vertices.add(n_); me.vertices.foreach_set('co', np.asarray(pos, np.float32).ravel())
    for a, k, d in (('idx', 'INT', np.asarray(idx, np.int32)), ('rz', 'FLOAT', np.asarray(rz, np.float32)), ('sc', 'FLOAT', np.broadcast_to(np.asarray(scale, np.float32), n_).copy())): me.attributes.new(a, k, 'POINT').data.foreach_set('value', d)
    o = obj(name, me); g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); nn = g.nodes.new; a, b = nn('NodeGroupInput'), nn('NodeGroupOutput')
    i = nn('GeometryNodeInstanceOnPoints'); ci = nn('GeometryNodeCollectionInfo'); ci.inputs[0].default_value = coll; ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    def na(nm, k): q = nn('GeometryNodeInputNamedAttribute'); q.data_type = k; q.inputs[0].default_value = nm; return q.outputs[0]
    c = nn('ShaderNodeCombineXYZ'); l = g.links.new; l(na('rz', 'FLOAT'), c.inputs[2]); mp = nn('GeometryNodeMeshToPoints'); l(a.outputs[0], mp.inputs[0]); l(mp.outputs[0], i.inputs['Points']); l(ci.outputs[0], i.inputs['Instance']); i.inputs['Pick Instance'].default_value = True; l(na('idx', 'INT'), i.inputs['Instance Index']); er = nn('FunctionNodeEulerToRotation'); l(c.outputs[0], er.inputs[0]); l(er.outputs[0], i.inputs['Rotation']); l(na('sc', 'FLOAT'), i.inputs['Scale']); l(i.outputs[0], b.inputs[0])
    o.modifiers.new('g', 'NODES').node_group = g; o.visible_shadow = shadow; return o
def sun(d, e, col, ang=.01):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = e; l.color = col; l.angle = ang; o = obj('sun', l); z = np.array(d, float); z /= np.linalg.norm(z); x = np.cross([0, 0, 1], z); x /= np.linalg.norm(x); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2] = x, np.cross(z, x), z; setm(o, M); return o
def lamp(p, e, col, r=.1, kind='POINT', size=None, look=None):
    l = bpy.data.lights.new('l', kind); l.energy = e; l.color = col; o = obj('l', l)
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
    else: l.shadow_soft_size = r; o.visible_glossy = False
    M = np.eye(4)
    if look is not None: z = -np.array(look, float); z /= np.linalg.norm(z); x = np.cross([0, 0, 1.0001], z) if abs(z[2]) < .99 else np.array([1., 0, 0]); x /= np.linalg.norm(x); M[:3, 0], M[:3, 1], M[:3, 2] = x, np.cross(z, x), z
    M[:3, 3] = p; setm(o, M); return o
def sky(fn, amb=None, st=1.):
    """fn(n, v, z) → couleur du ciel. Dôme visible par la caméra (le film est transparent) + monde pour la lumière et les reflets"""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); n = N(w.node_tree); v = n('TexCoord').outputs['Generated']; c = fn(n, v, n('SeparateXYZ', v).outputs[2]); G.wbg = n('Background', c, st); n('OutputWorld', G.wbg); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 512
    m, n = newmat('ciel'); v = n('VectorMath', n('NewGeometry').outputs['Incoming'], None, operation='SCALE'); v.inputs[3].default_value = -1.; v = v.outputs[0]; em = n('Emission', fn(n, v, n('SeparateXYZ', v).outputs[2]), 1.); n('OutputMaterial', em); G.dome = obj('dome', mkmesh('dome', *ball((0, 0, 0), 4000, 32), m)); o = G.dome
    for a in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow', 'visible_volume_scatter'): setattr(o, a, False)
def addc(n, a, b, f=1.): q = n.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'ADD'; n.set(q, 0, f); n.set(q, 6, a); n.set(q, 7, b); return q.outputs[2]
def scol(n, c, k): q = n('VectorMath', c, None, operation='SCALE'); n.set(q, 3, k); return q.outputs[0]
def dotp(n, v, d): d = np.array(d, float); d /= np.linalg.norm(d); return n.m('MAXIMUM', n('VectorMath', v, tuple(d), operation='DOT_PRODUCT').outputs['Value'], 0.)
def clouds(n, v, z, scale=1.2, a=.5, b=.72, lo=.02, hi=.16): zz = n.m('ADD', n.m('MAXIMUM', z, 0.), .11); s = n('SeparateXYZ', v); t = n('TexNoise', n('CombineXYZ', n.m('DIVIDE', s.outputs[0], zz), n.m('DIVIDE', s.outputs[1], zz), 0.), None, scale, 7., .56); t.inputs['Distortion'].default_value = .35; return n.m('MULTIPLY', n.rampf(t.outputs[0], a, b), n.rampf(z, lo, hi))

# ── la porte : cadre, battants, et une ouverture qui laisse un trou transparent (compose.py y met le monde suivant) ──
def holemat(col, e):
    m, n = newmat('trou'); s = n('MixShader', n('LightPath').outputs['Is Camera Ray'], n('Emission', tuple(col), e), n('Holdout')); n('OutputMaterial', s); return m
def quadyz(x, y, z0, z1): return np.array([[x, y, z0], [x, -y, z0], [x, -y, z1], [x, y, z1]], float), np.array([[0, 1, 2, 3]])
def add_door(k, frame, leaf, metal, light, e=3., style='classic'):
    x = P.X[k]; o = P.DW / 2; h = P.DH; p = []; t = .15
    for sd in (-1, 1): p += [bev((x, sd * (o + t), h / 2 + .05), (.15, t, h / 2 + .05), .025), bev((x, sd * (o + t), .2), (.21, t + .06, .2), .03), bev((x, sd * (o + t), h - .05), (.19, t + .04, .07), .02)]
    p += [bev((x, 0, h + t), (.17, o + 2 * t + .06, t), .03), bev((x, 0, h + 2 * t + .06), (.25, o + 2 * t + .18, .07), .03)]
    if style == 'classic': V, F = lathe([(.001, 0), (.42, .02), (.40, .10), (.22, .30), (.001, .38)], 4, (0, 0, 0)); V = V @ rot('z', math.pi / 4)[:3, :3].T * [.35, 3.4, 1.05]; p.append((V + [x, 0, h + 2 * t + .13], F))
    add('cadre', p, frame, style != 'classic'); obj('trou', mkmesh('trou', *quadyz(x, o, 0, h), holemat(light, e)))
    L = []
    for sd in (-1, 1):
        q = [bev((0, -.5 * sd * P.DW / 2, h / 2), (.032, P.DW / 4 - .006, h / 2 - .02), .012)]
        for z, hz in ((.62, .42), (1.62, .42), (2.55, .36)): q += [bev((0, -.5 * sd * P.DW / 2, z), (.045, .30, hz), .02), bev((0, -.5 * sd * P.DW / 2, z), (.058, .22, hz - .09), .02)]
        a = add('battant', q, leaf); b = add('poignee', [(*ball((0, -sd * .86, 1.42), (.10, .045, .045), 12), (1, 1, 1)), (*tube((-.085, -sd * .86, 1.42), (-.085, -sd * .72, 1.42), .017, .015, 8), (1, 1, 1)), (*tube((.085, -sd * .86, 1.42), (.085, -sd * .72, 1.42), .017, .015, 8), (1, 1, 1))], metal); L.append((sd, a, b))
    def tick(t_):
        a = P.door(k, t_) * math.radians(118)
        for sd, u, v in L: M = tr(x - .10, sd * o, 0) @ rot('z', -sd * a); setm(u, M); setm(v, M)
    G.tick.append(tick)
# ── les chiens ──
def add_toy(clip=None):
    G.clip = clip
    M = {}
    for n_, r, kw in (('coat', .32, {}), ('cream', .4, {}), ('red', .45, {}), ('gold', .4, {}), ('screen', .1, {}), ('black', .2, {})): M[n_] = mat('j' + n_, lin(toy.COL[n_]), r, Coat_Weight=.6, Coat_Roughness=.12, **kw)
    G.clip = None
    q = [(obj(n_, mkmesh(n_, *rbox(c, h, r, 4), M[m])), g_) for n_, c, h, r, m, g_ in toy.TOY]
    def tick(t): gr = toy.groups(P.body(t), t); [setm(o, gr[g_]) for o, g_ in q]
    G.tick.append(tick)
def add_dog(fur=0, state=None, scale=1., look=None, fine=1., clip=None):
    """fur = nombre de poils (0 : pelage sculpté, sans poils) ; clip : rien avant la porte d'entrée (x < clip)"""
    G.clip = clip
    R_ = D.Real(max(fur, 1000)); m, n = newmat('corps'); at = n('Attribute', attribute_name='col').outputs['Color']; rp = n('Attribute', attribute_name='rest').outputs['Vector']; tx = n('TexNoise', n('VectorMath', rp, (1, 2.2, 2.2), operation='MULTIPLY'), None, 26., 5., .6); c = n.mix(tx.outputs[0], n.mix(.5, at, (.05, .015, .004)), at); s = bsdf(n, c, .7); b = n('Bump'); b.inputs['Strength'].default_value = .7; b.inputs['Distance'].default_value = .012; n.set(b, 'Height', tx); n.set(s, 'Normal', b); out(n, s)
    me = mkmesh('corps', R_.V, R_.F, m, True, R_.col); me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', R_.V.astype(np.float32).ravel()); body = obj('corps', me)
    if fur:
        m, n = newmat('poil'); at = n('Attribute', attribute_name='hc').outputs['Color']; hi = n('HairInfo'); c = n.mix(n.rampf(hi.outputs['Intercept'], 0., .8), n.mix(.5, at, (.03, .012, .005)), at); s = n('MixShader', .30, bsdf(n, c, .5, Specular_IOR_Level=.35), n('BsdfTranslucent', c)); out(n, s)
        hc = bpy.data.hair_curves.new('poil'); nh = len(R_.root); hc.add_curves([4] * nh); hc.materials.append(m); a = hc.attributes.new('hc', 'FLOAT_COLOR', 'CURVE'); a.data.foreach_set('color', np.c_[R_.hc, np.ones(nh)].astype(np.float32).ravel()); a = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.tile(np.array([.0015, .0014, .0010, .0002], np.float32) * fine, nh)); fo = obj('poil', hc)
    red, gold, blk = mat('collier', lin('#c81e2c'), .5, bump=(90., .4, 2.)), mat('medaille', lin('#ffb81f'), .25, Metallic=1.), mat('truffe', (.012, .010, .012), .22, bump=(60., .5, 2.))
    a = np.arange(32) / 32 * TAU; b_ = np.arange(10) / 10 * TAU; A, B = np.meshgrid(a, b_, indexing='ij'); rr = .150 + .011 * np.cos(B); V = np.stack([rr * np.cos(A), rr * np.sin(A), .030 * np.sin(B)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(32), np.arange(10), indexing='ij'); F = np.stack([i * 10 + j, (i + 1) % 32 * 10 + j, (i + 1) % 32 * 10 + (j + 1) % 10, i * 10 + (j + 1) % 10], -1).reshape(-1, 4); col = obj('collier', mkmesh('c', V, F, red)); tag = obj('medaille', mkmesh('m', *ball((.165, 0, -.055), (.008, .030, .030), 16), gold))
    eyes = [(sd, obj('oeil', mkmesh('o', *ball((0, 0, 0), .0165, 16), mat('oe', (.02, .008, .004), .05)))) for sd in (1, -1)]; nose = obj('truffe', mkmesh('t', *ball((0, 0, 0), (.022, .028, .020), 16), blk))
    G.clip = None; st = state or P.body
    def tick(t):
        b = st(t); J = D.joints(b, t, look(t) if look else (0., 0.)); X = R_.xf(J); low = min(J[n_ + q][2] for n_ in ('pf', 'pb') for q in 'lr') - .035; low = low * .85 if low > 0 else low; O = tr(b['x'], b['y'], b['z'] - scale * low * (1 - 4 * b['u'] * (1 - b['u']) * b['air'])) @ rot('z', b.get('yaw', 0.)) @ sc(scale); Vb = R_.skin(R_.V, R_.w, X); me.vertices.foreach_set('co', Vb.astype(np.float32).ravel()); me.update(); setm(body, O)
        if fur: pt = R_.fur_at(t, X, np.ones(len(R_.root))); fo.data.attributes['position'].data.foreach_set('vector', pt.astype(np.float32).ravel()); fo.data.update_tag(); setm(fo, O)
        H = O @ R_.headm(X)
        for sd, e in eyes: setm(e, H @ tr(*D.EYE[sd]))
        setm(nose, H @ tr(*D.NOSE)); u = J['head'] - J['chest']; u /= np.linalg.norm(u); x = np.array([u[2], 0, -u[0]]); x /= np.linalg.norm(x); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2] = x, np.cross(u, x), u; M[:3, 3] = J['neck'] * .55 + J['chest'] * .45 + u * .045; setm(col, O @ M); setm(tag, O @ M)
    G.tick.append(tick); return R_
def campose(o, p, f, u, fov_y):
    r = np.cross(f, u); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = r, u, -f, p; setm(o, M); o.data.sensor_fit = 'VERTICAL'; o.data.angle_y = 2 * math.atan(fov_y)
def key(col, e, off=(-1.7, 1.2, 1.9), r=.45):  # lumière d'appoint qui suit Pixel
    l = lamp((0, 0, 0), e, col, r); G.tick.append(lambda t: setm(l, tr(P.dogx(t) + off[0], off[1], off[2]))); return l
