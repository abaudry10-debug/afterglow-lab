"""Géométrie du désert, en numpy : falaises (mesas), sol, cailloux, plantes, baril, détonateur, éolienne, poteaux.
Tout est calculé, sans banque d'images. Chaque élément a une version pauvre (lod 0) et une version détaillée."""
import math, sys
import numpy as np
sys.path.append(__import__('os').path.abspath(__file__).rsplit('/', 2)[0] + '/every-door')
TAU = 2 * math.pi


def lin(h): return np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])


# ── bruit 3D à gradient, vectorisé, avec table de hachage ──
_P = np.random.default_rng(4).permutation(256); _P = np.concatenate([_P, _P, _P]).astype(np.int32)
_G = np.random.default_rng(5).standard_normal((256, 3)); _G /= np.linalg.norm(_G, axis=1)[:, None]; _G = _G.astype(np.float32)
def pn(x, y, z):
    x, y, z = np.broadcast_arrays(*(np.asarray(a, np.float32) for a in (x, y, z))); i, j, k = (np.floor(a).astype(np.int32) for a in (x, y, z)); f, g, h = x - i, y - j, z - k
    i &= 255; j &= 255; k &= 255; s = lambda t: t * t * t * (t * (t * 6 - 15) + 10); u, v, w = s(f), s(g), s(h)
    def c(a, b, e): q = _G[_P[_P[_P[i + a] + j + b] + k + e]]; return q[..., 0] * (f - a) + q[..., 1] * (g - b) + q[..., 2] * (h - e)
    L = lambda a, b, t: a + (b - a) * t
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 1.6
def fb(x, y, z=0., o=5, gain=.5, lac=2.03):
    s, a = 0, 1.
    for q in range(o): s = s + a * pn(np.asarray(x) * lac ** q + 17.3 * q, np.asarray(y) * lac ** q - 9.1 * q, np.asarray(z) * lac ** q + 4.7 * q); a *= gain
    return s
def ridge(x, y, z=0., o=5, gain=.5):
    s, a = 0, 1.
    for q in range(o): s = s + a * (1 - 2 * np.abs(pn(np.asarray(x) * 2.07 ** q + 31.7 * q, np.asarray(y) * 2.07 ** q + 3.3 * q, np.asarray(z) * 2.07 ** q - 8.2 * q))); a *= gain
    return s
sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def gridf(nx, ny, wrap=False):
    i, j = np.meshgrid(np.arange(nx if wrap else nx - 1), np.arange(ny - 1), indexing='ij'); k = i * ny + j; l = ((i + 1) % nx) * ny + j
    return np.stack([k, l, l + 1, k + 1], -1).reshape(-1, 4)


STRATA = np.random.default_rng(9)
_sz = np.linspace(0, 1, 512); _st = np.interp(_sz, np.sort(STRATA.random(46)), STRATA.uniform(-1, 1, 46)); _st = np.convolve(np.pad(_st, 3, 'edge'), np.ones(4) / 4, 'same')[3:-3]
def strata(z, H=60.): return np.interp((np.asarray(z) / H) % 1.0, _sz, _st)


def mesa(cx, cy, rx, ry, h, seed, lod=2, talus=.36, rot=0., side=None):
    """une butte : contour bosselé, éboulis en bas, falaise striée, corniches alignées d'une butte à l'autre"""
    nt, nv = {0: (9, 5), 1: (64, 24), 2: (1500, 420), 3: (2600, 620)}[lod]; th = np.arange(nt) / nt * TAU; v = np.linspace(0, 1, nv); T, U = np.meshgrid(th, v, indexing='ij'); s = seed * 13.7
    c, d = np.cos(T), np.sin(T); o = 1 + .24 * fb(c * 1.3 + s, d * 1.3, s, 3)
    if lod >= 1: o = o + .10 * ridge(c * 3.2 + s, d * 3.2, s, 3) - .06
    if lod >= 2: o = o + .020 * ridge(c * 11 + s, d * 11, s, 3)
    # profil : u de 0 à .42 = éboulis, .42 à .93 = falaise, puis le dessus
    k0, k1 = .40, .90; z = np.where(U < k0, talus * h * (U / k0) ** 1.45, np.where(U < k1, talus * h + (1 - talus) * h * (U - k0) / (k1 - k0), h))
    r = np.where(U < k0, 1.0 + .62 * h / max(rx, ry) * talus * 2.3 * np.clip(1 - U / k0, 0, 1) ** 1.15, np.where(U < k1, 1.0 - .035 * (U - k0) / (k1 - k0), .965 * (1 - (U - k1) / (1 - k1))))
    R = o * r; x, y = rx * R * c, ry * R * d
    if lod >= 1:
        cl = sm((U - k0 + .02) / .05) * sm((k1 + .02 - U) / .04); X, Y = rx * o * c, ry * o * d; n = 1 / h
        led = strata(z + 1.2 * fb(X * .05, Y * .05, s, 2)) * .045 * h * cl
        crack = 0
        if lod >= 2:
            crack = (ridge(X * .22 + s, Y * .22, z * .025, 4, .55) - .55) * .040 * h + (ridge(X * .75, Y * .75 + s, z * .06, 4, .55) - .5) * .012 * h + fb(X * 1.6, Y * 1.6, z * 1.1 + s, 4, .55) * .008 * h
        g = 1 + (led + crack * cl) / np.maximum(np.hypot(X, Y), 1e-3); x, y = x * g, y * g
        ta = (1 - sm((U - k0) / .04)); gul = ridge(c * 7 + s, d * 7, s, 4) if lod >= 2 else 0; z = z + ta * U / k0 * (gul * .035 * h if lod >= 2 else 0)
        if lod >= 2: w = ta * (.02 * h) ; z = z + w * fb(x * .5, y * .5, s, 5, .6) * sm(U / .08); top = sm((U - k1) / .03); z = z + top * (.03 * h) * fb(x * .1, y * .1, s, 5)
    q = math.cos(rot), math.sin(rot); V = np.stack([cx + x * q[0] - y * q[1], cy + x * q[1] + y * q[0], z - .3], -1).reshape(-1, 3)
    return V, gridf(nt, nv, True)[:, ::-1] if False else gridf(nt, nv, True)


def rock(seed, n=40, rough=.55, flat=.75):
    k = np.arange(n * n // 2); m = n; th = np.arange(2 * m) / (2 * m) * TAU; ph = np.linspace(1e-3, math.pi - 1e-3, m); T, H = np.meshgrid(th, ph, indexing='ij'); x, y, z = np.sin(H) * np.cos(T), np.sin(H) * np.sin(T), np.cos(H); s = seed * 7.7
    # facettes : on rabote la boule par quelques plans tirés au hasard
    rng = np.random.default_rng(seed); N = rng.standard_normal((13, 3)); N /= np.linalg.norm(N, axis=1)[:, None]; D = rng.uniform(.55, .95, 13); r = np.full(x.shape, 1.25)
    for a, d in zip(N, D): q = x * a[0] + y * a[1] + z * a[2]; r = np.minimum(r, np.where(q > .05, d / np.maximum(q, .05), 9))
    r = r * (1 + rough * (.10 * fb(x * 2 + s, y * 2, z * 2, 4) + .03 * fb(x * 9 + s, y * 9, z * 9, 3)))
    return np.stack([x * r, y * r, z * r * flat], -1).reshape(-1, 3), gridf(2 * m, m, True)


def tuft(seed, n=70, h=.42, spread=.13, w=.006, lean=.5):
    """touffe d'herbe sèche : des brins courbes et fins"""
    rng = np.random.default_rng(seed); V, F, C = [], [], []; seg = 5
    for i in range(n):
        a = rng.uniform(0, TAU); r = spread * rng.random() ** .7; b = np.array([r * math.cos(a), r * math.sin(a), 0]); L = h * rng.uniform(.45, 1.1); le = lean * rng.uniform(.3, 1.3); d = a + rng.normal(0, .5); t = np.linspace(0, 1, seg)
        p = b + np.stack([L * le * t ** 1.8 * math.cos(d), L * le * t ** 1.8 * math.sin(d), L * (t - .28 * le * t ** 2.4)], 1); s = np.array([-math.sin(d), math.cos(d), 0]) * w * (1 - t[:, None] * .92)
        k = len(V) * 2 * seg; V.append(np.concatenate([p - s, p + s])); q = np.arange(seg - 1); F.append(np.stack([q, q + 1, q + 1 + seg, q + seg], 1) + k); c = rng.uniform(.75, 1.2) * np.array([1, 1, 1]); C.append(np.repeat((.55 + .6 * np.tile(t, 2))[:, None], 3, 1) * c)
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


def shrub(seed, n=26, h=.55, leaves=1500, leaf=.016):
    """buisson de sauge : rameaux qui se divisent, petites feuilles au bout"""
    rng = np.random.default_rng(seed); V, F, C = [], [], []; nv = 0; tips = []
    def seg(a, b, r0, r1):
        nonlocal nv
        d = b - a; d = d / (np.linalg.norm(d) + 1e-9); x = np.cross(d, [0, 0, 1.01]); x /= np.linalg.norm(x) + 1e-9; y = np.cross(d, x); an = np.arange(4) / 4 * TAU; ring = np.outer(np.cos(an), x) + np.outer(np.sin(an), y)
        V.append(np.concatenate([a + ring * r0, b + ring * r1])); q = np.arange(4); F.append(np.stack([q, (q + 1) % 4, (q + 1) % 4 + 4, q + 4], 1) + nv); C.append(np.tile([[.30, .22, .15]], (8, 1))); nv += 8
    def grow(p, d, L, r, k):
        for _ in range(3): q = p + d * L / 3; seg(p, q, r, r * .85); r *= .85; p = q; d = d + rng.normal(0, .16, 3) + np.array([0, 0, .06]); d /= np.linalg.norm(d)
        if k == 0: tips.append(p); return
        tips.append(p)
        for _ in range(rng.integers(2, 4)): e = d + rng.normal(0, .55, 3); e[2] = max(e[2], -.1); grow(p, e / np.linalg.norm(e), L * rng.uniform(.55, .8), r * .7, k - 1)
    for i in range(n): a = rng.uniform(0, TAU); e = rng.uniform(.25, 1.1); d = np.array([math.cos(a) * e, math.sin(a) * e, 1.0]); grow(np.array([math.cos(a), math.sin(a), 0]) * .05, d / np.linalg.norm(d), h * rng.uniform(.35, .6), .010, 2)
    tp = np.array(tips); b = tp[rng.integers(0, len(tp), leaves)] + rng.normal(0, .045 * h / .55, (leaves, 3)); u = rng.standard_normal((leaves, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(u, rng.standard_normal((leaves, 3))); w /= np.linalg.norm(w, axis=1)[:, None]
    L = leaf * rng.uniform(.7, 1.5, leaves)[:, None]; q = np.stack([b - u * L, b + w * L * .38, b + u * L, b - w * L * .38], 1).reshape(-1, 3); V.append(q); F.append(np.arange(4 * leaves).reshape(-1, 4) + nv); C.append(np.repeat(np.array([[.36, .37, .25]]) * rng.uniform(.6, 1.25, (leaves, 1)), 4, 0))
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


def cactus(seed, h=3.2, lod=2):
    """saguaro : tronc à côtes, bras coudés, épines"""
    rng = np.random.default_rng(seed); ribs = 16; na = {0: 6, 1: 12, 2: ribs * 8}[lod]; V, F, C = [], [], []; nv = 0; sp = []
    def arm(P, R):
        nonlocal nv
        P = np.asarray(P, float); m = {0: len(P), 1: 18, 2: 90}[lod]; t = np.linspace(0, len(P) - 1, m); 
        S = np.stack([np.interp(t, np.arange(len(P)), P[:, i]) for i in range(3)], 1)
        if lod: 
            k = np.hanning(max(5, m // 6)); k /= k.sum(); pad = len(k) // 2; S = np.stack([np.convolve(np.pad(S[:, i], pad, 'reflect', reflect_type='odd'), k, 'valid')[:m] for i in range(3)], 1)
        r = R * (np.minimum(1, np.sqrt(np.clip(1 - ((t / t[-1] - .90) / .10).clip(0, 1) ** 2, 0, 1)) + 1e-3)) * (.86 + .14 * np.minimum(1, t / t[-1] * 6)); D = np.gradient(S, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]
        x = np.cross(D, [0, 1.0, .02]); x /= np.linalg.norm(x, axis=1)[:, None]; y = np.cross(D, x); a = np.arange(na) / na * TAU; rb = 1 + (.10 * (np.abs(np.cos(a * ribs / 2)) * 2 - 1) if lod == 2 else 0) ; 
        ring = S[:, None] + (r[:, None] * rb * np.cos(a))[..., None] * x[:, None] + (r[:, None] * rb * np.sin(a))[..., None] * y[:, None]; V.append(ring.reshape(-1, 3)); i, j = np.meshgrid(np.arange(m - 1), np.arange(na), indexing='ij'); k = i * na + j; l = i * na + (j + 1) % na
        F.append(np.stack([k, l, l + na, k + na], -1).reshape(-1, 4) + nv); tone = .72 + .38 * (np.abs(np.cos(a * ribs / 2)) if lod == 2 else 1); C.append(np.tile(np.outer(np.broadcast_to(tone, na), [1, 1, 1]), (m, 1))); nv += m * na
        if lod == 2:
            for i in range(3, m - 2, 2):
                for q in range(ribs): o = (q) / ribs * TAU; n_ = math.cos(o) * x[i] + math.sin(o) * y[i]; sp.append((S[i] + n_ * r[i] * 1.10, n_))
    b = .055 * h; arm([(0, 0, -.1), (0.01, 0, h * .3), (-.01, 0, h * .65), (0, 0, h)], b)
    for sd, z0, up in ((1, .42, .82), (-1, .55, .93)):
        e = sd * h * rng.uniform(.17, .21); arm([(0, 0, h * z0), (e * .7, 0, h * z0 - .02), (e, 0, h * (z0 + .08)), (e * 1.02, 0, h * up)], b * .68)
    if sp:
        P = np.array([s[0] for s in sp]); N = np.array([s[1] for s in sp]); k = 5; P = np.repeat(P, k, 0); D = np.repeat(N, k, 0) + rng.normal(0, .7, (len(P), 3)); D /= np.linalg.norm(D, axis=1)[:, None]; L = rng.uniform(.02, .055, len(P))[:, None]; w = np.cross(D, [.3, .2, .9]); w /= np.linalg.norm(w, axis=1)[:, None]
        q = np.stack([P - w * .0012, P + w * .0012, P + D * L + w * .0003, P + D * L - w * .0003], 1).reshape(-1, 3); V.append(q); F.append(np.arange(len(q)).reshape(-1, 4) + nv); C.append(np.full((len(q), 3), 3.2))
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)
