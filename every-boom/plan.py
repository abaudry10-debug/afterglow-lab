"""Tout le minutage et les caméras du clip (numpy seul) : lu par la 3D, le montage et le son."""
import math
import numpy as np
FPS, W, H = 30, 1080, 1920
BEAT = .5                                     # 120 battements par minute
# instants des explosions : une par seconde, puis une toutes les 1,5 s, puis le grand final au ralenti
B = [.5 + i for i in range(10)] + [11.0, 12.5, 14.0, 15.5, 17.0, 19.5]
CUT = 18.5                                    # le noir, puis la dernière scène
DUR = 26.0; NF = round(DUR * FPS)
NAMES = ['PIXELS', '+ COLOR', '+ MORE PIXELS', '+ PIXEL ART', '+ 16-BIT', '+ 3D', '+ LIGHT', '+ TEXTURES', '+ REAL ROCK', '+ REAL SMOKE', '+ REAL PHYSICS', '+ DEBRIS', '+ SHOCK WAVE', '+ REFLECTIONS', '+ NIGHTFALL', 'SLOW MOTION']
NV = len(NAMES)
clamp = lambda x, a=0., b=1.: min(max(x, a), b)
sm = lambda x: clamp(x) ** 2 * (3 - 2 * clamp(x))
lerp = lambda a, b, t: a + (b - a) * t


def ver(t):
    """version affichée et temps depuis son explosion"""
    k = sum(t >= b - 1e-6 for b in B); return max(k, 1), t - B[max(k, 1) - 1]


# ── caméras : objectif à décentrement (verticales droites), y vers le fond, z en haut ──
CAM = dict(pos=(0., -11., 1.25), f=1484., cx=540., cy=1130.)
CAMF = dict(pos=(0., -34., .85), f=1560., cx=540., cy=1175.)
def proj(p, c=CAM):
    d = p[1] - c['pos'][1]; return c['cx'] + (p[0] - c['pos'][0]) / d * c['f'], c['cy'] - (p[2] - c['pos'][2]) / d * c['f'], c['f'] / d
EXP = (.25, 0., 0.)                           # le centre de l'explosion
BAR = (.25, -.9, 0.)                          # le baril qui tombe, un peu devant
BTN = (-1.28, -5.1, 0.)                       # le gros bouton rouge sous Pixel
BTNF = (-.80, -28.6, 0.)                      # le même bouton dans la dernière scène
BTN_H = .34


def hop(t):
    """le saut de Pixel : hauteur, tangage, en l'air ?, enfoncement du bouton. Il retombe pile sur chaque explosion"""
    nx = [b for b in B if b > t + 1e-6]; pv = [b for b in B if b <= t + 1e-6]; T = .62; b1 = nx[0] if nx else 1e9; b0 = pv[-1] if pv else -9
    u = 1 - (b1 - t) / T
    if u > 0: h = 1.02 * 4 * u * (1 - u); return dict(z=h, u=u, air=1., pitch=.42 * (.5 - u), press=0., sq=0.)
    s = t - b0; q = math.exp(-s * 7) * math.cos(s * 24); return dict(z=0., u=0., air=0., pitch=.05 * q, press=clamp(1.15 - max(0, s - .10) * 5.) if s < 3 else 0., sq=.16 * math.exp(-s * 9) * math.cos(s * 20))


def barrel(t):
    """le baril suivant tombe du ciel : hauteur au-dessus du sol, None s'il n'y en a pas encore"""
    nx = [b for b in B[:-1] if b > t + 1e-6]
    if not nx: return None
    s = nx[0] - t                             # temps restant avant l'explosion
    if nx[0] == B[0]: return 0.
    land = .20; fall = .40
    if s > land + fall: return None
    if s > land: q = (s - land) / fall; return 9.5 * (1 - (1 - q) ** 2)
    q = 1 - s / land; return .16 * 4 * q * (1 - q) * (1 if q < 1 else 0)


def dogf(t):
    """dernière scène : Pixel saute sur le bouton, ne se retourne pas, les lunettes tombent, il s'avance vers nous"""
    b = B[-1]; s = t - b; Y0 = BTNF[1]; go = 1.55
    if s < 0: h = hop(t); return dict(h=h, x=BTNF[0], y=Y0, z=BTN_H, yaw=-math.pi / 2 + .22, walk=None, glass=None, look=0.)
    h = dict(z=0., u=0., air=0., pitch=.05 * math.exp(-s * 5) * math.cos(s * 14), press=1., sq=.16 * math.exp(-s * 7) * math.cos(s * 16)); gl = None
    if s > .62: q = clamp((s - .62) / .5); gl = (1 - q ** 2) * .95 + (.05 * math.exp(-(s - 1.12) * 9) * abs(math.cos((s - 1.12) * 15)) if s > 1.12 else 0)
    u = clamp((s - go) / .55); x, y, z = BTNF[0], Y0 - .62 * u, BTN_H * (1 - u) + .30 * 4 * u * (1 - u) * (1 if u < 1 else 0) if s > go else BTN_H
    if 0 < u < 1: h['air'], h['u'] = .6, .2 + .6 * u; h['pitch'] = .25 * (.5 - u)
    w = max(0., s - go - .55); d = .62 * w - .25 * (1 - math.exp(-w * 2.5)) ; ph = d * 7.4
    return dict(h=h, x=x + .17 * d, y=y - d, z=z if u < 1 else 0., yaw=-math.pi / 2 + .22 - .10 * sm(w), walk=ph if w > 0 else None, glass=gl, look=0.)


def rate(s):
    """vitesse du temps après la dernière explosion : presque réelle pendant l'éclair, puis ralenti"""
    return lerp(1., .30, sm((s - .12) / .55))
def simt(s):
    """temps écoulé dans l'explosion s secondes après le bouton"""
    n = max(1, int(s * 240)); return sum(rate((i + .5) * s / n) for i in range(n)) * s / n
HERO = (566, 764)                              # images où Pixel bouge dans la dernière scène (avant : immobile ; après : gros pixels)
POPS = [1.0, 2.0, 3.0, 4.0]                    # explosions secondaires de la fin, calées sur la musique
