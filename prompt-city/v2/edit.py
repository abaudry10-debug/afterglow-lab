# Montage de l'épisode 01 : images des plans + textes + étalonnage -> images finales -> MP4.   python3 edit.py RUSHES SORTIE.mp4 [t0 t1] [--son mix.wav] [--stills t,t,t]
# RUSHES contient hook/ wave/ finale/ (rendus Cycles, %04d.png ou .jpg) et build/ nodes/ life/ (vraie fenêtre de Blender, %04d.jpg, compte.json)
import sys, os, json, math, subprocess, glob, bisect
from multiprocessing import Pool
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from timeline import FPS, DUR, SEG, MAP, seg, src, when
cv2.setNumThreads(1); W, H = 1080, 1920; HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('CLIPS_FONTS')   # dossier de polices hors du cloud, voir tools/mac.md
F = FONTS + '/' if FONTS else '/usr/share/fonts/opentype/inter/'; MONO = (FONTS or '/usr/share/fonts/truetype/jetbrains-mono') + '/JetBrainsMono-Medium.ttf'
sm = lambda x: (lambda q: q * q * (3 - 2 * q))(max(0., min(1., x))); ramp = lambda t, a, b: sm((t - a) / (b - a)); out3 = lambda x: 1 - (1 - max(0., min(1., x))) ** 3; lerp = lambda a, b, k: a + (b - a) * k
PROMPT = 'Build a futuristic city floating above an ocean, with gigantic buildings, glowing roads, islands and a cinematic atmosphere.'   # les mots d'alex, traduits
SCRIPT = open(os.path.join(HERE, 'make_world.py')).read().rstrip().split('\n')
LISTS = {}
def frame(root, name, T):   # l'image la plus proche de T ; à 30 i/s, ou aux instants de temps.json
    if name not in LISTS:
        d = {int(os.path.splitext(os.path.basename(p))[0]): p for p in glob.glob(f'{root}/{name}/*.[pj][np]g')}; q = f'{root}/{name}/temps.json'
        if os.path.exists(q): ts = json.load(open(q)); d = {ts[k] * FPS: p for k, p in d.items()}
        LISTS[name] = (sorted(d), d)
    K, d = LISTS[name]; k = T * FPS; i = min(range(max(0, bisect.bisect(K, k) - 1), min(len(K), bisect.bisect(K, k) + 1)), key=lambda q: abs(K[q] - k)); return cv2.imread(d[K[i]])
# ── étalonnage des rendus : halo des lumières, ombres bleutées, vignettage léger ──
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); VIG = (1 - .20 * np.clip((((xx - W / 2) / (W * .72)) ** 2 + ((yy - H * .46) / (H * .66)) ** 2) - .35, 0, 1))[..., None]
def grade(im, amt=1.):
    x = im.astype(np.float32) / 255; s = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA); l = s.max(axis=2, keepdims=True); hi = s * np.clip((l - .62) / .38, 0, 1) ** 1.5
    g = .55 * cv2.GaussianBlur(hi, (0, 0), 3) + .42 * cv2.GaussianBlur(hi, (0, 0), 10) + .30 * cv2.GaussianBlur(hi, (0, 0), 30); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR) * .62 * amt; x = 1 - (1 - x) * (1 - np.clip(g, 0, 1))
    l = x.mean(axis=2, keepdims=True); sh = np.clip(1 - l / .42, 0, 1) ** 1.4; x = x + sh * np.array([.022, .006, -.010], np.float32) * amt; x = x + .10 * amt * (x - x * x) * (2 * x - 1) * 2; l = x.mean(axis=2, keepdims=True); x = l + (x - l) * (1 + .07 * amt); return np.clip(x * VIG, 0, 1)
# ── textes ──
FONTS = {}
def font(p, s):
    if (p, s) not in FONTS: FONTS[p, s] = ImageFont.truetype(p, s)
    return FONTS[p, s]
def width(tx, f, tr): return sum(f.getlength(c) + tr for c in tx) - tr
def text(tx, f, tr=0., pad=60):   # masque net + ombre douce, interlettrage libre
    asc, desc = f.getmetrics(); w = int(width(tx, f, tr)) + 2 * pad; h = asc + desc + 2 * pad; m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m); x = pad
    if tr == 0: d.text((pad, pad), tx, 255, f)
    else:
        for c in tx: d.text((x, pad), c, 255, f); x += f.getlength(c) + tr
    a = np.asarray(m, np.float32) / 255; return a, cv2.GaussianBlur(a, (0, 0), 14)
def stamp(im, A, cx, cy, op=1., col=(1, 1, 1), shadow=.55, blur=0., scale=1.):   # col en BGR
    a, s = A
    if scale != 1: a, s = [cv2.resize(q, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR) for q in (a, s)]
    if blur > .3: a = cv2.GaussianBlur(a, (0, 0), blur)
    h, w = a.shape; x0, y0 = round(cx - w / 2), round(cy - h / 2); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if X1 <= X0 or Y1 <= Y0: return
    a = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * op; s = np.minimum(1, s[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * 1.5) * op * shadow; r = im[Y0:Y1, X0:X1]; r *= 1 - s; r *= 1 - a; r += a * np.array(col, np.float32)
CACHE = {}
def T_(tx, p, s, tr=0.):
    k = (tx, p, s, tr)
    if k not in CACHE: CACHE[k] = text(tx, font(p, s), tr)
    return CACHE[k]
def words(im, t, line, cy, t0, t1, p=F + 'InterDisplay-Medium.otf', s=76, tr=-1.2, gap=.085, col=(1, 1, 1)):   # les mots arrivent un à un, flous puis nets ; ils repartent ensemble
    f = font(p, s); sp = f.getlength(' ') + tr; ws = line.split(' '); L = [width(w, f, tr) for w in ws]; x = W / 2 - (sum(L) + sp * (len(ws) - 1)) / 2; o1 = 1 - ramp(t, t1 - .22, t1)
    for i, (w, l) in enumerate(zip(ws, L)):
        k = out3((t - t0 - i * gap) / .34)
        if k > 0 and o1 > 0: stamp(im, T_(w, p, s, tr), x + l / 2, cy + 18 * (1 - k), k * o1, col, blur=9 * (1 - k))
        x += l + sp
def glass(im, y0, y1, op, x0=36, x1=W - 36, r=44):   # panneau sombre translucide : l'image reste visible dessous, floutée
    if op <= 0: return
    m = np.zeros((H // 2, W // 2), np.float32); cv2.rectangle(m, ((x0 + r) // 2, int(y0) // 2), ((x1 - r) // 2, int(y1) // 2), 1, -1); cv2.rectangle(m, (x0 // 2, int(y0 + r) // 2), (x1 // 2, int(y1 - r) // 2), 1, -1)
    for cx in (x0 + r, x1 - r):
        for cy in (y0 + r, y1 - r): cv2.circle(m, (cx // 2, int(cy) // 2), r // 2, 1, -1, cv2.LINE_AA)
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)[..., None] * op; b = cv2.resize(cv2.GaussianBlur(cv2.resize(im, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 7), (W, H)); edge = np.clip(cv2.dilate(m[..., 0], np.ones((3, 3))) - m[..., 0] * .999, 0, 1)
    im[:] = im * (1 - m) + (b * .30 + np.array([.075, .038, .030], np.float32) * .85) * m
# ── les plans ──
def panel_prompt(im, t, root):   # le prompt, puis le script qu'il a donné ; ce n'est pas une interface de logiciel (le vrai plan de Claude Code se branche ici : session.npz, voir README)
    a = SEG['claude'][0]
    if os.path.isdir(f'{root}/session'):   # la vraie session de Claude Code, rejouée par replay.cjs
        P = cv2.imread(f'{root}/session/{min(89, max(0, round((t - a - .15) * FPS))):04d}.png'); w = W - 2 * 56; P = cv2.resize(P, (w, round(P.shape[0] * w / P.shape[1])), interpolation=cv2.INTER_AREA)[:830]; h = P.shape[0]; y = round(lerp(H + 20, H - 250 - h, out3((t - a - .10) / .45))); glass(im, y - 26, y + h + 26, 1); bg = np.array([22, 15, 13], np.float32)
        if y < H: n = min(h, H - y); q = P[:n].astype(np.float32); k = np.clip(np.abs(q - bg).max(axis=2, keepdims=True) / 40, 0, 1); im[y:y + n, 56:56 + w] = im[y:y + n, 56:56 + w] * (1 - k) + q / 255 * k
        return
    y0 = lerp(H + 20, 1090, out3((t - a - .10) / .45)); glass(im, y0, y0 + 760, 1); f = font(MONO, 49); n = int(max(0, (t - a - .35)) / 1.5 * len(PROMPT)); shown = PROMPT[:n]; L = ['']
    for w in PROMPT.split(' '):
        if len(L[-1]) + len(w) + 1 > 31: L.append('')
        L[-1] += (' ' if L[-1] else '') + w
    k = ramp(t, a + 2.25, a + 2.5); c = 0; up = 0
    for i, l in enumerate(L):
        s = shown[c:c + len(l)]; c += len(l) + 1
        if s and k < 1: A = T_(s, MONO, 49); stamp(im, A, 92 + (A[0].shape[1] - 120) / 2, y0 + 118 + i * 78 - 40 * k, 1 - k, shadow=0)
    if n < len(PROMPT) and k == 0 or int(t * 4) % 2 and k == 0:
        i, cc = 0, n
        while i < len(L) - 1 and cc > len(L[i]): cc -= len(L[i]) + 1; i += 1
        x = 92 + f.getlength('m') * min(cc, len(L[i])); y = y0 + 118 + i * 78; im[int(max(0, min(H, y - 32))):int(max(0, min(H, y + 32))), int(x) + 4:int(x) + 30] = (1, .82, .35)
    if k > 0:
        nl = (t - a - 2.35) / .75 * len(SCRIPT)
        for i, l in enumerate(SCRIPT):
            o = max(0., min(1., nl - i))
            if o > 0 and l: code(im, l, 92, y0 + 105 + i * 74, o)
COL = {'fn': (1, .86, .45), 'num': (.45, .72, 1), 'str': (.55, .85, .95), 'kw': (.95, .55, .85), '': (.92, .92, .94)}
def code(im, l, x, y, o):
    import re
    for m in re.finditer(r'(from|import)\b|"[^"]*"|-?\d+(?:\.\d+)?|\w+(?=\()|\w+|[^\w]', l):
        w = m.group(); k = 'kw' if w in ('from', 'import') else 'str' if w[0] == '"' else 'num' if re.match(r'-?\d', w) else 'fn' if l[m.end():m.end() + 1] == '(' else ''; f = font(MONO, 41)
        if w.strip(): A = T_(w, MONO, 41); stamp(im, A, x + f.getlength(l[:m.start()]) + (A[0].shape[1] - 120) / 2, y, o, COL[k], shadow=0)
def zoom(im, k, cx, cy):   # recadrage doux dans la fenêtre de Blender
    if k <= 1.0005: return im
    w, h = W / k, H / k; x, y = min(max(0, cx - w / 2), W - w), min(max(0, cy - h / 2), H - h); return cv2.warpAffine(im, np.float32([[k, 0, -x * k], [0, k, -y * k]]), (W, H), flags=cv2.INTER_CUBIC)
COUNT = None
def count(root, T):
    global COUNT
    if COUNT is None: COUNT = sorted((int(k), v) for k, v in json.load(open(f'{root}/nodes/compte.json')).items())
    return next((v for k, v in reversed(COUNT) if k <= round(T * FPS)), 0)
def shot(root, t):
    n = seg(t); T = src(n, t); raw = frame(root, 'hook' if n == 'claude' else n, T)
    if raw.shape[:2] != (H, W): raw = cv2.resize(raw, (W, H), interpolation=cv2.INTER_CUBIC)
    if n in ('hook', 'claude', 'wave', 'reveal', 'finale'): im = grade(raw)
    else:
        if n == 'nodes': raw = zoom(raw, 1 + .05 * ramp(t, 10.0, 10.75) * (1 - ramp(t, 11.0, 11.6)) + .035 * ramp(t, 14.4, 16), 540, 1350 if t < 13 else 700)
        im = raw.astype(np.float32) / 255
        if n == 'life': im[88:1088] = im[88:1088] * .35 + grade(raw, .8)[88:1088] / np.maximum(VIG[88:1088], .5) * .65
        if n == 'life': im = np.clip(zoom(im, 1 + .75 * max(0, min(1, (t - 16.85) / .65)) ** 2.2, 540, 647), 0, 1)   # on entre dans la vue 3D : la fenêtre s'efface, le monde passe en plein écran
    if n == 'hook':
        o = ramp(t, .3, .8) * (1 - ramp(t, 2.1, 2.45)); y = np.arange(1200, 1740, dtype=np.float32); im[1200:1740] *= (1 - .42 * o * np.exp(-((y - 1470) / 118) ** 2))[:, None, None]   # le décor s'assombrit un peu sous la question
        words(im, t, 'Can one sentence', 1416, .35, 2.2, s=90, tr=-1.6); words(im, t, 'build a city?', 1524, .62, 2.2, s=90, tr=-1.6)
    if n == 'claude': panel_prompt(im, t, root); o = ramp(t, 3.8, 4.2) * (1 - ramp(t, 6.75, 7.0)); o > 0 and stamp(im, T_('BEHIND THE PROMPT  01', F + 'InterDisplay-Medium.otf', 32, 9), 540, 236, o, shadow=.7)
    if n == 'nodes' and t > 10.8:
        c = count(root, T); o = ramp(t, 10.95, 11.2) * (1 - ramp(t, 15.85, 16)); f = F + 'InterDisplay-SemiBold.otf'; bump = 1 + .07 * max(0, 1 - (t - 15.5) / .3) * (t >= 15.5); A = T_(f'{c:,}', f, 132, -3); B = T_('BUILDINGS', F + 'InterDisplay-Medium.otf', 32, 8)
        stamp(im, A, 64 + (A[0].shape[1] - 120) / 2, 232, o, scale=bump, shadow=.6); stamp(im, B, 70 + (B[0].shape[1] - 120) / 2, 326, o * .92, shadow=.6)
    # raccords : éclat très bref sur les temps forts
    for a, g in ((3.5, .10), (13.0, .20), (17.5, .22), (20.0, .32)):
        if a <= t < a + .2: im += (g * (1 - (t - a) / .2) ** 2) * (1 - im)
    return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def job(a): root, t = a; return cv2.imencode('.jpg', shot(root, t), [cv2.IMWRITE_JPEG_QUALITY, 98, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k: A.pop(A.index(k) + 1) if k in A else None; son, stills = opt('--son'), opt('--stills'); A = [a for a in A if not a.startswith('--')]; root, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, DUR)
    if stills:
        os.makedirs(out, exist_ok=True)
        with Pool(4) as p:
            for t, b in zip(stills.split(','), p.map(job, [(root, float(t)) for t in stills.split(',')])): open(f'{out}/{float(t):05.2f}.jpg', 'wb').write(b)
        sys.exit()
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-'] + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + ['-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '40M', '-bufsize', '60M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest'] if son else []) + ['-movflags', '+faststart', out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(job, [(root, k / FPS) for k in range(round(t0 * FPS), round(t1 * FPS))], chunksize=2): ff.stdin.write(b)
    ff.stdin.close(); sys.exit(ff.wait())
