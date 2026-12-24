"""The plan of the cove: where the cliffs run, where the reefs stand, how deep the water is. Metres; the wave travels along +x, the crest runs along y."""
import numpy as np
def spline(P, n, closed=False):
    P = np.asarray(P, float); m = len(P); k = np.linspace(0, m if closed else m - 1, n, endpoint=not closed); i = np.clip(np.floor(k).astype(int), 0, m - (0 if closed else 2)); t = (k - i)[:, None]; g = (lambda j: P[j % m]) if closed else (lambda j: P[np.clip(j, 0, m - 1)])
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
def vnoise(x, y, seed=0):
    """soft noise 0..1"""
    r = np.random.default_rng(seed).random((64, 64)); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); g = lambda a, b: r[a % 64, b % 64]
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v
def fbm(x, y, o=5, seed=0): return sum(vnoise(x * 2 ** k + 9 * k, y * 2 ** k - 5 * k, seed + k) * .5 ** k for k in range(o)) / (2 - .5 ** (o - 1))
def polydist(x, y, P):
    """signed distance to a closed outline (negative inside)"""
    d = np.full(x.shape, 1e9); inside = np.zeros(x.shape, bool); Q = np.roll(P, -1, 0)
    for (ax, ay), (bx, by) in zip(P, Q):
        ex, ey = bx - ax, by - ay; t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * ex, y - ay - t * ey)); c = (ay > y) != (by > y); inside ^= c & (x < ex * (y - ay) / (ey if ey else 1e-9) + ax)
    return np.where(inside, -d, d)
class Plan:
    def __init__(s, p):
        s.coast = spline(p['coast'], 420); far = [(180, s.coast[-1][1] + 60), (180, s.coast[0][1] - 40)]; s.outline = np.r_[s.coast, [(s.coast[-1][0] - 10, s.coast[-1][1] + 60)], far]; s.rocks = p['rocks']; s.box = (-90., 110., -60., 160.)
    def shore(s, x, y):
        """distance to the nearest rock standing out of the water"""
        d = polydist(x, y, s.outline[::3])
        for rx, ry, r, h in s.rocks: d = np.minimum(d, np.hypot(x - rx, y - ry) - r)
        return d
    def floor(s, n=900):
        """image of the sea floor height, n x n over the box"""
        x = np.linspace(s.box[0], s.box[1], n); y = np.linspace(s.box[2], s.box[3], n); X, Y = np.meshgrid(x, y, indexing='ij'); d = s.shore(X, Y); z = -np.interp(d, [-6, 0, 3, 9, 25, 60, 120], [-1.5, .6, 1.6, 3.2, 7., 14., 24.]); return z + (fbm(X * .12, Y * .12, 6, 5) - .5) * np.interp(d, [0, 6, 40], [2.6, 3.4, 5.])
