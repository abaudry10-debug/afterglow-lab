"""All the timing of the prototype, in one place. The 3D render, the overlays and the sound read the same values, so what the node shows is what computed the picture."""
import numpy as np
FPS, END = 30, 7.0; N = int(FPS * END)
def sm(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def key(t, K):
    """smooth curve through (time, value) points, never overshooting"""
    T, V = np.array(K, float).T; d = np.diff(V) / np.diff(T); m = np.r_[0, [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d[:-1], d[1:])], 0]; i = int(np.clip(np.searchsorted(T, t) - 1, 0, len(T) - 2)); h = T[i + 1] - T[i]; s = np.clip((t - T[i]) / h, 0, 1); return float((2 * s ** 3 - 3 * s * s + 1) * V[i] + (s ** 3 - 2 * s * s + s) * h * m[i] + (-2 * s ** 3 + 3 * s * s) * V[i + 1] + (s ** 3 - s * s) * h * m[i + 1])
WAVE = [(0, .0), (.35, .0), (1.2, .10), (2.4, .34), (3.6, .62), (4.7, .88), (5.4, 1.0), (7.0, 1.0)]  # the Wave slider
def wave(t): return key(t, WAVE)
def flow(t): u = np.arange(0, t + 1e-6, 1 / 240); return float(sum(.5 + 6.5 * sm(wave(x), .15, .95) for x in u) / 240)  # metres of water drawn towards the wave
def peel(t): return -7. * float(sm(t, 4.6, 7.4))  # the breaking part moves along the crest, towards the camera
def chop(t): return .45 + .55 * float(sm(wave(t), .1, .8))
def foam(t): return .55 + .45 * float(sm(wave(t), .2, .8))
def force(t): return float(sm(t, 4.5, 5.9))  # splashes on the rocks
def ribs(t, n):
    """how bright each line of the skeleton is: they go out one by one, from the far end, once the water has filled them"""
    k = np.arange(n) / max(n - 1, 1); return 1 - sm(t, 4.55 + .55 * (1 - k), 4.95 + .55 * (1 - k))
CAM = [(0, (13.4, -35.0, 2.2), (7.2, 20, 8.7), 64), (4.6, (12.8, -32.6, 2.5), (5.8, 20, 8.6), 65), (7.0, (12.0, -29.6, 3.1), (4.6, 18, 9.2), 67)]
def camera(t): f = lambda get: key(t, [(k[0], get(k)) for k in CAM]); return tuple(f(lambda k, i=i: k[1][i]) for i in range(3)), tuple(f(lambda k, i=i: k[2][i]) for i in range(3)), f(lambda k: k[3])
TITLE = (0, 2.7); NODE = (.0, 5.35)
