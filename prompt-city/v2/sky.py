# Le ciel de l'épisode 01 : panorama calculé une fois (nuages en volume éclairés par le soleil couchant, planète, étoiles).
# python3 sky.py SORTIE.npy LARGEUR      image : azimut 0-360° en largeur, hauteur 0-90° (racine carrée, plus fin près de l'horizon)
import numpy as np, numba as nb, sys, math, time
SUN_AZ, SUN_EL = math.radians(97), math.radians(5.2)
S = np.array([math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL)])
rng = np.random.default_rng(12)
N = 96
def worley(cells):   # distance au point le plus proche, périodique
    P = rng.random((cells, cells, cells, 3)); g = (np.arange(N) + .5) / N * cells; X, Y, Z = np.meshgrid(g, g, g, indexing='ij'); I, J, K = (np.floor(q).astype(int) for q in (X, Y, Z)); d = np.full((N, N, N), 9.)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = P[(I + a) % cells, (J + b) % cells, (K + c) % cells]; d = np.minimum(d, (I + a + q[..., 0] - X) ** 2 + (J + b + q[..., 1] - Y) ** 2 + (K + c + q[..., 2] - Z) ** 2)
    return 1 - np.clip(np.sqrt(d), 0, 1)
def billow(): w = [worley(c) for c in (4, 8, 16, 32)]; return (.50 * w[0] + .27 * w[1] + .15 * w[2] + .08 * w[3]).astype(np.float32)
NOISE = billow(); NOISE = (NOISE - NOISE.min()) / (NOISE.max() - NOISE.min())
# bancs de cumulus : azimut (°), distance (km), rayon (km), hauteur (km), étirement
def clusters():
    C = []; r = np.random.default_rng(5)
    for az, dist, rad, h in ((62, 34, 6.5, 7.6), (74, 46, 9, 9.0), (126, 40, 8, 8.8), (139, 30, 6, 6.4), (112, 70, 11, 6.5), (88, 78, 13, 5.2), (40, 40, 9, 7.8), (160, 38, 9, 8.6), (15, 45, 11, 9), (185, 48, 11, 7), (-20, 40, 10, 8), (215, 42, 10, 9), (-60, 44, 11, 7), (250, 46, 12, 8), (-95, 40, 10, 7.5)):
        n = 7
        for k in range(n):
            a = math.radians(az) + r.normal() * rad / dist * .75; d = dist + r.normal() * rad * .5; f = r.uniform(.45, 1); hh = h * f * (1 if k < 3 else .55)
            C.append((d * math.cos(a), d * math.sin(a), rad * r.uniform(.30, .55), hh))
    for k in range(70): a = r.uniform(0, 2 * math.pi); d = r.uniform(24, 90); C.append((d * math.cos(a), d * math.sin(a), r.uniform(1.4, 4.2), r.uniform(1.0, 2.4)))
    return np.array(C)
CL = clusters()
@nb.njit(fastmath=True, cache=True)
def tex(n, x, y, z):
    N = n.shape[0]; x = (x % 1.) * N; y = (y % 1.) * N; z = (z % 1.) * N; i = int(x); j = int(y); k = int(z); fx = x - i; fy = y - j; fz = z - k; i %= N; j %= N; k %= N; a = (i + 1) % N; b = (j + 1) % N; c = (k + 1) % N
    return ((n[i, j, k] * (1 - fz) + n[i, j, c] * fz) * (1 - fy) + (n[i, b, k] * (1 - fz) + n[i, b, c] * fz) * fy) * (1 - fx) + ((n[a, j, k] * (1 - fz) + n[a, j, c] * fz) * (1 - fy) + (n[a, b, k] * (1 - fz) + n[a, b, c] * fz) * fy) * fx
@nb.njit(fastmath=True, cache=True)
def dens(n, C, x, y, z, fine):   # z en km au-dessus de la mer ; base plate à 0,55 km
    if z < .45 or z > 11: return 0.
    e = -1.
    for q in range(C.shape[0]):
        dx = x - C[q, 0]; dy = y - C[q, 1]; r = C[q, 2]; r2 = dx * dx + dy * dy
        if r2 > r * r * 2.3: continue
        h = (z - .5) / C[q, 3]
        if h > 1.15: continue
        v = 1 - r2 / (r * r) / (1.25 - 1.02 * h) if h < 1.1 else -1.   # colonne qui s'affine en dôme
        v = min(v, (1.08 - h) * 1.9); e = max(e, v)
    if e <= -.55: return 0.
    b = tex(n, x * .085, y * .085, z * .085 + .3); w = e * .95 + (b - .62) * 2.1
    if fine: w += (tex(n, x * .34 + .5, y * .34, z * .34) - .5) * .85 + (tex(n, x * 1.1, y * 1.1 + .2, z * 1.1) - .5) * .38
    w *= min(1., (z - .45) / .22)
    return min(1., max(0., w * 1.9))
@nb.njit(fastmath=True, cache=True)
def shade(ox, oy, oz, S, n, C, skyc, sunc):  # rayon depuis l'œil : (couleur, transmittance)
    r = g = b = 0.; T = 1.
    if oz < .003: oz = .003
    t = max(16., .5 / oz); t1 = min(105., 11. / oz)
    mu = ox * S[0] + oy * S[1] + oz * S[2]; h = lambda G: (1 - G * G) / (1 + G * G - 2 * G * mu) ** 1.5
    ph1 = .72 * h(.76) + .28 * h(-.15); ph2 = .6 * h(.40) + .4; dt = .13
    while t < t1 and T > .01:
        x = ox * t; y = oy * t; z = oz * t; d0 = dens(n, C, x, y, z, False)
        if d0 <= 0. : t += .34; continue
        d = dens(n, C, x, y, z, True)
        if d > 0:
            od = 0.; s = .12
            for k in range(7): od += dens(n, C, x + S[0] * s, y + S[1] * s, z + S[2] * s, k < 3) * (s * .75); s *= 1.75
            od *= 4.2; L = ph1 * 1.25 * math.exp(-od) + ph2 * .42 * math.exp(-od * .30) + .10 * math.exp(-od * .08)
            pw = 1 - .75 * math.exp(-d * 5.); up = min(1., max(0., (z - .5) / 6.)); amb = .34 + .85 * up
            a = 1 - math.exp(-d * 6.5 * dt); f = 1 - math.exp(-(t / 85.) ** 1.5)   # brume entre nous et le nuage
            for q in range(3):
                c = sunc[q] * L * pw * .62 + (.042, .044, .150)[q] * amb * 1.15 + (.15, .050, .085)[q] * (1 - up) * .5
                c = c * (1 - f) + skyc[q] * f
                if q == 0: r += T * a * c
                elif q == 1: g += T * a * c
                else: b += T * a * c
            T *= 1 - a
        t += dt * (1 + t * .006)
    return r, g, b, T
def smooth(x, a, b): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def background(D):   # le ciel sans nuages : dégradé du soir, plus chaud côté soleil
    el = np.degrees(np.arcsin(np.clip(D[..., 2], 0, 1))); mu = D @ S; near = np.clip(mu * .5 + .5, 0, 1) ** 3
    stops = np.array([0, 4, 10, 20, 38, 90.]); warm = np.array([(1.28, .43, .21), (1.15, .32, .19), (.66, .20, .22), (.25, .115, .27), (.060, .062, .205), (.010, .020, .085)]); cool = np.array([(.36, .155, .30), (.31, .135, .29), (.20, .10, .25), (.090, .070, .215), (.032, .045, .155), (.008, .017, .075)])
    W, K = (np.stack([np.interp(el, stops, c[:, i]) for i in range(3)], -1) for c in (warm, cool)); c = K + (W - K) * near[..., None]
    halo = np.exp(-np.degrees(np.arccos(np.clip(mu, -1, 1))) / 7.5); return c + halo[..., None] * np.array([1.5, .62, .20])
def tangent(az, el):
    a, e = math.radians(az), math.radians(el); c = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); r = np.array([math.sin(a), -math.cos(a), 0]); return c, r, np.cross(r, c)
PLANET = (72.5, 25.5, 9.2)   # azimut, hauteur, rayon (°)
def planet(D, bg):   # une grande planète pâle à anneau, éclairée par le même soleil, noyée dans le bleu du ciel
    c, r, u = tangent(*PLANET[:2]); R = math.tan(math.radians(PLANET[2])); w = D @ c; ok = w > .3; x = np.where(ok, (D @ r) / np.maximum(w, .3), 9) / R; y = np.where(ok, (D @ u) / np.maximum(w, .3), 9) / R
    q = x * x + y * y; z = np.sqrt(np.clip(1 - q, 0, 1)); disc = 1 - smooth(np.sqrt(q), .992, 1.004)
    lx, ly, lz = .62, -.70, .34; lam = np.clip(x * lx + y * ly + z * lz, 0, 1); ca, sa = math.cos(-.42), math.sin(-.42); v = y * ca - x * sa
    band = .86 + .10 * np.sin(v * 17 + 1.6 * np.sin(x * 2.6 + v * 5)) + .06 * np.sin(v * 43 + 2 * np.sin(x * 5)); lit = lam ** .8 * band
    col = lit[..., None] * np.array([.46, .27, .33]) + (disc * np.clip(1 - z, 0, 1) ** 3)[..., None] * np.array([.05, .06, .13]); out = bg + col * disc[..., None]
    X = x * ca + y * sa; Y = (-x * sa + y * ca) / .17; rr = np.sqrt(X * X + Y * Y); ring = smooth(rr, 1.36, 1.42) * (1 - smooth(rr, 2.18, 2.25)) * (.55 + .45 * np.sin(rr * 41) * np.sin(rr * 13 + 1)) * (1 - .75 * np.exp(-((rr - 1.84) / .035) ** 2))
    front = Y < 0; vis = ring * np.where(front, 1, 1 - disc); sh = np.where(~front & (x * lx + y * ly < 0), .35, 1.)
    return out * (1 - .35 * vis[..., None] * disc[..., None]) + (vis * sh)[..., None] * np.array([.30, .20, .26])
@nb.njit(parallel=True, fastmath=True)
def march(D, bg, S, n, C, out):
    H, W = D.shape[:2]
    for j in nb.prange(H):
        for i in range(W):
            r, g, b, T = shade(D[j, i, 0], D[j, i, 1], D[j, i, 2], S, n, C, bg[j, i], np.array([2.6, 1.05, .42])); out[j, i, 0] = r; out[j, i, 1] = g; out[j, i, 2] = b; out[j, i, 3] = T
def dirs(W, H):
    az = (np.arange(W) + .5) / W * 2 * math.pi; el = ((np.arange(H) + .5) / H) ** 2 * math.pi / 2; A, E = np.meshgrid(az, el); return np.stack([np.cos(A) * np.cos(E), np.sin(A) * np.cos(E), np.sin(E)], -1)
def cirrus(D, bg):   # voiles hauts, étirés, roses côté soleil
    z = np.maximum(D[..., 2], .02); P = D[..., :2] / z[..., None]; a = .55; x = P[..., 0] * math.cos(a) + P[..., 1] * math.sin(a); y = -P[..., 0] * math.sin(a) + P[..., 1] * math.cos(a)
    f = np.vectorize if False else None
    d = fib(NOISE, x.astype(np.float64), y.astype(np.float64)); d = smooth(d, .50, .86) * smooth(D[..., 2], .10, .22) * (1 - .5 * smooth(D[..., 2], .6, .95)); mu = np.clip(D @ S, 0, 1) ** 2.5
    return bg * (1 - .55 * d[..., None]) + d[..., None] * (np.array([.26, .11, .20]) + mu[..., None] * np.array([.95, .34, .17]))
@nb.njit(parallel=True, fastmath=True)
def fib(n, x, y):
    o = np.empty_like(x)
    for j in nb.prange(x.shape[0]):
        for i in range(x.shape[1]):
            u = x[j, i]; v = y[j, i]; w = tex(n, u * .05, v * .05, .1) * .5; o[j, i] = .50 * tex(n, u * .035 + w * .3, v * .16 + w * .5, .7) + .32 * tex(n, u * .09 + w * .4, v * .45 + w, .2) + .18 * tex(n, u * .3, v * 1.4 + w * 2, .5)
    return o
def bake(W):
    H = W // 4; D = dirs(W, H); bg = background(D); haze = bg.copy(); r = np.random.default_rng(3); st = r.random((H, W)); el = D[..., 2]
    s = np.where(st > .99935, (r.random((H, W)) ** 4) * 1.3, 0) * smooth(el, .42, .8); bg = bg + s[..., None]
    bg = planet(D, bg); bg = cirrus(D, bg); out = np.empty((H, W, 4)); march(D, haze, S, NOISE, CL, out); im = out[..., :3] + bg * out[..., 3:]
    ang = np.degrees(np.arccos(np.clip(D @ S, -1, 1))); sun = 1 - smooth(ang, 1.25, 1.42); im += (sun * out[..., 3])[..., None] * np.array([26., 13., 5.5]); return im.astype(np.float32)
def sprite(k, W=1024):   # un cumulus seul, vu de face, avec sa transparence : (couleur prémultipliée, alpha)
    r = np.random.default_rng(40 + k); az = [80, 118, 70, 128][k]; a = math.radians(az); d = 40.; Rv = np.array([math.sin(a), -math.cos(a)]); C = []; wid = [7.5, 8.5, 6.5, 9][k]
    for q in range(11): u = r.uniform(-.62, .62); rad = wid * r.uniform(.22, .42) * (1 - .4 * abs(u)); C.append((d * math.cos(a) + Rv[0] * u * wid, d * math.sin(a) + Rv[1] * u * wid, rad, r.uniform(1.6, 6.4) * (1 - .75 * abs(u))))
    H = W // 2; X = (np.arange(W) + .5) / W - .5; Y = (np.arange(H) + .5) / H * .5; X, Y = np.meshgrid(X, Y); span = wid * 2.5; P = np.stack([d * math.cos(a) + Rv[0] * X * span, d * math.sin(a) + Rv[1] * X * span, .42 + Y * span * .92], -1); D = P / np.linalg.norm(P, axis=-1, keepdims=True)
    out = np.empty((H, W, 4)); march(D, np.zeros((H, W, 3)) + np.array([.55, .22, .24]), S, NOISE, np.array(C), out); o = out.copy(); o[..., 3] = 1 - out[..., 3]
    f = smooth(.5 - np.abs(X), 0, .06) * smooth(.5 - Y, 0, .04) * smooth(Y, .0, .035); return (o * f[..., None]).astype(np.float32)
if __name__ == '__main__' and sys.argv[1] == 'sprites':
    for k in range(4): np.save(f'{sys.argv[2]}/cloud{k}.npy', sprite(k))
elif __name__ == '__main__':
    t = time.time(); im = bake(int(sys.argv[2])); np.save(sys.argv[1], im); print(im.shape, f'{time.time() - t:.0f} s')
    from PIL import Image
    W = im.shape[1]; f = im[:, int(W * 20 / 360):int(W * 180 / 360)][::-1, ::-1]; f = 1 - np.exp(-f * 1.5); Image.fromarray((np.clip(f, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(sys.argv[1] + '.png')
