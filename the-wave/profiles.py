"""The wave is six drawn curves. Each one is a list of control points (x, z) in "wave heights": x = travel direction, z = up.
Same number of points everywhere: point k of one curve becomes point k of the next. Edit a point, the wave changes shape.
Blender draws them as cubic NURBS curves; Geometry Nodes blends them along the crest (see nodes.py)."""
import numpy as np
# where each control point sits when the sea is flat
X0 = np.array([-60, -26, -13, -7.5, -5., -3.6, -2.7, -2.1, -1.65, -1.3, -1.0, -.72, -.46, -.22, .0, .22, .44, .68, .95, 1.3, 1.8, 2.6, 4., 7., 13., 26.])
N = len(X0)
def bump(h, w, lean, off=0.):
    """a swell: height h, half width w, leaning forward"""
    x = X0.copy(); z = h * np.exp(-np.abs((x - off) / w) ** 2.0 * np.where(x > off, 1 + lean * 1.6, 1.)) - h * .16 * np.exp(-((x - off - w * 2.0) / (w * .8)) ** 2)
    return np.c_[x + lean * .55 * np.maximum(z, 0) ** 1.5, z]
CALM = np.c_[X0, 0 * X0]
SWELL = bump(.22, 1.9, .0)
RISE = bump(.58, 1.35, .35, -.1)
def hand(rows, k0):
    """hand-drawn part, points k0.. ; the rest stays on the flat sea"""
    P = CALM.copy(); rows = np.array(rows, float); P[k0:k0 + len(rows)] = rows; return P
STEEP = hand([(-7.5, .00), (-5., .03), (-3.5, .12), (-2.5, .27), (-1.8, .45), (-1.25, .64), (-.82, .80), (-.48, .92), (-.2, .985), (.02, .985), (.17, .90), (.24, .76), (.27, .60), (.31, .43), (.40, .26), (.62, .10), (1.05, -.02), (1.8, -.05), (3., -.03), (5., 0), (8., 0)], 3)
PITCH = hand([(-7.5, .00), (-5., .03), (-3.5, .11), (-2.5, .26), (-1.8, .46), (-1.25, .68), (-.82, .86), (-.44, .99), (-.08, 1.05), (.24, 1.03), (.46, .95), (.50, .84), (.36, .80), (.16, .74), (.05, .56), (.08, .34), (.30, .12), (.80, -.04), (1.6, -.07), (2.9, -.03), (5., 0)], 3)
BARREL = hand([(-7.5, .00), (-5., .02), (-3.5, .09), (-2.5, .23), (-1.8, .43), (-1.25, .66), (-.80, .86), (-.36, 1.00), (.10, 1.06), (.58, .98), (.96, .74), (1.12, .42), (.98, .50), (.72, .74), (.34, .85), (-.10, .72), (-.24, .42), (-.02, .12), (.55, -.07), (1.6, -.08), (3.2, -.02)], 3)
STAGES = [CALM, SWELL, RISE, STEEP, PITCH, BARREL]
NAMES = ['calm', 'swell', 'rise', 'steep', 'pitch', 'barrel']
P = np.array(STAGES)  # stage, point, (x, z)
def basis(t): return np.stack([(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3], -1) / 6
def cr(t): return np.stack([-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3], -1)
def curve(u, stage):
    """point of the profile: u in 0..N-1 (control point number), stage in 0..5 (any real number between two curves)"""
    u, stage = np.broadcast_arrays(np.asarray(u, float), np.asarray(stage, float)); k = np.clip(np.floor(u).astype(int), 0, N - 2); w = basis(u - k); s = np.clip(np.floor(stage).astype(int), 0, len(P) - 2); v = cr(stage - s); out = 0
    for a in range(4):
        for b in range(4): out = out + (v[..., a] * w[..., b])[..., None] * P[np.clip(s + a - 1, 0, len(P) - 1), np.clip(k + b - 1, 0, N - 1)]
    return out
if __name__ == '__main__':
    import cv2, sys; W = np.full((1500, 1100, 3), 255, np.uint8); u = np.linspace(4, 21, 900); q = 0
    for s in np.arange(0, 5.01, .5):
        c = curve(u, s); X = 550 + c[:, 0] * 190; Y = 130 + q * 125 - c[:, 1] * 110; cv2.polylines(W, [np.c_[X, Y].astype(np.int32)], False, (150, 90, 0), 2, cv2.LINE_AA); q += 1
        cv2.putText(W, f'{s}', (10, int(130 + (q - 1) * 125)), 0, .6, (0, 0, 0))
    cv2.imwrite(sys.argv[1], W)
