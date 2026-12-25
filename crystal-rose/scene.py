"""Le décor : matières, cœur lumineux, tige et calice mécaniques, feuilles, lumières, fond, poussières. Trois directions : STYLE = 'ruby', 'opal', 'aurora'."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix
import rose
from dsl import *
LOOP = 25.
STYLES = {
 'ruby':   dict(tint=[(0., (1., .10, .16)), (.5, (1., .09, .26)), (.86, (1., .24, .42)), (1., (1., .52, .64))], metal=(1., .70, .34), core=(1., .50, .28), vein=(1., .55, .22), rim=((1., .62, .55), (.50, .62, 1.)), bg=((.040, .030, .100), (.005, .004, .014)), film=0., key=(1., .90, .82)),
 'opal':   dict(tint=[(0., (.55, .78, 1.)), (.5, (.80, .90, 1.)), (1., (.97, .98, 1.))], metal=(.95, .72, .60), core=(.35, .70, 1.), vein=(.45, .78, 1.), rim=((.75, .88, 1.), (1., .72, .90)), bg=((.030, .070, .125), (.003, .006, .014)), film=380., key=(.92, .96, 1.)),
 'aurora': dict(tint=[(0., (.55, .12, 1.)), (.5, (.30, .20, .75)), (1., (.35, .75, .95))], metal=(.62, .60, .66), core=(1., .20, .62), vein=(1., .28, .70), rim=((.30, 1., .85), (.80, .35, 1.)), bg=((.045, .018, .115), (.003, .003, .012)), film=520., key=(.85, .90, 1.)),
}
class M_:  # petit assembleur de matière
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.t = s.m.node_tree; s.t.nodes.clear(); s.o = s('OutputMaterial'); s.o.location = (680, 0)
    def __call__(s, kind, **kw):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def link(s, a, b): s.t.links.new(a, b)
def ramp(m, stops):
    r = m('ValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
    return r
def crystal(st):
    """la matière des pétales. Le réglage montré à l'écran est « Transmission Weight » du vrai nœud Principled BSDF ; les rayons d'ombre traversent dans la même proportion (pilote)"""
    m = M_('Crystal'); b = m('BsdfPrincipled'); b.name = 'Crystal'; b.location = (-60, 120); b.width = 290; x = m('Attribute', attribute_name='x'); x.location = (-560, 160); r = ramp(m, st['tint']); r.location = (-340, 160); r.name = r.label = 'Petal color'; m.link(x.outputs['Fac'], r.inputs[0]); m.link(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Transmission Weight'].default_value = 1.; b.inputs['IOR'].default_value = 1.34; b.inputs['Roughness'].default_value = .035; b.inputs['Thin Film Thickness'].default_value = st['film']; b.inputs['Thin Film IOR'].default_value = 1.6
    # relief très fin, taillé comme un verre
    n = m('TexNoise'); n.location = (-700, -260); n.inputs['Scale'].default_value = 9.; n.inputs['Detail'].default_value = 3.; tc = m('TexCoord'); tc.location = (-900, -260); m.link(tc.outputs['Object'], n.inputs['Vector']); bp = m('Bump'); bp.location = (-460, -260); bp.inputs['Strength'].default_value = .10; bp.inputs['Distance'].default_value = .03; m.link(n.outputs[0], bp.inputs['Height']); m.link(bp.outputs[0], b.inputs['Normal'])
    for k in b.inputs:   # seuls les réglages utiles restent visibles sur le nœud (les autres gardent leur valeur d'origine)
        if k.name not in ('Base Color', 'Roughness', 'IOR', 'Transmission Weight', 'Normal'): k.hide = True
    lp = m('LightPath'); lp.location = (-60, 900); tr = m('BsdfTransparent'); tr.location = (-60, -480); m.link(r.outputs[0], tr.inputs[0]); mu = m('Math', operation='MULTIPLY'); mu.location = (260, 700); mu.name = 'Shadow'; m.link(lp.outputs['Is Shadow Ray'], mu.inputs[0]); mu.inputs[1].default_value = .88
    d = mu.inputs[1].driver_add('default_value').driver; v = d.variables.new(); v.name = 't'; v.targets[0].id_type = 'MATERIAL'; v.targets[0].id = m.m; v.targets[0].data_path = f'node_tree.nodes["Crystal"].inputs[{list(b.inputs).index(b.inputs["Transmission Weight"])}].default_value'; d.expression = 't * 0.88'
    mx = m('MixShader'); mx.location = (420, 120); m.link(mu.outputs[0], mx.inputs[0]); m.link(b.outputs[0], mx.inputs[1]); m.link(tr.outputs[0], mx.inputs[2]); m.link(mx.outputs[0], m.o.inputs[0])
    # lignes du maillage (une sur huit), visibles seulement quand le pétale est seul : on voit la géométrie se courber
    gv = m('Value'); gv.name = gv.label = 'Mesh lines'; gv.location = (560, 900); gv.outputs[0].default_value = 0.; so = m('Attribute', attribute_name='s'); so.location = (560, 700); W = []
    def mth(op, *a):
        n = m('Math', operation=op); n.location = (740 + 60 * len(W), 700); W.append(n)
        for k, v in enumerate(a): m.link(v, n.inputs[k]) if hasattr(v, 'is_output') else setattr(n.inputs[k], 'default_value', v)
        return n.outputs[0]
    row = mth('SUBTRACT', 1., mth('POWER', mth('SUBTRACT', 1., x.outputs['Fac']), 1 / 1.9)); line = lambda v, k, e: mth('LESS_THAN', mth('PINGPONG', mth('MULTIPLY', v, k), .5), e); g_ = mth('MULTIPLY', mth('MAXIMUM', line(row, 12., .035), line(so.outputs['Fac'], 6., .028)), gv.outputs[0]); ink = m('BsdfPrincipled'); ink.location = (1300, 500); ink.inputs['Base Color'].default_value = (.10, .035, .010, 1); ink.inputs['Metallic'].default_value = .6; ink.inputs['Roughness'].default_value = .3
    m2 = m('MixShader'); m2.location = (1500, 120); m.link(g_, m2.inputs[0]); m.link(mx.outputs[0], m2.inputs[1]); m.link(ink.outputs[0], m2.inputs[2]); m.o.location = (1700, 0); m.link(m2.outputs[0], m.o.inputs[0]); return m.m
def metal(name, col, rough=.22, glow=None, strength=0.):
    """métal ; glow : les nervures s'allument de la base vers le bord quand « Light » monte (attribut « c », distance à la base)"""
    m = M_(name); b = m('BsdfPrincipled'); b.name = name; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1.; b.inputs['Roughness'].default_value = rough; m.link(b.outputs[0], m.o.inputs[0]); b.location = (100, 0)
    if glow:
        c = m('Attribute', attribute_name='c'); c.location = (-700, 0); f = m('MapRange'); f.name = 'Reach'; f.interpolation_type = 'SMOOTHSTEP'; f.location = (-460, 0); m.link(c.outputs['Fac'], f.inputs[0]); f.inputs[1].default_value = .95; f.inputs[2].default_value = 0.; f.inputs[3].default_value = 0.; f.inputs[4].default_value = 1.
        mu = m('Math', operation='MULTIPLY'); mu.name = 'Glow'; mu.location = (-200, 0); m.link(f.outputs[0], mu.inputs[0]); mu.inputs[1].default_value = strength; b.inputs['Emission Color'].default_value = (*glow, 1); m.link(mu.outputs[0], b.inputs['Emission Strength'])
    return m.m
def glow(name, col, k, cam_only=False):
    m = M_(name); e = m('Emission'); e.name = name; e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = k; e.location = (300, 0); e.width = 240; m.link(e.outputs[0], m.o.inputs[0]); return m.m
# ---------- maillages écrits en Python
def mesh(name, V, F, mat, smooth=True, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def sweep(P, R, n=20, prof=None):
    """tube le long de P (n×3), rayon R(k) ou R(k, angle)"""
    P = np.asarray(P, float); T_ = np.gradient(P, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; u = np.cross(T_[0], [1, 0, .01]); u /= np.linalg.norm(u); V = []; a = np.arange(n) / n * 2 * np.pi
    for k in range(len(P)):
        u = u - T_[k] * (u @ T_[k]); u /= np.linalg.norm(u); w = np.cross(T_[k], u); r = R[k] * (1 if prof is None else prof(k, a)); V.append(P[k] + np.outer(r * np.cos(a), u) + np.outer(r * np.sin(a), w))
    V = np.concatenate(V); m = len(P); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); i, j = i.ravel(), j.ravel(); F = np.stack([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j], 1); return V, F
def lathe(pts, n=64, teeth=None):
    pts = np.asarray(pts, float); a = np.arange(n) / n * 2 * np.pi; V = [np.stack([r * np.cos(a), r * np.sin(a), np.full(n, z)], 1) for r, z in pts]; m = len(pts); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); i, j = i.ravel(), j.ravel(); return np.concatenate(V), np.stack([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j], 1)
def merge(L):
    V, F, k = [], [], 0
    for v, f in L: V.append(np.asarray(v)); F += [tuple(np.asarray(q) + k) for q in f]; k += len(v)
    return np.concatenate(V), F
def gear(r, th, teeth, hub=.35, depth=.12):
    n = teeth * 8; a = np.arange(n) / n * 2 * np.pi; t = (a * teeth / (2 * np.pi)) % 1; pr = np.clip(1.5 - np.abs(t - .5) * 5.2, 0, 1); ro = r * (1 + depth * (pr - 1)); L = [(hub * r, -th), (None, -th), (None, th), (r * .80, th), (r * .76, th * .55), (r * .52, th * .55), (r * .48, th), (hub * r, th), (hub * r, -th)]; V = [np.stack([(ro if q is None else q) * np.cos(a), (ro if q is None else q) * np.sin(a), np.full(n, z)], 1) for q, z in L]; m = len(L); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); i, j = i.ravel(), j.ravel(); return np.concatenate(V), np.stack([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j], 1)
Z0 = -.30; ZB = -3.05   # haut et bas de la tige
def stem_path(n=260): t = np.linspace(0, 1, n); return np.stack([.16 * np.sin(t * 2.6) * t, -.07 * np.sin(t * 4.) * t, Z0 + (ZB - Z0) * t], 1)
def build_stem(dark, gold, leafm):
    P = stem_path(); t = np.linspace(0, 1, len(P)); seg = (t * 9) % 1; R = .040 + .010 * t + .012 * np.exp(-((seg - .02) / .035) ** 2) + .012 * np.exp(-((seg - .98) / .035) ** 2) - .004 * (np.abs(seg - .5) < .30); L = [sweep(P, R, 28, lambda k, a: 1 + .05 * np.sign(np.sin(a * 7)) * (abs(seg[k] - .5) < .30))]; mesh('Stem', *L[0], dark); wires = []
    def frame(k): T_ = P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]; T_ /= np.linalg.norm(T_); u = np.cross(T_, [0, 1, 0]); u /= np.linalg.norm(u); return P[k], T_, u, np.cross(T_, u)
    for ph in (0, np.pi):  # deux fils d'or torsadés
        Q = []
        for k in range(0, len(P)): p, T_, u, v = frame(k); an = ph + t[k] * 34; Q.append(p + (u * np.cos(an) + v * np.sin(an)) * (R[k] + .003))
        wires.append(sweep(Q, np.full(len(Q), .0055), 8))
    for s in np.arange(1, 9) / 9:  # bagues
        k = int(s * (len(P) - 1)); p, T_, u, v = frame(k); a = np.linspace(0, 2 * np.pi, 49); wires.append(sweep([p + (u * np.cos(q) + v * np.sin(q)) * (R[k] + .002) for q in a], np.full(49, .0075), 8))
    thorns = []
    for s, an in ((.13, .4), (.24, 2.7), (.37, 4.6), (.49, 1.2), (.62, 3.6), (.74, 5.6)):  # épines
        k = int(s * (len(P) - 1)); p, T_, u, v = frame(k); d = u * np.cos(an) + v * np.sin(an); q = np.linspace(0, 1, 14); thorns.append(sweep([p + d * (.03 + .15 * z) + T_ * (-.05 * z * z + .02) for z in q], .030 * (1 - q) ** 1.3 + .0004, 12))
    mesh('Thorns', *merge(thorns), dark); mesh('Inlay', *merge(wires), gold)
    # calice : réceptacle, couronne dentée, pignons, sépales articulés
    mesh('Receptacle', *lathe([(.0, -.02), (.10, -.02), (.135, -.07), (.150, -.12), (.150, -.135), (.128, -.14), (.128, -.16), (.150, -.165), (.142, -.20), (.10, -.26), (.066, -.31), (.050, -.36), (.0, -.36)], 72), dark)
    rings = [lathe([(.151, -.122), (.158, -.127), (.151, -.133)], 72), lathe([(.151, -.166), (.158, -.171), (.151, -.177)], 72), lathe([(.068, -.31), (.076, -.316), (.066, -.324)], 48)]; mesh('Rings', *merge(rings), gold)
    G = {}; c = mesh('Crown', *gear(.205, .010, 30, .66), gold); c.location = (0, 0, -.225); G['crown'] = c
    for k in range(5):
        a = k * 2 * np.pi / 5 + .3; g = mesh(f'Pinion{k}', *gear(.062, .011, 11, .25, .2), dark if k % 2 else gold); g.location = (.262 * math.cos(a), .262 * math.sin(a), -.225); G[f'p{k}'] = g; ax = mesh(f'Axle{k}', *lathe([(0, -.03), (.012, -.03), (.012, .028), (.017, .030), (.010, .040), (0, .042)], 16), gold); ax.location = g.location
        arm = mesh(f'Arm{k}', *sweep([(.12 * math.cos(a), .12 * math.sin(a), -.27), (.20 * math.cos(a), .20 * math.sin(a), -.262), (.262 * math.cos(a), .262 * math.sin(a), -.250)], [.014, .012, .012], 10), dark)
    for k in range(5): G[f's{k}'] = sepal(k, dark, gold)
    leaves(P, frame, leafm, gold); base(P[-1], dark, gold); return G
def sepal(k, dark, gold):
    """sépale : lame d'acier nervurée, dans son repère (charnière à l'origine), qui s'ouvre avec la fleur"""
    nu, nv = 17, 40; v = np.linspace(0, 1, nv); w = .085 * np.sin(np.pi * v ** .62) ** .8 * (1 - v) ** .25 + .002; V = []
    for sd in (1, -1):
        for j in range(nv):
            u = np.linspace(-1, 1, nu); bend = .55 * v[j] ** 2; V.append(np.stack([u * w[j], .10 * w[j] * 8 * (u ** 2) * .5 * -1 + sd * .006 * (1 - u ** 2) ** .5 - bend * .5 * v[j] * .6, np.full(nu, .62 * v[j])], 1) + 0)
    V = np.concatenate(V); F = []
    for sd in (0, 1):
        for j in range(nv - 1):
            for i in range(nu - 1): q = sd * nu * nv + j * nu + i; F.append((q, q + 1, q + nu + 1, q + nu) if sd else (q, q + nu, q + nu + 1, q + 1))
    o = mesh(f'Sepal{k}', V, F, dark); mid = sweep([(0, -.010 - .55 * z ** 2 * .5 * z * .6, .62 * z) for z in np.linspace(0, .96, 24)], .007 * (1 - np.linspace(0, .85, 24)), 8); h = sweep([(x, 0, 0) for x in np.linspace(-.035, .035, 5)], np.full(5, .014), 12); g = mesh(f'SepalInlay{k}', *merge([mid, h]), gold); g.parent = o; return o
def leaves(P, frame, leafm, gold):
    for s, an, size, tw in ((.30, 2.75, .95, .3), (.44, -.35, 1.05, -.25), (.66, 2.2, .85, .2)):
        k = int(s * (len(P) - 1)); p, T_, u, v = frame(k); d = np.array([math.cos(an), math.sin(an) * .55 - .25, .28]); d /= np.linalg.norm(d); sd = np.cross(d, [0, 0, 1.]); sd /= np.linalg.norm(sd); up = np.cross(sd, d); sd = sd * math.cos(tw) + up * math.sin(tw); up = np.cross(sd, d); nv, nu = 90, 33; t = np.linspace(0, 1, nv); w = .25 * np.sin(np.pi * t ** .78) ** .85 * (1 - .15 * t); saw = 1 + .07 * ((t * 15) % 1 - .5) * (t < .97)
        spine = lambda z: p + d * (.16 + .78 * z) * size + up * (.16 * np.sin(z * 2.2) - .26 * z * z) * size
        def surf(z, q): wz = np.interp(z, t, w); return spine(z) + sd * q * wz * size + up * (.10 * abs(q) ** 1.3 * wz * 3 - .012 * np.cos((z - .28 * abs(q)) * 60) * abs(q) ** .5 * (1 - abs(q) ** 3)) * size * .8
        V = [surf(t[j], q) + up * e * .008 * (1 - q * q) ** .5 for e in (1, -1) for j in range(nv) for q in np.linspace(-1, 1, nu) * saw[j]]; F = []
        for e in (0, 1):
            for j in range(nv - 1):
                for i in range(nu - 1): q = e * nu * nv + j * nu + i; F.append((q, q + 1, q + nu + 1, q + nu) if not e else (q, q + nu, q + nu + 1, q + 1))
        mesh('Leaf', V, F, leafm); W = [sweep([p + (spine(0) - p) * z + T_ * 0 for z in np.linspace(0, 1, 8)], np.full(8, .013), 10), sweep([spine(z) + up * .004 for z in np.linspace(0, .985, 40)], .012 * (1 - .85 * np.linspace(0, 1, 40)), 8)]
        for z in np.arange(.08, .92, .066):
            for q in (-1, 1): h = np.linspace(0, .93, 14); W.append(sweep([surf(min(z + .24 * y * (1 - z * .5), .99), q * y) + up * .004 for y in h], .0052 * (1 - .75 * h), 6))
        W += [sweep([surf(t[j], q * saw[j]) for j in range(1, nv - 1)], np.full(nv - 2, .0042), 6) for q in (-1, 1)]; mesh('LeafVeins', *merge(W), gold)
def base(p, dark, gold):
    o = mesh('Plinth', *lathe([(0, .10), (.07, .10), (.10, .06), (.34, .05), (.36, .035), (.36, .015), (.345, .010), (.345, -.02), (.52, -.03), (.54, -.045), (.54, -.10), (0, -.10)], 128), dark); r = mesh('PlinthRings', *merge([lathe([(.362, .032), (.372, .025), (.362, .018)], 128), lathe([(.541, -.05), (.551, -.057), (.541, -.064)], 128), lathe([(.100, .062), (.108, .056), (.100, .050)], 64)] + [(lambda g: (g[0] * [1, 1, 1] + [0, 0, -.022], g[1]))(gear(.46, .008, 60, .86, .05))]), gold); o.location = r.location = p
# ---------- cœur, poussières, lumières, fond
def dust_group(dustm, shard):
    g = T('DUST', ins=[('Amount', 'Int', 420, 0, 900), ('Orbit', 'Float', 1.35, .2, 3.), ('Swirl', 'Float', 1., 0., 3.), ('Size', 'Float', .009, 0., .05, 'DISTANCE')], outs=[('Geometry', 'Geometry')])
    p = g.n('GeometryNodePoints', g.inp('Amount')); i = g.n('GeometryNodeInputIndex'); h = lambda a, b: fract(sin(i * a + b) * 43758.5); r1, r2, r3, r4 = h(12.99, 1.), h(78.23, 2.), h(39.42, 3.), h(27.17, 4.); t = g.n('GeometryNodeInputSceneTime')
    rad = g.inp('Orbit') * mix(.42, 1.75, r1 ** .8); u = t * (6.28319 / LOOP); an = r2 * 6.2832 + u * g.inp('Swirl') * floor(mix(4.99, 1., r1)); z = mix(-1.25, 1.75, r3) * mix(1.15, .55, r1) + sin(u * floor(mix(2., 5.99, r4)) + r2 * 40.) * .07; amt = g.inp('Amount'); born = sm(amt - i, 0., 40.)
    pos = g.vec(rad * cos(an), rad * sin(an), z); p = g.store(p, 'sz', g.inp('Size') * mix(.28, 1.25, r4 ** 5.) * born); p = g.store(p, 'k', r4); p = g.n('GeometryNodeSetPosition', p, None, pos)
    d = g.n('GeometryNodeMeshIcoSphere', 1., 2); d = g.n('GeometryNodeSetMaterial', g.n('GeometryNodeSetShadeSmooth', d), None, dustm); s = g.n('GeometryNodeMeshIcoSphere', 1., 1); s = g.n('GeometryNodeTransform', s); s.s.node.inputs['Scale'].default_value = (1., .75, 2.1); s = g.n('GeometryNodeSetMaterial', s, None, shard)
    issh = fract(i / 14.) < .05; q = g.n('GeometryNodeInstanceOnPoints', p, 1. - issh, d, out=None); g.link(g.attr('sz'), q.inputs['Scale']); q2 = g.n('GeometryNodeInstanceOnPoints', p, issh, s, out=None); g.link(vm('SCALE', g.vec(1., 1., 1.), scale=g.attr('sz') * 2.4 + .012 * born), q2.inputs['Scale']); g.link(g.n('FunctionNodeEulerToRotation', g.vec(r1 * 6. + u * 2., r2 * 6., r3 * 6. + u * 3.)), q2.inputs['Rotation'])
    j = g.t.nodes.new('GeometryNodeJoinGeometry'); [g.t.links.new(E(g, z_.outputs[0]).s, j.inputs[0]) for z_ in (q, q2)]; g.out('Geometry', E(g, j.outputs[0])); g.layout(); return g.t
def area(name, loc, tgt, size, e, col, spread=math.pi, cam=False):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = e; l.color = col; l.spread = spread; o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = cam; return o
def background(st):
    w = bpy.data.worlds.new('Studio'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); N = t.nodes.new; o = N('ShaderNodeOutputWorld'); lp = N('ShaderNodeLightPath'); mx = N('ShaderNodeMixShader'); a, b = N('ShaderNodeBackground'), N('ShaderNodeBackground'); a.name, b.name = 'Env', 'Backdrop'; L = t.links.new
    L(lp.outputs['Is Camera Ray'], mx.inputs[0]); L(a.outputs[0], mx.inputs[1]); L(b.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); a.inputs[0].default_value = (*[c * .12 for c in st['bg'][0]], 1); a.inputs[1].default_value = 1.
    tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeVectorMath'); mp.operation = 'DISTANCE'; L(tc.outputs['Window'], mp.inputs[0]); mp.inputs[1].default_value = (.5, .64, 0.); r = N('ShaderNodeValToRGB'); r.name = 'BackRamp'; L(mp.outputs['Value'], r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[1].position = 0., .60; e[0].color = (*st['bg'][0], 1); e[1].color = (*st['bg'][1], 1); r.color_ramp.interpolation = 'EASE'; L(r.outputs[0], b.inputs[0]); return w
class Scene: pass
def build(style='ruby', nx=144, ny=72):
    bpy.ops.wm.read_factory_settings(use_empty=True) if bpy.app.background else None
    S = Scene(); st = S.st = STYLES[style]; S.crystal = crystal(st); S.vein = metal('Vein gold', st['metal'], .30, st['vein'], 2.2); S.vein.node_tree.nodes['Vein gold'].inputs['Metallic'].default_value = .62; S.gold = metal('Gold', st['metal'], .20); S.dark = metal('Dark steel', (.030, .030, .036), .24); S.leafm = metal('Leaf steel', (.045, .060, .062), .34)
    for q_, k_ in ((S.crystal, (.80, .78, .80)), (S.vein, (1., .62, .22)), (S.gold, (1., .62, .22)), (S.dark, (.10, .10, .12)), (S.leafm, (.12, .16, .17))): q_.diffuse_color = (*k_, 1)   # couleurs de la vue 3D
    S.rose, S.nodes = rose.build(nx, ny, (S.crystal, S.vein)); S.G = build_stem(S.dark, S.gold, S.leafm); S.core_m = glow('Core', st['core'], 30.)
    # le cœur : une graine de lumière dans une cage dorée, au centre de la spirale
    c = bpy.data.meshes.new('Core'); import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.060); bm.to_mesh(c); bm.free(); c.materials.append(S.core_m); c.polygons.foreach_set('use_smooth', [True] * len(c.polygons)); S.core = bpy.data.objects.new('Core', c); bpy.context.scene.collection.objects.link(S.core); S.core.location = (0, 0, .30)
    cage = []
    for k in range(9): a = k * 2 * np.pi / 9; q = np.linspace(0, 1, 26); cage.append(sweep([((.03 + .066 * np.sin(np.pi * z ** .85)) * np.cos(a + z * 2.2), (.03 + .066 * np.sin(np.pi * z ** .85)) * np.sin(a + z * 2.2), .02 + .44 * z) for z in q], .0055 * (1 - .4 * q), 8))
    S.cage = mesh('Cage', *merge(cage), S.gold)
    l = bpy.data.lights.new('CoreLight', 'POINT'); l.energy = 30; l.color = st['core']; l.shadow_soft_size = .07; S.corel = bpy.data.objects.new('CoreLight', l); bpy.context.scene.collection.objects.link(S.corel); S.corel.location = (0, 0, .34); S.corel.visible_camera = False
    S.dustm = glow('Dust', st['vein'], 5.); m = M_('Shard'); b = m('BsdfPrincipled'); b.inputs['Base Color'].default_value = (*st['tint'][2][1], 1); b.inputs['Transmission Weight'].default_value = 1; b.inputs['Roughness'].default_value = .02; b.inputs['IOR'].default_value = 1.5; m.link(b.outputs[0], m.o.inputs[0]); g = T('DUST ', outs=[('Geometry', 'Geometry')]); d = g.group(dust_group(S.dustm, m.m)); g.out('Geometry', d); g.layout(); d.s.node.width = 250; d.s.node.location = (-420, 90); d.s.node.name = 'DUST'; S.nodes['dust'] = d.s.node
    S.dust = bpy.data.objects.new('Dust', bpy.data.meshes.new('Dust')); bpy.context.scene.collection.objects.link(S.dust); S.dust.modifiers.new('Dust', 'NODES').node_group = g.t; S.dust.visible_shadow = False
    S.key = area('Key', (-2.6, -2.2, 3.4), (0, 0, .3), (1.6, 2.6), 150, st['key']); S.rimL = area('Rim L', (-3.2, 2.4, 1.6), (0, 0, .3), (.7, 3.4), 210, st['rim'][0]); S.rimR = area('Rim R', (3.1, 2.0, 1.2), (0, 0, .2), (.7, 3.4), 210, st['rim'][1]); S.top = area('Top', (.4, 1.4, 4.2), (0, 0, .4), (2.4, .8), 70, (1, 1, 1)); S.strip = area('Strip', (3.0, -2.6, .6), (0, 0, 0), (.30, 3.4), 60, st['key'])
    background(st); f = M_('Floor'); b = f('BsdfPrincipled'); b.inputs['Base Color'].default_value = (.004, .004, .006, 1); b.inputs['Roughness'].default_value = .16; g_ = f('NewGeometry'); ln = f('VectorMath', operation='LENGTH'); f.link(g_.outputs['Position'], ln.inputs[0]); mr = f('MapRange', interpolation_type='SMOOTHSTEP'); f.link(ln.outputs['Value'], mr.inputs[0]); mr.inputs[1].default_value = 3.15; mr.inputs[2].default_value = 4.3; mx = f('MixShader'); tr = f('BsdfTransparent'); f.link(mr.outputs[0], mx.inputs[0]); f.link(b.outputs[0], mx.inputs[1]); f.link(tr.outputs[0], mx.inputs[2]); f.link(mx.outputs[0], f.o.inputs[0]); S.floor = mesh('Floor', *lathe([(4.2, 0), (0., 0)], 96), f.m); S.floor.location = (0, 0, ZB - .10)
    c = bpy.data.cameras.new('Camera'); S.cam = bpy.data.objects.new('Camera', c); bpy.context.scene.collection.objects.link(S.cam); bpy.context.scene.camera = S.cam; c.sensor_fit = 'VERTICAL'; c.sensor_height = 24.; c.lens = 50; S.cam.rotation_mode = 'QUATERNION'; S.studio = {o: o.data.energy for o in (S.key, S.rimL, S.rimR, S.top, S.strip)}; S.mech = [o for o in bpy.data.objects if o.type == 'MESH' and o not in (S.rose, S.dust)] + [S.corel]; S.root = bpy.data.objects.new('Mechanics', None); bpy.context.scene.collection.objects.link(S.root); [setattr(o, 'parent', S.root) for o in S.mech if o.parent is None and o not in (S.core, S.cage, S.corel, S.floor)]; wire(S); b = S.crystal.node_tree.nodes['Crystal'].inputs['Base Color']; b.default_value = (.80, .80, .82, 1); S.set = lambda **k: apply(S, **k); return S
V0 = dict(bloom=1., petals=34, angle=137.508, curl=.5, cup=.8, thick=.026, outline=3., grow=1., vthick=.0055, link=1, trans=.88, core=11., dust=420, studio=1., mech=1, sink=0., grid=0., rake=0.)
def drive(idb, path, idx, expr, **var):
    """pilote : cette propriété suit un réglage visible à l'écran, dans le rendu comme dans la fenêtre de Blender"""
    f = idb.driver_add(path, idx) if idx is not None else idb.driver_add(path); d = f.driver
    for k, (ty, idd, p) in var.items(): v = d.variables.new(); v.name = k; v.targets[0].id_type = ty; v.targets[0].id = idd; v.targets[0].data_path = p
    d.expression = expr
def wire(S):
    """relie tout ce qui doit suivre un curseur : Strength → lumière du cœur et nervures ; Bloom → engrenages et sépales"""
    ct = S.core_m; cv = ('MATERIAL', ct, 'node_tree.nodes["Core"].inputs[1].default_value'); sp = S.nodes['spiral']; bi = [k.name for k in sp.inputs].index('Bloom'); bv = ('NODETREE', sp.id_data, f'nodes["SPIRAL"].inputs[{bi}].default_value')
    drive(S.corel.data, 'energy', None, 's * (2.3 - 1.8 * b)', s=cv, b=bv); vt = S.vein.node_tree; drive(vt.nodes['Glow'].inputs[1], 'default_value', None, 's * 0.04', s=cv); drive(vt.nodes['Reach'].inputs[1], 'default_value', None, '0.05 + 0.055 * s', s=cv)
    drive(S.G['crown'], 'rotation_euler', 2, 'b * 1.6', b=bv)
    for k in range(5):
        a = k * 2 * math.pi / 5; drive(S.G[f'p{k}'], 'rotation_euler', 2, f'{k} - b * 4.364', b=bv); q = S.G[f's{k}']; q.location = (.135 * math.cos(a), .135 * math.sin(a), -.155); q.rotation_euler = (0, 0, a + math.pi / 2); drive(q, 'rotation_euler', 0, '0.35 + 1.75 * b', b=bv)
def apply(S, **kw):
    """pose tous les réglages de l'instant ; ce sont les vraies valeurs des nœuds"""
    v = dict(V0); v.update(kw); n = S.nodes; sp, pe, ve = n['spiral'].inputs, n['petal'].inputs, n['veins'].inputs
    sp['Petals'].default_value = int(v['petals']); sp['Angle'].default_value = v['angle']; sp['Bloom'].default_value = v['bloom']; pe['Curl'].default_value = v['curl']; pe['Cup'].default_value = v['cup']; pe['Thickness'].default_value = v['thick']; ve['Grow'].default_value = v['grow']; ve['Thickness'].default_value = v['vthick']
    if getattr(S, 'ol', None) != v['outline']: S.ol = v['outline']; rose.curve_points(n['outline'], rose.outline_at(v['outline']) if isinstance(v['outline'], (int, float)) else v['outline']); n['outline'].id_data.update_tag()
    t = S.crystal.node_tree; b = t.nodes['Crystal'].inputs; b['Transmission Weight'].default_value = v['trans']; lk = b['Base Color'].links
    if v['link'] and not lk: t.links.new(t.nodes['Petal color'].outputs[0], b['Base Color'])
    if not v['link'] and lk: t.links.remove(lk[0])
    S.core_m.node_tree.nodes['Core'].inputs[1].default_value = v['core']; n['dust'].inputs['Amount'].default_value = int(v['dust'])
    for o, e in S.studio.items(): o.data.energy = e * v['studio'] * (1 - v['rake'] * {'Key': .82, 'Top': .75, 'Strip': .5}.get(o.name, -.25))   # rake : lumière rasante, pour lire les courbes du pétale seul
    t.nodes['Mesh lines'].outputs[0].default_value = v['grid']
    for o in S.mech: o.hide_render = o.hide_viewport = not v['mech']
    S.root.location.z = -4.5 * v['sink']
    for o in (S.rose, S.dust): o.update_tag()
def camera(S, tgt, el, az, dist, lens=42, fstop=0., focus=None, up=0.):
    """up : remonte le sujet dans l'image (fraction de la hauteur), pour laisser la place au logiciel"""
    e, a = math.radians(el), math.radians(az); t = Vector(tgt); p = t + dist * Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e))); S.cam.location = p; S.cam.rotation_quaternion = (t - p).to_track_quat('-Z', 'Y'); c = S.cam.data; c.lens = lens; c.shift_y = -up; c.dof.use_dof = fstop > 0; c.dof.aperture_fstop = max(fstop, .1); c.dof.focus_distance = focus or dist
def settings(w=360, spp=16, h=None, bounces=14):
    s = bpy.context.scene; r = s.render; c = s.cycles; r.engine = 'CYCLES'; r.resolution_x = w; r.resolution_y = h or w * 16 // 9; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = bounces; c.diffuse_bounces = 2; c.glossy_bounces = 5; c.transmission_bounces = min(bounces, 10); c.transparent_max_bounces = 24; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 5.; c.sample_clamp_direct = 30.; c.use_light_tree = True; r.use_persistent_data = False; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; r.image_settings.file_format = 'PNG'; r.image_settings.compression = 15; return s
def gpu(s):
    """carte graphique quand il y en a une : Metal sur Mac, OptiX sur Windows"""
    import sys; P = bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
    for k in {'darwin': ['METAL'], 'win32': ['OPTIX', 'CUDA']}.get(sys.platform, []) if P else []:
        P.compute_device_type = k; P.refresh_devices(); [setattr(d, 'use', d.type == k) for d in P.devices]
        if any(d.use for d in P.devices): s.cycles.device = 'GPU'; s.cycles.denoising_use_gpu = k != 'METAL'; print('GPU', k, flush=True); return
