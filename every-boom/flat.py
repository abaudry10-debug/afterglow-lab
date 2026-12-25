"""Versions 1 à 5, sans 3D : gros pixels gris, couleur, pixels plus fins, pixel art 8 bits, puis 16 bits.
Même cadrage que la 3D : les falaises et le sol viennent des décors 6 à 9 réduits à quelques pixels et à quelques couleurs."""
import math, os
import numpy as np, cv2
import plan as P
HERE = os.path.dirname(os.path.abspath(__file__)); PL = os.path.join(HERE, '..', 'film', 'every-boom', 'plates')
K = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.uint8)
BAY = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + .5) / 16
from scene_const import SPR, PAL
EX, EY = 574, 1262                            # le pied de l'explosion à l'écran


class G:
    """une grille de gros pixels ; les coordonnées sont celles de l'image finale"""
    def __init__(s, c, bg): s.c = c; s.w, s.h = -(-P.W // c), -(-P.H // c); s.a = np.empty((s.h, s.w, 3), np.uint8); s.a[:] = K(bg) if isinstance(bg, str) else bg
    def r(s, x0, y0, x1, y1, col): c = s.c; s.a[max(0, round(y0 / c)):max(0, round(y1 / c)), max(0, round(x0 / c)):max(0, round(x1 / c))] = K(col)
    def cell(s, i, j, col):
        if 0 <= j < s.h and 0 <= i < s.w: s.a[j, i] = K(col)
    def disc(s, x, y, r, col, sq=1.):
        Y, X = np.ogrid[:s.h, :s.w]; s.a[((X + .5) * s.c - x) ** 2 + (((Y + .5) * s.c - y) / sq) ** 2 < r * r] = K(col)
    def spr(s, rows, pal, x, y, k=1, dx=None):
        """x, y : coin haut gauche en pixels finaux ; k : cases par pixel de sprite"""
        i0, j0 = round(x / s.c), round(y / s.c)
        for r, row in enumerate(rows):
            for q, ch in enumerate(row):
                if ch in '. ': continue
                o = dx(r, q) if dx else 0; j, i = j0 + r * k, i0 + (q + o) * k
                if i + k > 0 and j + k > 0: s.a[max(j, 0):max(j + k, 0), max(i, 0):max(i + k, 0)] = K(pal[ch])
    def out(s): return np.repeat(np.repeat(s.a, s.c, 0), s.c, 1)[:P.H, :P.W]


def epx(rows):
    A = [list(r) for r in rows]; h, w = len(A), len(A[0]); g = lambda r, q: A[r][q] if 0 <= r < h and 0 <= q < w else '.'; o = [['.'] * (2 * w) for _ in range(2 * h)]
    for r in range(h):
        for q in range(w):
            p, a, b, c, d = A[r][q], g(r - 1, q), g(r, q + 1), g(r, q - 1), g(r + 1, q)
            o[2 * r][2 * q] = a if c == a and c != d and a != b else p; o[2 * r][2 * q + 1] = b if a == b and a != c and b != d else p; o[2 * r + 1][2 * q] = c if d == c and d != b and c != a else p; o[2 * r + 1][2 * q + 1] = d if b == d and b != a and d != c else p
    return [''.join(r) for r in o]
DOG4 = epx(epx(SPR))
DOGB = [".....#.", "....###", "....#e#", "#ss###.", ".#####.", ".#..#.."]
DOGC = [".......a.a..", ".......w.w..", "......wwwww.", "......wwffk.", "......wwffk.", "a...rrrrww..", ".wwwwwwrr...", ".wwwwwww....", ".wggggww....", ".w.w.w.w....", ".a.a.a.a...."]


def hopz(t): return P.hop(t)['z'] * 251
def barz(t):
    h = P.barrel(t); return None if h is None else h * 147
def feet(t): h = P.hop(t); return 1444 - 85 - hopz(t) + (h['press'] * 24 if not h['air'] else 0)
def legs(t):
    a = P.hop(t)['air']; return (lambda r, q, n=1: 0) if not a else None


# ── les explosions à plat : (âge → pixels) ──
def boom_blocks(g, s, C, k):
    """versions 1 et 2 : un carré, une croix, des miettes"""
    c = g.c; i0, j0 = EX // c, (EY - 40) // c; L = [(.0, .10, 1, 0), (.10, .24, 2, 1), (.24, .40, 3, 2), (.40, .58, 4, 3)]
    for a, b, r, col in L:
        if a <= s < b:
            for j in range(-r, r + 1):
                for i in range(-r, r + 1):
                    d = abs(i) + abs(j)
                    if col == 0 or (col == 1 and d <= 3) or (col == 2 and d <= 4 and d != 0) or (col == 3 and d in (5, 6) and (i * 3 + j * 5) % 4 == 0): g.cell(i0 + i, j0 + j - r // 2, C[min(3, col + (d > r) - (col > 0 and d < r - 1))])
def puffs(seed, n, R, up, spread):
    r = np.random.default_rng(seed); a = np.arange(n) * 2.4 + r.uniform(0, 6); d = np.sqrt((np.arange(n) + .5) / n); return [(math.cos(b) * q * spread, -abs(math.sin(b)) * q * spread * 1.05 - r.uniform(0, up), R * r.uniform(.55, 1.05) * (1.15 - .5 * q), r.uniform(0, .13) * q * 1.6, r.uniform(.75, 1.25)) for b, q in zip(a, d)]
P3, P4 = puffs(3, 9, 105, 60, 130), puffs(4, 26, 82, 120, 200)
def boom_puffs(g, s, Q, ramp, fps, life, grow=1., outline=None, seed=1):
    s = math.floor(s * fps) / fps; E = []
    for x, y, r, t0, v in Q:
        u = (s - t0) / (life * v)
        if 0 <= u < 1: e = 1 - (1 - min(1, u * 2.6)) ** 3; E.append((u, EX + x * (.35 + .85 * e) * grow, EY - 40 + y * (.35 + 1.0 * e) * grow - 90 * u * u, r * (.35 + .75 * e) * (1 if u < .55 else 1 - ((u - .55) / .45) ** 1.5 * .9)))
    for lay in range(len(ramp)):              # du plus grand au plus clair : fumée, rouge, orange, jaune, blanc
        for u, x, y, r in sorted(E):
            age, k, rr, dy = u, ramp[lay], [1.10, 1., .82, .62, .40][lay], [0, 0, .08, .14, .20][lay]
            lim = [1.01, .80, .62, .46, .24][lay]
            if age < lim: q = rr * (1 - .35 * (age / lim) ** 2) if lay > 1 else rr; g.disc(x - r * dy * .5, y - r * dy, r * q, k)
    r = np.random.default_rng(seed)           # débris
    for i in range(int(14 * grow) + 4):
        a, v, tl = r.uniform(.35, 2.8), r.uniform(420, 980), r.uniform(.35, .75)
        if s < tl: x, y = EX + math.cos(a) * v * s, EY - 60 - math.sin(a) * v * s + 1150 * s * s; g.r(x - g.c * .5, y - g.c * .5, x + g.c * .6, y + g.c * .6, ramp[2] if i % 3 else ramp[0])


# ── les décors réduits ──
_c = {}
def lin2(a): return np.clip(a, 0, 1) ** (1 / 2.2)
def plate(lv, w, h):
    a = np.load(f'{PL}/v{lv:02d}-ciel.npy').astype(np.float32); al = cv2.resize(a[..., 3], (w, h), interpolation=cv2.INTER_AREA); x = cv2.resize(a[..., :3], (w, h), interpolation=cv2.INTER_AREA); return x / np.maximum(al, 1e-3)[..., None], al
def quant(rgb, pal, dith):
    """vers la palette la plus proche, avec tramage ordonné"""
    h, w = rgb.shape[:2]; b = np.tile(BAY, (h // 4 + 1, w // 4 + 1))[:h, :w, None] - .5; x = rgb + b * dith; p = pal.astype(np.float32) / 255; W_ = np.array([.55, .75, .45]); d = (((x[:, :, None] - p[None, None]) * W_) ** 2).sum(-1); return pal[d.argmin(-1)]
def kpal(rgb, mask, n, seed=1):
    z = rgb[mask].astype(np.float32); cv2.setRNGSeed(seed); _, _, c = cv2.kmeans(z, n, None, (3, 30, .001), 3, cv2.KMEANS_PP_CENTERS); return (np.clip(c, 0, 1) * 255).astype(np.uint8)
def cloud(g, x, y, k, cols, seed=0):
    r = np.random.default_rng(seed); w = k * r.uniform(.9, 1.2)
    B = [(x + (i - 2) * w * .42, y - abs(2 - i) * -w * .10 - r.uniform(0, .16) * w, w * (.40 - .075 * abs(i - 2))) for i in range(5)]
    for q, (dx, dy, m, c) in enumerate(((0, 0, 1.0, cols[0]), (-.05, -.10, .82, cols[1]))):
        T = g.a.copy()
        for a, b, rr in B: g.disc(a + dx * w, b + dy * w, rr * m, c)
        j = int((y + w * .16) / g.c); g.a[j:] = T[j:]
def bg(v):
    if v in _c: return _c[v]
    if v <= 2:
        g = G(40, '#c6c6c6' if v == 1 else '#6cc4f5'); g.r(0, 1120, 1080, 1920, '#8c8c8c' if v == 1 else '#e3a04e')
        if v == 2: g.r(840, 200, 960, 320, '#ffe15a')
    elif v == 3:
        g = G(20, '#6cc4f5'); x, al = plate(6, g.w, g.h); c = lin2(x); m = al > .5; g.disc(880, 270, 82, '#ffe15a'); cloud(g, 300, 560, 260, ('#e8f4ff', '#ffffff'), 2); cloud(g, 760, 720, 190, ('#e8f4ff', '#ffffff'), 4)
        pal = np.array([K(h) for h in ('#a8482c', '#d06a3a', '#e8955a', '#dda356', '#3c8c3a')]); H = np.arange(g.h)[:, None] * 20 > 1120; q = quant(c, pal, 0.); gr = c[..., 1] > c[..., 0] * 1.05; q[H & ~gr] = K('#e0a452'); q[gr] = K('#3c9440'); g.a[m] = q[m]
        r = np.random.default_rng(2); [g.r(a, b, a + 40, b + 20, '#c98a3e') for a, b in zip(r.uniform(0, 1080, 22), r.uniform(1180, 1900, 22))]
    elif v == 4:
        g = G(8, '#5cb8f2'); [g.r(0, y0, 1080, y1, c) for y0, y1, c in ((0, 300, '#3f9be8'), (300, 640, '#5cb8f2'), (640, 900, '#86d0f7'), (900, 1200, '#b4e4fb'))]
        for y in (300, 640, 900): j = y // 8; c = g.a[j + 4, 0].copy(); g.a[j - 2:j, ::2] = c; g.a[j - 3, ::4] = c
        g.disc(880, 270, 92, '#fff2a0'); g.disc(880, 270, 74, '#ffe14a'); [cloud(g, a, b, k, ('#bfe0f5', '#ffffff'), q) for a, b, k, q in ((230, 470, 330, 2), (760, 640, 260, 4), (430, 830, 190, 7))]
        x, al = plate(8, g.w, g.h); c = lin2(x * 1.12); m = al > .5; pal = np.array([K(h) for h in ('#5e2420', '#8c3626', '#b84e2e', '#dc7a44', '#f2b272', '#f7d199', '#d99a4e', '#b9763a', '#1e5a34', '#3c9440', '#7cc850')]); q = quant(c, pal, .05); g.a[m] = q[m]
        e = m & ~np.roll(m, 1, 0) | (m & ~np.roll(m, 1, 1)) | (m & ~np.roll(m, -1, 1)); e[:, 0] = e[:, -1] = False; g.a[e & (np.arange(g.h)[:, None] * 8 < 1150)] = K('#4a1c22')
    else:
        g = G(4, '#000000'); y = np.linspace(0, 1, g.h)[:, None] * np.ones((1, g.w)); S = np.array([K(h) for h in ('#1f5fc4', '#2f7bd8', '#4a98e6', '#6cb4ee', '#93cdf4', '#bfe2f5', '#e8f0e0', '#fbe6c0')]); v_ = np.clip(y * P.H / 1130, 0, 1) ** 1.3 * (len(S) - 1); i = np.minimum(v_.astype(int), len(S) - 2); d = np.tile(BAY, (g.h // 4 + 1, g.w // 4 + 1))[:g.h, :g.w]; g.a = S[i + ((v_ - i) > d)]
        import volume as V; f = np.load(f'{HERE}/cache/fond-jour.npy').astype(np.float32); f = V.film(cv2.resize(cv2.GaussianBlur(cv2.resize(f, (g.w, g.h), interpolation=cv2.INTER_AREA), (0, 0), 2.2), (g.w, g.h))); br = np.clip((f[..., 0] / np.maximum(f[..., 2], .01) - .62) / .30, 0, 1); lum = f.mean(-1); C = np.array([K(h) for h in ('#8fb0dc', '#c4dcf2', '#ffffff')]); k = np.clip((lum - .56) / .26, 0, .999) * 2; ii = np.minimum(k.astype(int), 1); cl = C[ii + ((k - ii) > .35 + .3 * d)]; cm = br > .42; g.a[cm] = cl[cm]
        x, al = plate(8, g.w, g.h); c = lin2(x * 1.15); l = c.mean(-1, keepdims=True); c = np.clip(l + (c - l) * 1.10, 0, 1).astype(np.float32); c = cv2.bilateralFilter(c, 7, .10, 2.2); m = al > .5; q = quant(c, kpal(c, m, 13), .045); g.a[m] = q[m]; e = m & ~np.roll(m, 1, 0); g.a[e & (np.arange(g.h)[:, None] * 4 < 1150)] = K('#3a1820')
    _c[v] = g; return g


BAR4 = ["..kkkkkkk..", ".kmRRRrrdk.", "kkkkkkkkkkk", "kmRRRRrrrdk", "kmRRRRrrrdk", "kkkkkkkkkkk", "kWWWWWwwwgk", "kWWWkWwwwgk", "kWWkkkwwwgk", "kWWkkkwwwgk", "kWWWWWwwwgk", "kkkkkkkkkkk", "kmRRRRrrrdk", "kmRRRRrrrdk", "kkkkkkkkkkk", "kmRRRRrrrdk", ".kkkkkkkkk."]
PB = dict(k='#2a1018', m='#ff9a80', R='#ee3a26', r='#c9231c', d='#8a1420', W='#fff6e4', w='#e0cfb8', g='#a89080')
def barrel_flat(g, v, y0, base=1314):
    y = base - y0
    if v <= 2: g.r(EX - 40, y - 120, EX + 40, y, '#5c5c5c' if v == 1 else '#e0281e')
    elif v == 3: g.r(EX - 50, y - 140, EX + 50, y, '#d8281e'); g.r(EX - 50, y - 90, EX + 50, y - 50, '#fff0d8'); g.r(EX + 30, y - 140, EX + 50, y, '#a01818'); g.r(EX - 10, y - 90, EX + 10, y - 50, '#2a1018')
    else: k = 1 if v == 4 else 1; rows = BAR4 if v == 4 else epx(BAR4); g.spr(rows, PB, EX - 44, y - 136, 1)
def button_flat(g, v, t):
    pr = P.hop(t)['press'] if not P.hop(t)['air'] else 0; x0, x1, yb = 62, 374, 1488; yt = 1414
    if v <= 2: g.r(80, 1440, 360, 1480, '#6a6a6a' if v == 1 else '#f2b80f'); g.r(120, 1400 + 40 * (pr > .5), 320, 1440, '#a8a8a8' if v == 1 else '#e8281e'); return
    c = g.c; n = {3: 40, 4: 24, 5: 20}[v]
    for x in range(x0 // c, x1 // c):
        e = math.sqrt(max(0, 1 - ((x + .5) * c - 218) ** 2 / 157 ** 2)); a, b = int((yt + 22 * (1 - e)) // c), int((yb - 34 * (1 - e)) // c)
        for y in range(a, b): g.cell(x, y, ('#f6c21a' if ((x + y) * c // n) % 2 else '#231c1c') if v > 3 else ('#f6c21a' if (x * c // 40) % 2 else '#231c1c'))
        if v >= 4: g.cell(x, b, '#2a1018'); g.cell(x, a - 1, '#2a1018')
    dy = round(pr * 24)
    for y in range(int((1352 + dy) // c), int(1420 // c)):
        u = ((y + .5) * c - 1352 - dy) / 68; w = 126 * math.sqrt(max(0, min(1, u * 1.5 + .12)))
        for x in range(int((218 - w) // c), int((218 + w) // c) + 1): d = ((x + .5) * c - 218) / 126; g.cell(x, y, '#ff9080' if v > 3 and -.55 < d < -.1 and .15 < u < .4 else '#a01420' if d > .62 or u > .82 else '#ee2a20')
def dog_flat(g, v, t):
    y, air = feet(t), P.hop(t)['air']; c = g.c
    if v <= 2:
        pal = {'#': '#4a4a4a', 'e': '#e0e0e0', 's': '#4a4a4a'} if v == 1 else {'#': '#f2f4f8', 'e': '#23303c', 's': '#f2f4f8'}; rows = DOGB[:-1] + (["#...#.."] if air else [DOGB[-1]]); x = 80
        if v == 2: rows = rows[:3] + ["#ssrrr."] + rows[4:]; pal['r'] = '#d83a30'; pal['s'] = '#ffc83c'
        g.spr(rows, pal, x, y - 240, 1)
    elif v == 3: g.spr(DOGC[:-2] + ([".w..w..w..w.", "a...a..a...a"] if air else DOGC[-2:]), dict(a='#6a7488', w='#eef2f8', f='#5ef0ff', k='#20202c', r='#d83a30', g='#ffc83c'), 100, y - 220, 1)
    else:
        rows, k = (SPR, 2) if v == 4 else (DOG4, 1); n = 1 if v == 4 else 4; sh = (lambda r, q: (-n if q < 8 * n else n) if r >= 12 * n else 0) if air else None; g.spr(rows, PAL, 218 - 128 - 6, y - 14 * 16, k, sh)


RAMP3 = ['#6a4a4a', '#e0481c', '#ff9a28', '#ffe05a', '#ffffff']; RAMP4 = ['#5a4048', '#c8341c', '#ff8a1e', '#ffd84a', '#fffbe0']
FIRE16 = np.array([K(h) for h in ('#1c1016', '#3a1c20', '#5e2820', '#8c3418', '#bc4a14', '#e2701a', '#f89a2a', '#ffc648', '#ffe88a', '#fffbe2', '#4a3c40', '#6e5a58', '#94807a')])
def frame(v, t, sim=None):
    """image complète de la version v à l'instant t. sim : (rgb 0-1, opacité) de l'explosion simulée en 270×480 pour la version 5"""
    g0 = bg(v); g = G.__new__(G); g.__dict__.update(g0.__dict__); g.a = g0.a.copy(); s = t - P.B[v - 1]; z = barz(t); first = t < P.B[0]
    if v >= 4 and z is not None: w = 52 * max(.35, 1 - z / 900); g.r(EX - w, 1308, EX + w, 1320, '#8a5a2c')
    if v == 5 and sim is not None and s >= 0:
        rgb, al = sim; q = quant(np.clip(rgb, 0, 1), FIRE16, .10); d = np.tile(BAY, (g.h // 4 + 1, g.w // 4 + 1))[:g.h, :g.w]; m = al > .30 + .4 * d; g.a[m] = q[m]; e = ~m & (np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)) & (al > .02); g.a[e] = K('#2a141a')
    elif s >= 0 and not first:
        if v <= 2: boom_blocks(g, s, ['#ffffff', '#f0f0f0', '#dedede', '#a0a0a0'] if v == 1 else ['#fffbd8', '#ffe04a', '#ff8a1e', '#e0381c'], 1)
        elif v == 3: boom_puffs(g, s, P3, RAMP3, 12, .72, 1.05)
        else: boom_puffs(g, s, P4, RAMP4, 15, .86, 1.25)
    if z is not None: barrel_flat(g, v, z)
    button_flat(g, v, t); dog_flat(g, v, t); return g.out()


if __name__ == '__main__':
    T = []
    for v in (1, 2, 3, 4, 5):
        for q in ((.02, .15, .3, .5, .85) if v < 5 else (.02, .5, .85)): T.append(cv2.resize(frame(v, P.B[v - 1] + q), (216, 384), interpolation=cv2.INTER_AREA))
    T += [T[-1] * 0] * (-len(T) % 8); cv2.imwrite('/tmp/look/flat.jpg', np.vstack([np.hstack(T[i:i + 8]) for i in range(0, len(T), 8)])[..., ::-1], [1, 92])
