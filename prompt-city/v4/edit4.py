# Montage de la version « 2,506 buildings. 14 designs. »   python3 edit4.py RUSHES SORTIE.mp4 [--son mix.wav] [--stills t,t] [--images DOSSIER] [t0 t1]
# RUSHES : open/ designs/ (shots4.py), ids/open|designs|system/ (shots4.py ids:…), system/ noeuds/ (v3), hook/ wave/ finale/ (v2).
# Une couleur = un modèle, du début à la fin : les teintes viennent des masques « ids », donc du vrai modèle utilisé par Blender pour chaque bâtiment.
import sys, os, json, math, subprocess, glob, colorsys
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2')]
from multiprocessing import Pool
import numpy as np, cv2
import edit as E, edit3 as X, flow, flow4 as F4
from edit import grade, frame, stamp, T_, F, MONO, ramp, lerp, out3, sm
from edit3 import glow, poly, dot, bez, part, cable, left, node, pointer, n2s, bracket, BLD, CNT, WF
W, HH, FPS, DUR = 1080, 1920, 30, F4.DUR; MED, BOLD, BLACK = F + 'InterDisplay-Medium.otf', F + 'InterDisplay-Bold.otf', F + 'InterDisplay-ExtraBold.otf'
WHITE, GOLD, CY = (1, 1, 1), (.26, .80, 1.), (1., .80, .36)   # BGR
FACTS = json.load(open(f'{H}/chiffres.json')); NAMES = sorted(FACTS['par_modele'], key=lambda n: n[-2:]); TOTAL = [FACTS['par_modele'][n] for n in NAMES]
HUE = [44, 28, 14, 0, 345, 328, 268, 226, 188, 300, 152, 250, 208, 172]   # modèles bas : de l'or au rose ; tours : du violet au vert d'eau
COL = np.array([(0, 0, 0)] + [colorsys.hsv_to_rgb(h / 360, .74 if k % 2 else .60, 1.)[::-1] for k, h in enumerate(HUE)], np.float32)
A_, B_ = 9, 10   # les deux modèles mis en avant dans l'accroche (numéros 1-14)
# ── images de base ──
def raw(root, name, T):
    r = frame(root, name, T); return r if r.shape[:2] == (HH, W) else cv2.resize(r, (W, HH), interpolation=cv2.INTER_CUBIC)
def ids(root, name, k, z=1.):
    p = f'{root}/ids/{name}/{k:04d}.png'
    if not os.path.exists(p): return None
    return push(((cv2.imread(p, -1).astype(np.uint16) + 8) // 16).astype(np.uint8), z, q=cv2.INTER_NEAREST)
def push(im, k, cx=540, cy=1000, q=cv2.INTER_CUBIC): return im if k <= 1.0005 else cv2.warpAffine(im, np.float32([[k, 0, cx * (1 - k)], [0, k, cy * (1 - k)]]), (W, HH), flags=q)   # léger recadrage avant
def lift(im, gain=1., sat=1., gam=1.):   # éclaircir et saturer sans brûler les lumières
    if gain != 1 or gam != 1: im = 1 - (1 - np.clip(im, 0, 1) ** gam) ** gain
    if sat != 1: l = im.mean(axis=2, keepdims=True); im = l + (im - l) * sat
    return np.clip(im, 0, 1).astype(np.float32)
def tint(im, idx, w, line=1., glo=.35):   # w[1..14] : force de la couleur de chaque modèle
    w = np.asarray(w, np.float32)
    if idx is None or w.max() <= .004: return im
    m = cv2.GaussianBlur(w[idx], (0, 0), .7)[..., None]; C = COL[idx]; l = im.max(axis=2, keepdims=True); L = .10 + 1.02 * l; new = C * L + .30 * np.clip(l - .55, 0, 1); d = im * (1 - m) + new * m
    e = np.zeros(idx.shape, bool); e[1:] |= idx[1:] != idx[:-1]; e[:, 1:] |= idx[:, 1:] != idx[:, :-1]; wide = cv2.dilate(idx, np.ones((2, 2), np.uint8)); q = (w[wide] * e).astype(np.float32); q = cv2.GaussianBlur(q, (0, 0), .8)[..., None] * line; d = d * (1 - np.clip(q, 0, 1) * .55) + COL[wide] * np.clip(q, 0, 1) * .75
    s = cv2.resize(C * m * np.clip(l, .25, 1), (W // 4, HH // 4), interpolation=cv2.INTER_AREA); g = cv2.resize(cv2.GaussianBlur(s, (0, 0), 4) * .6 + cv2.GaussianBlur(s, (0, 0), 14) * .7, (W, HH), interpolation=cv2.INTER_LINEAR) * glo; return 1 - (1 - np.clip(d, 0, 1)) * (1 - np.clip(g, 0, 1))
def shade(im, y0, y1, op):   # voile doux derrière un texte posé sur le ciel
    y = np.arange(HH, dtype=np.float32); im *= (1 - op * np.clip((y - y0 + 120) / 120, 0, 1) * np.clip((y1 + 160 - y) / 160, 0, 1))[:, None, None]
def big(im, tx, y, s, t, t0, t1, col=WHITE, p=BLACK, tr=-2., x=None, punch=.22, sh=.75):   # un titre qui claque : il arrive un peu trop grand et se pose en 0,18 s
    if not t0 <= t < t1: return
    u = out3((t - t0) / .18); o = min(1, .7 + u) * (1 - ramp(t, t1 - .12, t1)); A = T_(tx, p, s, tr); stamp(im, A, W / 2 if x is None else x + (A[0].shape[1] - 120) / 2, y, o, col, shadow=sh, scale=1 + punch * (1 - u))
# ── 0-4 s : l'accroche ──
def links(im, k, t, t0, t1, n=26):   # du premier exemplaire vers ses copies : des arcs de lumière qui s'étendent
    P = [(F4.project((x, y, z + h * 1.02), 'open', t), h) for x, y, z, nm, h, w, b in BLD if nm == NAMES[k - 1]]; P = [p for p, h in P if p[2] > 0 and -60 < p[0] < W + 60 and 520 < p[1] < 1700]
    if len(P) < 2: return
    P.sort(key=lambda p: p[2]); a = P[0]; o = ramp(t, t0, t0 + .1) * (1 - ramp(t, t1 - .15, t1)); m = np.zeros((HH, W), np.uint8)
    for j, b in enumerate(P[1:n]):
        u = out3((t - t0 - .012 * j) / .32)
        if u > 0: hgt = 60 + .28 * math.hypot(b[0] - a[0], b[1] - a[1]); poly(m, part(bez(a[:2], (a[0] + (b[0] - a[0]) * .25, min(a[1], b[1]) - hgt), (a[0] + (b[0] - a[0]) * .75, min(a[1], b[1]) - hgt), b[:2]), 0, u), 3, 210); u >= 1 and dot(m, b[0], b[1], 6)
    dot(m, a[0], a[1], 10); glow(im, m, o, tuple(float(q) for q in COL[k]), k=.9)
CASC = lambda k: 3.0 + .045 * k   # cascade : les 14 modèles prennent leur couleur
def opening(im, root, t):
    im = lift(im, 1.12, 1.16); idx = ids(root, 'open', round(t * FPS)); w = np.zeros(15, np.float32); rest = 0.
    for k, a, b in ((A_, .5, 2.55), (B_, 2.5, 3.05)): w[k] = max(w[k], ramp(t, a, a + .1) * (1 - ramp(t, b - .1, b)) * (.95 if t > 1.9 else .80)); rest = max(rest, w[k])
    if t >= 2.0 and t < 3.1 and idx is not None: r = (rest * .40 * ramp(t, 2.0, 2.15) * (1 - ramp(t, 2.95, 3.1))); keep = cv2.GaussianBlur((w[idx] > .1).astype(np.float32), (0, 0), 1.)[..., None]; g = im.mean(axis=2, keepdims=True); im = im * (1 - r * (1 - keep)) + (g * np.array([.62, .40, .40], np.float32)) * r * (1 - keep)   # le reste de la ville s'efface un peu
    order = [k for k in range(1, 15)]
    for j, k in enumerate(order): w[k] = max(w[k], .92 * ramp(t, CASC(j), CASC(j) + .08))
    im = tint(im, idx, w, 1., .40); shade(im, 200, 520, .30 * (1 - ramp(t, 1.8, 2.0)) + .18 * ramp(t, 2.0, 2.1))
    if t >= 2.0: links(im, A_, t, 2.0, 2.55)
    if t >= 2.5: links(im, B_, t, 2.5, 3.05)
    if t < 2.0:
        A = T_('2,506 BUILDINGS.', BLACK, 112, -3.); stamp(im, A, 540, 292, 1 - ramp(t, 1.92, 2.0), WHITE, shadow=.8); b = 1 + .07 * max(0, 1 - (t - .5) / .22) * (t >= .5); A = T_('14 DESIGNS.', BLACK, 164, -4.); stamp(im, A, 540, 436, 1 - ramp(t, 1.92, 2.0), GOLD, shadow=.8, scale=b)
    for k, a, b in ((A_, 2.0, 2.5), (B_, 2.5, 3.0)):
        if a <= t < b: c = tuple(float(q) for q in COL[k] * .85 + .15); big(im, 'SAME DESIGN', 284, 88, t, a if k == A_ else a - 1, b + .2, WHITE); n = round(TOTAL[k - 1] * min(1, (t - a) / .28)); big(im, f'× {max(1, n)}', 424, 184, t, a, b + .2, c)
    if t >= 3.0: n = sum(t >= CASC(j) for j in range(14)); big(im, '2,506 BUILDINGS.', 292, 112, t, 3.0, 4.0, WHITE, tr=-3., punch=.06); big(im, f'{n} DESIGN' + 'S.' * (n > 1), 436, 164, t, 3.0, 4.0, GOLD, tr=-4., punch=0.)
    return im
# ── 4-6 s : le prompt ; la ville rentre dans le sol ──
PROMPT = ['Build a futuristic city', 'floating above an ocean']   # le début exact du vrai prompt de la session Claude Code
def rewind(t): k = round((t - 4.0) * FPS); return 72 - k if k <= 34 else 38 - 38 * (k - 34) / 25   # d'abord image par image, puis plus vite quand la ville se replie
def prompt(im, t):
    im = lift(im, 1.34, 1.10, .86); o = ramp(t, 4.05, 4.2) * (1 - ramp(t, 5.72, 5.9)); shade(im, 180, 520, .40 * o); left(im, 'IT STARTED WITH A PROMPT', BOLD, 36, 76, 232, o, 4., col=GOLD, sh=.8); f = E.font(MONO, 66); n = int(max(0, t - 4.18) / 1.05 * sum(map(len, PROMPT)))
    for i, l in enumerate(PROMPT):
        s = l[:max(0, n - (len(PROMPT[0]) if i else 0))]; y = 338 + 92 * i
        if s: left(im, s, MONO, 66, 76, y, o, 0., sh=.9)
        if o > 0 and (len(s) < len(l) or i) and (i == 0) == (n < len(PROMPT[0])) and (n < sum(map(len, PROMPT)) or int(t * 5) % 2): x = int(76 + f.getlength(s)) + 6; r = im[y - 40:y + 40, x:x + 34]; r[:] = r * (1 - o) + np.array(CY, np.float32) * o
    if t > 5.6:   # la phrase descend sur l'île
        hub = F4.project((0, -3.2, 0), 'designs', 6.0)[:2]; u = out3((t - 5.62) / .30); P = bez((420, 480), (430, 760), (540, 820), hub); m = np.zeros((HH, W), np.uint8); poly(m, part(P, ramp(t, 5.8, 6.0) * .9, u), 5); dot(m, *part(P, 0, u)[-1], 10); glow(im, m, 1.)
    return im
# ── 6-8,3 s : les 14 vrais modèles ──
def ring(m, x, y, r, v=255, sq=.34, w=3): cv2.ellipse(m, (round(x * 16), round(y * 16)), (round(r * 16), round(r * sq * 16)), 0, 0, 360, int(v), w, cv2.LINE_AA, 4)
def designs(im, root, t):
    k = 1 - ramp(t, 7.9, 8.3); im = lift(im, 1.06 + .22 * ramp(t, 7.4, 8.3), 1.10); idx = ids(root, 'designs', round((t - 6.0) * FPS)); w = np.zeros(15, np.float32)
    for i in range(14): a = t - F4.POP(i); w[i + 1] = 0 if a < 0 else max(.50, .95 - 1.2 * a)
    im = tint(im, idx, w, .9, .45); m = {}
    for i in range(14):   # une onde colorée au pied de chaque modèle qui sort, cachée par les bâtiments devant elle
        a = t - F4.POP(i)
        if 0 <= a < .45: x, y, _ = F4.SPOT[i]; u, v, d = F4.project((x, y, 0), 'designs', t); q = np.zeros((HH, W), np.uint8); ring(q, u, v, 30 + 120 * out3(a / .45), 255 * (1 - a / .45), w=4); q[idx > 0] = 0; glow(im, q, .9, tuple(float(c) for c in COL[i + 1]), k=.8)
    if t < 6.25: hub = F4.project((0, -3.2, 0), 'designs', t); q = np.zeros((HH, W), np.uint8); ring(q, hub[0], hub[1], 40 + 900 * out3((t - 6.0) / .4), 255 * (1 - (t - 6.0) / .25)); glow(im, q, .9)
    n = sum(t >= F4.POP(i) for i in range(14)); o = 1 - ramp(t, 8.0, 8.12)
    if n and o > 0: shade(im, 200, 500, .22 * o); b = 1 + .08 * max(0, 1 - (t - max(F4.POP(i) for i in range(14) if t >= F4.POP(i))) / .1); A = T_(str(n), BLACK, 230, -6.); stamp(im, A, 540, 318, o, GOLD, shadow=.7, scale=b); stamp(im, T_('BUILDING DESIGN' + 'S' * (n > 1), BOLD, 54, 5.), 540, 462, o, WHITE, shadow=.8)
    return im
def landmark(im, t):   # la flèche centrale est à part : elle n'est ni dans les 14 modèles ni dans les 2 506 immeubles
    if not 7.5 <= t < 8.6: return
    o = ramp(t, 7.5, 7.62) * (1 - ramp(t, 8.48, 8.6)); u, v, d = F4.project((0, 0, 7.6), 'designs', t); left(im, '+ 1 CENTRAL TOWER', BOLD, 36, u + 112, v, o, 1., sh=.9); q = np.zeros((HH, W), np.uint8); poly(q, [(u + 34, v), (u + 100, v)], 3); glow(im, q, o, k=.6)
FIRST = [(x, y, z, NAMES.index(nm), h, w) for x, y, z, nm, h, w, b in BLD if b <= round(8.95 * FPS)]; RISE = lambda x, y: 8.27 + .08 * max(0, math.hypot(x, y) - 3.6)
def seeds(im, t):   # au branchement, chaque modèle envoie sa lumière à ses copies : une ligne par immeuble vraiment construit, de sa couleur
    if not 7.95 <= t < 9.1: return
    M = {}
    for j, (x, y, z, i, h, w) in enumerate(FIRST):
        e = RISE(x, y); a = (t - (e - .26)) / .26; f = 1 - ramp(t, e + .02, e + .28)
        if a <= 0 or f <= 0: continue
        sx, sy, _ = F4.SPOT[i]; p = F4.project((sx, sy, 1.4 if i < 6 else 3.2), 'designs', t); q = F4.project((x, y, 0), 'designs', t); P = bez(p[:2], (p[0], p[1] - 90), (q[0], q[1] - 170), q[:2]); m = M.setdefault(i, np.zeros((HH, W), np.uint8)); poly(m, part(P, max(0, a - .75) if a < 1 else .25 + .75 * (1 - f), min(1, a)), 2, 235 * f)
    for i, m in M.items(): glow(im, m, .85, tuple(float(c) for c in COL[i + 1]), k=.8)
# ── 8,3-14,5 s : le système ──
def nd(im, root, i, T, o):   # un vrai nœud (v3), à l'instant T du système, avec son propre fondu
    if o <= 0: return None
    q = im.copy(); r = node(q, root, i, T, -9, 99); im[:] = im * (1 - o) + q * o; return r and (r[0], o)
fade = lambda t, a, b: ramp(t, a, a + .15) * (1 - ramp(t, b - .15, b))
UP = {int(k): v for k, v in json.load(open(f'{H}/debout.json')).items()}; STEP = [(k, CNT[k] - CNT[k - 1]) for k in sorted(CNT) if k > 200 and CNT[k] > CNT[k - 1]]   # îles : image où Blender ajoute leurs immeubles, et combien
def built(t):   # immeubles debout à l'instant t du clip, d'après Blender : debout.json (sortis du sol), puis compte.json ; les immeubles d'une île s'ajoutent pendant qu'elle monte, jamais avant qu'elle existe
    k = (F4.city(t) - 6.0) * FPS; i = int(k + 1e-6)
    if i <= 90: return UP.get(i, 0)
    return CNT[min(i, 200)] + sum(round(n * max(0., min(1., (k - a) / 7.))) for a, n in STEP)
def born(im, t, T):   # chaque immeuble qui naît laisse un trait de sa couleur, à sa vraie place
    M = {}
    for x, y, z, nm, h, w, b in BLD:
        a = T - b / FPS
        if b <= round(8.95 * FPS) or not 0 <= a < .34: continue
        i = NAMES.index(nm); u0, v0, _ = flow.project((x, y, 0), T); u1, v1, _ = flow.project((x, y, (h * .5 + 1.1) * min(1, a / .12)), T); poly(M.setdefault(i, np.zeros((HH, W), np.uint8)), [(u0, v0), (u1, v1)], 4, 255 * (1 - a / .34))
    for i, m in M.items(): glow(im, m, .9, tuple(float(c) for c in COL[i + 1]), k=.8)
def total(im, t, o, y=300, x=632):
    n = built(t); b = 1 + .10 * max(0, 1 - (t - 13.0) / .3) * (t >= 13.0); left(im, f'{n:,}', BLACK, 138, x, y, o, -4., sc=b, sh=.8); left(im, 'BUILDINGS', BOLD, 42, x + 6, y + 100, o, 5., sh=.8)
def verb(im, tx, t, a, b, y, x=638):
    o = ramp(t, a, a + .10) * (1 - ramp(t, b - .12, b)); o > 0 and left(im, tx, BLACK, 74, x, y, o, 0., col=GOLD, sh=.8)
def system(im, root, t):
    T = F4.city(t); k = 1 - .75 * ramp(t, 13.4, 14.4); im = lift(im, 1.06 + .24 * k, 1.06 + .10 * k); idx = ids(root, 'system', round((T - 6.0) * FPS)); s = lerp(.88, .64, ramp(t, 9.2, 10.4)); im = tint(im, idx, [0] + [s] * 14, .7, .30 * min(1, s / .5)); born(im, t, T); C = []; shade(im, 180, 520, .16 * k)
    if t < 10.45:   # densité
        a, b = 8.55, 10.45; o = fade(t, a, b); p = n2s(1, -560, 104); hub = flow.project((3.4, -4.6, .6), T)[:2]; cable(im, bez(p, (p[0] + 130, p[1] + 10), (p[0] + 90, 900), hub), t, 8.9, b, o, 5); C.append(nd(im, root, 1, max(8.9, T), o))
    if 10.33 <= t < 11.55:   # hauteur : la courbe quitte le nœud et se pose sur la ville
        a, b = 10.33, 11.5; o = fade(t, a, b); C.append(nd(im, root, 2, max(11.0, min(12.7, T)), o)); g, w = X.curve_pts(T), X.widget_pts(T); q = sm((t - 10.42) / .28); m = np.zeros((HH, W), np.uint8); r = np.abs(np.linspace(-1, 1, 121)); fly = np.c_[np.interp(r, np.linspace(0, 1, 121), w[:, 0]), np.interp(r, np.linspace(0, 1, 121), w[:, 1])]; poly(m, fly * (1 - q) + g * q, 6); glow(im, m, o, k=1.2)
    if 11.4 <= t < 13.15:   # îles
        a, b = 11.42, 13.12; p = n2s(3, -860, 104); m = np.zeros((HH, W), np.uint8); rise = flow.params(T)['rise']
        for i in range(1, 9):
            x, y, z, s_ = WF.island(i, rise); q = t - F4.city_at(X.BORN[i])
            if not 0 < q < .75: continue
            u, v, dz = flow.project((x, y, z), T); r = 10 * s_ / dz * flow.cam(T)[2] / 36 * 1920; o = min(1, q / .08) * (1 - ramp(q, .42, .75))
            if -r < u < W + r and v < HH: bracket(im, u - r * 1.05, v - r * .95, u + r * 1.05, v + r * .85, o, l=max(12, r * .25), w=4); poly(m, part(bez(p, (p[0] + 46, p[1] + 330), (u + (p[0] - u) * .25, v - r - 170), (u, v - r * .95)), 0, out3(q / .18)), 4, 255 * o)
        glow(im, m, .9 * fade(t, a, b)); C.append(nd(im, root, 3, max(13.2, min(14.7, T)), fade(t, a, b)))
    if 13.1 <= t < 14.5: p = n2s(4, -380, 27); s_ = X.sun_pos(T); cable(im, bez(p, (p[0] + 60, p[1]), (s_[0] + 8, s_[1] - 150), (s_[0], s_[1] - 36)), t, 13.15, 14.45, 1., 5); C.append(nd(im, root, 4, max(15.2, min(16.7, T)), fade(t, 13.1, 14.45)))
    for c in C:
        if c: (x, y), o = c; pointer(im, x, y, o * o * X.seen(min(T, 14.7) if t < 13.12 else T))
    return im
def numbers(im, t):   # compteur continu : il n'est à l'écran que lorsqu'il avance, puis sur le total exact
    o = ramp(t, 8.28, 8.36) * (1 - ramp(t, 10.28, 10.40))
    if o > 0: total(im, t, o)
    verb(im, 'TALLER', t, 10.42, 11.45, 300); o = ramp(t, 11.56, 11.66) * (1 - ramp(t, 13.78, 13.9)); o > 0 and total(im, t, o); o = ramp(t, 13.0, 13.1) * (1 - ramp(t, 13.78, 13.9)); o > 0 and left(im, '14 DESIGNS', BLACK, 66, 636, 472, o, -1., col=GOLD, sh=.8); verb(im, 'SUNSET', t, 13.86, 14.45, 300)
# ── 17-22 s : le vol, puis le plongeon jusqu'à la première image ──
JN = 19.5; FA = [(17.0, 1.45), (17.7, 2.35), (18.6, 4.10), (19.25, 5.35), (JN, 5.95)]; FB = [(JN, 1.86), (20.2, 2.62), (21.0, 3.77)]; XF = .16
def flight(root, t):
    pk = lambda K, q: F4.pick(K, q); a = lambda q: raw(root, 'finale', pk(FA, q)); b = lambda q: raw(root, 'hook', max(1.86, pk(FB, q)))
    if t < JN - XF: return grade(a(t))
    if t >= JN + XF: return grade(b(t))
    k = (t - JN + XF) / (2 * XF); z = 1 + .22 * k; A = cv2.warpAffine(a(t), np.float32([[z, 0, 540 * (1 - z)], [0, z, 1000 * (1 - z)]]), (W, HH)); B = b(t); return grade(cv2.addWeighted(A, 1 - sm(k), B, sm(k), 0))
def dive_T(t): u = max(0., min(1., (t - 21.0) / 1.0)); return 3.62 * (1 - (1.5 * u - .5 * u * u * u)) if u < 1 else 0.   # à rebours de l'accroche : du large jusqu'à sa première image
def between(root, T):   # une image entre deux images calculées, par le mouvement mesuré entre elles
    k = int(T * FPS + 1e-6); f = T * FPS - k; a = raw(root, 'open', k / FPS)
    if f < .02: return a.astype(np.float32)
    b = raw(root, 'open', (k + 1) / FPS)
    if k not in FLOW:
        q = [cv2.resize(cv2.cvtColor(i, cv2.COLOR_BGR2GRAY), (W // 2, HH // 2), interpolation=cv2.INTER_AREA) for i in (a, b)]; d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        FLOW[k] = [cv2.resize(d.calc(*p, None), (W, HH), interpolation=cv2.INTER_LINEAR) * 2 for p in (q, q[::-1])]
    X0, Y0 = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(HH, dtype=np.float32)); u, v = FLOW[k]
    A = cv2.remap(a, X0 - f * u[..., 0], Y0 - f * u[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); B = cv2.remap(b, X0 - (1 - f) * v[..., 0], Y0 - (1 - f) * v[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return A.astype(np.float32) * (1 - f) + B.astype(np.float32) * f
FLOW = {}
def dive(root, t):   # le flou de mouvement d'un plongeon quatre fois plus rapide : la moyenne de l'image pendant la pose
    a, b = [dive_T(t + d / FPS) for d in (-.32, .32)]; n = max(1, min(21, round(abs(a - b) * FPS * 5))); FLOW.clear(); acc = np.zeros((HH, W, 3), np.float32)
    for j in range(n): acc += between(root, a + (b - a) * (j + .5) / n) / n
    im = lift(grade(acc), 1.12, 1.16); T = dive_T(t); return tint(im, ids(root, 'open', round(T * FPS)), [0] + [.80 * (1 - ramp(t, 21.05, 21.6))] * 14, .6, .35)
def shot(root, t):
    n = F4.seg(t)
    if n == 'open': im = opening(grade(raw(root, 'open', t)), root, t)
    elif n == 'prompt': im = prompt(grade(raw(root, 'hook', E.src('hook', max(0, rewind(t)) / FPS))), t)
    elif n == 'designs': im = designs(grade(raw(root, 'designs', t - 6.0)), root, t)
    elif n == 'city': im = system(grade(raw(root, 'system', F4.city(t) - 6.0)), root, t)
    elif n == 'wave': im = tint(lift(grade(push(raw(root, 'wave', t - 14.5), 1 + .12 * sm((t - 14.9) / 2.3), 540, 1000)), 1.06, 1.06), ids(root, 'wave', round((t - 14.5) * FPS), 1 + .12 * sm((t - 14.9) / 2.3)), [0] + [.64 * (1 - ramp(t, 14.8, 16.1))] * 14, .7, .30)   # les couleurs des modèles se fondent dans les vraies lumières
    elif n == 'flight': im = lift(flight(root, t), 1.16, 1.08, .92)
    else: im = dive(root, t)
    if n in ('designs', 'city'): seeds(im, t); landmark(im, t); numbers(im, t)
    for a, g in ((2.0, .10), (4.0, .22), (6.0, .16), (8.0, .22), (13.0, .10), (17.0, .30), (21.0, .34)):
        if a <= t < a + .2: im += (g * (1 - (t - a) / .2) ** 2) * (1 - im)
    return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def job(a): root, t = a; return cv2.imencode('.jpg', shot(root, t), [cv2.IMWRITE_JPEG_QUALITY, 98, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k, d=None: A.pop(A.index(k) + 1) if k in A else d; son, stills, imgs = opt('--son'), opt('--stills'), opt('--images'); A = [a for a in A if not a.startswith('--')]; root, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, DUR)
    if stills:
        os.makedirs(out, exist_ok=True)
        with Pool(4) as p:
            for t, b in zip(stills.split(','), p.imap(job, [(root, float(t)) for t in stills.split(',')])): open(f'{out}/{float(t):05.2f}.jpg', 'wb').write(b)
        sys.exit()
    N = range(round(t0 * FPS), round(t1 * FPS)); imgs = imgs or out + '.images'; os.makedirs(imgs, exist_ok=True); F_ = [k for k in N if not os.path.exists(f'{imgs}/{k:04d}.jpg')]   # images rangées sur le disque, reprise possible ; SORTIE = - pour s'arrêter là
    with Pool(4) as p:
        for k, b in zip(F_, p.imap(job, [(root, k / FPS) for k in F_], chunksize=2)): open(f'{imgs}/{k:04d}.jpg', 'wb').write(b)
    if out == '-': sys.exit()
    sys.exit(subprocess.call(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-start_number', str(N[0]), '-i', f'{imgs}/%04d.jpg'] + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + ['-frames:v', str(len(N)), '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '40M', '-bufsize', '60M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest'] if son else []) + ['-movflags', '+faststart', out]))
