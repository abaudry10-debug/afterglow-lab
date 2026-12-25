# La mise en scène de la version « cinéma » (24 s, 120 bpm : douze mesures, la boucle tombe juste), partagée par le rendu (shots5.py), le montage (edit5.py) et le son.
# Une seule grande prise de 0 à 16 s (ville, démontage, 14 modèles, copies, lumières), deux plans de détail, puis une dernière prise qui remonte de sous l'île et arrive
# exactement sur la première image, à la même vitesse : la boucle n'est ni une coupe ni un plongeon.
import math, bisect
import numpy as np
FPS, DUR = 30, 24.0
sm = lambda x: (lambda q: q * q * (3 - 2 * q))(max(0., min(1., x))); ramp = lambda t, a, b: sm((t - a) / (b - a)); lerp = lambda a, b, k: a + (b - a) * k
SEG = dict(take=(0, 16.0), roofs=(16.0, 18.5), crown=(18.5, 20.5), rise=(20.5, 24.0)); seg = lambda t: next((k for k, (a, b) in SEG.items() if a <= t < b), 'rise')
class Spline:   # cubique à accélération continue (C2) : la caméra ne donne jamais d'à-coup
    def __init__(s, K, v0=0., v1=0.):
        s.x = np.array([k[0] for k in K], float); s.y = np.array([k[1:] for k in K], float); n = len(K); h = np.diff(s.x); A = np.zeros((n, n)); B = np.zeros_like(s.y); A[0, 0] = A[-1, -1] = 1; B[0], B[-1] = v0, v1
        for i in range(1, n - 1): A[i, i - 1:i + 2] = 1 / h[i - 1], 2 / h[i - 1] + 2 / h[i], 1 / h[i]; B[i] = 3 * ((s.y[i] - s.y[i - 1]) / h[i - 1] ** 2 + (s.y[i + 1] - s.y[i]) / h[i] ** 2)
        s.m = np.linalg.solve(A, B)
    def __call__(s, t):
        t = max(s.x[0], min(s.x[-1], t)); i = min(len(s.x) - 2, max(0, bisect.bisect_right(s.x.tolist(), t) - 1)); h = s.x[i + 1] - s.x[i]; u = (t - s.x[i]) / h
        return (2*u**3 - 3*u*u + 1) * s.y[i] + (u**3 - 2*u*u + u) * h * s.m[i] + (3*u*u - 2*u**3) * s.y[i + 1] + (u**3 - u*u) * h * s.m[i + 1]
# (temps, œil x y z, visée x y z, focale) ; la dernière prise (20,5 à 24 s) est écrite en temps négatif : -3,5 à 0
TAKE = Spline([(-3.6, 5.5, -21.0, -5.3, 0, -6.6, -1.5, 20), (-2.4, 4.0, -20.2, -2.9, 0, -5.8, .6, 20), (-1.2, 2.6, -19.1, .8, 0, -3.0, 3.2, 20), (0, 1.5, -17.8, 3.2, 0, 0, 4.8, 20), (2.5, -.55, -15.0, 3.75, 0, 0, 5.3, 20), (5.0, -2.5, -12.7, 3.35, 0, 0, 5.1, 20),
               (7.0, -1.7, -12.5, 2.5, 0, -.4, 3.3, 20), (9.0, .7, -12.8, 3.2, 0, 0, 3.3, 20), (10.8, 1.7, -13.2, 6.3, 0, 1.0, 3.2, 20), (12.6, 1.2, -12.7, 9.5, 0, 3.4, 3.4, 20), (14.4, 0, -11.1, 11.7, 0, 7.0, 3.8, 20.5), (16.2, -1.2, -8.8, 12.7, 0, 11.5, 4.0, 21)])
ROOFS = Spline([(15.8, 5.9, 6.95, 2.42, 4.75, -.38, 3.35, 24), (17.2, 4.45, 7.8, 2.72, 3.95, -.2, 3.3, 24), (18.7, 2.95, 8.9, 3.15, 3.0, -.05, 3.25, 24)], *[np.array([(-1.04, .66, .25, -.6, .11, -.03, 0)])] * 2)
CROWN = Spline([(18.3, 6.3, -3.3, 7.2, .1, 2.6, 8.8, 21), (19.5, 5.0, -4.9, 8.4, .05, 2.6, 9.4, 21), (20.7, 3.4, -6.2, 9.6, 0, 2.6, 10.0, 21)], *[np.array([(-1.2, -1.2, 1.0, -.04, 0, .5, 0)])] * 2)
def cam(t):
    v = ROOFS(t) if 16.0 <= t < 18.5 else CROWN(t) if 18.5 <= t < 20.5 else TAKE(t - DUR if t >= 20.5 else t)
    return tuple(v[:3]), tuple(v[3:6]), float(v[6])
def project(p, t):   # où tombe un point du monde sur l'image (1080 x 1920)
    e, a, f = cam(t); d = np.subtract(a, e); d = d / np.linalg.norm(d); r = np.array([d[1], -d[0], 0]); r /= np.linalg.norm(r); u = np.cross(r, d); v = np.subtract(p, e); X, Y, Z = v @ r, v @ u, v @ d; return 540 + X / Z * f / 36 * 1920, 960 - Y / Z * f / 36 * 1920, Z
# ── les réglages de la scène ──
FOLD = (5.0, 5.75)                         # la ville rentre dans le sol (la tour centrale reste : elle n'est pas l'un des 14 modèles)
RISE = [2, 3, 1, 4, 0, 5, 9, 10, 8, 11, 7, 12, 6, 13]   # ordre d'apparition des 14 modèles : du centre vers les bords, les bas puis les tours
POP = lambda k: 5.95 + .11 * RISE.index(k)   # le dernier à 7,4 s ; ils restent seuls jusqu'à 9,6 s
FIRST = 8                                  # le premier modèle copié, seul pendant une seconde (« Tower 09 », 112 copies)
ORDER = [FIRST, 2, 5, 0, 4, 1, 3, 11, 6, 13, 7, 12, 10, 9]   # puis les autres, les bas d'abord, les tours ensuite : la ville monte
def COPY(k): i = ORDER.index(k); return (9.6, 10.7) if i == 0 else (10.32 + .20 * (i - 1), 11.35 + .20 * (i - 1))   # quand les copies du modèle k sortent du sol ; la dernière vague finit à 13,75 s
GONE = 12.4                                # les originaux sortent du champ par le bas ; ils se replient ensuite
def progress(k, t): return 1 - ramp(t, *FOLD) if t < 7 else lerp(0, 1, max(0., min(1., (t - COPY(k)[0]) / (COPY(k)[1] - COPY(k)[0])))) if t < 16 else 1.
def pop(u): u = max(0., min(1., u)); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2 if u > 0 else 0.
def params(t):
    night = 1 - ramp(t, 5.0, 5.7) + ramp(t, 13.4, 15.4) if t < 16 else 1.; dusk = ramp(t, 5.1, 6.4) * (1 - ramp(t, 12.9, 14.9)) if t < 16 else 0.
    return dict(progress=[progress(k, t) for k in range(14)], sun=1 - .62 * dusk, power=.05 + 1.05 * night, show=ramp(t, 5.7, 6.6) * (1 - ramp(t, 12.2, 13.4)) if t < 16 else 0., exposure=.42 + .05 * dusk if t < 16 else .5 if t < 18.5 else .4 if t < 20.5 else .42, models=[pop((t - POP(k)) / .34) * (1 - ramp(t, 12.9, 13.3)) if t < 16 else 0. for k in range(14)], time=t if t < 20.5 else t - DUR)
if __name__ == '__main__':   # vitesse à l'écran d'un point posé au milieu du sujet, en % de la largeur par seconde
    P = dict(take=[(0, 0, 5), (3, -4, 3), (-3, -4, 3)], roofs=[(3, 3, 3)], crown=[(0, 0, 10)], rise=[(0, -8, 1), (3, -8, 0)])
    for i in range(0, 48): t = i / 2; q = [np.hypot(*np.subtract(project(p, min(t + .1, DUR - .01))[:2], project(p, max(0, t - .1))[:2])) / (min(t + .1, DUR - .01) - max(0, t - .1)) / 10.8 for p in P[seg(t)]]; print(f'{t:5.1f} {seg(t):6s}', *(f'{x:5.1f}' for x in q))
