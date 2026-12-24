# Prévisualisation de la version 4 : trois façons de montrer le jeu ET Godot dans la même image.
#   python3 apercu.py PRISES CAPTURES SORTIE.mp4 [--son mix.wav] [--taille 1080]        python3 apercu.py PRISES CAPTURES DOSSIER --stills 2.6,5.2,10.4
# A  le jeu plein cadre, l'inspecteur en grand : la valeur du curseur EST le rayon de l'onde dessinée dans le jeu
# B  deux zones : les lignes du shader se réactivent une à une, l'eau du jeu reprend sa couleur, ses vagues, sa lumière
# C  la caméra recule : le jeu était dans la vue 3D de Godot ; le curseur redescend à zéro, le monde se rendort, puis se réveille
# PRISES : les prises du jeu (bloom/).  CAPTURES : ce que editor.sh et lagoon.sh ont produit (A/, B/, C0/ C1/ C2/, lagoon/).
# Chaque pixel de Godot vient d'une capture de l'éditeur ; le montage ne fait que recadrer, agrandir, surligner et relier.
import sys, os, json, math, subprocess
from functools import lru_cache
from multiprocessing import Pool
import numpy as np, cv2
from edit import W, H, SANS, track, index, picture, fit, grade, wired, project, glyphs, stamp, beam, glow, rounded, bgr, clamp, ramp, lerp, out3, smooth
from timeline import TURQUOISE, VIOLET, WHITE, SPARK
FPS, DUR = 30, 11.5
A_END, C_END = 4.0, 7.0                 # A : 0 à 4 s, C : 4 à 7 s, B : 7 à 11,5 s
SKIP, HIT = .5, 1.5                     # A démarre à 0,5 s de la prise ; l'étincelle touche le cristal à 1,5 s
LINES = [8.0, 9.0, 10.0]                # B : l'instant où chaque ligne du shader est réactivée
BG = (41 / 255,) * 3                    # le gris de la fenêtre de Godot
TAKES = CAPS = None

# ── morceaux de captures ──
@lru_cache(8)
def capture(path): return cv2.imread(path)
def piece(im, box, s):                  # box = x, y, largeur, hauteur dans la fenêtre de Godot
    x, y, w, h = [round(v) for v in box]; return cv2.resize(im[y:y + h, x:x + w], None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
def paste(board, p, x, y, light=1.):
    x, y = round(x), round(y); h = min(p.shape[0], board.shape[0] - y); w = min(p.shape[1], board.shape[1] - x); q = p[:h, :w].astype(np.float32) / 255; board[y:y + h, x:x + w] = q if light == 1 else np.array(BG, np.float32) + (q - np.array(BG, np.float32)) * light
@lru_cache(None)
def rects(name): return json.load(open(f'{CAPS}/{name}/rects.json'))
@lru_cache(None)
def logo(s): a = cv2.resize(cv2.imread(os.path.dirname(os.path.abspath(__file__)) + '/images/godot.png', -1), (s, s), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return a[..., :3], a[..., 3:]
def put_logo(board, x, y, s): c, a = logo(s); r = board[y:y + s, x:x + s]; r[:] = r * (1 - a) + c * a
def show(im, board, x, y, op=1., r=30, edge=None):   # panneau : ombre douce, coins ronds, liseré lumineux
    if op <= 0: return
    h, w = board.shape[:2]; m = rounded(x, y, x + w - 1, y + h - 1, r); sh = cv2.resize(cv2.GaussianBlur(cv2.resize(m, (W // 8, H // 8)), (0, 0), 6), (W, H))[..., None]; im *= 1 - .55 * sh * op
    k = m[y:y + h, x:x + w, None] * op; q = im[y:y + h, x:x + w]; q[:] = q * (1 - k) + board * k
    if edge: e = np.clip(cv2.dilate(m, np.ones((5, 5))) - m, 0, 1)[..., None] * op; g = cv2.resize(cv2.GaussianBlur(cv2.resize(e, (W // 4, H // 4)), (0, 0), 4), (W, H))[..., None]; im += g * bgr(edge) * .8 * (1 - im); im[:] = im * (1 - e) + e * (bgr(edge) * .8 + .2)
def tag(im, text, x, y, col, op, s=1.): stamp(im, glyphs(text, 92, 0), x, y, op, WHITE, .8, s); stamp(im, glyphs(text, 92, 0), x, y, op * .55, col, 0, s)
def curve(p, q, bend): P = [np.array(p, float), np.array([lerp(p[0], q[0], .5) + bend, lerp(p[1], q[1], .45)]), np.array(q, float)]; return [tuple((1 - u) ** 2 * P[0] + 2 * u * (1 - u) * P[1] + u * u * P[2]) for u in np.linspace(0, 1, 40)]
def link(im, p, q, col, grow, op, bend=0., w=5):   # trait de lumière qui part du réglage et arrive sur son effet
    L = curve(p, q, bend); n = max(2, int(len(L) * clamp(grow))); beam(im, L[:n], col, op, w); glow(im, *p, 9, col, op); glow(im, *L[n - 1], 15, col, op)

# ── A : l'inspecteur en grand au-dessus du jeu ──
def inspector(k, hot):   # hot : la ligne éclairée
    im = capture(f'{CAPS}/A/{min(max(k - 55, 0), 94):04d}.jpg'); R = rects('A'); s = .72; P = 20; rows = ['forest', 'water', 'stone', 'dawn']; w = 1040; b = np.empty((76 + 70 + 4 * 78 + 26, w, 3), np.float32); b[:] = BG; b[:76] = 20 / 255
    put_logo(b, P, 8, 60); m = piece(im, (24, 14, 992, 104), .70); paste(b, m, P + 78, 2); paste(b, piece(im, (1990, 14, 246, 104), .70), w - 190, 2)
    paste(b, piece(im, (880, 748, 460, 86), s), P + 4, 80)
    for i, r in enumerate(rows):
        x, y, ww, h = R['prop:' + r]; Y = 76 + 70 + i * 78; on = r == hot; f = 1. if on else .55; paste(b, piece(im, (x, y, 240, h), s), P + 6, Y, f); paste(b, piece(im, (1540, y, x + ww - 1540, h), s), w - P - (x + ww - 1540) * s, Y, f)
    x, y, ww, h = R['prop:' + hot]; q = im[int(y + h - 24):int(y + h - 4), 1650:2520].min(axis=2).max(axis=0); on = np.where(q > 225)[0]; knob = 1650 + (float(on[-1]) if len(on) else 0) - 4; Y = 76 + 70 + rows.index(hot) * 78
    return b, (w - P - (x + ww - knob) * s, Y + 103 * s - 11), (P - 6, Y - 2, w - P + 6, Y + 76)
def front(tr, r, a=.62):   # un point du bord de l'onde, là où elle va
    x, z = r * math.sin(a), 13 - r * math.cos(a); p = project(tr, (x, .9, z)); return (min(max(p[0], 200), W - 170), p[1]) if p else None
def game(name, k, col, wire=.95): return grade(wired(fit(picture(TAKES, name, k)).astype(np.float32) / 255, TAKES, name, k, wire, col))
def comp_a(t):
    k = index(TAKES, 'bloom', t + SKIP); tr = track(TAKES, 'bloom')[k]; r = tr['waves'][0]; im = game('bloom', k, TURQUOISE)
    if HIT <= t < HIT + .24: im += (.16 * (1 - (t - HIT) / .24) ** 2) * bgr(TURQUOISE) * (1 - im)
    b, knob, row = inspector(k, 'forest'); op = 1 - ramp(t, A_END - .12, A_END + .05); X, Y = 20, 128; on = ramp(t, HIT - .05, HIT + .2)
    if on > 0: x0, y0, x1, y1 = [round(v) for v in row]; b[y0:y1, x0:x1] += np.array(bgr(TURQUOISE)) * .13 * on; cv2.rectangle(b, (x0, y0), (x1, y1), tuple(float(v) for v in lerp(np.array(BG), bgr(TURQUOISE), on)), 3, cv2.LINE_AA)
    show(im, b, X, Y, op, 30, TURQUOISE)
    if t < HIT + .55: o = 1 - ramp(t, HIT + .3, HIT + .5); stamp(im, glyphs('ONE NUMBER', 132, -1), W / 2, 1336, o, TURQUOISE, .9); stamp(im, glyphs('WAKES THIS FOREST.', 84, -.5), W / 2, 1444, o, WHITE, .9)
    if r > 0 and op > 0:
        p = front(tr, max(r, 1.2)); o = on * op; link(im, (X + knob[0], Y + knob[1]), p, TURQUOISE, out3((t - HIT) / .3), o, 60)
        n = ramp(t, HIT + .45, HIT + .65) * op; tag(im, f'{r:.0f} m', p[0], p[1] + 84, TURQUOISE, n, 1.2)
    return im

# ── C : le jeu était dans la vue 3D de Godot ──
def comp_c(t):
    u = t if t < 5.95 else 5.95 + (t - 5.95) * 1.55; i = min(104, round((u - A_END) * 30)); n = i // 35; cap = capture(f'{CAPS}/C{n}/{i % 35:04d}.jpg'); R = rects('C0'); vx, vy, vw, vh = R['view']; f = json.load(open(f'{CAPS}/C{n}.json'))['frames'][i % 35]; r = f['waves'][0]
    gw = vh * 9 / 16; gx = vx + vw / 2 - gw / 2; Z0 = (gx, vy, gw); w1 = 1080 / .69; Z1 = (cap.shape[1] / 2 - w1 / 2, -48 / .69, w1); w2 = 1064; x, y, ww, h = R['prop:forest']; Z2 = (vx - 26, y + h / 2 - 1440 * w2 / 1080, w2)
    def mix(a, b, q): q = smooth(q); w = a[2] * (b[2] / a[2]) ** q; g = (w - a[2]) / (b[2] - a[2]); return (lerp(a[0], b[0], g), lerp(a[1], b[1], g), w)
    z = mix(Z0, Z1, (t - 4) / .65) if t < 4.95 else mix(Z1, Z2, (t - 4.95) / .5) if t < 6.5 else mix(Z2, Z0, (t - 6.5) / .5); s = 1080 / z[2]; M = np.float32([[s, 0, -z[0] * s], [0, s, -z[1] * s]])
    to = lambda p: ((p[0] - z[0]) * s, (p[1] - z[1]) * s); view = cap[int(vy):int(vy + vh), int(gx):int(gx + gw)]
    back = cv2.resize(cv2.GaussianBlur(cv2.resize(view, (W // 16, H // 16), interpolation=cv2.INTER_AREA), (0, 0), 5), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255 * .42
    im = cv2.warpAffine(cap, M, (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255; x0, y0 = to((0, 0)); x1, y1 = to((cap.shape[1], cap.shape[0])); m = rounded(x0, y0, x1, y1, 26 * s)[..., None]; im = back * (1 - m) + im * m
    if t < 4.75:   # l'image du jeu, avec son étalonnage, laisse place à la vue 3D : même caméra, même onde
        k = index(TAKES, 'bloom', t + SKIP); g = game('bloom', k, TURQUOISE); a, b = to((gx, vy)), to((gx + gw, vy + vh)); q = 1 - ramp(t, 4.35, 4.75); gs = (b[0] - a[0]) / W; w = cv2.warpAffine(g, np.float32([[gs, 0, a[0]], [0, gs, a[1]]]), (W, H), flags=cv2.INTER_AREA); mk = rounded(a[0], a[1], b[0] - 1, b[1] - 1, 1)[..., None] * q; im = im * (1 - mk) + w * mk
    o = ramp(t, 5.0, 5.25) * (1 - ramp(t, 6.5, 6.7))
    if o > 0:   # la ligne du curseur, reliée au bord de l'onde dans la vue 3D
        a, b = to((x, y)), to((x + ww, y + h)); e = np.zeros((H, W), np.uint8); cv2.rectangle(e, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), 255, 4, cv2.LINE_AA); e = e[..., None].astype(np.float32) / 255 * o; g = cv2.resize(cv2.GaussianBlur(cv2.resize(e, (W // 4, H // 4)), (0, 0), 4), (W, H))[..., None]; im += g * bgr(TURQUOISE) * 1.1 * (1 - im); im = im * (1 - e) + e * bgr(TURQUOISE)
        row = cap[int(y + h - 18):int(y + h - 2), int(x + ww * .52):int(x + ww - 14)].min(axis=2).max(axis=0); on = np.where(row > 225)[0]; knob = to((x + ww * .52 + (on[-1] if len(on) else 0) - 3, y + h - 9)); p = project(dict(cam=f['cam'], fov=f['fov']), (r * math.sin(.3), .9, 13 - r * math.cos(.3)))
        if p and r > 1.5: q = to((gx + p[0] / W * gw, vy + p[1] / H * vh)); glow(im, *knob, 8, TURQUOISE, o); link(im, (b[0] - 30, (a[1] + b[1]) / 2), q, TURQUOISE, 1, o * .9, 50)   # part du bout de la ligne pour ne pas couvrir la valeur
        stamp(im, glyphs('0 = ASLEEP', 120, -1), W / 2, 250, ramp(t, 5.45, 5.6) * (1 - ramp(t, 6.0, 6.12)), WHITE, .9); stamp(im, glyphs(f'{r:.0f} = AWAKE', 120, -1), W / 2, 250, ramp(t, 6.12, 6.25) * o, TURQUOISE, .9)
    return im

# ── B : le shader au-dessus, l'eau du jeu au-dessous ──
CODE = ['\tvec3 color = ash_grey;', '\tfloat swell = still;', '\tfloat light = 0.0;', '', '\t// what the wave wakes up', '\tfloat life = waking(wave_tide, wpos);', '\tcolor = mix(color, deep_blue, life);', '\tswell = mix(swell, ripple, life);', '\tlight = glow * life;']
NAMES = ['COLOR', 'WAVES', 'LIGHT']; TOP = 750
def lagoon(n, k): return cv2.imread(f'{CAPS}/lagoon/{n}/{k:04d}.jpg').astype(np.float32) / 255
def comp_b(t):
    k = min(135, round((t - C_END) * 30)); n = sum(t >= h for h in LINES); g = lagoon(n, k)
    if n and t - LINES[n - 1] < .15: q = smooth((t - LINES[n - 1] + .033) / .18); g = lagoon(n - 1, k) * (1 - q) + g * q
    im = np.zeros((H, W, 3), np.float32); im[H - g.shape[0]:] = g; im = grade(im); cap = capture(f'{CAPS}/B/{n:04d}.jpg'); R = rects('B'); s = .685; b = np.empty((TOP + 90, W, 3), np.float32); b[:] = BG; b[:180] = 20 / 255
    put_logo(b, 28, 104, 64); paste(b, piece(cap, (24, 14, 992, 104), .72), 108, 104); paste(b, piece(cap, (cap.shape[1] - 610, 14, 246, 104), .72), W - 200, 104); paste(b, piece(cap, (717, 889, 566, 80), .74), 28, 190); paste(b, piece(cap, (838, 655, 690, 80), .70), 486, 192)
    cx, cy, cw, ch = R['code']; y0 = R['line:' + CODE[0]][1]; code = piece(cap, (cx + 60, y0 - 4, 1080 / s, 83 * 9 + 8), s); paste(b, code, 0, 262); Y = lambda i: 262 + (4 + 83 * i) * s
    for i, h in enumerate(LINES):
        a = ramp(t, h, h + .08) * (1 - .72 * ramp(t, h + .75, h + .95)); y, e = round(Y(6 + i)), round(Y(7 + i)); b[y:e] += bgr(VIOLET) * .30 * a; b[y:e, :10] = b[y:e, :10] * (1 - a) + bgr(VIOLET) * a
    m = np.zeros((H, W, 1), np.float32); m[:TOP + 90] = 1; im = im * (1 - m); im[:TOP + 90] += b; e = np.zeros((H, W, 3), np.float32); e[TOP + 90:TOP + 94] = bgr(VIOLET); im += e + cv2.resize(cv2.GaussianBlur(cv2.resize(e, (W // 4, H // 4)), (0, 0), 7), (W, H)) * 1.6 * (1 - im)
    if t < LINES[0] + .1: o = 1 - ramp(t, LINES[0] - .15, LINES[0]); stamp(im, glyphs('3 LINES', 132, -1), W / 2, 990, o, VIOLET, .85); stamp(im, glyphs('WAKE THE WATER.', 84, -.5), W / 2, 1096, o, WHITE, .85)
    for i, h in enumerate(LINES):
        o = ramp(t, h, h + .06) * (1 - ramp(t, h + .80, h + .95) * (i < 2)); q = [(300, 1330), (330, 1360), (560, 1470)][i]
        if o > 0: link(im, ((1024, 962, 690)[i], Y(6.5 + i)), q, VIOLET, out3((t - h) / .22), o, (40, 60, 60)[i]); tag(im, NAMES[i], q[0], q[1] + 80, VIOLET, o * ramp(t, h + .08, h + .2), 1.12)
        if h <= t < h + .24: im[TOP + 94:] += (.20 * (1 - (t - h) / .24) ** 2) * bgr(VIOLET) * (1 - im[TOP + 94:])
    if t < C_END + .2: im += .55 * (1 - (t - C_END) / .2) ** 2 * (1 - im)
    return im

def setup(takes, caps): global TAKES, CAPS; TAKES, CAPS = takes, caps
def render(t): im = comp_a(t) if t < A_END else comp_c(t) if t < C_END else comp_b(t); return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def job(a):
    t, size = a; im = render(t); im = im if size == W else cv2.resize(im, (size, size * H // W), interpolation=cv2.INTER_AREA); return cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 97, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]
    def opt(k, d=None):
        if k in A: i = A.index(k); v = A[i + 1]; del A[i:i + 2]; return v
        return d
    son, stills, size = opt('--son'), opt('--stills'), int(opt('--taille', W)); out = A[2]
    with Pool(4, setup, A[:2]) as p:
        if stills:
            os.makedirs(out, exist_ok=True); L = [float(x) for x in stills.split(',')]
            for t, b in zip(L, p.map(job, [(t, size) for t in L], 1)): open(f'{out}/{t:05.2f}.jpg', 'wb').write(b)
        else:
            ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-'] + (['-i', son] if son else []) + ['-t', str(DUR), '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] if son else []) + ['-movflags', '+faststart', out], stdin=subprocess.PIPE)
            for b in p.imap(job, [(k / FPS, size) for k in range(round(DUR * FPS))], 2): ff.stdin.write(b)
            ff.stdin.close(); sys.exit(ff.wait())
