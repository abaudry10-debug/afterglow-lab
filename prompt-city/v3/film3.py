# Filme les vrais nœuds, image par image, aux instants du clip.   ./run3.sh 0 ; DISPLAY=:80 PORT=7788 FB=/tmp/fb0 python3 film3.py SORTIE a|b [t0 t1]
#   a : la fenêtre telle quelle, l'éditeur glisse d'un nœud à l'autre (SORTIE/a/%04d.png, numéro = image du clip)
#   b : un cadrage fixe par geste, filmé deux fois (fond noir, fond blanc : simple réglage du thème) pour détourer les nœuds (SORTIE/b<geste>/%04d.png avec transparence)
# souris.json : position de la vraie souris, image par image (la flèche visible est dessinée au montage).
import sys, os, json, time
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')]
import numpy as np
from PIL import Image
from film import bl, xdo, grab
import flow
from flow import lerp, ramp, sm
out, mode = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
P = [(7.25, 8.95, -520, 0, 510, 0), (8.75, 10.95, -660, 0, 430, 0), (10.75, 13.1, -760, -600, 430, 0), (13.0, 15.1, -960, 40, 430, 0), (15.0, 17.0, -450, 20, 330, 1)]   # geste : début, fin, centre, largeur visible, ciel ?
PA = [(-520, -181, 510), (-660, -188, 520), (-760, -808, 520), (-960, -188, 520), (-450, -192, 400)]   # mode a : mêmes gestes, le nœud juste sous la barre de l'éditeur
OUT, IN, DRAG = (-561, 104), (-480, 80), (7.55, flow.PLUG)
def mouse(t):   # en unités de l'éditeur : la prise du câble, puis le bord du curseur, le point de la courbe, le nombre d'îles, la lumière
    p = flow.params(t)
    K = [(7.25, (-600, 10)), (7.5, OUT), (DRAG[0], OUT), (7.97, IN), (8.2, IN), (8.6, (-600, -40)), (8.95, (-752 + 184 * flow.FEW, -84)), (9.0, None), (10.55, None), (10.9, (-844, -699)), (11.0, None), (12.8, None), (13.15, (-880, -4)), (14.9, (-876, -4)), (15.0, (-420, -60)), (15.25, (-410, -6)), (17.0, (-406, -6))]
    dyn = lambda: (-752 + 184 * p['density'], -84) if t < 10.7 else (-844, -720 + 161 * lerp(.13, .965, p['skyline']))
    for (a, u), (b, v) in zip(K, K[1:]):
        if a <= t <= b: u, v = u or dyn(), v or dyn(); k = sm((t - a) / (b - a)); return u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k
    return K[-1][1]
def frame(cx, cy, w):
    for _ in range(8):
        bl(f'S.frame2d({cx}, {cy}, {w}); redraw()')
        if bl(f'print(C.framed({cx}, {cy}, {w}))') == 'True': return
    print('cadrage imparfait', cx, cy, flush=True)
def shoot(t0, t1, frm, back, sky=None):   # rend {image: (pixels, souris)}
    R = {}; down = None; bl(f'C.back({back})'); bl('S.unplug()' if t0 < DRAG[1] else 'S.plug()'); bl(f'C.at({t0}, {int(bool(sky))}); redraw()'); time.sleep(.2)
    for f in range(round(t0 * 30), round(t1 * 30) + 1):
        t = f / 30; s = int(t >= P[-1][0]) if sky is None else sky; bl(f'C.at({t}, {s})'); frame(*frm(t)); x, y = [float(q) for q in bl('print(*S.px(%f, %f))' % mouse(t)).split()]; q = (min(1070, max(4, round(x))), min(1900, max(4, round(y)))); xdo('mousemove', *q)
        if down is None and DRAG[0] <= t < DRAG[1]:   # vrai geste : bouton enfoncé sur la sortie de Scatter, relâché sur l'entrée de Build
            xdo('mousedown', 1); down = True
            for _ in range(5): time.sleep(.04); xdo('mousemove_relative', 1, 0)
        elif down and t >= DRAG[1]:
            xdo('mouseup', 1); down = False; time.sleep(.25); ok = bl('print(bool(S.wire()))'); print('câble branché à la souris :', ok, flush=True)
            if ok != 'True': raise SystemExit('le geste a raté')
        time.sleep(.02); bl('redraw()'); R[f] = (np.asarray(grab()).copy(), q)
    return R
SO = f'{out}/souris.json'; M = json.load(open(SO)) if os.path.exists(SO) else {}
if mode == 'a':
    a, b = (float(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 else (7.25, 17.0); os.makedirs(f'{out}/a', exist_ok=True)
    def frm(t):
        if t >= P[-1][0]: return PA[-1]
        i = max(k for k in range(4) if t >= P[k][0] or k == 0); u, v = PA[max(0, i - 1)], PA[i]; k = ramp(t, P[i][0], P[i][0] + .3) if i else 1; return [lerp(x, y, k) for x, y in zip(u, v)]
    for f, (im, q) in shoot(a, b, frm, None).items(): Image.fromarray(im).save(f'{out}/a/{f:04d}.png', compress_level=1); M[f'a{f}'] = q
else:
    for i in ([int(x) for x in sys.argv[3:]] or range(len(P))):
        t0, t1, cx, cy, w, sky = P[i]; os.makedirs(f'{out}/b{i}', exist_ok=True); K, W = [shoot(t0, t1, lambda t: (cx, cy, w), c, sky) for c in (0, 1)]
        for f in K:
            k, w_ = K[f][0].astype(np.float32), W[f][0].astype(np.float32); al = 1 - np.clip((w_ - k).mean(axis=2) / 255, 0, 1); al[al < .02] = 0; rgb = np.where(al[..., None] > 0, k / np.maximum(al[..., None], .02), 0)
            Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).round().astype(np.uint8), 'RGBA').save(f'{out}/b{i}/{f:04d}.png', compress_level=1); M[f'b{i}/{f}'] = K[f][1]
json.dump(M, open(SO, 'w')); print('fini', mode, len(M))
