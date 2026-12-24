# Filme la vraie fenêtre de Blender aux instants du plan « system » (../v3/flow.py) : mêmes réglages, même instant, même caméra que l'image finale.
#   vue3D : ./run6.sh 1 vue ; DISPLAY=:81 PORT=7789 FB=/tmp/fb1 python3 film6.py SORTIE vue|vague T0 T1 [pas]      -> SORTIE/vue/%04d.png (numéro = image du clip v3), SORTIE/vague/%04d.png (numéro = image de « wave »)
#   nœuds : ./run6.sh 0     ; DISPLAY=:80 PORT=7788 FB=/tmp/fb0 python3 film6.py SORTIE densite|courbe|iles|soleil [T0 T1] -> SORTIE/<geste>/%04d.png et souris-<geste>.json (la flèche visible est dessinée au montage, à la vraie place de la souris)
import sys, os, json, math, time
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v4'), os.path.join(H, '..', 'v3'), os.path.join(H, '..')]
from film import bl, xdo, grab
import flow
from flow import lerp, ramp, sm
YT, YR = 345, 1113.   # sous l'en-tête de l'éditeur ; milieu de l'éditeur dans la fenêtre
# geste : début, fin, hauteur du panneau au montage, ciel ?, cadrages (t, x visé, y visé, largeur visible), souris (t, x, y) ; None = suit la valeur
GO = dict(
    densite=(8.4, 11.0, 640, 0, [(8.4, -660, 12, 480), (8.72, -660, 12, 480), (9.0, -654, -62, 318), (11.0, -654, -62, 318)], [(8.4, -610, -40), (8.85, None, 0), (10.55, None, 0), (11.0, -560, -110)]),
    courbe=(10.6, 13.2, 918, 0, [(10.6, -760, -637, 380), (13.2, -760, -637, 380)], [(10.6, -800, -640), (10.95, None, 0), (12.8, None, 0), (13.2, -700, -560)]),
    iles=(12.9, 15.1, 640, 0, [(12.9, -960, 45, 370), (13.0, -960, 45, 370), (13.25, -960, 18, 330), (15.1, -960, 18, 330)], [(12.9, -900, 60), (13.2, -878, -11), (15.1, -876, -11)]),
    soleil=(14.9, 17.4, 640, 1, [(14.9, -450, 13, 300), (17.4, -450, 13, 300)], [(14.9, -420, 40), (15.2, None, 0), (16.8, None, 0), (17.4, -400, -30)]))
def value(name, t):   # où est le réglage dans l'éditeur
    p = flow.params(t)
    return (-752 + 184 * p['density'], -84) if name == 'densite' else (-844, -720 + 161 * lerp(.13, .965, p['skyline'])) if name == 'courbe' else (-512 + 124 * p['sun'], -6)
def inter(K, t):
    if t <= K[0][0]: return K[0][1:]
    for a, b in zip(K, K[1:]):
        if a[0] <= t <= b[0]: k = sm((t - a[0]) / (b[0] - a[0])); return [lerp(x, y, k) for x, y in zip(a[1:], b[1:])]
    return K[-1][1:]
if __name__ == '__main__':
    out, mode = sys.argv[1:3]; a = [float(x) for x in sys.argv[3:]]; d = f'{out}/{mode}'; os.makedirs(d, exist_ok=True)
    if mode == 'plein':   # film6.py SORTIE plein T0 T1 [T0 T1…] : la vue 3D plein écran, à chaque image du clip (flow6.py) ; SORTIE/plein/%04d.png, numéro = image du clip
        import flow6 as F6; xdo('mousemove', 1079, 1919); temps = json.load(open(f'{out}/../finale/temps.json'))
        def ordre(t):
            n = F6.seg(t)
            if n in ('hook', 'fin'): return f'V.wave({F6.onde(t) / 30})'
            if n == 'modeles': return f'V.modeles({F6.modele(t)})'
            if n == 'vol': k = F6.vol(t); i = min(len(temps) - 2, int(k)); return f'V.vol({temps[i] + (temps[i + 1] - temps[i]) * (k - i)})'
            return f'V.at({F6.systeme(t)})'
        for q in range(0, len(a), 2):
            for f in range(round(a[q] * 30), round(a[q + 1] * 30)):
                p = f'{d}/{f:04d}.png'
                if not os.path.exists(p): bl(ordre(f / 30) + '; redraw()'); grab().save(p, compress_level=1)
    elif mode == 'liste':   # ./run6.sh 2 "" liste : la vraie liste des 14 modèles ; image n = les n premiers modèles sortis sont sélectionnés
        import flow4 as F4; xdo('mousemove', 1079, 1900); N = [f'House {k + 1:02d}' if k < 6 else f'Tower {k + 1:02d}' for k in range(14)]
        for n in range(15): bl(f'choisir({[N[k] for k in F4.ORDER[:n]]}); redraw(); redraw()'); grab().save(f'{d}/{n:02d}.png')
    elif mode in ('vue', 'vague'):
        xdo('mousemove', 1079, 1919); st = int(a[2]) if len(a) > 2 else 1
        for f in range(round(a[0] * 30), round(a[1] * 30) + 1, st):
            p = f'{d}/{f:04d}.png'
            if os.path.exists(p): continue
            bl(f"V.at({f / 30}); redraw()" if mode == 'vue' else f"V.wave({f / 30}); redraw()"); grab().save(p, compress_level=1)
    else:
        t0, t1, hp, sky, C, M = GO[mode]; t0, t1 = a[:2] if a else (t0, t1); R = {}
        def key(q): return q if q[1] is not None else (q[0], *value(mode, q[0]))
        bl('C.back(None); S.plug()'); bl(f'C.at({t0}, {sky}); redraw()'); time.sleep(.2)
        for f in range(round(t0 * 30), round(t1 * 30) + 1):
            t = f / 30; x, y, w = inter(C, t); k = 1080 / w; cy = y - (YR - (YT + hp / 2)) / k; bl(f'C.at({t}, {sky})')
            for _ in range(8):
                bl(f'S.frame2d({x}, {cy}, {w}); redraw()')
                if bl(f'print(C.framed({x}, {cy}, {w}))') == 'True': break
            else: print('cadrage imparfait', f, flush=True)
            m = inter([key(q) for q in M], t); i = next((j for j in range(len(M) - 1) if M[j][0] <= t <= M[j + 1][0]), 0)
            if M[i][1] is None and M[i + 1][1] is None: m = value(mode, t)
            mx, my = [float(q) for q in bl('print(*S.px(%f, %f))' % tuple(m)).split()]; q = (min(1070, max(4, round(mx))), min(1900, max(4, round(my)))); xdo('mousemove', *q); time.sleep(.02); bl('redraw()')
            grab().save(f'{d}/{f:04d}.png', compress_level=1); R[f] = q
        json.dump(R, open(f'{out}/souris-{mode}.json', 'w')); print(mode, len(R))
