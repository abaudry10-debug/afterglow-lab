# Montage : prises du jeu + vraie interface de Godot + textes -> MP4.
#   python3 edit.py RUSHES SORTIE.mp4 [début fin] [--son mix.wav] [--taille 1080] [--ips 30]      python3 edit.py RUSHES DOSSIER --stills 0,2.6,7.8
# RUSHES : <prise>/ (images et track.json), <prise>_wire/, <prise>_mask/ (film.sh), <prise>_ui/ (ui.sh), census.json (../game/tools/count.gd)
import sys, os, math, json, subprocess
from bisect import bisect_right
from functools import lru_cache
from multiprocessing import Pool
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
def track(root, name): return json.load(open(f'{root}/{name}/track.json'))
def index(root, name, T):   # l'image filmée la plus proche avant T (les brouillons n'ont qu'une image sur deux)
    tr = track(root, name); return max(0, bisect_right([q['t'] for q in tr], T + 1e-3) - 1)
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
def star(x, y, r):   # l'étincelle du compteur : une étoile à quatre branches
    P = []
    for i in range(96): a = i / 96 * 2 * math.pi; c, d = abs(math.cos(a)), abs(math.sin(a)); q = r * (c ** .82 + d ** .82) ** (-1 / .82); P.append((x + q * math.sin(a), y - q * math.cos(a)))
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(np.array(P) * 16)], 255, cv2.LINE_AA, 4); return m.astype(np.float32)[..., None] / 255
def key(im, letter, x, y, down, op, col):   # la touche que le jeu reçoit à cet instant
    if op <= 0: return
    s = 62 - 5 * down; m = rounded(x - s, y - s, x + s, y + s, 30)[..., None] * op; sh = cv2.GaussianBlur(cv2.resize(m, (W // 4, H // 4)), (0, 0), 5); im[:] = im * (1 - .35 * cv2.resize(sh, (W, H))[..., None]); c = lerp(np.ones(3, np.float32), bgr(col), down); im[:] = im * (1 - m) + c * m; stamp(im, glyphs(letter, 76), x, y - 2, op, (.08, .11, .2), 0)

# ── le compteur ──
SLOT = lambda i: (W / 2 + (i - 1) * 76, 262)
def counter(im, t):
    hits = [HIT['bloom'], HIT['tide'], HIT['ember']]; back = ramp(t, HIT['sleep'] + .25, HIT['sleep'] + 1.35); FLY = .42; n = sum(t >= h + FLY for h in hits); left = 3 - int(back * 3.001); n = min(n, left) if back > 0 else n
    last = max([h + FLY for h in hits if t >= h + FLY] or [-9]); s = 1 + .30 * math.exp(-(t - last) * 7) * (t >= last); stamp(im, glyphs(f'{n} / 3', 104, 1), W / 2, 168, 1, WHITE, .62, s)
    for i, (h, col) in enumerate(zip(hits, (TURQUOISE, VIOLET, GOLD))):
        x, y = SLOT(i); on = i < n; a = star(x, y, 34 * (1 + .55 * math.exp(-(t - h - FLY) * 6) if on else 1)); o = cv2.dilate(a[..., 0], np.ones((5, 5)))[..., None]; im[:] = im * (1 - o * .38 * (not on)); 
        if on: glow(im, x, y, 26, col, .55); im[:] = im * (1 - a) + a * (bgr(col) * .75 + .25)
        else: im[:] = im * (1 - a * .42) + a * .42
def flight(im, t, name, p):   # l'étincelle reçue par la source monte jusqu'au compteur
    if name not in TOOLS: return
    h = HIT[name]; k = (t - h) / .42
    if p is None or not 0 <= k < 1: return
    i = ('bloom', 'tide', 'ember').index(name); x1, y1 = SLOT(i)
    for j in range(7):
        q = clamp(k - j * .035); q = q * q * (3 - 2 * q); x = lerp(p[0], x1, q) + 130 * math.sin(math.pi * q) * (-1, 1, 1)[i]; y = lerp(p[1], y1, q); glow(im, x, y, 24 - 2.6 * j, SPARK, .9 - .11 * j)

# ── le vrai curseur de Godot ──
@lru_cache(None)
def rows(root, name): return {r[0]: r[1:] for r in json.load(open(f'{root}/{name}_ui/rows.json'))}
def panel(im, root, name, k, t, p):
    c = TOOLS[name]; h = HIT[name]; b = SHOTS[name][1]; op = out3((t - h + .10) / .28) * (1 - ramp(t, b - .5, b - .22))
    if op <= 0: return
    u = cv2.imread(f'{root}/{name}_ui/{k:04d}.png'); x, y, w, hh = [int(v) for v in rows(root, name)[c['row']]]; u = u[y:y + hh, x:x + w]; s = 1.44
    knob = np.where(u[-14:-6].min(axis=2).max(axis=0) > 215)[0]; knob = float(knob.mean()) if len(knob) else w * .5
    u = cv2.resize(u, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC); hh, w = u.shape[:2]; X = round(W / 2 - w / 2); Y = round(lerp(300, 336, op)); pad = 20; m = rounded(X - pad, Y - 10, X + w + pad, Y + hh + 10, 28); e = np.clip(cv2.dilate(m, np.ones((5, 5))) - m, 0, 1)[..., None] * op
    kx, ky = X + knob * s, Y + hh - 13
    if p is not None and p[1] > Y + hh + 60: d = out3((t - h + .02) / .30); lo = op * .85 * (1 - ramp(t, h + .85, h + 1.15)); q = (lerp(kx, p[0], .10), lerp(Y + hh, p[1], .22)); L = [(kx, Y + hh + 12), q, p]; beam(im, [L[0], (lerp(L[0][0], q[0], min(1, d * 2)), lerp(L[0][1], q[1], min(1, d * 2)))] + ([(lerp(q[0], p[0], d * 2 - 1), lerp(q[1], p[1], d * 2 - 1))] if d > .5 else []), c['color'], lo); glow(im, *L[-1], 13, c['color'], lo * (d > .98))
    m = m[..., None] * op; im[:] = im * (1 - m) + u[3, 3].astype(np.float32) / 255 * m; r = im[Y:Y + hh, X:X + w]; r[:] = r * (1 - op) + u.astype(np.float32) / 255 * op; im[:] = im * (1 - e) + e * bgr(c['color']); glow(im, kx, ky, 9, c['color'], op)
    if c.get('census'):
        n = bisect_right(CENSUS_D[c['wave']], track(root, name)[k]['waves'][c['wave']] - 3.5); o = out3((t - h - 1.05) / .3) * op; f = glyphs(f'{n:,}', 92, -1); g = glyphs(CENSUS, 44, 2); stamp(im, f, W / 2, Y + hh + 86, o, WHITE, .7); stamp(im, g, W / 2, Y + hh + 156, o, c['color'], .85)
CENSUS_D = None

# ── une image du clip ──
def render(root, t):
    global CENSUS_D
    if CENSUS_D is None: CENSUS_D = json.load(open(f'{root}/census.json'))
    n = shot(t); T = take_time(n, t); k = index(root, n, T); tr = track(root, n)[k]; im = fit(picture(root, n, k)).astype(np.float32) / 255
    if n in CUT and 0 <= t - CUT[n][0] < .2: q = smooth((t - CUT[n][0]) / .2); im = im * q + fit(picture(root, n, index(root, n, T - CUT[n][1]))).astype(np.float32) / 255 * (1 - q)
    wcol = TOOLS[n]['color'] if n in TOOLS else GOLD; amt = WIRE[n] * (1 - .45 * (n == 'dawn' and t > HIT['sleep'])); im = grade(wired(im, root, n, k, amt, wcol)); p = None
    if n in TOOLS: a = tr[TOOLS[n]['anchor']]; p = (a[0] * W, a[1] * H) if a[2] else None
    for tx, s, y, a, b, col in TEXTS:
        if a <= t < b: stamp(im, glyphs(tx, s, -1.5 if s > 100 else -.5), W / 2, y - 26 * ramp(t, b - .22, b), 1 - ramp(t, b - .22, b), col, .75)
    if n in TOOLS:
        panel(im, root, n, k, t, p); h = HIT[n]; r = tr.get('robot'); q = (r[0] * W, r[1] * H) if r else (W / 2, 1200); key(im, 'E', min(W - 170, q[0] + 300), q[1], 1 - clamp(abs(t - h + .56) / .12 - .5), ramp(t, h - 1.05, h - .85) * (1 - ramp(t, h - .30, h - .12)), wcol)
    counter(im, t); flight(im, t, n, p)
    if n == 'dawn':
        h = HIT['sleep']; o = ramp(t, h - .50, h - .25) * (1 - ramp(t, h + .75, h + 1.05)); A = glyphs(AGAIN, 84, -.5); w = A[0].shape[1] - 120; key(im, 'R', W / 2 - w / 2 - 26, 420, 1 - clamp(abs(t - h - .06) / .14 - .5), o, GOLD); stamp(im, A, W / 2 + 62, 420, o, WHITE, .75)
    for c, g, col in ((HIT['bloom'], .16, TURQUOISE), (SHOTS['tide'][0], .16, WHITE), (HIT['tide'], .16, VIOLET), (SHOTS['ember'][0], .16, WHITE), (HIT['ember'], .18, GOLD), (HIT['heart'], .42, GOLD), (SHOTS['dawn'][0], .30, GOLD)):   # éclats très brefs, sur les temps
        if c <= t < c + .24: im += (g * (1 - (t - c) / .24) ** 2) * bgr(col) * (1 - im)
    return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def job(a):
    root, t, size = a; im = render(root, t)
    if size != W: im = cv2.resize(im, (size, size * H // W), interpolation=cv2.INTER_AREA)
    return cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 98, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]
    def opt(k, d=None):
        if k in A: i = A.index(k); v = A[i + 1]; del A[i:i + 2]; return v
        return d
    son, stills, size, ips = opt('--son'), opt('--stills'), int(opt('--taille', W)), int(opt('--ips', FPS)); root, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, DUR)
    if stills:
        os.makedirs(out, exist_ok=True); L = [float(x) for x in stills.split(',')]
        with Pool(4) as p:
            for t, b in zip(L, p.map(job, [(root, t, size) for t in L])): open(f'{out}/{t:05.2f}.jpg', 'wb').write(b)
        sys.exit()
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(ips), '-i', '-'] + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + ['-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-r', str(ips), '-c:v', 'libx264', '-preset', 'slow' if size == W else 'fast', '-crf', '16' if size == W else '22', '-maxrate', '24M', '-bufsize', '36M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000'] if son else []) + ['-movflags', '+faststart', out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(job, [(root, k / ips, size) for k in range(round(t0 * ips), round(t1 * ips))], chunksize=2): ff.stdin.write(b)
    ff.stdin.close(); sys.exit(ff.wait())
