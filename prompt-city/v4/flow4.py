# Le minutage de la version « 2,506 buildings. 14 designs. » (22 s, 120 bpm : tous les raccords tombent sur un temps), partagé par le rendu (shots4.py), le montage (edit4.py) et le son (music4.py).
import sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2')]
import flow
from flow import sm, ramp, lerp, orb
FPS, DUR = 30, 22.0
SEG = dict(open=(0, 4.0), prompt=(4.0, 6.0), designs=(6.0, 8.3), city=(8.3, 14.5), wave=(14.5, 17.0), flight=(17.0, 21.0), dive=(21.0, 22.0))
seg = lambda t: next((k for k, (a, b) in SEG.items() if a <= t < b), 'dive')
# temps du clip -> temps du plan « system » de la v3 (ses gestes : câble 8 s, densité 9-10,5, hauteur 11-12,75, îles 13,25-14,75, couchant 15,25-16,75)
CITY = [(8.3, 8.3), (8.75, 8.78), (8.85, 9.0), (10.3, 10.48), (10.45, 10.98), (11.35, 12.62), (11.55, 13.43), (12.85, 14.75), (13.15, 15.2), (14.5, 17.47)]
def pick(K, t): t = max(K[0][0], min(K[-1][0], t)); return next(p + (q - p) * (t - a) / (b - a) for (a, p), (b, q) in zip(K, K[1:]) if a <= t <= b)
city = lambda t: pick(CITY, t)
def city_at(T): return pick([(b, a) for a, b in CITY], T)   # l'inverse : à quel moment du clip le réglage passe par T
def smooth(K, t):   # Hermite cubique : K = [(t, valeurs…)], vitesse nulle aux deux bouts
    t = max(K[0][0], min(K[-1][0], t)); i = max(q for q in range(len(K) - 1) if t >= K[q][0]); a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = (t - a[0]) / h; o = []
    for j in range(1, len(a)):
        m = lambda q: 0. if q in (0, len(K) - 1) else (K[q + 1][j] - K[q - 1][j]) / (K[q + 1][0] - K[q - 1][0])
        o.append((2*u**3 - 3*u*u + 1) * a[j] + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * b[j] + (u**3 - u*u) * h * m(i + 1))
    return o
# ── plan nouveau n° 1, « open » (0-4 s) : le quartier nord, éclairé de face par le couchant ; on longe les tours, puis on recule jusqu'à voir toute l'île ──
OPEN = [(-.8, 7.7, 5.8, 2.2, 5.6, -.6, 3.3, 24), (0, 6.5, 6.6, 2.35, 4.9, -.4, 3.3, 24), (1.0, 4.3, 7.9, 2.75, 3.9, -.2, 3.3, 24), (2.0, 1.9, 9.6, 3.6, 2.5, 0, 3.1, 24), (2.8, -.3, 14.5, 6.2, 1.0, 0, 2.7, 25), (3.5, -1.8, 19.8, 9.0, .2, 0, 2.0, 26), (4.5, -2.8, 23.0, 10.4, 0, 0, 1.6, 26)]
# ── plan nouveau n° 2, « designs » (6-8,3 s) : les 14 vrais modèles sortent un à un de l'île nue ; la caméra arrive exactement sur celle du plan « system » ──
_f = lambda t: (t, *flow.cam(t)[0], *flow.cam(t)[1], flow.cam(t)[2])
DES = [(6.0, 0, -11.6, 1.75, 0, 0, 3.5, 20), (6.45, 0, -12.6, 2.2, 0, 0, 3.1, 20), (7.7, .1, -13.0, 2.6, 0, 0, 3.2, 20)]
ORDER = [2, 3, 1, 4, 0, 5, 9, 10, 8, 11, 7, 12, 6, 13]   # du centre vers les bords, les bas puis les tours
POP = lambda k: 6.10 + .104 * ORDER.index(k)   # sortie du modèle n° k (0-13) ; le dernier à 7,45 s
GONE = lambda k: 8.0 + .008 * k         # il se replie quand le câble se branche
SPIRE = (7.45, 7.95)
SPOT = {k: (s * (.92 + .84 * j), -6.35, 1) for k, (s, j) in enumerate([(-1, 2), (-1, 1), (-1, 0), (1, 0), (1, 1), (1, 2)])}   # 6 immeubles bas devant…
SPOT.update({6 + k: (s * (1.0 + .92 * j), -4.6 + .16 * j, 1) for k, (s, j) in enumerate([(-1, 3), (-1, 2), (-1, 1), (-1, 0), (1, 0), (1, 1), (1, 2), (1, 3)])})   # …8 tours derrière
def cam(name, t):   # œil, visée, focale
    if name == 'open': v = smooth(OPEN, t)
    elif t >= flow.B or t >= 8.25: return flow.cam(t)
    else:
        a, b = smooth(DES, min(t, 7.7)), _f(t)[1:]; a = [x + y for x, y in zip(a, (0.,) * 7)]; k = sm((t - 7.45) / .80); v = [lerp(x, y, k) for x, y in zip(a, b)]
    return tuple(v[:3]), tuple(v[3:6]), v[6]
def project(p, name, t):
    e, a, f = cam(name, t); d = [x - y for x, y in zip(a, e)]; n = math.sqrt(sum(x * x for x in d)); d = [x / n for x in d]; r = [d[1], -d[0], 0]; n = math.hypot(r[0], r[1]); r = [x / n for x in r]
    u = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]]; v = [x - y for x, y in zip(p, e)]; X, Y, Z = [sum(x * y for x, y in zip(v, w)) for w in (r, u, d)]; return 540 + X / Z * f / 36 * 1920, 960 - Y / Z * f / 36 * 1920, Z
