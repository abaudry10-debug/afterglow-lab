# Le plan central de la version intégrée (« system ») : une seule prise de 6 à 17,5 s. La ville reste à l'écran et change parce que de vrais réglages changent.
# Ce fichier est partagé par le rendu (system.py), la capture des nœuds (film3.py), le montage (edit3.py) et le son (music3.py) : tout tombe donc sur la même image.
import math
FPS, A, B = 30, 6.0, 17.5
sm = lambda x: (lambda q: q * q * (3 - 2 * q))(max(0., min(1., x))); ramp = lambda t, a, b: sm((t - a) / (b - a)); lerp = lambda a, b, k: a + (b - a) * k
SPIRE, PLUG, DENS, SKY, ISL, SUN = (6.5, 7.5), 8.0, (9.0, 10.5), (11.0, 12.75), (13.25, 14.75), (15.25, 16.75)   # les gestes, en temps du clip (120 bpm : tout tombe sur un temps)
FEW = .19   # part des emplacements construits au branchement du câble
DUSK = .35   # lumière du chantier : entre le jour gris et le couchant, les façades restent lisibles
def params(t):   # les vrais réglages de Blender à l'instant t
    u = max(0., min(1., (t - SPIRE[0]) / (SPIRE[1] - SPIRE[0]))); pop = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2
    return dict(spire=max(.001, pop), plugged=t >= PLUG, grow=max(0., min(1., (t - PLUG) / 1.0)), density=lerp(FEW, 1., ramp(t, *DENS)), skyline=ramp(t, *SKY), islands=1 if t < ISL[0] else 1 + int(round(8 * ramp(t, *ISL))), rise=1.6 + max(0., (t - ISL[0]) * 10), sun=1 - (1 - DUSK) * ramp(t, 6.0, 7.75) + (1 - DUSK) * ramp(t, *SUN), time=t)
orb = lambda a, d, z: (d * math.cos(math.radians(a)), d * math.sin(math.radians(a)), z)
KEYS = [ # t, œil, visée, focale ; part de la dernière image de l'accroche rembobinée, arrive sur la première de la vague de lumière. Le ciel (tiers haut) est laissé libre pour les nœuds.
    (6.0, (0, -11.6, 1.75), (0, 0, 3.5), 20),
    (7.0, (1.0, -15.4, 4.4), (0, 0, 5.4), 20.5),
    (8.25, orb(-82, 21.0, 9.4), (0, 0, 6.0), 23),
    (10.25, orb(-88, 20.0, 8.6), (0, 0, 6.0), 24),
    (12.5, orb(-99, 19.0, 6.2), (0, 0, 6.6), 24),
    (14.75, orb(-90, 29.0, 11.0), (0, 0, 6.6), 25),
    (16.2, orb(-79, 29.0, 11.4), (0, 0, 4.6), 25),
    (17.5, orb(-72, 27.0, 10.6), (0, 0, 3.0), 25)]
def cam(t):
    K = KEYS; t = max(A, min(B, t)); i = max(q for q in range(len(K) - 1) if t >= K[q][0]); a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = (t - a[0]) / h; f = lambda k: (*k[1], *k[2], k[3]); out = []
    w = [(x - y) / .1 for x, y in zip((*orb(-72.4, 26.85, 10.545), 0, 0, 3.0, 25), (*orb(-71.6, 27.15, 10.655), 0, 0, 3.0, 25))]   # vitesse de départ de « wave »
    for j in range(7):
        m = lambda q: w[j] if q == len(K) - 1 else 0. if q == 0 else (f(K[q + 1])[j] - f(K[q - 1])[j]) / (K[q + 1][0] - K[q - 1][0])
        out.append((2*u**3 - 3*u*u + 1) * f(a)[j] + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * f(b)[j] + (u**3 - u*u) * h * m(i + 1))
    return tuple(out[:3]), tuple(out[3:6]), out[6]
def project(p, t):   # où tombe un point du monde sur l'image (1080 x 1920) : pour accrocher les traits et les étiquettes
    e, a, f = cam(t); d = [x - y for x, y in zip(a, e)]; n = math.sqrt(sum(x * x for x in d)); d = [x / n for x in d]; r = [d[1], -d[0], 0]; n = math.hypot(r[0], r[1]); r = [x / n for x in r]
    u = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]]; v = [x - y for x, y in zip(p, e)]; X, Y, Z = [sum(x * y for x, y in zip(v, w)) for w in (r, u, d)]; return 540 + X / Z * f / 36 * 1920, 960 - Y / Z * f / 36 * 1920, Z
