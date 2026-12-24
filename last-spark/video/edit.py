# Montage de l'épisode 02 : prises + vraies captures d'éditeur + textes -> MP4.   python3 edit.py RUSHES SORTIE.mp4 [t0 t1] [--son mix.wav] [--stills t,t,t]
# RUSHES : hook/ tide/ ember/ heart/ (jeu), ed_build/ ed_shader/ ed_particles/ ed_script/ (fenêtre de Godot), cc/ (Claude Code) ; images numérotées à 30 i/s
import sys, os, math, subprocess, glob
from multiprocessing import Pool
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from timeline import FPS, DUR, SEG, HIT, STEPS, CODE, seg, src, when
cv2.setNumThreads(1); W, H = 1080, 1920; F = '/usr/share/fonts/opentype/inter/InterDisplay-'; MONO = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Medium.ttf'
PLANTS = 0   # rempli par --plantes : nombre d'instances du jardin, lu dans Godot (tools/count.gd)
CYAN, GOLD = (.98, .94, .50), (.50, .80, 1.0)   # BGR
clamp = lambda x: max(0., min(1., x)); sm = lambda x: (lambda q: q * q * (3 - 2 * q))(clamp(x)); ramp = lambda t, a, b: sm((t - a) / (b - a)); out3 = lambda x: 1 - (1 - clamp(x)) ** 3; lerp = lambda a, b, k: a + (b - a) * k
def frame(root, name, T):
    k = max(0, round(T * FPS))
    while k >= 0:
        for e in ('jpg', 'png'):
            p = f'{root}/{name}/{k:04d}.{e}'
            if os.path.exists(p): return cv2.imread(p)
        k -= 1
    raise SystemExit(f'pas d’image dans {root}/{name}')
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); VIG = (1 - .20 * np.clip((((xx - W / 2) / (W * .72)) ** 2 + ((yy - H * .46) / (H * .66)) ** 2) - .35, 0, 1))[..., None]
def grade(im, amt=1.):   # halo doux des lumières, contraste léger, vignettage
    x = im.astype(np.float32) / 255; s = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA); l = s.max(axis=2, keepdims=True); hi = s * np.clip((l - .66) / .34, 0, 1) ** 1.5
    g = cv2.resize(.40 * cv2.GaussianBlur(hi, (0, 0), 4) + .34 * cv2.GaussianBlur(hi, (0, 0), 16), (W, H), interpolation=cv2.INTER_LINEAR) * .55 * amt; x = 1 - (1 - x) * (1 - np.clip(g, 0, 1))
    x = x + .16 * amt * (x - x * x) * (2 * x - 1) + .035 * amt * (x - x * x); l = x.mean(axis=2, keepdims=True); return np.clip((l + (x - l) * (1 + .08 * amt)) * VIG, 0, 1)
# ── textes ──
FONTS, CACHE = {}, {}
def font(p, s):
    if (p, s) not in FONTS: FONTS[p, s] = ImageFont.truetype(p, s)
    return FONTS[p, s]
def width(tx, f, tr): return sum(f.getlength(c) + tr for c in tx) - tr
def T_(tx, p, s, tr=0., pad=60):   # masque net + ombre douce, interlettrage libre
    if (tx, p, s, tr) not in CACHE:
        f = font(p, s); asc, desc = f.getmetrics(); m = Image.new('L', (int(width(tx, f, tr)) + 2 * pad, asc + desc + 2 * pad), 0); d = ImageDraw.Draw(m); x = pad
        for c in tx: d.text((x, pad), c, 255, f); x += f.getlength(c) + tr
        a = np.asarray(m, np.float32) / 255; CACHE[tx, p, s, tr] = a, cv2.GaussianBlur(a, (0, 0), 16)
    return CACHE[tx, p, s, tr]
def stamp(im, A, cx, cy, op=1., col=(1, 1, 1), shadow=.6, blur=0., scale=1.):
    a, s = A
    if scale != 1: a, s = [cv2.resize(q, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR) for q in (a, s)]
    if blur > .3: a = cv2.GaussianBlur(a, (0, 0), blur)
    h, w = a.shape; x0, y0 = round(cx - w / 2), round(cy - h / 2); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if X1 <= X0 or Y1 <= Y0 or op <= 0: return
    a = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * op; s = np.minimum(1, s[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * 1.5) * op * shadow; r = im[Y0:Y1, X0:X1]; r *= 1 - s; r *= 1 - a; r += a * np.array(col, np.float32)
def words(im, t, line, cy, t0, t1, s=92, tr=-1.4, gap=.085, col=(1, 1, 1), cx=W / 2, w='Bold'):   # les mots arrivent un à un, flous puis nets ; ils repartent ensemble
    p = f'{F}{w}.otf'; f = font(p, s); sp = f.getlength(' ') + tr; ws = line.split(' '); L = [width(q, f, tr) for q in ws]; x = cx - (sum(L) + sp * (len(ws) - 1)) / 2; o1 = 1 - ramp(t, t1 - .22, t1)
    for i, (q, l) in enumerate(zip(ws, L)):
        k = out3((t - t0 - i * gap) / .30)
        if k > 0 and o1 > 0: stamp(im, T_(q, p, s, tr), x + l / 2, cy + 20 * (1 - k), k * o1, col, blur=9 * (1 - k))
        x += l + sp
def mask(x0, y0, x1, y1, r):
    m = Image.new('L', (W // 2, H // 2), 0); ImageDraw.Draw(m).rounded_rectangle((x0 / 2, y0 / 2, x1 / 2, y1 / 2), r / 2, 255); return cv2.resize(np.asarray(m, np.float32) / 255, (W, H), interpolation=cv2.INTER_LINEAR)
def window(im, P, x, y, w, op, bg, r=30, pad=26):   # une vraie capture posée sur l'image, dans un cadre sombre translucide
    if op <= 0: return
    h = round(P.shape[0] * w / P.shape[1]); P = cv2.resize(P, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32); y = round(y); m = mask(x - pad, y - pad, x + w + pad, y + h + pad, r)
    e = np.clip(m - cv2.erode(m, np.ones((5, 5))), 0, 1)[..., None]; m = m[..., None] * op; b = cv2.resize(cv2.GaussianBlur(cv2.resize(im, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 6), (W, H))
    im[:] = im * (1 - m) + (b * .22 + np.array(bg, np.float32) / 255 * .86) * m; im[:] = im * (1 - e * .5 * op) + e * .5 * op * np.array(CYAN, np.float32) * .8
    a, z = max(0, y), min(H, y + h)
    if z > a: q = P[a - y:z - y]; k = np.clip(np.abs(q - np.array(bg, np.float32)).max(axis=2, keepdims=True) / 26, 0, 1) * op; im[a:z, x:x + w] = im[a:z, x:x + w] * (1 - k) + q / 255 * k
def zoom(im, k, cx, cy):
    if k <= 1.0005: return im
    w, h = W / k, H / k; x, y = min(max(0, cx - w / 2), W - w), min(max(0, cy - h / 2), H - h); return cv2.warpAffine(im, np.float32([[k, 0, -x * k], [0, k, -y * k]]), (W, H), flags=cv2.INTER_CUBIC)
def selected(raw):   # la ligne sélectionnée dans l'arbre de scène, trouvée dans l'image (gris plus clair)
    c = raw[160:978, 262:274].astype(int).mean(axis=1); on = np.where((np.abs(c - 72).max(axis=1) < 9))[0]
    return (on[0] + 160, on[-1] + 160) if 15 < len(on) < 45 else None
def lit_row(raw, x0, x1, y0, y1):   # la ligne de code où se trouve le curseur (fond un peu plus clair), trouvée dans l'image
    q = np.median(raw[y0:y1, x0:x1].astype(int).max(axis=2), axis=1); on = np.where((q >= 38) & (q <= 56))[0]
    runs = [r for r in np.split(on, np.where(np.diff(on) > 2)[0] + 1) if 15 < len(r) < 45] if len(on) else []; r = max(runs, key=len) if runs else None
    return None if r is None else (r[0] + y0, r[-1] + y0)
def outline(im, x0, y0, x1, y1, op, r=10):
    m = mask(x0, y0, x1, y1, r); e = np.clip(cv2.dilate(m, np.ones((7, 7))) - m, 0, 1)[..., None] * op; im[:] = im * (1 - e) + e * np.array(CYAN, np.float32)
def line(im, pts, col, op, w=3):
    m = np.zeros((H, W), np.uint8); cv2.polylines(m, [np.int32(np.array(pts) * 8)], False, 255, w, cv2.LINE_AA, 3); a = m.astype(np.float32)[..., None] / 255 * op; im[:] = im * (1 - a) + a * np.array(col, np.float32)
def tag(im, tx, sub, cx, cy, op, col=CYAN, dy=0, s=78):
    stamp(im, T_(tx, F + 'Bold.otf', s, -1), cx, cy + dy, op, shadow=.75)
    if sub: stamp(im, T_(sub, F + 'Bold.otf', 44, 1), cx, cy + dy + s * .5 + 42, op, col, shadow=1.)
def key(im, x, y, down, op):   # la touche pressée
    s = 118 - 8 * down; m = mask(x - s / 2, y - s / 2, x + s / 2, y + s / 2, 28)[..., None] * op; c = np.array((1, 1, 1) if down < .5 else CYAN, np.float32); im[:] = im * (1 - m * .92) + c * m * .92; stamp(im, T_('E', F + 'Bold.otf', 72), x, y - 2, op, (.16, .08, .05), shadow=0)
# ── les plans ──
def shot(root, t):
    n = seg(t); T = src(n, t); play = n in ('hook', 'prompt', 'tide', 'ember', 'heart'); raw = frame(root, {'prompt': 'hook'}.get(n, n) if play else 'ed_' + n, T)
    if raw.shape[:2] != (H, W): raw = cv2.resize(raw, (W, H), interpolation=cv2.INTER_CUBIC)
    a, b = SEG[n]
    if play: im = grade(raw)
    else: im = raw.astype(np.float32) / 255
    if n == 'hook':
        words(im, t, 'THIS WORLD', 300, .62, 2.95, s=112, tr=-2); words(im, t, 'REACTS TO YOU.', 420, .85, 2.95, s=112, tr=-2)
    if n == 'prompt':
        k = out3((t - a) / .4) * (1 - ramp(t, b - .22, b)); P = frame(root, 'cc', t - a); im *= 1 - .18 * k; window(im, P, 100, lerp(H + 40, 780, out3((t - a) / .45)) + 120 * ramp(t, b - .22, b), 880, 1 - ramp(t, b - .22, b), (22, 15, 13))
        words(im, t, 'IT STARTED', 300, 3.35, 5.95, s=112, tr=-2); words(im, t, 'WITH A PROMPT.', 420, 3.55, 5.95, s=112, tr=-2)
    if n == 'build':
        v = im[192:1858, 385:1075]; v[:] = v + .55 * (v - v * v) * (2 * v - 1) + .05 * (v - v * v); l = v.mean(axis=2, keepdims=True); v[:] = np.clip(l + (v - l) * 1.12, 0, 1)   # un peu de contraste dans la vue 3D seulement
        i = max(i for i, s in enumerate(STEPS) if s[0] <= T + 1e-6); t0 = when('build', STEPS[i][0]); k = out3((t - t0) / .22); last = i == len(STEPS) - 1; r = selected(raw); tx = STEPS[i][1]; cy = 1640; A = T_(tx, F + 'Bold.otf', 78, -1); lx = 732 - (A[0].shape[1] - 120) / 2
        if r:
            y0, y1 = r; ym = (y0 + y1) / 2; outline(im, 40, y0 - 4, 282, y1 + 4, 1)
            P = [(284, ym), (404, ym), (404, cy), (lx - 26, cy)]; line(im, P, CYAN, .9 * k)
        if last: stamp(im, T_('PLAYER 1', F + 'Bold.otf', 44, 3), 732, cy + 74, k, CYAN)
        elif tx == 'GARDEN' and PLANTS: stamp(im, T_(f'{PLANTS:,} PLANTS', F + 'Bold.otf', 44, 1), 732, cy + 74, k, CYAN)
        stamp(im, A, 732, cy + 16 * (1 - k), k, shadow=.8)
    if n == 'shader':
        v = 40 * clamp((T - .15) / 1.9) ** 1.5; o = out3((t - a) / .25); tag(im, 'SHADER', f'wave_bloom.z = {v:4.1f}', 540, 268, o);
        q = lit_row(raw, 328, 332, 1310, 1790)
        if q: outline(im, 326, q[0] - 3, 966, q[1] + 3, o)
        im = np.clip(zoom(im, 1 + .05 * ramp(t, a, b), 540, 700), 0, 1)
    if n == 'particles':
        o = out3((t - a) / .25); tag(im, 'PARTICLES', '420 SPARKS', 732, 1640, o); im = np.clip(zoom(im, 1 + 1.0 * clamp((t - b + .28) / .28) ** 2.4, 745, 1150), 0, 1)
    if n == 'tide':
        h = HIT['tide']; o = out3((t - a) / .35) * (1 - ramp(t, h + .55, h + .85)); i = max([j for j, q in enumerate(CODE) if h + q <= t] or [-1])
        if o > 0:
            P = cv2.imread(f'{root}/ed_script/{max(i, 0):04d}.jpg'); q = lit_row(P, 900, 950, 140, 536) if i >= 0 else None; P = P[136:536, 268:958]
            if q: cv2.rectangle(P, (52, q[0] - 138), (686, q[1] - 134), tuple(int(c * 255) for c in CYAN), 2, cv2.LINE_AA)
            window(im, P, 74, 190 - 60 * (1 - o), 932, o, (26, 26, 26))
            k = ramp(t, h - 1.1, h - .85); key(im, 880, 1330, 1 - clamp(abs(t - h + .56) / .12 - .5), k * (1 - ramp(t, h - .15, h + .1)))
    if n == 'heart':
        words(im, t, 'ONE PROMPT.', 1380, 25.3, 28, s=112, tr=-2); words(im, t, 'ONE LIVING WORLD.', 1490, 25.65, 28, s=92, tr=-1.6, col=GOLD)
    for c, g in ((6, .25), (11, .18), (13, .14), (15, .30), (18.5, .10), (20.5, .10)):   # raccords : éclat très bref
        if c <= t < c + .2: im += (g * (1 - (t - c) / .2) ** 2) * (1 - im)
    if t > DUR - .2: im += (.40 * ((t - DUR + .2) / .2) ** 2) * (np.array([.72, .86, 1.], np.float32) - im)   # la lumière monte : l'accroche repart du noir
    return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def job(a): return cv2.imencode('.jpg', shot(*a), [cv2.IMWRITE_JPEG_QUALITY, 98, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]
    def opt(k):
        if k in A: i = A.index(k); v = A[i + 1]; del A[i:i + 2]; return v
    son, stills = opt('--son'), opt('--stills'); PLANTS = int(opt('--plantes') or 0); root, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, DUR)
    if stills:
        os.makedirs(out, exist_ok=True); L = stills.split(',')
        with Pool(3) as p:
            for t, b in zip(L, p.map(job, [(root, float(t)) for t in L])): open(f'{out}/{float(t):05.2f}.jpg', 'wb').write(b)
        sys.exit()
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-'] + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + ['-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-maxrate', '22M', '-bufsize', '33M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest'] if son else []) + ['-movflags', '+faststart', out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(job, [(root, k / FPS) for k in range(round(t0 * FPS), round(t1 * FPS))], chunksize=2): ff.stdin.write(b)
    ff.stdin.close(); sys.exit(ff.wait())
