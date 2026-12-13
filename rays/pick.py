# Choisit les trajets dessinés dans le clip, parmi les vrais trajets de l'image à 1 rayon (l'échantillon n° 0 de chaque pixel).
# Rien n'est inventé : chaque trajet est celui que le moteur a suivi pour ce pixel ; on choisit seulement lesquels montrer,
# pour qu'ils se lisent à l'écran (des rebonds visibles, répartis sur l'image).
#   python3 rays/pick.py            → rays/paths.json (le rayon expliqué, puis la pluie), relu par rays/measure.py
#   python3 rays/pick.py --top 30   → les trajets qui rebondissent le plus visiblement et finissent au soleil (pour choisir HERO)
import json, math, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TR = os.path.join(ROOT, 'film', 'rays', 'tracer')
W, H, SW, SH = 540, 960, 1080, 1920
HERO = (105, 437)  # chromé → sol → verre → verre → soleil : choisi à l'œil parmi la liste de --top
N_RAIN, ESC = 30, 260  # trajets de la pluie ; longueur dessinée d'un rayon qui part dans le ciel (comme la page)

def run(*a): return subprocess.run([TR, *map(str, a)], capture_output=True, text=True, check=True).stdout
first = json.loads(run('path', W, H, *HERO, 0))
CAM, SUN = first['cam'], first['sun']
dot = lambda a, b: sum(p * q for p, q in zip(a, b))
def proj(p, isdir=False):
    q = p if isdir else [p[i] - CAM['pos'][i] for i in range(3)]
    z = dot(q, CAM['fwd'])
    if z <= 1e-6: return None
    return ((dot(q, CAM['right']) / (z * CAM['tanv'] * W / H) + 1) * SW / 2, (1 - dot(q, CAM['up']) / (z * CAM['tanv'])) * SH / 2)

def screen(P):  # mêmes règles que screenPath() dans index.html
    v, out = P['v'], []
    for i in range(1, len(v)):
        p, ev, obj, a = v[i]['p'], v[i]['ev'], v[i]['obj'], v[i - 1]
        if i > 1 and ev == 1 and a['obj'] == obj and a['p'][0] == p[0] and a['p'][2] == p[2]: continue  # le sol : touché puis reflété
        if ev == 4: s = proj(SUN, True)
        elif ev == 3:
            if not out: return out
            d = [p[k] - a['p'][k] for k in range(3)]
            b = proj([a['p'][k] + d[k] * 0.002 for k in range(3)])
            if not b: return out
            dx, dy = b[0] - out[-1][0], b[1] - out[-1][1]; n = math.hypot(dx, dy) or 1
            s = (out[-1][0] + dx / n * ESC, out[-1][1] + dy / n * ESC)
        elif ev == 6: break  # absorbé (roulette russe) : le trajet s'arrête là
        else: s = proj(p)
        if not s: return out
        out.append(s)
    return out

def turns(S):
    t = []
    for i in range(1, len(S) - 1):
        a = (S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); b = (S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1])
        na, nb = math.hypot(*a), math.hypot(*b)
        t.append(0 if na < 1 or nb < 1 else math.degrees(math.acos(max(-1, min(1, (a[0] * b[0] + a[1] * b[1]) / (na * nb))))))
    return t

sig = [l.split() for l in run('sig', W, H, 0, 0, W, H, 0).splitlines()]
if '--top' in sys.argv:
    res = []
    for x, y, _, s in sig:
        if not s.endswith('S*') or len(s) < 6: continue
        S = screen(json.loads(run('path', W, H, x, y, 0)))
        if len(S) < 3: continue
        seg = [math.hypot(S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1]) for i in range(len(S) - 1)]
        on = all(40 <= q[0] <= SW - 40 and 420 <= q[1] <= SH - 70 for q in S)
        res.append((min(seg) * sum(t > 25 for t in turns(S)) * (1 if on else 0.2), x, y, s, [(round(a), round(b)) for a, b in S]))
    for r in sorted(res, reverse=True)[:int(sys.argv[sys.argv.index('--top') + 1])]: print(*r)
    sys.exit()

# la pluie : des pixels répartis sur l'image dont le trajet a au moins un rebond visible
cand = []
for x, y, _, s in sig:
    x, y = int(x), int(y)
    if x % 6 or y % 6 or not (20 <= x < W - 20 and 270 <= y < 860) or s.count('h') + s.count('r') + s.count('t') < 2: continue
    S = screen(json.loads(run('path', W, H, x, y, 0)))
    if len(S) < 3 or not all(-200 <= q[0] <= SW + 200 and 300 <= q[1] <= SH + 100 for q in S): continue
    seg = [math.hypot(S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1]) for i in range(len(S) - 1)]
    if min(seg[:-1] or [99]) < 40: continue  # des rebonds trop serrés ne se lisent pas
    cand.append((x, y, S))
print(len(cand), 'candidats', file=sys.stderr)
hx, hy = HERO[0] * 2, HERO[1] * 2
pick = []
while len(pick) < N_RAIN and cand:  # le plus loin des pixels déjà pris (et du rayon expliqué) : une pluie qui couvre l'image
    best = max(cand, key=lambda c: min([math.hypot(c[0] * 2 - p[0] * 2, (c[1] - p[1]) * 2) for p in pick] + [math.hypot(c[0] * 2 - hx, c[1] * 2 - hy)]))
    pick.append(best); cand.remove(best)
out = [list(HERO)] + [[x, y] for x, y, _ in pick]
json.dump(out, open(os.path.join(ROOT, 'rays', 'paths.json'), 'w'))
print(f'→ rays/paths.json : le rayon {HERO} + {len(pick)} trajets', file=sys.stderr)
