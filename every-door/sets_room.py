"""La chambre : trajectoire de Pixel, caméra tenue à la main, écran. Numpy seulement (lu par sets.py et compose.py)."""
import math
import numpy as np
import plan as P
sm, ramp, lerp = P.sm, P.ramp, P.lerp
# repère local : on entre en x = 0, le téléviseur est contre le mur du fond ; mètres réels, un shiba fait 0,45 m
XS, ZS, SW, SH = 4.08, .70, .66, .495  # écran : position, centre, largeur, hauteur
FYR, DS = .60, .50
_rx = P.PchipInterpolator([18.9, 19.3, 21.15, 21.4, 22.95, 23.10, 23.28, 23.5, 24.2], [.35, .85, 2.72, 2.80, 2.86, 3.05, 4.05, 4.7, 5.5])
LEAP0, LEAP1 = 22.98, 23.30
def rdog(t):
    x = float(_rx(t)); v = float(_rx(t + .04) - _rx(t - .04)) / .08; run = min(1, max(0, v) / 1.5) * .55; u = (t - LEAP0) / (LEAP1 - LEAP0); air = 1 if 0 < u else 0; u = min(max(u, 0), 1); z = .40 * u + .22 * u * (1 - u) if air else .02 * abs(math.sin(x * 9)) * run; crouch = .035 * ramp(t, 22.75, 22.95) * (1 - ramp(t, 22.97, 23.02))
    return dict(x=x, y=.10 * math.sin(x * 1.6) * (1 - ramp(x, 2, 2.8)), z=z - crouch, g=x * 9.5, run=run, air=air, u=u * .6, pitch=-.30 * math.sin(math.pi * u) if air else 0., yaw=.16 * math.cos(x * 1.6) * (1 - ramp(x, 2, 2.8)))
def rlook(t):  # il regarde l'écran, penche la tête
    return (.42 * ramp(t, 21.45, 21.7) * (1 - ramp(t, 22.05, 22.3)) - .34 * ramp(t, 22.15, 22.4) * (1 - ramp(t, 22.6, 22.8)), .10 * ramp(t, 21.3, 21.6))
_cx = P.PchipInterpolator([18.9, 19.5, 21.3, 22.7, 23.25, 23.75, 24.0], [-.95, -.55, 1.12, 1.50, 2.35, 3.52, XS - SH / 2 / FYR])
def roomq(t):
    w = ramp(t, 22.9, 23.8); h = 1 - w; y = .16 * h * (1 + .3 * math.sin(t * .9)); z = lerp(.80 + .012 * math.sin(t * 7.3) + .008 * math.sin(t * 12.1), ZS, w); tx = np.array([lerp(3.3, XS, w), lerp(.02, 0, w), lerp(.60, ZS, w)]); p = np.array([float(_cx(t)), y, z]); d = tx - p; sh = h * .006
    if w >= .999: d = np.array([1., 0, 0])
    return dict(p=p, yaw=math.atan2(d[1], d[0]) + sh * math.sin(t * 5.1), pitch=math.atan2(d[2], math.hypot(d[0], d[1])) + sh * math.sin(t * 6.7 + 1), roll=h * .012 * math.sin(t * 2.2), f=1 / FYR)
def screen_quad(t):  # coins de l'écran à l'image : haut gauche, haut droite, bas droite, bas gauche
    return np.stack(P.project(roomq(t), [[XS, sy * SW / 2, ZS + sz * SH / 2] for sy, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1))])[:2], 1)
