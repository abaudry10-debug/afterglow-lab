"""Filme la vraie fenêtre de Blender, plan par plan, aux instants du clip. Chaque curseur est tiré par la vraie souris (bouton enfoncé, déplacement, bouton relâché) ; la valeur obtenue est relue dans Blender et gardée dans film/valeurs_<plan>.json : c'est elle qui calcule l'image.
FB=/tmp/fb0 PORT=7788 DISPLAY=:80 python3 film_ui.py [plan …]      plans : hook petal spiral veins crystal core dust bloom"""
import sys, os, json, time, numpy as np
from PIL import Image
from film import bl, xdo, grab, frame, FB
import flow; from flow import FPS, soft
OUT = os.path.join(flow.HERE, 'film'); os.makedirs(OUT, exist_ok=True); flow.LIVE = {}
def px(x, y): return tuple(float(v) for v in bl(f'print(*S.px({x}, {y}))').split())
def setv(t, **k): bl(f"p = __import__('flow').params({t}); p.update({k!r}); S.S.set(**p); __import__('scene').camera(S.S, **__import__('flow').camera({t})); bpy.context.scene.frame_set({round(t * FPS)}); redraw()")
class Slider:
    """un geste : (nom du réglage, début, fin, lecture dans Blender, position du curseur en unités de l'éditeur, largeur utile)"""
    def __init__(s, key, a, b, read, x, y, w=None, scale=1.): s.key, s.a, s.b, s.read, s.x, s.y, s.w, s.down, s.cur, s.prev = key, a, b, read, x, y, w, False, None, None
    def get(s): return float(bl(f'print({s.read})').split()[0])
    def at(s, t):
        """un pas : amène la souris là où Blender affiche la valeur voulue"""
        want = flow.params(t)[s.key]
        if not s.down and s.a <= t < s.b:
            v = s.get(); X, Y = px(s.x + (s.w * v if s.w else 0), s.y); s.cur = [round(X) + (3 if s.w and v < .02 else 0), round(Y)]; xdo('mousemove', *s.cur); time.sleep(.03); xdo('mousedown', 1); time.sleep(.03); s.down = True; s.k = (px(s.x + 1, s.y)[0] - X + (s.w * v if s.w else 0) * 0) if s.w else None; s.x0 = s.cur[0]; s.lo = s.cur[0]; s.v = v
        if s.down and t <= s.b + .001:
            for _ in range(7):  # boucle fermée : avance, relit, corrige (jamais en arrière de plus que nécessaire)
                v = s.get()
                if s.w: d = (want - v) * s.w * s.kpx()
                else: g = getattr(s, 'g', None); d = (want - v) / g if g else (6 if want != v else 0)
                d = max(-90, min(90, d)); d = round(d) if abs(d) >= .5 else 0
                if d == 0: break
                x = min(1070, max(6, s.cur[0] + d)); d = x - s.cur[0]
                if d == 0: break
                s.cur[0] = x; xdo('mousemove', *s.cur); time.sleep(.012); bl('redraw()'); v2 = s.get()
                if not s.w and v2 != v: s.g = (v2 - v) / d
        if s.down and t + 1 / FPS > s.b: xdo('mouseup', 1); time.sleep(.04); s.down = False; s.done = True
        return s.get()
    def kpx(s):
        if not hasattr(s, '_k'): a, b = px(0, 0), px(100, 0); s._k = (b[0] - a[0]) / 100
        return s._k
class Point:
    """un point de la courbe tiré à la souris ; BOX : cadre de la courbe en unités de l'éditeur (gauche, bas, droite, haut)"""
    def __init__(s, i, a, b): s.i, s.a, s.b, s.down, s.cur = i, a, b, False, None
    def pix(s, v): x0, y0, x1, y1 = BOX; return px(x0 + (x1 - x0) * s.X, y0 + (y1 - y0) * v)
    def at(s, t):
        import rose_const as R; s.X = R.OUTLINE[s.i][0]; v0, v1 = R.BLADE[s.i], R.OUTLINE[s.i][1]
        if not s.down and s.a <= t < s.b: s.cur = [round(q) for q in s.pix(v0)]; xdo('mousemove', *s.cur); time.sleep(.04); xdo('mousedown', 1); time.sleep(.04); s.down = True
        if s.down and t <= s.b + .001: q = s.pix(v0 + (v1 - v0) * soft((t - s.a) / (s.b - s.a))); s.cur = [s.cur[0], round(q[1])]; xdo('mousemove', *s.cur); time.sleep(.02); bl('redraw()')
        if s.down and t + 1 / FPS > s.b: xdo('mouseup', 1); time.sleep(.04); s.down = False; s.done = True
LIVE = {}; MOUSE = {}
def shoot(name, t0, t1, frm, gest, cut=None, start=None, each=None):
    """frm(t) : cadrage ; gest : gestes ; cut = (x0, y0, x1, y1) : nœud détouré ; start : à faire avant"""
    d = f'{OUT}/{name}'; os.makedirs(d, exist_ok=True); [os.remove(f'{d}/{q}') for q in os.listdir(d)]; bl('S.back(None)')
    if start: start()
    bl(f'S.crumbs({cut is None})')
    LIVE.clear(); MOUSE.clear(); last = None; q0 = time.time(); rest = None
    for f in range(round(t0 * FPS), round(t1 * FPS) + 1, int(os.environ.get('PAS', 1))):
        t = f / FPS; F = frm(t)
        if F and F != last: frame(*F); last = F
        if each: each(t)
        cur = None; rec = {}
        for g in gest:
            if t >= g.a - 1e-6 and not getattr(g, 'done', False) or g.down: g.at(t); cur = g.cur
            if isinstance(g, Slider) and t >= g.a - 1e-6: v = g.get(); rec[g.key] = round(v) if g.key in ('petals', 'dust') else round(v, 5)
            if isinstance(g, Point) and t >= g.a - 1e-6: rec['outline'] = eval(bl('print(S.pts())').split('\n')[0])
        nxt = next((g for g in gest if t < g.a), None); held = next((g for g in gest if g.down), None)
        if cur is None:  # entre deux gestes, la souris se déplace vers le prochain curseur
            if nxt is not None:
                if isinstance(nxt, Point): import rose_const as R; nxt.X = R.OUTLINE[nxt.i][0]; goal = nxt.pix(R.BLADE[nxt.i])
                else: goal = px(nxt.x + (nxt.w * nxt.get() if nxt.w else 0), nxt.y)
                if rest is None: rest = (f, tuple(MOUSE.get(name + '_') or (goal[0] + 160, goal[1] + 190)))
                k = soft((f - rest[0]) / max(nxt.a * FPS - rest[0], 1)); cur = [rest[1][0] + (goal[0] - rest[1][0]) * k, rest[1][1] + (goal[1] - rest[1][1]) * k]
            else: cur = lastcur if 'lastcur' in locals() else [700, 1700]
            xdo('mousemove', round(cur[0]), round(cur[1]))
        else: rest = (f, tuple(cur))
        lastcur = list(cur); bl('redraw()'); time.sleep(.01)
        if cut:
            x0, y0, x1, y1 = cut; im = []
            for c in (0, 1): bl(f'S.back({c}); redraw(); redraw()'); im.append(grab()[y0:y1, x0:x1].astype(np.float32))
            bl('S.back(None)'); k, w = im; al = np.clip(1 - (w - k).mean(2) / 255, 0, 1); al[al < .02] = 0; rgb = np.where(al[..., None] > 0, k / np.maximum(al[..., None], .02), 0); Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).round().astype(np.uint8), 'RGBA').save(f'{d}/{f:04d}.png', compress_level=1); cur = [cur[0] - x0, cur[1] - y0]
        else: Image.fromarray(grab()).save(f'{d}/{f:04d}.png', compress_level=1)
        MOUSE[f'{name}/{f}'] = [float(cur[0]), float(cur[1]), int(held is not None or any(g.down for g in gest))]
        if rec: LIVE.setdefault(str(f), {}).update(rec)
    json.dump(MOUSE, open(f'{OUT}/souris_{name}.json', 'w')); json.dump(LIVE, open(f'{OUT}/valeurs_{name}.json', 'w')); print(name, round(time.time() - q0), 's', {k: LIVE[str(f)][k] for k in LIVE.get(str(f), {}) if k != 'outline'}, flush=True)
# ---------- les plans
ST = flow.STEP; BOX = (-1709., -96., -1430.8, 55.4); SX, SW = 11., 229.   # courbe ; curseur d'un nœud : décalage et largeur
sp = lambda key, name, row, a=None, b=None, w=None: Slider(key, a if a is not None else ST[key][1], b if b is not None else ST[key][2], f"S.val('spiral', {name!r})", -670.1 + (0 if w else 34), row, w)
R1, R2, R3 = -1.5, -22.6, -44.3   # hauteur des trois premiers curseurs
view = lambda on: bl(f'top.type = "VIEW_3D" if {on} else "INFO"; S.S.rose.modifiers[0].show_viewport = {on}; S.S.dust.modifiers[0].show_viewport = False')
def go(k): bl(f'S.tree({k!r}); redraw(); redraw()')
def K2(t, *P):
    if t <= P[0][0]: return P[0][1]
    for (a, u), (b, v) in zip(P, P[1:]):
        if t <= b: k = soft((t - a) / (b - a)); return tuple(round(x + (y - x) * k, 1) for x, y in zip(u, v))
    return P[-1][1]
def plan(n):
    if n == 'hook': shoot(n, 0., 2.6, lambda t: (-555, 6, 340), [sp('bloom', 'Bloom', R3, .25, 1.75, SW)], (60, 1040, 1020, 1760), lambda: (view(False), go('rose'), setv(0.)))
    if n == 'petal': shoot(n, 3.6, 7.4, lambda t: K2(t, (5.14, (-1570, -72, 350)), (5.38, (-1215, -34, 330))), [Point(i, a, b) for i, (a, b) in zip((2, 1, 3), flow.PULLS)] + [Slider('cup', *ST['cup'][1:], "S.val('petal', 'Cup')", -1330.1, R2, SW), Slider('curl', *ST['curl'][1:], "S.val('petal', 'Curl')", -1330.1, R1, SW)], None, lambda: (view(False), go('rose'), setv(3.8)))
    if n == 'spiral': shoot(n, 7.2, 10.8, lambda t: (-555, 6, 340), [sp('petals', 'Petals', R1), sp('angle', 'Angle', R2)], (60, 1040, 1020, 1760), lambda: (view(False), go('rose'), setv(7.3)))
    if n == 'bloom': shoot(n, 20.4, 23.0, lambda t: (-555, 6, 340), [sp('bloom', 'Bloom', R3, None, None, SW)], (60, 1040, 1020, 1760), lambda: (view(False), go('rose'), setv(20.5)))
    if n == 'dust': shoot(n, 18.8, 20.6, lambda t: (-295, 0, 340), [Slider('dust', *ST['dust'][1:], "S.val('dust', 'Amount')", -376., 10.9)], (60, 1040, 1020, 1760), lambda: (view(False), go('dust'), setv(18.9)))
    if n == 'core': shoot(n, 16.9, 19., lambda t: (420, -60, 330), [Slider('core', *ST['core'][1:], 'S.strength()', 345., CY)], (60, 1040, 1020, 1760), lambda: (view(False), go('core'), setv(17.)))
    if n == 'inside':
        shoot(n, 10.7, 11.15, lambda t: None, [], None, lambda: (view(True), go('rose'), setv(10.9), bl('S.hidemech(); S.calibrate()'), bl('S.inside(); redraw()'), time.sleep(.3), bl('S.all(); redraw(); redraw()')), cam)
    if n == 'veins': shoot(n, 11.05, 13.4, lambda t: (-885, 0, 340), [Slider('grow', *ST['grow'][1:], "S.val('veins', 'Grow')", -1000., -1.5, SW)], None, lambda: (view(True), go('rose'), setv(11.1), print(bl('S.hidemech(); S.calibrate()'))), cam)
    if n == 'crystal': shoot(n, 13.3, 17., lambda t: K2(t, (14.42, (-55, -18, 600)), (14.76, (85, -60, 330))), [Link(*flow.LINK), Slider('trans', *ST['trans'][1:], 'S.trans()', -50., -41., 270)], None, lambda: (view(False), go('crystal'), frame(90, -40, 360), xdo('mousemove', *[round(q) for q in px(-42.9, -18.2)]), time.sleep(.1), xdo('click', 1), time.sleep(.3), setv(13.4)))
def cam(t): bl(f"__import__('scene').camera(S.S, **__import__('flow').camera({t}))")
class Link:
    """un câble tiré à la vraie souris, de la couleur du pétale vers la matière ; le tournage s'arrête si Blender n'a pas créé le lien"""
    def __init__(s, a, b): s.a, s.b, s.down, s.cur = a, b, False, None; s.x, s.y, s.w = -100., 127., None
    def at(s, t):
        A, B = px(-100., 127.), px(-60., 66.1); k = soft((t - s.a) / (s.b - s.a - .06))
        if not s.down and s.a <= t < s.b:
            xdo('mousemove', *map(round, A)); time.sleep(.05); xdo('mousedown', 1); s.down = True
            for _ in range(4): time.sleep(.03); xdo('mousemove_relative', 1, 0)
        if s.down: sag = 60 * (k * (1 - k)) * 4; s.cur = [A[0] + (B[0] - A[0]) * k + sag * .3, A[1] + (B[1] - A[1]) * k + sag]; xdo('mousemove', *map(round, s.cur)); time.sleep(.03); bl('redraw()')
        if s.down and t + 1 / FPS > s.b:
            xdo('mouseup', 1); time.sleep(.2); s.down = False; s.done = True; ok = bl('redraw(); print(S.linked())').split(); print('câble branché :', ok[-1] if ok else ok, flush=True)
            if 'True' not in ok: raise SystemExit('le câble n\'a pas pris')
CY = -69.
if __name__ == '__main__':
    for n in sys.argv[1:] or ['hook', 'petal', 'spiral', 'bloom', 'dust', 'core']: plan(n)
