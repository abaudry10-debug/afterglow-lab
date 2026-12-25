"""Les niveaux 1 à 4, sans Blender : quelques gros pixels gris, la couleur, des pixels plus fins, puis du vrai pixel art. Même salle, même bouclier, même cadrage que les niveaux suivants.
  python pixels.py SORTIE.png     les quatre niveaux côte à côte"""
import math
import numpy as np
from PIL import Image, ImageDraw
import plan as P, formes as S
from flat import Grid, DOG, PAL  # la grille de pixels et le chien de l'épée, tels quels
W, H = 1080, 1920
K = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def screen(p2, h=0.):
    """points du plan du bouclier → pixels de l'image"""
    p2 = np.asarray(p2, float); V = S.place(p2, h) + [0, 0, P.CZ]; x, y, _ = P.project(V); return list(zip(x, y))
OUT = screen(S.contour(0)[::12])
def hop(t, n=2, a=1.):
    """le bouclier sursaute au coup, d'un nombre entier de pixels"""
    s = P.since(t); return round(a * n * abs(math.sin(s * 17)) * math.exp(-s * 6)) if s < .8 else 0
def box(t, a0, a1, b0, b1):
    M = P.hammer(t); x, y, _ = P.project([(M @ np.array([a, 0, b, 1]))[:3] for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]); return list(zip(x, y))
# ── niveaux 1 et 2 ── des pixels de 60 : tout tient dans 18 × 32 cases
SHIELD = [(8, 4, 5), (8, 13, 14), (9, 4, 6), (9, 12, 14)] + [(r, 4, 14) for r in range(10, 17)] + [(17, 5, 13), (18, 5, 13), (19, 6, 12), (20, 7, 11), (21, 8, 10)]
def lv1(t, colour=False):
    C = dict(mur='#4b4a8f', sol='#7a4a4a', ros='#ffd873', feu='#ff7a2e', bou='#c98242', omb='#a9662f', enc='#2f3356', soc='#8d8aa8', chi='#f1f4fb', oei='#1b1b2b', ech='#ffb52e', mar='#c9d3e8', man='#8b5a34') if colour else dict(mur='#cdcdcd', sol='#a6a6a6', ros=None, feu=None, bou='#7d7d7d', omb=None, enc='#565656', soc='#8e8e8e', chi='#eeeeee', oei='#3c3c3c', ech=None, mar='#6c6c6c', man='#8a8a8a')
    im = Image.new('RGB', (18, 32), K(C['mur'])); d = ImageDraw.Draw(im); R = lambda r0, r1, c0, c1, k: d.rectangle([c0, r0, c1 - 1, r1 - 1], fill=K(C[k])) if C[k] else None
    if colour: R(2, 10, 7, 11, 'ros'); R(3, 9, 6, 12, 'ros'); R(4, 8, 5, 13, 'ros'); R(7, 21, 2, 3, 'feu'); R(7, 21, 15, 16, 'feu')
    R(21, 32, 0, 18, 'sol'); R(28, 31, 5, 13, 'soc'); R(23, 25, 3, 13, 'enc'); R(25, 27, 8, 10, 'enc'); R(27, 28, 6, 12, 'enc'); j = hop(t, 1, 1.3)
    for r, a, b in SHIELD: R(r - j, r - j + 1, a, b, 'bou')
    if colour: [R(r - j, r - j + 1, b - 1, b, 'omb') for r, a, b in SHIELD if r > 9]
    s = P.since(t); h = 1 if s < .22 else 0; R(25 - h, 28 - h, 0, 3, 'chi'); R(24 - h, 25 - h, 0, 1, 'chi'); R(24 - h, 25 - h, 2, 3, 'chi'); R(28 - h, 32, 0, 3, 'chi'); R(28 - h, 29 - h, 0, 3, 'ech'); R(26 - h, 27 - h, 2, 3, 'oei')
    a = np.repeat(np.repeat(np.asarray(im), 60, 0), 60, 1)[:H].copy(); g = Grid(60, 0); g.im = Image.fromarray(a[30::60, 30::60]); g.d = ImageDraw.Draw(g.im)
    g.poly(box(t, .16, .80, .10, .20), K(C['man'])); g.poly(box(t, -.13, .13, .02, .30), K(C['mar'])); return g.out().copy()
def sprite(img, rows, k, x0, y0, blink=False):
    for r, row in enumerate(rows):
        for q, ch in enumerate(row):
            if ch != '.':
                X, Y = x0 + q * k, y0 + r * k
                if X + k > 0 and Y + k > 0 and Y < H: img[max(0, Y):Y + k, max(0, X):X + k] = K('#454d5e') if blink and ch in 'ef' else K(PAL[ch])
def disc(g, x, y, r, c): g.d.ellipse([(x - r) / g.c - .5, (y - r) / g.c - .5, (x + r) / g.c - .5, (y + r) / g.c - .5], fill=c)
ENC = [(172, 1405), (372, 1386), (776, 1386), (776, 1476), (640, 1482), (608, 1530), (614, 1585), (722, 1640), (722, 1690), (358, 1690), (358, 1640), (474, 1585), (478, 1530), (440, 1482), (360, 1478), (258, 1452)]
FACE = dict(oreG=[(455, 700), (520, 770), (468, 800)], oreD=[(625, 700), (560, 770), (612, 800)], tete=[(470, 770), (610, 770), (655, 860), (612, 940), (575, 972), (505, 972), (468, 940), (425, 860)])
# ── niveau 3 ── des pixels de 24 : on reconnaît la salle, les planches, la tête de chien
def lv3(t):
    c = 24; g = Grid(c, K('#45438a')); f = int(t * 8); j = hop(t, 1, 1.2) * c
    for x in (96, 888): g.rect(x, 0, x + 96, 1260, K('#5a58a6')); g.rect(x, 0, x + 24, 1260, K('#7371c4'))
    disc(g, 540, 365, 232, K('#2d2b66')); disc(g, 540, 365, 204, K('#ffd873')); disc(g, 540, 365, 110, K('#fff0b5'))
    for a in range(6): b = a * math.pi / 6; g.line([(540 - 204 * math.cos(b), 365 - 204 * math.sin(b)), (540 + 204 * math.cos(b), 365 + 204 * math.sin(b))], 20, K('#2d2b66'))
    disc(g, 540, 365, 52, K('#ffd873')); g.rect(0, 1128, W, 1260, K('#5f4f7c')); g.rect(0, 1128, W, 1152, K('#8471a3')); g.rect(0, 1260, W, H + 40, K('#70423f'))
    for x in (120, 912):
        g.rect(x, 408, x + 48, 1140, K('#ff7a2e')); [g.rect(x + 24 * ((q + f) % 2), 408 + (q * 72 + f * 24) % 720, x + 24 + 24 * ((q + f) % 2), 456 + (q * 72 + f * 24) % 720, K('#ffc14d')) for q in range(10)]
    for s in (-1, 1): X = lambda x: 540 + s * x; g.poly([(X(165), 1262), (X(235), 1262), (X(560), 1500), (X(560), 1410)], K('#ff7a2e')); g.poly([(X(190), 1275), (X(215), 1275), (X(560), 1470), (X(560), 1440)], K('#ffc14d'))
    for x, y, w in ((24, 1272, 60), (1056, 1272, 60), (120, 1128, 34), (960, 1128, 34)):
        h = w * (3.6 + .7 * math.sin(f * 1.9 + x)); q = 8 * math.sin(f * 1.3 + x); g.poly([(x - w, y), (x + q, y - h), (x + w, y)], K('#ff7a2e')); g.poly([(x - w * .5, y), (x + q, y - h * .6), (x + w * .5, y)], K('#ffe07a')); g.rect(x - w * 1.25, y, x + w * 1.25, y + w * .7, K('#2b2546'))
    g.rect(298, 1690, 782, 1850, K('#8d8aa8')); g.rect(298, 1690, 782, 1716, K('#b9b6d1')); g.rect(298, 1818, 782, 1850, K('#d9a23c')); g.poly(ENC, K('#2f3356')); g.poly([(172, 1405), (372, 1386), (776, 1386), (776, 1412), (372, 1412), (200, 1424)], K('#5d678c'))
    M = lambda q: [(x, y - j) for x, y in q]; g.d.polygon([(x / c - .5, y / c - .5) for x, y in M(OUT)], fill=K('#b9743a'), outline=K('#3b2330'))
    for x in (332, 436, 540, 644, 748): g.line(M([(x, 600), (x, 1205 if 400 < x < 680 else 1080)]), 24, K('#7f4a2a'))
    for x0, y, x1 in ((276, 690, 804), (300, 998, 780)): g.rect(x0, y - j, x1, y + 40 - j, K('#5a3a34'))
    [g.poly(M(FACE[k]), K(q)) for k, q in (('oreG', '#e0b07a'), ('oreD', '#b98452'), ('tete', '#d9a56c'))]; g.poly(M([(540, 770), (610, 770), (655, 860), (612, 940), (575, 972), (540, 972)]), K('#bd8855')); g.rect(480, 816 - j, 504, 840 - j, K('#241a28')); g.rect(576, 816 - j, 600, 840 - j, K('#241a28')); g.rect(504, 912 - j, 576, 948 - j, K('#4a2f34'))
    g.poly(box(t, .14, .80, .11, .19), K('#8b5a34')); g.poly(box(t, -.13, .13, .0, .30), K('#c9d3e8')); g.poly(box(t, -.13, .13, .20, .30), K('#8fa0c4')); im = g.out().copy(); s = P.since(t); sprite(im, DOG, 24, -48, H - 14 * 24 - (24 if s < .22 else 0), 0 < s < .12); return im
# ── niveau 4 ── du pixel art en 180 × 320, tramé, avec le feu et la lave animés
BAY = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + .5) / 16; w4, h4 = 180, 320; Y4, X4 = np.mgrid[0:h4, 0:w4]; D4 = np.tile(BAY, (80, 45))
def tram(v, pal):
    """valeur 0..1 → palette, tramée"""
    n = len(pal) - 1; q = np.clip(v, 0, 1) * n; i = np.minimum(q.astype(int), n - 1); i = i + ((q - i) > D4[:v.shape[0], :v.shape[1]] if v.shape == (h4, w4) else (q - i) > .5); return np.array([K(p) for p in pal], np.uint8)[i]
def epx(rows):
    """double un sprite en arrondissant les marches (Scale2x)"""
    A = [list(r) for r in rows]; h, w = len(A), len(A[0]); G_ = lambda r, q: A[r][q] if 0 <= r < h and 0 <= q < w else '.'; o = [['.'] * (2 * w) for _ in range(2 * h)]
    for r in range(h):
        for q in range(w):
            p, a, b, c, d = A[r][q], G_(r - 1, q), G_(r, q + 1), G_(r, q - 1), G_(r + 1, q); o[2 * r][2 * q] = a if c == a and c != d and a != b else p; o[2 * r][2 * q + 1] = b if a == b and a != c and b != d else p; o[2 * r + 1][2 * q] = c if d == c and d != b and c != a else p; o[2 * r + 1][2 * q + 1] = d if b == d and b != a and d != c else p
    return [''.join(r) for r in o]
DOG2 = epx(DOG); _bg = {}
PATTE = [".##..##.", ".##..##.", "#..##..#", "#.####.#", "..####..", ".######.", ".######.", "..#..#.."]
def patte(d, x, y, c): [d.point((x + q, y + r), fill=c) for r, row in enumerate(PATTE) for q, ch in enumerate(row) if ch == '#']
def fond4():
    rng = np.random.default_rng(4); r = np.hypot(X4 - 90, (Y4 - 61)); v = .10 + .80 * np.exp(-(r / 62) ** 1.5) + .12 * np.clip((Y4 - 120) / 90, 0, 1); im = Image.fromarray(tram(v, ['#1d1230', '#33193f', '#5a2a45', '#8f4538', '#cc6f33', '#f4a545'])); d = ImageDraw.Draw(im); P_ = lambda c: K(c)
    for y in range(2, 186, 7):  # les pierres du mur
        for x in range(-12 + (y // 7 % 2) * 9, w4, 18):
            if rng.random() < .55 and math.hypot(x + 9 - 90, y - 61) > 50: q = im.getpixel((min(179, max(0, x + 9)), y)); d.line([x, y, x + 15, y], fill=tuple(int(k * .72) for k in q)); d.point((x + 1, y + 1), fill=tuple(min(255, int(k * 1.25)) for k in q))
    for R, c in ((50, '#3a1c33'), (48, '#e09a3e'), (47, '#7a3a32'), (43, '#4a2234')): d.ellipse([90 - R, 61 - R, 90 + R, 61 + R], fill=P_(c))
    for y in range(20, 103):  # le verre, plus clair au centre
        for x in range(50, 131):
            q = math.hypot(x - 90, y - 61)
            if q <= 41: im.putpixel((x, y), P_('#fff6d2') if q < 14 + 10 * D4[y, x] else P_('#ffe39a') if q < 30 + 10 * D4[y, x] else P_('#ffc566'))
    pb = P_('#5b2c33'); pl = P_('#8a4a35')
    for q in range(12):
        b = q * math.pi / 6; b2 = b + math.pi / 12; d.line([90 + 9 * math.cos(b2), 61 + 9 * math.sin(b2), 90 + 41 * math.cos(b2), 61 + 41 * math.sin(b2)], fill=pb); x, y = 90 + 32.5 * math.cos(b), 61 + 32.5 * math.sin(b); d.ellipse([x - 7, y - 7, x + 7, y + 7], outline=pb); x, y = 90 + 17.5 * math.cos(b), 61 + 17.5 * math.sin(b); d.ellipse([x - 4, y - 4, x + 4, y + 4], outline=pl)
    for R in (9, 25): d.ellipse([90 - R, 61 - R, 90 + R, 61 + R], outline=pb)
    d.ellipse([90 - 26, 61 - 26, 90 + 26, 61 + 26], outline=pl)
    for s in (0, 1):  # piliers, tentures, gardiens de pierre
        X = lambda x: x if not s else 179 - x; R = lambda x0, y0, x1, y1, c: d.rectangle([min(X(x0), X(x1)), y0, max(X(x0), X(x1)), y1], fill=P_(c))
        R(0, 0, 17, 208, '#22132e'); R(3, 0, 6, 208, '#33193f'); R(11, 0, 12, 208, '#33193f'); R(31, 0, 44, 186, '#4a2440'); R(33, 0, 35, 186, '#6d3444'); R(39, 0, 40, 186, '#33193f'); R(28, 40, 47, 46, '#6d3444'); R(28, 40, 47, 40, '#b0663c'); R(30, 47, 45, 49, '#3a1c33')
        R(0, 32, 20, 33, '#d08a35'); R(1, 34, 15, 100, '#2a2f6e'); R(1, 34, 2, 100, '#3f49a0'); R(13, 34, 14, 104, '#d08a35'); [R(k, 101, k, 101 + (8 - abs(k - 8)) // 2, '#2a2f6e') for k in range(1, 15)]; patte(d, X(4) if not s else X(11), 62, P_('#d08a35'))
        g1, g2, g3 = '#4b4560', '#6e6782', '#2f2a44'; d.polygon([(X(20), 186), (X(19), 160), (X(26), 146), (X(44), 146), (X(50), 186)], fill=P_(g1)); d.ellipse([min(X(22), X(44)), 124, max(X(22), X(44)), 152], fill=P_(g1)); d.polygon([(X(25), 130), (X(26), 112), (X(33), 126)], fill=P_(g2)); d.polygon([(X(35), 126), (X(41), 112), (X(43), 130)], fill=P_(g1)); R(24, 132, 25, 148, g2); R(20, 160, 21, 184, g2); R(28, 137, 31, 137, g3); R(37, 137, 40, 137, g3); d.polygon([(X(22), 152), (X(44), 152), (X(41), 160), (X(25), 160)], fill=P_('#a9702f'))
    for k, (y, c) in enumerate(((186, '#8f5a4a'), (187, '#5a3344'), (192, '#a56a50'), (193, '#6a3d47'), (199, '#bb7c57'), (200, '#7a484b'))): d.rectangle([0, y, 179, 209], fill=P_(c))
    for x in range(4, 180, 22): d.line([x, 201, x, 208], fill=P_('#5a3344'))
    v = .15 + .55 * np.exp(-((X4 - 90) / 46.) ** 2) * np.clip((Y4 - 205) / 30, 0, 1) * np.exp(-np.clip(Y4 - 235, 0, None) / 60.); fl = tram(v, ['#2a1630', '#4a2434', '#7a3c34', '#b5642f']); A = np.asarray(im).copy(); A[209:] = fl[209:]; im = Image.fromarray(A); d = ImageDraw.Draw(im)
    for y in (216, 225, 238, 256, 282): d.line([0, y, 179, y], fill=P_('#2f1830'))
    for x in range(-260, 441, 34): d.line([90 + (x - 90) * .32, 209, x, 330], fill=P_('#2f1830'))
    for a, b, c in ((78, 13, '#d08a35'), (77, 12, '#5a3344'), (66, 10, '#8a5a3a'), (65, 9, '#3c2036')): d.ellipse([90 - a * 1.35, 283 - b, 90 + a * 1.35, 283 + b * 3], fill=P_(c))
    for x, y in ((56, 273), (124, 273), (152, 278), (28, 278), (174, 285)): d.rectangle([x - 5, y - 1, x + 5, y + 2], outline=P_('#6fd0ff')); d.point((x, y), fill=P_('#d8f6ff'))
    return np.asarray(im).copy()
def flamme(a, cx, y0, w, h, f, k):
    for x in range(-w, w + 1):
        X = cx + x
        if 0 <= X < w4:
            q = h * (1 - (x / (w + .5)) ** 2) * (.60 + .40 * math.sin(x * .9 + f * 1.4 + k) * math.sin(x * .37 - f * .8 + k * 2)) + 1
            for y in range(int(q) + 1): u = y / max(q, 1) + .35 * abs(x) / w; a[y0 - y, X] = K('#fff6c4') if u < .28 else K('#ffd24a') if u < .55 else K('#ff8a26') if u < .85 else K('#d8432a')
def bouclier4():
    """le bouclier de planches, avec sa tête taillée : ombré à la main, lumière en haut à gauche"""
    im = Image.new('RGBA', (w4, h4)); d = ImageDraw.Draw(im); q = [(x / 6 - .5, y / 6 - .5) for x, y in OUT]; m = Image.new('L', (w4, h4)); ImageDraw.Draw(m).polygon(q, fill=255); m = np.asarray(m) > 0; rng = np.random.default_rng(3); A = np.zeros((h4, w4, 4), np.uint8); xs = [37, 55, 72, 90, 107, 125, 143]; tint = [0, -8, 6, -4, 5, -10]
    for y, x in zip(*np.nonzero(m)):
        k = min(5, max(0, sum(x >= e for e in xs) - 1)); u = x - xs[k]; b = np.array(K('#a8703f')) + tint[k] * 1.5 + (18 if u == 1 else -34 if u >= xs[k + 1] - xs[k] - 1 else 0) - max(0, x - 100) * .55 - max(0, y - 170) * .35
        if u == 0: b = np.array(K('#3a2030'))
        A[y, x] = (*np.clip(b, 0, 255).astype(int), 255)
    for _ in range(150):  # les veines du bois
        k = rng.integers(6); x = rng.integers(xs[k] + 2, xs[k + 1] - 1); y = rng.integers(84, 215); L = rng.integers(4, 15)
        for yy in range(y, min(y + L, 222)):
            if m[yy, x]: A[yy, x, :3] = np.clip(A[yy, x, :3].astype(int) + (-20 if _ % 3 else 14), 0, 255)
    e = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)); A[e] = (*K('#2a1626'), 255); h = m & ~e & np.roll(e, 1, 0) & (Y4 < 104); A[h] = (*K('#e8b678'), 255); im = Image.fromarray(A, 'RGBA'); d = ImageDraw.Draw(im); R = lambda x0, y0, x1, y1, c: d.rectangle([x0, y0, x1, y1], fill=K(c) + (255,))
    for x0, x1, y in ((46, 134, 114), (49, 131, 166)):
        R(x0, y - 1, x1, y + 7, '#2a1626'); R(x0 + 1, y, x1 - 1, y + 6, '#6b4a48'); R(x0 + 1, y, x1 - 1, y, '#a07a66'); R(x0 + 1, y + 6, x1 - 1, y + 6, '#4a3038')
        for x in (x0 + 7, x0 + 29, x1 - 30, x1 - 8): R(x - 1, y + 2, x + 1, y + 4, '#2f2c3e'); d.point((x - 1, y + 2), fill=K('#b9c2da') + (255,)); d.point((x, y + 2), fill=K('#8790ab') + (255,))
    T = lambda q, c, o=None: d.polygon([(x / 6 - .5, y / 6 - .5) for x, y in q], fill=K(c) + (255,), outline=o and K(o) + (255,))
    T([(452, 692), (530, 772), (550, 772), (628, 692), (662, 862), (616, 946), (578, 982), (502, 982), (464, 946), (418, 862)], '#2a1626'); T([(462, 712), (520, 782), (470, 815)], '#e6bd86'); T([(478, 742), (506, 780), (480, 800)], '#a8754a'); T([(618, 712), (560, 782), (610, 815)], '#c08d5a'); T([(602, 742), (574, 780), (600, 800)], '#85573a')
    T([(476, 782), (540, 776), (540, 870), (484, 880), (430, 862)], '#e0b27a'); T([(604, 782), (540, 776), (540, 870), (596, 880), (650, 862)], '#c18d58'); T([(430, 862), (484, 880), (508, 970), (470, 940)], '#c79860'); T([(650, 862), (596, 880), (572, 970), (610, 940)], '#94643f'); T([(484, 880), (540, 868), (540, 975), (508, 970)], '#d3a067'); T([(596, 880), (540, 868), (540, 975), (572, 970)], '#a87547'); T([(520, 782), (560, 782), (556, 890), (524, 890)], '#ecc592')
    for x in (80, 98): R(x, 137, x + 2, 139, '#1d1424'); d.point((x, 137), fill=(255, 246, 210, 255))
    R(85, 149, 94, 153, '#33202c'); R(86, 149, 89, 149, '#7d6470'); R(89, 154, 90, 158, '#5a3a35'); R(84, 158, 95, 158, '#5a3a35'); return np.asarray(im)
def lv4(t):
    if 'f' not in _bg:
        _bg['f'] = fond4(); _bg['s'] = bouclier4(); E = Image.new('RGBA', (w4, h4)); d = ImageDraw.Draw(E); R = lambda x0, y0, x1, y1, c: d.rectangle([x0, y0, x1, y1], fill=K(c) + (255,)); T = lambda q, c, o=None: d.polygon([(x / 6 - .5, y / 6 - .5) for x, y in q], fill=K(c) + (255,), outline=o and K(o) + (255,))
        R(49, 281, 130, 307, '#241528'); R(50, 282, 129, 306, '#6d6478'); R(50, 282, 129, 283, '#a79db0'); R(50, 285, 129, 285, '#e0a03a'); R(50, 304, 129, 305, '#e0a03a'); R(50, 306, 129, 306, '#8f5a26')
        for x in range(54, 127): y = 295 + round(5 * math.sin((x - 54) / 73 * 4 * 2 * math.pi)); y2 = 590 - y; d.point((x, y), fill=K('#ffd06a') + (255,)); d.point((x, y2), fill=K('#c9882f') + (255,))
        T(ENC, '#33364f', '#17101f'); T([(190, 1408), (372, 1392), (770, 1392), (770, 1404), (372, 1406), (210, 1420)], '#aab4d0'); T([(372, 1410), (770, 1410), (770, 1428), (372, 1428)], '#4c5274'); T([(486, 1500), (516, 1500), (520, 1590), (380, 1650), (372, 1644), (482, 1588)], '#565d80'); R(61, 233, 61, 246, '#17101f'); R(63, 234, 127, 234, '#e0a03a'); R(63, 244, 127, 244, '#e0a03a')
        for x in range(64, 127): y = 239 + round(3 * math.sin((x - 64) * 2 * math.pi / 10.5)); d.point((x, y), fill=K('#ffd06a') + (255,)); d.point((x, 478 - y), fill=K('#c9882f') + (255,))
        d.ellipse([83, 247, 97, 261], fill=K('#241528') + (255,), outline=K('#e0a03a') + (255,)); patte(d, 86, 250, K('#ffd06a') + (255,)); _bg['e'] = np.asarray(E)
    a = _bg['f'].copy(); f = int(t * 12); pal = [K(c) for c in ('#d8432a', '#ff7a26', '#ffab3a', '#ffe07a')]
    v = np.sin(X4 * 1.1 + 2 * np.sin((Y4 - f * 3) * .11)) * .5 + np.sin((Y4 - f * 3) * .23 + X4 * .7) * .5; q = np.clip((v + 1) * 2 + (D4 - .5) * .8, 0, 3.99).astype(int); L = np.array(pal, np.uint8)[q]
    m = (Y4 >= 66) & (Y4 < 187) & (((X4 >= 19) & (X4 < 29)) | ((X4 > 150) & (X4 <= 160))) & (_bg['f'].sum(2) != -1); gd = (Y4 > 112) & ((np.abs(X4 - 34.5) < 15.5) | (np.abs(X4 - 144.5) < 15.5)); m &= ~(gd & (Y4 > 126) & ((np.hypot(X4 - 33, Y4 - 138) < 14) | (np.hypot(X4 - 146, Y4 - 138) < 14) | (Y4 > 150))); a[m] = L[m]
    s_ = (Y4 - 209.) / 40.; x0 = 62 - 62 * s_; m = (Y4 >= 210) & (Y4 < 262); dx = np.minimum(X4, 179 - X4); in_ = m & (dx < 63 - 66 * s_ * 1.0) & (dx > 52 - 92 * s_); v2 = np.sin(X4 * .5 + f * .25) + np.sin(Y4 * 1.3 - f * .4 + X4 * .2); q = np.clip((v2 + 2) + (D4 - .5), 0, 3.99).astype(int); a[in_] = np.array(pal, np.uint8)[q][in_]; ed = m & ~in_ & ((np.roll(in_, 1, 1)) | (np.roll(in_, -1, 1))); a[ed] = K('#c98a55')
    im = Image.fromarray(a); d = ImageDraw.Draw(im)
    for cx, y, w, h in ((20, 191, 8, 24), (159, 191, 8, 24), (3, 212, 17, 46), (176, 212, 17, 46)): b = np.asarray(im).copy(); flamme(b, cx, y, w - 1, h, f, cx); im = Image.fromarray(b); d = ImageDraw.Draw(im); e = K('#1c1222'); d.polygon([(cx - w - 1, y), (cx + w + 1, y), (cx + w * .55, y + w * .7), (cx - w * .55, y + w * .7)], fill=e); d.line([cx - w - 1, y, cx + w + 1, y], fill=K('#a9702f')); d.line([cx - w * .5, y + w * .7, cx - w * .8, y + w * 2.3], fill=e, width=2); d.line([cx + w * .5, y + w * .7, cx + w * .8, y + w * 2.3], fill=e, width=2)
    a = np.asarray(im).copy(); rg = np.random.default_rng(9)
    for k in range(34):  # braises qui montent
        x0_, y0_, sp, ph = rg.uniform(0, 180), rg.uniform(0, 1), rg.uniform(14, 34), rg.uniform(0, 9); y = int(230 - ((t * sp + y0_ * 230) % 230)); x = int(x0_ + 4 * math.sin(t * 1.3 + ph)) % 180; a[y, x] = K('#ffd06a' if k % 3 else '#ff8a26')
    def over(q, dy=0): z = np.roll(q, -dy, 0); mm = z[..., 3] > 0; a[mm] = z[..., :3][mm]
    over(_bg['e']); over(_bg['s'], hop(t, 4)); g = Grid(6, 0); g.im = Image.fromarray(a); g.d = ImageDraw.Draw(g.im); o = K('#1c1222')
    g.poly(box(t, .10, .82, .110, .190), o); g.poly(box(t, .10, .80, .128, .172), K('#9a6238')); g.poly(box(t, -.13, .13, -.015, .315), o); g.poly(box(t, -.115, .115, .0, .30), K('#8793b0')); g.poly(box(t, -.115, -.05, .0, .30), K('#dbe4f5')); g.poly(box(t, -.115, .115, .215, .245), K('#e0a03a')); g.poly(box(t, -.115, .115, .055, .085), K('#e0a03a')); g.poly(box(t, -.03, .04, .125, .175), K('#4fb8ff'))
    im = g.out().copy(); s = P.since(t); sprite(im, DOG2, 12, -96, H - 28 * 12 + 12 - (12 * round(4 * math.sin(min(1, s / .3) * math.pi)) if s < .3 else 0), 0 < s < .12); return im
def draw(L, t): return lv1(t) if L == 1 else lv1(t, True) if L == 2 else lv3(t) if L == 3 else lv4(t)
if __name__ == '__main__':
    import sys; T = [Image.fromarray(draw(L, t)).resize((540, 960), Image.BOX) for L, t in ((1, P.START), (2, -1.4), (3, -.4), (4, .8))]; q = Image.new('RGB', (2160, 960)); [q.paste(s, (i * 540, 0)) for i, s in enumerate(T)]; q.save(sys.argv[1])
