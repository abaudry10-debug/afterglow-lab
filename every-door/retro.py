"""Mondes 0 à 4 : 8 bits monochrome, 8 bits, 16 bits, console 3D des débuts, console des années 2000. Tout est dessiné en code.
frame(k, t) → (image 1080×1920 uint8, masque de l'ouverture de la porte suivante uint8)"""
import math
import numpy as np
from PIL import Image, ImageFilter
import plan as P, toy, geom as g
from rast import draw
TAU = 2 * math.pi
BAY = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def bayer(H, W): return np.tile(BAY, (H // 4 + 1, W // 4 + 1))[:H, :W]
def fr(x): return x - np.floor(x)
def tri(V, F):  # faces (3 ou 4 sommets) → triangles
    F = np.asarray(F); V = np.asarray(V)
    if F.shape[1] == 4: F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    return V[F]
UV4 = np.array([[0, 1], [1, 1], [1, 0], [0, 0]], float)
class Mesh:
    def __init__(s): s.p, s.uv, s.c, s.t = [], [], [], []
    def tris(s, P3, col, uv=None, t=-1):
        n = len(P3); s.p.append(np.asarray(P3, float)); s.uv.append(np.zeros((n, 3, 2)) if uv is None else uv); c = np.asarray(col, float); s.c.append(np.broadcast_to(c if c.ndim == 3 else (c[:, None] if c.ndim == 2 else c), (n, 3, 3)).copy()); s.t.append(np.full(n, t))
    def quad(s, a, b, c, d, col, t=-1, uv=UV4): s.tris(np.array([[a, b, c], [a, c, d]], float), col, np.array([[uv[0], uv[1], uv[2]], [uv[0], uv[2], uv[3]]], float), t)
    def box(s, c, h, col, L=None, t=-1, rep=1, rz=0.):
        L = L or (.62, .8, .8, 1., 1.12, .5); cz, sz = math.cos(rz), math.sin(rz)  # -x, +x, ±y, dessus, dessous
        q = lambda x, y, z: (c[0] + (x * cz - y * sz), c[1] + (x * sz + y * cz), c[2] + z); X, Y, Z = h; uv = UV4 * np.array([rep, max(1, round(rep * Z / max(X, Y)))]) if t >= 0 else UV4; col = np.asarray(col, float)
        s.quad(q(-X, Y, -Z), q(-X, -Y, -Z), q(-X, -Y, Z), q(-X, Y, Z), col * L[0], t, uv); s.quad(q(X, -Y, -Z), q(X, Y, -Z), q(X, Y, Z), q(X, -Y, Z), col * L[1], t, uv)
        s.quad(q(-X, -Y, -Z), q(X, -Y, -Z), q(X, -Y, Z), q(-X, -Y, Z), col * L[2], t, uv); s.quad(q(X, Y, -Z), q(-X, Y, -Z), q(-X, Y, Z), q(X, Y, Z), col * L[3], t, uv); s.quad(q(-X, -Y, Z), q(X, -Y, Z), q(X, Y, Z), q(-X, Y, Z), col * L[4], -1 if t >= 0 else t)
    def cat(s): return (np.concatenate(s.p), np.concatenate(s.uv), np.concatenate(s.c), np.concatenate(s.t).astype(np.int64)) if s.p else None
# ── lutins dessinés en code ──
def blob_tree(S, blobs, ramp, trunk=None, tw=.05, seed=1, dith=.8, leaf=.35):
    r = np.random.default_rng(seed); y, x = np.mgrid[0:S, 0:S]; x = (x + .5) / S; y = 1 - (y + .5) / S; im = np.zeros((S, S, 4)); n = len(ramp)
    if trunk is not None: w = tw * (1 + .9 * np.exp(-y * 9)); m = (np.abs(x - .5) < w) & (y < .62); sh = (x - .5) / w; im[m] = np.r_[trunk, 1]; im[m & (sh > .25)] = np.r_[trunk * .6, 1]; im[m & (sh < -.5)] = np.r_[np.minimum(trunk * 1.35, 1), 1]
    ng = r.random((S, S)); ramp = np.array([hexc(c) for c in ramp]); bay = bayer(S, S)
    for cx, cy, R in sorted(blobs, key=lambda b: -b[1]):
        d = np.hypot((x - cx), (y - cy) * 1.1) + leaf * R * (ng - .5) * .5; m = d < R; nx, ny = (x - cx) / R, (y - cy) / R; l = np.clip(.5 - .35 * nx + .55 * ny + (ng - .5) * leaf, 0, .999); q = np.clip((l * n + bay * dith).astype(int), 0, n - 1); im[m] = np.c_[ramp[q[m]], np.ones(m.sum())]
    return im
def pad(im, S): o = np.zeros((S, S, 4)); h, w = im.shape[:2]; o[S - h:, (S - w) // 2:(S - w) // 2 + w] = im; return o
def art(rows, pal, S):  # petit dessin en lettres, agrandi au plus grand multiple entier, calé en bas
    h, w = len(rows), max(map(len, rows)); k = S // max(h, w); im = np.zeros((h, w, 4))
    for i, r in enumerate(rows):
        for j, ch in enumerate(r):
            if ch != '.': im[i, j] = np.r_[hexc(pal[ch]), 1]
    return pad(np.kron(im, np.ones((k, k, 1))), S)
FLOWER = ['.rr.rr.', 'rrrrrrr', '.ryyyr.', 'rryyyrr', 'rrrrrrr', '.rrgrr.', '...g...', '.g.g.g.', '.ggggg.', '..ggg..', '...g...']
CLOUD = ['......wwww......', '....wwwwwwww.ww.', '..wwwwwwwwwwwwww', '.wwwwwwwwwwwwwww', 'wwwwwwbbwwwwbbww', 'bwwbbbbbbbbbbbbb', '.bbbbb.bbbbb.bb.']
class World: pass
DX = lambda k: P.X[k + 1]  # porte de sortie du monde k
def scatter(k, n, y0, y1, seed, gap=1.2, pw=1.4, extra=22):
    r = np.random.default_rng(seed); out = []
    for _ in range(n * 20):
        x = r.uniform(P.X[k] + .6, DX(k) + extra); y = r.choice([-1, 1]) * (y0 + (y1 - y0) * r.random() ** pw)
        if abs(x - DX(k)) < 1.4 and abs(y) < 3.4: continue
        if all((x - a) ** 2 + (y - b) ** 2 > gap ** 2 for a, b in out): out.append((x, y))
        if len(out) >= n: break
    return out
def build(k):
    w = World(); w.k = k; w.m = Mesh(); w.bb = []; r = np.random.default_rng(100 + k); w.fog = 0.; w.fogc = np.zeros(3); w.tex = np.zeros((1, 16, 16, 4)); w.snap = w.affine = w.filt = False; w.ss = 1
    if k == 0:
        w.W = 72; gr = np.array([.10, .95, .32])
        for x, y in scatter(0, 16, 2.6, 9, 5, 2.2): h = r.uniform(.7, 1.5); w.m.box((x, y, .25), (.12, .12, .25), gr * .55, (1, 1, 1, 1, 1, 1)); w.m.box((x, y, .5 + h / 2), (.5, .5, h / 2), gr, (1., .5, .45, .45, .75, .5))
        w.frame, w.leaf = np.ones(3), np.array([.62, .62, .62])
        def ground(x, y, s, t): c = np.zeros(x.shape + (3,)); l = (fr(x / 1.5) < .07 + s * .012) | (np.abs(fr(y / 1.5) - .5) < .02 + s * .006) & (np.abs(y) > 1); c[l & (s < 26)] = (.03, .33, .13); e = np.abs(np.abs(y) - 1.5) < .06 + s * .008; c[e] = gr * .9; return c
        def sky(az, el, X, Y, t): c = np.zeros(az.shape + (3,)); q = ((X * 73 + Y * 151 + X * Y * 7) % 211 == 5) & (el > .03); c[q] = (.75, .75, .75); return c
    if k == 1:
        w.W = 120; S = 64; tr_ = blob_tree(32, [(.5, .66, .26), (.32, .5, .2), (.68, .5, .2)], ['#0b6b2e', '#16a03a', '#58d854'], hexc('#8a4a1c'), .07, 3, 0, .05); w.tex = np.array([pad(np.kron(tr_, np.ones((2, 2, 1))), S), art(FLOWER, dict(r='#f8589c', y='#fce04c', g='#0b8a34'), S), art(CLOUD, dict(w='#ffffff', b='#a4d8fc'), S), art([q.replace('r', 'w') for q in FLOWER], dict(w='#ffffff', y='#fc9838', g='#0b8a34'), S), art(['.gggggg.', 'ggssgggg', 'gssggggg', 'gggggggg', 'dddddddd', '.dddddd.'], dict(g='#58d854', s='#b8f818', d='#0b8a34'), S)])
        for x, y in scatter(1, 26, 2.7, 16, 8, 1.7): w.bb.append((x, y, 0, 3.0 * r.uniform(.8, 1.2), 0))
        for x, y in scatter(1, 70, 1.7, 9, 9, .6): w.bb.append((x, y, 0, r.uniform(.55, .75), int(r.choice([1, 3, 1, 4]))))
        for i in range(9): w.bb.append((P.X[1] + 60, (i - 4) * 13 + r.uniform(-3, 3), r.uniform(13, 34), r.uniform(12, 20), 2))
        for x in np.arange(P.X[1] + 2, DX(1) - 1.5, 1.6): w.bb.append((x, 1.95, 0, .0001, 1))
        w.frame, w.leaf = hexc('#e45c10'), hexc('#fca044')
        def ground(x, y, s, t):
            q = (np.floor(x / 1.5) + np.floor(y / 1.5)) % 2; c = np.where(q[..., None] > 0, hexc('#58d854'), hexc('#2fb83a')); p = np.abs(y) < 1.35; c[p] = np.where(((np.floor(x[p] / .75)) % 2)[:, None] > 0, hexc('#fcd8a8'), hexc('#f0b060')); c[(np.abs(y) >= 1.35) & (np.abs(y) < 1.35 + .1 + s * .004)] = hexc('#a04c08'); return c
        def sky(az, el, X, Y, t):
            c = np.empty(az.shape + (3,)); c[:] = hexc('#5c94fc')
            for a, col, f, o in ((.20, '#3a62d8', 3.1, .3), (.115, '#0b8a34', 5.3, 1.1)): h = a * (.62 + .38 * np.abs(np.sin(az * f + o))) ; c[el < h] = hexc(col)
            return c
    if k == 2:
        w.W = 216; S = 128; big = [(.5, .74, .22), (.30, .62, .19), (.70, .62, .19), (.40, .82, .15), (.62, .82, .15), (.5, .58, .18)]; R1, R2 = ['#0b1f3a', '#12405a', '#1a6f6a', '#38a878', '#8ee08c'], ['#1c1040', '#3c1f6e', '#6a34a0', '#a858c8', '#f09ae0']
        w.tex = np.array([blob_tree(S, big, R1, hexc('#4a2f4a'), .055, 1), blob_tree(S, big, R2, hexc('#4a2f4a'), .05, 2), blob_tree(S, [(.5, .22, .2), (.28, .16, .16), (.72, .16, .16)], R1, None, 0, 4), mush(S), glow(S, '#ffe98a'), fern(S)])
        for x, y in scatter(2, 34, 3.2, 17, 12, 2.0): w.bb.append((x, y, -.05, r.uniform(5.2, 8), int(r.random() < .35)))
        for x, y in scatter(2, 60, 1.9, 10, 13, .7): q = int(r.choice([2, 3, 5, 5])); w.bb.append((x, y, 0, {2: 1.4, 3: r.uniform(.6, 1.1), 5: 1.0}[q], q))
        w.fly = [(r.uniform(P.X[2], DX(2) + 8), r.choice([-1, 1]) * r.uniform(1.2, 6), r.uniform(.5, 3.2), r.uniform(0, 9)) for _ in range(46)]; w.frame, w.leaf = hexc('#8a5cc8'), hexc('#5a3a94')
        def ground(x, y, s, t):
            n = g.fbm(x * 1.7 + 40, y * 1.7 + 90, 3); n2 = g.vn(x * 5 + 9, y * 5 + 50); ay = np.abs(y + .25 * np.sin(x * .9)); c = np.empty(x.shape + (3,)); G_ = np.array([hexc(q) for q in ('#0f3a44', '#17585a', '#238068', '#4cb878')]); K = np.array([hexc(q) for q in ('#5a4468', '#7c6284', '#a88aa0', '#d8bcb8')]); l = np.clip(n * 1.5 - .25 + (n2 - .5) * .5 - .012 * s + w.bay * .22, 0, .999); i = (l * 4).astype(int); c = G_[i]; p = ay < 1.25 + (n2 - .5) * .25; c[p] = K[i[p]]; c[(ay >= 1.25 + (n2 - .5) * .25) & (ay < 1.42)] = G_[0]; return c
        def sky(az, el, X, Y, t):
            G_ = np.array([hexc(q) for q in ('#ffd0a0', '#ff9aa8', '#c86cc0', '#7a48b0', '#46308c', '#281e64', '#181448')]); c = G_[np.clip((np.maximum(el, 0) / .62) ** .8 * 6.5 + w.bay * 1.0, 0, 6).astype(int)]; mz = az * np.cos(el); moon = np.hypot(mz - .22, el - .47); c[moon < .085] = hexc('#fff6d8'); c[(moon < .085) & (np.hypot(mz - .20, el - .485) > .078)] = hexc('#f0d8b8')
            for h0, a, f, o, c1, c2 in ((.24, .10, 5., .7, '#8a58b8', '#a878d0'), (.15, .07, 9., 2., '#4a3a94', '#5c4aa8'), (.09, .05, 17., .4, '#1f3a6c', '#2a5480')): h = h0 + a * (g.fbm(az * f + o + 20, az * 0 + o, 3) - .5) * 2; m = el < h; c[m] = hexc(c1); c[m & (el > h - .018)] = hexc(c2)
            return c
    if k == 3:
        w.W = 270; S = 64; w.snap = w.affine = True; w.fog, w.fogc = .035, hexc('#e8845a'); w.tex = np.array([facade(S, i) for i in range(4)] + [asphalt(S, 0), asphalt(S, 1), asphalt(S, 2), billb(S)]); x0, x1 = P.X[3] - 1, DX(3) + 60
        for x in np.arange(x0, x1, 2.5):
            for y, t_, z in ((-3.75, 4, 0), (-1.25, 5, 0), (1.25, 4, 0)): [w.m.quad((x + a, y + b + .625, z), (x + a, y + b, z), (x + a + .625, y + b, z), (x + a + .625, y + b + .625, z), (1, .86, .84), t_, np.array([[1 - (b + .625) / 2.5, 1 - a / 2.5], [1 - b / 2.5, 1 - a / 2.5], [1 - b / 2.5, .75 - a / 2.5], [.75 - b / 2.5, .75 - a / 2.5]])) for a in np.arange(0, 2.5, .625) for b in np.arange(0, 2.5, .625)]
            for sd in (-1, 1): w.m.quad((x, sd * 3.75 + 1.25, .14), (x, sd * 5 - 1.25, .14), (x + 2.5, sd * 5 - 1.25, .14), (x + 2.5, sd * 3.75 + 1.25, .14), (1, .82, .8), 6); y = sd * 3.75; w.m.quad((x, y, 0), (x + 2.5, y, 0), (x + 2.5, y, .14), (x, y, .14), (.55, .45, .5))
        for sd in (-1, 1):
            x = x0
            while x < x1: d = r.uniform(4, 6.5); h = r.uniform(6, 17); q = int(r.integers(0, 4)); base = np.array([1., .80, .74]) * r.uniform(.75, 1.05); w.m.box((x + d / 2, sd * (6.6 + 2.5), h / 2), (d / 2 - .06, 2.5, h / 2), base, (.62, .8, 1.15 if sd > 0 else .5, .5 if sd > 0 else 1.15, .8, 1), q, 1); x += d
        for i, x in enumerate(np.arange(x0 + 3, x1, 6.2)):
            for sd in (-1, 1): w.m.box((x, sd * 4.4, 2.1), (.05, .05, 2.0), hexc('#3a2f48')); w.m.box((x, sd * 3.9, 4.15), (.12, .55, .06), hexc('#3a2f48')); w.m.box((x, sd * 3.5, 4.05), (.14, .22, .06), (1.3, 1.1, .7), (1,) * 6)
        for x, sd, c in ((36.5, 1, '#d23a3a'), (40, -1, '#3a7ad2'), (45, -1, '#e8c23a'), (50, 1, '#58b06a'), (55, -1, '#d23a3a')): x = P.X[3] + x - 34; c = hexc(c); w.m.box((x, sd * 2.95, .42), (1.0, .48, .24), c); w.m.box((x - .1, sd * 2.95, .82), (.55, .42, .2), (.25, .3, .45)); [w.m.box((x + a, sd * 2.95 + b, .2), (.2, .06, .2), (.1, .1, .12)) for a in (-.6, .6) for b in (-.45, .45)]
        w.frame, w.leaf = hexc('#3a6ad8'), hexc('#5a8af0')
        def ground(x, y, s, t): c = np.empty(x.shape + (3,)); c[:] = w.fogc; return c
        def sky(az, el, X, Y, t): u = np.clip(el / .75, 0, 1)[..., None]; c = hexc('#ffb060') * (1 - u) + hexc('#7a3f88') * u; c = c * (1 - np.exp(-np.abs(el) * 9)[..., None]) + w.fogc * np.exp(-np.abs(el) * 9)[..., None]; s = np.hypot(az - .10, el - .20); c[s < .10] = (1, .93, .62); return c + (.35 * np.exp(-np.maximum(s - .1, 0) * 9))[..., None] * np.array([1, .6, .2])
    if k == 4:
        w.W = 540; w.ss = 2; S = 256; w.filt = True; w.fog, w.fogc = .006, hexc('#a8e4f4'); w.tex = np.array([palmleaf(S), bark(S), wood(S), cloudtex(S, 1), cloudtex(S, 2), wood(S, 1)])
        for x, y in [(P.X[4] + a, b) for a, b in ((3.2, 3.6), (5.5, -3.9), (8.6, 4.8), (10.2, -3.4), (14.5, 3.8), (17, -4.6), (20, 5.5), (24, -3.8), (29, 4.2), (34, -5.5), (12.5, 8.5), (15, -9.5), (6.8, -8.2))]: palm(w.m, x, y, r)
        for i in range(44): x = P.X[4] - 1 + i * .82; [w.m.box((x, sd * 1.55, .36), (.05, .05, .36), (.95, .88, .78), t=2) for sd in (-1, 1)] if i % 3 == 0 else None
        for sd in (-1, 1): w.m.box((P.X[4] + 17, sd * 1.55, .70), (18, .035, .035), (1., .95, .85))
        for (x, y, c) in ((4.6, 4.9, '#ff4d4d'), (7.5, -5.2, '#ffd23a'), (12, 6.3, '#3ac0ff'), (18.5, -6.0, '#ff7ac0')): x += P.X[4]; parasol(w.m, x, y, hexc(c))
        for (x, y, R_, h) in ((90, 42, 22, 12), (120, -50, 34, 22), (150, 8, 26, 13), (70, -75, 16, 9)): island(w.m, P.X[4] + x, y, R_, h, r)
        for (x, y) in ((55, 14), (62, -20), (85, 26)): boat(w.m, P.X[4] + x, y)
        for i in range(8): w.bb.append((P.X[4] + 190, (i - 3.5) * 38 + r.uniform(-9, 9), r.uniform(16, 62), r.uniform(48, 80), 3 + i % 2))
        w.frame, w.leaf = hexc('#ffffff'), hexc('#58c8e8')
        w.wood = w.tex[5]
        def ground(x, y, s, t):
            yy = np.abs(y); xl = x - P.X[4]; shore = 7.2 + 1.2 * np.sin(xl * .33) + .8 * np.sin(xl * .13 + np.sign(y)) + .35 * np.sin(t * 1.6 + xl * .5); end = 27 + 2 * np.sin(y * .2); n = g.fbm(x * 2.2 + 30, y * 2.2 + 60, 3)[..., None]; c = hexc('#ffe9b8') * (.86 + .24 * n); d = np.minimum(shore - yy, end - xl) * -1  # > 0 : dans l'eau
            dp = np.clip(d / 26, 0, 1)[..., None] ** .7; wat = hexc('#7cf0e0') * (1 - dp) + hexc('#0c86c8') * dp; rp = np.sin(x * 1.9 + t * 2 + 2.2 * np.sin(y * .7 + t)) * np.sin(y * 1.7 - t * 1.4 + 1.8 * np.sin(x * .6)); q = np.exp(-s / 40); wat = wat + (np.clip(rp, 0, 1) ** 3 * .5 * q)[..., None]; gl = np.exp(-((np.arctan2(y, x - P.camx(t)) + .06) / .10) ** 2) * np.clip(g.vn(x * .9 + t * 2, y * 2.6) - .42, 0, 1) * 2.4; wat = wat + (gl * np.clip(s / 25, 0, 1))[..., None]
            wat = wat + (np.exp(-np.maximum(d, 0) * 2.2) * (.55 + .4 * np.sin(d * 7 - t * 3)))[..., None] * .8; m = d > 0; c[m] = wat[m]; wet = (d > -1.1) & ~m; c[wet] *= .80
            p = yy < 1.45; w_ = w.wood; u = (fr(x[p] / 1.6) * 256).astype(int); v = (fr(y[p] / 1.6 + .5) * 256).astype(int); c[p] = w_[u, v, :3]; e = (yy >= 1.45) & (yy < 1.75); c[e] *= .72; k_ = 1 - np.exp(-np.maximum(s - 25, 0) * .006)[..., None]; return c * (1 - k_) + w.fogc * k_
        def sky(az, el, X, Y, t): u = np.clip(el / .8, 0, 1)[..., None] ** .62; c = hexc('#c8f2f8') * (1 - u) + hexc('#1a78e0') * u; s = np.hypot((az + .06) * np.cos(el), el - .50); return c + (np.exp(-s * 9) * .7 + (s < .05) * 1.)[..., None] * np.array([1, .97, .82])
    w.H = w.W * 16 // 9; w.bay = bayer(w.H * w.ss, w.W * w.ss); w.ground, w.sky = ground, sky; w.static = w.m.cat(); return w
def glow(S, c):
    y, x = np.mgrid[0:S, 0:S]; d = np.hypot(x - S / 2 + .5, y - S / 2 + .5) / (S / 2); im = np.zeros((S, S, 4)); m = d < .45; im[m] = np.r_[hexc(c), 1]; im[d < .22] = 1; return im
def mush(S):
    y, x = np.mgrid[0:S, 0:S]; x = (x + .5) / S - .5; y = 1 - (y + .5) / S; im = np.zeros((S, S, 4)); b = bayer(S, S); st = (np.abs(x) < .10 + .05 * (1 - y)) & (y < .55); im[st] = np.r_[hexc('#e8d8f8'), 1]; im[st & (x > .02)] = np.r_[hexc('#a890d0'), 1]; cap = (x / .44) ** 2 + ((y - .46) / .46) ** 2 < 1; cap &= y > .46; l = np.clip(.75 - x * .9 + (y - .6) + b * .3, 0, .999); R = np.array([hexc(c) for c in ('#1a5a9c', '#2a9cd8', '#5ae0f0', '#c8fff8')]); im[cap] = np.c_[R[(l[cap] * 4).astype(int)], np.ones(cap.sum())]
    for a, b_, q in ((-.2, .66, .06), (.08, .76, .07), (.24, .60, .05), (-.04, .57, .04)): im[np.hypot(x - a, y - b_) < q] = np.r_[hexc('#fffbd8'), 1]
    return im
def fern(S):
    im = np.zeros((S, S, 4)); y, x = np.mgrid[0:S, 0:S]; x = (x + .5) / S - .5; y = 1 - (y + .5) / S
    for i, a in enumerate(np.linspace(-1.1, 1.1, 9)):
        h = .85 - .25 * abs(a); u = np.clip(y / h, 0, 1); cx = a * .42 * u ** 1.6; m = (np.abs(x - cx) < .055 * (1 - u) + .008) & (y < h); c = hexc(('#1a6f6a', '#38a878', '#8ee08c')[(i * 2) % 3]); im[m] = np.r_[c, 1]
    return im
def facade(S, i):
    r = np.random.default_rng(i + 3); im = np.ones((S, S, 4)); im[..., :3] = hexc(['#a8685c', '#8c7488', '#c08a60', '#74688c'][i]) * (.88 + .2 * r.random((S, S, 1))); im[::16, :, :3] *= .7
    for a in range(4):
        for b in range(4): c = hexc('#ffd878') if r.random() < .45 else hexc('#3c3860'); im[a * 16 + 4:a * 16 + 13, b * 16 + 4:b * 16 + 12, :3] = c * (.85 + .25 * r.random((9, 8, 1))); im[a * 16 + 8, b * 16 + 4:b * 16 + 12, :3] *= .6
    return im
def asphalt(S, k):
    r = np.random.default_rng(k + 20); im = np.ones((S, S, 4)); n = r.random((S, S, 1))
    if k < 2: im[..., :3] = hexc('#6a5468') * (.8 + .4 * n)
    if k == 1: im[8:36, 29:35, :3] = hexc('#ffe9b0')
    if k == 2: im[..., :3] = hexc('#a88890') * (.85 + .25 * n); im[::16, :, :3] *= .7; im[:, ::16, :3] *= .7
    return im
def billb(S): return asphalt(S, 2)
def palmleaf(S):
    y, x = np.mgrid[0:S, 0:S]; u = (x + .5) / S; v = (y + .5) / S - .5; w = .46 * np.sin(np.pi * np.clip(u, 0, 1) ** .7) ** .8; t = fr(u * 24 + np.abs(v) * 14); a = (np.abs(v) < w) & ((t < .68) | (np.abs(v) < .06)); im = np.zeros((S, S, 4)); im[..., :3] = hexc('#3fae3a') * (.7 + .55 * u[..., None]) + np.array([.18, .1, 0]) * (np.abs(v) < .03)[..., None]; im[..., 3] = a; return im
def bark(S): y, x = np.mgrid[0:S, 0:S] / S; im = np.ones((S, S, 4)); im[..., :3] = hexc('#b08a5a') * (.7 + .4 * fr(y * 9))[..., None]; return im
def wood(S, plank=0):
    y, x = np.mgrid[0:S, 0:S] / S; n = g.fbm(x * 40 + 5, y * 3 + 8, 4) if not plank else g.fbm(x * 3 + 5, y * 44 + 8, 4); im = np.ones((S, S, 4)); im[..., :3] = hexc('#c89a68') * (.68 + .55 * n)[..., None]
    if plank: q = np.floor(y * 4); im[..., :3] *= (.9 + .2 * np.sin(q * 7.7 + 1))[..., None]; im[fr(y * 4) < .06, :3] *= .35; im[(np.hypot(fr(y * 4) - .5, (np.abs(x - .5) - .38) * 4) < .05), :3] *= .4
    return im
def cloudtex(S, s):
    y, x = np.mgrid[0:S, 0:S] / S; d = 0
    for a, b, q in ((.5, .6, .24), (.32, .66, .17), (.70, .66, .18), (.42, .50, .17), (.6, .5, .16), (.2, .71, .10), (.82, .71, .11)): d = np.maximum(d, 1 - np.hypot(x - a, (y - b) * 1.25) / q)
    n = g.fbm(x * 7 + s * 11, y * 7 + s * 5, 5); a = np.clip((d * 1.5 + (n - .5) * 1.3) * 2.2, 0, 1); im = np.zeros((S, S, 4)); im[..., :3] = np.clip(.80 + .30 * (.75 - y)[..., None] + .22 * (n[..., None] - .5), 0, 1.05) * np.array([.99, 1, 1.03]); im[..., 3] = a; return im
def palm(m, x, y, r):
    H = r.uniform(3.6, 5.6); ln = r.normal(0, .5, 2) + np.array([0, -np.sign(y) * .5]); q = [np.array([x + ln[0] * u ** 2, y + ln[1] * u ** 2, H * u]) for u in np.linspace(0, 1, 8)]
    for i in range(7): V, F = g.tube(q[i], q[i + 1] + [0, 0, .03], .16 - .012 * i, .135 - .012 * i, 9, False); T3 = tri(V, F); n = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; m.tris(T3, hexc('#b08a5a') * (.75 + .3 * n @ np.array([-.3, .3, .5]) + (i % 2) * .08)[:, None])
    for i in range(11):
        a = i / 11 * TAU + r.uniform(-.2, .2); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); L = r.uniform(1.7, 2.3); pr = [q[-1] + d * L * u + np.array([0, 0, .75 * u - 1.75 * u * u * r.uniform(.8, 1.2)]) for u in np.linspace(0, 1, 6)]
        for j in range(5): u0, u1 = j / 5, (j + 1) / 5; w = .42; dr = np.array([0, 0, -.10]); sh = .8 + .35 * d[1] * .5 + .2 * (1 - u0); m.quad(pr[j] - s * w + dr, pr[j + 1] - s * w + dr, pr[j + 1], pr[j], np.full(3, sh), 0, np.array([[u0, 0], [u1, 0], [u1, .5], [u0, .5]])); m.quad(pr[j], pr[j + 1], pr[j + 1] + s * w + dr, pr[j] + s * w + dr, np.full(3, sh * .85), 0, np.array([[u0, .5], [u1, .5], [u1, 1], [u0, 1]]))
def parasol(m, x, y, c):
    m.box((x, y, .9), (.03, .03, .9), (1, 1, 1)); n = 16
    for i in range(n): a, b = i / n * TAU, (i + 1) / n * TAU; col = (c if i % 2 else np.ones(3)) * (.85 + .25 * math.sin(a)); m.tris([[(x, y, 2.1), (x + 1.1 * math.cos(a), y + 1.1 * math.sin(a), 1.6), (x + 1.1 * math.cos(b), y + 1.1 * math.sin(b), 1.6)]], col)
def island(m, x, y, R, h, r):
    n = 28; mm = 10; a = np.arange(n + 1) / n * TAU; u = np.linspace(0, 1, mm); A, U = np.meshgrid(a, u); rr = R * U * (1 + .12 * np.sin(A * 3 + x)); z = h * (1 - U ** 1.6) * (.75 + .5 * g.fbm(np.cos(A) * U * 3 + x, np.sin(A) * U * 3 + 9, 4)) - .2; V = np.stack([x + rr * np.cos(A), y + rr * np.sin(A), z], -1); c = np.where((U > .84)[..., None], hexc('#ffe6b0'), hexc('#3f9a48') * (.75 + .6 * g.fbm(np.cos(A) * U * 9 + 5, np.sin(A) * U * 9 + 9, 3))[..., None]); c = c * (1 + .25 * np.sin(A))[..., None]
    q = lambda B: np.concatenate([np.stack([B[:-1, :-1], B[:-1, 1:], B[1:, 1:]], 2).reshape(-1, 3, 3), np.stack([B[:-1, :-1], B[1:, 1:], B[1:, :-1]], 2).reshape(-1, 3, 3)]); m.tris(q(V), q(c))
def boat(m, x, y): m.box((x, y, .4), (.5, 1.7, .45), (.85, .3, .25)); m.box((x, y, 3), (.06, .06, 2.7), (.9, .85, .8)); m.tris([[(x, y + .15, .9), (x, y + 2.2, 1.1), (x, y + .15, 5.6)], [(x, y - .15, .9), (x, y - 1.6, 1.1), (x, y - .15, 4.8)]], (1.1, 1.1, 1.1))
# ── la porte ──
def add_door(m, w, t, k):
    x = DX(w.k); a = P.door(k, t) * math.radians(118); o = P.DW / 2; h = P.DH; f, l = w.frame, w.leaf; L = (1., .7, .75, .75, 1.1, .6); th = .16 if w.k < 3 else .13
    for sd in (-1, 1): m.box((x, sd * (o + th), h / 2 + .05), (.14, th, h / 2 + .05), f, L)
    m.box((x, 0, h + th), (.16, o + 2 * th + .06, th), f, L)
    if w.k >= 3: m.box((x, 0, h + 2.35 * th), (.22, o + 2 * th + .16, .06), f * 1.1, L); [m.box((x, sd * (o + th), .16), (.2, th + .05, .16), f * .9, L) for sd in (-1, 1)]
    m.quad((x, o, 0), (x, -o, 0), (x, -o, h), (x, o, h), np.array([.10, .10, .13]), -2)
    for sd in (-1, 1):  # battants : charnière en y = ±o, ils s'ouvrent vers nous
        d = np.array([-math.sin(a), -sd * math.cos(a)]); hx = x - .1; c = np.array([hx, sd * o]) + d * o / 2; ang = math.atan2(d[1], d[0]); sh = .62 + .38 * abs(math.cos(a)); q = (.8, .8, sh, sh, 1.1, .5); m.box((*c, h / 2), (o / 2 - .005, .035, h / 2 - .02), l, q, rz=ang)
        if w.k >= 1:
            for z_, hz in ((h * .27, h * .17), (h * .72, h * .2)): m.box((*c, z_), (o / 2 * .66, .05, hz), l * .78, q, rz=ang)
            e = np.array([hx, sd * o]) + d * o * .86; m.box((*e, h * .47), (.05, .09, .05), (1., .85, .3), (1,) * 6, rz=ang)
# ── le chien ──
def dogmesh(seg): return [(n, *g.rbox(c, h, r, seg), m, gr) for n, c, h, r, m, gr in toy.TOY]
DOG = {0: dogmesh(1), 1: dogmesh(3)}
def add_dog(m, w, t):
    b = P.body(t); G = toy.groups(b, t); k = w.k; Ld = {0: (-.4, .3, .86), 1: (-.4, .3, .86), 2: (-.5, .45, .74), 3: (.2, -.35, .8), 4: (.25, .1, .96)}[k]; Ld = np.array(Ld) / np.linalg.norm(Ld)
    for n, V, F, mt, gr in DOG[int(k == 4)]:
        M = G[gr]; p = V @ M[:3, :3].T + M[:3, 3]; T3 = tri(p, F); N = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); ln = np.linalg.norm(N, axis=1); ok = ln > 1e-10; T3, N = T3[ok], N[ok] / ln[ok, None]; ctr = p.mean(0); fl = np.sign(np.einsum('ij,ij->i', N, T3.mean(1) - ctr)); N *= fl[:, None]; c = hexc(toy.COL[mt]); l = N @ Ld
        if k == 0: col = np.broadcast_to(c if mt != 'gold' else hexc('#ffffff'), (len(N), 3))
        elif k == 1: col = c * np.where(l > -.1, 1, .72)[:, None]
        elif k == 2: col = c * np.where(l > .45, 1.12, np.where(l > -.15, .85, .55))[:, None]
        elif k == 3: col = c * (.55 + .5 * np.clip(l, 0, 1))[:, None] * np.array([1.05, .92, .9])
        else:
            pc = (p - ctr); pn = pc / (np.linalg.norm(pc, axis=1)[:, None] + 1e-9); f = F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); vn = pn[f][ok]; lv = np.clip(vn @ Ld, 0, 1); sp = np.clip(vn @ (Ld + [-.7, 0, .3]) / 1.4, 0, 1) ** 24; m.tris(T3, c * (.80 + .42 * lv)[..., None] + sp[..., None] * .5); continue
        m.tris(T3, np.repeat(col[:, None], 3, 1))
    for i in range(len(m.p)):  # la partie du chien encore de l'autre côté de la porte d'entrée n'existe pas dans ce monde
        ok = m.p[i][:, :, 0].mean(1) > (P.X[k] if k else -99); m.p[i], m.uv[i], m.c[i], m.t[i] = m.p[i][ok], m.uv[i][ok], m.c[i][ok], m.t[i][ok]
def camspace(p, c): f, r, u = P.basis(c); d = p - c['p']; return np.stack([d @ r, d @ u, d @ f], -1)
_W = {}
def raw(k, t, wide=1.0, dog=True, near_only=False):
    """image native du monde k : couleurs, masque de porte. wide > 1 : champ élargi sur les côtés (pour l'écran de la chambre)"""
    if k not in _W: _W[k] = build(k)
    w = _W[k]; W, H = int(w.W * wide) // 2 * 2 * w.ss, w.H * w.ss; c = P.cam(t); fx = H / 2 * c['f']; f, r, u = P.basis(c); y, x = np.mgrid[0:H, 0:W]; w.bay = bayer(H, W)
    d = f + r * ((x + .5 - W / 2) / fx)[..., None] + u * ((H / 2 - y - .5) / fx)[..., None]; el = np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); az = -np.arctan2(d[..., 1], d[..., 0]); img = np.empty((H, W, 3)); gd = d[..., 2] < -.0015; q = -c['p'][2] / d[gd][:, 2]; img[~gd] = 0; w_ = w
    bay = w.bay
    if (~gd).any(): full = w.sky(az, el, x + int(P.camx(t) * 0), y, t); img[~gd] = full[~gd]
    gx, gy = c['p'][0] + d[gd][:, 0] * q, c['p'][1] + d[gd][:, 1] * q; w.bay = bay[gd]; img[gd] = w.ground(gx, gy, q, t); w.bay = bay; zb = np.zeros((H, W)); zb[gd] = 1 / q * .985; hole = np.zeros((H, W), np.uint8)
    m = Mesh(); add_door(m, w, t, k + 1); rx = np.array([r[0], r[1], 0]); rx /= np.linalg.norm(rx)
    for bx, by, bz, s, tx in w.bb:
        if bx < c['p'][0] + .2 or s < .01: continue
        b = np.array([bx, by, bz]); fog = 1.; m.quad(b - rx * s / 2, b + rx * s / 2, b + rx * s / 2 + [0, 0, s], b - rx * s / 2 + [0, 0, s], (1, 1, 1), tx)
    if k == 2:
        for a, b_, z, ph in w.fly:
            if math.sin(t * 3 + ph) > -.4: p = np.array([a + .3 * math.sin(t + ph), b_ + .4 * math.sin(t * 1.3 + ph), z + .25 * math.sin(t * 2 + ph)]); m.quad(p - rx * .05, p + rx * .05, p + rx * .05 + [0, 0, .1], p - rx * .05 + [0, 0, .1], (1, 1, 1), 4)
    def go(ms, thr=.5):
        if ms is None: return
        draw(camspace(ms[0], c), ms[1], ms[2], ms[3], w.tex, W, H, fx, w.snap, w.affine, w.filt, w.fog, w.fogc, img, zb, hole, thr)
    go(w.static); 
    if dog and k in (3, 4, 2, 1):  # ombre au sol
        b = P.body(t); R = .46 * (1 - .4 * b['z']); a = np.arange(14) / 14 * TAU; V = np.stack([b['x'] + (.04 if k < 4 else -.1) + R * 1.15 * np.cos(a), b['y'] + R * .75 * np.sin(a), a * 0 + .012], -1); s = Mesh(); zb0 = zb.copy(); im0 = img.copy(); s.tris(np.array([[V[0], V[i], V[i + 1]] for i in range(1, 13)]), (0, 0, 0)); go(s.cat()); ch = zb != zb0; img[ch] = im0[ch] * (.45 if k < 4 else .55); zb[ch] = zb0[ch]
    go(m.cat(), .5 if k < 4 else .35)
    if dog:
        z0 = zb.copy(); s = Mesh(); add_dog(s, w, t); go(s.cat()); D = zb != z0
        if k in (1, 2): E = np.zeros_like(D); E[1:] |= D[:-1]; E[:-1] |= D[1:]; E[:, 1:] |= D[:, :-1]; E[:, :-1] |= D[:, 1:]; E &= ~D; img[E] = hexc('#1a1020'); hole[E] = 0
    if k == 3: img = np.floor(np.clip(img, 0, 1) * 31 + w.bay[..., None] + .5) / 31
    if w.ss > 1: s = w.ss; img = np.clip(img, 0, 1.2).reshape(H // s, s, W // s, s, 3).mean((1, 3)); hole = (hole.reshape(H // s, s, W // s, s).mean((1, 3)) * 255)
    else: hole = hole * 255
    return np.clip(img, 0, 1), hole.astype(np.uint8)
def lens(img, t):  # reflet d'objectif, signature des années 2000
    H, W = img.shape[:2]; c = P.cam(t); f, r, u = P.basis(c); D = np.array([math.cos(.50) * 1, .06, math.tan(.50) * math.cos(.5)]); z = D @ f; sx, sy = W / 2 + H / 2 * c['f'] * (D @ r) / z, H / 2 - H / 2 * c['f'] * (D @ u) / z; y, x = np.mgrid[0:H, 0:W]
    for k, R, col in ((.45, .05, (.3, .9, .5)), (.9, .03, (1, .6, .3)), (1.3, .09, (.4, .5, 1)), (1.65, .045, (1, .9, .4))): d = np.hypot(x - sx - (W / 2 - sx) * k * 1.2, y - sy - (H * .55 - sy) * k) / H; img = img + (np.clip((R - d) / .004, 0, 1) * .13)[..., None] * np.array(col)
    return img
def frame(k, t):
    im, h = raw(k, t)
    if k == 4: im = np.clip(lens(im, t), 0, 1)
    im = (im * 255 + .5).astype(np.uint8); m = Image.BICUBIC if k == 4 else Image.NEAREST; return Image.fromarray(im).resize((1080, 1920), m), Image.fromarray(h).resize((1080, 1920), m)
if __name__ == '__main__':
    import sys, time
    out = []
    for a in sys.argv[2:]: k, t = a.split(':'); t0 = time.time(); i, h = frame(int(k), float(t)); print(a, round(time.time() - t0, 2)); out.append(i.resize((432, 768)))
    s = Image.new('RGB', (432 * len(out), 768)); [s.paste(o, (432 * i, 0)) for i, o in enumerate(out)]; s.save(sys.argv[1])
