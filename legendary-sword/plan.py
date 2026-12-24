"""Le plan du clip « Every hammer hit makes this sword more legendary. » : coups, niveaux, caméra, marteau, épée. Tout le minutage est ici.
120 battements par minute : chaque coup tombe sur un temps. Repère : l'enclume est à l'origine, x vers la droite, y vers le fond, z vers le haut (mètres)."""
import math
import numpy as np
DUR, FPS = 24.0, 30
# le coup k fait passer du niveau k au niveau k + 1 ; le 12e coup brise l'épée et ramène le bâton
HITS = [0.5, 1.5, 2.5, 4.0, 5.5, 7.0, 8.5, 10.0, 12.0, 14.0, 16.0, 21.5]
NAMES = ['A STICK', '+ COLOR', '+ A BLADE', '+ PIXEL ART', '+ 3D', '+ REAL STEEL', '+ GOLDEN WINGS', '+ A GEM', '+ A GREAT HALL', '+ RUNES', '+ FIRE', 'LEGENDARY']
WAVE = .45     # durée de l'onde qui apporte le niveau suivant
LET0, LSTEP = 16.5, .125  # dans le noir, les sept lettres de la lame s'allument une à une
BURST = 17.5   # le soleil entre par la rosace
END = HITS[-1]; FALL = 22.25; LINE = 22.5  # l'épée se brise, le bâton retombe, la phrase de fin
AZ, SK = .98, 1.06  # dessus de l'enclume, échelle de l'épée
def clamp(v, a=0., b=1.): return min(b, max(a, v))
def sm(v): v = clamp(v); return v * v * (3 - 2 * v)
def ramp(t, a, b): return sm((t - a) / (b - a))
def lerp(a, b, u): return a + (b - a) * u
def rot(ax, a):
    c, s = math.cos(a), math.sin(a); M = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; M[i, i] = c; M[j, j] = c; M[i, j] = -s; M[j, i] = s; return M
def tr(x, y, z): M = np.eye(4); M[:3, 3] = (x, y, z); return M
def sc(x, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.0])
def level(t):
    """niveau affiché (1 à 12), secondes depuis le coup qui l'a apporté"""
    if t >= END: return 1, t - END
    k = sum(t >= h for h in HITS); return k + 1, t - HITS[k - 1] if k else 9.
def since(t): k = [h for h in HITS if t >= h]; return t - k[-1] if k else 9.
HOLD, BACK = 2 / 30, .24  # à l'impact, le monde se fige deux images, puis rattrape son retard en douceur
def warp(t):
    """instant de la vidéo → instant du monde"""
    s = since(t)
    if t >= END or s >= BACK or t < HITS[0]: return t
    return t - s + (0. if s < HOLD else BACK * ramp(s, HOLD, BACK) * .35 + BACK * (s - HOLD) / (BACK - HOLD) * .65)
def span(L):
    """l'intervalle où le niveau L est à l'image (avec l'onde qui le recouvre à la fin)"""
    return (HITS[L - 2] if L > 1 else END), HITS[L - 1] + (WAVE if L < 12 else .1)

# ── l'épée ── couchée sur l'enclume, le plat incliné vers nous ; puis debout dans la lumière
def lying(t):
    s = since(t); hop = .030 * math.exp(-s * 7) * abs(math.sin(s * 17)); return tr(-.40 * SK, -.03, AZ + .068 + hop) @ rot('x', -math.radians(52) + .05 * math.exp(-s * 6) * math.sin(s * 30)) @ rot('y', math.pi / 2) @ rot('z', math.pi / 2 * 0) @ sc(SK)
def standing(t):
    q = t - BURST; return tr(0, 0, 1.60 + .035 * math.sin(q * 1.6)) @ rot('z', -.30 + .13 * q + (2 * math.pi * (1 - (1 - clamp(q / 1.25)) ** 3) if q > 0 else 0)) @ sc(SK)
def pchip(X, Y):
    """courbe cubique monotone (Fritsch-Carlson, comme scipy) : ce fichier ne demande que numpy, pour tourner dans le Python fourni avec Blender"""
    X, Y = np.asarray(X, float), np.asarray(Y, float); h, d = np.diff(X), np.diff(Y) / np.diff(X); m = np.zeros(len(X))
    if len(X) == 2: m[:] = d[0]
    else:
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; ok = d[:-1] * d[1:] > 0; a, b = np.where(ok, d[:-1], 1.), np.where(ok, d[1:], 1.); m[1:-1] = np.where(ok, (w1 + w2) / (w1 / a + w2 / b), 0.)
        for i, (h0, h1, d0, d1) in ((0, (h[0], h[1], d[0], d[1])), (-1, (h[-1], h[-2], d[-1], d[-2]))):
            e = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); m[i] = 0. if e * d0 <= 0 else 3 * d0 if d0 * d1 <= 0 and abs(e) > 3 * abs(d0) else e
    def f(x): x = np.asarray(x, float); i = np.clip(np.searchsorted(X, x, 'right') - 1, 0, len(h) - 1); u = (x - X[i]) / h[i]; return Y[i] * (1 + 2 * u) * (1 - u) ** 2 + h[i] * m[i] * u * (1 - u) ** 2 + Y[i + 1] * u * u * (3 - 2 * u) + h[i] * m[i + 1] * u * u * (u - 1)
    return f
def turn(R, u):
    """fraction u de la rotation R, autour de son axe"""
    a = math.acos(clamp((np.trace(R) - 1) / 2, -1, 1))
    if a < 1e-6: return np.eye(3)
    v = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (2 * math.sin(a)) if a < 3.1 else np.sqrt(np.maximum((np.diag(R) + 1) / 2, 0)) * [1, *(np.sign(R[0, 1:]) + (R[0, 1:] == 0))]
    v = v / np.linalg.norm(v); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + math.sin(a * u) * K + (1 - math.cos(a * u)) * K @ K
def between(A, B, u):
    """d'une pose à l'autre : position en ligne droite, rotation au plus court"""
    if u <= 0: return A
    if u >= 1: return B
    a, b = np.linalg.norm(A[:3, 0]), np.linalg.norm(B[:3, 0]); Ra, Rb = A[:3, :3] / a, B[:3, :3] / b; M = np.eye(4); M[:3, :3] = Ra @ turn(Ra.T @ Rb, u) * (a * (1 - u) + b * u); M[:3, 3] = A[:3, 3] * (1 - u) + B[:3, 3] * u; return M
def sword(t):
    if t < HITS[10]: return lying(t)
    return between(lying(HITS[10]), standing(t), ramp(t, HITS[10] + .10, LET0 + .25))

# ── le marteau ── contact en C ; le bout du manche sert de pivot
C = np.array([.14, -.05, AZ + .135]); HX = .80
def hammer(t):
    if HITS[10] + .25 <= t < END:  # il s'écarte, attend dans l'ombre, puis revient briser l'épée de côté
        hover = tr(1.02, .55, 1.30 + .03 * math.sin(t * 1.7)) @ rot('z', .45) @ rot('y', -.50 + .05 * math.sin(t * 1.3)); start = tr(*C) @ tr(HX, 0, 0) @ rot('y', .55) @ tr(-HX, 0, 0); hit = tr(.06, -.03, 2.12) @ rot('y', math.pi / 2)
        w = END - t; phi = 1.25 * (1 - (1 - min(1, w / .20)) ** 2.2); side = tr(.25, 0, 1.32) @ rot('y', phi) @ tr(-.25, 0, -1.32) @ hit
        return between(hover, side, ramp(t, END - 1.0, END - .26)) if t > END - 1.0 else between(start, hover, ramp(t, HITS[10] + .25, HITS[10] + .9))
    nx = [h for h in HITS if h > t] or [HITS[0] + DUR]; d = nx[0] - t; s = since(t); hv = .42 + .04 * math.sin(t * 2.2)
    th = hv * (1 - math.exp(-s * 8)); lift = .10 * (1 - math.exp(-s * 6)); w = ramp(-d, -.46, -.17); th = lerp(th, 1.05, w); lift = lerp(lift, .22, w)
    if d < .17: k = 1 - (1 - d / .17) ** 2.2; th, lift = 1.05 * k, .22 * k
    return tr(C[0], C[1], C[2] + lift) @ tr(HX, 0, 0) @ rot('y', th) @ tr(-HX, 0, 0)

# ── la caméra ──
FOV = math.radians(42)
def track(t, keys):
    """interpolation douce entre (instant, valeur)"""
    a = np.array([k[0] for k in keys], float); return float(pchip(a, [k[1] for k in keys])(np.clip(t, a[0], a[-1])))
def shake(t):
    s = since(t); L = level(t)[0]; a = (.004 + .0016 * L) * math.exp(-s * 8); return a * math.sin(t * 91), a * math.sin(t * 77 + 1)
def camera(t):
    """position, cible, roulis. À partir de 16 s : dans le noir, on s'approche de la lame et on descend le long des lettres ; au soleil, un seul long recul découvre la salle"""
    yaw = track(t, [(4.0, 0), (5.5, -.26), (8.5, -.50), (9.4, -.36), (10., -.20), (11., -.115), (12., -.10), (14., -.34), (16., -.10), (16.95, -.34), (17.5, -.22), (18.7, -.03), (21.5, .04)])
    D = track(t, [(4., 4.55), (5.5, 4.4), (8.5, 3.95), (10., 3.95), (10.8, 4.7), (12., 4.5), (14., 4.3), (16., 4.4), (16.95, 1.42), (17.5, 1.20), (18.7, 5.0), (21.5, 4.7)])
    z = track(t, [(4., 1.42), (6., 1.95), (8.5, 2.0), (10., 1.75), (11., 1.42), (14., 1.62), (16., 1.45), (16.95, 2.36), (17.5, 2.12), (18.7, 1.15), (21.5, 1.22)])
    tz = track(t, [(4., 1.22), (8.5, 1.10), (10., 1.20), (11., 1.55), (14., 1.40), (16., 1.45), (16.95, 2.32), (17.5, 2.16), (18.7, 1.64), (21.5, 1.68)])
    a, b = shake(t); return np.array([math.sin(yaw) * D + a, -math.cos(yaw) * D, z + b]), np.array([a * .5, 0, tz + b * .5]), 0.
def project(t, p, W=1080, H=1920):
    """points du monde → pixels ; profondeur"""
    c, g, _ = camera(t); f = g - c; f = f / np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); q = np.atleast_2d(p) - c; z = q @ f; k = H / 2 / math.tan(FOV / 2); return W / 2 + q @ r / z * k, H / 2 - q @ u / z * k, z
