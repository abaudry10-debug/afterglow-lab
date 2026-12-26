# Le décor, entièrement fabriqué en code : jungle simple (versions 5 à 9), puis vraies plantes, boue, arbres géants, pluie, éclairs.
import bpy, numpy as np, math
import rex, marche as MA, plan as PL
from noeuds import Mat
A = np.array; TAU = 2 * np.pi
sc = lambda: bpy.context.scene
# ── un bruit doux, en numpy ──
def _h(i, j, s): n = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + s * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
def vn(x, y, s=0): i, j = np.floor(x), np.floor(y); f, g = x - i, y - j; u, w = f * f * (3 - 2 * f), g * g * (3 - 2 * g); return (_h(i, j, s) * (1 - u) + _h(i + 1, j, s) * u) * (1 - w) + (_h(i, j + 1, s) * (1 - u) + _h(i + 1, j + 1, s) * u) * w
def fbm(x, y, s=0, o=4): r, a = 0, .5; x, y = A(x, float), A(y, float); return sum(a * .5 ** k * (vn(x * 2.03 ** k + 17 * k, y * 2.03 ** k - 9 * k, s + k) * 2 - 1) for k in range(o))
class Tas:
    """accumule des morceaux de maillage : points, faces à 4 côtés, matière, valeur libre"""
    def __init__(s): s.v, s.f, s.m, s.a, s.n = [], [], [], [], 0
    def add(s, v, f, m=0, a=0.): v = np.asarray(v, float).reshape(-1, 3); f = np.asarray(f, int).reshape(-1, 4); s.v.append(v); s.f.append(f + s.n); s.m.append(np.full(len(f), m)); s.a.append(np.broadcast_to(np.asarray(a, float), (len(v),))); s.n += len(v)
    def mesh(s, nom, mats, lisse=True):
        o = rex.maillage(nom, np.concatenate(s.v), np.concatenate(s.f), lisse); d = o.data; rex.attr(o, 'a', np.concatenate(s.a)); d.polygons.foreach_set('material_index', np.concatenate(s.m).astype(np.int32)); [d.materials.append(m) for m in mats]; bpy.data.objects.remove(o); return d
def grille(nu, nv, ferme=False):
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv if ferme else nv - 1), indexing='ij'); k = (j + 1) % nv; return np.stack([i * nv + j, i * nv + k, (i + 1) * nv + k, (i + 1) * nv + j], -1).reshape(-1, 4)
def poser(d, p, rz=0., s=1., rx=0., ry=0., col=None):
    o = bpy.data.objects.new(d.name, d); o.location = p; o.rotation_euler = (rx, ry, rz); o.scale = (s, s, s) if np.isscalar(s) else s; (col or sc().collection).objects.link(o); return o
# ── les plantes ──
def palme(T, rs, base, az, L, el0, chute, np_=28, lp=.30, wp=.030, m=0, mt=1, r=.012):
    """une palme de fougère : une nervure qui retombe, des folioles de chaque côté"""
    k = np_ + 1; u = np.linspace(0, 1, k); el = el0 - chute * u ** 1.3; dl = L / np_; h = np.r_[0, np.cumsum(np.cos(el[:-1]) * dl)]; z = np.r_[0, np.cumsum(np.sin(el[:-1]) * dl)]; tw = az + rs.normal(0, .25) * u ** 2; D = np.c_[np.cos(tw), np.sin(tw), 0 * u]; P = A(base) + D * h[:, None] + np.c_[0 * u, 0 * u, z]; t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; s = np.c_[-np.sin(tw), np.cos(tw), 0 * u]; nn = np.cross(t, s); nn /= np.linalg.norm(nn, axis=1)[:, None]
    q = r * (1 - .8 * u); T.add(np.stack([P + s * q[:, None], P + nn * q[:, None], P - s * q[:, None], P - nn * q[:, None]], 1), grille(k, 4, True), mt, .3)
    V, F, Q = [], [], []
    for sg in (1, -1):
        l = lp * L * (np.sin(np.pi * np.clip(u * .93 + .07, 0, 1)) ** .7) * (1 + rs.normal(0, .07, k)); w = wp * L * .55 * (.5 + .5 * np.sin(np.pi * u)); d = s * sg * .93 + t * .38 + nn * rs.normal(-.10, .10, k)[:, None]; d /= np.linalg.norm(d, axis=1)[:, None]; dr = A([0, 0, -1.])
        a0 = P[2:]; d, l, w, tt = d[2:], l[2:, None], w[2:, None], t[2:]; m1 = a0 + d * l * .45 + dr * l * .05; e = a0 + d * l + dr * l * .22; b = len(V) and sum(len(x) for x in V); pts = np.stack([a0 - tt * w * .5, a0 + tt * w * .5, m1 + tt * w * .75, m1 - tt * w * .75, e + tt * w * .10, e - tt * w * .10], 1); n = len(a0); o = (b + np.arange(n) * 6)[:, None]; V.append(pts.reshape(-1, 3)); F.append(np.concatenate([o + A([0, 1, 2, 3]), o + A([3, 2, 4, 5])])); Q.append(np.repeat(u[2:] * .5 + rs.rand(n) * .5, 6))
    T.add(np.concatenate(V), np.concatenate(F), m, np.concatenate(Q))
def fougere(seed, n=12, L=1.25, mats=None):
    rs = np.random.RandomState(seed); T = Tas()
    for i in range(n): l = L * (.7 + .5 * rs.rand()); palme(T, rs, (0, 0, .02), TAU * i / n + rs.normal(0, .2), l, 1.25 - .55 * rs.rand(), 1.5 + .6 * rs.rand(), 26)
    for i in range(3): palme(T, rs, (0, 0, .02), rs.rand() * TAU, L * .55, 1.45, .5, 16)
    return T.mesh(f'fougere{seed}', mats)
def arbre_fougere(seed, H=3., mats=None, L=2.4, n=17):
    rs = np.random.RandomState(seed); T = Tas(); k, m = 40, 14; u = np.linspace(0, 1, k); th = np.arange(m) / m * TAU; bx, by = .35 * u ** 2 * rs.normal(0, 1), .35 * u ** 2 * rs.normal(0, 1); r = .15 * ((1 + 1.1 * np.exp(-u * 9)) * (1 + .18 * np.sin(u * 62)))[:, None] * (1 + .12 * np.sin(th * 7 + u[:, None] * 30)); V = np.stack([bx[:, None] + r * np.cos(th), by[:, None] + r * np.sin(th), (u * H)[:, None] + 0 * r], -1); T.add(V, grille(k, m, True), 2, .5); top = (bx[-1], by[-1], H - .03)
    for i in range(n): palme(T, rs, top, TAU * i / n * 2.4 + rs.normal(0, .1), L * (.8 + .35 * rs.rand()), 1.15 - .9 * (i / n) + rs.normal(0, .1), 1.25 + .5 * rs.rand(), 40, .24, .020)
    for i in range(7): palme(T, rs, (top[0], top[1], H - .12), rs.rand() * TAU, L * .75, -.35, .9, 20, .20, .02, 3, 2)
    return T.mesh(f'arbref{seed}', mats)
def herbe(seed, mats, n=46, H=.42, R=.22):
    rs = np.random.RandomState(seed); T = Tas(); k = 5; u = np.linspace(0, 1, k)
    for i in range(n): a, b = rs.rand() * TAU, R * rs.rand() ** .5; p = A([np.cos(a) * b, np.sin(a) * b, 0]); az = a + rs.normal(0, .8); h = H * (.5 + .7 * rs.rand()); c = .25 + .7 * rs.rand(); d = A([np.cos(az), np.sin(az), 0]); s = A([-np.sin(az), np.cos(az), 0]) * .0085 * (1 + rs.rand()); C = p + d * (h * c * u ** 2)[:, None] + A([0, 0, 1]) * (h * (u - .3 * c * u ** 2))[:, None]; w = (1 - u ** 1.6)[:, None] + .04; T.add(np.stack([C - s * w, C + s * w], 1), grille(k, 2), 0, rs.rand())
    return T.mesh(f'herbe{seed}', mats)
def tronc(seed, mats, R=.95, H=24., racines=6):
    rs = np.random.RandomState(seed); T = Tas(); k, m = 260, 150; u = np.linspace(0, 1, k) ** 2.2; z = u * H - .35; th = np.arange(m) / m * TAU; TH, Z = np.meshgrid(th, z); fl = np.exp(-np.maximum(Z, 0) / 1.15); ro = sum(np.exp(-((((TH - a + np.pi) % TAU) - np.pi) / w) ** 2) * g for a, w, g in zip(np.arange(racines) / racines * TAU + rs.normal(0, .25, racines), .20 + .14 * rs.rand(racines), .7 + .8 * rs.rand(racines)))
    r = R * (1 - .35 * Z / H) * (1 + fl * (.22 + 1.05 * ro)); e = np.abs(fbm(TH / TAU * 26 * R, Z * .55, seed, 4)) * 2; c0 = fbm(np.cos(TH) * 1.6 + 5, np.sin(TH) * 1.6 + Z * .35, seed + 9, 3); r = r + R * (.10 * np.clip(.35 - e, -1, .35) * -1 + .10 * c0); r[:, -1] = r[:, -1]; bx = .5 * fbm(z * .08, 0 * z, seed + 3, 2)[:, None] * np.clip(Z / 4, 0, 1); T.add(np.stack([bx + r * np.cos(TH), r * np.sin(TH), Z], -1), grille(k, m, True), 0, np.clip(1 - Z / 5, 0, 1).ravel()); return T.mesh(f'tronc{seed}', mats)
def conifere(seed, mats, H=17.):
    rs = np.random.RandomState(seed); T = Tas(); k, m = 14, 9; u = np.linspace(0, 1, k); th = np.arange(m) / m * TAU; r = (.26 * (1 - u) + .03)[:, None]; T.add(np.stack([r * np.cos(th), r * np.sin(th), (u * H)[:, None] + 0 * th], -1), grille(k, m, True), 1, .5)
    for i in range(95): v = .16 + .84 * (i / 95) ** .85; l = (1 - v) ** .8 * 4.0 * (.7 + .5 * rs.rand()) + .35; palme(T, rs, (0, 0, v * H), i * 2.4 + rs.normal(0, .3), l, .25 + .3 * v, .75, 11, .30, .13, 0, 1, .025)
    return T.mesh(f'conifere{seed}', mats)
def rocher(seed, mats):
    rs = np.random.RandomState(seed); T = Tas(); k, m = 26, 36; ph = np.linspace(.02, np.pi - .02, k); th = np.arange(m) / m * TAU; TH, PH = np.meshgrid(th, ph); x, y, z = np.sin(PH) * np.cos(TH), np.sin(PH) * np.sin(TH), np.cos(PH); r = 1 + .55 * fbm(x * 1.4 + z * .9 + 7, y * 1.4 - z * .7, seed, 4); T.add(np.stack([x * r, y * r * .8, z * r * .62], -1), grille(k, m, True), 0, .5); return T.mesh(f'rocher{seed}', mats)
def buche(seed, mats, L=6., R=.38):
    rs = np.random.RandomState(seed); T = Tas(); k, m = 60, 40; u = np.linspace(0, 1, k); th = np.arange(m) / m * TAU; TH, U = np.meshgrid(th, u); r = R * (1 - .3 * U) * (1 + .16 * fbm(TH / TAU * 16, U * 5, seed, 4)) * np.where((U < .004) | (U > .996), .05, 1); T.add(np.stack([U * L - L / 2, r * np.cos(TH), r * np.sin(TH)], -1), grille(k, m, True), 0, .9); return T.mesh(f'buche{seed}', mats)
def liane(seed, mats, D=5.):
    rs = np.random.RandomState(seed); T = Tas(); k = 70; u = np.linspace(0, 1, k); P = np.c_[(u - .5) * D, .3 * np.sin(u * 5 + seed), -(1 - (2 * u - 1) ** 2) * (8.5 + 3.5 * rs.rand())]; r = .032 * (1 + .3 * np.sin(u * 40)); th = np.arange(6) / 6 * TAU; T.add((P[:, None] + np.stack([0 * th, np.cos(th), np.sin(th)], -1)[None] * r[:, None, None]), grille(k, 6, True), 0, .5)
    for i in range(110): p = P[rs.randint(k)]; a = rs.rand() * TAU; s = .07 + .06 * rs.rand(); d = A([np.cos(a) * .5, np.sin(a) * .5, -.8]) * s; n = A([-np.sin(a), np.cos(a), 0]) * s * .4; T.add([p, p + d * .5 + n, p + d, p + d * .5 - n], [(0, 1, 2, 3)], 1, rs.rand())
    return T.mesh(f'liane{seed}', mats)
# ── les matières du décor ; hum : 0 sec … 1 trempé ──
def m_feuille(nom, a, b, hum=0., tr=.35):
    m = Mat(nom); q = m.attr('a'); r = m.alea(); c = m.mix(m.sat(q * .7 + r * .3), a, b); c = m.mix(m.ss(.93, 1., q) * .5, c, (.16, .11, .03)); p = m.pbr(Base_Color=c, Roughness=.48 - .30 * hum, Specular_IOR_Level=.5, Coat_Weight=.7 * hum, Coat_Roughness=.12); t = m.bsdf('Translucent', Color=m.mix(.55, c, (.20, .30, .04))); return m.sortie(m.mixs(tr, p, t))
def m_ecorce(nom, hum=0., mousse=.6):
    m = Mat(nom); p = m.coord(); a = m.attr('a'); z = m.vm('MULTIPLY', p, (1, 1, .22)); n = m.noise(z, 7., 6, .65, .6); n2 = m.noise(p, 1.3, 4); c = m.mix(n, (.022, .016, .011), (.135, .095, .062)); mo = m.sat(m.ss(.42, .62, n2 + a * .30) * mousse); c = m.mix(mo, c, m.mix(m.noise(p, 30., 3), (.022, .040, .010), (.070, .105, .022))); return m.sortie(m.pbr(Base_Color=m.mix(hum * .45, c, (.006, .005, .004)), Roughness=.85 - .45 * hum, Coat_Weight=.6 * hum, Coat_Roughness=.15, Normal=m.bump(n + mo * .4 * m.noise(p, 45., 3), .05, .9)))
def m_roche(hum=0.): m = Mat('roche'); p = m.coord(); n = m.noise(p, 2.4, 8, .62); c = m.mix(n, (.035, .034, .032), (.17, .16, .145)); c = m.mix(m.ss(.5, .66, m.noise(p, 1.1, 4)) * .7, c, (.045, .066, .018)); return m.sortie(m.pbr(Base_Color=m.mix(hum * .4, c, (.01, .01, .01)), Roughness=.8 - .5 * hum, Coat_Weight=.5 * hum, Coat_Roughness=.12, Normal=m.bump(n, .12, .8)))
def m_sol(nom='sol', boue=0., hum=0.):
    m = Mat(nom); p = m.geo(); x, y, z = m.xyz(p); n = m.noise(p, 1.1, 6, .6); f = m.noise(p, 14., 6, .65); g = m.noise(p, 70., 3, .6); ch = m.attr('chemin')
    terre = m.mix(f, (.060, .040, .023), (.155, .110, .066)); feu = m.voro(p, 11., out='Color'); litiere = m.mix(m.xyz(feu)[0], (.050, .034, .018), (.17, .10, .042)); mou = m.mix(f, (.018, .032, .009), (.060, .082, .020)); c = m.mix(m.ss(.40, .62, n + f * .25 - .12), litiere, mou); c = m.mix(ch, c, terre); h = f * .5 + g * .18 + m.voro(p, 11.) * .5 * (1 - ch); ru = .92
    if boue: b = m.mix(f, (.030, .019, .011), (.078, .050, .029)); c = m.mix(ch, c, b); w = m.sat(ch * (.35 + .45 * hum) + m.ss(.45, .7, n) * hum); ru = .90 - .62 * w + .22 * f * w; return m.sortie(m.pbr(Base_Color=c, Roughness=ru, Specular_IOR_Level=.5, Coat_Weight=w * .5, Coat_Roughness=.10, Normal=m.bump(h, .035, .8)))
    return m.sortie(m.pbr(Base_Color=c, Roughness=ru, Specular_IOR_Level=.3, Normal=m.bump(h, .04, .8)))
def m_eau(rid=None):
    m = Mat('eau'); p = m.geo(); nor = m.bump(m.noise(p, 9., 3), .0015, .35)
    if rid is not None: x, y, z = m.xyz(p); t = m.n('TexImage', image=rid, interpolation='Cubic'); m.set(t.inputs[0], m.vm('SCALE', p, sc=.25)); from noeuds import V; nor = m.bump(V(m, t.outputs[0]), .010, .9)
    return m.sortie(m.pbr(Base_Color=(.022, .015, .009), Roughness=.015, Specular_IOR_Level=.55, IOR=1.33, Normal=nor))
# ── le relief : un chemin de boue plat, des bords qui montent ──
def relief(x, y, fin=True):
    b = np.abs(y - .2 * np.sin(x * .13)); bord = PL.sm((b - 2.6 - .7 * fbm(x * .35, y * 0, 5, 2)) / 3.2); z = .16 * fbm(x * .45, y * .45, 1, 3) * (.35 + .65 * bord) + bord * (.32 + .35 * fbm(x * .16, y * .16, 3, 3)) - .045 * (1 - bord)
    if fin: z = z + .045 * fbm(x * 2.6, y * 2.6, 2, 4) * (1 - .3 * bord) + .016 * fbm(x * 11, y * 11, 8, 3)
    return z, 1 - PL.sm((b - 2.2 - .9 * fbm(x * .5, y * .5, 6, 3)) / 1.6)
def seg(px, py, a, b, r): d = b - a; h = np.clip(((px - a[0]) * d[0] + (py - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(px - a[0] - h * d[0], py - a[1] - h * d[1]) - r
class Sol:
    def __init__(s, mats, x0=-4., x1=66., y0=-10.5, y1=5.5, pas=.032, eau=None, prints=True):
        s.pr = prints; nx, ny = int((x1 - x0) / pas), int((y1 - y0) / pas); x, y = np.linspace(x0, x1, nx), np.linspace(y0, y1, ny); s.X, s.Y = np.meshgrid(x, y, indexing='ij'); s.x, s.y = x, y; s.Z0, ch = relief(s.X, s.Y); s.Z0 = s.Z0.astype(np.float32); s.ob = rex.maillage('sol', np.stack([s.X, s.Y, s.Z0], -1).reshape(-1, 3), grille(nx, ny)); rex.attr(s.ob, 'chemin', ch.ravel()); s.ob.data.materials.append(mats[0]); s.fait = -1
        X, Y = np.meshgrid(np.linspace(-90, 130, 440), np.linspace(-60, 110, 340), indexing='ij'); Z, c2 = relief(X, Y, False); ins = (X > x0 + .3) & (X < x1 - .3) & (Y > y0 + .3) & (Y < y1 - .3); Z = Z - .35 * ins; o = rex.maillage('sol2', np.stack([X, Y, Z], -1).reshape(-1, 3), grille(440, 340)); rex.attr(o, 'chemin', (c2 * 1.).ravel()); o.data.materials.append(mats[0])
        if eau is not None: e = rex.maillage('eau', A([(x0, y0, eau), (x1, y0, eau), (x1, y1, eau), (x0, y1, eau)], float), A([(0, 1, 2, 3)])); e.data.materials.append(mats[1])
    def pas(s, t):
        """creuse les empreintes des pas déjà posés"""
        if not s.pr: return
        C = [c for c in MA.CONT if c[0] <= t + 1e-6]
        if len(C) == s.fait: return
        s.fait = len(C); Z = s.Z0.copy()
        for tc, sd in C:
            sg = 1 if sd == 0 else -1; f = MA.footpos(tc, sd); i0, i1 = np.searchsorted(s.x, [f[0] - .75, f[0] + 1.25]); j0, j1 = np.searchsorted(s.y, [f[1] - .95, f[1] + .95])
            if i1 - i0 < 4: continue
            X, Y = s.X[i0:i1, j0:j1], s.Y[i0:i1, j0:j1]; d = np.hypot(X - f[0] - .02, Y - f[1]) - .23
            for p, r in MA.TOES: a, b = p[0] - MA.MTP, p[-1] - MA.MTP; m = A([1, sg]); d = np.minimum(d, seg(X, Y, f[:2] + a[:2] * m, f[:2] + b[:2] * m, r[1] * 1.12))
            w = fbm(X * 6, Y * 6, int(tc * 7) % 90, 3); d = d + .05 * w; q = PL.sm((.05 - d) / .10); Z[i0:i1, j0:j1] = Z[i0:i1, j0:j1] * (1 - .8 * q) + q * (-.135) + .085 * np.exp(-((d - .105) / .065) ** 2) * (1 + 1.6 * w)
        s.ob.data.vertices.foreach_set('co', np.stack([s.X, s.Y, Z], -1).astype(np.float32).ravel()); s.ob.data.update()
# ── la caméra vue par le décor : ce qui cacherait le dinosaure est écarté ──
_CAM = [(t, *MA.cam(t)) for t in np.arange(9.0, 26, .12)]
_cp = A([c[1] for c in _CAM], float); _cf = A([c[2] - c[1] for c in _CAM], float); _cd = np.linalg.norm(_cf, axis=1); _cf = _cf / _cd[:, None]; _cr = np.cross(_cf, [0, 0, 1.]); _cr /= np.linalg.norm(_cr, axis=1)[:, None]; _cu = np.cross(_cr, _cf); _ck = A([1 / math.tan(c[3] / 2) for c in _CAM])
def gene(x, y, r, h, haut=-.80):
    """vrai si l'objet passe devant le dinosaure, ou trop près de la caméra"""
    if np.any(np.hypot(x - _cp[:, 0], y - _cp[:, 1]) < r + 1.0): return True
    P = A([[x, y, h * .95], [x, y, h * .5], [x, y, .2]]); d = P[None] - _cp[:, None]; z = np.einsum('ijk,ik->ij', d, _cf); zz = np.maximum(z, 1e-3); X = np.einsum('ijk,ik->ij', d, _cr) / zz * _ck[:, None] * 16 / 9; Y = np.einsum('ijk,ik->ij', d, _cu) / zz * _ck[:, None]; m = z > .1
    return bool(np.any((z[:, 0] < _cd + 1.2) & np.any((np.abs(X) < 1.05 + r / np.maximum(z, .3) * 3) & m, 1) & (np.where(m, Y, -9).max(1) > haut)))
def semer(rs, n, bx, by, dist, f, tries=9):
    L = []; k = 0
    while len(L) < n and k < n * tries:
        k += 1; x, y = rs.uniform(*bx), rs.uniform(*by)
        if any((x - a) ** 2 + (y - b) ** 2 < dist * dist for a, b in L[-400:]) or not f(x, y): continue
        L.append((x, y))
    return L
def jungle(hum=0., geants=False, prints=True, boue=True, eau=None, rid=None):
    """la vraie jungle (versions 10 à 20)"""
    rs = np.random.RandomState(11); fe = [m_feuille('f1', (.018, .055, .010), (.060, .135, .020), hum), m_feuille('f2', (.030, .070, .012), (.105, .155, .026), hum), m_feuille('f3', (.014, .045, .016), (.045, .100, .030), hum)]; ec = m_ecorce('ec', hum); sec = m_feuille('sec', (.075, .045, .018), (.15, .10, .045), hum, .2); tige = m_feuille('tige', (.05, .06, .015), (.07, .05, .02), hum, .05)
    ro = [rocher(i, [m_roche(hum)]) for i in range(4)]; FO = [fougere(i, 11 + i % 4, 1.1 + .16 * (i % 3), [fe[i % 3], tige]) for i in range(6)]; AF = [arbre_fougere(30 + i, 2.3 + .8 * i, [fe[(i + 1) % 3], tige, ec, sec]) for i in range(4)]; HE = [herbe(60 + i, [fe[i % 3]]) for i in range(4)]; CO = [conifere(80 + i, [fe[2], ec]) for i in range(3)]; BU = [buche(90 + i, [ec], 5 + 2 * i) for i in range(2)]
    sol = Sol([m_sol('sol', 1. if boue else 0., hum), m_eau(rid)], eau=eau, prints=prints); zz = lambda x, y: float(relief(A([x]), A([y]), False)[0][0]); chem = lambda x, y: abs(y - .2 * math.sin(x * .13)); out = []
    for i, (x, y) in enumerate(semer(rs, 1000, (-24, 84), (-17, 21), .62, lambda x, y: chem(x, y) > 3.0 + .8 * rs.rand() and not gene(x, y, .5, 1.0))): s = .55 + .75 * rs.rand(); out.append(poser(FO[i % 6], (x, y, zz(x, y) - .04), rs.rand() * TAU, s, rs.normal(0, .08), rs.normal(0, .08)))
    for i, (x, y) in enumerate(semer(rs, 1500, (0, 70), (-12, 9), .26, lambda x, y: chem(x, y) > 2.3 + 1.2 * rs.rand() and not gene(x, y, .2, .4, -.62))): out.append(poser(HE[i % 4], (x, y, zz(x, y) - .02), rs.rand() * TAU, .5 + .8 * rs.rand()))
    for i, (x, y) in enumerate(semer(rs, 95, (-30, 90), (-20, 30), 2.6, lambda x, y: chem(x, y) > 4.9 and not gene(x, y, 2.2, 4.5))): out.append(poser(AF[i % 4], (x, y, zz(x, y) - .1), rs.rand() * TAU, .8 + .5 * rs.rand(), rs.normal(0, .05), rs.normal(0, .05)))
    for i, (x, y) in enumerate(semer(rs, 60, (-10, 75), (-14, 14), 1.8, lambda x, y: chem(x, y) > 3.3 and not gene(x, y, .8, .8))): poser(ro[i % 4], (x, y, zz(x, y)), rs.rand() * TAU, .22 + .6 * rs.rand() ** 2)
    for i in range(130): x, y = rs.uniform(0, 66), rs.uniform(-3.4, 3.4); poser(ro[i % 4], (x, y, zz(x, y) - .02), rs.rand() * TAU, .02 + .07 * rs.rand() ** 2)
    for i, (x, y) in enumerate(semer(rs, 14, (-10, 75), (4.5, 16), 5, lambda x, y: not gene(x, y, 3, .9))): poser(BU[i % 2], (x, y, zz(x, y) + .2), rs.rand() * TAU, 1, rs.rand() * 6, rs.normal(0, .06))
    loin = (lambda x, y: math.hypot(x - 30, y) > 24 or y > 15) if not geants else (lambda x, y: y > 26 or x < -14)
    for i, (x, y) in enumerate(semer(rs, 260, (-85, 100), (-45, 75), 3.0, lambda x, y: loin(x, y) and (y > 5 or x < -26) and chem(x, y) > 7 and not gene(x, y, 4, 17))): poser(CO[i % 3], (x, y, zz(x, y) - .3), rs.rand() * TAU, .75 + .6 * rs.rand())
    for i, (x, y) in enumerate(semer(rs, 230, (-60, 95), (15, 34), 1.7, lambda x, y: True)): poser(FO[i % 6], (x, y, zz(x, y) - .2), rs.rand() * TAU, 2.4 + 1.6 * rs.rand(), rs.normal(0, .1), rs.normal(0, .1))  # le sous-bois du fond ferme l'horizon
    if geants:
        TR = [tronc(100 + i, [ec], .75 + .22 * i, 62., 5 + i % 3) for i in range(5)]; LI = [liane(120 + i, [ec, fe[i % 3]], 9 + 2 * i) for i in range(4)]
        L = semer(rs, 110, (-55, 72), (-26, 46), 4.1, lambda x, y: chem(x, y) > 5.6 and not gene(x, y, 2.4, 12))
        for i, (x, y) in enumerate(L): poser(TR[i % 5], (x, y, zz(x, y)), rs.rand() * TAU, .85 + .45 * rs.rand(), rs.normal(0, .025), rs.normal(0, .025))
        for i, (x, y) in enumerate(semer(rs, 34, (-14, 66), (3, 20), 2.5, lambda x, y: True)): poser(LI[i % 4], (x, y, 17.5 + 5 * rs.rand()), rs.rand() * TAU, 1.)
    return sol, out
