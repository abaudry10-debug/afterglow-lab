"""The film: 3D pictures + Blender's own view + real nodes + texts.   python edit.py PICTURES VIEWS OUTPUT [step] [part/parts] [first-last]
PICTURES: render.py (0123.png); VIEWS: tools_ui/view.py (0123.npy). step=3: only one 3D picture in three exists, it is held.
Drawn here, not in Blender: the texts, the links from a node to the picture, the line of light between the two pictures, the frame around a setting."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
import film as PL, overlay as O, grade as G
from compose import stroke
sm = PL.sm; TR = json.load(open(f'{HERE}/captures/track-film.json'))['frames']; GREEN, YELLOW, GOLD, WIRE = (.0, .84, .64), (.80, .80, .16), (1., .72, .22), (.10, .10, .10)
SLOPE = -.20; Y0 = 960
def tips():
    """where the link touches the wave: the front of the crest, smoothed over time"""
    q = [np.array(k['line']) for k in TR]; p = np.array([max(k[k[:, 1] < k[:, 1].min() + .22 * np.ptp(k[:, 1])], key=lambda v: v[0]) for k in q]); n = 9; g = np.exp(-np.linspace(-2, 2, 2 * n + 1) ** 2 / 2); g /= g.sum(); return np.stack([np.convolve(np.pad(p[:, i], n, mode='wrap'), g, 'valid') for i in (0, 1)], 1)
TIP = tips()
from track import project
def bezier(a, b, back=True, n=80):
    a, b = np.array(a, float), np.array(b, float); d = 150 + .45 * np.hypot(*(a - b)) if back else 60 + .5 * abs(b[0] - a[0]); t = np.linspace(0, 1, n)[:, None]; c = b + [d, -10] if back else b - [d, 0]; return a * (1 - t) ** 3 + 3 * (a + [d, 0]) * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + b * t ** 3
XX, YY = np.meshgrid(np.arange(1080, dtype=np.float32), np.arange(1920, dtype=np.float32)); EDGE = XX - (YY - Y0) * SLOPE  # distance along x to a slanted line
def split(x, V, t):
    """Blender's view on one side of a slanted line of light, the final picture on the other"""
    c = PL.view(t)
    if c <= 0: return x
    if c >= 1: return V
    left = not 5. < t < 7.; d = EDGE - PL.edge(t); m = np.clip(d + .5, 0, 1)[..., None]; x = V * (1 - m) + x * m if left else x * (1 - m) + V * m
    a = np.abs(d); x += (np.exp(-(a / 26) ** 2) * .38)[..., None] * np.array([.35, .85, 1.], np.float32); return x + (np.clip(3.2 - a, 0, 1)[..., None]) * (1 - np.clip(x, 0, 1))
def fade(t, a, b, d=.22): return float((sm(t, a, a + d) if a > 0 else 1) * ((1 - sm(t, b - d, b)) if b < PL.END else 1))
TREE = ('wave', 'chop', 'foam')  # three settings of the same node: it stays in place when the setting shown changes
JOIN = {q[1] for p, q in zip(PL.NODES, PL.NODES[1:]) if p[0] in TREE and q[0] in TREE and p[2] == q[1]}
SHADE = (np.clip(1.25 - YY / 560, 0, 1) ** .8 * np.clip(1.25 - .55 * XX / 1080, 0, 1))[..., None] * np.array([.60, .42, .22], np.float32)  # a deeper blue sky behind the words
ANCHOR = {'relief': (22, 46, 13), 'chop': (13.8, -12, .1)}
def node(x, name, t, a, b, val, f):
    o = fade(t, 0 if a in JOIN else a, 99 if b in JOIN else b) if a <= t < b else 0.
    if o < .01: return
    v = val(t); sky = name == 'sun'; k = 1.08; u = (v + 4) / 26 if sky else v; keep = 505 if sky else None; h, w = (keep or O.nodes(name).shape[1]) * k, O.nodes(name).shape[2] * k; cx = 60 + w / 2 - 18; cy = 1552 + 34 * sky - h / 2 + (1 - (sm(t, a, a + .25) if a > 0 and a not in JOIN else 1)) * 26; top, left = cy - h / 2, cx - w / 2; sock = (left + (786 - 272) * k, top + 118 * k)
    grow = float(sm(t, a + .1, a + .55)) if a > 0 else float(sm(t, 1.45, 2.1))
    if name in ('wave', 'foam'): end, back = TIP[f], True; grow = grow if name == 'foam' else float(sm(t, 10.3, 10.9)) if 5 < t < 20 else float(sm(t, 1.5, 2.1) * (t < 5)) if t < 5 else float(t < 24.3); grow = 0. if name == 'wave' and PL.wave(t) < .045 else grow
    elif sky: end, back = np.array([745., 372.]), True
    else: end, back = project(np.array([ANCHOR[name]], float), *PL.camera(t))[0], False
    if grow > .02:
        L = bezier(sock, end, back); n = max(3, int(80 * grow)); c = YELLOW if sky else GREEN; stroke(x, L[:n], (.04, .10, .10), 11, o * .55); stroke(x, L[:n], c, 6, o, .35)
        if n == 80: cv2.circle(x, tuple(int(q) for q in end), 11, tuple(np.array(c) * o + x[int(np.clip(end[1], 0, 1919)), int(np.clip(end[0], 0, 1079))] * (1 - o)), -1, cv2.LINE_AA)
    O.node(x, u, cx, cy, k, o, name, keep)
    if sky: y0, y1, x0, x1 = top + 311 * k, top + 367 * k, left + 51 * k, left + 485 * k; stroke(x, [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)], GOLD, 6, o, .4)  # the setting that moves
def profile(x, t, f):
    """the live profile of the wave and its real control points"""
    q = TR[f]; live = float(sm(t, 10.25, 10.8) * (1 - sm(t, 15.3, 15.9))) + float(sm(t, 1.6, 2.1) * (1 - sm(t, 2.9, 3.4)))
    if live < .01: return
    stroke(x, q['line'], (1, 1, 1), 4, live * .95, .5)
    for px, py in q['points']:
        if -20 < px < 1100 and 0 < py < 1920: s = 7; stroke(x, [(px - s, py - s), (px + s, py - s), (px + s, py + s), (px - s, py + s), (px - s, py - s)], WIRE, 5, live * .8); cv2.rectangle(x, (int(px - s + 1), int(py - s + 1)), (int(px + s - 1), int(py + s - 1)), tuple(np.array((1., .62, .10)) * live + x[int(np.clip(py, 0, 1919)), int(np.clip(px, 0, 1079))] * (1 - live)), -1, cv2.LINE_AA)
def lit(t): a, b = PL.WORDS_ON; return float(sm(t, a, a + .2) * (1 - sm(t, b - .4, b)))
def words(x, t):
    """the request, line by line; the line being built is gold, the finished ones stay white"""
    a, o = PL.WORDS_ON[0], lit(t)
    if o < .01: return
    W = PL.WORDS
    for i, (s, on) in enumerate(W):
        q = float(sm(t, a + .10 * i, a + .10 * i + .2)); nxt = W[i + 1][1] if i + 1 < len(W) else 99; act = float(sm(t, on, on + .15) * (1 - sm(t, nxt, nxt + .3))); done = float(sm(t, nxt, nxt + .3)); col = tuple(int(255 * v) for v in np.array([1, 1, 1]) * (1 - act) + np.array([1., .80, .34]) * act); I, m = O.label(s, 66, 'Black', tuple(int(round(c / 16) * 16) if c < 250 else 255 for c in col), .6); O.paste(x, I, 64 - m, 196 + 78 * i - m, o * q * (.42 + .58 * max(act, done)))
def frame(im, V, f):
    t = f / PL.FPS; x = np.ascontiguousarray(G.grade(G.punch(im, float(sm(PL.sun(t), 1.5, 14.))), seed=f)[..., ::-1]).astype(np.float32) if im is not None else None
    if x is not None and lit(t) > 0: x *= 1 - lit(t) * float(sm(PL.sun(t), -1, 9)) * SHADE
    if PL.view(t) > 0: v = np.roll(V, -7, 0); v[-7:] = v[-8]; x = split(x, v[..., ::-1].astype(np.float32) / 255, t)
    x = np.ascontiguousarray(x); profile(x, t, f)
    for name, a, b, val in PL.NODES: node(x, name, t, a, b, val, f)
    words(x, t); o = float(1 - sm(t, PL.TITLE[1] - .3, PL.TITLE[1])) if t < 5 else float(sm(t, 24.55, 24.95))
    if o > .01: O.title(x, ['Watch the sea', 'fill these lines.'], 210, 104, o)
    return x
def main():
    src, views, out = sys.argv[1:4]; step = int(sys.argv[4]) if len(sys.argv) > 4 else 1; a, b = map(int, (sys.argv[5] if len(sys.argv) > 5 else '0/1').split('/')); r0, r1 = map(int, sys.argv[6].split('-')) if len(sys.argv) > 6 else (0, PL.N - 1); os.makedirs(out, exist_ok=True)
    for f in range(r0, r1 + 1)[a::b]:
        t = f / PL.FPS; im = V = None
        if PL.view(t) < 1:
            g = f
            while g > f - step - 8 and not os.path.exists(f'{src}/{g:04d}.png'): g -= 1
            if not os.path.exists(f'{src}/{g:04d}.png'): print('image manquante', f); continue
            im = cv2.imread(f'{src}/{g:04d}.png').astype(np.float32) / 255
            if im.shape[0] != 1920: im = np.clip(cv2.resize(im, (1080, 1920), interpolation=cv2.INTER_CUBIC), 0, 1)
        if PL.view(t) > 0:
            if not os.path.exists(f'{views}/{f:04d}.npy'): print('vue manquante', f); continue
            V = np.load(f'{views}/{f:04d}.npy')
        cv2.imwrite(f'{out}/{f:04d}.jpg', (np.clip(frame(im, V, f), 0, 1)[..., ::-1] * 255).round().astype(np.uint8), [1, 95])
if __name__ == '__main__': main()
