# Le minutage du clip, partagé par le montage (edit.py) et le son (music.py). 120 bpm : une noire = 0,5 s, tous les raccords tombent sur un temps.
FPS, DUR = 30, 27.0
SEG = dict(hook=(0, 4.0), claude=(4.0, 7.0), build=(7.0, 10.0), nodes=(10.0, 16.0), life=(16.0, 17.5), wave=(17.5, 20.0), finale=(20.0, 27.0))
# temps du clip -> temps du plan filmé (les gestes tombent sur les temps)
MAP = dict(hook=[(0, 0), (4, 4)],
           claude=[(4.0, 4.0), (4.25, 3.85), (5.2, 2.5), (6.55, .10), (7.0, 0)],     # l'accroche à l'envers, au-dessus de Claude Code
           build=[(7.0, 0), (7.25, .35), (7.5, .75), (8.5, 2.0), (10.0, 3.57)],
           nodes=[(10.0, .25), (10.75, 1.0), (11.5, 1.85), (12.5, 2.95), (13.0, 3.12), (13.25, 3.4), (14.25, 4.4), (14.75, 4.95), (15.5, 5.75), (16.0, 6.17)],
           life=[(16.0, .32), (17.5, 1.95)], wave=[(17.5, 0), (20.0, 2.5)], finale=[(20.0, 0), (27.0, 7.0)])
def seg(t): return next((k for k, (a, b) in SEG.items() if a <= t < b), 'finale')
def src(name, t):
    K = MAP[name]; t = max(K[0][0], min(K[-1][0], t))
    for (a, p), (b, q) in zip(K, K[1:]):
        if a <= t <= b: return p + (q - p) * (t - a) / (b - a)
def when(name, T):   # l'inverse : à quel moment du clip le plan passe-t-il par T ?
    for (a, p), (b, q) in zip(MAP[name], MAP[name][1:]):
        if min(p, q) <= T <= max(p, q) and p != q: return a + (b - a) * (T - p) / (q - p)
