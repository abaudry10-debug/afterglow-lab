# Quelques valeurs de ../v2/world.py et ../city.py, sans Blender, pour accrocher le graphisme aux vrais objets.
import math
SKYLINE = [(0, 1.0), (.24, .92), (.36, .62), (.52, .33), (.75, .20), (1, .11)]; HMAX = 7.6
AZ, EL = math.radians(97), math.radians(5.2); SUN = (math.cos(AZ) * math.cos(EL), math.sin(AZ) * math.cos(EL), math.sin(EL))
def curve(r):   # interpolation monotone, proche de celle de Blender
    r = max(0., min(1., r)); K = SKYLINE; i = max(q for q in range(len(K) - 1) if r >= K[q][0]); d = [(K[q + 1][1] - K[q][1]) / (K[q + 1][0] - K[q][0]) for q in range(len(K) - 1)]; m = [0] + [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])] + [d[-1]]
    (x0, y0), (x1, y1) = K[i], K[i + 1]; h = x1 - x0; u = (r - x0) / h; return (2*u**3 - 3*u*u + 1) * y0 + (u**3 - 2*u*u + u) * h * m[i] + (3*u*u - 2*u**3) * y1 + (u**3 - u*u) * h * m[i + 1]
def island(i, rise):   # centre et taille de l'île n° i (1 à 8) quand le réglage « Rise » vaut rise : même formule que le nœud « Islands »
    fr = lambda x: x - math.floor(x); dep = 49 + 10.5 * i; u = max(0, min(1, (rise - i) / 1.6)); up = u * u * (3 - 2 * u)
    return ((i % 2) * 2 - 1) * dep * (.15 + .21 * fr(i * .38 + .4)), 15 + 10.5 * i, -1.5 + dep * fr(i * .618) * .17 - (1 - up) * 32, .34 + .42 * fr(i * .73 + .42)
