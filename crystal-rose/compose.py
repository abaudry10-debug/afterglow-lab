"""Le montage : pose la vraie interface de Blender, le curseur, les liaisons lumineuses et les textes sur les images calculées.
python3 compose.py IMAGES SORTIE [PART=0/3] ; ONLY=12,40 : ces images ; les positions viennent de film/souris_*.json (vraie souris) et de la caméra de flow.py."""
import sys, os, json, glob, math, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import flow; from flow import FPS, N, STEP, soft, ease
HERE = flow.HERE; W, H = 1080, 1920; cv2.setNumThreads(1); FONT = '/usr/share/fonts/opentype/inter/InterDisplay-%s.otf'
GOLD, TEAL, WHITE = (255, 196, 96), (0, 214, 163), (255, 255, 255)
MOUSE = {}; [MOUSE.update(json.load(open(f))) for f in glob.glob(f'{HERE}/film/souris_*.json')]
lerp = lambda a, b, k: a + (b - a) * k
def ramp(t, a, b): return soft((t - a) / (b - a))
def win(t, a, b, i=.25, o=.25): return min(ramp(t, a, a + i), 1 - ramp(t, b - o, b))
# ---------- images calculées
def load(d, f):
    p = f'{d}/{f:04d}.png'; im = cv2.imread(p) if os.path.exists(p) else None; return None if im is None else im[..., ::-1]
def flowmid(a, b):
    """image intermédiaire par flux optique (prévisualisation calculée une image sur deux)"""
    g = [cv2.cvtColor(x, cv2.COLOR_RGB2GRAY) for x in (a, b)]; D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); F = D.calc(g[0], g[1], None); G = D.calc(g[1], g[0], None); h, w = g[0].shape; y, x = np.mgrid[:h, :w].astype(np.float32)
    A = cv2.remap(a, x - F[..., 0] * .5, y - F[..., 1] * .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); B = cv2.remap(b, x - G[..., 0] * .5, y - G[..., 1] * .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return cv2.addWeighted(A, .5, B, .5, 0)
def base(d, f):
    im = load(d, f)
    if im is None:
        a, b = load(d, f - 1), load(d, (f + 1) % N); im = a if b is None else flowmid(a, b) if a is not None else b
    if im is None: im = np.zeros((576, 324, 3), np.uint8)
    h, w = im.shape[:2]; q = cv2.resize(im, (270, 480), interpolation=cv2.INTER_AREA).astype(np.float32); l = q.max(2, keepdims=True); g = q * np.clip((l - 175) / 80, 0, 1); g = cv2.GaussianBlur(g, (0, 0), 5) * .45 + cv2.GaussianBlur(g, (0, 0), 20) * .55   # halo des parties lumineuses, au quart de la taille
    if (w, h) != (W, H): im = cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC); im = cv2.addWeighted(im, 1.35, cv2.GaussianBlur(im, (0, 0), 3), -.35, 0)
    return cv2.addWeighted(im, 1., np.clip(cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR), 0, 255).astype(np.uint8), .55, 0)
# ---------- projection : où se trouve un point de la rose dans l'image
def proj(P, t):
    c = flow.camera(t); e, a = math.radians(c['el']), math.radians(c['az']); T = np.array(c['tgt']); d = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)]); p = T + c['dist'] * d; z = d; x = np.cross([0, 0, 1], z); x /= np.linalg.norm(x); y = np.cross(z, x); q = np.array(P) - p; k = c['lens'] / 24. / -(q @ z)
    return W / 2 + (q @ x) * k * H, H / 2 - (q @ y) * k * H - c['up'] * H
def heart(im, t):
    """étalonnage de l'étape 7 : pendant que le studio est éteint, les rouges et les ors s'éclaircissent autour du cœur, en proportion de la valeur « Strength » lue dans Blender ; sans effet quand le studio est allumé"""
    p = flow.params(t); k = p['core'] / flow.A_['core'] * min(max((1 - p['studio']) / .87, 0.), 1.)
    if k <= .004: return im
    x, y = proj((0, 0, .30), t); X, Y = np.meshgrid(np.arange(W // 4, dtype=np.float32) * 4 - x, np.arange(H // 4, dtype=np.float32) * 4 - y); w = cv2.resize(.30 + .70 * np.exp(-(X * X + Y * Y * 1.7) / 470.**2), (W, H))[..., None]
    f = im.astype(np.float32) / 255.; warm = np.clip((f[..., :1] - f[..., 2:]) / (f[..., :1] + .04) * 1.3, 0, 1); v = f * (1 + HEART * k * warm * w) ** (1 / 2.2); v = np.where(v > .8, .8 + .2 * np.tanh((v - .8) / .2), v)
    q = cv2.resize(v * warm * w, (W // 4, H // 4), interpolation=cv2.INTER_AREA); g = cv2.resize(cv2.GaussianBlur(q, (0, 0), 9) * .5 + cv2.GaussianBlur(q, (0, 0), 34) * .6, (W, H)) * (1., .62, .45); v = 1 - (1 - v) * (1 - np.clip(g * .62 * k, 0, 1)); return (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)
HEART = 3.2
# ---------- éléments dessinés
def over(im, rgba, x, y, op=1.):
    """pose une image RGBA (uint8) sur im, en place"""
    x, y = int(round(x)), int(round(y)); h, w = rgba.shape[:2]; x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, W), min(y + h, H)
    if x1 <= x0 or y1 <= y0 or op <= .003: return
    s = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; a = (s[..., 3:].astype(np.uint16) * int(op * 256) + 128) // 256; r = im[y0:y1, x0:x1]; r[:] = ((s[..., :3].astype(np.uint16) * a + r.astype(np.uint16) * (255 - a) + 127) // 255).astype(np.uint8)
def add(im, L, k=1.): return cv2.add(im, np.clip(L * k, 0, 255).astype(np.uint8))
def arrow(h=70):
    k = 4; P = [(0, 0), (0, 17), (4, 13.2), (6.9, 19.6), (9.6, 18.4), (6.8, 12.2), (12.2, 12.2)]; s = h / 20 * k; im = Image.new('RGBA', (h * k, int(h * 1.2) * k), 0); d = ImageDraw.Draw(im); q = [(x * s + 6 * k, y * s + 6 * k) for x, y in P]; d.polygon(q, fill=(255, 255, 255, 255)); d.line(q + q[:2], fill=(16, 16, 22, 255), width=3 * k, joint='curve'); im = im.resize((h, int(h * 1.2)), Image.LANCZOS); a = np.asarray(im); sh = cv2.GaussianBlur(cv2.copyMakeBorder(a[..., 3], 12, 28, 12, 28, cv2.BORDER_CONSTANT), (0, 0), 7); o = np.zeros((*sh.shape, 4), np.uint8); o[..., 3] = sh * .6; o = Image.fromarray(o); o.alpha_composite(im, (8, 6)); return np.asarray(o)
ARROW = arrow(); _T = {}
def font(s, w='Black'): return _T.setdefault(('f', s, w), ImageFont.truetype(FONT % w, s))
def text(runs, size, weight='Black', track=0, shadow=1.):
    """texte sur une ou plusieurs lignes : runs = [[(mot, couleur), …], …] ; image RGBA avec ombre douce, gardée en mémoire"""
    key = (json.dumps(runs), size, weight, track, shadow)
    if key in _T: return _T[key]
    f = font(size, weight); lh = int(size * 1.06); ws = [sum(f.getlength(s) + track * len(s) for s, _ in r) for r in runs]; pad = 40; w = int(max(ws)) + 2 * pad; h = lh * len(runs) + int(size * .25) + 2 * pad; im = Image.new('RGBA', (w, h), 0); d = ImageDraw.Draw(im)
    for i, r in enumerate(runs):
        x = pad + (max(ws) - ws[i]) / 2 * (len(runs) > 1)
        for s, c in r:
            if track:
                for ch in s: d.text((x, pad + i * lh), ch, font=f, fill=(*c, 255)); x += f.getlength(ch) + track
            else: d.text((x, pad + i * lh), s, font=f, fill=(*c, 255)); x += f.getlength(s)
    al = np.asarray(im)[..., 3]; sh = np.clip(cv2.GaussianBlur(al, (0, 0), size * .16).astype(np.float32) * 1.1 + cv2.GaussianBlur(al, (0, 0), size * .04) * .5, 0, 235) * shadow; o = np.zeros((h, w, 4), np.uint8); o[..., :3] = (6, 5, 16); o[..., 3] = sh; o = Image.fromarray(o); o.alpha_composite(im); _T[key] = np.asarray(o); return _T[key]
def title(im, runs, size, cy, op=1., weight='Black', dy=0., cx=W / 2, track=0, left=None):
    if op <= .003: return
    q = text(runs, size, weight, track); over(im, q, (cx - q.shape[1] / 2) if left is None else left - 40, cy - q.shape[0] / 2 + dy, op)
def beam(im, A, B, k, t, col0=GOLD, col1=GOLD, bend=.22, speed=1.5):
    """liaison lumineuse du curseur vers la partie de la rose qui change ; des impulsions remontent le long du trait"""
    if k <= .01: return im
    A, B = np.array(A, float), np.array(B, float); n = np.array([-(B - A)[1], (B - A)[0]]); C = (A + B) / 2 + n * bend; u = np.linspace(0, 1, 90)[:, None]; P = (1 - u)**2 * A + 2 * u * (1 - u) * C + u * u * B; L = np.zeros((H, W), np.uint8)   # OpenCV ne lisse les traits que sur des images 8 bits
    reach = min(1., k * 1.25); pul = np.clip(1 - np.abs(((u[:, 0] * 2.2 - t * speed) % 1.) - .5) * 5., 0, 1)
    for i in range(int(89 * reach)):
        e = .30 + .70 * pul[i]; cv2.line(L, tuple(int(v * 16) for v in P[i]), tuple(int(v * 16) for v in P[i + 1]), int(255 * e), 2 if pul[i] < .4 else 4, cv2.LINE_AA, 4)
    if reach >= 1: cv2.circle(L, tuple(int(v * 16) for v in B), 12 * 16, 230, -1, cv2.LINE_AA, 4)
    q = cv2.resize(L, (W // 8, H // 8), interpolation=cv2.INTER_AREA).astype(np.float32); G = cv2.GaussianBlur(q, (0, 0), 1.6) * 2.6 + cv2.GaussianBlur(q, (0, 0), 6) * 3.; G = np.clip(cv2.resize(G, (W, H), interpolation=cv2.INTER_LINEAR) + L * 1.1, 0, 420) * min(1., k * 1.4) / 255.; return cv2.add(im, np.clip(G[..., None] * np.array(col0, np.float32), 0, 255).astype(np.uint8))
# ---------- la vraie interface
def ui(name, f):
    d = f'{HERE}/film/{name}'; fs = sorted(int(x[:4]) for x in os.listdir(d)); q = min(max(f, fs[0]), fs[-1])
    if q not in fs: q -= 1
    a = cv2.imread(f'{d}/{q:04d}.png', cv2.IMREAD_UNCHANGED); m = MOUSE[f'{name}/{q}']; return (a[..., [2, 1, 0, 3]] if a.shape[2] == 4 else a[..., ::-1]), m
SEAM = 1013   # limite entre la vue 3D et l'éditeur de nœuds dans la fenêtre filmée
TOP = dict(hook=66, spiral=66, bloom=66, core=190, dust=118)   # au-dessus : barre de l'éditeur, à masquer
KN = dict(core=1., dust=1.); NY = 1130   # nœud détouré : échelle (0,84 sinon), hauteur du haut du nœud
HEAD = dict(hook=72, spiral=72, bloom=72, core=236, dust=150)
def node(im, name, f, k):
    """nœud détouré ; k : présence (0 à 1). Rend la position de la souris à l'écran et l'état du bouton"""
    KC = KN.get(name, .84); X0 = (W - 960 * KC) / 2; a, m = ui(name, f); h, w = a.shape[:2]; al = a[..., 3].astype(np.float32); e = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / 46., 0, 1); al *= e[None]; al[:TOP[name]] = 0; al[-24:] = 0; a = np.dstack([a[..., :3], al.astype(np.uint8)]); q = cv2.resize(a, None, fx=KC, fy=KC, interpolation=cv2.INTER_AREA)
    y0 = NY - HEAD[name] * KC + (1 - k) * 110; sh = np.zeros((q.shape[0] + 80, q.shape[1] + 80, 4), np.uint8); sh[..., 3] = cv2.GaussianBlur(cv2.copyMakeBorder(q[..., 3], 40, 40, 40, 40, cv2.BORDER_CONSTANT), (0, 0), 18) * .75; over(im, sh, X0 - 40, y0 - 22, k); over(im, q, X0, y0, k); return (X0 + m[0] * KC, y0 + m[1] * KC, m[2])
def panel(im, name, f, k, full=0.):
    """fenêtre de Blender : l'éditeur de nœuds en bas (k : montée), ou toute la fenêtre (full : bord de la fenêtre qui remonte)"""
    a, m = ui(name, f); dy = int(round((1 - k) * (H - SEAM + 40)))
    if full > 0: y = int(round(lerp(SEAM, 0, full))); im[y:SEAM] = a[y:SEAM]
    if dy < H - SEAM: im[SEAM + dy:] = a[SEAM:H - dy]
    if full < 1 and dy < H - SEAM: y = SEAM + dy if full <= 0 else y; g = np.clip(1 - np.abs(np.arange(-26, 27)) / 26., 0, 1)[:, None, None]**2 * np.array(GOLD, np.float32) * (.20 + .9 * (0 < full < 1 or 0 < k < 1)); y0 = max(0, y - 26); im[y0:y + 27] = cv2.add(im[y0:y + 27], np.broadcast_to(g, (53, W, 3))[53 - (min(H, y + 27) - y0):].astype(np.uint8)); im[max(0, y - 1):y + 1] = (120, 100, 70)
    return (m[0], m[1] + dy, m[2])
def cursor(im, m, k=1.):
    s = .92 if m[2] else 1.
    if m[2]: L = np.zeros((130, 130, 4), np.uint8); L[..., :3] = GOLD; cv2.circle(L, (65, 65), 30, (*GOLD, 255), 3, cv2.LINE_AA); g = cv2.GaussianBlur(L[..., 3], (0, 0), 6); L[..., 3] = cv2.add(L[..., 3], g); L[..., :3] = GOLD; over(im, L, m[0] - 65, m[1] - 65, .9 * k)
    q = ARROW if s == 1 else cv2.resize(ARROW, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); over(im, q, m[0] - 12 * s, m[1] - 10 * s, k)
# ---------- les textes
CAP = [('', 'DRAW ONE PETAL', 3.80, 5.28), ('cup', 'CUP THE PETAL', 5.32, 6.26), ('curl', 'CURL THE TIP', 6.30, 7.32), ('petals', 'MULTIPLY IT BY 34', 7.45, 8.84), ('angle', 'TURN EACH ONE 137.5°', 8.88, 10.62), ('grow', 'GROW GOLD VEINS', 11.10, 13.30),
       ('', 'PLUG IN THE COLOR', 13.55, 14.62), ('trans', 'TURN IT INTO CRYSTAL', 14.66, 16.85), ('core', 'LIGHT ITS HEART', 17.0, 18.72), ('dust', 'ADD STARDUST', 18.86, 20.36), ('bloom', 'NOW LET IT BLOOM', 20.52, 22.75)]
SOFT = [(3.8, 7.32, 'BLENDER  ·  GEOMETRY NODES'), (7.45, 10.62, 'BLENDER  ·  GEOMETRY NODES'), (11.10, 13.30, 'BLENDER  ·  GEOMETRY NODES'), (13.55, 18.72, 'BLENDER  ·  SHADER EDITOR'), (18.86, 22.75, 'BLENDER  ·  GEOMETRY NODES')]
TGT = dict(cup=(.16, .55, .16), curl=(0., .86, .30), petals=(0, 0, .42), angle=(0, 0, .42), grow=(.25, -.45, .30), trans=(-.2, -.42, .34), core=(0, 0, .36), dust=(.75, 0, .75), bloom=(0, 0, .42), link=(.2, -.35, .36), hook=(0, 0, .40), p2=(.40, .72, .04), p1=(.30, .40, .02), p3=(.24, .92, .04))
def capy(t): return lerp(lerp(lerp(lerp(948, 1052, ramp(t, 7.3, 7.6)), 948, ramp(t, 10.7, 11.0)), 948, 0), 1052, ramp(t, 16.8, 17.1))
HOOK = [[('EVERY SLIDER MAKES', WHITE)], [('THIS ROSE ', WHITE), ('MORE BEAUTIFUL', GOLD)]]
END = [[('34 PETALS. 9 SLIDERS.', WHITE)], [('ONE BLENDER FILE.', GOLD)]]
def veil(im, y, k):
    """voile sombre et doux derrière la légende : le texte blanc reste lisible sur les pétales blancs"""
    if 'veil' not in _T: q = np.zeros((300, W, 4), np.uint8); cv2.ellipse(q, (W // 2, 150), (440, 52), 0, 0, 360, (8, 6, 22, 255), -1); _T['veil'] = np.dstack([np.full((300, W, 3), (8, 6, 22), np.uint8), cv2.GaussianBlur(q[..., 3], (0, 0), 38)])
    over(im, _T['veil'], 0, y - 150, .62 * k)
def frame(d, f, hook=None):
    t = f / FPS; im = heart(base(d, f).copy(), t); m = None; mk = 1.
    pk = ramp(t, 3.55, 3.95) * (1 - ramp(t, 7.22, 7.52)) if t < 9 else ramp(t, 10.68, 10.98) * (1 - ramp(t, 16.72, 17.02)); full = ramp(t, 10.74, 11.06) if t < 12 else 0.
    # --- fenêtre
    if t < 9 and pk > 0: m = panel(im, 'petal', f, pk)
    if 10.6 < t < 17.1 and pk > 0:
        name = 'inside' if t < 11.10 else 'veins' if t < 13.40 else 'crystal'; fin = im.copy() if 12.55 < t < 13.2 else None; m = panel(im, name, f, pk, full if t < 12 else 1. if t < 13.15 else 0.)
        if name == 'inside': m = None
        if fin is not None:   # balayage lumineux : de la vue 3D de Blender à l'image calculée, même caméra
            s = lerp(-420, W + 300, ease((t - 12.58) / .58)); x = np.arange(W)[None] + np.arange(SEAM)[:, None] * .30; a = np.clip((s + 300 - x) / 26., 0, 1)[..., None]; im[:SEAM] = (im[:SEAM] * (1 - a) + fin[:SEAM] * a).astype(np.uint8); g = np.exp(-((x - s - 300) / 26.)**2)[..., None] * np.array(GOLD, np.float32) * .9 + np.exp(-((x - s - 300) / 110.)**2)[..., None] * np.array(GOLD, np.float32) * .35; im[:SEAM] = cv2.add(im[:SEAM], np.clip(g, 0, 255).astype(np.uint8))
    # --- nœuds détourés
    NODES = (('hook', 0., 2.62), ('spiral', 7.36, 10.74), ('core', 16.92, 18.84), ('dust', 18.90, 20.44), ('bloom', 20.50, 22.86))
    for n, a, b in NODES:
        k = win(t, a, b, .30, .20) if n != 'hook' else 1 - ramp(t, 2.40, 2.62)
        if k > 0: m = node(im, n, f, k); mk = k
    # --- liaison lumineuse
    held = [(k, a, b) for k, (_, a, b) in STEP.items() if a - .02 <= t < b + .30] + [(q, a, b) for q, (a, b) in zip(('p2', 'p1', 'p3'), flow.PULLS) if a <= t < b + .06] + ([('link', *flow.LINK)] if flow.LINK[1] - .06 <= t < flow.LINK[1] + .35 else []) + ([('hook', .25, 1.75)] if .25 <= t < 2.05 else [])
    if held and m and not (11.06 < t < 11.2):
        k, a, b = held[-1]; q = win(t, a - .02 if k != 'link' else a + .4, b + (.06 if k[0] == 'p' and len(k) == 2 else .30), .16, .24 if len(k) > 2 else .05); B = proj(TGT[k], t); im = beam(im, m[:2], B, q, t, bend=.16 if B[0] >= m[0] else -.16)
    if m: cursor(im, m, mk)
    # --- textes
    if t < 2.95 or t > 24.99:
        hk = 1 - ramp(t, 2.55, 2.9); [title(im, [r], z, y, hk) for r, z, y in zip(hook or HOOK, (88, 67), (212, 304))]
    if 2.55 < t < 3.75:   # retour à zéro : le compteur redescend
        n = round(9 * (1 - ramp(t, 2.7, 3.35))); title(im, [[(f'{n}', GOLD), ('/9', WHITE)]], 210, 1350, win(t, 2.55, 3.75, .15, .2)); title(im, [[('BACK TO A SINGLE PETAL', WHITE)]], 50, 1500, win(t, 2.55, 3.75, .15, .2), track=2)
    for k, s, a, b in CAP:
        q = win(t, a, b, .16, .10)
        if q > 0:
            y = capy(t); n = STEP[k][0] if k else None; runs = [[(f'{n}/9  ', GOLD), (s, WHITE)]] if n else [[(s, WHITE)]]; veil(im, y - 8, q); title(im, runs, 64 if len(s) < 19 else 58, y + 8, q, dy=14 * (1 - ramp(t, a, a + .18)))
    for a, b, s in SOFT:
        q = win(t, a, b, .2, .15)
        if q > 0: title(im, [[(s, (205, 208, 224))]], 27, capy(t) - 52, q, 'SemiBold', track=3)
    if t > 22.95: title(im, END, 78, 1330, win(t, 23.15, 24.92, .25, .22))
    return im
if __name__ == '__main__':
    d, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); a, b = map(int, os.environ.get('PART', '0/1').split('/')); F = [int(x) for x in os.environ['ONLY'].split(',')] if os.environ.get('ONLY') else range(N)
    for f in list(F)[a::b]: cv2.imwrite(f'{out}/{f:04d}.jpg', frame(d, f)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95])
