"""Le plan du clip « This AI does EXACTLY what you say. » : consignes, course de Pixel, caméra, transformations.
Aucun Blender ici : seulement des nombres. scene.py (Blender) et overlay.html (textes, contours) lisent le même plan.
  python plan.py   → écrit plan.json (tout ce que l'habillage et le son doivent savoir, image par image)
Repère : x = sens de la course, z = haut, mètres. Caméra : azimut 0 = devant Pixel, il fait un tour complet pendant le clip."""
import json, math, os
import numpy as np
from scipy.interpolate import PchipInterpolator

FPS, DUR, UNDO = 30, 24.0, 22.0
NF3D = int(UNDO * FPS)  # images calculées en 3D ; ensuite le film se rembobine
W, H = 1080, 1920
# (consigne, début de frappe, fin, départ du trait de lumière, impact)
PROMPTS = [("Make the dog bigger.", -0.9, 0.22, 0.36, 0.66), ("Make it easier.", 3.05, 3.5, 3.6, 3.86), ("Make it beautiful.", 6.55, 7.05, 7.17, 7.45),
           ("Remove the bugs.", 10.85, 11.3, 11.4, 11.66), ("Make it realistic.", 13.55, 14.05, 14.15, 14.42), ("Make it impossible to lose.", 17.7, 18.3, 18.4, 18.66), ("Undo everything.", 21.2, 21.6, 21.7, 22.0)]

clamp = lambda v, a=0.0, b=1.0: min(b, max(a, v))
def sm(v): v = np.clip(v, 0, 1); return v * v * (3 - 2 * v)
def ramp(t, a, b): return float(sm((t - a) / (b - a)))
lerp = lambda a, b, u: a + (b - a) * u
def back(u):  # arrivée élastique 0 → 1
    u = np.asarray(u, float); return np.where(u <= 0, 0, 1 - np.exp(-6.5 * u) * np.cos(11 * u))
def pulse(t, t0, d): return math.exp(-(t - t0) / d) if t >= t0 else 0.0

# ── la course ──
def speed(t):
    v = 5.5 + 3.2 * ramp(t, 0.8, 1.6) * (1 - ramp(t, 3.8, 4.4)); return v * (1 - ramp(t, 14.2, 14.85))
_TT = np.linspace(0, DUR, 24001); _X = np.concatenate([[0], np.cumsum([speed(t) for t in _TT[:-1]]) * (_TT[1] - _TT[0])])
def xat(t): return float(np.interp(t, _TT, _X))
STEPS = [(0.74, 1.8), (1.12, 3.3), (1.52, 6.0)]
SHRINK = 4.08
def scale(t):
    s = 1.0
    for t0, v in STEPS: s = lerp(s, v, float(back((t - t0) / 0.42)))
    return lerp(s, 1.0, float(back((t - SHRINK) / 0.4)))
_G = np.concatenate([[0], np.cumsum([speed(t) / scale(t) ** 0.8 for t in _TT[:-1]]) * (_TT[1] - _TT[0])])
def gait(t): return float(np.interp(t, _TT, _G)) * 2.9  # phase de foulée (radians)

JUMP = (-0.26, 0.40)  # à l'image 0, Pixel est déjà au-dessus de la 1re haie
def jump(t):
    u = (t - JUMP[0]) / (JUMP[1] - JUMP[0]); return 3.6 * u * (1 - u) if 0 < u < 1 else 0.0

# ── les obstacles ── type, x, y, taille ; 'crush' = bousculé par Pixel géant ; 'easy' = supprimé par « easier »
rng = np.random.default_rng(7)
OBST = [dict(k='hurdle', x=0.75, y=0.0, h=0.55, mode='keep')]
x = 6.3
for i in range(23):
    k = ['cube', 'cube', 'spikes', 'cube', 'ball'][i % 5]
    for y in ([-0.85, 0.05, 0.95] if k == 'cube' else [0.0]):
        OBST.append(dict(k=k, x=x + rng.uniform(-.12, .12), y=y, h=rng.uniform(.55, .85), mode='crush'))
        if k == 'cube' and rng.random() < .5: OBST.append(dict(k='cube', x=x, y=y, z=.8, h=.6, mode='crush'))
    x += 1.12
EASY0 = 37.5
for i in range(10):
    OBST.append(dict(k=['wall', 'spikes', 'hammer', 'hurdle', 'ball', 'wall', 'hammer', 'spikes', 'hurdle', 'wall'][i], x=EASY0 + i * 3.9, y=[0, 0, 0, 0, .4, .55, 0, 0, 0, -.5][i], h=1.0, mode='easy', pop=4.72 + i * 0.165))
EASYEND = 4.72 + 10 * 0.165
def crush_state(o, t):
    """trajectoire d'un bloc après le choc (balistique, calculée)"""
    if 'hit' not in o:
        tt = 9.0
        for q in np.arange(0.7, 4.0, 1 / 120):
            if xat(q) + 0.52 * scale(q) > o['x'] - .3 and scale(q) > 1.5: tt = q; break
        r = np.random.default_rng(int(o['x'] * 977 + o['y'] * 131 + o.get('z', 0) * 17) % 99991)
        sgn = 1 if r.random() < .72 else -1  # la plupart partent loin de la caméra : la tête de Pixel reste visible
        o['hit'] = tt; o['v'] = [r.uniform(6, 11.5), sgn * r.uniform(2.6, 7), r.uniform(2.5, 6.5)]; o['w'] = r.uniform(-9, 9, 3)
    u = max(0, t - o['hit']); z0 = o.get('z', 0) + o['h'] * .4; v = o['v']
    if u == 0: return [o['x'], o['y'], z0], [0, 0, 0]
    tl = (v[2] + math.sqrt(v[2] ** 2 + 2 * 15 * (z0 - .3))) / 15; a = min(u, tl); b = max(0, u - tl); sl = (1 - math.exp(-3 * b)) / 3
    z = z0 + v[2] * a - 7.5 * a * a + (1.1 * abs(math.sin(b * 7)) * math.exp(-3 * b))
    return [o['x'] + v[0] * (a + sl * .6), o['y'] + v[1] * (a + sl * .6), max(.3, z)], [w * (a + sl * .6) for w in o['w']]

# ── la vague de beauté ──
WAVE0 = 7.45; WX = xat(WAVE0)
def R(t):
    u = max(0, t - WAVE0); return 0.0 if u == 0 else 7 * u + 13 * u * u + 26 * u ** 4
_RT = np.linspace(0, 6, 3001); _RV = 7 * _RT + 13 * _RT ** 2 + 26 * _RT ** 4
def tpass(d): return WAVE0 + np.interp(d, _RV, _RT)  # quand la vague atteint une distance
LAG1, LAG2 = 0.30, 0.62  # fil de fer → volumes → matières
def light(t): return ramp(t, 8.55, 9.9)

# ── les papillons ── (relatifs à Pixel ; le dernier se pose sur sa truffe)
NB = 15
BUGS = []
r2 = np.random.default_rng(21)
for i in range(NB):
    a = r2.uniform(0, 6.28); BUGS.append(dict(a=a, r=r2.uniform(.7, 1.45), z=r2.uniform(.75, 2.35), w=r2.uniform(.5, .95) * r2.choice([-1, 1]), ph=r2.uniform(0, 6.28), c=i % 5, s=r2.uniform(.9, 1.3), born=8.9 + i * .07, pop=12.02 + (i % 14) * .078))
BUGS[-1].update(pop=13.32, born=8.8, s=1.1)
def bug(i, t):
    b = BUGS[i]; X = xat(t); a = b['a'] + b['w'] * t * 1.5
    p = np.array([X + .35 + math.cos(a) * b['r'] * 1.05, math.sin(a) * b['r'], b['z'] + .16 * math.sin(3.1 * t + b['ph'])])
    if i == NB - 1:
        n = np.array(nose(t)); land = ramp(t, 10.1, 10.9); p = p * (1 - land) + (n + np.array([.03, 0, .075])) * land
        flap = lerp(math.sin(26 * t + b['ph']), .35 + .5 * math.sin(4 * t), land)
    else: flap = math.sin(24 * t + b['ph'])
    k = float(back((t - b['born']) / .5)); return p, .25 + .95 * (flap * .5 + .5), a + (1.57 if b['w'] > 0 else -1.57), k * b['s'], b['born'] < t < b['pop']

# ── Pixel : position, posture ──
def body(t):
    s, g, run = scale(t), gait(t), 1 - ramp(t, 14.2, 14.85); air = 1 if jump(t) > 0 else 0
    bob = .075 * abs(math.sin(g)) * run * (1 - air) ; pit = (.10 * math.sin(g * 1 + .6) * run) if not air else -.22 * math.cos(math.pi * (t - JUMP[0]) / (JUMP[1] - JUMP[0]))
    sq = 0
    for t0, _ in STEPS + [(SHRINK, 1)]: sq += .16 * pulse(t, t0, .12) * math.cos((t - t0) * 30)
    return dict(x=xat(t), z=jump(t) + bob * s, s=s, g=g, run=run, air=air, pitch=-pit, squash=sq)
def nose(t):
    b = body(t); return [b['x'] + .60 * b['s'], 0, b['z'] + .735 * b['s']]
def face(t):
    for a, e in [(20.0, 'o'), (14.42, 'o'), (13.32, 'sad'), (12.0, 'worry'), (10.9, 'cross'), (8.6, 'love'), (7.5, 'big'), (5.9, 'flat'), (4.72, 'o'), (3.9, 'big'), (2.1, 'happy'), (0.7, 'big')]:
        if t >= a: return e
    return 'o'

# ── « realistic » : squelette → muscles → pelage, puis la sieste ──
SW1, SW2, SW3 = (14.72, 15.25), (15.32, 15.78), (15.8, 16.35)
def sweep(t, s): return lerp(-.95, 1.0, ramp(t, *s)) if t < s[1] else 9.0
def lie(t): return ramp(t, 16.65, 17.6)
def lift(t): return ramp(t, 19.95, 20.3) * (1 - ramp(t, 21.0, 21.55))  # il relève la tête dans la boîte
def eyes(t):
    o = 1 - ramp(t, 17.3, 17.65); o = max(o, ramp(t, 19.85, 20.0) * (1 - ramp(t, 21.2, 21.5)))
    for b in (16.45, 20.62): o *= 1 - math.exp(-((t - b) / .05) ** 2)
    return o

# ── la boîte de verre ──
BOX = dict(x0=-.98, x1=1.08, y=.72, h=1.22)
PANES = [18.68, 18.9, 19.12, 19.34, 19.62]
def pane(i, t): return float(sm(np.clip((t - PANES[i]) / .24, 0, 1)) ** 1.6)

# ── la caméra ── t, azimut, élévation, distance, hauteur visée, avance visée, angle vertical
KEYS = np.array([
    [-.5, -38, 8, 4.5, .98, .16, 46], [.0, -38, 8, 4.4, 1.0, .16, 46], [.66, -35, 6, 4.8, .90, .16, 46], [1.05, -33, 5, 6.2, 1.5, .25, 47], [1.45, -31, 4, 11.4, 3.4, .5, 49], [1.95, -29, 3.5, 14.6, 4.1, .8, 50], [2.7, -27, 3.5, 15.2, 4.2, .9, 50], [3.5, -26, 4, 15.2, 4.1, .9, 50],
    [4.7, -167, 22, 9.0, .75, 1.6, 50], [6.3, -170, 20, 8.6, .75, 1.7, 50], [7.4, -170, 13, 7.0, .95, 1.4, 52], [8.8, -171, 7.5, 7.2, 1.55, 1.0, 56], [10.1, -172, 6.5, 7.2, 1.65, 1.0, 56],
    [11.5, -212, 7, 5.4, 1.25, .5, 50], [13.2, -285, 7, 4.3, .95, .25, 46], [14.6, -318, 7, 3.9, .60, .10, 42], [16.3, -323, 8, 3.5, .54, .12, 42], [17.6, -327, 12, 3.2, .32, .16, 42], [18.5, -328, 12, 3.4, .36, .14, 42],
    [19.7, -331, 14, 5.6, .60, .05, 44], [22.0, -337, 12, 5.1, .60, .05, 44]])
_K = PchipInterpolator(KEYS[:, 0], KEYS[:, 1:])
def cam(t):
    # lissage léger : moyenne sur ±0,25 s, pour qu'aucun arrêt ne se voie
    w = np.exp(-np.linspace(-1.6, 1.6, 9) ** 2); v = sum(a * _K(max(-.5, t + d)) for a, d in zip(w, np.linspace(-.28, .28, 9))) / w.sum()
    az, el, D, tz, ax, fov = v; az, el = math.radians(az), math.radians(el)
    T = np.array([xat(t) + ax, 0, tz + .35 * jump(t)]); P = T + D * np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)])
    sh = np.zeros(3)
    if .7 < t < 4:  # chaque pas du géant secoue l'image
        g = gait(t) / math.pi; sh += .10 * (scale(t) / 6) * math.exp(-(g % 1) * 5) * np.array([math.sin(t * 71), math.cos(t * 63), math.sin(t * 97)])
    for t0, a in [(SHRINK, .05), (WAVE0, .06), (PANES[4] + .24, .05)]: sh += a * pulse(t, t0, .1) * np.array([math.sin(t * 80), math.cos(t * 67), math.sin(t * 101)])
    P = P + sh; P[2] = max(P[2], .28); T = T + sh * .6
    f = T - P; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, f)
    return P, f, r, u, math.radians(fov)
SHIFT = -.045  # le sujet un peu au-dessus du centre : la consigne occupe le bas
def project(p, C):
    P, f, r, u, fov = C; q = np.atleast_2d(p) - P; d = q @ f; k = .5 / math.tan(fov / 2)
    y = .5 - (k * (q @ u) / np.maximum(d, .05)) + SHIFT; xx = .5 * W + k * (q @ r) / np.maximum(d, .05) * H
    return np.stack([xx, y * H, d], -1)
def boxpts(x0, x1, y0, y1, z0, z1): return np.array([[a, b, c] for c in (z0, z1) for a, b in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
OSIZE = dict(wall=(.32, 1.0, 1.25), hurdle=(.16, 1.3, .62), spikes=(.42, 1.25, .55), ball=(.6, .6, 1.2), hammer=(.45, 1.35, 1.9), cube=(.4, .4, .8))

def frame(t):
    C = cam(t); b = body(t); s = b['s']; F = dict(face=face(t))
    F['dog'] = project([[b['x'], 0, b['z'] + .55 * s]], C)[0].round(1).tolist()
    F['nose'] = project([nose(t)], C)[0].round(1).tolist()
    lz = lerp(1.12, .48, lie(t)) if t > 14.5 else 1.12
    F['dbox'] = project(boxpts(b['x'] - .62 * s, b['x'] + .66 * s, -.3 * s, .3 * s, b['z'], b['z'] + lz * s), C).round(1).tolist()
    F['s'] = round(s, 3)
    if 3.7 < t < 7:
        F['obs'] = [dict(p=project(boxpts(o['x'] - OSIZE[o['k']][0], o['x'] + OSIZE[o['k']][0], o['y'] - OSIZE[o['k']][1], o['y'] + OSIZE[o['k']][1], 0, OSIZE[o['k']][2]), C).round(1).tolist(), pop=o['pop']) for o in OBST if o['mode'] == 'easy']
    if 11.4 < t < 13.9:
        L = []
        for i in range(NB):
            p, fl, yaw, k, on = bug(i, min(t, BUGS[i]['pop'] - .001)); e = np.array([math.cos(yaw), math.sin(yaw), 0]); n = np.array([-e[1], e[0], 0]); q = []
            for sd in (1, -1):
                w = n * sd * math.cos(fl) + np.array([0, 0, math.sin(fl)]); q += [p + (w * .17 + e * .11) * k, p + (w * .13 - e * .10) * k]
            L.append(dict(p=project(q, C).round(1).tolist(), c=project([p], C)[0].round(1).tolist(), pop=BUGS[i]['pop'], col=BUGS[i]['c']))
        F['bugs'] = L
    if t > 18.6: F['glass'] = project(boxpts(b['x'] + BOX['x0'], b['x'] + BOX['x1'], -BOX['y'], BOX['y'], 0, BOX['h']), C).round(1).tolist()
    return F
if __name__ == '__main__':
    steps = []; g0 = 0
    for i in range(int(14.5 * 240)):
        t = i / 240; g = math.floor(gait(t) / math.pi)
        if g > g0: steps.append([round(t, 3), round(scale(t), 2)]); g0 = g
    for o in OBST:
        if o['mode'] == 'crush': crush_state(o, 0)
    out = dict(FPS=FPS, DUR=DUR, UNDO=UNDO, PROMPTS=PROMPTS, STEPS=STEPS, SHRINK=SHRINK, JUMP=JUMP, WAVE0=WAVE0, EASYEND=EASYEND, SW=[SW1, SW2, SW3], PANES=PANES,
               pops=[o['pop'] for o in OBST if o['mode'] == 'easy'], bugpops=[b['pop'] for b in BUGS], hits=sorted(round(o['hit'], 3) for o in OBST if o['mode'] == 'crush' and o['hit'] < 5), feet=steps, frames=[frame(i / FPS) for i in range(NF3D)])
    json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plan.json'), 'w'), separators=(',', ':'))
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plan.data.js'), 'w').write('window.PLAN=' + json.dumps(out, separators=(',', ':')) + ';')
    print('x', [round(xat(t), 1) for t in (.7, 3.8, 4.7, 7.45, 14.3, 15)], 'pas', len(steps), 'chocs', out['hits'][:3], len(out['hits']))
