"""Le minutage du clip : la valeur de chaque réglage et la caméra à l'instant t. Partagé par le tournage de l'interface, le calcul des images, le montage et le son.
Si film/valeurs_*.json existe, les valeurs réellement obtenues à la souris dans Blender remplacent les valeurs prévues : l'image est calculée avec ce qu'on voit à l'écran."""
import json, os, glob, numpy as np
FPS, DUR = 30, 25.; N = round(FPS * DUR); HERE = os.path.dirname(os.path.abspath(__file__))
def ease(u): u = min(max(u, 0.), 1.); return u * u * u * (u * (6 * u - 15) + 10)
def soft(u): u = min(max(u, 0.), 1.); return u * u * (3 - 2 * u)
def K(t, *P, f=soft):
    """valeur à l'instant t entre des paliers (t0, v0), (t1, v1)…"""
    if t <= P[0][0]: return P[0][1]
    for (a, u), (b, v) in zip(P, P[1:]):
        if t <= b: return u + (v - u) * f((t - a) / max(b - a, 1e-6))
    return P[-1][1]
# les neuf curseurs (et la courbe) : nom, étape à l'écran, début, fin du geste
STEP = dict(cup=(1, 5.40, 6.15), curl=(2, 6.35, 7.05), petals=(3, 7.55, 8.70), angle=(4, 8.95, 10.35), grow=(5, 11.25, 12.55), trans=(6, 14.85, 16.30), core=(7, 17.25, 18.45), dust=(8, 19.05, 20.15), bloom=(9, 20.75, 22.45))
PULLS = ((3.95, 4.42), (4.48, 4.80), (4.86, 5.16)); LINK = (13.85, 14.40)
A_ = dict(cup=.8, curl=.5, trans=.88, core=11., dust=260, angle=137.508)   # valeurs d'arrivée ; après tournage, celles que la souris a vraiment données
def params(t):
    r = 1. - soft((t - 2.5) / .1)
    v = dict(bloom=K(t, (.25, .20), (1.75, .66), (2.55, .66), (3.3, .5), (20.75, .5), (22.45, 1.), (23.55, 1.), (25., .20)),
      core=K(t, (2.5, A_['core']), (2.85, 0.), (17.25, 0.), (18.45, A_['core'])), trans=K(t, (2.6, A_['trans']), (3., 0.), (14.85, 0.), (16.30, A_['trans'])), link=int(t < 3. or t >= LINK[1]),
      grow=K(t, (2.85, 1.), (3.2, 0.), (11.25, 0.), (12.55, 1.)), petals=round(K(t, (3., 34.), (3.55, 1.), (7.55, 1.), (8.70, 34.), f=lambda u: min(max(u, 0), 1))), angle=K(t, (3.6, A_['angle']), (3.61, 120.), (8.95, 120.), (10.35, A_['angle'])),
      cup=K(t, (3.4, A_['cup']), (3.65, 0.), (5.40, 0.), (6.15, A_['cup'])), curl=K(t, (3.4, A_['curl']), (3.65, 0.), (6.35, 0.), (7.05, A_['curl'])), outline=K(t, (3.4, 3.), (3.7, 0.)) if t < 3.8 else sum(soft((t - a) / (b - a)) for a, b in PULLS),
      dust=round(K(t, (2.45, A_['dust']), (2.75, 0), (19.05, 0), (20.15, A_['dust']))), sink=K(t, (2.75, 0.), (3.2, 1.), f=lambda u: min(max(u, 0), 1) ** 2) if t < 10.9 else 0., mech=int(t < 3.2 or t >= 10.9), grid=K(t, (3.45, 0.), (3.8, 1.), (7.45, 1.), (7.75, 0.)), rake=K(t, (3.3, 0.), (3.8, 1.), (7.4, 1.), (8.3, 0.)), studio=K(t, (3.4, 1.), (3.8, .9), (7.3, .9), (8.2, .66), (13.6, .66), (15.2, 1.), (16.7, 1.), (17.25, .13), (18.5, .13), (19.7, 1.)))
    if round(t * FPS) in LIVE: v.update(LIVE[round(t * FPS)])
    return v
def need(t):
    """part de l'image vraiment visible au montage : 0 = la fenêtre de Blender couvre tout, 0.55 = seulement le haut, 1 = tout (marge de 4 images)"""
    m = 4 / FPS; return 0. if 11.06 + m < t < 12.55 - m else .55 if 3.95 + m < t < 7.22 - m or 12.55 - m <= t < 16.72 - m else 1.
LIVE = {}
for _f in sorted(glob.glob(os.path.join(HERE, 'film', 'valeurs_*.json'))):
    for _k, _v in json.load(open(_f)).items(): LIVE.setdefault(int(_k), {}).update(_v)
for _k in STEP:   # plan filmé une image sur deux : la valeur de l'image manquante est entre ses deux voisines
    _q = sorted(f for f in LIVE if _k in LIVE[f])
    for _a, _b in zip(_q, _q[1:]):
        for _f in range(_a + 1, _b) if _b - _a < 4 else (): LIVE.setdefault(_f, {})[_k] = LIVE[_a][_k] + (LIVE[_b][_k] - LIVE[_a][_k]) * (_f - _a) / (_b - _a)
for _k in A_:
    _e = [v[_k] for f, v in sorted(LIVE.items()) if _k in v and f >= round(STEP[_k][2] * FPS)]
    if _e: A_[_k] = _e[-1]
#        t     él.  az.   dist  tx    ty    tz    up
CAM = [(0.00, 24., -90., 6.10, .00, .00, -.10, .012), (1.30, 26., -89., 6.00, .00, .00, -.08, .012), (2.50, 29., -88., 5.80, .00, .02, -.05, .030), (3.85, 60., -90., 5.10, .00, .50, .14, .225), (5.30, 57., -87., 4.95, .00, .52, .16, .225), (6.30, 31., -50., 4.60, .00, .50, .22, .225),
       (7.25, 27., -42., 4.50, .00, .46, .22, .215), (8.75, 60., -78., 6.80, .00, .00, .10, .150), (10.4, 56., -90., 6.40, .00, .00, .10, .150), (11.4, 44., -92., 6.10, .00, .00, .06, .180), (12.7, 33., -93., 5.80, .00, .00, .02, .195), (13.7, 32., -94., 6.60, .00, .00, .00, .215), (16.3, 36., -99., 6.20, .00, .00, .02, .215),
       (17.4, 37., -99., 5.70, .00, .00, .02, .135), (18.7, 34., -95., 5.60, .00, .00, .00, .135), (20.5, 11., -80., 9.70, .00, .00, -1.05, .060), (22.4, 34., -84., 6.00, .00, .00, .00, .120), (23.6, 37., -87., 5.15, .00, .00, .04, .090), (25.0, 24., -90., 6.10, .00, .00, -.10, .012)]
def camera(t):
    """courbe C1 qui passe par toutes les étapes, sans dépasser (pchip écrit à la main : le Python de Blender n'a que numpy)"""
    A = np.array(CAM); T, Y = A[:, 0], A[:, 1:]; h = np.diff(T)[:, None]; d = np.diff(Y, axis=0) / h; m = np.zeros_like(Y); w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; ok = d[:-1] * d[1:] > 0
    with np.errstate(divide='ignore', invalid='ignore'): m[1:-1] = np.where(ok, (w1 + w2) / (w1 / d[:-1] + w2 / d[1:]), 0.)
    k = min(max(np.searchsorted(T, t) - 1, 0), len(T) - 2); H = h[k, 0]; u = min(max((t - T[k]) / H, 0.), 1.); y = (2 * u**3 - 3 * u**2 + 1) * Y[k] + (u**3 - 2 * u**2 + u) * H * m[k] + (3 * u**2 - 2 * u**3) * Y[k + 1] + (u**3 - u**2) * H * m[k + 1]
    el, az, dist, tx, ty, tz, up = map(float, y); return dict(tgt=(tx, ty, tz), el=el, az=az, dist=dist, up=up, lens=42, fstop=K(t, (0., 2.4), (2.5, 2.4), (3.4, 5.6), (7.3, 5.6), (13., 3.2), (17., 2.2)), focus=dist - K(t, (0., .45), (3., .1), (7., .1), (9., .4)))
