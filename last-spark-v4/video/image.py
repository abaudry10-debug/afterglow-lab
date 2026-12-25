# Outils d'image partagés : lecture des prises, étalonnage, fil de fer sur le bord de l'onde, textes, traits de lumière.
import json, math
from functools import lru_cache
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from timeline import *
cv2.setNumThreads(1); W, H = 1080, 1920
SANS = '/usr/share/fonts/opentype/inter/InterDisplay-'
clamp = lambda x: max(0., min(1., x)); smooth = lambda x: (lambda q: q * q * (3 - 2 * q))(clamp(x)); ramp = lambda t, a, b: smooth((t - a) / (b - a)); out3 = lambda x: 1 - (1 - clamp(x)) ** 3; lerp = lambda a, b, k: a + (b - a) * k
pop = lambda x: 1 + 2.2 * (clamp(x) - 1) ** 3 + 1.2 * (clamp(x) - 1) ** 2      # arrive avec un petit rebond
bgr = lambda c: np.array(c[::-1], np.float32)

# ── images des prises ──
@lru_cache(None)
def track(root, name): return {round(q['t'] * 30): q for q in json.load(open(f'{root}/{name}/track.json'))}
def nearest(root, name, T): d = track(root, name); return min(max(round(T * 30), min(d)), max(d))      # numéro de l'image filmée à l'instant T de la prise
def picture(root, name, k): im = cv2.imread(f'{root}/{name}/{k:04d}.jpg'); return im if im is not None else np.zeros((H // 2, W // 2, 3), np.uint8)
fit = lambda im: im if im.shape[:2] == (H, W) else cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); VIG = (1 - .13 * np.clip((((xx - W / 2) / (W * .72)) ** 2 + ((yy - H * .46) / (H * .66)) ** 2) - .35, 0, 1))[..., None]
def grade(x):   # halo doux des lumières, contraste léger, vignettage
    s = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA); l = s.max(axis=2, keepdims=True); hi = s * np.clip((l - .74) / .26, 0, 1) ** 1.5
    g = cv2.resize(.40 * cv2.GaussianBlur(hi, (0, 0), 4) + .34 * cv2.GaussianBlur(hi, (0, 0), 16), (W, H)) * .42; x = 1 - (1 - np.clip(x, 0, 1)) * (1 - np.clip(g, 0, 1))
    x = x + .22 * (x - x * x) * (2 * x - 1); l = x.mean(axis=2, keepdims=True); return np.clip((l + (x - l) * 1.10) * VIG, 0, 1)
def wired(x, root, name, k, amount, col):   # sur le bord de l'onde, l'image du jeu laisse place à la vue fil de fer du moteur
    m = picture(root, name + '_mask', k).max(axis=2)
    if amount <= 0 or m.max() < 12: return x
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR).astype(np.float32)[..., None] / 255 * amount; w = fit(picture(root, name + '_wire', k)).astype(np.float32) / 255
    c = bgr(col); l = w.max(axis=2, keepdims=True); ln = np.minimum(w * .85 + l * c * .75, 1.05); s = cv2.resize(ln * m, (W // 4, H // 4), interpolation=cv2.INTER_AREA); g = cv2.resize(cv2.GaussianBlur(s, (0, 0), 5), (W, H))
    return x * (1 - m) + (x * .20 + c * .035 + ln * (1 - x * .20)) * m + g * .50 * (1 - np.clip(x, 0, 1))
def project(tr, p):   # un point du monde -> l'image, avec la caméra enregistrée pendant la prise
    c = tr['cam']; d = np.array(p, float) - c[:3]; x, y, z = d @ c[3:6], d @ c[6:9], d @ c[9:12]; f = H / 2 / math.tan(math.radians(tr['fov'] / 2)); return (W / 2 - x / z * f, H / 2 + y / z * f) if z < -.1 else None

# ── textes et dessins ──
@lru_cache(None)
def font(p, s): return ImageFont.truetype(p, s)
def width(tx, f, tr): return sum(f.getlength(c) + tr for c in tx) - tr
@lru_cache(None)
def glyphs(tx, s, tr=0., w='Bold', pad=60):   # masque net et ombre douce
    f = font(f'{SANS}{w}.otf', s); asc, desc = f.getmetrics(); m = Image.new('L', (int(width(tx, f, tr)) + 2 * pad, asc + desc + 2 * pad), 0); d = ImageDraw.Draw(m); x = pad
    for c in tx: d.text((x, pad), c, 255, f); x += f.getlength(c) + tr
    a = np.asarray(m, np.float32) / 255; return a, np.minimum(1, cv2.GaussianBlur(a, (0, 0), 14) * 1.5 + cv2.GaussianBlur(a, (0, 0), 4) * .5)
def stamp(im, A, cx, cy, op=1., col=WHITE, shadow=.62, scale=1.):
    a, s = A
    if op <= 0 or scale <= .02: return
    if abs(scale - 1) > .002: a, s = [cv2.resize(q, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR) for q in (a, s)]
    h, w = a.shape; x0, y0 = round(cx - w / 2), round(cy - h / 2); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if X1 <= X0 or Y1 <= Y0: return
    a = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * op; s = s[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * op * shadow; r = im[Y0:Y1, X0:X1]; r *= 1 - s * (1 - bgr((.05, .08, .16))); r *= 1 - a; r += a * bgr(col)
def rounded(x0, y0, x1, y1, r):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).rounded_rectangle((x0, y0, x1, y1), r, 255); return np.asarray(m, np.float32) / 255
def beam(im, pts, col, op, w=4):   # trait de lumière
    if op <= 0: return
    m = np.zeros((H, W), np.uint8); cv2.polylines(m, [np.int32(np.array(pts) * 8)], False, 255, w, cv2.LINE_AA, 3); a = m.astype(np.float32) / 255
    g = cv2.resize(cv2.GaussianBlur(cv2.resize(a, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), 3.2), (W, H))[..., None] * 1.8 * op; a = a[..., None] * op; c = bgr(col); im[:] = im + g * c * (1 - im * .6); im[:] = im * (1 - a) + (c * .45 + .55) * a
def glow(im, x, y, r, col, op=1.):   # point lumineux
    R = int(r * 4); x0, y0 = int(x) - R, int(y) - R; X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + 2 * R), min(H, y0 + 2 * R)
    if X1 <= X0 or Y1 <= Y0: return
    q, p = np.meshgrid(np.arange(X0, X1) - x, np.arange(Y0, Y1) - y); d = np.sqrt(q * q + p * p) / r; k = (np.clip(1.25 - d, 0, 1) + .55 * np.exp(-d * d * .45))[..., None] * op; c = bgr(col) * .6 + .4 * np.clip(1.4 - d, 0, 1)[..., None]; r_ = im[Y0:Y1, X0:X1]; r_[:] = r_ + k * c * (1.15 - r_ * .8)
def key(im, letter, x, y, down, op, col):   # la touche que le jeu reçoit à cet instant
    if op <= 0: return
    s = 62 - 5 * down; m = rounded(x - s, y - s, x + s, y + s, 30)[..., None] * op; sh = cv2.GaussianBlur(cv2.resize(m, (W // 4, H // 4)), (0, 0), 5); im[:] = im * (1 - .35 * cv2.resize(sh, (W, H))[..., None]); c = lerp(np.ones(3, np.float32), bgr(col), down); im[:] = im * (1 - m) + c * m; stamp(im, glyphs(letter, 76), x, y - 2, op, (.08, .11, .2), 0)

