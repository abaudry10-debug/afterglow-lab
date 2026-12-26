# cherche les images où le sol change brusquement ou devient noir : python outils/sauts.py dossier [motif]
import glob, sys, os, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
F = sorted(glob.glob(f'sortie/{sys.argv[1]}/{sys.argv[2] if len(sys.argv) > 2 else "*"}.png'))
def m(p):
    i = cv2.imread(p); h = i.shape[0]; i = cv2.resize(i, (54, 96), interpolation=cv2.INTER_AREA).astype(np.float32); return i[:32].mean(), i[32:64].mean(), i[70:].mean(), (i[70:].max(2) < 6).mean()
with ThreadPoolExecutor(8) as ex: M = list(ex.map(m, F))
P = {}
for p, x in zip(F, M):
    v, i = os.path.basename(p)[:-4].split('_'); q = P.get(v)
    if q is None or max(abs(a - b) for a, b in zip(q[:3], x[:3])) > 12 or abs(q[3] - x[3]) > .1: print(v, i, ' haut %.0f milieu %.0f bas %.0f noir %.2f' % x, '' if q is None else '   avant : %.0f %.0f %.0f %.2f' % q)
    P[v] = x
