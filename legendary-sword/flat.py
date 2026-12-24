"""Les niveaux 1 à 4, en gros pixels : gris, couleur, une lame, pixel art. Tout est posé sur une grille grossière, sans lissage."""
import math
import numpy as np
from PIL import Image, ImageDraw
import plan as P
W, H = 1080, 1920
DOG = ["..........aa.aa.", "..........ba.ba.", ".........aaaaaa.", ".........acccca.", ".........addedaa", ".........addfdca", "....agghgabbbbaa", "ca.aahhhhiiiiaa.", "..aacccccccga...", "...adddddddda...", "...abbbbbbbba...", "...aaaaaaaaaab..", "....abab..abab..", "....aaaa..aaaa.."]
PAL = dict(a="#14101c", b="#7d8799", c="#dde4ef", d="#a9b3c4", e="#e8ffff", f="#5ef0ff", g="#ffcf4a", h="#c9912a", i="#c0423b")
def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def grey(c): v = int(.3 * c[0] + .59 * c[1] + .11 * c[2]); return (v, v, v)
class Grid:
    def __init__(s, cell, bg): s.c = cell; s.im = Image.new('RGB', (-(-W // cell), -(-H // cell)), bg); s.d = ImageDraw.Draw(s.im)
    def q(s, p): return [(math.floor(x / s.c + .5), math.floor(y / s.c + .5)) for x, y in p]
    def rect(s, x0, y0, x1, y1, c): (a, b), (e, f) = s.q([(x0, y0), (x1, y1)]); (s.d.rectangle([a, b, e - 1, f - 1], fill=c) if e > a and f > b else None)
    def poly(s, p, c): s.d.polygon([(x / s.c - .5, y / s.c - .5) for x, y in p], fill=c)
    def line(s, p, w, c): s.d.line([(x / s.c - .5, y / s.c - .5) for x, y in p], fill=c, width=max(1, round(w / s.c)))
    def out(s): return np.asarray(s.im.resize((s.im.width * s.c, s.im.height * s.c), Image.NEAREST).crop((0, 0, W, H)))
AN = [(180, 1094), (766, 1094), (766, 1184), (700, 1200), (640, 1210), (628, 1290), (720, 1350), (720, 1378), (372, 1378), (372, 1350), (455, 1290), (445, 1215), (330, 1196), (250, 1150)]  # le profil de l'enclume, en pixels de l'image
def hops(t): s = P.since(t); return 34 * math.exp(-s * 7) * abs(math.sin(s * 17))
def dog(img, t, g=False, joy=0.):
    s = P.since(t); j = 60 * math.sin(min(1, s / .30) * math.pi) * (s < .30) + joy; k = 18; x0, y0 = 36, 1777 - 14 * k - int(j // 6 * 6)
    for r, row in enumerate(DOG):
        for q, ch in enumerate(row):
            if ch != '.':
                c = rgb(PAL[ch]); c = grey(c) if g else c
                if ch in 'ef' and 0 < s < .12: c = grey(rgb('#454d5e')) if g else rgb('#454d5e')  # il cligne des yeux au choc
                img[max(0, y0 + r * k):y0 + r * k + k, x0 + q * k:x0 + q * k + k] = c
def hammer_px(t, pts): M = P.hammer(t); x, y, _ = P.project(4.0, [(M @ np.array([a, 0, b, 1]))[:3] for a, b in pts]); return list(zip(x, y))
def boxy(t, a0, a1, b0, b1): return hammer_px(t, [(a0, b0), (a1, b0), (a1, b1), (a0, b1)])
def stick(g, c, dk, dy=0., x=0., fall=0.):
    y = 1094 - dy - fall; R = lambda x0, y0, x1, y1, col: g.rect(x0 + x, y + y0, x1 + x, y + y1, col)
    R(216, -54, 486, 0, c); R(432, -72, 720, 0, c); R(666, -54, 918, 0, c); R(702, -108, 774, -54, c); R(756, -144, 828, -90, c)
    if dk: R(216, -18, 486, 0, dk); R(486, -18, 666, 0, dk); R(666, -18, 918, 0, dk)
def lv1(t, colour=False):
    C = dict(bg='#8ec5ff', gr='#5a4a9c', an='#3a4160', st='#a8642e', sd='#7b431b', hd='#dfe6f2', hs='#c07a3c', bl='#8b5a34') if colour else dict(bg='#d2d2d2', gr='#a2a2a2', an='#5c5c5c', st='#808080', sd=None, hd='#707070', hs='#8c8c8c', bl='#848484'); C = {k: v and rgb(v) for k, v in C.items()}
    g = Grid(18, C['bg']); g.rect(0, 1351, W, H + 40, C['gr']); g.rect(360, 1378, 720, 1674, C['bl']); g.rect(216, 1094, 756, 1188, C['an']); g.rect(432, 1180, 648, 1310, C['an']); g.rect(360, 1300, 720, 1380, C['an'])
    e = t - P.END; fall = 0.
    if 0 <= e < 2.4:
        u = P.FALL - P.END; fall = 1500 * (1 - (e / u) ** 2) if e < u else 0
        q = e - u
        for a, b, h in ((0, .34, 130), (.34, .54, 40)): fall += h * 4 * ((q - a) / (b - a)) * (1 - (q - a) / (b - a)) if a <= q < b else 0
    stick(g, C['st'], C['sd'], hops(t) if e < 0 else 0, 0, fall); g.poly(boxy(t, .08, .80, .11, .19), C['hs']); g.poly(boxy(t, -.115, .115, -.01, .30), C['hd']); im = g.out().copy(); joy = 0.
    if e > P.FALL - P.END: v = (e - P.FALL + P.END) % .42 / .42; joy = 130 * 4 * v * (1 - v) * (t < 23.9)
    dog(im, t, not colour, joy)
    if e > P.FALL - P.END + .12:  # un cœur en gros pixels
        a = min(1, (e - P.FALL + P.END - .12) / .15); k = int(18 * a); hx, hy = 262, 1250 - int((e - .9) * 40 // 6 * 6); HE = ["01100110", "11111111", "11111111", "11111111", "01111110", "00111100", "00011000"]
        if k > 3 and t < 23.85: [im.__setitem__((slice(hy + r * k, hy + r * k + k), slice(hx + q * k - 4 * k, hx + q * k - 3 * k)), (232, 66, 86)) for r, row in enumerate(HE) for q, ch in enumerate(row) if ch == '1']
    return im
def lv3(t):
    g = Grid(18, rgb('#8ec5ff')); g.rect(0, 1351, W, H + 40, rgb('#5a4a9c')); g.rect(0, 1351, W, 1375, rgb('#7565bd')); g.rect(360, 1378, 720, 1674, rgb('#8b5a34')); g.rect(360, 1378, 720, 1402, rgb('#b0763f')); g.poly(AN, rgb('#3a4160')); g.rect(192, 1094, 766, 1118, rgb('#5d678c')); y = 1056 - hops(t)
    g.poly([(320, y - 42), (930, y - 42), (1040, y + 4), (930, y + 40), (320, y + 40)], rgb('#cfd9ea')); g.poly([(320, y - 42), (930, y - 42), (1000, y - 14), (320, y - 14)], rgb('#f4f8ff')); g.rect(96, y - 18, 312, y + 24, rgb('#7b431b')); g.rect(288, y - 96, 336, y + 96, rgb('#ffc93c')); g.rect(72, y - 36, 120, y + 36, rgb('#ffc93c'))
    g.poly(boxy(t, .08, .80, .125, .175), rgb('#c07a3c')); g.poly(boxy(t, -.10, .10, 0, .29), rgb('#b7c2d8')); g.poly(boxy(t, -.10, .10, .20, .29), rgb('#e6edf9')); im = g.out().copy(); dog(im, t); return im
_bg = {}
def lv4(t):
    c = 6; rng = np.random.default_rng(7); K = lambda h: rgb(h)
    if 'b' not in _bg:
        g = Grid(c, K('#4a3f86')); gw = g.im.width; n = 0
        for r, y in enumerate(range(0, 226, 10)):  # le mur de briques
            for x in range(-18 + (r % 2) * 9, gw, 18): q = ['#6b5fb0', '#7567bb', '#6156a4', '#5a4f9b'][rng.integers(4)]; g.d.rectangle([x, y, x + 16, y + 8], fill=K(q)); g.d.line([x, y, x + 16, y], fill=K('#8d80d0')); n += 1
        g.d.rectangle([0, 225, gw, 320], fill=K('#3f3a78'))
        for r, y in enumerate(range(226, 320, 12)):
            for x in range(-30 + (r % 2) * 15, gw, 30): g.d.rectangle([x, y, x + 28, y + 10], fill=K(['#4a4488', '#443e80', '#514a92'][rng.integers(3)])); g.d.line([x, y, x + 28, y], fill=K('#6660aa'))
        cx, R = 90, 42  # l'âtre
        for y in range(105, 226):
            for x in range(cx - 60, cx + 61):
                d = math.hypot(x - cx, min(0, y - 158)) if y < 158 else abs(x - cx)
                if d < R: g.im.putpixel((x, y), K('#2a1f45') if d < R - 2 else K('#1b1430'))
                elif d < R + 12: a = math.atan2(y - 158, x - cx) if y < 158 else 0; k = (int(a * 7) if y < 158 else y // 12); g.im.putpixel((x, y), K(['#b9add9', '#a498cc'][k % 2]) if d < R + 10 else K('#6f63a4'))
        g.d.rectangle([24, 214, 156, 226], fill=K('#a498cc')); g.d.line([24, 214, 156, 214], fill=K('#d9cff2')); g.d.rectangle([0, 0, gw, 9], fill=K('#8a5630')); g.d.line([0, 9, gw, 9], fill=K('#5c351c')); g.d.rectangle([166, 0, 176, 226], fill=K('#8a5630')); g.d.line([166, 0, 166, 226], fill=K('#b5773f')); [g.d.line([169 + k % 3 * 2, 14 + k * 21, 169 + k % 3 * 2, 26 + k * 21], fill=K('#6b4022')) for k in range(10)]
        for x, L in ((8, 34), (16, 44)): g.d.line([x, 60, x, 60 + L], fill=K('#8a5630'), width=2); g.d.rectangle([x - 4, 60 + L, x + 4, 66 + L], fill=K('#aab4cc')); g.d.line([x - 4, 60 + L, x + 4, 60 + L], fill=K('#dde4ef'))
        _bg['b'] = g.im
    g = Grid(c, 0); g.im = _bg['b'].copy(); g.d = ImageDraw.Draw(g.im); f = int(t * 12)
    for x in range(52, 129):  # le feu
        h = 34 * (1 - ((x - 90) / 40) ** 2) * (.62 + .38 * math.sin(x * .55 + f * 1.3) * math.sin(x * .21 - f * .9)) + 5
        for y in range(int(213 - h * 1.25), 214): u = (213 - y) / max(h * 1.25, 1); g.im.putpixel((x, y), K('#fff2a8') if u < .30 else K('#ffc23a') if u < .55 else K('#ff8a1e') if u < .8 else K('#e2461c'))
    for y in range(226, 300):  # lueur du feu sur le sol, tramée
        for x in range(30, 150):
            if (x + y) % 2 == 0 and math.hypot(x - 90, (y - 226) * 1.6) < 50 + 3 * math.sin(f): r_, g_, b_ = g.im.getpixel((x, y)); g.im.putpixel((x, y), (min(255, r_ + 70), min(255, g_ + 34), b_))
    g.rect(360, 1378, 720, 1674, K('#8a5630')); g.rect(360, 1378, 720, 1390, K('#c58a4e'))
    for k in range(4): g.rect(372 + k * 90, 1396, 378 + k * 90, 1668, K('#6b4022')); g.rect(400 + k * 86, 1430 + k * 37 % 90, 424 + k * 86, 1436 + k * 37 % 90, K('#6b4022'))
    g.rect(360, 1450, 720, 1468, K('#59637f')); g.rect(360, 1600, 720, 1618, K('#59637f')); [g.rect(380 + k * 76, 1454, 392 + k * 76, 1466, K('#aab4cc')) for k in range(5)]
    g.poly(AN, K('#39405c')); g.poly([(180, 1094), (766, 1094), (766, 1130), (300, 1130)], K('#59637f')); g.rect(186, 1094, 766, 1104, K('#c6d0e4')); g.poly([(470, 1210), (520, 1210), (520, 1290), (430, 1345), (390, 1345), (470, 1290)], K('#59637f')); g.rect(372, 1350, 720, 1358, K('#8793b0')); y = 1050 - hops(t)
    g.poly([(320, y - 44), (900, y - 44), (1046, y + 2), (900, y + 42), (320, y + 42)], K('#2b2740')); g.poly([(326, y - 38), (898, y - 38), (1030, y + 2), (326, y + 2)], K('#eef4ff')); g.poly([(326, y + 2), (1030, y + 2), (898, y + 36), (326, y + 36)], K('#9fb0cf')); g.rect(330, y - 8, 880, y + 4, K('#7d8cb0')); g.rect(330, y - 32, 840, y - 26, K('#ffffff')); sh = (t * 900) % 1500 + 250; g.poly([(sh, y - 38), (sh + 40, y - 38), (sh + 6, y + 36), (sh - 34, y + 36)], K('#ffffff')) if sh < 850 else None
    g.rect(108, y - 22, 300, y + 22, K('#2b2740')); [g.rect(114 + k * 24, y - 16, 132 + k * 24, y + 16, K('#a8622f' if k % 2 else '#7b431b')) for k in range(8)]
    g.rect(276, y - 104, 336, y + 104, K('#2b2740')); g.rect(282, y - 98, 330, y + 98, K('#e0a02a')); g.rect(282, y - 98, 300, y + 98, K('#ffdf70')); g.rect(288, y - 18, 324, y + 18, K('#d8343f')); g.rect(294, y - 12, 306, y, K('#ffb0a8')); g.rect(60, y - 40, 120, y + 40, K('#2b2740')); g.rect(66, y - 34, 114, y + 34, K('#e0a02a')); g.rect(66, y - 34, 84, y + 34, K('#ffdf70'))
    g.poly(boxy(t, .07, .81, .115, .185), K('#2b2740')); g.poly(boxy(t, .08, .80, .127, .173), K('#b97a44')); g.poly(boxy(t, -.115, .115, -.01, .30), K('#2b2740')); g.poly(boxy(t, -.10, .10, .005, .285), K('#8793b0')); g.poly(boxy(t, -.10, -.03, .005, .285), K('#c6d0e4')); g.poly(boxy(t, -.10, .10, .20, .23), K('#59637f')); g.poly(boxy(t, -.10, .10, .06, .09), K('#59637f'))
    im = g.out().copy(); dog(im, t); return im
def draw(L, t): return lv1(t) if L == 1 else lv1(t, True) if L == 2 else lv3(t) if L == 3 else lv4(t)
if __name__ == '__main__':
    import sys; S = [Image.fromarray(draw(L, t)).resize((360, 640)) for L, t in ((1, 0.), (2, .9), (3, 1.9), (4, 3.2), (1, 22.7))]; q = Image.new('RGB', (1800, 640)); [q.paste(s, (i * 360, 0)) for i, s in enumerate(S)]; q.save(sys.argv[1])
