"""Assemble le clip : pixels (niveaux 1 à 4), images de Blender (5 à 9), onde de choc, étincelles, comparaison, textes (mêmes effets et même typographie que l'épée).
  python compose.py IMAGES SORTIE [part/parts] [t1,t2,…]"""
import sys, os, glob, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import plan as P, pixels as PIX
W, H, CX = 1080, 1920, 540; src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True); part, parts = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
FILES = {L: sorted((int(f[-8:-4]), f) for f in glob.glob(f'{src}/{L:02d}_????.png')) for L in range(P.FLAT + 1, P.N + 1)}
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
RAR = dict(enumerate(['#c8ccd6', '#ff9a76', '#ffd873', '#8fe388', '#5fe0d0', '#4fa8ff', '#9a8cff', '#d97dff', '#ffd23f'], 1))  # une couleur par niveau, jusqu'à l'or
CELL = {1: 60, 2: 60, 3: 24, 4: 12}  # la taille des pixels de chaque niveau dessiné
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
DMG = dict(zip(P.HITS, ['+1', '+2', '+5', '+15', '+40', '+90', '+200', '+450', '+900', '+2,000', '+4,000', '+7,000', '+9,999']))
_c = {}
def img(L, t):
    """l'image nue d'un niveau à l'heure du bouclier"""
    if L <= P.FLAT: return PIX.draw(L, t - P.DUR if t >= P.CUT0 else t)  # à la fin, le niveau 1 reprend l'instant du début : la boucle se referme
    fs = FILES[L]; k = min(fs, key=lambda a: (abs(a[0] - t * P.FPS), a[0])) if fs else None
    if k is None: return np.full((H, W, 3), 30, np.uint8)
    if _c.get(L, (None,))[0] != k[0]:
        a = cv2.cvtColor(cv2.imread(k[1]), cv2.COLOR_BGR2RGB); a = cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC) if a.shape[0] != H else a; q = cv2.resize(a, (W // 8, H // 8), interpolation=cv2.INTER_AREA).astype(np.float32); hi = np.clip(q - 190, 0, None) * 1.5; b = (cv2.GaussianBlur(hi, (0, 0), 4) * .50 + cv2.GaussianBlur(hi, (0, 0), 16) * .50) * .42; _c[L] = (k[0], np.clip(a + cv2.resize(b, (W, H)), 0, 255).astype(np.uint8))
    return _c[L][1]
def px(p): x, y, _ = P.project(p); return float(x[0]), float(y[0])
IMP = px(P.C); MID = px(np.array([0, -.2, P.CZ - .05])); GARDE = px(np.array([0, -.25, P.CZ - .25]))
# ── les étincelles de chaque coup ──
def sparks(im, glow, t):
    for k, h in enumerate(P.HITS + [P.SWORD]):
        s = t - h
        if not 0 <= s < 1.3: continue
        r = np.random.default_rng(100 + k); epee = h == P.SWORD; big = h in P.UP; L = P.level(h)[0]; n = 240 if epee else int((22 + 9 * k) * (1.5 if big else .8)); cx, cy = GARDE if epee else IMP; a = r.uniform(0, 2 * math.pi, n) if epee else r.uniform(-math.pi * 1.35, math.pi * .35, n); v = r.uniform(300, 1000 + 60 * k, n); life = r.uniform(.25, .60 + .04 * k, n); drag = 2.2
        def pos(u): e = (1 - np.exp(-drag * u)) / drag; return cx + np.cos(a) * v * e, cy + np.sin(a) * v * e + 900 * u * u * .9
        x, y = pos(s); x2, y2 = pos(max(0, s - .035)); al = np.clip(1 - s / life, 0, 1)
        if L <= P.FLAT:  # au début, les étincelles sont de gros pixels
            c = {2: 30, 3: 24, 4: 12}[L]
            for i in np.nonzero(al > .12)[0]: X, Y_ = int(x[i] // c * c), int(y[i] // c * c); cv2.rectangle(im, (X, Y_), (X + c - 1, Y_ + c - 1), [(255, 246, 210), (255, 210, 74), (255, 138, 38)][i % 3], -1)
            continue
        if h == P.UP[3]:  # le premier coup fait voler du bois
            for i in np.nonzero(al > 0)[0]: q = 5 + 14 * r.random() * al[i]; b = cv2.boxPoints(((float(x[i]), float(y[i])), (q * 2.4, q * .7), float(a[i] * 57 + s * 700))).astype(np.int32); cv2.fillConvexPoly(im, b, [(120, 92, 66), (150, 118, 84), (92, 70, 52)][i % 3], cv2.LINE_AA)
        for i in np.nonzero(al > 0)[0]:
            c = np.array((90, 190, 255) if L >= 8 and i % 3 == 0 else (255, 190 - 90 * (1 - al[i]), 80 - 60 * (1 - al[i]))) * al[i]; cv2.line(glow, (int(x[i] / 2 * 8), int(y[i] / 2 * 8)), (int(x2[i] / 2 * 8), int(y2[i] / 2 * 8)), tuple(float(q) for q in c * 1.3), 2 if i % 4 else 3, cv2.LINE_AA, 3)
# ── les textes ──
_f = {}
def font(s): return _f.setdefault(s, ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-Black.otf', s))
def text(im, s, x, y, size, col='#ffffff', a=1., k=1., anchor='mm'):
    if a <= .01 or k <= .02: return
    key = (s, size, col)
    if key not in _c:
        f = font(size); w = f.getlength(s); m = 60; T = Image.new('RGBA', (int(w) + 2 * m, int(size * 1.3) + 2 * m)); sh = Image.new('RGBA', T.size, (8, 6, 20, 0)); st = max(4, round(size * .075)); ImageDraw.Draw(sh).text((T.width / 2, T.height / 2 + 5), s, (8, 6, 20, 215), f, 'mm', stroke_width=st); sh = sh.filter(ImageFilter.GaussianBlur(11)); ImageDraw.Draw(T).text((T.width / 2, T.height / 2), s, rgb(col), f, 'mm', stroke_width=st, stroke_fill=(16, 14, 30)); sh.alpha_composite(T); _c[key] = np.asarray(sh).astype(np.float32)
    q = _c[key]
    if abs(k - 1) > .004: q = cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
    h, w = q.shape[:2]; x0 = int(x - (w / 2 if anchor == 'mm' else 60 if anchor == 'l' else w - 60)); y0 = int(y - h / 2); a0, b0 = max(0, -x0), max(0, -y0); a1, b1 = min(w, W - x0), min(h, H - y0)
    if a1 <= a0 or b1 <= b0: return
    p = q[b0:b1, a0:a1]; al = p[..., 3:] / 255 * a; R = im[y0 + b0:y0 + b1, x0 + a0:x0 + a1]; R[:] = (R * (1 - al) + p[..., :3] * al).astype(np.uint8)
pop = lambda u: 0 if u < 0 else 1 + .28 * math.exp(-u * 11) * math.cos(u * 26)
Y = 1452  # tout tient au-dessus de 1580 : plus bas, les applis posent leurs textes
def compteur(im, L, s, a, x=CX, sous=None, ss=9.):
    n = str(L); dx = 62; text(im, 'LEVEL', x - dx, Y - 34, 40, '#ffffff', a, 1, 'r'); text(im, f'/ {P.N}', x + dx, Y - 34, 40, '#ffffff', a, 1, 'l'); text(im, n, x, Y, 150, '#ffffff' if L < P.N else '#ffd23f', a, pop(s)); text(im, sous or P.NAMES[L - 1], x, Y + 112, 66, RAR[L], a * P.sm(ss / .08), pop(ss - .03) or 1)
def ui(im, t):
    ha = 1 - P.ramp(t, 1.30, 1.48) if t < P.CUT2 else P.ramp(t, P.CUT3 - .32, P.CUT3 - .16)
    for s, y, c in (('Every hit, Opus 5.6', 190, '#ffffff'), ('makes this shield', 294, '#ffffff'), ('more legendary.', 400, '#ffd23f')): text(im, s, 540, y, 100, c, ha)
    L, s = P.level(t)
    if t < P.CUT0:
        k = [h for h in P.HITS if t >= h]; last = k[-1] if k else None; ca = 1.
        if L == P.N: ca = P.ramp(t, P.BURST, P.BURST + .05) * (1 - P.ramp(t, 16.1, 16.4)); s = t - P.BURST; compteur(im, L, s, ca, ss=s)
        elif last in P.MORE: compteur(im, L, s, ca, sous=P.GAIN[last], ss=t - last)
        else: compteur(im, L, s, ca, ss=s)
    elif t >= P.CUT2: compteur(im, 1, 9., P.ramp(t, P.CUT3 - .32, P.CUT3 - .16))
    for h in P.HITS:  # les points de défense qui jaillissent
        s = t - h
        if 0 < s < .85: text(im, DMG[h], min(IMP[0] + 20 * s, 890), IMP[1] - 62 - 50 * (1 - math.exp(-s * 4)), 62 + 2 * P.HITS.index(h), RAR[P.level(h)[0]], 1 - (P.ramp(s, .5, .85) if h < P.UP[-1] else P.ramp(s, .35, .55)), pop(s))
    a = P.ramp(t, 16.5, 16.6) * (1 - P.ramp(t, P.CUT0 - .15, P.CUT0))  # ce que disent les quatorze lettres
    if a > 0: text(im, 'BEWARE', 540, 212, 124, '#ffffff', a, pop(t - 16.5)); text(im, 'OF THE DOG.', 540, 342, 124, '#ffd23f', a * (t > 16.75), pop(t - 16.75))
def ligne(t):
    """la comparaison : abscisse de la ligne ; à gauche les pixels gris du début, à droite la forme légendaire"""
    if t < P.CUT1: return -30 + (CX + 30) * P.sm((t - P.CUT0) / (P.CUT1 - P.CUT0))
    if t < P.CUT2: return CX + 26 * math.sin((t - P.CUT1) / (P.CUT2 - P.CUT1) * 2 * math.pi)
    return CX + (W + 30 - CX) * P.sm((t - P.CUT2) / (P.CUT3 - P.CUT2))
def frame(t):
    """t : instant du clip ; tout le reste se compte à l'heure du bouclier"""
    t = t - P.OFF; L, s = P.level(t)
    if P.CUT0 <= t < P.CUT3:
        A, B = img(1, t), img(P.N, t); x = ligne(t); m = np.clip(x - XX[0] + .5, 0, 1)[None, :, None]; im = A * m + B * (1 - m); d = np.abs(XX[0] - x); g = (np.exp(-(d / 3.2) ** 2) * 1.0 + np.exp(-d / 26) * .42)[None, :, None] * np.array([255, 214, 120]) * (.92 + .08 * np.sin(YY[:, :1, None] * .02 + t * 30)); im = np.clip(im + g, 0, 255).astype(np.uint8)
        a = P.ramp(t, P.CUT1 - .12, P.CUT1) * (1 - P.ramp(t, P.CUT2, P.CUT2 + .12))
        if a > 0:
            u = t - P.CUT1 + .12
            for n, xx, c, nm in ((1, 270, '#c8ccd6', 'THE BASE'), (P.N, 810, '#ffd23f', 'LEGENDARY')): text(im, 'LEVEL', xx - 24, Y - 20, 54, '#ffffff', a, pop(u)); text(im, str(n), xx + 96, Y - 26, 110, '#ffffff' if n == 1 else c, a, pop(u)); text(im, nm, xx, Y + 76, 62, c, a, pop(u))
    else:
        B = img(L, t)
        if s < P.WAVE and 1 < L <= P.FLAT:  # entre deux niveaux dessinés, l'onde avance de pixel en pixel
            c = CELL[L]; u = s / P.WAVE; R = 1750 * (u ** 1.25) + 30; e = np.hypot(XX // c * c + c / 2 - IMP[0], YY // c * c + c / 2 - IMP[1]) - R; im = np.where((e < 0)[..., None], B, img(L - 1, t)); b = np.abs(e) < c * (.9 if L < 4 else 1.6); im[b] = (im[b] * .15 + np.array([255, 250, 225]) * .85).astype(np.uint8)
        elif s < P.WAVE and L > 1 and t < P.CUT0:
            A = img(L - 1, t); cx, cy = IMP; u = s / P.WAVE; R = 1750 * (u ** 1.25) + 30; d = np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2); e = d - R; w = 46 + 60 * u; bend = np.exp(-(e / w) ** 2) * 34 * (1 - u * .5); nx, ny = (XX - cx) / (d + 1), (YY - cy) / (d + 1); mx, my = XX - nx * bend, YY - ny * bend; A = cv2.remap(A, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); m = np.clip(.5 - e / 6, 0, 1)[..., None]; col = np.array(rgb(RAR[L]), np.float32) * .6 + 100; im = A * (1 - m) + B * m + (np.exp(-(e / (w * .30)) ** 2) * .85 * (1 - u * .4))[..., None] * col; im = np.clip(im, 0, 255).astype(np.uint8)
        else:
            im = B.copy()
            for h, c, p in [(h, IMP, .5) for h in P.MORE] + [(P.SWORD, GARDE, 1.)]:  # une onde plus légère : elle ondule sans changer d'étape
                q = t - h
                if 0 <= q < .40: u = q / .40; R = (900 + 900 * p) * u ** .9 + 20; d = np.sqrt((XX - c[0]) ** 2 + (YY - c[1]) ** 2); e = d - R; w = 34 + 50 * u; b = np.exp(-(e / w) ** 2) * 26 * p * (1 - u); im = cv2.remap(im, XX - (XX - c[0]) / (d + 1) * b, YY - (YY - c[1]) / (d + 1) * b, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); im = np.clip(im + (np.exp(-(e / (w * .28)) ** 2) * .50 * p * (1 - u) ** 1.3)[..., None] * np.array([255, 226, 170] if h != P.SWORD else [170, 220, 255]), 0, 255).astype(np.uint8)
    g = np.zeros((H // 2, W // 2, 3), np.float32); sparks(im, g, t)
    for k, h in enumerate(P.HITS + [P.SWORD]):  # l'éclat au point d'impact
        q = t - h
        if h < P.UP[3]:
            if 0 <= q < .10: c = CELL[P.level(h)[0]]; X, Y_ = int(IMP[0] // c * c), int(IMP[1] // c * c); n = round(120 / c); [cv2.rectangle(im, (X - a * c, Y_ - b * c), (X + a * c + c - 1, Y_ + b * c + c - 1), (255, 250, 225), -1) for a, b in ((n, 0), (0, n), (n // 2, n // 2))]
            continue
        if 0 <= q < .20: x, y = GARDE if h == P.SWORD else IMP; j = 9 if h == P.SWORD else k * .55 + 2 * (h in P.UP); e = math.exp(-q * 16); cv2.circle(g, (int(x / 2), int(y / 2)), int((9 + 1.6 * j) * (.6 + e)), (255 * e, 235 * e, 190 * e), -1, cv2.LINE_AA); [cv2.line(g, (int(x / 2 - math.cos(v) * R_), int(y / 2 - math.sin(v) * R_)), (int(x / 2 + math.cos(v) * R_), int(y / 2 + math.sin(v) * R_)), (255 * e, 215 * e, 150 * e), 2, cv2.LINE_AA) for v, R_ in ((.12, (90 + 12 * j) * e), (1.62, (55 + 8 * j) * e))]
    if g.any(): b = g + cv2.GaussianBlur(g, (0, 0), 5) * 1.2 + cv2.resize(cv2.GaussianBlur(cv2.resize(g, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 7), (W // 2, H // 2)) * 2.; im = np.clip(im + cv2.resize(b, (W, H)), 0, 255).astype(np.uint8)
    fb = t - P.BURST
    if 0 <= fb < .6:  # la lumière revient derrière le bouclier, comme le soleil de l'épée
        e = math.exp(-fb * 7); d = np.sqrt((XX[::8, ::8] - 540) ** 2 + (YY[::8, ::8] - 400) ** 2); h = cv2.resize(np.exp(-(d / 420) ** 2) * 1.1 + np.exp(-d / 620) * .55, (W, H), interpolation=cv2.INTER_LINEAR)[..., None] * e; im = np.clip(im * (1 + .5 * e) + h * np.array([255, 205, 130]), 0, 255).astype(np.uint8)
    ui(im, t); return im
if __name__ == '__main__':
    ts = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else [i / P.FPS for i in range(int(P.DUR * P.FPS))][part::parts]
    for t in ts: cv2.imwrite(f'{dst}/{round(t * P.FPS):04d}.jpg', cv2.cvtColor(frame(t), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 94])
