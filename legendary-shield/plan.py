"""Le plan du clip « The Legendary Shield » : coups, étapes, caméra, marteau, bouclier. Tout le minutage est ici.
120 battements par minute : chaque coup tombe sur un temps. Même repère que l'épée : l'enclume est à l'origine, x vers la droite, y vers le fond, z vers le haut (mètres).
Les outils de calcul viennent du plan de l'épée, sans y toucher."""
import importlib.util as _iu, math, os, sys
import numpy as np
EPEE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'legendary-sword')
_s = _iu.spec_from_file_location('plan_epee', os.path.join(EPEE, 'plan.py')); E = _iu.module_from_spec(_s); _s.loader.exec_module(E)
if EPEE not in sys.path: sys.path.append(EPEE)  # kit, geom, forge, sword, pixel : la salle, les matières et le marteau de l'épée, tels quels
clamp, sm, ramp, lerp, rot, tr, sc, pchip, between = E.clamp, E.sm, E.ramp, E.lerp, E.rot, E.tr, E.sc, E.pchip, E.between
DUR, FPS = 23.0, 30
OFF, CYC = 2.5, 22.                 # tous les instants de ce fichier sont à l'heure du bouclier : instant du clip moins OFF. CYC : période des balancements

# ── le déroulé ── neuf niveaux : quatre en pixels (pixels.py), une 3D toute simple, puis les quatre étapes riches ; chaque coup de marteau apporte le niveau suivant (UP) ou une pièce de plus (MORE)
START, END = -OFF, DUR - OFF
UP = [-2.0, -1.0, 0.0, 1.5, 3.0, 5.5, 9.0, 13.0]  # le coup k fait passer du niveau k + 1 au suivant
MORE = [4.0, 6.5, 7.5, 10.0, 12.0]
HITS = sorted(UP + MORE)
NAMES = ['THE BASE', 'COLOR', 'MORE PIXELS', 'PIXEL ART', '3D', 'THE CRAFT', 'THE DETAIL', 'THE POWER', 'LEGENDARY']
N, FLAT = len(NAMES), 4             # niveaux ; les FLAT premiers se dessinent sans Blender
GAIN = {4.0: '+ ENGRAVINGS', 6.5: '+ MOLTEN GOLD', 7.5: '+ GOLDEN MANE', 10.0: '+ RUNES', 12.0: '+ LIVING LIGHT'}
RIM, RIV, ENG, GOLD, MANE, GEMS, SHARDS, LIGHT = 3.10, 3.72, 4.0, 6.5, 7.5, 9.18, 9.30, 12.0  # les pièces qui arrivent dans chaque étape
WAVE = .45
BURST = 14.0                        # la lumière revient : la forme légendaire
SWORD0, SWORD = 14.55, 15.0         # l'épée de la vidéo précédente tombe et se loge dans le bouclier
CUT0, CUT1, CUT2, CUT3 = 18.25, 18.75, 20.0, 20.5  # la comparaison : la ligne arrive au milieu, attend, puis rend les pixels gris ; CUT3 = la première image
LET0, LSTEP = 10.0, .125            # les quatorze lettres
def level(t):
    """niveau affiché (1 à 9), secondes depuis le coup qui l'a apporté"""
    if t >= CUT3: return 1, t - CUT3
    k = sum(t >= h for h in UP); return k + 1, t - UP[k - 1] if k else 9.
def since(t): k = [h for h in HITS if t >= h]; return t - k[-1] if k else t + 9.
HOLD, BACK = 2 / 30, .24            # à l'impact, le monde se fige deux images, puis rattrape son retard en douceur
def warp(t):
    s = since(t)
    if t < HITS[0] or s >= BACK: return t
    return t - s + (0. if s < HOLD else BACK * ramp(s, HOLD, BACK) * .35 + BACK * (s - HOLD) / (BACK - HOLD) * .65)
SPANS = {5: (UP[3], UP[4] + WAVE), 6: (UP[4], UP[5] + WAVE), 7: (UP[5], UP[6] + WAVE), 8: (UP[6], UP[7] + WAVE), 9: (UP[7], CUT3)}  # ce que Blender calcule
def frames(L): a, b = SPANS[L]; return [i for i in range(round(a * FPS), round(b * FPS) + 1)]

# ── le bouclier ── toujours au même endroit, debout au-dessus de l'enclume ; il oscille à peine, et résonne à chaque coup
AZ, CZ = .98, 1.865
def shield(t):
    w = TAU_ * t / CYC; big = ramp(t, 14.6, 15.8) * (1 - ramp(t, 17.6, 18.4)); yaw = .055 * math.sin(5 * w) + .17 * big * math.sin((t - 14.6) * TAU_ / 3.3); pit = .020 * math.sin(3 * w + 1); z = .010 * math.sin(4 * w); x = r = 0.
    for h in HITS:
        s = t - h
        if 0 <= s < 2: a = (1.0 if h in UP else .62) * (1.35 if h == UP[-1] else 1.); x -= a * .030 * math.exp(-s * 5) * math.sin(min(s * 16, 1e9)); r -= a * .050 * math.exp(-s * 4.2) * math.sin(s * 15); yaw += a * .085 * math.exp(-s * 3.8) * math.sin(s * 12.5)
    s = t - SWORD
    if 0 <= s < 2: z -= .055 * math.exp(-s * 5) * math.sin(s * 15); pit += .035 * math.exp(-s * 4) * math.sin(s * 13)
    return tr(x, 0, CZ + z) @ rot('z', yaw) @ rot('y', r) @ rot('x', pit)
TAU_ = 2 * math.pi
# ── le marteau ── il frappe la jante à droite, comme un gong ; le bout du manche sert de pivot
C = np.array([.566, -.035, CZ + .33]); HX = .80; TILT = math.radians(62)
def hammer(t):
    nx = [h for h in HITS if h > t] or [99.]; d = nx[0] - t; s = since(t); hv = .235 + .020 * math.sin(t * TAU_ * 7 / CYC); th = hv * (1 - math.exp(-s * 8)); back = ramp(-d, -.46, -.17); th = lerp(th, .56, back)
    if d < .17: th = .56 * (1 - (1 - d / .17) ** 2.2)
    out = ramp(t, HITS[-1] + .15, HITS[-1] + .75) * (1 - ramp(t, 21.1, 21.7)); th += .75 * out  # après le dernier coup, il quitte l'image
    return tr(*C) @ rot('y', TILT) @ tr(HX, 0, .0) @ rot('y', th) @ tr(-HX, 0, .0)

# ── la caméra ── elle ne bouge jamais : on compare les versions directement. Seul l'impact la fait trembler
FOV = math.radians(42); CAM, AIM = np.array([0., -4.48, 1.42]), np.array([0., 0., 1.735])
def shake(t):
    s = since(t); a = (.005 + .0014 * max(1, level(t)[0] - 4)) * math.exp(-s * 8) * (1 if s < 5 else 0); q = t - SWORD
    if 0 <= q < 1: a = max(a, .014 * math.exp(-q * 8))
    return a * math.sin(t * 91), a * math.sin(t * 77 + 1)
def camera(t): a, b = shake(t); return CAM + [a, 0, b], AIM + [a * .5, 0, b * .5], 0.
def project(p, W=1080, H=1920):
    """points du monde → pixels (caméra immobile)"""
    f = AIM - CAM; f = f / np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); q = np.atleast_2d(p) - CAM; z = q @ f; k = H / 2 / math.tan(FOV / 2); return W / 2 + q @ r / z * k, H / 2 - q @ u / z * k, z
