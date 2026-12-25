"""Les explosions sans simulation (versions 6 à 10), et ce qui vole autour des vraies : étincelles, débris, braises.
Toutes les trajectoires sont des formules : chaque image se calcule seule."""
import math
import numpy as np, cv2
from numba import njit, prange
import plan as P
from sim import tile, noise_tile
F4 = np.float32


def proj(p, c=P.CAM):
    d = np.maximum(p[..., 1] - c['pos'][1], .05); return c['cx'] + (p[..., 0] - c['pos'][0]) / d * c['f'], c['cy'] - (p[..., 2] - c['pos'][2]) / d * c['f'], c['f'] / d


# ── versions 6 et 7 : des polygones ──
def ico(n=1):
    t = (1 + 5 ** .5) / 2; V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]; V = [np.array(v) / np.linalg.norm(v) for v in V]
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(n):
        m, G = {}, []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in m: v = V[a] + V[b]; V.append(v / np.linalg.norm(v)); m[k] = len(V) - 1
            return m[k]
        for a, b, c in F: x, y, z = mid(a, b), mid(b, c), mid(c, a); G += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        F = G
    return np.array(V), np.array(F)
def rotm(a, b, c): ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c); return np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]) @ np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]) @ np.array([[1, 0, 0], [0, cc, -sc], [0, sc, cc]])
def paint(polys, w, h, k):
    """polygones triés du fond vers l'avant, sans lissage ; k : échelle par rapport à l'image finale"""
    im = np.zeros((h, w, 3), F4); al = np.zeros((h, w), F4)
    for d, xy, col in sorted(polys, key=lambda q: -q[0]): q = np.round(np.asarray(xy) * k * 16).astype(np.int32); cv2.fillConvexPoly(im, q, tuple(float(c) for c in col), cv2.LINE_8, 4); cv2.fillConvexPoly(al, q, 1., cv2.LINE_8, 4)
    return im, al
ORG = np.array([.25, 0, .55])
def shards(s):
    """version 6 : une grosse boule de triangles et des éclats, couleurs à plat, sans lumière"""
    r = np.random.default_rng(6); L = []; V, F = ico(1); C = [np.array(c) for c in ((1., .96, .62), (1., .78, .22), (1., .47, .08), (.86, .20, .06), (.42, .16, .12))]; s = math.floor(s * 20) / 20
    for i in range(15):
        a = i * 2.4; q = math.sqrt((i + .5) / 15); o = np.array([math.cos(a) * q * 1.9, r.uniform(-.8, .8), abs(math.sin(a)) * q * 2.1 + .1]); t0 = .09 * q; u = (s - t0) / (.62 * r.uniform(.8, 1.2))
        if not 0 < u < 1: continue
        e = 1 - (1 - u) ** 3; c = ORG + o * (.25 + .95 * e) + [0, 0, 1.3 * u * u]; R = r.uniform(.55, 1.0) * (.35 + .8 * e) * (1 if u < .6 else 1 - ((u - .6) / .4) ** 2); W = V * R @ rotm(a, a * 2 + u, a * 3).T + c; x, y, z = proj(W); base = min(4, u * 3.4 + q * .7)
        for f in F:
            n = np.cross(W[f[1]] - W[f[0]], W[f[2]] - W[f[0]])
            if n @ (W[f[0]] - np.array(P.CAM['pos'])) > 0: continue
            k = int(np.clip(base + ((f[0] * 7 + f[1] * 3) % 5 - 2) * .42, 0, 4)); L.append((W[f, 1].mean(), np.stack([x[f], y[f]], 1), C[k]))
    for i in range(34):
        a = r.uniform(.15, 2.99); b = r.normal(0, .5); v = np.array([math.cos(a), b, math.sin(a)]) * r.uniform(5, 11); 
        if s > r.uniform(.4, .95): continue
        c = ORG + v * s - np.array([0, 0, 4.9 * 1.3 * s * s]); T = (np.array([[-1, 0, -.6], [1, 0, -.6], [0, 0, 1]]) * r.uniform(.07, .2)) @ rotm(s * 9 + i, s * 7, i).T + c; x, y, z = proj(T); L.append((T[:, 1].mean(), np.stack([x, y], 1), C[i % 5]))
    return L
SUND = np.array([.62, -.52, .59])
def lowpoly(s):
    """version 7 : des boules à facettes, du feu vers la fumée, éclairées par le soleil et par leur propre chaleur"""
    r = np.random.default_rng(7); L = []; V, F = ico(1); n = 34; sd = SUND / np.linalg.norm(SUND)
    ramp = lambda q: np.array([np.interp(q, (0, .14, .30, .48, .66, 1), c) for c in ((3.2, 2.6, 1.7, .62, .13, .20), (2.5, 1.35, .48, .10, .085, .17), (1.1, .22, .05, .025, .075, .155))])
    for i in range(n):
        a = i * 2.39996; q = math.sqrt((i + .5) / n); o = np.array([math.cos(a) * q * 2.35, r.uniform(-1, 1) * 1.1, abs(math.sin(a)) * q * 2.7]); t0 = .10 * q; u = (s - t0) / (1.15 * r.uniform(.85, 1.2))
        if not 0 < u < 1: continue
        e = 1 - (1 - u) ** 4; c = ORG + o * (.22 + .92 * e) + [0, 0, 2.3 * u ** 1.6]; R = r.uniform(.48, .95) * (.25 + .95 * e) * (1 if u < .62 else max(.02, 1 - ((u - .62) / .38) ** 1.6)); c[2] = max(c[2], R * .4); jit = 1 + .16 * np.sin(V @ rotm(i, i, i)[0] * 5 + i); W = (V * jit[:, None] * R) @ rotm(a + u, a * 2, a * 3 + u * .6).T + c; x, y, _ = proj(W); hot = ramp(min(1, u * 1.15 + .16 * q))
        for f in F:
            N = np.cross(W[f[1]] - W[f[0]], W[f[2]] - W[f[0]]); N /= np.linalg.norm(N) + 1e-9
            if N @ (W[f[0]] - np.array(P.CAM['pos'])) > 0: continue
            k = max(0, N @ sd); sh = .30 + .30 * (N[2] * .5 + .5) + .75 * k; em = 1 if u < .5 else 0; mix = np.clip((u - .32) / .22, 0, 1); L.append((W[f, 1].mean(), np.stack([x[f], y[f]], 1), hot * ((1 - mix) * (.72 + .5 * k + .22 * (N[2] < -.2)) + mix * sh * 2.4)))
    for i in range(46):
        a = r.uniform(.1, 3.04); v = np.array([math.cos(a), r.normal(0, .5), math.sin(a)]) * r.uniform(5, 12); tl = r.uniform(.5, 1.1)
        if s > tl: continue
        c = ORG + v * s - np.array([0, 0, 4.9 * 1.4 * s * s])
        if c[2] < 0: continue
        T = V[:12] * r.uniform(.035, .10) @ rotm(s * 9 + i, s * 7, i).T + c; x, y, _ = proj(T); hot = ramp(.12 + .5 * s / tl)
        for f in ico(0)[1]:
            N = np.cross(T[f[1]] - T[f[0]], T[f[2]] - T[f[0]])
            if N @ (T[f[0]] - np.array(P.CAM['pos'])) < 0: L.append((T[f, 1].mean(), np.stack([x[f], y[f]], 1), hot))
    return L


# ── versions 8 et 9 : des particules (petites images collées face à la caméra) ──
_tex = None
def textures(n=160, k=10):
    """bouffées : opacité, normales (x, y) et bruit intérieur"""
    global _tex
    if _tex is None:
        N = noise_tile(); y, x = np.mgrid[0:n, 0:n] / (n - 1.) * 2 - 1; r = np.sqrt(x * x + y * y); T = np.empty((k, n, n, 4), F4)
        def fb(x, y, z):
            o = 0; a = 1.
            for f in (1, 2.1, 4.3, 8.7): o = o + a * samp(N, x * 7 * f + 9, y * 7 * f + 5, np.full(x.shape, z * 7.3 * f)); a *= .55
            return o
        for i in range(k):
            f = fb(x, y, i * 1.7); g = fb(x, y, i * 1.7 + 30); a = np.clip((1.02 - r - .20 * (f + .3)) / .42, 0, 1); a = a * a * (3 - 2 * a) * np.clip((1 - r) / .12, 0, 1); hgt = np.sqrt(np.clip(1 - (r / .98) ** 2, 0, 1)) + .16 * f; gy, gx = np.gradient(cv2.GaussianBlur(hgt.astype(F4), (0, 0), 1.2)); T[i] = np.dstack([a, -gx * n * .32, -gy * n * .32, g])
        _tex = T
    return _tex
@njit(parallel=True)
def samp(N, x, y, z):
    o = np.empty(x.shape, np.float32); f = o.ravel(); a = x.ravel(); b = y.ravel(); c = z.ravel()
    for i in prange(f.size): f[i] = tile(N, a[i], b[i], c[i], 0)
    return f.reshape(x.shape).copy() if False else f.copy().reshape(x.shape)


@njit(fastmath=True, cache=True)
def sprites(out, tr, T, X, Y, R, A, I, C, E, L, amb, csun, add):
    """bouffées triées du fond vers l'avant. C : couleur de la fumée, E : lumière émise ; add : 1 = tout en additif (style 2004)"""
    H, W = tr.shape; n = T.shape[1]
    for q in range(len(X)):
        r = R[q]; ca = np.cos(A[q]); sa = np.sin(A[q]); i0 = max(0, int(X[q] - r * 1.42)); i1 = min(W, int(X[q] + r * 1.42) + 1); j0 = max(0, int(Y[q] - r * 1.42)); j1 = min(H, int(Y[q] + r * 1.42) + 1); t = T[I[q]]
        for j in range(j0, j1):
            for i in range(i0, i1):
                dx = (i + .5 - X[q]) / r; dy = (j + .5 - Y[q]) / r; u = (ca * dx + sa * dy + 1) * .5 * (n - 1); v = (-sa * dx + ca * dy + 1) * .5 * (n - 1)
                if u < 0 or v < 0 or u >= n - 1 or v >= n - 1: continue
                a = int(u); b = int(v); f = u - a; g = v - b; w0 = (1 - f) * (1 - g); w1 = f * (1 - g); w2 = (1 - f) * g; w3 = f * g
                al = (t[b, a, 0] * w0 + t[b, a + 1, 0] * w1 + t[b + 1, a, 0] * w2 + t[b + 1, a + 1, 0] * w3) * C[q, 3]
                if al < .003: continue
                nx = t[b, a, 1] * w0 + t[b, a + 1, 1] * w1 + t[b + 1, a, 1] * w2 + t[b + 1, a + 1, 1] * w3; ny = t[b, a, 2] * w0 + t[b, a + 1, 2] * w1 + t[b + 1, a, 2] * w2 + t[b + 1, a + 1, 2] * w3; ns = t[b, a, 3] * w0 + t[b, a + 1, 3] * w1 + t[b + 1, a, 3] * w2 + t[b + 1, a + 1, 3] * w3
                mx = ca * nx - sa * ny; my = sa * nx + ca * ny; nz = 1 / np.sqrt(1 + mx * mx + my * my); lam = max(0., (mx * L[0] - my * L[2] - L[1]) * nz); hot = max(0., 1 + .55 * ns) ** 2 * (.35 + .65 * al)
                if add: k = 0.
                else: k = al
                for c in range(3): out[j, i, c] = out[j, i, c] * (1 - k) + al * (C[q, c] * (amb[c] * (.75 - .35 * my * nz) + csun[c] * lam) + E[q, c] * hot)
                tr[j, i] *= 1 - k
def fire_col(u): return np.array([np.interp(u, (0, .12, .28, .45, .62, .8), c) for c in ((7, 5., 2.6, .9, .12, 0), (5.2, 2.6, .85, .18, .015, 0), (2.6, .55, .08, .012, 0, 0))])
def particles(s, lv):
    """version 8 : peu de grosses bouffées qui s'additionnent ; version 9 : beaucoup, avec volume et ombre"""
    r = np.random.default_rng(80 + lv); T = textures(); n = 74 if lv == 8 else 250; Q = []
    for i in range(n):
        a = i * 2.39996 + r.normal(0, .2); q = math.sqrt((i + .5) / n); o = np.array([math.cos(a) * q * 2.3, r.uniform(-1.2, 1.2), abs(math.sin(a)) * q * 2.9]); t0 = .11 * q * r.uniform(.4, 1.2); u = (s - t0) / (1.25 * r.uniform(.75, 1.25)); rr = r.uniform(.42, .85 if lv == 9 else 1.05); sp = r.normal(0, 1.2); ph = r.uniform(0, 6.28); I = r.integers(0, len(T))
        if not 0 < u < 1: continue
        e = 1 - (1 - u) ** 4.5; c = ORG + o * (.18 + .95 * e) + [0, 0, 2.6 * u ** 1.5]; R = rr * (.35 + 1.05 * e + .5 * u); c[2] = max(c[2], R * .35); x, y, z = proj(c); heat = fire_col(u * (.80 if lv == 9 else .95) + .10 * q); g = (.055 if lv == 9 else .11) + (.05 if lv == 9 else .10) * r.random()
        al = min(1, u * 14) * (1 - np.clip((u - .55) / .45, 0, 1)) ** 1.2; Q.append((c[1], x, y, R * z, ph + sp * u, I, [g, g * .92, g * .86, al * (.85 if lv == 9 else .62)], heat * (1.5 if lv == 9 else .55)))
    Q.sort(key=lambda q: -q[0]); out = np.zeros((P.H, P.W, 3), F4); tr = np.ones((P.H, P.W), F4)
    if Q:
        d, X, Y, R, A, I, C, E = zip(*Q); sd = SUND / np.linalg.norm(SUND); f = lambda a: np.array(a, np.float64)
        if lv == 8:                           # la fumée d'abord, puis le feu par-dessus en additif
            sprites(out, tr, T, f(X), f(Y), f(R) * 1.05, f(A), np.array(I), f(C), f(E) * 0, sd, f((.9, 1., 1.15)), f((.9, .85, .75)), 0); sprites(out, tr, T, f(X), f(Y), f(R) * .8, f(A) + 1, np.array(I), f(C) * [0, 0, 0, 1], f(E), sd, f((0, 0, 0)), f((0, 0, 0)), 1)
        else: sprites(out, tr, T, f(X), f(Y), f(R), f(A), np.array(I), f(C), f(E), sd, f((.75, .95, 1.25)), f((4.2, 3.8, 3.1)), 0)
    return out, tr


# ── version 10 : une boule de bruit en volume (pas encore de physique) ──
@njit(parallel=True, fastmath=True, cache=True)
def noiseball(S, T, N, dx, ox, oz, s, R, zc, cool):
    nx, ny, nz = S.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                x = (i + .5) * dx + ox; y = (j + .5) * dx + ox; z = (k + .5) * dx + oz - zc; fl = 1 + .32 * max(0., -z) / R; q = 1 / R; px = x * q; py = y * q; pz = z * q; h = 0.; a = .8; f = 9.5
                for o in range(5): h += a * (abs(tile(N, px * f + 5 + o * 13.1, py * f + 9 + o * 7.7, pz * f - s * 2.2 * f * .4 + o * 5.3, o % 3)) - .80); a *= .56; f *= 2.03
                d = np.sqrt(x * x + y * y + z * z * (1 if z > 0 else .8)) * fl / R; m = 1.0 - d + h * .24; v = min(max(m * 7, 0.), 1.); S[i, j, k] = v * max(.3, 1. + .6 * h)
                T[i, j, k] = v * max(0., min(1.7, cool * (.80 - .62 * h + .35 * min(m, 1.))))
def ball(s, n=136):
    """opacité, température, poussière, origine, taille de cellule"""
    dx = 8.4 / n; nz = int(n * 1.3); S = np.empty((n, n, nz), F4); T = np.empty_like(S); R = 2.25 * (1 - math.exp(-s * 9)) + .62 * s; zc = 1.05 + 1.35 * (1 - math.exp(-s * 5)) + 1.35 * s; cool = max(.10, 1.9 * math.exp(-s * 1.7)); noiseball(S, T, noise_tile(), dx, -4.2, 0., s, R, zc, cool); fade = 1 - np.clip((s - 1.0) / .7, 0, .8); return S * F4(fade), T, S * 0, np.array([-4.2 + P.EXP[0], -4.2, 0.]), dx
BALL = dict(ext=3.2, kfire=5., efire=3.4, gs=1.6, glow=1.4, detail=0., tmod=0., smod=0.)      # réglages de rendu qui vont avec


# ── étincelles, débris, braises ──
@njit(fastmath=True, cache=True)
def streaks(out, x0, y0, x1, y1, w, C):
    """traits de lumière doux, ajoutés à l'image"""
    H, W, _ = out.shape
    for q in range(len(x0)):
        dx = x1[q] - x0[q]; dy = y1[q] - y0[q]; L = np.sqrt(dx * dx + dy * dy); r = w[q]; n = max(1, int(L / max(r * .5, .5))); k = 1. / n * (1 + L / (r * 5)) ** .35; b = int(r * 2.6) + 1
        for m in range(n):
            f = (m + .5) / n; x = x0[q] + dx * f; y = y0[q] + dy * f; i0 = int(x) - b; j0 = int(y) - b
            if x < -b or y < -b or x > W + b or y > H + b: continue
            for j in range(max(0, j0), min(H, j0 + 2 * b + 2)):
                for i in range(max(0, i0), min(W, i0 + 2 * b + 2)):
                    d = ((i + .5 - x) ** 2 + (j + .5 - y) ** 2) / (r * r)
                    if d < 6:
                        g = np.exp(-d) * k
                        for c in range(3): out[j, i, c] += C[q, c] * g
def ballistic(p0, v0, t, drag, g=9.8):
    e = (1 - np.exp(-drag * t)) / drag; return p0 + v0 * e[:, None] - np.stack([0 * t, 0 * t, g * (t - e) / drag], 1)
def sparks(out, s, n, seed, c=P.CAM, org=(.25, 0, .8), v=(5, 17), scale=1., shutter=.016, gain=1., rate=1., wind=0.):
    r = np.random.default_rng(seed); q = r.standard_normal((n, 3)); q[:, 2] = np.abs(q[:, 2]) * 1.1 + .15; q /= np.linalg.norm(q, axis=1)[:, None]; V = q * r.uniform(*v, n)[:, None] * r.random(n)[:, None] ** .3; life = r.uniform(.35, 1.9, n) * scale ** .5; dr = r.uniform(.8, 2.6, n) / scale ** .5; t0 = r.uniform(0, .05, n); w = r.uniform(.006, .017, n) * scale; hot = r.uniform(.5, 1.6, n)
    a = s - t0; k = (a > 0) & (a < life)
    if not k.any(): return
    a, V, life, dr, w, hot = a[k], V[k], life[k], dr[k], w[k], hot[k]; org = np.array(org, float); ph = np.flatnonzero(k) * 1.7
    f = lambda t: ballistic(org, V, np.maximum(t, 0), dr) + np.stack([wind * t + .10 * scale * np.sin(ph + t * 5) * t, 0 * t, .12 * scale * np.sin(ph * 1.3 + t * 7) * t], 1)
    A, B = f(a - shutter * rate), f(a); ok = B[:, 2] > .02; x0, y0, z = proj(A, c); x1, y1, z = proj(B, c); u = a / life; I = hot * (1 - u) ** .8 * gain * (.75 + .35 * np.sin(ph * 9 + a * 60)); col = np.stack([6.5 * I, (2.5 - 1.6 * u) * I, (.5 - .4 * u) * I], 1); streaks(out, x0[ok], y0[ok], x1[ok], y1[ok], np.maximum(w * z, .7)[ok], col[ok])
def debris(s, n, seed, c=P.CAM, org=(.25, 0, .6), v=(6, 15), scale=1., rate=1., big=.16, drag=.35):
    """morceaux de tôle qui tournoient : masque lissé (flou de mouvement) et couleur (ventre éclairé par le feu)"""
    r = np.random.default_rng(seed); al = np.zeros((P.H, P.W), F4); co = np.zeros((P.H, P.W, 3), F4)
    for i in range(n):
        a = r.uniform(.2, 2.94); d = np.array([math.cos(a), r.normal(-.15, .45), math.sin(a)]); V = d * r.uniform(*v); sz = big * r.uniform(.3, 1.) ** 1.4; asp = r.uniform(.25, .9); w = r.normal(0, 9, 3) / scale ** .5; ph = r.uniform(0, 6.28, 3); red = r.random() < .45; m = np.zeros((P.H, P.W), np.uint8) if False else None; sh = np.array([[-1, -asp], [.7, -asp * r.uniform(.4, 1)], [1, asp * r.uniform(.2, 1)], [-.6, asp]]) * sz; box = None; polys = []
        sp = np.linalg.norm(V) * math.exp(-drag * s) * c['f'] / max(1., org[1] - c['pos'][1]) * .018 * rate; ns = int(np.clip(sp / 5, 2, 14))
        for q in range(ns):
            t = max(0, s - q / ns * .018 * rate); p = ballistic(np.array(org, float)[None], V[None], np.array([t]), np.array([drag]))[0]
            if p[2] < -.1 or p[1] < c['pos'][1] + .8: polys = []; break
            M = rotm(*(ph + w * t)); W = np.c_[sh, np.zeros(4)] @ M.T + p; x, y, z = proj(W, c); polys.append(np.stack([x, y], 1)); nz = abs(M[2, 2]); lit = max(0., -M[2, 2] * (1 if p[2] > 1 else -1))
        if not polys: continue
        Q = np.concatenate(polys); x0, y0 = np.floor(Q.min(0)).astype(int) - 2; x1, y1 = np.ceil(Q.max(0)).astype(int) + 3; x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, P.W), min(y1, P.H)
        if x1 <= x0 or y1 <= y0: continue
        m = np.zeros((y1 - y0, x1 - x0), F4)
        for q in polys: k = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillPoly(k, [np.round((q - [x0, y0]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m += k / F4(255 * len(polys))
        base = np.array([.10, .018, .012] if red else [.030, .026, .024]) ; col = base * (.5 + .8 * nz) + np.array([.55, .20, .05]) * lit * .55 * math.exp(-s / (1.1 * scale ** .5)); S = np.s_[y0:y1, x0:x1]; co[S] = co[S] * (1 - m[..., None]) + col * m[..., None]; al[S] = al[S] * (1 - m) + m
    return co, al
def embers(out, t, n, seed, c, box, gain=1., size=(.010, .03), up=1.2, wind=.5):
    """braises qui flottent, certaines tout près de l'objectif (floues)"""
    r = np.random.default_rng(seed); lo, hi = np.array(box[0], float), np.array(box[1], float); p = r.random((n, 3)); v = np.stack([wind * r.uniform(.4, 1.6, n), r.uniform(-.3, .1, n), up * r.uniform(.3, 1.4, n)], 1); q = lo + (p + v * t / (hi - lo)) % 1. * (hi - lo); ph = p[:, 0] * 40
    q += np.stack([np.sin(ph + t * 1.9), 0 * ph, np.cos(ph * 1.7 + t * 2.3)], 1) * .18; x, y, z = proj(q, c); d = q[:, 1] - c['pos'][1]; w = r.uniform(*size, n) * z; coc = np.abs(1 / d - 1 / 16.) * 34; ww = np.sqrt(w ** 2 + coc ** 2); I = gain * r.uniform(.4, 1.5, n) * np.minimum(1, (w / ww) ** 2 * 6) * (.7 + .3 * np.sin(ph * 5 + t * 14)); X, Y, _ = proj(q - v * .012, c); C = np.stack([6. * I, 2.2 * I, .45 * I], 1); streaks(out, X, Y, x, y, np.maximum(ww, .8), C)


if __name__ == '__main__':
    import volume as V, time; T = []
    for lv in (6, 7, 8, 9, 10):
        for s in (.05, .15, .3, .5, .75, 1.0):
            t0 = time.time(); bg = np.zeros((P.H, P.W, 3), F4); bg[:] = (.3, .5, .85); bg[1130:] = (.5, .3, .16)
            if lv == 6: im, al = paint(shards(s), 270, 480, .25); x = cv2.resize(np.where(al[..., None] > 0, im, cv2.resize(bg, (270, 480)) ** (1 / 2.2)), (P.W, P.H), interpolation=cv2.INTER_NEAREST)
            else:
                if lv == 7: im, al = paint(lowpoly(s), 2160, 3840, 2.); im, al = cv2.resize(im, (P.W, P.H), interpolation=cv2.INTER_AREA), cv2.resize(al, (P.W, P.H), interpolation=cv2.INTER_AREA); x = bg * (1 - al[..., None]) + im
                elif lv < 10: im, tr = particles(s, lv); x = bg * tr[..., None] + im
                else:
                    q = V.render(*ball(s), V.camera(P.CAM['pos'], 1484, 1130), V.Look(), sc=2.)[0]; q = cv2.resize(q, (P.W, P.H)); x = bg * q[..., 3:] + q[..., :3]
                x = V.film(x)
            T.append(cv2.resize((np.clip(x, 0, 1) * 255).astype(np.uint8)[200:1500], (216, 260), interpolation=cv2.INTER_AREA)); print(lv, s, round(time.time() - t0, 2), flush=True)
    cv2.imwrite('/tmp/look/fx.jpg', np.vstack([np.hstack(T[i:i + 6]) for i in range(0, len(T), 6)])[..., ::-1], [1, 92])
