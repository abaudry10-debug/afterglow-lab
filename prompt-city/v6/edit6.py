# Montage de la version « outils ».   python3 edit6.py RUSHES SORTIE.mp4 [--stills t,t] [t0 t1]
# RUSHES : system/ wave/ (images finales déjà calculées, v3 et v2) et v6/ (vraie fenêtre de Blender, film6.py)
#   A « panneau » : la ville plein cadre, un grand panneau Blender au-dessus ; B « deux zones » : moitié logiciel, moitié ville ; C « bascule » : la vue 3D de Blender et l'image finale, même caméra, séparées par un trait de lumière
# Dans les trois : un réglage encadré, un trait jusqu'à ce qu'il change, et la même valeur des deux côtés (../v3/flow.py).
import sys, os, json, math, subprocess
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H] + [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2')]
from multiprocessing import Pool
import numpy as np, cv2
import edit3 as E3, flow, flow4 as F4, flow6 as F6
from edit import grade, stamp, T_, F
from edit3 import glow, poly, dot, bez, part, pointer, beams, CNT, curve_pts
from edit4 import lift, shade, tint, seeds, born, COL
from flow import project, params, ramp, lerp, sm
from film6 import GO, inter, YT, value
W, HH, FPS = 1080, 1920, 30; BLACK, BOLD = F + 'InterDisplay-ExtraBold.otf', F + 'InterDisplay-Bold.otf'; WHITE, GOLD = (1, 1, 1), (.25, .80, 1.); out3 = lambda x: 1 - (1 - max(0., min(1., x))) ** 3
_d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def img(p): i = cv2.imread(p); return i
def ville(R, t): return lift(grade(img(f'{R}/system/{max(0, min(344, round((t - 6) * 30))):04d}.png')), 1.18, 1.10)
_X, _Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(HH, dtype=np.float32))
def entre(R, d, u, n, masque=None):   # l'image u (décimale) d'un plan de n images déjà calculées : ralenti par le mouvement ; masque : le même ralenti pour les numéros de modèle
    u = max(0., min(n - 1., u)); a = min(n - 2, int(u)); f = u - a; A = img(f'{R}/{d}/{a:04d}.png'); I = [cv2.imread(f'{R}/{masque}/{q:04d}.png', -1) for q in (a, a + 1)] if masque else None
    if f < .02: return (A, I and I[0])
    B = img(f'{R}/{d}/{a + 1:04d}.png')
    if f > .98: return (B, I and I[1])
    g = [cv2.resize(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY), (540, 960), interpolation=cv2.INTER_AREA) for x in (A, B)]; up = lambda q: cv2.resize(q, (W, HH)) * 2; u1, u2 = up(_d.calc(g[0], g[1], None)), up(_d.calc(g[1], g[0], None)); M = [(_X - f * u1[..., 0], _Y - f * u1[..., 1]), (_X - (1 - f) * u2[..., 0], _Y - (1 - f) * u2[..., 1])]
    r = lambda x, m, q=cv2.INTER_LINEAR: cv2.remap(x, *m, q, borderMode=cv2.BORDER_REPLICATE); return cv2.addWeighted(r(A, M[0]), 1 - f, r(B, M[1]), f, 0), I and r(I[f > .5], M[f > .5], cv2.INTER_NEAREST)
def vague(R, u): return lift(grade(entre(R, 'wave', u, 75)[0]), 1.22, 1.12)
def numeros(i): return ((i.astype(np.uint16) + 8) // 16).astype(np.uint8)   # masque « ids » (v4) : le numéro du modèle de chaque immeuble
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
def bande(im, v, x, w, slope):   # une bande de vraie vue Blender entre deux traits de lumière
    q = im.copy(); bascule(q, v, x + w / 2, slope); Y = np.arange(HH, dtype=np.float32)[:, None]; m = np.clip(x - w / 2 + (HH / 2 - Y) * slope - np.arange(W, dtype=np.float32)[None] + .5, 0, 1)[..., None]; im[:] = q * (1 - m) + im * m
    if -40 < x - w / 2 < W + 40: g = np.zeros((HH, W), np.uint8); poly(g, [(x - w / 2 + HH / 2 * slope, 0), (x - w / 2 - HH / 2 * slope, HH)], 7); glow(im, g, 1., WHITE, k=1.1)
LY, LH = 205, 535   # la partie de la fenêtre « liste » montrée : les 14 noms
def liste(im, R, t, T, y, o):   # A : la vraie liste des modèles ; quand un modèle sort de l'île, sa ligne est sélectionnée et un trait la relie à lui
    n = sum(T >= F4.POP(k) for k in range(14)); hh = round(LH * PS); carte(im, img(f'{R}/v6/liste/{n:02d}.png')[LY:LY + LH], PX, y, PW, hh, o)
    for k in range(14):
        a = T - F4.POP(k)
        if not 0 <= a < .36 or o <= 0: continue
        bas = k < 6; A = (PX + (385 if bas else 925) * PS, y + (295 + 57 * (k if bas else k - 6) - LY) * PS); sx, sy, _ = F4.SPOT[k]; B = F4.project((sx, sy, .9 if bas else 2.6), 'designs', T)[:2]; f = o * (1 - ramp(a, .18, .36)); m = np.zeros((HH, W), np.uint8); poly(m, part(bez(A, (A[0], y + hh + 60), (B[0], (y + hh + B[1]) / 2), B), 0, out3(a / .12)), 6); dot(m, *A, 9); a > .1 and dot(m, *B, 12); glow(im, m, f, GOLD)
# ── les huit moments (flow6.SEG) ──
def shot(R, t):
    s = F6.seg(t); k = round(t * FPS)
    if s == 'hook':   # C : la même ville, la même caméra, dans Blender et en image finale
        im = vague(R, F6.onde(t)); x = lerp(560, 690, sm(t)) if t < 1.0 else lerp(690, -260, sm((t - 1.0) / 1.1)); x > -250 and bascule(im, vue(R, 'plein', k), x, .10); shade(im, 170, 450, .20); titre(im, '2,506 BUILDINGS.', '14 DESIGNS.', 212, s=(108, 156)); return im
    if s == 'modeles':   # A puis C : les 14 modèles et leur liste dans Blender ; le trait passe, ils sont finis, une couleur par modèle
        T = F6.modele(t); x = lerp(1300, -300, sm((t - 3.75) / .8))
        if x > -250: v = vue(R, 'plein', k); liste(v, R, t, T, 236, ramp(t, 2.5, 2.62))   # le panneau appartient au logiciel : le trait l'emporte avec lui
        if x < 1250: q, i = entre(R, 'v4/designs', (T - 6) * 30, 69, 'v4/ids/designs'); im = tint(lift(grade(q), 1.06 + .22 * ramp(T, 7.4, 8.27), 1.10), numeros(i), [0] + [.88] * 14, .8, .30); seeds(im, T); x > -250 and bascule(im, v, x, .10)
        else: im = v
        shade(im, 100, 260, .35); n = sum(T >= F4.POP(q) for q in range(14)); stamp(im, T_(f'{max(1, n)} DESIGN' + 'S' * (n > 1) + '.', BLACK, 132, -3.5), 540, 156, (n > 0) * (1 - ramp(t, 5.15, 5.35)), GOLD, shadow=.85); return im
    if s == 'curseur':   # A : un curseur multiplie les modèles ; chaque copie garde la couleur du sien, puis la ville prend ses vraies couleurs
        c = F6.systeme(t); w = lerp(.88, .70, ramp(t, 6.2, 7.2)) * (1 - ramp(t, 7.45, 7.95)); im = lift(grade(img(f'{R}/system/{round((c - 6) * 30):04d}.png')), lerp(1.28, 1.18, ramp(t, 5.5, 7.5)), 1.10); im = tint(im, numeros(cv2.imread(f'{R}/v4/ids/system/{round((c - 6) * 30):04d}.png', -1)), [0] + [w] * 14, .8, .30 * min(1, w / .5)); seeds(im, c); born(im, c, c)
        b = project((-1.2, -8.2, .8), c)[:2]; y = panneau(im, R, 'densite', c, 8.45, 96, None, (-752, -568, -84), b); compteur(im, 'ONE SLIDER.', c, 8.5, 9.35, y); return im
    if s == 'courbe':   # B : la courbe du logiciel et la ligne des toits, la même courbe
        c = F6.systeme(t); y0 = 742; v = ville(R, c); g = curve_pts(c); m = np.zeros((HH, W), np.uint8); o = ramp(c, 10.9, 11.15); poly(m, g, 7); glow(v, m, o, GOLD); im = np.zeros((HH, W, 3), np.float32); im[960:] = v[y0:y0 + 960]; q, px, ms, _ = capture(R, 'courbe', c, 960); im[:960] = q.astype(np.float32) / 255
        import world_facts as WF; a = params(c)['skyline']; Q = np.array([px(-870.4 + 218.6 * z, -720 + 161 * lerp(.13, WF.curve(z), a)) for z in np.linspace(0, 1, 121)]); m[:] = 0; poly(m, Q, 7); glow(im, m, o, GOLD); m[:] = 0; poly(m, [(0, 960), (W, 960)], 5); glow(im, m, 1., WHITE, k=.6)
        A = Q[30]; B = g[75] + np.array([0, 960 - y0]); lien(im, bez(A, (A[0] + 0, A[1] + 200), (B[0], B[1] - 260), B), c, 11.0, o); pointer(im, ms[0], ms[1] - YT + 42, 1.); titre(im, 'ONE CURVE.', None, 1052, ramp(c, 10.75, 10.95), s=(104, 0)); return im
    if s == 'iles':   # C + panneau : la valeur, la vue 3D et l'image finale changent ensemble ; à la fin, l'image finale prend tout
        c = F6.systeme(t); im = ville(R, c); x = lerp(540 + 40 * math.sin((t - 10.5) * 1.2), -200, sm((t - 11.85) / .55)); x > -100 and bascule(im, vue(R, 'vue', round(c * 30)), x, .0); y = panneau(im, R, 'iles', c, 12.95, 96, None, (-1052, -868, -11), ile(c), op=ramp(t, 10.5, 10.7)); compteur(im, 'ONE NUMBER.', c, 12.95, 13.45, y); return im
    if s == 'soleil':   # A : le soleil descend, puis les fenêtres s'allument, sans coupure
        c = F6.systeme(t); u = F6.allume(t); g = ramp(u, 0, 15); im = lift(grade(entre(R, 'wave', u, 75)[0] if u > 0 else entre(R, 'system', (c - 6) * 30, 345)[0]), 1.18 + .04 * g, 1.10 + .02 * g); o = ramp(t, 12.5, 12.7) * (1 - ramp(t, 14.0, 14.25)); y = panneau(im, R, 'soleil', c, 15.1, 96, None, (-512, -388, -6), (E3.sun_pos(min(c, 17.4))[0], 770), h=520, op=o); stamp(im, T_('ONE SUNSET.', BLACK, 104, -3.), 540, y + 78, o * ramp(t, 12.6, 12.75), WHITE, shadow=.85); return im
    if s == 'vol':   # la ville finie ; deux fois, une bande de son vrai maillage traverse l'image
        im = lift(grade(entre(R, 'finale', F6.vol(t), 150)[0]), 1.18, 1.10)
        for a, b, d in F6.BANDES:
            if a <= t < b: u = (t - a) / (b - a); u = u if d > 0 else 1 - u; bande(im, vue(R, 'plein', k), lerp(-420, 1500, u), 470, .10)
        return im
    u = F6.onde(t); v = vue(R, 'plein', k); x = lerp(1300, 560, sm((t - 22.9) / 1.1))   # fin, C : toute la ville dans Blender ; le trait revient à sa place de départ, la dernière image rejoint la première
    im = vague(R, u) if x < 1250 else v; im is not v and bascule(im, v, x, .10); shade(im, 170, 450, .20); titre(im, 'ONE', 'BLENDER FILE.', 212, ramp(t, 21.7, 21.9) * (1 - ramp(t, 23.15, 23.35)), s=(92, 142)); titre(im, '2,506 BUILDINGS.', '14 DESIGNS.', 212, ramp(t, 23.45, 23.8), s=(108, 156)); return im
def job(a): return cv2.imencode('.jpg', np.clip(shot(*a) * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 96, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
cv2.setNumThreads(1)
if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k: A.pop(A.index(k) + 1) if k in A else None; st = opt('--stills'); A = [a for a in A if not a.startswith('--')]; R, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, F6.DUR)
    T = [float(x) for x in st.split(',')] if st else [k / FPS for k in range(round(t0 * FPS), round(t1 * FPS))]; d = out if st else (A[4] if len(A) > 4 else out + '.images'); os.makedirs(d, exist_ok=True)
    with Pool(4) as p:
        for t, b in zip(T, p.imap(job, [(R, t) for t in T], chunksize=1)): open(f'{d}/{t:05.2f}.jpg' if st else f'{d}/{round(t * FPS):04d}.jpg', 'wb').write(b)
    if not st and out != '-': sys.exit(subprocess.call(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-start_number', str(round(t0 * FPS)), '-i', f'{d}/%04d.jpg', '-frames:v', str(len(T)), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out]))
