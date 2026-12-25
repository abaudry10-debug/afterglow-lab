"""Les formes du bouclier des gardiens, en numpy : silhouette, bombé, courbes, reliefs, tête sculptée. Tout ce qui est long (contours, reliefs, volumes) est gardé dans cache/ :
le reste du code ne demande que numpy, pour tourner dans le Python fourni avec Blender. Repère local : x vers la droite, z vers le haut, y vers le fond (la face regarde -y) ; mètres."""
import math, os, sys
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(ICI, 'cache'); os.makedirs(CACHE, exist_ok=True)
TAU = 2 * math.pi
# ── la silhouette ── une pointe en bas, deux oreilles dressées en haut : le contour d'une tête de chien de garde, commun aux cinq versions
HALF = [(0, .452), (.10, .452), (.20, .470), (.29, .515), (.37, .590), (.452, .705), (.505, .560), (.535, .400), (.543, .220), (.532, .040), (.497, -.140), (.430, -.320), (.330, -.480), (.190, -.640), (0, -.775)]
RND = .022  # arrondi des pointes
def smooth_half(n=60):
    """les deux arcs (haut, puis côté) en courbes de Catmull-Rom, l'oreille et la pointe restent vives"""
    def cr(P):
        P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
        for i in range(1, len(Q) - 2):
            u = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3))
        return np.vstack(o + [P[-1:]])
    a, b = cr([(-.10, .452)] + HALF[:6])[n:], cr(HALF[5:]); return a, b
def core():
    a, b = smooth_half(); R = np.vstack([a[:-1], b]); L = R[::-1] * [-1, 1]; return np.vstack([R, L[1:-1]])  # sens horaire vu de face, depuis le milieu du haut
STEP = .0016; X0, X1, Z0, Z1 = -.60, .60, -.83, .76
def grid(): x = np.arange(X0, X1 + STEP / 2, STEP); z = np.arange(Z0, Z1 + STEP / 2, STEP); return x, z
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def cached(name, fn):
    p = f'{CACHE}/{name}.npz'
    if os.path.exists(p): q = np.load(p); return {k: q[k] for k in q.files}
    d = fn(); np.savez_compressed(p, **d); return d
def field():
    """distance signée au contour (négative dedans) et contours décalés"""
    def go():
        import cv2; from skimage.measure import find_contours; x, z = grid(); C = core(); k = 4; m = np.zeros((len(z) * k, len(x) * k), np.uint8); cv2.fillPoly(m, [np.round(np.c_[(C[:, 0] - X0) / STEP * k + (k - 1) / 2, (C[:, 1] - Z0) / STEP * k + (k - 1) / 2]).astype(np.int32)], 255); s = cv2.distanceTransform(255 - m, cv2.DIST_L2, 5) - cv2.distanceTransform(m, cv2.DIST_L2, 5); s = cv2.GaussianBlur(cv2.resize(s, (len(x), len(z)), interpolation=cv2.INTER_AREA) / k * STEP, (0, 0), 1.2) - RND; d = dict(sd=s.astype(np.float16)); s = s.astype(float)
        for off in (0, 22, 30, 45, 60, 68, 76, 90, 122, 155, 170, 190, 215):
            c = max(find_contours(s, -off / 1000), key=len); c = np.c_[X0 + c[:, 1] * STEP, Z0 + c[:, 0] * STEP]
            if np.linalg.norm(c[0] - c[-1]) < 1e-6: c = c[:-1]
            if np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1]) > 0: c = c[::-1]  # sens horaire
            i = np.argmin(np.abs(c[:, 0]) + (c[:, 1] < 0) * 9); c = np.roll(c, -i, 0); d[f'c{off}'] = resample(blur(c, 5), 2400).astype(np.float32)
        return d
    return cached('contours', go)
def blur(c, s, closed=True):
    r = int(3 * s); w = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); w /= w.sum(); q = np.vstack([c[-r:], c, c[:r]]) if closed else np.vstack([np.repeat(c[:1], r, 0), c, np.repeat(c[-1:], r, 0)]); return np.stack([np.convolve(q[:, k], w, 'valid') for k in range(c.shape[1])], 1)
def resample(c, n, closed=True):
    q = np.vstack([c, c[:1]]) if closed else c; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; u = np.linspace(0, s[-1], n, endpoint=not closed); return np.stack([np.interp(u, s, q[:, k]) for k in range(c.shape[1])], 1)
def length(c): return np.linalg.norm(np.diff(c, axis=0), axis=1).sum()
_F = {}
def contour(off):
    if not _F: _F.update(field())
    return _F[f'c{off}'].astype(float)
def sd():
    if not _F: _F.update(field())
    return _F['sd'].astype(float)

# ── le bombé ── la face avance de 20 cm au centre
def surf(x, z): return -(.150 * (1 - (x / .60) ** 2) + .055 * (1 - (z / .80) ** 2))
def normal(x, z): a, b = .300 * x / .36, .110 * z / .64; n = np.stack([np.broadcast_to(a, np.shape(x + z)), np.broadcast_to(-1., np.shape(x + z)), np.broadcast_to(b, np.shape(x + z))], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
def place(p2, h=0.):
    """point du plan (x, z), hauteur au-dessus de la face → espace"""
    p2 = np.asarray(p2, float); x, z = p2[..., 0], p2[..., 1]; return np.stack([x, surf(x, z), z], -1) + normal(x, z) * np.asarray(h, float)[..., None]
def frame(x, z, h=0.):
    """repère posé sur la face : matrice 4×4, -y local = vers le spectateur"""
    n = normal(np.float64(x), np.float64(z)); zz = np.array([0, 0, 1.]); zz -= n * (zz @ n); zz /= np.linalg.norm(zz); yy = -n; xx = np.cross(yy, zz); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2] = xx, yy, zz; M[:3, 3] = place(np.array([x, z]), np.float64(h)); return M
def onto(V, x=0., z=0., h=0., k=1., a=0.):
    """pose un petit maillage (plan x-z, devant = -y) sur la face, tourné de a dans le plan"""
    c, s = math.cos(a), math.sin(a); V = np.asarray(V) * k; V = np.stack([V[:, 0] * c - V[:, 2] * s, V[:, 1], V[:, 0] * s + V[:, 2] * c], 1); M = frame(x, z, h); return V @ M[:3, :3].T + M[:3, 3]
def nrm2(c, closed=True):
    d = (np.roll(c, -1, 0) - np.roll(c, 1, 0)) if closed else np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; return np.stack([-d[:, 1], d[:, 0]], 1)  # à gauche du sens de marche : vers l'extérieur pour un contour horaire
def ribbon(c, prof, closed=True, w=None):
    """moulure : profil fermé [(travers, hauteur)…] balayé le long d'une courbe du plan ; w : échelle le long de la courbe"""
    c = np.asarray(c, float); prof = np.asarray(prof, float); n = nrm2(c, closed); m, k = len(c), len(prof); w = np.ones(m) if w is None else w; b = prof[:, 0][None] * w[:, None]; h = prof[:, 1][None] * w[:, None]; V = place(c[:, None] + n[:, None] * b[..., None], h).reshape(-1, 3); i, j = np.meshgrid(np.arange(m if closed else m - 1), np.arange(k), indexing='ij'); q = (i + 1) % m; F = np.stack([i * k + j, i * k + (j + 1) % k, q * k + (j + 1) % k, q * k + j], -1).reshape(-1, 4)
    return V, F
def rnd(w, h0, h1, k=7, e=2.4):
    """profil bombé : largeur w, du dessous h0 au sommet h1"""
    a = np.linspace(math.pi, 0, 2 * k + 1); x = np.cos(a); y = np.sin(a); f = lambda v: np.sign(v) * np.abs(v) ** (2 / e); return [(w / 2 * f(p), h0 + (h1 - h0) * f(q)) for p, q in zip(x, y)] + [(w / 2, h0 - .002), (-w / 2, h0 - .002)]
def wire(c, h, r, k=8, closed=False, w=None):
    """fil rond dans l'espace : c courbe du plan, h hauteur (nombre ou tableau)"""
    P = place(c, np.broadcast_to(np.asarray(h, float), len(c))); d = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; u = normal(c[:, 0], c[:, 1]); u = u - d * np.sum(u * d, 1)[:, None]; u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(d, u); b = np.arange(k) / k * TAU; r = np.broadcast_to(np.asarray(r, float), len(c)) * (1 if w is None else w); m = len(c)
    V = (P[:, None] + r[:, None, None] * (np.cos(b)[None, :, None] * u[:, None] + np.sin(b)[None, :, None] * v[:, None])).reshape(-1, 3); i, j = np.meshgrid(np.arange(m if closed else m - 1), np.arange(k), indexing='ij'); q = (i + 1) % m; return V, np.stack([i * k + j, q * k + j, q * k + (j + 1) % k, i * k + (j + 1) % k], -1).reshape(-1, 4)
def mir(V, F): return np.asarray(V) * [-1, 1, 1], np.asarray(F)[:, ::-1]
def part(c, s0, s1, n=None):
    """portion d'un contour fermé entre deux fractions de sa longueur"""
    m = len(c); i = np.arange(round(s0 * m), round(s1 * m) + 1) % m; q = c[i]; return resample(q, n, False) if n else q

# ── les lettres ── dessinées par nous (pas de vraies runes), même alphabet que l'épée : BEWARE OF · THE DOG
LET = dict(G=[[(.95, 1.05), (.5, 1.3), (.05, .65), (.5, 0), (.95, .3), (.95, .65), (.55, .65)]], O=[[(.5, 1.3), (.95, .65), (.5, 0), (.05, .65), (.5, 1.3)], [(.5, .78), (.5, .52)]], D=[[(.15, 0), (.15, 1.3), (.92, .65), (.15, 0)]], B=[[(.18, 0), (.18, 1.3), (.85, 1.0), (.18, .68), (.9, .33), (.18, 0)]], E=[[(.88, 1.3), (.15, 1.12), (.15, .18), (.88, 0)], [(.15, .65), (.70, .65)]], W=[[(.0, 1.3), (.25, 0), (.5, .80), (.75, 0), (1., 1.3)]], A=[[(.05, 0), (.5, 1.3), (.95, 0)], [(.24, .45), (.76, .45)]], R=[[(.15, 0), (.15, 1.3), (.88, .98), (.15, .62), (.90, 0)]], F=[[(.90, 1.3), (.15, 1.12), (.15, 0)], [(.15, .65), (.72, .72)]], T=[[(.5, 0), (.5, 1.3)], [(.02, 1.3), (.98, 1.3)]], H=[[(.12, 0), (.12, 1.3)], [(.88, 0), (.88, 1.3)], [(.12, .65), (.88, .65)]])
def runes(size=.039, off=122):
    """les 14 lettres le long de la bande, dans l'ordre où elles s'allument : [(lettre, [courbes du plan], centre)]"""
    c = contour(off)[::-1]; m = len(c); zz = c[:, 1]; side = {}; o = []  # sens inverse : on descend à gauche, on remonte à droite, le haut des lettres vers le centre
    i0 = np.argmin(zz); L = c[:i0 + 1]; R = c[i0:]
    for q, word, rev in ((L, 'BEWARE OF', 0), (R, 'THE DOG', 1)):
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; ztop = .33; a = s[np.argmax((q[:, 1] < ztop) & (q[:, 0] < -.3))] if not rev else s[0] + .105; b = s[-1] - .105 if not rev else s[len(q) - 1 - np.argmax((q[::-1, 1] < ztop) & (q[::-1, 0] > .3))]
        for k, ch in enumerate(word):
            if ch == ' ': continue
            u = a + (b - a) * (k + .5) / len(word); p = np.array([np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])]); p2 = np.array([np.interp(u + .004, s, q[:, 0]), np.interp(u + .004, s, q[:, 1])]); d = p2 - p; d /= np.linalg.norm(d); n = np.array([-d[1], d[0]])
            o.append((ch, [np.array([p + d * (x - .5) * size + n * (y - .65) * size for x, y in pl]) for pl in LET[ch]], p))
    return o
# ── les rinceaux ── une tige qui descend de l'oreille à la pointe et s'enroule de part et d'autre
def spiral(cx, cz, r, a0, turns, dr=1, k=.10, n=90): th = np.linspace(0, TAU * turns, n); q = r * (1 - (1 - k) * (th / th[-1]) ** .85); return np.c_[cx + q * np.cos(a0 + dr * th), cz + q * np.sin(a0 + dr * th)]
def scrolls():
    """moitié droite : [(courbe, épaisseur 0…1 le long de la courbe)], tige puis volutes puis bourgeons"""
    c = contour(215); q = c[(c[:, 0] > 0)]; j = np.argmax(q[:, 0] + q[:, 1] * .8); q = q[j:np.argmin(q[:, 1]) + 1]; st = resample(blur(resample(q, 400, False), 6, False), 600, False); L = length(st); n = nrm2(st, False); o = [(st, np.sin(np.linspace(.15, math.pi - .1, 600)) ** .5)]; N_ = 11
    for k in range(N_):
        u = (k + .55) / N_; i = int(u * 599); sg = 1 if k % 2 == 0 else -1; r = (.042 if sg > 0 else .060) * (1 - .36 * u); d = -sg; p = st[i] + n[i] * sg * r * (.92 if sg > 0 else 1.0); t = st[min(i + 1, 599)] - st[i]; a0 = math.atan2(-n[i][1] * sg, -n[i][0] * sg); s = spiral(p[0], p[1], r, a0, 1.8, sg); o.append((s, np.linspace(1, .55, len(s)))); e = s[-1]; o.append((np.array([[e[0], e[1]], [e[0] + 1e-4, e[1]]]), np.array([2.3, 2.3])))
        b = a0 + sg * 2.5; q0 = p + r * .84 * np.array([math.cos(b), math.sin(b)]); dr = b + sg * .8; w = np.linspace(0, 1, 26); lf = q0 + np.c_[np.cos(dr - sg * w * .9), np.sin(dr - sg * w * .9)] * (w * r * .75)[:, None]; o.append((lf, 2.1 * np.sin(np.pi * np.clip(w * .96 + .02, 0, 1)) ** .8 + .1))
    return o
def raster(curves, r, soft=1.6, both=True):
    """dessine des courbes du plan dans la grille (0 à 1), demi-largeur r"""
    import cv2; x, z = grid(); k = 3; m = np.zeros((len(z) * k, len(x) * k), np.uint8)
    for c, w in curves:
        for sg in ((1, -1) if both else (1,)):
            q = np.c_[(c[:, 0] * sg - X0) / STEP * k + 1, (c[:, 1] - Z0) / STEP * k + 1]
            for i in range(len(q) - 1): cv2.line(m, tuple(int(v * 16) for v in q[i]), tuple(int(v * 16) for v in q[i + 1]), 255, max(1, round(2 * r * float(w[i]) / STEP * k)), cv2.LINE_AA, 4)
    return cv2.GaussianBlur(cv2.resize(m, (len(x), len(z)), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, (0, 0), soft)
def noise(s, seed=0, o=4):
    """bruit doux dans la grille ; s : taille des taches (x, z) en mètres"""
    import cv2; x, z = grid(); R = np.random.default_rng(seed); t = np.zeros((len(z), len(x)), np.float32); a = .5
    for _ in range(o): g = R.random((max(4, int(1.6 / s[1]) + 3), max(4, int(1.2 / s[0]) + 3))).astype(np.float32); t += a * cv2.resize(g, (len(x), len(z)), interpolation=cv2.INTER_CUBIC); a *= .5; s = (s[0] / 2, s[1] / 2)
    return t
sst = lambda v, a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((v - a) / (b - a), 0, 1))

# ── la tête du gardien ── volume sculpté, le même visage de plus en plus fin ; repère : centre du crâne, devant = -y
def cap(a, Y, Z, p, q, ra, rb, fy=1.):
    p, q = np.array(p, float), np.array(q, float); d = q - p; L = d @ d + 1e-9; u = np.clip(((a - p[0]) * d[0] + (Y - p[1]) * d[1] + (Z - p[2]) * d[2]) / L, 0, 1); return (np.sqrt((a - p[0] - u * d[0]) ** 2 + ((Y - p[1] - u * d[1]) / fy) ** 2 + (Z - p[2] - u * d[2]) ** 2) - (ra + (rb - ra) * u)) * min(1, fy)
MECHES = [((.118, -.010, .035), (.222, .030, .070), .036), ((.128, -.018, -.005), (.246, .028, .008), .037), ((.126, -.022, -.045), (.246, .024, -.062), .037), ((.112, -.026, -.085), (.216, .020, -.134), .036), ((.088, -.030, -.118), (.160, .014, -.200), .034), ((.052, -.034, -.140), (.090, .008, -.252), .033), ((.000, -.036, -.150), (.000, .004, -.282), .034)]
def head_sdf(fin):
    """fin 0 : volumes simples et collerette d'une pièce ; 1 : le même visage, ciselé (pelage, orbites, paupières, babines, crocs) ; les mèches sont alors des pièces à part"""
    def f(X, Y, Z):
        a = np.abs(X); E = lambda c, r: (np.sqrt(((a - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2) - 1) * min(r)
        d = E((0, 0, .050), (.158, .118, .138)); d = smin(d, cap(a, Y, Z, (.075, -.030, -.035), (.110, .000, -.060), .078, .070), .05)
        if not fin:
            for p, q, r in MECHES: d = smin(d, cap(a, Y, Z, p, q, r, .004, .62), .035)
        else: d = smin(d, cap(a, Y, Z, (.0, .0, -.120), (.0, .02, -.170), .080, .050), .05)
        d = smin(d, cap(a, Y, Z, (0, -.075, .075), (0, -.190, -.022), .050, .034), .030)  # chanfrein
        d = smin(d, cap(a, Y, Z, (0, -.095, -.050), (0, -.205, -.056), .066, .047), .030); d = smin(d, cap(a, Y, Z, (.022, -.190, -.062), (.026, -.205, -.066), .034, .030), .016)  # museau, babines
        jaw = cap(a, Y, Z, (0, -.060, -.118), (0, -.172, -.122), .050, .030, 1.) if fin else cap(a, Y, Z, (0, -.060, -.108), (0, -.150, -.104), .056, .040, 1.); d = smin(d, jaw, .012 if fin else .022)
        if not fin: d = smin(d, E((0, -.228, -.040), (.028, .020, .018)), .008); d = np.minimum(d, cap(a, Y, Z, (.034, -.186, -.084), (.033, -.190, -.124), .0100, .0025))  # truffe et crocs forgés
        d = smin(d, cap(a, Y, Z, (.030, -.122, .082), (.128, -.070, .128), .021, .012), .014)  # arcade sourcilière
        d = smin(d, cap(a, Y, Z, (0, -.090, .175), (0, -.112, .085), .012, .016), .022)
        ear = np.maximum(cap(a, Y, Z, (.098, .010, .140), (.168, .020, .345), .064, .006, .7), -(Y + .050)); d = smin(d, ear, .022); hollow = cap(a, Y, Z, (.106, -.050, .170), (.160, -.026, .305), .036, .005, 1.1); d = np.maximum(d, -hollow)
        if fin: d = smin(d, cap(a, Y, Z, (.106, -.012, .165), (.150, -.004, .270), .012, .002, 1.), .006); d = smin(d, cap(a, Y, Z, (.122, -.010, .160), (.160, -.002, .245), .010, .002, 1.), .005)
        d = -smin(-d, cap(a, Y, Z, (.058, -.136, .040), (.112, -.102, .066), .026, .020), .006)  # orbite
        gu = np.maximum(np.abs(Z + .0935 - .05 * np.clip(a - .03, 0, 1)) - .0045, Y + .085); d = np.maximum(d, -gu)  # gueule
        if fin:
            lid = np.abs(cap(a, Y, Z, (.060, -.112, .042), (.110, -.086, .063), .0255, .019)) - .0035; lid = np.maximum(lid, -(Y + .118 - .45 * (a - .058))); d = smin(d, lid, .005)  # paupières
            d = np.minimum(d, cap(a, Y, Z, (.036, -.196, -.084), (.034, -.200, -.122), .0085, .0012)); d = np.minimum(d, cap(a, Y, Z, (.024, -.186, -.112), (.024, -.190, -.082), .0065, .001))  # crocs
            ang = np.arctan2(Z + .035, a + .02); r_ = np.hypot(a + .02, Z + .035); st = np.cos(ang * 46 + 5 * np.sin(r_ * 60)) * (.6 + .4 * np.cos(r_ * TAU / .045 + ang * 9)); ck = np.clip((a - .080) / .03, 0, 1) * np.clip((.035 - Z) / .03, 0, 1) * np.clip((r_ - .10) / .03, 0, 1); d = d + .0016 * st * ck  # pelage des joues
            fr = np.clip((Z - .108) / .02, 0, 1) * np.clip((a - .014) / .012, 0, 1) * np.clip((.21 - Z) / .03, 0, 1) * np.clip((-.03 - Y) / .02, 0, 1); d = d + .0014 * np.cos((a - (Z - .1) * .42) * TAU / .0125) * fr
            for k in range(3): d = np.maximum(d, -cap(a, Y, Z, (.030 + .010 * (k % 2), -.232 + .004 * k, -.060 - .008 * k), (.031 + .010 * (k % 2), -.262, -.060 - .008 * k), .0020, .0020))
            for k in range(3): d = d + .0022 * np.exp(-((Y + .128 + .020 * k - .18 * a) / .0030) ** 2) * np.clip((Z + .035) / .02, 0, 1) * np.clip((.050 - a) / .01, 0, 1) * np.clip((-.09 - Y) / .02, 0, 1) * (Z < .06)  # plis du chanfrein
        return np.maximum(d, Y - .055)
    return f
def head_mesh(fin=1):
    def go():
        from skimage.measure import marching_cubes; s = .0021 if fin else .004; lo, hi = (-.262, -.262, -.300), (.262, .062, .362); ax = [np.arange(a, b + s, s, dtype=np.float32) for a, b in zip(lo, hi)]; D = head_sdf(fin)(*np.meshgrid(*ax, indexing='ij')); V, F, _, _ = marching_cubes(D, 0., spacing=(s,) * 3); return dict(V=(V + np.array(lo)).astype(np.float16 if 0 else np.float32), F=F[:, ::-1].astype(np.int32))
    q = cached(f'tete{fin}', go); return q['V'].astype(np.float64), q['F']
