# Montage de la version « outils ».   python3 edit6.py RUSHES SORTIE.mp4 [--stills t,t] [t0 t1]
# RUSHES : system/ wave/ (images finales déjà calculées, v3 et v2) et v6/ (vraie fenêtre de Blender, film6.py)
#   A « panneau » : la ville plein cadre, un grand panneau Blender au-dessus ; B « deux zones » : moitié logiciel, moitié ville ; C « bascule » : la vue 3D de Blender et l'image finale, même caméra, séparées par un trait de lumière
# Dans les trois : un réglage encadré, un trait jusqu'à ce qu'il change, et la même valeur des deux côtés (../v3/flow.py).
import sys, os, json, math, subprocess
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H] + [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2')]
from multiprocessing import Pool
import numpy as np, cv2
import edit3 as E3, flow
from edit import grade, stamp, T_, F
from edit3 import glow, poly, dot, bez, part, pointer, beams, CNT, curve_pts
from edit4 import lift, shade
from flow import project, params, ramp, lerp, sm
from film6 import GO, inter, YT, value
W, HH, FPS = 1080, 1920, 30; BLACK, BOLD = F + 'InterDisplay-ExtraBold.otf', F + 'InterDisplay-Bold.otf'; WHITE, GOLD = (1, 1, 1), (.25, .80, 1.); out3 = lambda x: 1 - (1 - max(0., min(1., x))) ** 3
_d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def img(p): i = cv2.imread(p); return i
def ville(R, t): return lift(grade(img(f'{R}/system/{max(0, min(344, round((t - 6) * 30))):04d}.png')), 1.18, 1.10)
def vague(R, u):   # l'image u (décimale) du plan « wave », ralenti par le mouvement
    a = int(u); f = u - a; A = img(f'{R}/wave/{a:04d}.png')
    if f > .02 and a < 74:
        B = img(f'{R}/wave/{a + 1:04d}.png'); g = [cv2.resize(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY), (540, 960), interpolation=cv2.INTER_AREA) for x in (A, B)]; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(HH, dtype=np.float32)); up = lambda q: cv2.resize(q, (W, HH)) * 2
        u1, u2 = up(_d.calc(g[0], g[1], None)), up(_d.calc(g[1], g[0], None)); A = cv2.addWeighted(cv2.remap(A, X - f * u1[..., 0], Y - f * u1[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), 1 - f, cv2.remap(B, X - (1 - f) * u2[..., 0], Y - (1 - f) * u2[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), f, 0)
    return lift(grade(A), 1.22, 1.12)
def vue(R, d, k):   # la vue 3D de Blender ; elle tombe 4 pixels trop bas : la zone de travail est remontée, pas les barres du logiciel
    n = f'{R}/v6/{d}/%04d.png'; q = next((img(n % j) for j in (k, k - 1, k + 1, k - 2, k + 2, k - 3, k + 3) if os.path.exists(n % j)), None)
    if q is None: return np.full((HH, W, 3), .1, np.float32)
    q[90:1880] = q[94:1884]; return q.astype(np.float32) / 255
def bascule(im, v, x, slope=.0, op=1.):   # à gauche du trait : Blender ; à droite : l'image finale
    Y = np.arange(HH, dtype=np.float32)[:, None]; X = np.arange(W, dtype=np.float32)[None]; L = x + (HH / 2 - Y) * slope; m = np.clip(L - X + .5, 0, 1)[..., None]; im[:] = im * (1 - m) + v * m
    if -40 < x < W + 40: q = np.zeros((HH, W), np.uint8); poly(q, [(x + HH / 2 * slope, 0), (x - HH / 2 * slope, HH)], 7); glow(im, q, op, WHITE, k=1.1)
    return im
def carte(im, q, x, y, w, h, op, r=24):   # le panneau : vraie capture, coins arrondis, ombre
    if op <= 0: return
    q = cv2.resize(q, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; m = np.zeros((h, w), np.uint8); cv2.rectangle(m, (r, 0), (w - r - 1, h), 255, -1); cv2.rectangle(m, (0, r), (w, h - r - 1), 255, -1); [cv2.circle(m, (a, b), r, 255, -1, cv2.LINE_AA) for a in (r, w - r - 1) for b in (r, h - r - 1)]; m = (m.astype(np.float32) / 255)[..., None]
    sh = np.zeros((HH // 4, W // 4), np.float32); cv2.rectangle(sh, (x // 4, (y + 16) // 4), ((x + w) // 4, (y + h + 20) // 4), 1, -1); im *= 1 - .55 * op * cv2.resize(cv2.GaussianBlur(sh, (0, 0), 9), (W, HH))[..., None]
    e = np.clip(m - cv2.erode(m[..., 0], np.ones((5, 5)))[..., None], 0, 1); q = q * (1 - .35 * e) + .35 * e; z = im[y:y + h, x:x + w]; z[:] = z * (1 - m * op) + q * m * op
def capture(R, name, t, h):   # la capture d'un geste et la fonction qui place un point de l'éditeur dans l'image collée
    t0, t1, hp, sky, C, M = GO[name]; f = round(max(t0, min(t1, t)) * 30); q = img(f'{R}/v6/{name}/{f:04d}.png')[YT - 42:YT - 42 + h]; x, y, w = inter(C, f / 30); k = 1080 / w
    return q, (lambda a, b: (540 + (a - x) * k, 42 + hp / 2 - (b - y) * k)), json.load(open(f'{R}/v6/souris-{name}.json'))[str(f)], k
def cadre(im, x0, y0, x1, y1, op, r=14):   # le réglage mis en évidence
    m = np.zeros((HH, W), np.uint8); P = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]; poly(m, P, 6); glow(im, m, op, GOLD, k=.7)
def lien(im, P, t, t0, op=1.):   # du réglage à ce qu'il change
    k = out3((t - t0) / .35)
    if k <= 0 or op <= 0: return
    m = np.zeros((HH, W), np.uint8); poly(m, part(P, 0, k), 6); dot(m, *P[0], 11); k >= 1 and dot(m, *P[-1], 11); glow(im, m, op, GOLD); u = ((t - t0) * 1.2) % 1.
    if k >= 1: m[:] = 0; poly(m, part(P, max(0, u - .14), u), 9); glow(im, m, op, WHITE, k=.9)
def titre(im, a, b, y, op=1., s=(92, 128)):
    if op > 0: a and stamp(im, T_(a, BLACK, s[0], -2.5), 540, y, op, WHITE, shadow=.85); b and stamp(im, T_(b, BLACK, s[1], -3.5), 540, y + (s[0] + s[1]) * .54, op, GOLD, shadow=.85)
PX, PW = 24, 1032; PS = PW / 1080
def panneau(im, R, name, t, t0, y, lab, xr, target, h=682, sub=None, op=None):   # composition A
    o = ramp(t, t0, t0 + .25) if op is None else op; dy = round(-30 * (1 - o)); q, px, ms, k = capture(R, name, t, h); hh = round(h * PS); carte(im, q, PX, y + dy, PW, hh, o); at = lambda p: (PX + p[0] * PS, y + dy + p[1] * PS)
    (x0, y0), (x1, y1) = at(px(xr[0], xr[2] + 11)), at(px(xr[1], xr[2] - 11)); cadre(im, x0 - 6, y0 - 4, x1 + 6, y1 + 4, o * ramp(t, t0 + .45, t0 + .65)); a = (min(x1 - 30, max(x0 + 30, at((ms[0], 0))[0])), y1 + 4); b = target; m = (a[1] + b[1]) / 2
    lien(im, bez(a, (a[0], y + hh + 40), (b[0], m), b), t, t0 + .55, o); pointer(im, PX + ms[0] * PS, y + dy + (ms[1] - YT + 42) * PS, o); lab and stamp(im, T_(lab, BLACK, 84, -2.5), 540, y + hh + 84, o, WHITE, shadow=.85); return y + hh
def ile(c):   # l'île n° 2, à gauche, telle que le nœud la place
    import world_facts as WF; x, y, z, s = WF.island(2, max(3.6, params(c)['rise'])); return project((x, y, z + 4 * s), c)[:2]
def compteur(im, tx, c, a, b, y):   # « ONE SLIDER. », puis le nombre exact d'immeubles à cet instant
    o = ramp(c, b, b + .12); stamp(im, T_(tx, BLACK, 104, -3.), 540, y + 78, ramp(c, a, a + .15) * (1 - ramp(c, b - .12, b)), WHITE, shadow=.85); n = CNT.get(round((c - 6) * 30), 2506); stamp(im, T_(f'{n:,} BUILDINGS', BLACK, 96, -3.), 540, y + 78, o, WHITE, shadow=.85)
# ── les moments de l'extrait ──
HOOK, DENS, CURVE, ISLE, SUN, END = 0., 2.3, 5.1, 7.8, 9.9, 12.0
def shot(R, t):
    if t < DENS:   # C : la même ville, la même caméra, dans Blender et en image finale
        u = 30 + 44 * t / DENS; im = vague(R, u); s = (t / DENS); x = lerp(560, 690, sm(t / 1.0)) if t < 1.0 else lerp(690, -260, sm((t - 1.0) / 1.1)); bascule(im, vue(R, 'vague', round(u)), x, .10); shade(im, 170, 450, .20); titre(im, '2,506 BUILDINGS.', '14 DESIGNS.', 212, s=(108, 156)); return im
    if t < CURVE:   # A : un curseur remplit la ville
        c = 8.45 + (t - DENS) * .92; im = ville(R, c); beams(im, c); w = bascule(im, vue(R, 'vue', round(c * 30)), lerp(1300, -300, sm((t - DENS - .10) / .75)), .10) if t < DENS + .95 else 0
        b = project((-1.2, -8.2, .8), c)[:2]; y = panneau(im, R, 'densite', c, 8.95, 96, None, (-752, -568, -84), b); compteur(im, 'ONE SLIDER.', c, 8.9, 9.25, y); return im
    if t < ISLE:   # B : la courbe du logiciel et la ligne des toits, la même courbe
        c = 10.75 + (t - CURVE) * .86; y0 = 742; v = ville(R, c); g = curve_pts(c); m = np.zeros((HH, W), np.uint8); o = ramp(c, 10.95, 11.2); poly(m, g, 7); glow(v, m, o, GOLD); im = np.zeros((HH, W, 3), np.float32); im[960:] = v[y0:y0 + 960]; q, px, ms, k = capture(R, 'courbe', c, 960); im[:960] = q.astype(np.float32) / 255
        r = [0, .1, .25, .5, .75, 1.]; import world_facts as WF; a = params(c)['skyline']; Q = np.array([px(-870.4 + 218.6 * z, -720 + 161 * lerp(.13, WF.curve(z), a)) for z in np.linspace(0, 1, 121)]); m[:] = 0; poly(m, Q, 7); glow(im, m, o, GOLD); m[:] = 0; poly(m, [(0, 960), (W, 960)], 5); glow(im, m, 1., WHITE, k=.6)
        A = Q[30]; B = g[75] + np.array([0, 960 - y0]); lien(im, bez(A, (A[0] + 0, A[1] + 200), (B[0], B[1] - 260), B), c, 11.05, o); pointer(im, ms[0], ms[1] - YT + 42, 1.); titre(im, 'ONE CURVE.', None, 1052, ramp(c, 10.8, 11.0), s=(104, 0)); return im
    if t < SUN:   # C + panneau : la valeur, la vue 3D et l'image finale changent ensemble
        c = 13.0 + (t - ISLE) * .95; im = ville(R, c); bascule(im, vue(R, 'vue', round(c * 30)), 540 + 40 * math.sin((t - ISLE) * 1.2), .0); y = panneau(im, R, 'iles', c, 12.95, 96, None, (-1052, -868, -11), ile(c), op=ramp(t, ISLE, ISLE + .2)); compteur(im, 'ONE NUMBER.', c, 12.9, 13.45, y); return im
    c = 15.0 + (t - SUN) * 1.12; im = ville(R, min(c, 17.46)); panneau(im, R, 'soleil', c, 15.0, 96, None, (-512, -388, -6), (E3.sun_pos(min(c, 17.4))[0], 770), h=520, op=ramp(t, SUN, SUN + .2) * (1 - ramp(t, END - .35, END - .1))); return im
def job(a): return cv2.imencode('.jpg', np.clip(shot(*a) * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 96, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k: A.pop(A.index(k) + 1) if k in A else None; st = opt('--stills'); A = [a for a in A if not a.startswith('--')]; R, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, END)
    T = [float(x) for x in st.split(',')] if st else [k / FPS for k in range(round(t0 * FPS), round(t1 * FPS))]; d = out if st else (A[4] if len(A) > 4 else out + '.images'); os.makedirs(d, exist_ok=True)
    with Pool(4) as p:
        for t, b in zip(T, p.imap(job, [(R, t) for t in T], chunksize=1)): open(f'{d}/{t:05.2f}.jpg' if st else f'{d}/{round(t * FPS):04d}.jpg', 'wb').write(b)
    if not st and out != '-': sys.exit(subprocess.call(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-start_number', str(round(t0 * FPS)), '-i', f'{d}/%04d.jpg', '-frames:v', str(len(T)), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out]))
