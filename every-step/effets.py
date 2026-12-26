# Ce qui bouge autour du T-Rex : boue projetée, pluie, gouttes sur le dos, ronds dans les flaques, éclairs, plumes. Tout est recalculé à chaque image à partir de l'instant t.
import bpy, numpy as np, math
import rex, marche as MA, plan as PL
from monde import grille, Tas, relief, A, TAU, fbm
from noeuds import Mat, V
def rebuild(o, v, f):
    m = o.data; mats = list(m.materials); n = bpy.data.meshes.new(m.name)
    if len(v): n.vertices.add(len(v)); n.vertices.foreach_set('co', v.astype(np.float32).ravel()); n.loops.add(f.size); n.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); n.polygons.add(len(f)); n.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * f.shape[1]); n.update(calc_edges=True); n.shade_smooth()
    [n.materials.append(x) for x in mats]; o.data = n; bpy.data.meshes.remove(m)
_ph = (1 + 5 ** .5) / 2; ICO = A([(-1, _ph, 0), (1, _ph, 0), (-1, -_ph, 0), (1, -_ph, 0), (0, -1, _ph), (0, 1, _ph), (0, -1, -_ph), (0, 1, -_ph), (_ph, 0, -1), (_ph, 0, 1), (-_ph, 0, -1), (-_ph, 0, 1)]) / math.hypot(1, _ph); ICF = A([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
def gouttes(P, r, Vd=None, al=None):
    """des gouttes : points, rayons, direction et allongement"""
    n = len(P); S = ICO[None] * r[:, None, None]
    if Vd is not None: d = Vd / np.maximum(np.linalg.norm(Vd, axis=1), 1e-6)[:, None]; S = S + (S @ d[:, :, None]) * d[:, None] * (al[:, None, None] - 1)
    return (P[:, None] + S).reshape(-1, 3), (ICF[None] + np.arange(n)[:, None, None] * 12).reshape(-1, 3)
def vide(nom, mat): o = rex.maillage(nom, A([(0, 0, -50), (.01, 0, -50), (0, .01, -50)], float), A([(0, 1, 2)])); o.data.materials.append(mat); return o
def m_goutte(): m = Mat('goutte'); return m.sortie(m.mixs(.22, m.bsdf('Glass', Color=(1, 1, 1), Roughness=0., IOR=1.33), m.bsdf('Glossy', Color=(.9, .95, 1), Roughness=.05)))
def m_boue_vol(): m = Mat('boue_vol'); return m.sortie(m.pbr(Base_Color=(.045, .029, .017), Roughness=.35, Coat_Weight=.5, Coat_Roughness=.1))
class Eclats:
    """la boue (et l'eau) projetée par chaque pas"""
    def __init__(s, n=420, eau=False): s.o = vide('eclats', m_boue_vol()); s.e = vide('eclats_eau', m_goutte()) if eau else None; s.n = n
    def maj(s, t):
        T = PL.sim(t); PP, RR, VV, AL, EA = [], [], [], [], []
        for k, (tc, sd) in enumerate(MA.CONT):
            if tc > t or tc < 9: continue
            u = T - PL.sim(tc)
            if u > 1.5: continue
            rs = np.random.RandomState(500 + k); n = s.n; f = MA.footpos(tc, sd); a = rs.rand(n) * TAU; w = 1 + .5 * np.cos(a); r0 = .28 + .16 * rs.rand(n); vr = (1.0 + 2.6 * rs.rand(n) ** 1.6) * w; vz = 1.2 + 3.4 * rs.rand(n) ** 1.8; v0 = np.c_[np.cos(a) * vr, np.sin(a) * vr, vz]; p = np.c_[f[0] + np.cos(a) * r0, f[1] + np.sin(a) * r0, 0 * a + .02] + v0 * u; p[:, 2] -= 4.905 * u * u; ok = p[:, 2] > -.02; r = (.006 + .030 * rs.rand(n) ** 4) * (1 if n else 1); v = v0 - A([0, 0, 9.81 * u]); PP.append(p[ok]); RR.append(r[ok]); VV.append(v[ok]); AL.append(1 + np.linalg.norm(v[ok], axis=1) * .22 * (1 if t < PL.ROAR else .3)); EA.append(rs.rand(n)[ok] < .55)
        if not PP: P = np.zeros((0, 3)); [rebuild(o, P, ICF) for o in (s.o, s.e) if o]; return
        P, r, v, al, e = map(np.concatenate, (PP, RR, VV, AL, EA)); m = ~e if s.e else np.ones(len(P), bool); rebuild(s.o, *gouttes(P[m], r[m], v[m], al[m]))
        if s.e: rebuild(s.e, *gouttes(P[e], r[e] * .8, v[e], al[e]))
class Pluie:
    def __init__(s, n=15000, img=512):
        rs = np.random.RandomState(3); s.n = n; s.r = rs.rand(n, 3); s.k = rs.rand(n); s.m = m_goutte(); mp = Mat('pluie'); s.em = mp.n('Emission'); mp.set(s.em.inputs[0], (.62, .76, 1.)); s.em.inputs[1].default_value = .10; tr = mp.n('BsdfTransparent'); mx = mp.n('MixShader'); mx.inputs[0].default_value = .55 if n < 20000 else .33; mp.t.links.new(tr.outputs[0], mx.inputs[1]); mp.t.links.new(s.em.outputs[0], mx.inputs[2]); mp.t.links.new(mx.outputs[0], mp.out.inputs[0]); s.o = vide('pluie', mp.d); s.so = vide('rebonds', s.m); s.q = rs.rand(5200, 5); s.dos = None; s.img = bpy.data.images.new('ronds', img, img, float_buffer=True, is_data=True); s.px = img; s.R = rs.rand(700, 5)
    def dosse(s, rexo):
        """des points du dos, tournés vers le ciel : la pluie y rebondit"""
        D = np.load(f'{rex.ICI}/sortie/rex/rex.npz'); v, w, f = D['v'], D['w'], D['f']; nr = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(nr, f[:, i], fn) for i in range(3)]; nr /= np.linalg.norm(nr, axis=1)[:, None] + 1e-9; rs = np.random.RandomState(8); c = np.nonzero(nr[:, 2] > .15)[0]; c = c[rs.permutation(len(c))[:5200]]; s.dos = (v[c], nr[c], w[c], rs.rand(len(c), 6))
    def maj(s, t, Ms):
        T = PL.sim(t); lent = float(PL.rate(t)); pos, tgt, fov = MA.cam(t); f = tgt - pos; f /= np.linalg.norm(f); c = pos + f * 6.5; vent = A([-1.5, .9, -9.2]); B = A([15., 15., 11.]); g = (s.r * B + vent * T * (.9 + .2 * s.k[:, None])); lo = A([c[0] - 7.5, c[1] - 7.5, -.2]); P = lo + (g - lo) % B; d = (P - pos) @ f; ok = (d > 1.6); L = .30 * lent * (.7 + .6 * s.k) + .010; r = .0013 + .0013 * s.k ** 2; r = r * (1 + 1.6 * (1 - lent)); Z, _ = relief(P[:, 0], P[:, 1], False); ok &= P[:, 2] > Z
        P, L, r = P[ok], L[ok], r[ok]; rebuild(s.o, *gouttes(P, r, np.repeat(vent[None], len(P), 0), np.maximum(L / (2 * r), 1.15)))
        # les couronnes d'éclaboussures au sol
        n = len(s.q); per = .30 + .12 * s.q[:, 2]; ph = T / per + s.q[:, 3]; cy = np.floor(ph); u = (ph - cy) * per; h = lambda a: (np.sin((cy + 1) * a + s.q[:, 4] * 91.7) * 43758.5453) % 1; cx, cyy = pos[0] + f[0] * 6 - 7 + 14 * h(12.9898), pos[1] + f[1] * 6 - 7 + 14 * h(78.233); zz, _ = relief(cx, cyy, False); PP, RR, VV = [], [], []
        for j in range(5): a = h(3.1 + j) * TAU; v = np.c_[np.cos(a) * (.25 + .5 * h(9.7 + j)), np.sin(a) * (.25 + .5 * h(9.7 + j)), .7 + .9 * h(5.3 + j)]; p = np.c_[cx, cyy, zz + .01] + v * u[:, None]; p[:, 2] -= 4.9 * u * u; m = (p[:, 2] > zz) & (u < .25); PP.append(p[m]); RR.append((.0018 + .003 * h(2.2 + j))[m]); VV.append((v - np.c_[0 * u, 0 * u, 9.8 * u])[m])
        if s.dos is not None:
            v, nr, w, q = s.dos; M = np.einsum('ij,jkl->ikl', w, Ms); base = np.einsum('ikl,il->ik', M[:, :3, :3], v) + M[:, :3, 3]; nn = np.einsum('ikl,il->ik', M[:, :3, :3], nr); rug = MA.ROARK(t)
            for j in range(3): per = .22 + .10 * q[:, 0]; ph = T / per + q[:, 1 + j]; cy = np.floor(ph); u = (ph - cy) * per; h = lambda a: (np.sin((cy + 1) * a + q[:, 4] * 77.7) * 43758.5453) % 1; vv = nn * (.8 + 1.2 * h(4.1) + rug * 1.5)[:, None] + np.c_[h(7.7) - .5, h(1.3) - .5, h(6.1) * .7] * 1.5; p = base + nn * .01 + vv * u[:, None]; p[:, 2] -= 4.9 * u * u + .045; PP.append(p); RR.append(.0014 + .0030 * h(8.8) ** 2); VV.append(vv - np.c_[0 * u, 0 * u, 9.8 * u])
            # le souffle du rugissement emporte des gouttes
            if rug > .05: rs = np.random.RandomState(21); n = 900; m0 = MA.mouth(Ms); H = Ms[MA.IX['head']][:3, :3] @ MA.HR; ax = H @ MA.rotY(.35) @ A([1, 0, 0.]); T0 = PL.sim(PL.ROAR + .1); ph = (T - T0) / .42 + rs.rand(n); u = (ph % 1) * .42; born = T - u > T0; dr = ax + rs.normal(0, .26, (n, 3)); vv = dr * (4.5 + 5 * rs.rand(n))[:, None]; p = m0 + ax * .2 + rs.normal(0, .12, (n, 3)) + vv * u[:, None]; p[:, 2] -= 4.9 * u * u; m = born & (((p - pos) @ f) > .5); PP.append(p[m]); RR.append((.002 + .005 * rs.rand(n) ** 3)[m]); VV.append(vv[m])
        P, r, v = np.concatenate(PP), np.concatenate(RR), np.concatenate(VV); rebuild(s.so, *gouttes(P, r, v, 1 + np.linalg.norm(v, axis=1) * .006 / r * lent * .6))
        # les ronds dans l'eau : une image répétée tous les 4 m
        N = s.px; im = np.zeros((N, N), np.float32); per = .55 + .3 * s.R[:, 0]; ph = T / per + s.R[:, 1]; cy = np.floor(ph); u = (ph - cy) * per; X = ((np.sin((cy + 1) * 12.9898 + s.R[:, 3] * 50) * 43758.5453) % 1 * N).astype(int); Y = ((np.sin((cy + 1) * 78.233 + s.R[:, 4] * 50) * 43758.5453) % 1 * N).astype(int); mp = N / 4.
        for a, b, w in zip(X, Y, u): R = .02 + .42 * w; k = int((R + .06) * mp) + 1; g = np.arange(-k, k + 1); gx, gy = np.meshgrid(g, g, indexing='ij'); d = np.hypot(gx, gy) / mp; im[(a + gx) % N, (b + gy) % N] += np.cos((d - R) * 150) * np.exp(-((d - R) / .035) ** 2) * math.exp(-w * 5) * min(1, w * 40)
        q = np.ones((N, N, 4), np.float32); q[..., :3] = (im * .5 + .5)[..., None]; s.img.pixels.foreach_set(q.ravel()); s.img.update()
# ── les éclairs ──
FLASH = [(18.5, 1.0), (18.66, .55), (18.98, .75), (19.12, .35), (PL.ROAR, 1.15), (PL.ROAR + .22, .6), (PL.FL2, .9), (PL.FL2 + .16, .5), (24.28, .45), (PL.FL3, .8), (PL.FL3 + .2, .4), (26.25, .7)]
def eclat(t):
    s = 0.
    for t0, g in FLASH:
        u = t - t0 + 1e-4
        if u >= 0: tau = .085 if t0 < 20 else .30; s += g * math.exp(-u / tau)
    return s
def eclair(seed, a, b, mat, r=.05):
    rs = np.random.RandomState(seed); T = Tas()
    def br(p, q, r, n):
        L = [A(p, float), A(q, float)]
        for i in range(7):
            M = [L[0]]
            for x, y in zip(L[:-1], L[1:]): d = np.linalg.norm(y - x); M += [(x + y) / 2 + rs.normal(0, .11 * d, 3), y]
            L = M
        P = A(L); k = len(P); th = np.arange(5) / 5 * TAU; T.add(P[:, None] + np.stack([np.cos(th), np.sin(th), 0 * th], -1)[None] * (r * np.linspace(1, .5, k))[:, None, None], grille(k, 5, True))
        if n: [br(P[j], P[j] + (P[-1] - P[0]) * (.18 + .25 * rs.rand()) + rs.normal(0, 5, 3), r * .45, n - 1) for j in rs.randint(k // 8, k * 3 // 4, 4)]
    br(a, b, r * .6, 2); d = T.mesh(f'eclair{seed}', [mat]); o = bpy.data.objects.new(d.name, d); bpy.context.scene.collection.objects.link(o); return o
fv0 = lambda D, f, k: D[k][f[:, 0]]
# ── les plumes (version 12) ──
class Plumes:
    def __init__(s, n=95000):
        D = np.load(f'{rex.ICI}/sortie/rex/rex.npz'); v, f = D['v'], D['f']; rs = np.random.RandomState(5); a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; nr = np.cross(b - a, c - a); ar = np.linalg.norm(nr, axis=1); nr = nr / np.maximum(ar, 1e-12)[:, None]; nr = nr * (np.sign(((nr * (a - A([0, 0, 0]) - np.c_[a[:, 0], 0 * a[:, 0], np.interp(a[:, 0], *zip(*sorted((float(q[0]), float(q[1])) for q in rex.SPINE)))]) * [0, 1, 1]).sum(1) * ar)[a[:, 2] > 3].sum()) or 1); print('normales', nr[(a[:, 2] > 3.2) & (fv0(D, f, 'dors') > .8)].mean(0)); fv = lambda k: D[k][f[:, 0]]; ga = 1 - np.clip((fv('tete') - .25) * 2.2, 0, 1); H = (a - MA.HO) @ MA.HR / MA.HS; ga = np.maximum(ga, np.clip((.36 - H[:, 0]) / .1, 0, 1) * fv('tete') * (H[:, 2] > -.02)); ga *= (fv('mouth') < .05) * (fv('patte') < .5) * 1. + (fv('patte') >= .5) * np.clip((a[:, 2] - 1.75) / .5, 0, 1); ga *= np.clip(1.1 - .25 * (fv('dors') < -.5), 0, 1)
        i = rs.choice(len(f), n, p=ar * ga / (ar * ga).sum()); q = rs.rand(n, 2); m = q.sum(1) > 1; q[m] = 1 - q[m]; s.p = a[i] + (b - a)[i] * q[:, :1] + (c - a)[i] * q[:, 1:]; s.nr = nr[i]; s.w = D['w'][f[i, 0]]; do = D['dors'][f[i, 0]]; u = D['u'][f[i, 0]]; te = D['tete'][f[i, 0]]; s.L = (.20 + .16 * rs.rand(n)) * (1 + .7 * np.clip(do, 0, 1) + 1.0 * np.clip(do - .6, 0, 1) * (s.p[:, 0] > 2)) * (1 - .45 * te); s.L *= np.where(s.p[:, 0] < -4, 1.7, 1); s.j = rs.normal(0, .22, (n, 3)); s.k = 5
        back = A([-1., 0, -.35]); t = back - s.nr * (s.nr @ back)[:, None]; s.t = t / (np.linalg.norm(t, axis=1)[:, None] + 1e-6); st = .5 + .5 * np.sin(u * 7.2 + 3 * np.sin(s.p[:, 2] * 2.1) + do); base = np.where((do > .1)[:, None], A([.21, .085, .022]), A([.50, .37, .21])); base = base * (1 - .82 * PL.sm((st - .45) / .3)[:, None] * (do > -.1)[:, None]) + .0; base = np.where((te > .4)[:, None] | (rs.rand(n) < .04)[:, None], A([.42, .10, .02]), base) * (.7 + .6 * rs.rand(n))[:, None]
        cu = bpy.data.hair_curves.new('plumes'); cu.add_curves([s.k] * n); s.cu = cu; at = cu.attributes.new('col', 'FLOAT_VECTOR', 'CURVE'); at.data.foreach_set('vector', base.astype(np.float32).ravel()); ra = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); ra.data.foreach_set('value', np.tile(A([.0045, .0075, .0080, .0060, .0010]), n).astype(np.float32)); s.o = bpy.data.objects.new('plumes', cu); bpy.context.scene.collection.objects.link(s.o); m = Mat('plumes'); cu.materials.append(m.sortie(m.pbr(Base_Color=m.attr('col', True), Roughness=.6, Specular_IOR_Level=.25, Sheen_Weight=.3)))
    def maj(s, t, Ms):
        M = np.einsum('ij,jkl->ikl', s.w, Ms); rot = lambda x: np.einsum('ikl,il->ik', M[:, :3, :3], x); p = rot(s.p) + M[:, :3, 3]; n, tg = rot(s.nr), rot(s.t); w = MA.hits(t, 16, 5, .30); P = []
        for u in np.linspace(0, 1, s.k): P.append(p + s.L[:, None] * (n * (.50 * u - .22 * u * u) + (tg + s.j) * (.80 * u ** 1.25) + A([0, 0, -1.]) * (.16 + .5 * w) * u * u + A([-.10, .05 * math.sin(t * 9), 0]) * u * u * np.sin(s.p[:, :1] * 3 + t * 8)))
        s.cu.attributes['position'].data.foreach_set('vector', np.stack(P, 1).astype(np.float32).ravel()); s.cu.update_tag()
