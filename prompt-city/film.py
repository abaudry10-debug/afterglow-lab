# Filme la vraie fenêtre de Blender, image par image. python3 film.py SORTIE prise[,prise] [PAS] ; PORT et DISPLAY choisissent l'instance.
import socket, json, sys, os, subprocess, time
import numpy as np
from PIL import Image
PORT = int(os.environ.get('PORT', 7788)); FB = os.environ.get('FB', '/tmp/fb')
def bl(code):
    s = socket.create_connection(('127.0.0.1', PORT)); s.sendall(code.encode() + b'\0'); d = b''
    while x := s.recv(65536): d += x
    r = json.loads(d)
    if not r['ok']: raise RuntimeError(r['out'])
    return r['out'].strip()
def xdo(*a): subprocess.run(['xdotool', *map(str, a)], check=True)
from PIL import ImageDraw, ImageFilter
def arrow(h=78):
    k = 4; P = [(0, 0), (0, 17), (4, 13.2), (6.9, 19.6), (9.6, 18.4), (6.8, 12.2), (12.2, 12.2)]; s = h / 20 * k
    im = Image.new('RGBA', (h * k, int(h * 1.2) * k), 0); d = ImageDraw.Draw(im); q = [(x * s + 6 * k, y * s + 6 * k) for x, y in P]
    d.polygon(q, fill=(20, 20, 24, 255)); d.line(q + q[:2], fill=(20, 20, 24, 255), width=5 * k, joint='curve'); m = [(x * s * .985 + 6 * k, y * s * .985 + 6 * k) for x, y in P]; d.polygon(m, fill=(255, 255, 255, 255))
    d.line(m + m[:2], fill=(20, 20, 24, 255), width=2 * k, joint='curve'); im = im.resize((h, int(h * 1.2)), Image.LANCZOS)
    sh = Image.new('RGBA', (h + 30, int(h * 1.2) + 30), 0); sh.paste((0, 0, 0, 120), (12, 14), im.getchannel('A')); sh = sh.filter(ImageFilter.GaussianBlur(5)); sh.alpha_composite(im, (6, 6)); return sh
ARROW = arrow()
def grab(path=None, at=None):
    raw = np.memmap(f'{FB}/Xvfb_screen0', np.uint8, 'r'); h = int.from_bytes(raw[:4].tobytes(), 'big')
    f = lambda i: int.from_bytes(raw[4 * i:4 * i + 4].tobytes(), 'big'); w, H, bpl, nc = f(4), f(5), f(12), f(19)
    a = np.asarray(raw[h + nc * 12:h + nc * 12 + bpl * H]).reshape(H, bpl)[:, :w * 4].reshape(H, w, 4)[..., 2::-1]
    im = Image.fromarray(a.copy())
    if at: im.paste(ARROW, (at[0] - 12, at[1] - 12), ARROW)
    if path: im.save(path, quality=96, subsampling=0)
    return im

# ── la souris : positions en unités de l'éditeur de nœuds (converties en pixels par Blender) ──
OUT, IN = (-561, 104), (-400, 80)           # sorties et entrées des deux nœuds reliés à la main
LOUT, LIN = (139, -34), (330, -122)          # « Window lights » → « Combine »
def sm(x): x = max(0., min(1., x)); return x * x * (3 - 2 * x)
CUR = [(2.0, (640, 1300)), (5.0, (760, 1500)), (5.35, OUT), (5.5, OUT), (5.95, IN), (6.1, IN), (6.8, (-300, -40)), (7.2, (-700, -60)), (8.35, (-620, -60)), (8.8, (-817, -690)), (8.95, (-817, -690)), (10.1, (-817, -583)), (10.4, (-817, -583)),
       (10.72, (-600, -105)), (12.0, (-600, -105)), (12.25, (-880, -11)), (13.3, (-860, -11)), (13.5, (900, 300)), (13.85, (1010, 66)), (14.3, (1010, 66)), (15.4, (700, 1300)), (15.85, (-470, 25)), (16.8, (-420, 25)), (17.1, (60, -20)), (17.35, LOUT), (17.45, LOUT), (17.8, LIN), (17.95, LIN), (18.1, (-280, -365)), (18.7, (-240, -365)), (19.0, (600, 1400)), (22.4, (600, 1400))]
def cursor(T):
    for (a, p), (b, q) in zip(CUR, CUR[1:]):
        if a <= T <= b:
            P, Q = [v if v[1] > 200 and v != OUT else tuple(float(x) for x in bl(f'print(*S.px({v[0]}, {v[1]}))').split()) for v in (p, q)]
            k = sm((T - a) / (b - a)); return min(1070, max(4, round(P[0] + (Q[0] - P[0]) * k))), min(1900, max(4, round(P[1] + (Q[1] - P[1]) * k)))
    return 640, 1300
DRAGS = [(5.5, 6.0, 'S.plug()'), (17.45, 17.85, 'S.light()')]  # vrais gestes : bouton enfoncé sur la sortie, relâché sur l'entrée

def warm(T, wait=100):  # attend que Blender ait compilé ses matières avant de filmer
    t = time.time(); bl(f'S.at({T})')
    while time.time() - t < wait:
        time.sleep(1.5)
        if bl("print(bpy.app.is_job_running('SHADER_COMPILATION'))") == 'False': break
    bl(f'S.at({T})')

def shoot(out, T0, T1, step=1, fps=30):
    os.makedirs(out, exist_ok=True); down = None
    bl('S.at(4.95)')
    bl(('S.unplug()' if T0 < 6 else 'S.plug()') if T0 >= 5 else 'pass'); bl('S.dark()' if T0 < 17.9 else 'S.light()')
    if T0 < 5: bl('S.ST.pop("env", None)')
    warm(T0)
    for f in range(round(T0 * fps), round(T1 * fps), step):
        T = f / fps; bl(f'S.at({T}, False)'); p = cursor(T); xdo('mousemove', *p)
        for a, b, fallback in DRAGS:
            if down is None and a <= T < b:
                xdo('mousemove', *cursor(a)); time.sleep(.1); xdo('mousedown', 1); down = b
                for k in range(5): time.sleep(.05); xdo('mousemove_relative', 1, 0)   # petit pas : Blender attrape la prise, pas le fond
            elif down == b and T >= b:
                xdo('mouseup', 1); down = None; time.sleep(.25)
                ok = bl("print(bool(S.wire()))" if a < 10 else "print(bool(S.lit()))"); print('câble branché à la souris :', ok, flush=True)
                if ok != 'True': raise SystemExit('le geste a raté : position des prises à revoir')
                if a < 10: bl(f'S.ST["plug"] = {T}')
        time.sleep(.03); bl('redraw()'); grab(f'{out}/{f:04d}.jpg', p)

if __name__ == '__main__':
    t = time.time(); shoot(sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 1); print(f'{time.time() - t:.0f} s')
