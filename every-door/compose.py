"""Assemble les mondes : chaque porte laisse voir le monde suivant, puis lumière, pluie, neige, textes.
  python compose.py DOSSIER_3D SORTIE [part/parts] [t1,t2,…]   (STEP=n : une image sur n ; SMALL=1 : brouillon 540×960)"""
import math, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import plan as P, retro
cv2.setNumThreads(1); W, H = 1080, 1920; sm, ramp, lerp = P.sm, P.ramp, P.lerp
SRC, OUT = sys.argv[1], sys.argv[2]; STEP = int(os.environ.get('STEP', 1)); GOLD = (255, 210, 63)
def nearest(k, t):  # image 3D calculée la plus proche (brouillon) ou exacte
    n = round(t * P.FPS)
    for d in range(0, 12):
        for q in (n - d, n + d):
            f = f'{SRC}/{k}/{q:04d}.png'
            if os.path.exists(f): return f
    raise FileNotFoundError(f'monde {k}, image {n}')
F32 = np.float32
def bloom(im, thr, amt, tint=(1, 1, 1)):  # im : 0..1 ; halo des hautes lumières, calculé au quart
    s = cv2.resize(im, (270, 480), interpolation=cv2.INTER_AREA); s = np.maximum(s - thr, 0) / (1 - thr); b = cv2.GaussianBlur(s, (0, 0), 5) * .6 + cv2.GaussianBlur(s, (0, 0), 18) * .7; return 1 - (1 - np.clip(im, 0, 1)) * (1 - np.clip(cv2.resize(b, (W, H)) * amt * np.array(tint, F32), 0, 1))
def curve(im, c, sat):  # contraste en S et saturation
    x = np.clip(im, 0, 1); x = x + c * (x - .5) * (1 - np.abs(2 * x - 1)) * 1.0 + 0; l = x @ np.array([.3, .59, .11], F32); return np.clip(l[..., None] + (x - l[..., None]) * sat, 0, 1).astype(F32)
_r = np.random.default_rng(3); DROPS = _r.random((620, 4)); FLAKES = _r.random((420, 5))
def rain(im, t):
    c = P.cam(t); lay = Image.new('L', (W, H), 0); d = ImageDraw.Draw(lay)
    for x, y, z, q in DROPS:
        v = 2.2 + 2.6 * z; yy = ((y + t * v) % 1.25 - .12) * H; xx = ((x + .04 * t * v) % 1.1 - .05) * W; L = 50 + 150 * z; d.line([(xx, yy), (xx - L * .07, yy - L)], fill=int(26 + 62 * z * q), width=1 + int(2.4 * z))
    for x, y, z, q in DROPS[:200]:  # éclaboussures sur les dalles
        u = (t * 3 + q * 7) % 1; n = int(t * 3 + q * 7); a = (x * 977 + n * .618) % 1; b = (y * 631 + n * .414) % 1; yy = H * (.60 + .40 * b ** 1.2); s = (6 + 34 * b) * u; xx = W * (.5 + (a - .5) * (.35 + 1.1 * b)); d.ellipse([xx - s, yy - s * .32, xx + s, yy + s * .32], outline=int(120 * (1 - u)), width=2)
    a = np.asarray(lay, F32)[..., None] / 255; return 1 - (1 - im) * (1 - a * np.array([.78, .92, 1.], F32))
def snow(im, t):
    lay = np.zeros((H, W), F32); im8 = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im8); far = P.camx(t)
    for x, y, z, q, p in FLAKES:
        dep = 1 - ((z + far * .11) % 1); s = 1.6 + 1.6 / (dep + .12); k = .30 + .5 / (dep + .18); xx = W / 2 + ((x + .05 * math.sin(t * 1.5 + p * 9)) % 1 - .5) * W * k * 1.6; yy = H * .42 + (((y + t * .22) % 1) - .5) * H * k * 1.4; a = int(235 * min(1, 4 * (1 - dep), 6 * dep) * (.5 + .5 * q)); d.ellipse([xx - s, yy - s, xx + s, yy + s], fill=a)
    a = np.asarray(im8.filter(ImageFilter.GaussianBlur(1.2)), F32)[..., None] / 255; return im * (1 - a) + a * np.array([1., .97, .95], F32)
LOOK = {5: (.30, 1.0, .62, .75), 6: (.26, 1.16, .86, .35), 7: (.34, 1.22, .50, .85), 8: (.40, 1.22, .72, .5), 9: (.50, 1.0, .84, .5), 10: (.38, 1.06, .84, .4), 11: (.34, 1.05, .88, .4)}  # contraste, saturation, seuil et force du halo
def layer(k, t):
    """monde k à l'instant t : couleur (float 0..1) et opacité ; la transparence = l'ouverture de la porte suivante (ou l'écran)"""
    if k < 5: im, h = retro.frame(k, t); im = np.asarray(im, F32) / 255; a = 1 - np.asarray(h, F32) / 255; return (bloom(im, .86, .3) if k == 4 else im), a
    im = Image.open(nearest(k, t)).convert('RGBA').resize((W, H), Image.LANCZOS); x = np.asarray(im, F32) / 255; a = x[..., 3]; x = x[..., :3]; c, s, thr, amt = LOOK[k]; x = curve(x, c, s); x = bloom(x, thr, amt)
    if k == 5: x = rain(x, t)
    if k == 6: x = snow(x, t)
    return x.astype(F32), a
def inroom(t):
    x, a = layer(11, t); import sets_room as S; q = S.screen_quad(t).astype(F32); wide = 4 / 3 / (9 / 16); tt = t - P.DUR; im, tr_ = retro.raw(0, tt, wide, dog=t > S.LEAP1 - .02); h, w = im.shape[:2]
    if np.any(tr_):  # la première porte s'ouvre déjà : on voit la prairie, comme à l'image 0
        im = np.where(np.asarray(tr_)[..., None] > 0, cv2.resize(retro.raw(1, tt, wide)[0].astype(F32), (w, h), interpolation=cv2.INTER_NEAREST), im)
    k = 12; big = cv2.resize(im.astype(F32), (w * k, h * k), interpolation=cv2.INTER_NEAREST); f = 1 - ramp(t, 23.55, 23.9)
    yy = np.arange(h * k); sc = 1 - f * .30 * (np.cos(yy / k * 2 * math.pi * 2) * .5 + .5); big *= sc[:, None, None].astype(F32); big = big * (1 + .25 * f) + f * np.array([.012, .035, .02], F32); xx = np.linspace(-1, 1, w * k); vg = 1 - f * .45 * (np.abs(xx)[None] ** 6 + np.abs(np.linspace(-1, 1, h * k))[:, None] ** 6); big *= vg[..., None].astype(F32)
    M = cv2.getPerspectiveTransform(np.array([[0, 0], [w * k, 0], [w * k, h * k], [0, h * k]], F32), q); scr = cv2.warpPerspective(big, M, (W, H), flags=cv2.INTER_AREA if f > .5 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); g = f * (.10 + .05 * math.sin(t * 40)); s2 = cv2.GaussianBlur(cv2.resize(scr * (1 - a[..., None]), (270, 480)), (0, 0), 9); o = x * a[..., None] + scr * (1 - a[..., None]) + cv2.resize(s2, (W, H)) * .8 * f
    u = t - S.LEAP1 + .03  # il traverse la vitre : l'écran éclabousse en pixels
    if 0 < u < .6:
        c = q.mean(0); r = np.random.default_rng(8); sz = np.linalg.norm(q[0] - q[1])
        for i in range(90):
            an, v, col = r.uniform(0, 6.28), r.uniform(.25, 1.3), [(1, .42, .1), (.2, .95, .4), (1, 1, 1), (1, .94, .84)][i % 4]; e = 1 - math.exp(-u * 6); px, py = c[0] + math.cos(an) * v * sz * e * .8, c[1] + math.sin(an) * v * sz * e * .7 + 500 * u * u; s_ = sz * .028 * (1 - u / .6) * r.uniform(.6, 1.5)
            x0, x1, y0, y1 = [int(max(0, min(m, z))) for z, m in ((px - s_, W), (px + s_, W), (py - s_, H), (py + s_, H))]; o[y0:y1, x0:x1] = col
    return o
def radial(im, amt):  # filé de vitesse au passage d'une porte
    acc = im.copy(); n = 25
    for i in range(1, n): s = 1 + amt * i / n; M = np.array([[s, 0, W / 2 * (1 - s)], [0, s, 900 * (1 - s)]], F32); acc += cv2.warpAffine(im, M, (W, H), borderMode=cv2.BORDER_REPLICATE)
    y, x = np.mgrid[0:H, 0:W]; m = np.clip((np.hypot((x - W / 2) / 540, (y - 900) / 960) - .35) * 1.6, 0, 1)[..., None].astype(F32); return im * (1 - m) + acc / n * m
# ── textes ──
FD = os.environ.get('CLIPS_FONTS', '/usr/share/fonts/opentype/inter') + '/InterDisplay-%s.otf'; _fc, _tc = {}, {}
def font(w, s): return _fc.setdefault((w, s), ImageFont.truetype(FD % w, s))
def label(s, size, col, w='Black', ls=0):
    k = (s, size, col, w, ls)
    if k not in _tc:
        f = font(w, size); st = round(size * .065); wd = sum(f.getlength(c) + ls for c in s) - ls if ls else f.getlength(s); pad = 60; im = Image.new('RGBA', (int(wd) + 2 * pad, size + 2 * pad), (0, 0, 0, 0)); sh = Image.new('L', im.size, 0); y = pad + size
        def put(d, **kw):
            if ls: x = pad; [(d.text((x + sum(f.getlength(q) + ls for q in s[:i]), y), c, font=f, anchor='ls', **kw)) for i, c in enumerate(s)]
            else: d.text((pad, y), s, font=f, anchor='ls', **kw)
        put(ImageDraw.Draw(sh), fill=215, stroke_width=st, stroke_fill=215); sh = sh.filter(ImageFilter.GaussianBlur(13)); im.putalpha(0); base = Image.new('RGBA', im.size, (8, 6, 20, 0)); base.putalpha(sh); d = ImageDraw.Draw(base); put(d, fill=(16, 14, 30, 255), stroke_width=st, stroke_fill=(16, 14, 30, 255)); put(d, fill=col); _tc[k] = base
    return _tc[k]
def text(im, s, x, y, size, col=(255, 255, 255), a=1., sc=1., w='Black', ls=0, align='c'):
    if a <= .01 or sc <= .01: return
    l = label(s, size, tuple(col), w, ls); L = l if abs(sc - 1) < .004 else l.resize((max(1, round(l.width * sc)), max(1, round(l.height * sc))), Image.BICUBIC); ax = {'c': .5, 'l': 60 / l.width, 'r': 1 - 60 / l.width}[align]; px, py = round(x - L.width * ax), round(y - (60 + size) / l.height * L.height)
    if a < 1: L = L.copy(); L.putalpha(L.getchannel('A').point(lambda v: int(v * a)))
    im.paste(L, (px, py), L)
pop = lambda u: 0 if u < 0 else 1 + .28 * math.exp(-u * 11) * math.cos(u * 26)
def texts(im, t):
    a = 1 if t > 23.8 else 1 - ramp(t, 3.7, 4.0)
    if a > 0: text(im, 'Every door', 540, 258, 118, a=a); text(im, 'makes the game more real.', 540, 358, 77, GOLD, a=a)
    n = sum(t >= P.CROSS[k] for k in range(1, 11)); since = t - P.CROSS[n] if n else 9; ca = 1 - ramp(t, 18.3, 18.6)
    if n < 11 and ca > 0:
        y = 1560; two = n > 9
        text(im, 'DOOR', 448 if two else 486, y - 70, 40, a=ca, w='ExtraBold', ls=6, align='r'); text(im, str(n), 540, y, 150, a=ca, sc=pop(since)); text(im, '/ 11', 640 if two else 600, y - 70, 40, a=ca, w='ExtraBold', ls=2, align='l')
        if n: text(im, P.NAMES[n], 540, y + 88, 64, GOLD, a=ca * min(1, since / .08), sc=pop(since - .04) or 1)
        d = ImageDraw.Draw(im, 'RGBA')
        for i in range(11): x = 250 + i * 53.5; d.rounded_rectangle([x, y + 122, x + 44, y + 134], 6, fill=(*GOLD, int(255 * ca)) if i < n else (255, 255, 255, int(110 * ca)))
    b = min(ramp(t, 19.95, 20.05), 1 - ramp(t, 21.5, 21.7))
    if b > 0: text(im, 'DOOR 11 / 11', 540, 236, 44, a=b, w='ExtraBold', ls=6); text(im, 'REAL LIFE.', 540, 366, 128, a=b, sc=pop(t - 19.95), col=GOLD)
    b = min(ramp(t, 22.0, 22.08), 1 - ramp(t, 23.45, 23.6)); text(im, 'Or is it?', 540, 330, 128, a=b, sc=pop(t - 22.0))
def frame(t):
    if t >= 19.5:
        o = inroom(t); e = 3.2 * math.exp(-(t - 19.5) * 4.2); w = math.exp(-(t - 19.5) * 6.5) if t < 21 else 0; o = o * (1 + e) * (1 - w) + w * np.array([1., .975, .92], F32); fin = 1 - ramp(t, 23.4, 23.9)
        if fin > 0: g = np.random.default_rng(round(t * 30)).normal(0, .016, (H // 2, W // 2)).astype(F32); o = o + cv2.resize(g, (W, H))[..., None] * fin
    else:
        k = P.world(t); x, a = layer(k, t); o = x
        if k < 10 and t > P.topen(k + 1) and a.min() < .99:
            y, b = layer(k + 1, t); o = x * a[..., None] + y * (1 - a[..., None])
            if P.CROSS[k + 1] - .02 < t:  # la porte s'illumine quand Pixel la franchit
                u = t - P.CROSS[k + 1]; o = o + (.32 * math.exp(-max(u, 0) * 9)) * (1 - a[..., None])
        for j in range(1, 11):
            u = t - P.T[j]
            if abs(u) < .14: v = 1 - abs(u) / .14; o = radial(o, .10 * v)
        if k == 10: w = ramp(t, 18.95, 19.47) ** 1.6; o = o * (1 + 1.5 * w) * (1 - w) + w * np.array([1., .975, .92], F32)
    im = Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype(np.uint8)); texts(im, t); return im
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); part, parts = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/')); todo = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else [i / P.FPS for i in range(0, P.NF, STEP)][part::parts]
    for t in todo:
        n = round(t * P.FPS); im = frame(t)
        if os.environ.get('SMALL'): im = im.resize((540, 960), Image.LANCZOS)
        im.save(f'{OUT}/{n // STEP if len(sys.argv) <= 4 else n:04d}.jpg', quality=97 if not os.environ.get('SMALL') else 90, subsampling=0)
