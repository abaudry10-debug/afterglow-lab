# Les versions 5 à 9 : le T-Rex en quelques facettes, puis de plus en plus fin, dans un monde de jeu vidéo à facettes.
import bpy, numpy as np, os, math
import rex, marche as MA, plan as PL
from monde import Tas, grille, A, TAU, fbm
from noeuds import Mat
def bas(n):
    """le même T-Rex réduit à n facettes (gardé dans sortie/rex)"""
    p = f'{rex.ICI}/sortie/rex/bas_{n}.npz'
    if not os.path.exists(p):
        D = np.load(f'{rex.ICI}/sortie/rex/rex.npz'); o = rex.maillage('b', D['v'], D['f'], False); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(D['f']); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', f); f = f.reshape(-1, 3); bpy.data.objects.remove(o)
        import mathutils; k = mathutils.kdtree.KDTree(len(D['v'])); [k.insert(q, i) for i, q in enumerate(D['v'])]; k.balance(); ix = np.array([k.find(q)[1] for q in v]); np.savez(p, v=v, f=f, ix=ix, w=D['w'][ix], **{a: D[a][ix] for a in ('dors', 'mouth', 'tete', 'patte', 'u')})
    return np.load(p)
def face(o, nom, c): a = o.data.attributes.new(nom, 'FLOAT_VECTOR', 'FACE'); a.data.foreach_set('vector', np.asarray(c, np.float32).ravel())
def m_plat(nom, v, rug=.85):
    """couleur par facette ; en version 5 il n'y a pas de lumière : juste un ombrage fixe par facette"""
    m = Mat(nom); c = m.attr('c', True)
    if v > 5: return m.sortie(m.pbr(Base_Color=c, Roughness=rug, Specular_IOR_Level=.25))
    n = m.geo('True Normal'); k = m.sat(m.vm('DOT_PRODUCT', n, (-.45, -.62, .64)) * .5 + .5); return m.sortie(m.emit(m.vm('SCALE', c, sc=k * .75 + .32), 1.))
def m_uni(nom, c, v, rug=.6): m = Mat(nom); return m.sortie(m.emit(c, 1.) if v == 5 else m.pbr(Base_Color=c, Roughness=rug))
def objet(nom, T, mat, lisse=False):
    d = T.mesh(nom, [mat]); d.shade_smooth() if lisse else d.shade_flat(); o = bpy.data.objects.new(nom, d); bpy.context.scene.collection.objects.link(o); return o
class Lot:
    """un maillage à facettes colorées"""
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], 0
    def add(s, v, f, c): v = A(v, float).reshape(-1, 3); f = A(f); c = np.broadcast_to(A(c, float), (len(f), 3)); s.v.append(v); s.f.append(f + s.n); s.c.append(c); s.n += len(v)
    def cone(s, p, r, h, k, c, r2=0., tour=0., rs=None, var=.12):
        th = np.arange(k) / k * TAU + tour; b = np.c_[np.cos(th) * r, np.sin(th) * r, 0 * th] + p; t = np.c_[np.cos(th) * r2, np.sin(th) * r2, 0 * th + h] + p; j = (np.arange(k) + 1) % k; i = np.arange(k); f = np.r_[np.c_[i, j, j + k], np.c_[i, j + k, i + k]]; cc = A(c)[None] * (1 + var * (np.sin(np.r_[i, i] * 2.7 + p[0]) * .5))[:, None]; s.add(np.r_[b, t], f, cc); s.add(np.r_[b, [A(p)]], np.c_[j, i, 0 * i + k], A(c) * .6)
    def boule(s, p, r, c, n=1, rs=None, aplat=1.):
        import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=1); v = A([q.co for q in b.verts]); f = A([[q.index for q in g.verts] for g in b.faces]); b.free(); k = 1 + (.22 * (rs.rand(len(v)) - .5) if rs is not None else 0); s.add(v * (A(r) * A([1, 1, aplat])) * np.reshape(k, (-1, 1)) + p, f, A(c) * (1 + .10 * (np.random.RandomState(1).rand(len(f)) - .5))[:, None])
    def objet(s, nom, mat, lisse=False): o = rex.maillage(nom, np.concatenate(s.v), np.concatenate(s.f), lisse); face(o, 'c', np.concatenate(s.c)); o.data.materials.append(mat); return o
def decor(v):
    rs = np.random.RandomState(7); L = Lot(); d = 3.2 if v < 7 else 1.6; xs, ys = np.arange(-75, 110, d), np.arange(-30, 100, d); X, Y = np.meshgrid(xs, ys, indexing='ij'); q = np.clip((np.abs(Y) - 4.5) / 22, 0, 1); Z = q * (2.2 + 3.4 * fbm(X * .05, Y * .05, 4, 3) * 2) * (Y > 0) + .10 * np.random.RandomState(2).normal(0, 1, X.shape) * (np.abs(Y) > 3.4) + np.clip((Y - 40) / 40, 0, 1) * 5; Z = np.where(np.abs(Y) < 3.4, 0, Z); n, m = X.shape; f = grille(n, m); f = np.r_[f[:, [0, 1, 2]], f[:, [0, 2, 3]]]; P = np.stack([X, Y, Z], -1).reshape(-1, 3); cy = P[f].mean(1); h = rs.rand(len(f)); ch = np.abs(cy[:, 1]) < 2.4; c = np.where(ch[:, None], A([.42, .27, .13]), A([.16, .40, .07])) * (.86 + .28 * h)[:, None]; L.add(P, f, c); fl = P[:, 2].reshape(n, m); alt = lambda x, y: float(fl[int(np.clip(round((x + 75) / d), 0, n - 1)), int(np.clip(round((y + 30) / d), 0, m - 1))]); sol = L.objet('sol', m_plat('sol', v))
    L = Lot(); k = 5 if v < 7 else 9
    for i in range(170):
        x, y = rs.uniform(-60, 100), 6.5 + 58 * rs.rand() ** 1.3; s = (.8 + .7 * rs.rand()) * (1 + y / 90); z = alt(x, y) - .2; g = A([.035, .185, .075]) * (.8 + .5 * rs.rand()) + A([.03, .03, 0]) * rs.rand()
        if i % 3: L.cone((x, y, z), .30 * s, 2.0 * s, k, (.26, .15, .07), .22 * s); [L.cone((x, y, z + (1.4 + 1.55 * j) * s), (2.0 - .5 * j) * s, 2.5 * s, k + 1, g * (1 + .12 * j), 0., j * .7 + i) for j in range(3)]
        else:
            H = 5.2 * s; a = rs.rand() * TAU; q = A([x, y, z]); [L.cone(q + A([.10 * j * j * math.cos(a) * s, .10 * j * j * math.sin(a) * s, H / 4 * j]), .24 * s, H / 4 * 1.05, k, (.34, .21, .10), .20 * s) for j in range(4)]; tp = q + A([1.4 * math.cos(a) * s, 1.4 * math.sin(a) * s, H])
            for j in range(8): b = j / 8 * TAU + i; u = A([math.cos(b), math.sin(b), 0]); w = A([-math.sin(b), math.cos(b), 0]) * .38 * s; p0, p1, p2 = tp, tp + u * 1.3 * s + A([0, 0, .45 * s]), tp + u * 2.6 * s - A([0, 0, .7 * s]); L.add([p0, p1 - w, p1 + w, p2, p1 + A([0, 0, .14 * s])], [(0, 1, 4), (0, 4, 2), (1, 3, 4), (4, 3, 2)], g * A([1.3, 1.15, .8]))
    for i in range(70): x, y = rs.uniform(-20, 70), rs.uniform(3.6, 16); L.boule((x, y, alt(x, y)), .25 + .55 * rs.rand() ** 2, (.34, .34, .36), 1, rs, .7)
    for i in range(330 if v < 8 else 900):
        x = rs.uniform(-20, 75); y = rs.uniform(2.9, 15) if rs.rand() < .75 else rs.uniform(-9, -3.2); z = alt(x, y); s = .35 + .4 * rs.rand(); g = A([.20, .48, .08]) * (.8 + .4 * rs.rand())
        for j in range(4): b = j * 1.7 + i; u = A([math.cos(b), math.sin(b), 0]); w = A([-u[1], u[0], 0]) * .07; L.add([(A([x, y, z]) - w), (A([x, y, z]) + w), A([x, y, z]) + u * .45 * s + A([0, 0, s])], [(0, 1, 2)], g)
    L.objet('plantes', m_plat('plantes', v), False)
    # le volcan et les nuages
    L = Lot(); kv = 9 if v < 7 else 18; p = (-10, 175, -4); L.cone(p, 62, 56, kv, (.30, .20, .20), 11, .3); L.cone((-10, 175, 50), 11.6, 3.5, kv, (.95, .25, .03), 9, .3, var=.3); L.cone((-120, 190, -4), 80, 34, kv, (.22, .32, .30), 0, 1.); [L.boule((-10 + 5 * i + 2 * i * i, 175, 60 + 7 * i), 5 + 2.2 * i, (.55, .5, .52), 1 if v < 7 else 2, rs) for i in range(4)]
    for i in range(11): x, y, z = rs.uniform(-110, 150), rs.uniform(110, 170), rs.uniform(38, 78); [L.boule((x + 7 * j, y, z + rs.normal(0, 1)), 4.5 + 3 * rs.rand(), (.95, .97, 1.), 1 if v < 7 else 2, rs, .55) for j in range(rs.randint(2, 5))]
    L.objet('fond', m_plat('fond', v), v >= 7); return sol
def monter(v, mats, soleil, ciel):
    sol = decor(v); S = (-.50, -.58, .64); lin = (.20, .46, .92)
    if v == 5: ciel(lin, (.45, .68, .98), 1.)
    else: soleil(S, (1, .94, .84), 3.4); ciel((.13, .36, .85), (.55, .74, .95), .95, S, (1, .95, .8), .3)
    if v == 9:
        import peau; ob, ac, arm = rex.charger('rex', ([peau.peau('peau', 0., 0., 1.)], mats)); arm.location.z = -.03; return ob, ac, arm, sol
    D = np.load(f'{rex.ICI}/sortie/rex/rex.npz') if v == 8 else bas({5: 640, 6: 1500, 7: 8000}[v]); o = rex.maillage('rex', D['v'], D['f'], v >= 7); fd, fm, ft = (D[k][D['f']].mean(1) for k in ('dors', 'mouth', 'tete')); c = np.where((fd < -.35)[:, None], A([.62, .60, .30]), A([.13, .42, .09])); ra = np.sin(D['u'][D['f']].mean(1) * 7.2); c = np.where(((fd > .35) & (ra > .35))[:, None], A([.055, .24, .06]), c) if v >= 6 else c; c = np.where((fm > .5)[:, None], A([.55, .07, .06]), c); c = c * (.95 + .10 * np.random.RandomState(1).rand(len(c)))[:, None] if v < 7 else c
    if v == 8:
        # couleurs lissées sur les points
        dv, mv, u = D['dors'], D['mouth'], D['u']; k = PL.sm((dv + .45) / .3)[:, None]; c = A([.55, .52, .28]) * (1 - k) + A([.11, .30, .085]) * k; r = (PL.sm((np.sin(u * 7.2 + 1.5 * fbm(D['v'][:, 0], D['v'][:, 2], 3)) - .15) / .35) * PL.sm((dv - .1) / .4))[:, None]; c = c * (1 - .6 * r); mm = PL.sm((mv - .35) / .3)[:, None]; c = c * (1 - mm) + A([.45, .06, .06]) * mm; a = o.data.attributes.new('c', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', c.astype(np.float32).ravel())
    else: face(o, 'c', c)
    o.data.materials.append(m_plat('dino', v, .62)); A2 = np.load(f'{rex.ICI}/sortie/rex/acc.npz'); f, m = A2['f'], A2['m']
    if v < 7: k = m == 2; f, m = f[k], m[k]
    a = rex.maillage('acc', A2['v'], f); a.data.polygons.foreach_set('material_index', m.astype(np.int32)); rex.attr(a, 'rest', A2['v'], 'FLOAT_VECTOR'); rex.attr(a, 'a', A2['a']); [a.data.materials.append(x) for x in ([m_uni('d', (.9, .86, .7), v), m_uni('g', (.08, .07, .06), v), m_uni('o', (1., .62, .05), v), m_uni('l', (.6, .15, .15), v), m_uni('c', (.05, .16, .05), v)] if v < 8 else [m_uni('d', (.85, .80, .62), v, .3), m_uni('g', (.05, .045, .04), v, .35), mats[2], m_uni('l', (.5, .12, .12), v, .4), m_uni('c', (.05, .13, .045), v)])]
    arm = rex.armature(MA.ALL, np.zeros((len(MA.ALL), 3))); rex.lier(o, arm, D['w'], MA.ALL); rex.lier(a, arm, A2['w'], MA.ALL); arm.location.z = -.03; return o, a, arm, sol
def maj(v, t): pass
