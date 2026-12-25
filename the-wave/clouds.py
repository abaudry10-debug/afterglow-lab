"""Clouds: a real volume (noise with cauliflower erosion) marched once in the cloud, saved as a picture of the sky dome. Not needed on the render machine: cache/ holds the result.
python clouds.py A  ->  cache/sky-A.npz (premultiplied colour + opacity, azimuth and elevation box)"""
import sys, os, math, json, time
import numpy as np, numba as nb
from numba import prange
def worley(n, c, seed):
    """tileable 1 - distance to the nearest of c^3 points, on n^3"""
    r = np.random.default_rng(seed).random((c, c, c, 3)); g = (np.arange(n) + .5) / n * c; out = np.zeros((n, n, n), np.float32); _w(out, r, g.astype(np.float64), c); return 1 - np.clip(out, 0, 1)
@nb.njit(parallel=True, cache=True)
def _w(out, r, g, c):
    n = len(g)
    for i in prange(n):
        for j in range(n):
            for k in range(n):
                a, b, d = int(g[i]), int(g[j]), int(g[k]); m = 9.
                for x in range(-1, 2):
                    for y in range(-1, 2):
                        for z in range(-1, 2):
                            q = r[(a + x) % c, (b + y) % c, (d + z) % c]; e = (a + x + q[0] - g[i]) ** 2 + (b + y + q[1] - g[j]) ** 2 + (d + z + q[2] - g[k]) ** 2
                            if e < m: m = e
                out[i, j, k] = math.sqrt(m)
def perlin(n, c, seed):
    from scipy.ndimage import zoom
    r = np.random.default_rng(seed).normal(size=(c, c, c)); return zoom(np.pad(r, 3, 'wrap'), n / c, order=3, mode='grid-wrap', grid_mode=True)[tuple([slice(int(3 * n / c), int(3 * n / c) + n)] * 3)].astype(np.float32)
@nb.njit(cache=True)
def tri(T, x, y, z):
    n = T.shape[0]; x = x % 1. * n; y = y % 1. * n; z = z % 1. * n; i, j, k = int(x), int(y), int(z); u, v, w = x - i, y - j, z - k; i %= n; j %= n; k %= n; a, b, c = (i + 1) % n, (j + 1) % n, (k + 1) % n
    return ((T[i, j, k] * (1 - u) + T[a, j, k] * u) * (1 - v) + (T[i, b, k] * (1 - u) + T[a, b, k] * u) * v) * (1 - w) + ((T[i, j, c] * (1 - u) + T[a, j, c] * u) * (1 - v) + (T[i, b, c] * (1 - u) + T[a, b, c] * u) * v) * w
@nb.njit(cache=True)
def dens(B, D, x, y, z, q):
    base, top, cover, scale, tower, stretch, fine, sx, sy = q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]; h = (z - base) / (top - base)
    if h <= 0 or h >= 1: return 0.
    X, Y = (x + sx) / scale, (y + sy) / (scale * stretch); w = tri(B, X * .21, Y * .21, .37); c = tri(B, X, Y, z / scale * .8 + .1) * .62 + w * .55
    prof = min(1., h * 9.) * (1 - h ** 1.6) ** tower; v = c - (1 - cover) - (1 - prof) * .62
    if v <= 0: return 0.
    e = tri(D, X * 2.3, Y * 2.3, z / scale * 2.3) * .7 + tri(D, X * 7.1, Y * 7.1, z / scale * 7.1) * .3; v -= (1 - e) * fine * (1 - v)
    return min(max(v, 0.) * 5., 1.)
@nb.njit(parallel=True, cache=True)
def march(B, D, az, el, sun, sc, amb_t, amb_b, haze, q, ext, steps, far):
    H, W = len(el), len(az); out = np.zeros((H, W, 4), np.float32); base, top = q[0], q[1]
    for i in prange(H):
        for j in range(W):
            ce = math.cos(el[i]); dx, dy, dz = math.sin(az[j]) * ce, math.cos(az[j]) * ce, max(math.sin(el[i]), 1e-3); R = 6.36e6; f = lambda h: -R * dz + math.sqrt(R * R * dz * dz + 2 * R * h + h * h); a, b = f(base), min(f(top), far); T = 1.; r = g = bl = 0.
            if a >= far: continue
            cs = dx * sun[0] + dy * sun[1] + dz * sun[2]; g1, g2 = .75, -.2; ph = .72 * (1 - g1 * g1) / (1 + g1 * g1 - 2 * g1 * cs) ** 1.5 + .28 * (1 - g2 * g2) / (1 + g2 * g2 - 2 * g2 * cs) ** 1.5; st = (b - a) / steps; t = a + st * ((i * 7 + j * 13) % 17) / 17.; wd = 0.; tw = 0.
            while t < b and T > .01:
                x, y = dx * t, dy * t; z = dz * t + (x * x + y * y) / (2 * R); d = dens(B, D, x, y, z, q)
                if d > 0:
                    L = 0.; s = 60.; u = 0.
                    for _ in range(7): u += s; L += dens(B, D, x + sun[0] * u, y + sun[1] * u, z + max(sun[2], .12) * u, q) * s; s *= 1.6
                    L *= ext; e = math.exp(-L) * ph + .55 * math.exp(-L * .22) * (.35 + .65 * ph) * .6 + .10 * math.exp(-L * .05); pw = 1 - .6 * math.exp(-d * st * ext * 2.2); h = (z - base) / (top - base); k = math.exp(-d * ext * st); w = T * (1 - k)
                    r += w * (sc[0] * e * pw + amb_b[0] + (amb_t[0] - amb_b[0]) * h); g += w * (sc[1] * e * pw + amb_b[1] + (amb_t[1] - amb_b[1]) * h); bl += w * (sc[2] * e * pw + amb_b[2] + (amb_t[2] - amb_b[2]) * h); wd += w * t; tw += w; T *= k
                t += st
            if tw > 0: d = wd / tw; f_ = 1 - math.exp(-d / haze[3]); A = 1 - T; r += (haze[0] * A - r) * f_; g += (haze[1] * A - g) * f_; bl += (haze[2] * A - bl) * f_; out[i, j] = (r, g, bl, A)
    return out
def pack(I): return np.round(np.sqrt(np.clip(I / 8, 0, 1)) * 1023).astype(np.uint16)  # 10 bits per channel are enough
def make(c, sun, out, w=1800):
    n = 96; os.makedirs(os.path.dirname(out), exist_ok=True); t = time.time(); P = perlin(n, 4, c['seed']) * .5 + perlin(n, 9, c['seed'] + 1) * .25 + perlin(n, 20, c['seed'] + 2) * .12; P = (P - P.min()) / (P.max() - P.min()); Wf = worley(n, 6, 3) * .55 + worley(n, 13, 4) * .3 + worley(n, 27, 5) * .15; B = (P * .55 + (Wf - Wf.min()) / (Wf.max() - Wf.min()) * .45).astype(np.float32); D = worley(n, 5, 7) * .6 + worley(n, 11, 8) * .28 + worley(n, 23, 9) * .12; D = ((D - D.min()) / (D.max() - D.min())).astype(np.float32)
    a0, a1, e0, e1 = [math.radians(v) for v in c['view']]; h = int(w * (e1 - e0) / (a1 - a0)); q = np.array([c['base'], c['top'], c['cover'], c['scale'], c['tower'], c['stretch'], c['fine'], *c['shift']], float); f = lambda k: np.array(c[k], float)
    I = march(B, D, np.linspace(a0, a1, w), np.linspace(e0, e1, h), np.asarray(sun, float), f('sun'), f('light_top'), f('light_base'), f('haze'), q, c['thick'], c.get('steps', 110), c.get('far', 90000.)); np.savez_compressed(out, img=pack(I), view=np.array([a0, a1, e0, e1])); print('sky', I.shape, round(time.time() - t, 1), 's'); return I
if __name__ == '__main__':
    from scene import params, direction
    p = params(sys.argv[1]); s = direction(p['light']['sun_azimuth'], p['light']['sun_height']); I = make(p['clouds'], s, f'{os.path.dirname(os.path.abspath(__file__))}/cache/sky-{sys.argv[1]}.npz', int(sys.argv[2]) if len(sys.argv) > 2 else 1800)
    import cv2; bg = np.array([.30, .42, .62]) * 1.; J = I[..., :3] + (1 - I[..., 3:]) * bg; J = J / (1 + J * .6); cv2.imwrite('/tmp/w/sky.png', (np.clip(J[::-1, :, ::-1], 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
