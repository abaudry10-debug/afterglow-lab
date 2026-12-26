# Le minutage, les 20 versions et la caméra. Lu par l'animation, le rendu, et (exporté en plan.data.js) par le montage et le son.
import numpy as np, json, os
DUR, FPS, NV, NB = 28.0, 30, 20, 19
NAMES = ['BIG PIXELS', 'COLOR', 'PIXEL ART', 'A JUNGLE', '3D', 'LIGHT', 'TEETH', 'MUSCLES', 'SKIN', 'REAL PLANTS', 'MUD', 'FEATHERS?', 'NO FEATHERS', 'SUNSET', 'GIANT TREES', 'NIGHT', 'RAIN', 'WET SKIN', 'LIGHTNING', 'SLOW MOTION']
T = [0.5 + k for k in range(NB)]                       # les pas : le pas n° k fait apparaître la version k
DARK, LASTSTEP, ROAR, FL2, FL3, LINE1, LINE2, LUNGE, BLACK, END, WAVE = 19.5, 20.5, 22.5, 23.5, 25.0, 24.5, 25.25, 26.0, 26.9, 27.4, 0.36
clamp = lambda v, a=0., b=1.: np.minimum(b, np.maximum(a, v))
def sm(v): v = clamp(v); return v * v * (3 - 2 * v)
lerp = lambda a, b, u: a + (b - a) * u
def h1(n): s = np.sin(np.asarray(n, float) * 127.1 + 11.7) * 43758.5453; return s - np.floor(s)
def n1(x): i = np.floor(x); f = x - i; u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1
def key(K):
    """courbe lisse passant par les points (t, valeur…)"""
    K = np.asarray(K, float); x = K[:, 0]; Y = K[:, 1:]; n = len(x); m = np.zeros_like(Y); d = np.diff(Y, axis=0) / np.diff(x)[:, None]
    for i in range(1, n - 1):
        a, b = d[i - 1], d[i]; h0, h = x[i] - x[i - 1], x[i + 1] - x[i]; w1, w2 = 2 * h + h0, h + 2 * h0; ok = a * b > 0; m[i] = np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
    def f(t):
        t = min(max(t, x[0]), x[-1]); i = min(max(int(np.searchsorted(x, t, 'right')) - 1, 0), n - 2); h = x[i + 1] - x[i]; u = (t - x[i]) / h; u2, u3 = u * u, u * u * u; r = (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1]; return r if len(r) > 1 else float(r[0])
    return f
def ver(t):
    """(version dehors, version dedans, avancée de l'onde)"""
    if t >= END - 1e-6: return 1, 1, 1.0
    if t >= DARK - 1e-6: return 20, 20, 1.0
    n = sum(t >= x - 1e-6 for x in T)
    if n <= 1: return 1, 1, 1.0
    u = (t - T[n - 1]) / WAVE; return (n - 1, n, u) if u < 1 - 1e-6 else (n, n, 1.0)
def need(i):
    a, b, u = ver(i / FPS); return [a, b] if u < 1 else [b]
rate = lambda t: 1.0 if t < ROAR - .05 else lerp(1, .20, sm((t - ROAR + .05) / .25))
_TT = np.r_[0, np.cumsum([rate(i / 240) / 240 for i in range(int(DUR * 240))])]
def sim(t): return float(np.interp(t * 240, np.arange(len(_TT)), _TT))      # le temps de la pluie et des éclats (ralenti à la fin)
# ── la caméra : version (continue), tour (°, 0 = de profil, 90 = de face), hauteur, distance, champ vertical (°), visée devant la hanche, visée haut ──
V0 = 2.2                                                # vitesse de marche (m/s) : un pas par seconde
_c = key([[0, 0, 2.6, 27, 41, .35, 4.1], [4.4, 3, 2.5, 26, 41, .45, 4.0], [6, 9, 2.4, 21, 41, 1.3, 3.5], [8, 18, 2.2, 16.6, 41.5, 2.35, 3.1], [9.5, 27, 1.9, 14.7, 42, 2.5, 3.0], [11, 36, 1.5, 13.6, 43, 2.6, 2.95], [13, 45, 1.35, 12.6, 44, 2.65, 2.9], [15, 40, 1.2, 13.2, 47, 2.6, 3.3], [17, 50, 1.05, 12.0, 47, 2.75, 3.1], [19, 60, .95, 11.0, 48, 2.8, 3.05], [20, 64, .9, 10.7, 48, 2.8, 3.0]])
def cam_walk(t, X):
    s = clamp(t + .5, 0, 20.); az, z, D, fv, dx, tz = _c(s); a = np.radians(az); k = np.floor(s); q = s - k; sh = (.004 + .030 * sm((s - 4) / 14)) * np.exp(-q * 6) if s > 1 else 0
    j = lambda m: sh * n1(t * 15 + m * 31); tgt = np.array([X + dx, 0, tz]); pos = np.array([X + dx + D * np.sin(a), -D * np.cos(a), z]); return pos + np.array([j(5), j(6), j(7)]) * .8, tgt + np.array([j(0), j(1), 2.2 * j(2)]), np.radians(fv)
def export():
    d = dict(DUR=DUR, FPS=FPS, NV=NV, NB=NB, NAMES=NAMES, T=T, DARK=DARK, LASTSTEP=LASTSTEP, ROAR=ROAR, FL2=FL2, FL3=FL3, LINE1=LINE1, LINE2=LINE2, LUNGE=LUNGE, BLACK=BLACK, END=END, WAVE=WAVE); return d
