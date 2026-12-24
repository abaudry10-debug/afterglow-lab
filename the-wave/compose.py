"""Lays the overlays over the 3D pictures.  python compose.py PICTURES OUTPUT [step] [part/parts]   step=3: only one 3D picture in three was computed, it is held"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
import plan as PL, overlay as O, grade as G
sm = PL.sm; TR = json.load(open(f'{HERE}/captures/track.json'))['frames']; GREEN, GOLD = (.0, .84, .64), (1., .74, .30)
def stroke(img, pts, col, width, op=1., glow=0.):
    """smooth line drawn at 4x precision on its own small box"""
    P = np.asarray(pts, float); m = int(width * 3 + 8); x0, y0 = np.floor(np.maximum(P.min(0) - m, 0)).astype(int); x1, y1 = np.ceil(np.minimum(P.max(0) + m, [img.shape[1], img.shape[0]])).astype(int)
    if x1 - x0 < 2 or y1 - y0 < 2: return
    a = np.zeros((y1 - y0, x1 - x0), np.uint8); q = np.round((P - [x0, y0]) * 16).astype(np.int32); cv2.polylines(a, [q], False, 255, max(1, int(round(width))), cv2.LINE_AA, 4); a = a.astype(np.float32) / 255 * op; box = img[y0:y1, x0:x1]
    if glow: s = cv2.GaussianBlur(a, (0, 0), width * 1.6) * glow; box *= 1 - s[..., None] * .5; box += s[..., None] * np.array(col) * .6
    box *= 1 - a[..., None]; box += a[..., None] * np.array(col)
def bezier(a, b, n=80):
    """a link the way Blender draws them: it leaves the socket to the right, and comes back to the wave from the right"""
    a, b = np.array(a, float), np.array(b, float); d = 150 + .45 * np.hypot(*(a - b)); t = np.linspace(0, 1, n)[:, None]; return a * (1 - t) ** 3 + 3 * (a + [d, 0]) * t * (1 - t) ** 2 + 3 * (b + [d, -10]) * t * t * (1 - t) + b * t ** 3
def tips():
    """where the link touches the wave in every picture: the front of the crest, smoothed over time"""
    q = [np.array(k['line']) for k in TR]; p = np.array([max(k[k[:, 1] < k[:, 1].min() + .22 * np.ptp(k[:, 1])], key=lambda v: v[0]) for k in q]); n = 9; g = np.exp(-np.linspace(-2, 2, 2 * n + 1) ** 2 / 2); g /= g.sum(); return np.stack([np.convolve(np.pad(p[:, i], n, mode='edge'), g, 'valid') for i in (0, 1)], 1)
TIP = tips()
def frame(im, f):
    t = f / PL.FPS; x = np.ascontiguousarray(G.grade(im, seed=f)[..., ::-1]); q = TR[f]; w = PL.wave(t); on = float(sm(t, .0, .01) * (1 - sm(t, 5.05, 5.4)))
    live = float(sm(t, 1.5, 2.1) * (1 - sm(t, 4.5, 5.0)))
    if live > .01:  # the live profile of the wave and its real control points
        stroke(x, q['line'], (1, 1, 1), 4, live * .95, .5)
        for px, py in q['points']:
            if -20 < px < 1100 and 0 < py < 1920: s = 7; stroke(x, [(px - s, py - s), (px + s, py - s), (px + s, py + s), (px - s, py + s), (px - s, py - s)], (.10, .10, .10), 5, live * .8); cv2.rectangle(x, (int(px - s + 1), int(py - s + 1)), (int(px + s - 1), int(py + s - 1)), tuple(np.array((1., .62, .10)) * live + x[int(np.clip(py, 0, 1919)), int(np.clip(px, 0, 1079))] * (1 - live)), -1, cv2.LINE_AA)
    if on > .01:
        cx, cy, k = 372, 1420, 1.08; h, wd = O.nodes().shape[1] * k, O.nodes().shape[2] * k; sock = (cx - wd / 2 + (786 - 272) * k, cy - h / 2 + (955 - 836) * k)  # the green socket, on the right of the node
        L = bezier(sock, TIP[f]); n = max(2, int(80 * sm(t, 1.45, 2.1))); 
        if n > 2: stroke(x, L[:n], (.04, .10, .10), 11, on * .55); stroke(x, L[:n], GREEN, 6, on, .35)
        cv2.circle(x, tuple(int(v) for v in TIP[f]), 11, GREEN, -1, cv2.LINE_AA) if n == 80 and on > .5 else None; O.node(x, w, cx, cy, k, on)
    o = float(1 - sm(t, PL.TITLE[1] - .3, PL.TITLE[1]))
    if o > .01: O.title(x, ['Watch the sea', 'fill these lines.'], 210, 104, o)
    return x
def main():
    src, out = sys.argv[1:3]; step = int(sys.argv[3]) if len(sys.argv) > 3 else 1; a, b = map(int, (sys.argv[4] if len(sys.argv) > 4 else '0/1').split('/')); os.makedirs(out, exist_ok=True)
    for f in range(PL.N)[a::b]:
        p = f'{src}/{f // step * step:04d}.png'
        if not os.path.exists(p): continue
        im = cv2.imread(p).astype(np.float32) / 255
        if im.shape[0] != 1920: im = np.clip(cv2.resize(im, (1080, 1920), interpolation=cv2.INTER_CUBIC), 0, 1)
        cv2.imwrite(f'{out}/{f:04d}.jpg', (np.clip(frame(im, f), 0, 1)[..., ::-1] * 255).round().astype(np.uint8), [1, 95])
if __name__ == '__main__': main()
