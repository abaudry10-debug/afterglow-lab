# Les mesures du vrai rendu, pour la page et le son : à chaque palier, le bruit de l'image (écart à l'image finale,
# dans les couleurs affichées), en tout et par objet ; les vrais compteurs du rendu (rayons, temps) ; les vrais trajets
# dessinés dans le clip (l'échantillon n° 0 des pixels de rays/paths.json, choisis par rays/pick.py : celui qui fait
# l'image à 1 rayon par pixel).
#   python3 rays/measure.py   (après sh rays/render.sh et python3 rays/pick.py)   → rays/data.json
import json, os, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILM = os.path.join(ROOT, 'film', 'rays')
W, H, EXPO = 540, 960, float(os.environ.get('EXPO', 0.75))
TRACER = os.path.join(FILM, 'tracer')

spp = [int(x) for x in open(os.path.join(FILM, 'spp.txt')).read().split()]
stats = {}
for line in open(os.path.join(FILM, 'f32', 'stats.tsv')).read().splitlines()[1:]:
    s, wall, cpu, rays, bad = line.split('\t')
    stats[int(s)] = (float(wall), float(cpu), int(rays), int(bad))
M = spp[-1]

def load(n):
    return np.fromfile(os.path.join(FILM, 'f32', 's%05d.f32' % n), np.float32).reshape(H, W, 3).astype(np.float64)

def show(x):  # comme « tracer tm » : exposition, courbe filmique ACES (Narkowicz), sRGB — sans le tramage
    x = EXPO * x
    a = np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
    return np.where(a <= 0.0031308, 12.92 * a, 1.055 * np.power(a, 1 / 2.4) - 0.055)

ref = show(load(M))
raw = np.fromfile(os.path.join(FILM, 'aov.bin'), np.uint8)
obj = raw[:W * H].reshape(H, W)
# les zones : le chien, la boule de verre, la boule de chrome, le sol (et ses reflets), le ciel
ZONES = {'pixel': (obj >= 16) & (obj != 255), 'glass': obj == 1, 'chrome': obj == 2, 'floor': obj == 0, 'sky': obj == 255}
# l'endroit où poser l'étiquette d'une zone : le centre de ses pixels (en coordonnées 1080×1920)
anchor = {}
for k, m in ZONES.items():
    ys, xs = np.nonzero(m)
    anchor[k] = [round(2 * float(xs.mean()), 1), round(2 * float(ys.mean()), 1), int(m.sum())]

# le bruit à N : écart quadratique moyen à l'image finale. Les échantillons s'ajoutent (l'image à N fait partie de la finale) :
# l'écart mesuré vaut σ²(1/N − 1/M) ; on le corrige pour avoir le vrai bruit σ²/N. Au-delà de M/2 la correction devient trop
# grande (l'écart mesuré tend vers 0) : on prolonge la pente mesurée entre M/16 et M/2.
# Par zone, aussi le 95e centile de l'écart d'un pixel (ce que l'œil voit : quelques points isolés ne comptent pas).
noise, zn, zp = [], {k: [] for k in ZONES}, {k: [] for k in ZONES}
for n in spp:
    if n >= M: noise.append(None); [zn[z].append(None) or zp[z].append(None) for z in ZONES]; continue
    k = 1 / (1 - n / M)
    d2 = ((show(load(n)) - ref) ** 2).mean(axis=2)
    noise.append(float(np.sqrt(d2.mean() * k)))
    for z, m in ZONES.items():
        zn[z].append(float(np.sqrt(d2[m].mean() * k)))
        zp[z].append(float(np.percentile(np.sqrt(d2[m] * k), 95)))
    if n in (1, 10, 100, 1000): print(f'  {n:5d} éch. : bruit {noise[-1]:.4f}', file=sys.stderr)
def extend(v):
    x = np.array(spp, float); ok = (x >= M / 16) & (x <= M / 2)
    a, b = np.polyfit(np.log(x[ok]), np.log(np.array(v, float)[ok]), 1)
    return [round(float(v[i]), 6) if x[i] <= M / 2 else round(float(np.exp(b) * x[i] ** a), 6) for i in range(len(v))], a
noise, slope = extend(noise)
print(f'  pente du bruit entre {M // 16} et {M // 2} : N^{slope:.3f} (1/√N = N^-0.5)', file=sys.stderr)
for z in ZONES: zn[z] = extend(zn[z])[0]; zp[z] = extend(zp[z])[0]

out = {
    'W': W, 'H': H, 'expo': EXPO,
    'spp': spp,
    'wall': [round(stats[n][0], 3) for n in spp],
    'cpu': [round(stats[n][1], 3) for n in spp],
    'rays': [stats[n][2] for n in spp],
    'noise': noise,
    'zones': {z: {'noise': zn[z], 'p95': zp[z], 'anchor': anchor[z]} for z in ZONES},
}

# les trajets : la caméra, le soleil, et les sommets de l'échantillon n° 0 de quelques pixels
def path(x, y, s=0):
    return json.loads(subprocess.run([TRACER, 'path', str(W), str(H), str(x), str(y), str(s)], capture_output=True, text=True, check=True).stdout)

pick = json.load(open(os.path.join(ROOT, 'rays', 'paths.json')))
paths = [path(x, y) for x, y in pick]
if paths:
    out['cam'] = paths[0]['cam']; out['sun'] = paths[0]['sun']
    out['paths'] = [{'x': p['x'], 'y': p['y'], 'L': p['L'], 'v': [[round(c, 5) for c in q['p']] + [q['ev'], q['obj']] for q in p['v']]} for p in paths]
json.dump(out, open(os.path.join(ROOT, 'rays', 'data.json'), 'w'), separators=(',', ':'))
print(f'→ rays/data.json : {len(spp)} paliers, bruit {noise[0]:.4f} → {noise[-1]:.5f}, {len(paths)} trajets', file=sys.stderr)
