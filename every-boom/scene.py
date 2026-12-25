"""Le désert dans Blender, du plus pauvre (version 6) au plus riche (version 15), et la scène finale (16).
Même lieu, même cadre : chaque version ajoute ses éléments. Usage : importé par plates.py."""
import math, os, sys
import bpy
import numpy as np
from mathutils import Matrix
import decor_geo as g, plan as P
from decor_geo import lin, fb, ridge, sm, TAU
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(12)


def mesh(name, V, F, m=None, smooth=True, col=None, attrs=None):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); k = F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32))
    if col is not None: me.attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[np.broadcast_to(col, (len(V), 3)), np.ones(len(V))].astype(np.float32).ravel())
    for a, q in (attrs or {}).items(): me.attributes.new(a, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(q, np.float32).ravel())
    if m: me.materials.append(m)
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(F), smooth)); return me
def obj(name, data, M=None):
    o = bpy.data.objects.new(name, data); bpy.context.scene.collection.objects.link(o)
    if M is not None: o.matrix_world = Matrix(np.asarray(M).tolist())
    return o
def setm(o, M): o.matrix_world = Matrix(np.asarray(M).tolist())
class N:
    def __init__(s, t): s.t = t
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
    def m(s, op, a, b=None, c=None): return s('Math', a, b, c, operation=op)
    def mix(s, f, a, b, mode='MIX'): n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; s.set(n, 0, f); s.set(n, 6, a); s.set(n, 7, b); return n.outputs[2]
    def ramp(s, x, a, b, lo=0., hi=1.): return s('MapRange', x, a, b, lo, hi, interpolation_type='SMOOTHSTEP')
    def noise(s, pos, scale, det=6., rough=.6, mul=None):
        if mul is not None: pos = s('VectorMath', pos, mul, operation='MULTIPLY')
        return s('TexNoise', pos, None, scale, det, rough).outputs[0]
def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, N(m.node_tree)
def bsdf(n, col, rough=.7, **kw):
    b = n('BsdfPrincipled'); n.set(b, 'Base Color', col); n.set(b, 'Roughness', rough)
    for k, v in kw.items(): n.set(b, k.replace('_', ' '), v)
    return b
def plain(name, col, rough=.7, attr=False, unlit=False, bump=None, **kw):
    m, n = mat(name); c = tuple(col)
    if attr: c = n.mix(1., n('Attribute', attribute_name='col').outputs['Color'], tuple(col), 'MULTIPLY')
    if unlit: n('OutputMaterial', n('Emission', c, 1.)); return m
    s = bsdf(n, c, rough, **kw)
    if bump: b = n('Bump'); b.inputs['Strength'].default_value = bump[1]; b.inputs['Distance'].default_value = bump[2]; n.set(b, 'Height', n.noise(n('TexCoord').outputs['Object'], bump[0])); n.set(s, 'Normal', b)
    n('OutputMaterial', s); return m


# ── matières du décor ──
def rock_mat(lv, unlit=False):
    m, n = mat('roche'); pos = n('NewGeometry').outputs['Position']; z = n('SeparateXYZ', pos).outputs[2]
    if lv <= 7: c = lin('#c4633a'); n('OutputMaterial', n('Emission', n.mix(n.ramp(n('SeparateXYZ', n('NewGeometry').outputs['Normal']).outputs[0], -.7, .7), lin('#8e3f2c'), lin('#d9784a')), 1.) if unlit else bsdf(n, c, .9)); return m
    w = n.noise(pos, .045, 4.); zz = n.m('ADD', z, n.m('MULTIPLY', w, 5.)); band = n.noise(n('CombineXYZ', 0., 0., zz), .32, 5., .62); fine = n.noise(pos, .5, 9., .62)
    c = n.mix(n.ramp(band, .32, .68), lin('#8a3a22'), lin('#c8713f')); c = n.mix(n.ramp(n.noise(n('CombineXYZ', 5., 0., zz), .55, 3.), .56, .70), c, lin('#e0a873')); c = n.mix(n.ramp(fine, .35, .75), c, n.mix(.5, c, lin('#6d2c1a')))
    st = n.noise(pos, .55, 5., .6, (1., 1., .06)); c = n.mix(n.m('MULTIPLY', n.ramp(st, .52, .72), .62), c, lin('#3d1b14'))     # patine sombre qui coule le long des falaises
    up = n('SeparateXYZ', n('NewGeometry').outputs['Normal']).outputs[2]; c = n.mix(n.m('MULTIPLY', n.ramp(up, .45, .9), .75), c, lin('#c98a58'))
    c = n('HueSaturation', .5, .82 if lv >= 9 else 1., .95, 1., c).outputs[0]
    s = bsdf(n, c, .88, Specular_IOR_Level=.25); b = n('Bump'); b.inputs['Strength'].default_value = .55 if lv >= 9 else .3; b.inputs['Distance'].default_value = .35; n.set(b, 'Height', n.m('ADD', fine, n.m('MULTIPLY', n.noise(pos, 2.6, 8., .65), .4))); n.set(s, 'Normal', b)
    n('OutputMaterial', s); return m
def ground_mat(lv, unlit=False):
    m, n = mat('sol'); pos = n('NewGeometry').outputs['Position']
    if lv <= 7: c = lin('#d9a05b'); n('OutputMaterial', n('Emission', c, 1.) if unlit else bsdf(n, c, .95)); return m
    a, b_, e = n.noise(pos, .22, 7.), n.noise(pos, 2.2, 8., .65), n.noise(pos, 26., 5., .7)
    c = n.mix(n.ramp(a, .35, .65), lin('#b4703f'), lin('#d39a62')); c = n.mix(n.ramp(b_, .42, .72), c, lin('#8f5230')); c = n.mix(n.m('MULTIPLY', n.ramp(e, .45, .75), .5), c, lin('#e4b88a'))
    c = n.mix(n('Attribute', attribute_name='track').outputs['Fac'], c, lin('#c08a5a')); r = .92
    h = n.m('ADD', n.m('MULTIPLY', b_, .5), n.m('MULTIPLY', e, .16))
    if lv >= 14:
        dm = n('Attribute', attribute_name='damp').outputs['Fac']; wt = n('Attribute', attribute_name='water').outputs['Fac']; wf = n.ramp(wt, .35, .65)
        c = n.mix(dm, c, n.mix(1., c, (.30, .27, .26), 'MULTIPLY')); r = n.m('SUBTRACT', .92, n.m('MULTIPLY', dm, .5)); c = n.mix(wf, c, (.012, .010, .009))
        r = n('MapRange', wf, 0., 1., r, .018).outputs[0]; h = n.m('MULTIPLY', h, n.m('SUBTRACT', 1., wf))
    s = bsdf(n, c, r, Specular_IOR_Level=.5 if lv >= 14 else .2); b = n('Bump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .035; n.set(b, 'Height', h); n.set(s, 'Normal', b); n('OutputMaterial', s); return m


# ── sol ──
def road(y): return .55 + .9 * np.sin(np.asarray(y) * .045 + .4) + .0009 * np.clip(np.asarray(y), 0, None) ** 2 * .3
def height(x, y, lv, fin=False):
    if lv <= 8: return np.zeros(np.broadcast(x, y).shape) + (.05 * fb(x * .2, y * .2, 0, 3) if lv == 8 else 0)
    z = .13 * fb(x * .16, y * .16, 3., 4) + .028 * fb(x * .9, y * .9, 1., 4) + .006 * fb(x * 5, y * 5, 2., 3)
    d = x - road(y); rut = np.exp(-((np.abs(d) - .72) / .20) ** 2); mid = np.exp(-(d / .95) ** 4); z = z * (1 - .6 * mid) - .055 * rut * (1 + .5 * fb(x * .7, y * .7, 5., 3)) + .02 * np.exp(-((np.abs(d) - 1.15) / .18) ** 2)
    z += .008 * np.sin((x * .5 + y * 5.5 + 1.6 * fb(x * .5, y * .5, 7., 3))) * sm((np.abs(d) - 1.3) / .6) * (1 / (1 + (np.abs(y + 6) / 14) ** 2))
    r = np.hypot(x, y); z += .5 * sm((r - 60) / 200) * fb(x * .02, y * .02, 9., 3)
    for b in ((P.BTN[0], P.BTN[1], .75), (P.BAR[0], P.BAR[1], .5)) if not fin else ((P.BTNF[0], P.BTNF[1], .8), (0., 0., 7.)): k = np.exp(-(np.hypot(x - b[0], y - b[1]) / b[2]) ** 4); z = z * (1 - k) + (.03 if fin else 0) * k
    return z
def ground(lv, cam, nx=1300, ny=1500, unlit=False, fin=False):
    if lv <= 7: nx, ny = 14, 18
    d = np.geomspace(1.0 if not fin else .55, 900, ny); a = np.linspace(-.52, .52, nx); D, A = np.meshgrid(d, a, indexing='ij'); X = cam['pos'][0] + D * A * (1.15); Y = cam['pos'][1] + D
    if lv <= 7: r = np.random.default_rng(2); X = X + r.normal(0, .02, X.shape) * D; Z = r.normal(0, .012, X.shape) * np.minimum(D, 12)
    else: Z = height(X, Y, lv, fin)
    at = {}
    if lv >= 14:
        lev = WATER_F if fin else WATER; dz = Z - lev(X, Y); at = dict(water=sm(.5 - dz / .010), damp=sm(1 - dz / .085) * .95 + .0); Z = np.where(dz < 0, lev(X, Y), Z)
    else: at = dict(damp=np.zeros(X.shape), water=np.zeros(X.shape))
    at['track'] = np.exp(-((X - road(Y)) / 1.3) ** 4) * .55 * (np.abs(X - road(Y)) < 3)
    o = obj('sol', mesh('sol', np.stack([X, Y, Z], -1).reshape(-1, 3), g.gridf(ny, nx)[:, ::-1], ground_mat(lv, unlit), lv >= 8, attrs=at)); return o
def WATER(x, y): return -.052 + 0 * x
def WATER_F(x, y): return .012 + 0 * x


# ── semis d'éléments répétés ──
def scatter(name, protos, pos, idx, rz, sc):
    coll = bpy.data.collections.new(name)
    for k, me in enumerate(protos): coll.objects.link(bpy.data.objects.new(f'{name}_{k:02d}', me))
    n_ = len(pos); me = bpy.data.meshes.new(name + 'P'); me.vertices.add(n_); me.vertices.foreach_set('co', np.asarray(pos, np.float32).ravel())
    for a, k, d in (('idx', 'INT', np.asarray(idx, np.int32)), ('rz', 'FLOAT', np.asarray(rz, np.float32)), ('sc', 'FLOAT', np.broadcast_to(np.asarray(sc, np.float32), n_).copy())): me.attributes.new(a, k, 'POINT').data.foreach_set('value', d)
    o = obj(name, me); t = bpy.data.node_groups.new(name, 'GeometryNodeTree'); t.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); t.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); nn = t.nodes.new; l = t.links.new
    a, b = nn('NodeGroupInput'), nn('NodeGroupOutput'); i = nn('GeometryNodeInstanceOnPoints'); ci = nn('GeometryNodeCollectionInfo'); ci.inputs[0].default_value = coll; ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    def na(nm, k): q = nn('GeometryNodeInputNamedAttribute'); q.data_type = k; q.inputs[0].default_value = nm; return q.outputs[0]
    c = nn('ShaderNodeCombineXYZ'); l(na('rz', 'FLOAT'), c.inputs[2]); mp = nn('GeometryNodeMeshToPoints'); l(a.outputs[0], mp.inputs[0]); l(mp.outputs[0], i.inputs['Points']); l(ci.outputs[0], i.inputs['Instance']); i.inputs['Pick Instance'].default_value = True
    l(na('idx', 'INT'), i.inputs['Instance Index']); l(c.outputs[0], i.inputs['Rotation']); l(na('sc', 'FLOAT'), i.inputs['Scale']); l(i.outputs[0], b.inputs[0]); o.modifiers.new('g', 'NODES').node_group = t; return o
def place(n, cam, dmin, dmax, seed, pw=1.0, spread=.44, keep=None):
    """points au hasard dans le champ de la caméra, plus serrés de près"""
    r = np.random.default_rng(seed); d = dmin + (dmax - dmin) * r.random(n) ** pw; a = r.uniform(-spread, spread, n); x = cam['pos'][0] + d * a; y = cam['pos'][1] + d
    k = np.ones(n, bool)
    if keep is not None: k = keep(x, y, r)
    return x[k], y[k]


# ── objets ──
def mpos(M): return np.asarray(M, float)
def rotz(a): c, s = math.cos(a), math.sin(a); M = np.eye(4); M[:2, :2] = [[c, -s], [s, c]]; return M
def tr(x, y, z): M = np.eye(4); M[:3, 3] = (x, y, z); return M
def scl(k): return np.diag([k, k, k, 1.])
def lathe(prof, n=64):
    p = np.asarray(prof, float); a = np.arange(n) / n * TAU; V = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (n, 1))], -1).reshape(-1, 3); return V, g.gridf(n, len(p), True)
def tube(A, B, r0, r1=None, n=10):
    A, B = np.array(A, float), np.array(B, float); d = B - A; l = np.linalg.norm(d); d /= l; x = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x); V, F = lathe([(0, 0), (r0, 0), (r1 or r0, l), (0, l)], n); return A + V[:, :1] * x + V[:, 1:2] * y + V[:, 2:] * d, F
def join(ps):
    V, F, n = [], [], 0
    for v, f in ps: V.append(v); F.append(np.asarray(f) + n); n += len(v)
    return np.concatenate(V), np.concatenate(F)
def box(c, h, rz=0.):
    V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * h; q = math.cos(rz), math.sin(rz); V = np.stack([V[:, 0] * q[0] - V[:, 1] * q[1], V[:, 0] * q[1] + V[:, 1] * q[0], V[:, 2]], 1) + c
    return V, np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])
BR, BH = .31, .92                             # le baril : rayon, hauteur
def barrel_prof(d=1):
    if not d: return [(0, 0), (BR, 0), (BR, BH), (0, BH)]
    p = [(0, .02), (BR - .025, .02), (BR - .02, 0), (BR + .008, 0), (BR + .010, .022), (BR, .03)]
    for z in (BH * .34, BH * .66): p += [(BR, z - .035)] + [(BR + .016 * math.cos((q - .5) * math.pi), z + (q - .5) * .05) for q in np.linspace(0, 1, 7)] + [(BR, z + .035)]
    return p + [(BR, BH - .03), (BR + .010, BH - .022), (BR + .008, BH), (BR - .02, BH), (BR - .025, BH - .02), (0, BH - .02)]
def barrel_mat(lv, unlit=False):
    if lv <= 7: return plain('baril', lin('#e0281e'), .5, unlit=unlit)
    m, n = mat('baril'); p = n('TexCoord').outputs['Object']; x, y, z = n('SeparateXYZ', p).outputs[:3]; a = n.noise(p, 6., 9., .7); c = n.mix(n.ramp(n.noise(p, 2.5, 5.), .35, .7), lin('#c8160f'), lin('#e8321f'))
    bd = n.m('MULTIPLY', n('MapRange', z, BH * .41, BH * .415).outputs[0], n('MapRange', z, BH * .59, BH * .585).outputs[0]); c = n.mix(bd, c, lin('#f2ead8'))
    # la flamme de danger, dessinée dans la bande : une goutte
    fz = n.m('DIVIDE', n.m('SUBTRACT', z, BH * .43), BH * .14); wd = n.m('MULTIPLY', n.m('SQRT', n.m('MAXIMUM', fz, 0.)), n.m('SUBTRACT', 1., fz)); fl = n.m('MULTIPLY', n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', x, n.m('MULTIPLY', n.m('SINE', n.m('MULTIPLY', fz, 5.)), .012))), n.m('MULTIPLY', wd, .13)), n.m('LESS_THAN', y, 0.)); c = n.mix(fl, c, (.01, .01, .01))
    if lv >= 9:
        ed = n.m('ADD', a, n.m('MULTIPLY', n.ramp(z, .10, 0.), .16)); ru = n.ramp(ed, .56, .64); c = n.mix(ru, c, n.mix(n.noise(p, 22., 4.), lin('#3a1a0e'), lin('#8a4520'))); c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(p, 1.4, 4.), .4, .7), .35), c, lin('#b98a5e'))
        s = bsdf(n, c, n('MapRange', ru, 0., 1., .32, .85).outputs[0], Coat_Weight=.25, Coat_Roughness=.25); b = n('Bump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .01; n.set(b, 'Height', n.m('SUBTRACT', 0., ed)); n.set(s, 'Normal', b)
    else: s = bsdf(n, c, .4)
    n('OutputMaterial', s); return m
def barrel_mesh(lv, unlit=False): V, F = lathe(barrel_prof(lv >= 8), 8 if lv <= 7 else 96); return mesh('baril', V, F, barrel_mat(lv, unlit), lv >= 8)


def button(lv, unlit=False, at=None):
    """socle rayé jaune et noir, gros dôme rouge : renvoie l'objet mobile"""
    k = P.BTN_H; hz, n = mat('rayures'); p = n('NewGeometry').outputs['Position']; x, y, z = n('SeparateXYZ', p).outputs[:3]; st = n.m('GREATER_THAN', n.m('SINE', n.m('MULTIPLY', n.m('ADD', n.m('ADD', x, y), z), 26.)), 0.); c = n.mix(st, lin('#1c1a18'), lin('#f5b50f'))
    if lv >= 9: c = n.mix(n.ramp(n.noise(p, 9., 9., .7), .52, .68), c, lin('#7a5a3c'))
    n('OutputMaterial', n('Emission', c, 1.) if unlit else bsdf(n, c, .5))
    ds = 10 if lv <= 7 else 96; V, F = lathe([(0, -.12), (.60, -.12), (.60, k * .52), (.55, k * .60), (0, k * .60)] if lv <= 7 else [(0, -.12), (.62, -.12), (.62, .03), (.60, .05), (.60, k * .50), (.585, k * .57), (.55, k * .60), (0, k * .60)], ds); obj('socle', mesh('socle', V, F, hz, lv >= 9 and False), tr(*(P.BTNF if lv == 16 else P.BTN)))
    q = np.linspace(0, 1, 5 if lv <= 7 else 24); pr = [(.50, k * .45)] + [(.50 * math.cos(a * math.pi / 2) ** .55 if a < 1 else 0, k * .62 + k * .38 * math.sin(a * math.pi / 2)) for a in q]
    red = plain('rouge', lin('#e8140e'), .25, unlit=unlit, Coat_Weight=.6, Coat_Roughness=.1) if not unlit else plain('rouge', lin('#e8281e'), unlit=True); V, F = lathe(pr, ds); return obj('dome', mesh('dome', V, F, red, lv >= 8), tr(*(P.BTNF if lv == 16 else P.BTN)))


from scene_const import SPR, PAL
class DogVoxel:
    """Pixel en cubes : son sprite extrudé (versions 6 à 8)"""
    def __init__(s, unlit=False):
        px = 1.0 / 14; V, F, C = [], [], []; n = 0
        for r, row in enumerate(SPR):
            for c, ch in enumerate(row):
                if ch == '.': continue
                th = 3.2 if r < 7 else 2.6 if r < 12 else 2.6
                v, f = box(((c - 7.5) * px, 0, (13.5 - r) * px), (px / 2, px * th, px / 2)); V.append(v); F.append(f + n); C.append(np.tile(lin(PAL[ch]), (8, 1))); n += 8
        s.o = obj('pixel', mesh('pixel', np.concatenate(V), np.concatenate(F), plain('voxel', (1, 1, 1), .45, attr=True, unlit=unlit), False, np.concatenate(C)))
    def pose(s, h, base, yaw=.35):
        q = h['pitch']; c, d = math.cos(q), math.sin(q); R = np.eye(4); R[0, 0], R[0, 2], R[2, 0], R[2, 2] = c, -d, d, c; sq = np.diag([1 + h['sq'] * .5, 1, 1 - h['sq'], 1.]); setm(s.o, tr(*base) @ tr(0, 0, h['z']) @ rotz(yaw) @ tr(0, 0, .3) @ R @ tr(0, 0, -.3) @ sq)


def pixel3d():
    """Pixel en métal et vernis (pièces de legendary-sword/pixel.py), pattes et tête articulées"""
    from geom import rbox
    T_ = [('body', (-.06, 0, .40), (.40, .205, .175), .13, 'coat', 'body'), ('belly', (.10, 0, .345), (.27, .175, .155), .12, 'grey', 'body'), ('band', (-.16, 0, .405), (.045, .212, .182), .04, 'grey', 'body'), ('head', (.27, 0, .79), (.225, .275, .215), .10, 'coat', 'head'),
          ('screen', (.455, 0, .80), (.055, .215, .145), .05, 'screen', 'head'), ('muzzle', (.525, 0, .672), (.05, .075, .040), .035, 'grey', 'head'), ('nose', (.578, 0, .697), (.02, .034, .024), .018, 'black', 'head'), ('tail', (-.50, 0, .62), (.034, .034, .15), .03, 'grey', 'tail'), ('tailtip', (-.50, 0, .77), (.052, .052, .052), .05, 'coat', 'tail')]
    for sd in (1, -1):
        T_ += [(f'ear{sd}', (.20, sd * .185, 1.045), (.045, .070, .125), .035, 'coat', f'ear{sd}'), (f'inear{sd}', (.236, sd * .185, 1.04), (.02, .042, .085), .018, 'grey', f'ear{sd}'), (f'bolt{sd}', (.27, sd * .278, .80), (.055, .014, .055), .013, 'grey', 'head')]
        T_ += [(f'eye{sd}', (.512, sd * .085, .815), (.004, .030, .052), .004, 'eye', 'head')]
        for q, x in (('f', .21), ('b', -.33)): T_ += [(f'leg{q}{sd}', (x, sd * .135, .18), (.070, .068, .15), .05, 'coat', f'{q}{sd}'), (f'paw{q}{sd}', (x + .015, sd * .135, .046), (.10, .085, .046), .04, 'grey', f'{q}{sd}')]
    M = dict(coat=plain('px blanc', (.74, .77, .82), .24, Metallic=.35, Coat_Weight=.8, Coat_Roughness=.08, bump=(7., .06, .02)), grey=plain('px gris', (.16, .17, .20), .32, Metallic=.9), screen=plain('px ecran', (.010, .014, .022), .06), black=plain('px noir', (.012, .012, .014), .25), scarf=plain('px rouge', lin('#d42a1e'), .75), eye=plain('px oeil', (.25, .95, 1.), unlit=True), gold=plain('px or', lin('#ffb321'), .25, Metallic=.9))
    q = [(obj(a, mesh(a, *rbox(c, h, r, 5), M[m])), gr) for a, c, h, r, m, gr in T_]; a = np.arange(64) / 64 * TAU
    for R, r, z in ((.185, .050, .62), (.180, .040, .575)):
        b = np.arange(14) / 14 * TAU; A, Bq = np.meshgrid(a, b, indexing='ij'); rr = R + r * np.cos(Bq); V = np.stack([.17 + rr * np.cos(A), 1.05 * rr * np.sin(A), z + .8 * r * np.sin(Bq) + .012 * np.sin(A * 9)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(64), np.arange(14), indexing='ij'); k = i * 14 + j; F = np.stack([k, (i + 1) % 64 * 14 + j, (i + 1) % 64 * 14 + (j + 1) % 14, i * 14 + (j + 1) % 14], -1).reshape(-1, 4)
        q.append((obj('echarpe', mesh('e', V, F, M['scarf'])), 'body'))
    return q
def rx(a): c, s = math.cos(a), math.sin(a); M = np.eye(4); M[1, 1], M[1, 2], M[2, 1], M[2, 2] = c, -s, s, c; return M
def ry(a): c, s = math.cos(a), math.sin(a); M = np.eye(4); M[0, 0], M[0, 2], M[2, 0], M[2, 2] = c, s, -s, c; return M
class Dog3D:
    def __init__(s, scale=.86): s.q = pixel3d(); s.k = scale
    def pose(s, h, base, yaw=.35, walk=None, nod=0., look=0., tail=0.):
        """h = plan.hop(t) ; walk = phase de marche (radians)"""
        R = tr(*base) @ tr(0, 0, h['z']) @ rotz(yaw) @ scl(s.k) @ np.diag([1 + h['sq'] * .5, 1 + h['sq'] * .3, 1 - h['sq'], 1.]); bob = .016 * math.cos(2 * walk) if walk is not None else 0
        Bd = R @ tr(0, 0, .38 + bob) @ ry(-h['pitch']) @ tr(0, 0, -.38); G = {'body': Bd}; G['head'] = Bd @ tr(.18, 0, .62) @ rotz(look) @ ry(.5 * h['pitch'] + nod + (.04 * math.sin(2 * walk + .8) if walk is not None else 0)) @ tr(-.18, 0, -.62); fl = .55 * h['air'] * (h['u'] - .5) * 2 + (.10 * math.sin(2 * walk) if walk is not None else 0)
        for sd in (1, -1): G[f'ear{sd}'] = G['head'] @ tr(.2, sd * .185, .93) @ rx(-sd * .16) @ ry(fl) @ tr(-.2, -sd * .185, -.93)
        G['tail'] = Bd @ tr(-.44, 0, .46) @ rx(tail) @ ry(-.5 + .5 * fl) @ tr(.44, 0, -.46)
        for sd in (1, -1):
            for k, x, ph in (('f', .21, 0.), ('b', -.33, math.pi * .5)):
                a = (-1. if k == 'f' else 1.) * .95 * math.cos(math.pi * (h['u'] - .1)) * h['air']; up = 0
                if walk is not None: p = walk + ph + (0 if sd > 0 else math.pi); a = .42 * math.sin(p); up = .05 * max(0, math.cos(p))
                G[f'{k}{sd}'] = Bd @ tr(x, 0, .33 + up) @ ry(a) @ tr(-x, 0, -.33)
        for o, gr in s.q: setm(o, G[gr])
        s.head = G['head']


def glasses():
    """les lunettes de soleil en gros pixels, posées sur l'écran de Pixel"""
    G_ = ["1111111111111111", "0121111001211110", "0112111001121110", "0111211001112110", "0011110000111100"]; px = .034; V, F, C = [], [], []; n = 0
    for r, row in enumerate(G_):
        for c, ch in enumerate(row):
            if ch != '0': v, f = box((.545, (c - 7.5) * px, .893 - r * px), (.028, px / 2, px / 2)); V.append(v); F.append(f + n); C.append(np.full((8, 3), .85 if ch == '2' else .012)); n += 8
    for sd in (1, -1): v, f = box((.40, sd * .29, .893), (.16, .012, px / 2)); V.append(v); F.append(f + n); C.append(np.full((8, 3), .012)); n += 8
    return obj('lunettes', mesh('lunettes', np.concatenate(V), np.concatenate(F), plain('verre', (1, 1, 1), .12, attr=True, Coat_Weight=1.), False, np.concatenate(C)))


# ── lumière et ciel ──
def world_image(path, strength=1.):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); n = N(w.node_tree); a = np.load(path).astype(np.float32); h, wd = a.shape[:2]; im = bpy.data.images.new('ciel', wd, h, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([a[::-1], np.ones((h, wd), np.float32)]).ravel()); im.pack()
    e = n('TexEnvironment'); e.image = im; n('OutputWorld', n('Background', e.outputs[0], strength)); return w
def world_flat(top, hor, strength=1.):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); n = N(w.node_tree); z = n('SeparateXYZ', n('TexCoord').outputs['Generated']).outputs[2]; n('OutputWorld', n('Background', n.mix(n.ramp(z, 0., .5), tuple(hor), tuple(top)), strength)); return w
def sun(d, e, col, ang=.0093):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = e; l.color = col; l.angle = ang; o = obj('sun', l); z = np.array(d, float); z /= np.linalg.norm(z); x = np.cross([0, 0, 1], z); x /= np.linalg.norm(x); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2] = x, np.cross(z, x), z; setm(o, M); return o
def firelight(p, r, col=(1., .42, .12), e=1000.):
    l = bpy.data.lights.new('feu', 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = obj('feu', l, tr(*p)); o.visible_camera = False; o.visible_glossy = False; return o


def camera(c):
    d = bpy.data.cameras.new('cam'); o = obj('cam', d); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = (1, 0, 0), (0, 0, 1), (0, -1, 0), c['pos']; setm(o, M); d.sensor_fit = 'VERTICAL'; d.sensor_height = 36.; d.lens = c['f'] / P.H * 36.
    d.shift_y = (c['cy'] - P.H / 2) / P.H; d.shift_x = -(c['cx'] - P.W / 2) / P.H; d.clip_end = 5000; d.clip_start = .05; bpy.context.scene.camera = o; return o


MESAS = [(-25, 70, 13, 10, 21, 1), (25.5, 92, 7.5, 7, 31, 2), (36, 100, 11, 9, 20, 6), (-62, 190, 30, 20, 42, 3), (9, 330, 52, 24, 46, 4), (88, 300, 40, 25, 60, 5), (-26, 520, 70, 40, 60, 7), (150, 560, 90, 40, 85, 8), (-190, 480, 90, 40, 90, 9)]


def cached_mesa(q, lod):
    d = os.path.join(HERE, '..', 'film', 'every-boom', 'geo'); os.makedirs(d, exist_ok=True); f = f"{d}/mesa-{'_'.join(map(str, q))}-{lod}.npy"
    if not os.path.exists(f): V, F = g.mesa(*q, lod=lod); np.save(f, V.astype(np.float32))
    return np.load(f), g.gridf(*{0: (9, 5), 1: (64, 24), 2: (1500, 420)}[lod], True)


def build(lv, cam=P.CAM, unlit=False, fin=False, light=False, depot=True):
    """construit la version lv ; renvoie les objets animés"""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; A = {}
    # light : seulement le sol, Pixel et son bouton (le reste vient du décor déjà rendu)
    rk = rock_mat(lv, unlit)
    for q in MESAS if not light else (): far = q[1] > 150; V, F = cached_mesa(q, 0 if lv <= 7 else 1 if lv == 8 else 2); obj('mesa', mesh('mesa', V, F, rk, lv >= 9))
    ground(lv, cam, *((500, 700) if light else ()), unlit=unlit, fin=fin); H = lambda x, y: height(np.asarray(x, float), np.asarray(y, float), lv, fin); wl = (WATER_F if fin else WATER) if lv >= 14 else (lambda x, y: -9. + 0 * x)
    bt = P.BTNF if fin else P.BTN; clear = lambda x, y, r, m=.0: (np.hypot(x - bt[0], y - bt[1]) > .85 + m) & (np.hypot(x - P.BAR[0], y - P.BAR[1]) > (6.5 if fin else .75) + m) & (H(x, y) > wl(x, y) + .004)
    offroad = lambda x, y, r: clear(x, y, r, .3) & (np.abs(x - road(y)) > 1.25 + .5 * r.random(len(x)))
    # cactus
    cg = plain('cactus', lin('#3f7a3a') if lv <= 8 else lin('#5d6f45'), .6, attr=lv >= 9, unlit=unlit, bump=(60., .2, .01) if lv >= 9 else None); cl = 0 if lv <= 7 else 1 if lv == 8 else 2
    for x, y, h, s in ((2.75, -1.2, 2.9, 1) if not fin else (5.6, -15.5, 3.4, 1), (-6.2, 9, 3.6, 2) if not fin else (-9.5, 4, 3.6, 2), (9.5, 19, 4.2, 3), (-3.4, 26, 3.8, 5), (17, 40, 4.6, 4)):
        if light: break
        V, F, C = g.cactus(s, h, cl); obj('cactus', mesh('cactus', V, F, cg, lv >= 8, C), tr(x, y, float(H(x, y))) @ rotz(s * 1.3))
    if lv >= 8 and not light:                 # cailloux
        nr = 900 if lv == 8 else 24000; ro = [mesh('caillou', *g.rock(k, 14 if lv == 8 else 26), plain('caillou', lin('#a8623c') * (.75 + .1 * k), .9, bump=(5., .5, .1)), lv >= 9) for k in range(5)]
        x, y = place(nr, cam, 1.2, 70, 21, 2.4, keep=lambda x, y, r: clear(x, y, r, -.1) & (r.random(len(x)) < np.where(np.abs(x - road(y)) < 1., .45, 1))); r = np.random.default_rng(3); s = .005 + .030 * r.random(len(x)) ** 9 * (1 + np.hypot(x, y + 11) * .10); 
        if lv >= 9: k = r.random(len(x)) < .006; s = np.where(k & (np.abs(x - road(y)) > 1.4), s * 7, s)
        else: s = s * 2.6
        scatter('cailloux', ro, np.stack([x, y, H(x, y) + s * .2], 1), r.integers(0, 5, len(x)), r.uniform(0, 6.28, len(x)), s)
        for x, y, s, k in ((3.1, 2.4, .62, 1), (-3.3, .8, .5, 2), (-4.6, 4.5, 1.1, 3), (5.6, 7.5, 1.3, 4), (-2.35, -6.7, .16, 0), (1.62, -7.0, .20, 3), (2.5, -4.6, .30, 2)): V, F = g.rock(k + 10, 34 if lv == 8 else 120, 1.); obj('rocher', mesh('rocher', V, F, rk if lv == 8 else plain('rocher', lin('#a75c36'), .9, bump=(3., .7, .12)), lv >= 9), tr(x, y, float(H(x, y)) + s * .3) @ rotz(k * 1.9) @ scl(s))
    if lv >= 10 and not light:                # plantes
        gm, n = mat('herbe'); at = n('Attribute', attribute_name='col').outputs['Color']; rn = n('ObjectInfo').outputs['Random']; c = n.mix(rn, lin('#c9a45a'), lin('#a98a48')); c = n.mix(1., at, c, 'MULTIPLY'); n('OutputMaterial', n('MixShader', .35, bsdf(n, c, .7), n('BsdfTranslucent', c)))
        sm_ = plain('sauge', (1, 1, 1), .75, attr=True); gr = [mesh('t', *q[:2], gm, True, q[2]) for q in (g.tuft(k, 80, .30 + .08 * k) for k in range(4))]; sh = [mesh('b', *q[:2], sm_, False, q[2]) for q in (g.shrub(k, 24, .55, 2600) for k in range(4))]
        clump = lambda x, y: fb(x * .35, y * .35, 4., 3) > -.05
        x, y = place(5200, cam, 1.6, 85, 31, 1.7, keep=lambda x, y, r: offroad(x, y, r) & clump(x, y)); r = np.random.default_rng(7); scatter('herbes', gr, np.stack([x, y, H(x, y) - .01], 1), r.integers(0, 4, len(x)), r.uniform(0, 6.28, len(x)), r.uniform(.5, 1.15, len(x)))
        x, y = place(420, cam, 4.5, 160, 37, 1.5, keep=lambda x, y, r: offroad(x, y, r) & (np.abs(x - road(y)) > 2.0)); r = np.random.default_rng(8); scatter('sauges', sh, np.stack([x, y, H(x, y) - .02], 1), r.integers(0, 4, len(x)), r.uniform(0, 6.28, len(x)), r.uniform(.7, 1.5, len(x)))
    if lv >= 12 and not light:                # traces d'humains : poteaux et fils, éolienne, clôture
        wood = plain('bois', lin('#6b4a34'), .85, bump=(14., .6, .02)); metal = plain('tole', (.30, .28, .26), .5, Metallic=.8, bump=(8., .3, .01)); q = []; tops = []
        for i in range(9):
            y = -1 + i * 15.; x = float(road(y)) + 5.2 + .02 * y; h = 6.6; z = float(H(x, y)); q += [tube((x, y, z - .3), (x + .05, y, z + h), .12, .085), box((x + .05, y, z + h - .55), (.95, .05, .06)), box((x + .05, y, z + h - 1.15), (.7, .05, .055))]; q += [tube((x + .05 + a, y, z + h - .5), (x + .05 + a, y, z + h - .34), .03) for a in (-.85, -.45, .45, .85)]; tops.append((x + .05, y, z + h - .34))
        obj('poteaux', mesh('poteaux', *join(q), wood, False)); q = []
        for a, b in zip(tops, tops[1:]):
            for dx in (-.85, -.45, .45, .85): s = np.linspace(0, 1, 13); L = np.stack([a[0] + dx + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s - .75 * 4 * s * (1 - s)], 1); q += [tube(L[i], L[i + 1], .011, None, 4) for i in range(12)]
        obj('fils', mesh('fils', *join(q), plain('fil', (.02, .02, .02), .5)))
        q = []; bx, by = -9.4, 24.; bz = float(H(bx, by)); ht = 9.5
        for sx in (-1, 1):
            for sy in (-1, 1): q.append(tube((bx + sx * 1.15, by + sy * 1.15, bz), (bx + sx * .16, by + sy * .16, bz + ht), .055, .04, 6))
        for k in range(6):
            z0, z1 = k / 6, (k + 1) / 6; w0, w1 = 1.15 - .99 * z0, 1.15 - .99 * z1
            for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): q += [tube((bx + a[0] * w0, by + a[1] * w0, bz + ht * z0), (bx + b[0] * w1, by + b[1] * w1, bz + ht * z1), .018, None, 4), tube((bx + a[0] * w1, by + a[1] * w1, bz + ht * z1), (bx + b[0] * w1, by + b[1] * w1, bz + ht * z1), .024, None, 4)]
        c = np.array([bx, by - .5, bz + ht + .25])
        for k in range(18):
            a = k / 18 * TAU; e, f_ = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)]); V = np.array([c + e * .35 - f_ * .05, c + e * .35 + f_ * .05 + [0, .06, 0], c + e * 1.55 + f_ * .21 + [0, .14, 0], c + e * 1.55 - f_ * .21]); q.append((V, np.array([[0, 1, 2, 3]])))
        q += [tube(c, c + [0, 1.9, 0], .03, None, 6), (np.array([c + [0, 1.5, -.42], c + [0, 2.7, -.6], c + [0, 2.7, .6], c + [0, 1.5, .42]]), np.array([[0, 1, 2, 3]]))]; obj('eolienne', mesh('eolienne', *join(q), metal, False))
        q = []
        for i in range(14): y = -4 + i * 2.6; x = -3.6 - .10 * i - .3 * math.sin(i); z = float(H(x, y)); q.append(tube((x, y, z - .2), (x + rng.normal(0, .05), y + rng.normal(0, .05), z + 1.05), .045, .038, 7)); tops.append((x, y, z))
        P_ = tops[-14:]
        for a, b in zip(P_, P_[1:]): q += [tube((a[0], a[1], a[2] + z), (b[0], b[1], b[2] + z), .006, None, 4) for z in (.38, .68, .98)]
        obj('cloture', mesh('cloture', *join(q), wood, True))
    camera(cam)
    if fin and depot and not light:           # le dépôt : une citerne, une pyramide de barils, des caisses
        bm = barrel_mesh(15); r = np.random.default_rng(6); k = 0
        for n_, z in ((6, 0), (5, 1), (4, 2), (2, 3)):
            for row in range(3 - (z > 1)):
                for i in range(n_): obj('b', bm, tr(-1.9 + (i - (n_ - 1) / 2) * .66 + r.normal(0, .015), -1.2 + row * .66 + r.normal(0, .015), z * BH) @ rotz(r.uniform(0, 6.28)))
        for x, y in ((-4.6, -1.9), (-4.9, -.9), (1.0, -2.3), (.35, -2.0), (5.9, -1.4)): obj('b', bm, tr(x, y, 0) @ rotz(r.uniform(0, 6.28)))
        tk = plain('citerne', lin('#d8d2c4'), .38, Metallic=.25, bump=(3., .25, .03)); q = np.linspace(0, math.pi / 2, 12); pr = [(1.35 * math.sin(a), -.45 * math.cos(a)) for a in q] + [(1.35, 5.2 * i / 24 + 0) for i in range(1, 24)] + [(1.35 * math.cos(a), 5.2 + .45 * math.sin(a)) for a in q]
        V, F = lathe(pr, 96); V = np.stack([V[:, 2] + .5, V[:, 1] + 1.4, V[:, 0] + 2.05], 1); obj('citerne', mesh('citerne', V, F, tk)); rd = plain('bandeau', lin('#c8160f'), .4); V, F = lathe([(1.36, 1.9), (1.36, 3.3)], 96); obj('bandeau', mesh('bandeau', np.stack([V[:, 2] + .5, V[:, 1] + 1.4, V[:, 0] + 2.05], 1), F, rd))
        st = plain('acier', (.12, .12, .13), .5, Metallic=.7); q = [box((x, 1.4 + y, .45), (.09, .09, .5)) for x in (1.4, 3.1, 4.8) for y in (-.8, .8)] + [box((x, 1.4, .92), (.14, 1.0, .10)) for x in (1.4, 3.1, 4.8)] + [tube((.1, -.05, 0), (.1, -.05, 3.6), .035), tube((.55, -.05, 0), (.55, -.05, 3.6), .035)] + [tube((.1, -.05, .3 * i), (.55, -.05, .3 * i), .02) for i in range(1, 12)]; obj('acier', mesh('acier', *join(q), st, False))
    if fin: A['dome'] = button(lv); A['dog'] = Dog3D(); A['glass'] = glasses()
    else:
        A['dome'] = button(lv, unlit); A['barrel'] = obj('baril', barrel_mesh(lv, unlit), tr(*P.BAR) @ rotz(.0)); A['dog'] = DogVoxel(unlit) if lv <= 8 else Dog3D()
    return A
