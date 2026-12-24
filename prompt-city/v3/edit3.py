# Montage de la version intégrée : la ville reste à l'écran, la technique vient se poser dessus.   python3 edit3.py RUSHES SORTIE.mp4 --style a|b|c [--son mix.wav] [--stills t,t] [--images DOSSIER] [t0 t1]
#   a : studio intégré (vraies fenêtres en incrustation) ; b : cause et effet (vrais nœuds détourés, reliés aux immeubles) ; c : la version retenue
# RUSHES : hook/ wave/ reveal/ finale/ (v2), system/ (v3 ; à défaut system_lo/), build/ (éditeur de texte de Blender, v2), noeuds/ (film3.py), session/ (vraie session de Claude Code, replay3.cjs)
import sys, os, json, math, subprocess, glob, bisect
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v2')]
from multiprocessing import Pool
import numpy as np, cv2
import edit as E, flow
from edit import grade, frame, stamp, words, T_, F, ramp, lerp, out3, sm
from flow import project, cam, params
W, HH, FPS, DUR = 1080, 1920, 30, 27.0; MED, SEMI = F + 'InterDisplay-Medium.otf', F + 'InterDisplay-SemiBold.otf'; CY = (1., .80, .36); WHITE = (1, 1, 1); IDEA, SYS, WAVE = 3.5, flow.A, flow.B
CNT = {int(k): v for k, v in json.load(open(f'{H}/compte.json')).items()}; BLD = json.load(open(f'{H}/reperes.json'))['immeubles']
import world_facts as WF
def seg(t): return 'hook' if t < IDEA else 'claude' if t < SYS else 'system' if t < WAVE else E.seg(t)
ISLES = None
def isles(root):   # les huit autres îles sont dans l'accroche, pas encore dans le nouveau plan : elles se fondent dans la brume en 0,4 s au lieu de disparaître d'un coup
    global ISLES
    if ISLES is None:
        a, b = [frame(root, d, 0).astype(np.float32) for d in ('hook', SYSDIR)]; d = a - b; m = cv2.dilate((cv2.GaussianBlur(np.abs(d).max(axis=2), (0, 0), 3) > 9).astype(np.float32), np.ones((9, 9))); m[1240:] = 0; ISLES = d * cv2.GaussianBlur(m, (0, 0), 4)[..., None]
    return ISLES
def base(root, t):   # l'image de la ville, plein cadre, toujours
    n = seg(t)
    if n == 'claude': k = round((t - IDEA) * FPS); i = 104 - k if k <= 44 else 60 - 2 * (k - 44); raw = frame(root, 'hook', E.src('hook', max(0, i) / FPS))   # l'accroche à l'envers : la ville rentre dans le sol
    elif n == 'system':
        raw = frame(root, SYSDIR, t - SYS)
        if t < SYS + .4 and SYSDIR == 'system': raw = np.clip(raw + isles(root) * (1 - sm((t - SYS) / .4)), 0, 255).astype(np.uint8)
    else: raw = frame(root, n, E.src(n, t))
    if raw.shape[:2] != (HH, W): raw = cv2.resize(raw, (W, HH), interpolation=cv2.INTER_CUBIC)
    return grade(raw)
SYSDIR = 'system'
# ── graphisme de montage : traits lumineux, points, cadres (jamais présentés comme une interface) ──
def glow(im, m, op=1., col=CY, core=1., k=1.):   # m : masque uint8 plein cadre
    ys, xs = np.nonzero(cv2.resize(m, (W // 8, HH // 8), interpolation=cv2.INTER_AREA))
    if not len(ys) or op <= 0: return
    y0, y1, x0, x1 = max(0, ys.min() * 8 - 56), min(HH, ys.max() * 8 + 64), max(0, xs.min() * 8 - 56), min(W, xs.max() * 8 + 64); q = m[y0:y1, x0:x1].astype(np.float32) / 255; s = cv2.resize(q, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    g = cv2.resize(cv2.GaussianBlur(s, (0, 0), 3) * .85 + cv2.GaussianBlur(s, (0, 0), 10) * .9, (x1 - x0, y1 - y0), interpolation=cv2.INTER_LINEAR)[..., None] * op * k; r = im[y0:y1, x0:x1]; c = np.array(col, np.float32); r[:] = 1 - (1 - r) * (1 - np.clip(g * c, 0, 1)); q = (q * op * core)[..., None]; r[:] = r * (1 - q) + (c * .35 + .65) * q
def poly(m, P, w=3, v=255): cv2.polylines(m, [np.round(np.array(P, np.float64) * 16).astype(np.int32)], False, int(v), w, cv2.LINE_AA, 4)
def dot(m, x, y, r, v=255): cv2.circle(m, (round(x * 16), round(y * 16)), round(r * 16), int(v), -1, cv2.LINE_AA, 4)
def bez(a, b, c, d, n=48): u = np.linspace(0, 1, n)[:, None]; a, b, c, d = map(np.array, (a, b, c, d)); return (1-u)**3 * a + 3*(1-u)**2*u * b + 3*(1-u)*u*u * c + u**3 * d
def part(P, a, b):   # morceau d'une courbe, de a à b (0-1), en longueur
    P = np.asarray(P, float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s = np.linspace(a, b, max(2, int(len(P) * (b - a)) + 2)) * L[-1]; return np.c_[np.interp(s, L, P[:, 0]), np.interp(s, L, P[:, 1])]
def cable(im, P, t, t0, t1, op=1., w=4):   # le trait se tire de la prise vers la ville, puis une impulsion y circule
    k = out3((t - t0) / .28); o = op * (1 - ramp(t, t1 - .25, t1))
    if k <= 0 or o <= 0: return
    m = np.zeros((HH, W), np.uint8); poly(m, part(P, 0, k), w); dot(m, *P[0], 8); k >= 1 and dot(m, *P[-1], 7); glow(im, m, o * .95); m[:] = 0; u = ((t - t0) * 1.15) % 1.
    if k >= 1: poly(m, part(P, max(0, u - .10), u), w + 3); glow(im, m, o, WHITE, k=.8)
def bracket(im, x0, y0, x1, y1, op, l=26, w=3):   # cadre de sélection : quatre coins
    m = np.zeros((HH, W), np.uint8)
    for x, sx in ((x0, 1), (x1, -1)):
        for y, sy in ((y0, 1), (y1, -1)): poly(m, [(x + sx * l, y), (x, y), (x, y + sy * l)], w)
    glow(im, m, op, k=.7)
def left(im, tx, p, s, x, y, op, tr=0., col=WHITE, sh=.6, sc=1.):
    A = T_(tx, p, s, tr); stamp(im, A, x + (A[0].shape[1] - 120) / 2, y, op, col, shadow=sh, scale=sc)
# ── vraies captures ──
def arrow_():
    sys.path.insert(0, os.path.join(H, '..')); from film import arrow; a = np.asarray(arrow(62), np.float32) / 255; return a[..., 2::-1] * a[..., 3:], a[..., 3]
ARW = None
def pointer(im, x, y, op=1.):
    global ARW
    if ARW is None: ARW = arrow_()
    c, a = ARW; h, w = a.shape; x, y = round(x) - 11, round(y) - 11; X0, Y0, X1, Y1 = max(0, x), max(0, y), min(W, x + w), min(HH, y + h)
    if X1 > X0 and Y1 > Y0 and op > 0: A = a[Y0 - y:Y1 - y, X0 - x:X1 - x, None] * op; im[Y0:Y1, X0:X1] = im[Y0:Y1, X0:X1] * (1 - A) + c[Y0 - y:Y1 - y, X0 - x:X1 - x] * op
MOUSE = None
def mouse(root, k):
    global MOUSE
    if MOUSE is None: MOUSE = json.load(open(f'{root}/noeuds/souris.json'))
    return MOUSE.get(k)
def seen(t):   # la souris s'efface entre deux gestes, quand elle rejoint le réglage suivant
    return min([1.] + [max(1 - ramp(t, a, a + .12), ramp(t, b - .12, b)) for a, b in ((8.3, 8.95), (10.7, 10.95), (12.76, 13.15), (14.9, 15.1))])
YC = 1113.   # milieu de l'éditeur de nœuds dans la fenêtre filmée
CUT = [dict(c=(-520, 0, 510), s=1.0, at=(-760, 140, 32, 205), box=(-764, 30, -276, 146), fade=26), dict(c=(-660, 0, 430), s=.92, at=(-760, 140, 46, 205), box=(-764, -124, -556, 146), fade=10), dict(c=(-760, -600, 430), s=.78, at=(-880, -480, 46, 205), box=(-884, -800, -636, -474), fade=6),
       dict(c=(-960, 40, 430), s=.92, at=(-1060, 140, 46, 205), box=(-1064, -56, -856, 146), fade=10), dict(c=(-450, 20, 330), s=.86, at=(-520, 60, 46, 205), box=(-524, -40, -376, 66), fade=8)]
RECT = {1: (288, 760, 793, 1414), 2: (237, 811, 842, 1613), 3: (288, 860, 792, 1341), 4: (309, 981, 770, 1233)}   # le contour blanc du nœud dans la capture
def cutout(i, q):   # ne garde que le nœud et ses prises : les câbles qui passent derrière sont retirés
    x0, y0, x1, y1 = RECT[i]; m = np.zeros(q.shape[:2], np.float32); m[y0:y1 + 1, x0:x1 + 1] = 1
    for c, a, b in ((x0 + 7, x0 - 13, x0), (x1 - 7, x1 + 1, x1 + 14)):
        v = q[y0 + 60:y1 - 8, c, :3]; d = np.abs(v - np.median(v, axis=0)).max(axis=1) > .08; r = cv2.dilate(d.astype(np.uint8)[:, None], np.ones((5, 1)))[:, 0]; m[y0 + 60:y1 - 8, a:b] = r[:, None]
    return cv2.GaussianBlur(m, (0, 0), .6)
def n2s(i, x, y):   # unités de l'éditeur -> pixels de l'image du clip
    c = CUT[i]; k = 1080 / c['c'][2] * c['s']; ax, ay, X, Y = c['at']; return X + (x - ax) * k, Y - (y - ay) * k
def node(im, root, i, t, t0, t1, tr=(0, 0)):   # un vrai nœud, détouré, posé dans le ciel
    o = ramp(t, t0, t0 + .22) * (1 - ramp(t, t1 - .2, t1))
    if o <= 0: return
    c = CUT[i]; f = round(t * FPS); D = sorted(int(os.path.basename(p)[:4]) for p in glob.glob(f'{root}/noeuds/b{i}/*.png')); f = min(D[-1], max(D[0], f)); q = cv2.imread(f'{root}/noeuds/b{i}/{f:04d}.png', -1).astype(np.float32) / 255; k0 = 1080 / c['c'][2]; px = lambda x, y: (540 + (x - c['c'][0]) * k0, YC - (y - c['c'][1]) * k0)
    (x0, y1), (x1, y0) = px(*c['box'][:2]), px(*c['box'][2:]); m = np.zeros(q.shape[:2], np.float32); fd = c['fade'] * k0; yy = np.arange(q.shape[0], dtype=np.float32)[:, None]; xx = np.arange(q.shape[1], dtype=np.float32)[None]
    sx = np.clip((xx - x0 + 12) / 12, 0, 1) * np.clip((x1 + 12 - xx) / 12, 0, 1); sy = np.clip((yy - y0 + 12) / 12, 0, 1) * np.clip((y1 + fd - yy) / fd, 0, 1); q[..., 3] *= sx * sy if i == 0 else cutout(i, q)
    A = q[..., 3]; q[..., :3] *= A[..., None]; ax, ay = px(*c['at'][:2]); s = c['s'] * (.96 + .04 * o); M = np.float32([[s, 0, c['at'][2] - ax * s + tr[0]], [0, s, c['at'][3] - ay * s + tr[1] - 16 * (1 - o)]]); q = cv2.warpAffine(q, M, (W, HH), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR); a = q[..., 3:] * o
    Y = slice(120, 1000); sh = cv2.resize(cv2.GaussianBlur(cv2.resize(a[Y, :, 0], (W // 4, 220), interpolation=cv2.INTER_AREA), (0, 0), 7), (W, 880))[..., None]; r = im[Y]; r *= 1 - .50 * sh; r *= 1 - a[Y]; r += q[Y, :, :3] * o
    p = mouse(root, f'b{i}/{f}')
    if p: u, v = (p[0] - 540) / k0 + c['c'][0], (YC - p[1]) / k0 + c['c'][1]; return n2s(i, u, v), o
def window(im, root, src, y, h, crop, op, dy=0, x=60, w=960, al=.74, bg=None):   # une vraie fenêtre en incrustation : fond légèrement translucide, coins arrondis
    if op <= 0: return
    q = cv2.imread(src).astype(np.float32) / 255; q = q[crop:crop + round(h * 1080 / w)]; q = cv2.resize(q, (w, h), interpolation=cv2.INTER_AREA); y = round(y + dy); m = np.zeros((h, w), np.uint8); r = 26
    cv2.rectangle(m, (r, 0), (w - r, h), 255, -1); cv2.rectangle(m, (0, r), (w, h - r), 255, -1); [cv2.circle(m, (a, b), r, 255, -1, cv2.LINE_AA) for a in (r, w - r - 1) for b in (r, h - r - 1)]; m = (m.astype(np.float32) / 255)[..., None]
    sh = np.zeros((HH // 4, W // 4), np.float32); cv2.rectangle(sh, (x // 4, (y + 14) // 4), ((x + w) // 4, (y + h + 14) // 4), 1, -1); sh = cv2.resize(cv2.GaussianBlur(sh, (0, 0), 8), (W, HH))[..., None]; im *= 1 - .45 * sh * op
    z = im[y:y + h, x:x + w]; b = cv2.resize(cv2.GaussianBlur(cv2.resize(z, (w // 8, h // 8), interpolation=cv2.INTER_AREA), (0, 0), 5), (w, h)); bg = bg if bg is not None else np.median(q[90:, :, :], axis=(0, 1)) if h > 200 else q[-20, 20]; k = np.clip(np.abs(q - bg).max(axis=2, keepdims=True) / .10, 0, 1); a = al + (1 - al) * k
    c = q * a + b * (1 - a); e = np.clip(m - cv2.erode(m[..., 0], np.ones((3, 3)))[..., None], 0, 1); c = c * (1 - .25 * e) + .25 * e; z[:] = z * (1 - m * op) + c * m * op
    return lambda px, py: (x + px * w / 1080, y + (py - crop) * w / 1080)
# ── les moments ──
def darken(im, y0, y1, op):   # un voile doux derrière un texte posé sur le ciel
    y = np.arange(HH, dtype=np.float32); k = np.clip((y - y0 + 140) / 140, 0, 1) * np.clip((y1 + 200 - y) / 200, 0, 1); im *= (1 - op * k)[:, None, None]
SEP = {}
def crop_(root, f):   # ce que l'incrustation montre de la vraie fenêtre : d'abord la phrase qui se tape (sous son filet), puis le fichier proposé ; jamais l'en-tête ni le bas de l'écran
    f = max(0, min(74, f))
    if f not in SEP:
        q = cv2.imread(f'{root}/session/{f:04d}.png', 0).astype(int); L = lambda y0, y1: [y for y in range(y0, y1) if q[y, 40:1040].min() > 90]
        if f >= 37: y = L(340, 420)[-1]; SEP[f] = (y + 10, 1160 - y - 10)
        else: y = L(1240, 1640)[-1]; SEP[f] = (y + 4, L(1640, 1710)[0] - y - 8)
    return SEP[f]
def idea(im, root, t, style):   # 3,5-6 s : la vraie session de Claude Code, en incrustation : la phrase, puis le script qu'il propose
    a = IDEA; f = min(74, max(0, round((t - a) * FPS))); o = ramp(t, a + .05, a + .3) * (1 - ramp(t, 5.85, 6.05)); c = ramp(t, a + 1.0, a + 1.15), ramp(t, a + 1.23, a + 1.38)
    left(im, 'BEHIND THE PROMPT  01', MED, 28, 62, 160, o * (1 - c[0]), 8, sh=.8); left(im, 'CLAUDE CODE   REAL SESSION, SPED UP', MED, 28, 62, 160, o * c[1], 6, sh=.8)
    h = np.mean([crop_(root, min(k, 36) if f < 37 else k)[1] for k in (range(f, f + 5) if f < 37 else range(f - 4, f + 1))]) * 960 / 1080; window(im, root, f'{root}/session/{f:04d}.png', 200, round(h), crop_(root, f)[0], o, 24 * (1 - o), al=.62, bg=np.array([22, 15, 13]) / 255)
def script(im, root, t, style):   # 6-7,3 s : l'éditeur de texte de Blender ; la ligne exécutée fait sortir la flèche
    T = min(3.4, 1.5 + (t - 6.0)); src = f'{root}/build/{round(T * 30):04d}.jpg'; o = ramp(t, 5.95, 6.15) * (1 - ramp(t, 7.15, 7.35)); z = params(t)['spire']
    if o <= 0: return
    if style == 'a': window(im, root, src, 190, 368, 1428, o, 24 * (1 - o)); return
    q = cv2.imread(src).astype(np.float32)[1471:1841, 118:1050] / 255; hl = (t >= 6.5); k = np.clip((q.max(axis=2) - .30) / .28, 0, 1)[..., None]; h = q.shape[0]; row = np.floor(np.arange(h) / 76.); act = row == 2
    k = k * np.where(act, 1., .42)[:, None, None]; k = k * np.clip((q.shape[1] - np.arange(q.shape[1])) / 130., 0, 1)[None, :, None]; k *= np.clip(np.arange(h) / 14., 0, 1)[:, None, None] * np.clip((h - np.arange(h)) / 40., 0, 1)[:, None, None]; Y, X = 215, 66; darken(im, 215, 560, .42 * o); r = im[Y:Y + h, X:X + q.shape[1]]; r[:] = r * (1 - k * o) + q * k * o
    a = np.array([X + 652, Y + 2.5 * 76]); tip = np.array(project((0, 0, 13.6 * z), t)[:2]); ft = np.array(project((0, 0, 0), t)[:2]); m = np.zeros((HH, W), np.uint8); e = ramp(t, 6.5, 6.75) * (1 - ramp(t, 7.2, 7.4))
    if e > 0:   # cote de hauteur, attachée à la flèche
        dx = 232; P = bez(a, a + (tip[0] + dx - a[0] - 20, 0), (tip[0] + dx, a[1] + 10), (tip[0] + dx, max(tip[1], a[1] + 40))); poly(m, part(P, 0, out3((t - 6.5) / .25)), 4); dot(m, *a, 8); poly(m, [(tip[0] + dx, tip[1]), (ft[0] + dx, ft[1])], 3); [poly(m, [(q_[0] + dx - 16, q_[1]), (q_[0] + dx + 16, q_[1])], 3) for q_ in (tip, ft)]; glow(im, m, e); left(im, f'{min(13.6, 13.6 * z):.1f}', SEMI, 60, tip[0] + dx + 26, (tip[1] + ft[1]) / 2, e)
def beams(im, t):   # chaque immeuble qui naît laisse un trait de lumière à sa vraie place
    m = np.zeros((HH, W), np.uint8); any_ = False
    for x, y, z, name, h, w, b in BLD:
        first = b <= round(8.95 * FPS); r = math.hypot(x, y); t0 = flow.PLUG + .05 + .045 * r if first else b / FPS; a = t - t0; d = .55 if first else .30
        if first and flow.PLUG - .02 <= t < t0 + .05: u, v, _ = project((x, y, 0), t); dot(m, u, v, 4, 230); any_ = True
        if 0 <= a < d: u0, v0, _ = project((x, y, 0), t); u1, v1, _ = project((x, y, (h * .5 + .8) * min(1, a / .12)), t); poly(m, [(u0, v0), (u1, v1)], 3, 255 * (1 - a / d)); any_ = True
    if any_: glow(im, m, .9, k=.8)
def curve_pts(t):   # le profil réglé dans le nœud Skyline, posé sur la ville à l'échelle : hauteur des tours selon la distance au centre
    a = params(t)['skyline']; e, at, _ = cam(t); th = math.atan2(e[1], e[0]) + math.pi / 2; R = np.linspace(-1, 1, 121); xs = [p[0] for p in WF.SKYLINE]; S = [np.mean([WF.curve(abs(r + q)) for q in (-.07, -.035, 0, .035, .07)]) for r in R]
    return np.array([project((10 * r * math.cos(th), 10 * r * math.sin(th), lerp(.13, s, a) * WF.HMAX * 1.06 + .1), t)[:2] for r, s in zip(R, S)])
def widget_pts(t):   # la même courbe, dans le nœud
    a = params(t)['skyline']; R = np.linspace(0, 1, 121); return np.array([n2s(2, -870.4 + 218.6 * r, -720 + 161 * lerp(.13, WF.curve(r), a)) for r in R])
def counter(im, t, x, y, op, sub=None, s=132):
    if op <= 0: return
    c = CNT.get(round((t - SYS) * FPS), 2506); b = 1 + .06 * max(0, 1 - (t - 14.55) / .3) * (t >= 14.55); left(im, f'{c:,}', SEMI, s, x, y, op, -3, sc=b); left(im, 'BUILDINGS', MED, 32, x + 6, y + 92, op * .95, 8); sub and left(im, sub[0], MED, 32, x + 6, y + 146, op * sub[1], 8, col=(1, .86, .55))
def born(i):   # l'instant où l'île n° i est vraiment visible : comptée par le réglage « Islands » et sortie de l'eau au tiers
    return next(k / FPS for k in range(396, 480) if params(k / FPS)['islands'] > i and params(k / FPS)['rise'] - i > .55)
BORN = {i: born(i) for i in range(1, 9)}
def sun_pos(t): e = cam(t)[0]; return project([a + 2000 * b for a, b in zip(e, WF.SUN)], t)[:2]
def tools(im, t):   # le nom du vrai logiciel, discret, au-dessus de ce qu'il montre
    for a, b, tx in ((6.0, 7.3, 'BLENDER  PYTHON'), (7.35, 15.0, 'BLENDER  GEOMETRY NODES'), (15.05, 16.85, 'BLENDER  SKY SHADER')):
        o = ramp(t, a, a + .2) * (1 - ramp(t, b - .2, b)); o > 0 and left(im, tx, MED, 28, 50, 160, o * .9, 6, sh=.8)
def tech_b(im, root, t):
    tools(im, t)
    script(im, root, t, 'b'); beams(im, t); C = []
    # 1. le câble : Scatter -> Build -> la ville
    if 7.25 <= t < 9.0:
        p = n2s(0, -280, 104); hub = project((3.4, -4.6, .6), t)[:2]; P = bez(p, (p[0] + 50, p[1] + 10), (p[0] + 10, 820), hub); cable(im, P, t, flow.PLUG, 9.0); C.append(node(im, root, 0, t, 7.25, 8.95))
    # 2. la densité
    if 8.8 <= t < 10.95: p = n2s(1, -560, 104); hub = project((3.4, -4.6, .6), t)[:2]; P = bez(p, (p[0] + 130, p[1] + 10), (p[0] + 90, 900), hub); cable(im, P, t, 9.0, 10.9); C.append(node(im, root, 1, t, 8.85, 10.95))
    # 3. la courbe : elle quitte le nœud et se pose sur la ville
    if 10.8 <= t < 13.2:
        C.append(node(im, root, 2, t, 10.8, 13.05)); g, w = curve_pts(t), widget_pts(t); k = sm((t - 10.95) / .5); o = ramp(t, 10.9, 11.05) * (1 - ramp(t, 12.9, 13.2)); m = np.zeros((HH, W), np.uint8); r = np.abs(np.linspace(-1, 1, 121)); fly = np.c_[np.interp(r, np.linspace(0, 1, 121), w[:, 0]), np.interp(r, np.linspace(0, 1, 121), w[:, 1])]; q = fly * (1 - k) + g * k; poly(m, q, 5); glow(im, m, o, k=1.1)
        if k >= 1: m[:] = 0; [poly(m, [q[j], (q[j][0], q[j][1] + 40)], 2, 150) for j in range(0, 121, 10)]; glow(im, m, o * .7, k=.4)
    # 4. les îles
    if 12.95 <= t < 15.15:
        p = n2s(3, -860, 104); rise = params(t)['rise']; m = np.zeros((HH, W), np.uint8)
        for i in range(1, 9):
            x, y, z, s = WF.island(i, rise); a = t - BORN[i]
            if not 0 < a < .75: continue
            u, v, dz = project((x, y, z), t); r = 10 * s / dz * cam(t)[2] / 36 * 1920; o = min(1, a / .1) * (1 - ramp(a, .42, .75))
            if -r < u < W + r and v < HH: bracket(im, u - r * 1.05, v - r * .95, u + r * 1.05, v + r * .85, o, l=max(12, r * .25)); P = bez(p, (p[0] + 46, p[1] + 330), (u + (p[0] - u) * .25, v - r - 170), (u, v - r * .95)); poly(m, part(P, 0, out3(a / .2)), 3, 255 * o)
        glow(im, m, .8); C.append(node(im, root, 3, t, 13.0, 15.1))
    # 5. la lumière
    if 14.95 <= t < 16.95: p = n2s(4, -380, 27); s = sun_pos(t); P = bez(p, (p[0] + 60, p[1]), (s[0] + 8, s[1] - 150), (s[0], s[1] - 36)); cable(im, P, t, 15.25, 16.8); C.append(node(im, root, 4, t, 15.0, 16.85))
    for c in C:
        if c: (x, y), o = c; pointer(im, x, y, o * seen(t))
    o = ramp(t, 8.95, 9.15) * (1 - ramp(t, 15.3, 15.6)); counter(im, t, 632, 330, o, ('FROM 14 MODELS', ramp(t, 10.3, 10.5) * (1 - ramp(t, 13.0, 13.2))) if t < 13.2 else ('ON 9 ISLANDS', ramp(t, 14.5, 14.7)))
def tech_a(im, root, t):
    script(im, root, t, 'a'); f = round(t * FPS); o = ramp(t, 7.25, 7.5) * (1 - ramp(t, 16.35, 16.65))
    if t >= 7.25 and o > 0 and os.path.exists(f'{root}/noeuds/a/{f:04d}.png'):
        g = window(im, root, f'{root}/noeuds/a/{f:04d}.png', 180, 640, 284, o, -24 * (1 - o)); p = mouse(root, f'a{f}'); p and pointer(im, *g(*p), o * seen(t))
    o = ramp(t, 8.2, 8.4) * (1 - ramp(t, 15.3, 15.6)); y, x = np.ogrid[1180:1620, :800]; o > 0 and np.multiply(im[1180:1620, :800], (1 - .5 * o * np.exp(-((x - 250) / 230.) ** 2 - ((y - 1390) / 110.) ** 2))[..., None].astype(np.float32), out=im[1180:1620, :800])   # une ombre douce derrière le compteur, posé sur les immeubles
    counter(im, t, 64, 1330, o, ('FROM 14 MODELS', ramp(t, 10.3, 10.5) * (1 - ramp(t, 13.0, 13.2))) if t < 13.2 else ('ON 9 ISLANDS', ramp(t, 14.5, 14.7)))
def shot(root, t, style):
    n = seg(t); im = base(root, t)
    if n == 'hook':
        o = ramp(t, .3, .8) * (1 - ramp(t, 2.1, 2.45)); y = np.arange(1200, 1740, dtype=np.float32); im[1200:1740] *= (1 - .42 * o * np.exp(-((y - 1470) / 118) ** 2))[:, None, None]; words(im, t, 'Can one sentence', 1416, .35, 2.2, s=90, tr=-1.6); words(im, t, 'build a city?', 1524, .62, 2.2, s=90, tr=-1.6)
    if 3.5 <= t < 6.1: idea(im, root, t, style)
    if 5.9 <= t < WAVE: (tech_a if style == 'a' else tech_b)(im, root, t)
    for a, g in ((3.5, .10), (8.0, .10), (20.0, .32)):
        if a <= t < a + .2: im += (g * (1 - (t - a) / .2) ** 2) * (1 - im)
    return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def job(a): root, t, style, d = a; globals().update(SYSDIR=d); return cv2.imencode('.jpg', shot(root, t, style), [cv2.IMWRITE_JPEG_QUALITY, 98, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k, d=None: A.pop(A.index(k) + 1) if k in A else d; son, stills, style, imgs = opt('--son'), opt('--stills'), opt('--style', 'c'), opt('--images'); A = [a for a in A if not a.startswith('--')]; root, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, DUR)
    sysd = 'system' if len(glob.glob(f'{root}/system/*.png')) > 170 else 'system_lo'
    if stills:
        os.makedirs(out, exist_ok=True)
        with Pool(4) as p:
            for t, b in zip(stills.split(','), p.map(job, [(root, float(t), style, sysd) for t in stills.split(',')])): open(f'{out}/{float(t):05.2f}.jpg', 'wb').write(b)
        sys.exit()
    N = range(round(t0 * FPS), round(t1 * FPS)); src = ['-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-']; lim = []
    if imgs:   # images rangées sur le disque, reprise possible ; SORTIE = - pour s'arrêter là
        os.makedirs(imgs, exist_ok=True); F_ = [k for k in N if not os.path.exists(f'{imgs}/{k:04d}.jpg')]
        with Pool(4) as p:
            for k, b in zip(F_, p.imap(job, [(root, k / FPS, style, sysd) for k in F_], chunksize=2)): open(f'{imgs}/{k:04d}.jpg', 'wb').write(b)
        if out == '-': sys.exit()
        src = ['-framerate', str(FPS), '-start_number', str(N[0]), '-i', f'{imgs}/%04d.jpg']; lim = ['-frames:v', str(len(N))]
    cmd = ['ffmpeg', '-v', 'error', '-y'] + src + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + lim + ['-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '40M', '-bufsize', '60M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest'] if son else []) + ['-movflags', '+faststart', out]
    if imgs: sys.exit(subprocess.call(cmd))
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(job, [(root, k / FPS, style, sysd) for k in N], chunksize=2): ff.stdin.write(b)
    ff.stdin.close(); sys.exit(ff.wait())
