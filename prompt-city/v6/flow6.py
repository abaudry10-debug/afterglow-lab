# Le minutage de la version « outils » (24 s, 120 bpm : tous les raccords tombent sur un temps), partagé par la capture (film6.py), le montage (edit6.py) et le son (music6.py).
import sys, os, json, math, bisect
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2')]
import flow, flow4 as F4
from flow import sm, ramp, lerp
FPS, DUR = 30, 24.0
SEG = dict(hook=(0, 2.5), modeles=(2.5, 5.5), curseur=(5.5, 8.0), courbe=(8.0, 10.5), iles=(10.5, 12.5), soleil=(12.5, 16.0), vol=(16.0, 21.5), fin=(21.5, 24.0))
seg = lambda t: next((k for k, (a, b) in SEG.items() if a <= t < b), 'fin')
def herm(K, t):   # cubique monotone passant par K = [(t, v)]
    X, Y = zip(*K); t = max(X[0], min(X[-1], t)); i = min(len(X) - 2, max(0, bisect.bisect_right(X, t) - 1)); d = [(Y[q + 1] - Y[q]) / (X[q + 1] - X[q]) for q in range(len(X) - 1)]
    m = [d[0]] + [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])] + [d[-1]]; h = X[i + 1] - X[i]; u = (t - X[i]) / h; return (2*u**3 - 3*u*u + 1) * Y[i] + (u**3 - 2*u*u + u) * h * m[i] + (3*u*u - 2*u**3) * Y[i + 1] + (u**3 - u*u) * h * m[i + 1]
# d'où vient l'image de chaque instant
U0, U1 = 30., 74.                                                    # « wave » (v2) : images 30 à 74, ralenties
def onde(t): return U0 + (U1 - U0) / 2.5 * (t if t < 12 else t - DUR)   # accroche ; et, à la fin, la même caméra juste avant : la boucle est un seul mouvement
DES = [(2.5, 6.02), (3.5, 7.0), (4.0, 7.48), (5.0, 7.90), (5.5, 8.27)]   # « designs » (v4), en temps de flow4 : les 14 modèles, puis ils laissent la place à leurs copies, sans coupure
def modele(t): return herm(DES, t)
SYS = dict(curseur=(8.27, 5.5), courbe=(10.70, 8.0), iles=(13.0, 10.5), soleil=(15.15, 12.5))   # « system » (v3), à vitesse réelle : une image du clip = une image calculée ; le coucher de soleil 1,3 fois plus vite
VSOL = 1.3; NUIT = 12.5 + (17.46 - 15.15) / VSOL                     # puis, sans coupure, « wave » (v2) depuis son début : les fenêtres s'allument du centre vers les bords
def allume(t): return max(0., (t - NUIT) * 35)
def systeme(t): a, b = SYS[seg(t)]; return min(17.46, a + (t - b) * VSOL) if seg(t) == 'soleil' else min(17.46, a + round((t - b) * FPS) / FPS)
VOL = [(15.0 + .5 * i, v) for i, v in enumerate([8.0, 21.0, 30.5, 38.9, 47.0, 55.1, 63.2, 70.8, 77.4, 83.8, 91.2, 101.0, 115.5, 132.0])]   # « finale » (v2) : ralentie surtout là où l'image défilait le plus vite
def vol(t): return herm(VOL, t)
# les passages du trait de lumière : (début, fin) ; pendant le vol, une bande de vraie vue Blender traverse l'image
BANDES = [(16.5, 18.2, 1), (19.6, 21.2, -1)]
