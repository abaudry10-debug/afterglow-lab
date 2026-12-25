# Montage de la version 4 : le jeu et le vrai Godot dans la même image.
#   python3 edit.py PRISES CAPTURES SORTIE.mp4 [--son mix.wav] [--taille 540] [--de 7 --a 12]        python3 edit.py PRISES CAPTURES DOSSIER --stills 0.6,2.8,10.4
# Trois mises en page qui alternent :
#   A  le jeu plein cadre, l'inspecteur en grand, relié à son effet           (forêt, ruines, aube)
#   B  le code au-dessus, le jeu au-dessous : chaque ligne qui s'allume agit  (eau, Cœur)
#   C  la caméra recule : le jeu était dans la vue 3D de l'éditeur            (entre la forêt et l'eau)
# PRISES : images et track.json de chaque prise (prise.sh, film.sh).  CAPTURES : fenêtres de Godot (captures.sh) et lagon (lagoon.sh).
# Chaque pixel de Godot vient d'une capture de l'éditeur ; le montage recadre, agrandit, surligne et relie. Minutage et textes : timeline.py.
import sys, os, subprocess
from multiprocessing import Pool
from image import *
BG, BAR = 41 / 255, 20 / 255            # les gris de la fenêtre de Godot
TAKES = CAPS = None

# ── morceaux de captures ──
@lru_cache(8)
def capture(path): return cv2.imread(path)
@lru_cache(None)
def rects(name): return json.load(open(f'{CAPS}/{name}/rects.json'))
@lru_cache(None)
def spec(name): return json.load(open(f'{CAPS}/{name}.json'))['frames']
def piece(im, box, s):                  # box = x, y, largeur, hauteur dans la fenêtre de Godot
    x, y, w, h = [round(v) for v in box]; return cv2.resize(im[y:y + h, x:x + w], None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
def paste(board, p, x, y, light=1.):
    x, y = round(x), round(y); h = min(p.shape[0], board.shape[0] - y); w = min(p.shape[1], board.shape[1] - x); q = p[:h, :w].astype(np.float32) / 255; board[y:y + h, x:x + w] = BG + (q - BG) * light
@lru_cache(None)
def logo(s): a = cv2.resize(cv2.imread(os.path.dirname(os.path.abspath(__file__)) + '/images/godot.png', -1), (s, s), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return a[..., :3], a[..., 3:]
def bar(board, cap, y, s=.72):          # le logo, le menu et les boutons lecture / pause / arrêt
    w = board.shape[1]; c, a = logo(62); r = board[y + 7:y + 69, 24:86]; r[:] = r * (1 - a) + c * a; paste(board, piece(cap, (24, 14, 992, 104), s), 100, y); paste(board, piece(cap, (cap.shape[1] - 610, 14, 246, 104), s), w - 196, y)
def show(im, board, x, y, edge, r=30):  # panneau : ombre douce, coins ronds, liseré lumineux
    h, w = board.shape[:2]; m = rounded(x, y, x + w - 1, y + h - 1, r); sh = cv2.resize(cv2.GaussianBlur(cv2.resize(m, (W // 8, H // 8)), (0, 0), 6), (W, H))[..., None]; im *= 1 - .55 * sh
    a, b = max(0, y), min(H, y + h)
    if b <= a: return
    k = m[a:b, x:x + w, None]; q = im[a:b, x:x + w]; q[:] = q * (1 - k) + board[a - y:b - y] * k; e = np.clip(cv2.dilate(m, np.ones((5, 5))) - m, 0, 1)[..., None]; halo(im, e * bgr(edge) * .8); im[:] = im * (1 - e) + e * (bgr(edge) * .8 + .2)
def halo(im, e, blur=4): im += cv2.resize(cv2.GaussianBlur(cv2.resize(e, (W // 4, H // 4)), (0, 0), blur), (W, H)).reshape(H, W, 3) * (1 - np.clip(im, 0, 1))
def tag(im, text, x, y, col, op, s=1.): stamp(im, glyphs(text, 92, 0), x, y, op, WHITE, .8, s); stamp(im, glyphs(text, 92, 0), x, y, op * .55, col, 0, s)
def link(im, p, q, col, grow, op, bend=0., w=5):   # trait de lumière qui part du réglage et arrive sur son effet
    if op <= 0: return
    P = [np.array(v, float) for v in (p, (lerp(p[0], q[0], .5) + bend, lerp(p[1], q[1], .45)), q)]; L = [tuple((1 - u) ** 2 * P[0] + 2 * u * (1 - u) * P[1] + u * u * P[2]) for u in np.linspace(0, 1, 40)]
    n = max(2, int(len(L) * clamp(grow))); beam(im, L[:n], col, op, w); glow(im, *p, 9, col, op); glow(im, *L[n - 1], 15, col, op)
def flash(im, t, t0, force, col, length=.24):
    if t0 <= t < t0 + length: im += (force * (1 - (t - t0) / length) ** 2) * bgr(col) * (1 - np.clip(im, 0, 1))
def game(name, T, col=TURQUOISE, wire=.95): k = nearest(TAKES, name, T); return grade(wired(fit(picture(TAKES, name, k)).astype(np.float32) / 255, TAKES, name, k, wire, col)), track(TAKES, name)[k]
def shifted(im, dy):                    # l'image du jeu descend pour laisser la place au code
    dy = round(dy); return im if dy <= 0 else np.concatenate([np.repeat(im[:1], dy, 0), im[:H - dy]])

# ── A : l'inspecteur en grand ──
ROW = 78
def inspector(name, i, title, rows, hot, col, op, ball=None):   # title : la ligne du nom ; rows : les propriétés ; hot : les lignes éclairées ; ball : la sphère d'aperçu de la matière
    im = capture(f'{CAPS}/{name}/{i:04d}.jpg'); R = rects(name); s = .72; P = 20; w = 1040; top = 146 + (round(ball[3] * s) + 14 if ball else 0); b = np.full((top + len(rows) * ROW + 24, w, 3), BG, np.float32); b[:78] = BAR; bar(b, im, 1, .70); paste(b, piece(im, title, s), P + 4, 80); at = {}
    if ball: paste(b, piece(im, ball, s), P, 148)
    for j, r in enumerate(rows):
        x, y, ww, h = R['prop:' + r]; Y = top + j * ROW; on = r in hot; c = col[r] if isinstance(col, dict) else col; f = 1. if on else .55; cut = x + ww / 2 - 90; paste(b, piece(im, (x, y, 330, h), s), P + 6, Y, f); paste(b, piece(im, (cut, y, x + ww - cut, h), s), w - P - (x + ww - cut) * s, Y, f)
        q = im[int(y + h - 24):int(y + h - 4), int(cut + 110):int(x + ww - 14)].min(axis=2).max(axis=0); lit = np.where(q > 225)[0]; knob = cut + 110 + (lit[-1] - 4 if len(lit) else 0); at[r] = (w - P - (x + ww - knob) * s, Y + h * s - 11)
        if on and op > 0: b[Y - 1:Y + 76, P - 6:round(w - P - (x + ww - cut) * s) if ball else w - P + 6] += bgr(c) * .13 * op; cv2.rectangle(b, (P - 6, Y - 1), (w - P + 6, Y + 76), tuple(float(v) for v in lerp(np.full(3, BG), bgr(c), op)), 3, cv2.LINE_AA)
    return b, at
WAVES = ['forest', 'water', 'stone', 'dawn']; NODE = (880, 748, 460, 86); PX, PY = 20, 128
def slide(k): return round(lerp(-720, PY, out3(k)))
def front(tr, r, center, a):            # un point du bord de l'onde, sur le sol
    p = project(tr, (center[0] + r * math.sin(a), .9, center[1] - r * math.cos(a))); return (min(max(p[0], 200), W - 170), min(max(p[1], 700), 1560)) if p else None
def forest(t):
    im, tr = game('bloom', t + OFFSET['bloom'] if t < LOOP else t - LOOP); r = tr['waves'][0]; h = HIT['bloom']; flash(im, t, h, .16, TURQUOISE); on = ramp(t, h - .05, h + .2) if t < LOOP else 0
    b, at = inspector('A', min(max(round((t + OFFSET['bloom']) * 30) - 55, 0), 94) if t < LOOP else 0, NODE, WAVES, ['forest'], TURQUOISE, on); show(im, b, PX, PY, TURQUOISE); p = front(tr, max(r, 1.2), (0, 13), .62)
    if on > 0 and p: link(im, (PX + at['forest'][0], PY + at['forest'][1]), p, TURQUOISE, out3((t - h) / .3), on, 60); tag(im, f'{r:.0f} m', p[0], p[1] + 84, TURQUOISE, ramp(t, h + .45, h + .65), 1.2)
    return im
INLAY = 'shader_parameter/inlay_color', 'shader_parameter/inlay_glow'
def material(): x, y, w, h = rects('R')['inspector']; return (x + 172, y - 222, 460, 86), (x + 937 - 694, y + 18, 1388, 300)      # le nom de la matière, la sphère d'aperçu
def ruins(t):
    T = t - RUINS + OFFSET['ember']; h = HIT['ember']; k = nearest(TAKES, 'ember', T); col = PINK if COLORS[0] <= t < COLORS[1] else CYAN if COLORS[1] <= t < COLORS[2] else GOLD; im, tr = game('ember', T, col, .8)
    for a, f, c in ((RUINS, .16, WHITE), (h, .18, GOLD), *((v, .14, c) for v, c in zip(COLORS, (PINK, CYAN, GOLD)))): flash(im, t, a, f, c)
    on = ramp(t, h - .05, h + .15); Y = slide((t - RUINS - .12) / .32) if t < HEART - .3 else slide(1 - (t - HEART + .3) / .3); title, ball = material(); b, at = inspector('R', k - min(track(TAKES, 'ember')), title, INLAY, INLAY[:1], col, on, ball); show(im, b, PX, Y, col)
    if Y == PY or t < RUINS + .6:
        q = tr['disc']; o = on * (1 - ramp(t, HEART - .5, HEART - .3)); pulse = max(math.exp(-(t - v) * 7) for v in [h] + COLORS if t >= v) if t >= h else 0; link(im, (PX + 760, Y + b.shape[0] - 24 - ROW * 1.5), (q[0] * W, q[1] * H), col, out3((t - h) / .25), o * (.75 + .25 * pulse), 90)
    return im
def dawn(t):
    T = t - DAWN + OFFSET['dawn']; h = HIT['sleep']; back = ramp(t, h, h + .15); im, tr = game('dawn', T, GOLD, .85 * (1 - .45 * (t > h))); r = tr['waves'][3]; flash(im, t, DAWN, .45, GOLD, .3); flash(im, t, h, .10, WHITE)
    if t >= LOOP - .2: q = ramp(t, LOOP - .2, LOOP); im = im * (1 - q) + game('bloom', 0)[0] * q
    b, at = inspector('D', min(max(nearest(TAKES, 'dawn', T) - 15, 0), 156), NODE, WAVES, [w for j, w in enumerate(WAVES) if t > UNFOLD + .3 + .1 * j or w == 'dawn'], dict.fromkeys(WAVES, WHITE) if t > h else dict(zip(WAVES, (TURQUOISE, VIOLET, SPARK, GOLD))), 1 - ramp(t, LOOP - .4, LOOP - .15))
    full = 68 + 3 * ROW; f = round(full * ramp(t, UNFOLD, UNFOLD + .4)); b = np.concatenate([b[:78], b[78 + full - f:]]); Y = slide((t - DAWN - .25) / .35); show(im, b, PX, Y, GOLD if t < h else lerp(np.array(GOLD), np.array(TURQUOISE), ramp(t, LOOP - .8, LOOP)))      # replié : la barre et la ligne Dawn
    o = ramp(t, DAWN + .5, DAWN + .65) * (1 - ramp(t, UNFOLD - .35, UNFOLD - .1)); p = front(tr, min(r, 62), (0, -30), math.pi + .16)
    if o > 0 and p: link(im, (PX + 34, Y + b.shape[0] - 24), p, GOLD, out3((t - DAWN - .5) / .25), o, -90); tag(im, f'{r:.0f} m', p[0] + 20, p[1] + 84, GOLD, o, 1.2)
    o = ramp(t, h - .20, h - .05) * (1 - ramp(t, h + .95, h + 1.15))
    if o > 0: A = glyphs(AGAIN, 92, -.5); w = A[0].shape[1] - 120; key(im, 'R', W / 2 - w / 2 - 26, 1390, 1 - clamp(abs(t - h - .06) / .14 - .5), o, GOLD); stamp(im, A, W / 2 + 62, 1390, o, WHITE, .8)
    return im

# ── C : le jeu était dans la vue 3D de Godot ──
def editor(t):
    u = t if t < WAKES[0] else WAKES[0] + (t - WAKES[0]) * 1.55; i = min(104, round((u - EDITOR) * 30)); n = i // 35; cap = capture(f'{CAPS}/C{n}/{i % 35:04d}.jpg'); R = rects('C0'); vx, vy, vw, vh = R['view']; f = spec(f'C{n}')[i % 35]; r = f['waves'][0]
    gw = vh * 9 / 16; gx = vx + vw / 2 - gw / 2; Z0 = (gx, vy, gw); w1 = 1080 / .69; Z1 = (cap.shape[1] / 2 - w1 / 2, -48 / .69, w1); w2 = 1064; x, y, ww, h = R['prop:forest']; Z2 = (vx - 26, y + h / 2 - 1440 * w2 / 1080, w2)   # trois cadrages : la vue 3D, toute la fenêtre, la vue et le curseur
    def mix(a, b, q): q = smooth(q); w = a[2] * (b[2] / a[2]) ** q; g = (w - a[2]) / (b[2] - a[2]); return (lerp(a[0], b[0], g), lerp(a[1], b[1], g), w)
    z = mix(Z0, Z1, (t - EDITOR) / .65) if t < 4.95 else mix(Z1, Z2, (t - 4.95) / .5) if t < 6.5 else mix(Z2, Z0, (t - 6.5) / .5); s = 1080 / z[2]; to = lambda p: ((p[0] - z[0]) * s, (p[1] - z[1]) * s); view = cap[int(vy):int(vy + vh), int(gx):int(gx + gw)]
    back = cv2.resize(cv2.GaussianBlur(cv2.resize(view, (W // 16, H // 16), interpolation=cv2.INTER_AREA), (0, 0), 5), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255 * .42
    im = cv2.warpAffine(cap, np.float32([[s, 0, -z[0] * s], [0, s, -z[1] * s]]), (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255; x0, y0 = to((0, 0)); x1, y1 = to((cap.shape[1], cap.shape[0])); m = rounded(x0, y0, x1, y1, 26 * s)[..., None]; im = back * (1 - m) + im * m
    if t < 4.75:   # l'image du jeu, avec son étalonnage, laisse place à la vue 3D : même caméra, même onde
        g = game('bloom', t + OFFSET['bloom'])[0]; a, b = to((gx, vy)), to((gx + gw, vy + vh)); q = 1 - ramp(t, 4.35, 4.75); gs = (b[0] - a[0]) / W; w = cv2.warpAffine(g, np.float32([[gs, 0, a[0]], [0, gs, a[1]]]), (W, H), flags=cv2.INTER_AREA); mk = rounded(a[0], a[1], b[0] - 1, b[1] - 1, 1)[..., None] * q; im = im * (1 - mk) + w * mk
    if t < EDITOR + .2: A = forest(t); q = ramp(t, EDITOR, EDITOR + .2); im = A * (1 - q) + im * q      # le panneau de la forêt s'efface pendant que la caméra recule
    o = ramp(t, 5.0, 5.25) * (1 - ramp(t, 6.5, 6.7))
    if o > 0:   # la ligne du curseur, reliée au bord de l'onde dans la vue 3D
        a, b = to((x, y)), to((x + ww, y + h)); e = np.zeros((H, W), np.uint8); cv2.rectangle(e, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), 255, 4, cv2.LINE_AA); e = e[..., None].astype(np.float32) / 255 * o; halo(im, e * bgr(TURQUOISE) * 1.1); im = im * (1 - e) + e * bgr(TURQUOISE)
        row = cap[int(y + h - 18):int(y + h - 2), int(x + ww * .52):int(x + ww - 14)].min(axis=2).max(axis=0); on = np.where(row > 225)[0]; glow(im, *to((x + ww * .52 + (on[-1] if len(on) else 0) - 3, y + h - 9)), 8, TURQUOISE, o); p = project(dict(cam=f['cam'], fov=f['fov']), (r * math.sin(.3), .9, 13 - r * math.cos(.3)))
        if p and r > 1.5: link(im, (b[0] - 30, (a[1] + b[1]) / 2), to((gx + p[0] / W * gw, vy + p[1] / H * vh)), TURQUOISE, 1, o * .9, 50)      # part du bout de la ligne pour ne pas couvrir la valeur
        stamp(im, glyphs('0 = ASLEEP', 120, -1), W / 2, 250, ramp(t, 5.45, 5.6) * (1 - ramp(t, 6.0, 6.12)), WHITE, .9); stamp(im, glyphs(f'{r:.0f} = AWAKE', 120, -1), W / 2, 250, ramp(t, 6.12, 6.25) * o, TURQUOISE, .9)
    return im

# ── B : le code au-dessus, le jeu au-dessous ──
S = .685; LINE = 83; TOP = 262
TABS = dict(B=(717, 889, 566, 80), H=(717, 506, 566, 80)); MENUS = dict(B=(838, 655, 690, 80), H=(838, 270, 690, 80))      # l'onglet du fichier et le menu de l'éditeur de code
SHADER = ['\tvec3 color = ash_grey;', '\tfloat swell = still;', '\tfloat light = 0.0;', '', '\t// what the wave wakes up', '\tfloat life = waking(wave_tide, wpos);', '\tcolor = mix(color, deep_blue, life);', '\tswell = mix(swell, ripple, life);', '\tlight = glow * life;']
SCRIPT = ['func _on_energy(_channel: int) -> void:', '\tlight_ring(sparks)', '\tsparks += 1', '\tif sparks == 3:', '\t\tawait wait(0.7)', '\t\tawaken()']
row = lambda i: TOP + (4 + LINE * i) * S
def code(name, i, first, n, tab, menu, lit, col):   # lit : (numéro de ligne, éclairage de 0 à 1)
    cap = capture(f'{CAPS}/{name}/{i:04d}.jpg'); R = rects(name); h = round(row(n)) + 58; b = np.full((h, W, 3), BG, np.float32); b[:180] = BAR; bar(b, cap, 104); paste(b, piece(cap, tab, .74), 28, 190); paste(b, piece(cap, menu, .70), 486, 192); cx, cy, cw, ch = R['code']; paste(b, piece(cap, (cx + 60, R['line:' + first][1] - 4, W / S, LINE * n + 8), S), 0, TOP)
    for j, a in lit: y, e = round(row(j)), round(row(j + 1)); b[y:e] += bgr(col) * .30 * a; b[y:e, :10] = b[y:e, :10] * (1 - a) + bgr(col) * a
    return b
def over(im, b, k, col):                # le code descend du haut de l'écran ; un trait lumineux le sépare du jeu
    h = b.shape[0]; y = round(h * out3(k)) if k < 1 else h
    if y <= 0: return
    im[:y] = b[h - y:]; e = np.zeros((H, W, 3), np.float32); e[y:y + 4] = bgr(col); halo(im, e * 1.6, 7); im[y:y + 4] = im[y:y + 4] * .2 + bgr(col) * .8
def lagoon(n, k): return cv2.imread(f'{CAPS}/lagoon/{n}/{k:04d}.jpg').astype(np.float32) / 255
def water(t):
    n = sum(t >= h for h in LINES)
    if t < LAGOON: im, tr = game('tide', t - WELL + OFFSET['tide'], VIOLET); im = shifted(im, 330 * out3((t - WELL) / .45)); flash(im, t, WELL, .5, WHITE, .22); flash(im, t, HIT['tide'], .18, VIOLET)
    else:
        k = min(135, round((t - LAGOON + OFFSET['lagoon']) * 30)); g = lagoon(n, k)
        if n and t - LINES[n - 1] < .15: q = smooth((t - LINES[n - 1] + .033) / .18); g = lagoon(n - 1, k) * (1 - q) + g * q
        im = np.zeros((H, W, 3), np.float32); im[H - g.shape[0]:] = g; im = grade(im)
        if t < LAGOON + .2: q = ramp(t, LAGOON, LAGOON + .2); im = im * q + shifted(game('tide', t - WELL + OFFSET['tide'], VIOLET)[0], 330) * (1 - q)
    lit = [(6 + i, ramp(t, h, h + .08) * (1 - .72 * ramp(t, h + .75, h + .95))) for i, h in enumerate(LINES)]; over(im, code('B', n, SHADER[0], 9, TABS['B'], MENUS['B'], lit, VIOLET), (t - WELL) / .42, VIOLET)
    for i, h in enumerate(LINES):
        o = ramp(t, h, h + .06) * (1 - ramp(t, h + .80, h + .95) * (i < 2)) * (1 - ramp(t, RUINS - .15, RUINS)); q = [(300, 1330), (330, 1360), (560, 1470)][i]; flash(im[840:], t, h, .20, VIOLET)
        if o > 0: link(im, ((1024, 962, 690)[i], row(6.5 + i)), q, VIOLET, out3((t - h) / .22), o, (40, 60, 60)[i]); tag(im, ('COLOR', 'WAVES', 'LIGHT')[i], q[0], q[1] + 80, VIOLET, o * ramp(t, h + .08, h + .2), 1.12)
    return im
def heart(t):
    k = min((t - HEART) / .35, 1) if t < PANEL_OUT else 1 - (t - PANEL_OUT) / .4; im, tr = game('heart', t - HEART + OFFSET['heart'], GOLD, 0); im = shifted(im, 300 * out3(k)); flash(im, t, HEART, .16, WHITE); flash(im, t, HIT['ring'], .10, GOLD); flash(im, t, HIT['heart'], .42, GOLD)
    n = max(0, sum(t >= h for h in CODE) - 1); rows = (1, 2, 3, 5); lit = [(rows[i], ramp(t, h, h + .06) * (1 - .72 * ramp(t, CODE[i + 1] - .05, CODE[i + 1] + .1) if i < 3 else 1)) for i, h in enumerate(CODE)]
    b = code('H', n, SCRIPT[0], 6, TABS['H'], MENUS['H'], lit, GOLD); over(im, b, k, GOLD); a = tr['heart']; h = CODE[3]; o = ramp(t, h, h + .06) * (1 - ramp(t, PANEL_OUT - .1, PANEL_OUT + .05))
    if o > 0: link(im, (580, row(5.5)), (a[0] * W, a[1] * H + 300), GOLD, out3((t - h) / .3), o, 60)
    return im

# ── une image du clip ──
def render(t):
    im = (forest if t < EDITOR or t >= LOOP else editor if t < WELL else water if t < RUINS else ruins if t < HEART else heart if t < DAWN else dawn)(t)
    if RUINS <= t < RUINS + .3: over(im, code('B', 3, SHADER[0], 9, TABS['B'], MENUS['B'], [], VIOLET), 1 - (t - RUINS) / .3, VIOLET)      # le code de l'eau remonte
    for big, small, a, b, y, col in TITLES:
        if a <= t < b: o = ramp(t, a, a + .14) * (1 - ramp(t, b - .2, b)) if a >= 0 else 1 - ramp(t, b - .2, b); stamp(im, glyphs(big, 132, -1), W / 2, y, o, col, .9); stamp(im, glyphs(small, 84, -.5), W / 2, y + 108, o, WHITE, .9)
    return np.clip(im * 255 + .5, 0, 255).astype(np.uint8)
def setup(takes, caps): global TAKES, CAPS; TAKES, CAPS = takes, caps
def job(a):
    t, size = a; im = render(t); im = im if size == W else cv2.resize(im, (size, size * H // W), interpolation=cv2.INTER_AREA); return cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 98, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]
    def opt(k, d=None):
        if k in A: i = A.index(k); v = A[i + 1]; del A[i:i + 2]; return v
        return d
    son, stills, size, t0, t1 = opt('--son'), opt('--stills'), int(opt('--taille', W)), float(opt('--de', 0)), float(opt('--a', DUR)); out = A[2]
    with Pool(4, setup, A[:2]) as p:
        if stills:
            os.makedirs(out, exist_ok=True); L = [float(x) for x in stills.split(',')]
            for t, b in zip(L, p.map(job, [(t, size) for t in L], 1)): open(f'{out}/{t:05.2f}.jpg', 'wb').write(b)
        else:
            ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-'] + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + ['-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'slow' if size == W else 'fast', '-crf', '16' if size == W else '21', '-maxrate', '24M', '-bufsize', '36M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000'] if son else []) + ['-movflags', '+faststart', out], stdin=subprocess.PIPE)
            for b in p.imap(job, [(k / FPS, size) for k in range(round(t0 * FPS), round(t1 * FPS))], 2): ff.stdin.write(b)
            ff.stdin.close(); sys.exit(ff.wait())
