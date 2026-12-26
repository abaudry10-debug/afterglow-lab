# Écrit plan.data.js : le minutage et, pour chaque image, l'endroit de l'écran où le pied vient de tomber (l'onde part de là).
import json, numpy as np, math, marche as MA, plan as PL
SRC = {}
for i in range(840):
    t = i / 30; a, b, u = PL.ver(t)
    if u >= 1: continue
    tc = PL.T[b - 1]; sd = [s for c, s in MA.CONT if abs(c - tc) < .01][0]; p = MA.footpos(tc, sd) + [.35, 0, 0]; P, T, fv = MA.cam(t); f = T - P; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); up = np.cross(r, f); d = np.array([p[0], p[1], 0]) - P; k = 960 / math.tan(fv / 2) / (d @ f); SRC[i] = [round(540 + d @ r * k), round(960 - d @ up * k)]
open('plan.data.js', 'w', encoding='utf-8').write('window.PLANDATA = ' + json.dumps(dict(PL.export(), SRC=SRC, RATE=[round(float(PL.rate(i / 30)), 3) for i in range(841)])) + ';\n'); print(len(SRC), list(SRC.items())[::25])
