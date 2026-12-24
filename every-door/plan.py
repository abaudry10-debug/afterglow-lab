"""Le plan du clip « Every door makes the game more real. » : course, caméra, portes, foulée. Des nombres seulement.
raster.py (mondes 0 à 4), sets.py (mondes 5 à 11, Blender), compose.py (assemblage, textes) et clip/sound.mjs lisent ce plan.
Repère : x = sens de la course, y = gauche, z = haut, mètres. Chaque monde k commence à la porte k (x local = 0)."""
import json, math, os
import numpy as np
from scipy.interpolate import PchipInterpolator
FPS, DUR = 30, 24.0
NF = int(FPS * DUR)
# CROSS[k] = instant où Pixel franchit la porte k (120 BPM : toujours sur un temps) ; T[k] = la caméra, un peu après ; le monde 11 est la chambre
C_ = [None, .5, 2.0, 4.0, 6.0, 8.0, 10.0, 11.5, 13.0, 14.5, 16.0]
LEN = [9.0, 9.5, 12.0, 12.5, 12.5, 13.0, 12.0, 12.5, 12.5, 13.0, 27.0]  # longueur de chaque monde
NAMES = ['', '+ COLOR', '+ DETAIL', '+ 3D', '+ SUNSHINE', '+ RAIN', '+ SNOW', '+ REFLECTIONS', '+ DEEP SEA', '+ LIGHT', '+ CLOUDS', 'REAL LIFE']
DW, DH = 2.0, 3.1  # ouverture des portes
clamp = lambda v, a=0.0, b=1.0: min(b, max(a, v))
def sm(v): v = np.clip(v, 0, 1); return v * v * (3 - 2 * v)
def ramp(t, a, b): return float(sm((t - a) / (b - a)))
lerp = lambda a, b, u: a + (b - a) * u
def back(u): u = np.asarray(u, float); return np.where(u <= 0, 0, 1 - np.exp(-6.5 * u) * np.cos(9 * u))

X = np.concatenate([[0], np.cumsum(LEN)]); X = X - X[1]  # X[k] = porte k ; la porte 1 est en x = 0
GIANT = X[11]  # la porte géante (fermée)
LEAD = 3.05
_t = [-1.0, -.5] + C_[1:11] + [17.0, 18.2, 18.95, 19.6]
_x = [-12.3, -9.2] + [X[k] - LEAD for k in range(1, 11)] + [X[10] + 5.4, GIANT - 5.1, GIANT - 4.5, GIANT - 1.2]
_cam = PchipInterpolator(_t, _x); _q = np.linspace(-1, 19.6, 20601); _qx = _cam(_q)
T = [None] + [round(float(np.interp(X[k] - .35, _qx, _q)), 3) for k in range(1, 11)] + [19.5]
def camx(t): return float(_cam(t))
def world(t):
    k = 0
    while k < 11 and t >= T[k + 1]: k += 1
    return k
# ── les portes : la porte k s'ouvre un peu après l'entrée dans le monde k-1 ──
def topen(k): return -0.12 if k == 1 else T[k - 1] + (.30 if T[k] - T[k - 1] > 1.6 else .16)
def door(k, t):  # ouverture 0 → 1
    return float(np.clip(back((t - topen(k)) / .55), 0, 1.06))
# ── Pixel ──
STOP = 18.2; PUSH = 18.62
def dogx(t):
    x = camx(t) + LEAD
    if t > 17.2:
        g = GIANT - .62; a = ramp(t, 17.0, STOP); x = lerp(x, g, a) if t < STOP else g
        if t > PUSH: x = g + .35 * ramp(t, PUSH, PUSH + .5) + 3.4 * max(0, t - 19.0) ** 1.3
    return x
_TT = np.linspace(-1, 20, 2101); _D = np.array([dogx(t) for t in _TT])
def speed(t): return float((np.interp(t + .05, _TT, _D) - np.interp(t - .05, _TT, _D)) / .1)
_G = np.concatenate([[0], np.cumsum(np.maximum(np.diff(_D), 0) * (1.0 + 0 * _TT[1:]))]); 
def tcross(k): return float(np.interp(X[k], _D, _TT))  # Pixel franchit la porte k
CROSS = {k: tcross(k) for k in range(1, 11)}
def body(t):
    v = speed(t); run = clamp(v / 5.0); g = float(np.interp(t, _TT, _G)) * 2.35; z = .075 * abs(math.sin(g + .5)) * run; pitch = .10 * math.sin(g * 1.0 + .2) * run; air = 0; u = 0
    for k, c in CROSS.items():  # il bondit à travers chaque porte
        a = .27; u_ = (t - c + a) / (2 * a)
        if 0 < u_ < 1: air = 1; u = u_; z = 2.1 * u * (1 - u) + .02; pitch = -.42 * math.cos(math.pi * u)
    return dict(x=dogx(t), y=.16 * math.sin(t * 1.7) * (1 - ramp(t, 17, 18)), z=z, g=g, run=run, air=air, u=u, pitch=pitch, v=v)
# ── la caméra ──
FY = .84  # tan(demi-angle vertical)
def cam(t):
    x = camx(t); w = ramp(t, 16.9, 18.4)
    y = .10 * math.sin(t * 1.3 + .4); z = 1.36 + .035 * math.sin(t * 9.4); z = lerp(z, .95, w)
    pitch = math.radians(-4.0) + .006 * math.sin(t * 5.1) + w * math.radians(13); yaw = .018 * math.sin(t * 1.9); roll = .014 * math.sin(t * 2.3 + 1)
    return dict(p=np.array([x, y, z]), pitch=pitch, yaw=yaw, roll=roll, f=1 / FY)
def basis(c):
    cp, sp, cy, sy = math.cos(c['pitch']), math.sin(c['pitch']), math.cos(c['yaw']), math.sin(c['yaw'])
    f = np.array([cp * cy, cp * sy, sp]); r = np.array([sy, -cy, 0.]); u = np.cross(r, f); cr, sr = math.cos(c['roll']), math.sin(c['roll']); return f, r * cr + u * sr, u * cr - r * sr
def project(c, p):  # → pixels dans 1080 × 1920
    f, r, u = basis(c); d = np.asarray(p, float) - c['p']; z = d @ f; return 540 + 960 * c['f'] * (d @ r) / z, 960 - 960 * c['f'] * (d @ u) / z, z
if __name__ == '__main__':
    h = os.path.dirname(os.path.abspath(__file__)); json.dump(dict(DUR=DUR, FPS=FPS, T=[0] + T[1:], OPEN=[0] + [topen(k) for k in range(1, 11)], CROSS=[0] + [CROSS[k] for k in range(1, 11)], STOP=STOP, PUSH=PUSH, NAMES=NAMES, G=[round(float(body(i / 60)['g']), 3) for i in range(int(19.5 * 60))]), open(h + '/plan.json', 'w'))
    for k in range(1, 11): print(k, 'x', X[k], 'T', T[k], 'Pixel', round(CROSS[k], 2), 'ouvre', round(topen(k), 2), 'v', round(speed(T[k]), 1))
    print([round(dogx(t) - camx(t), 2) for t in np.arange(16.5, 19.6, .2)], [round(GIANT - camx(t), 1) for t in np.arange(16.5, 19.6, .2)])
