# Le minutage du clip, partagé par le montage (edit.py) et le son (music.py). 120 bpm : une noire = 0,5 s, tous les raccords tombent sur un temps.
FPS, DUR = 30, 27.0
SEG = dict(hook=(0, 3.5), claude=(3.5, 7.0), build=(7.0, 10.0), nodes=(10.0, 16.0), life=(16.0, 17.5), wave=(17.5, 20.0), reveal=(20.0, 22.0), finale=(22.0, 27.0))
# temps du clip -> temps du plan filmé (les gestes tombent sur les temps)
MAP = dict(hook=[(0, .30), (.6, 1.2), (3.5, 4.1)],
           claude=[(3.5, 4.07), (7.0, 0)],     # l'accroche à l'envers, au-dessus du prompt (voir src)
           build=[(7.0, 0), (7.25, .35), (7.6, .75), (8.75, 2.0), (10.0, 3.45)],
           nodes=[(10.0, .25), (10.75, 1.0), (11.5, 1.85), (12.5, 2.95), (13.0, 3.12), (13.25, 3.4), (14.25, 4.4), (14.75, 4.95), (15.5, 5.75), (16.0, 6.17)],
           life=[(16.0, .32), (17.5, 1.95)], wave=[(17.5, 0), (20.0, 2.5)], reveal=[(20.0, 0), (22.0, 2.0)], finale=[(22.0, 1.0), (24.9, 4.9), (27.0, 7.0)])
def seg(t): return next((k for k, (a, b) in SEG.items() if a <= t < b), 'finale')
def herm(t, a, p, u, b, q, v):   # de (a, p) à (b, q), vitesses u et v aux bouts : aucun à-coup
    h = b - a; k = (t - a) / h; return (2*k**3 - 3*k*k + 1) * p + (k**3 - 2*k*k + k) * h * u + (3*k*k - 2*k**3) * q + (k**3 - k*k) * h * v
def src(name, t):
    K = MAP[name]; t = max(K[0][0], min(K[-1][0], t))
    if name == 'hook' and t < .9: return herm(t, 0, .30, 1.7, .9, 1.5, 1.0)
    if name == 'claude':   # l'accroche à l'envers, sur ses propres images : une par une, puis de deux en deux quand la ville rentre dans le sol
        k = round((t - K[0][0]) * FPS); i = 104 - k if k <= 64 else 40 - 2 * (k - 64); return src('hook', i / FPS) if i >= 0 else max(0, .30 + i / FPS / 2)
    if name == 'finale' and t < 24.9: return herm(t, 22.0, 1.0, 1.0, 24.9, 4.9, 1.0)   # repart à la vitesse de `reveal`, accélère vers la cascade, ralentit sur le canal
    for (a, p), (b, q) in zip(K, K[1:]):
        if a <= t <= b: return p + (q - p) * (t - a) / (b - a)
def clip_times(name):   # les instants à calculer pour que chaque image du clip soit une vraie image : ni saut ni doublon
    a, b = SEG[name]; T = [src(name, a + k / FPS) for k in range(round((b - a) * FPS))]; return ([j / FPS for j in range(9)] if name == 'hook' else []) + T
def when(name, T):   # l'inverse : à quel moment du clip le plan passe-t-il par T ?
    if name in ('hook', 'finale'):
        a, b = SEG[name]
        if not src(name, a) <= T <= src(name, b): return None
        for _ in range(40): m = (a + b) / 2; a, b = (m, b) if src(name, m) < T else (a, m)
        return a
    for (a, p), (b, q) in zip(MAP[name], MAP[name][1:]):
        if min(p, q) <= T <= max(p, q) and p != q: return a + (b - a) * (T - p) / (q - p)
