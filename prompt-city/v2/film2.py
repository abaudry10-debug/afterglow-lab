# python3 film2.py SORTIE T0 T1 PAS   (images à 30 i/s, une sur PAS) ; DISPLAY, PORT et FB choisissent la fenêtre (voir run2.sh)
import sys, os, time, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from film import bl, xdo, grab, sm, OUT, IN
out, T0, T1, step = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); os.makedirs(out, exist_ok=True); kind = bl("print(C.ST['kind'])"); xdo('mousemove', 1079, 1919); N = {}
CUR = [(0, (-300, -200)), (.35, OUT), (.5, OUT), (.95, IN), (1.1, IN), (1.6, (-450, -60)), (1.95, (-620, -60)), (2.95, (-600, -60)), (3.35, (-817, -690)), (3.45, (-817, -690)), (4.4, (-817, -583)), (4.6, (-817, -583)), (4.95, (-880, -11)), (6.3, (-850, -11))]
def cursor(T):
    for (a, p), (b, q) in zip(CUR, CUR[1:]):
        if a <= T <= b: P, Q = [tuple(float(x) for x in bl(f'print(*S.px({v[0]}, {v[1]}))').split()) for v in (p, q)]; k = sm((T - a) / (b - a)); return min(1070, max(4, round(P[0] + (Q[0] - P[0]) * k))), min(1900, max(4, round(P[1] + (Q[1] - P[1]) * k)))
if kind == 'nodes': bl('C.unplug()' if T0 < .5 else 'C.plug()')
if kind == 'life' or T1 > 3.12:
    for q in (.5, 1.2, 1.9) if kind == 'life' else (4.0, 6.0):
        bl(f'C.at({q}); redraw()'); t = time.time()
        while time.time() - t < 200:
            time.sleep(1.5)
            if bl("print(bpy.app.is_job_running('SHADER_COMPILATION'))") == 'False': break
bl(f'C.at({T0}); redraw()'); t = time.time(); down = None
for f in range(round(T0 * 30), round(T1 * 30), step):
    T = f / 30; bl(f'C.at({T})'); p = None
    if kind == 'nodes':   # l'éditeur de nœuds refuse parfois un déplacement : on vérifie le cadrage et on recommence
        for k in range(8):
            if bl(f'print(C.framed({T}))') == 'True': break
            bl(f'redraw(); S.nodeframe({T}, C.KEYS)'); print('recadrage', f, k, flush=True)
    if kind == 'nodes':
        p = cursor(T); xdo('mousemove', *p)
        if down is None and .5 <= T < 1.0:   # vrai geste : bouton enfoncé sur la sortie, relâché sur l'entrée
            xdo('mousemove', *cursor(.5)); time.sleep(.1); xdo('mousedown', 1); down = 1.0
            for k in range(5): time.sleep(.05); xdo('mousemove_relative', 1, 0)
        elif down and down > 0 and T >= down:
            xdo('mouseup', 1); down = -1; time.sleep(.3); ok = bl('print(bool(C.wire()))'); print('câble branché à la souris :', ok, flush=True)
            if ok != 'True': raise SystemExit('le geste a raté')
            bl(f'C.ST["plug"] = {T}')
        time.sleep(.03)
    bl('redraw()'); grab(f'{out}/{f:04d}.jpg', p)
    if kind == 'nodes': N[f] = int(bl('print(C.count())'))
if N: q = f'{out}/compte.json'; o = json.load(open(q)) if os.path.exists(q) else {}; o.update({str(k): v for k, v in N.items()}); json.dump(o, open(q, 'w'))
print(f'{time.time() - t:.0f} s')
