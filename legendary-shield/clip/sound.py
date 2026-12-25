"""La bande-son, écrite en code (aucun son extérieur), avec les instruments et la grille d'accords de l'épée : quatre niveaux en sons de vieille console, puis le bouclier sonne comme un gong, du bois creux au bronze ;
une couche de musique par étape, chaque pièce posée fait son bruit, quatorze notes pour quatorze lettres, noir, éclat, puis la comparaison.
  python clip/sound.py sortie.wav"""
import sys, os, wave, math
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import plan as P
from scipy.signal import fftconvolve, butter, sosfilt
SR = 48000; N = int(P.DUR * SR); rng = np.random.default_rng(12)
mt = lambda m: 440 * 2 ** ((m - 69) / 12)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
def put(sig, t, g=1., pan=0., rev=.25):
    """t à l'heure du bouclier, comme dans plan.py ; ce qui dépasse la fin revient au début, pour la boucle"""
    i = int(round((t + P.OFF) * SR)); s = np.asarray(sig) * g; f = min(96, len(s) // 4); s = s.copy(); s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f); ix = (i + np.arange(len(s))) % N; st = np.stack([s * min(1, 1 - pan), s * min(1, 1 + pan)], 1); np.add.at(dry, ix, st * (1 - rev * .5)); np.add.at(wet, ix, st * rev)
T_ = lambda d: np.arange(int(d * SR)) / SR
def filt(x, f, kind='low', o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def square(m, d, duty=.5, dec=.12): t = T_(d); return np.where((t * mt(m)) % 1 < duty, 1., -1.) * np.exp(-t / dec)
def saw(m, d, det=.004): t = T_(d); return sum(2 * ((t * mt(m) * (1 + k * det) + k * .31) % 1) - 1 for k in (-1, 0, 1)) / 3
def pad(ms, d, cut=1400, a=.25): t = T_(d); x = sum(saw(m, d, .005) + .6 * np.sin(2 * np.pi * mt(m - 12) * t) for m in ms) / len(ms); return filt(x, cut) * np.clip(t / a, 0, 1) * np.clip((d - t) / .3, 0, 1)
def choir(ms, d): t = T_(d); x = sum(saw(m, d, .007) for m in ms) / len(ms); y = filt(x, [500, 900], 'band', 1) + .7 * filt(x, [1000, 1500], 'band', 1) + .3 * filt(x, [2500, 3200], 'band', 1); return y * np.clip(t / .3, 0, 1) * np.clip((d - t) / .35, 0, 1)
def pluck(m, d=1.2): t = T_(d); f = mt(m); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.2 + 1.8 * k)) / k ** 1.3 for k in range(1, 7))
def bell(m, d=2.2): t = T_(d); f = mt(m); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * q) for r, a, q in ((1, 1, 1.8), (2, .55, 2.4), (2.76, .35, 3.5), (5.4, .18, 6), (8.9, .08, 10)))
def clang(m, d=1.8, br=1.):  # le marteau sur l'acier
    t = T_(d); f = mt(m); x = sum(a * np.sin(2 * np.pi * f * r * t + r) * np.exp(-t * q) for r, a, q in ((1, .8, 3), (1.51, .4, 5), (2.76, .8, 4), (4.07, .4, 7), (5.40, .6 * br, 6), (8.93, .4 * br, 9), (13.3, .25 * br, 14))); return x + filt(rng.standard_normal(len(t)), 2500, 'high') * np.exp(-t * 90) * 1.4 * br
def thump(d=.5, f0=95, f1=42): t = T_(d); return np.sin(2 * np.pi * (f1 * t + (f0 - f1) * .05 * (1 - np.exp(-t / .05)))) * np.exp(-t * 7)
def taiko(): t = T_(.7); return np.sin(2 * np.pi * (58 * t + 3.2 * (1 - np.exp(-t / .04)))) * np.exp(-t * 6) + .35 * filt(rng.standard_normal(len(t)), 900) * np.exp(-t * 22)
def wood(f=620): t = T_(.22); return (np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 2.42 * t)) * np.exp(-t * 34) + .3 * filt(rng.standard_normal(len(t)), 3000) * np.exp(-t * 120)
def whoosh(d, up=True): t = T_(d); x = rng.standard_normal(len(t)); u = t / d; return filt(x, [300, 2600], 'band', 1) * (u ** 3 if up else (1 - u) ** 2 * np.clip(t / .02, 0, 1))
def hat(): t = T_(.08); return filt(rng.standard_normal(len(t)), 7000, 'high') * np.exp(-t * 60)
CH = [(50, 53, 57, 62), (46, 50, 53, 58), (53, 57, 60, 65), (48, 52, 55, 60)]  # ré mineur, si bémol, fa, do : la même grille que l'épée
H = P.HITS; L0 = lambda t: P.level(t + 1e-6)[0]
def flap(d=.16): t = T_(d); return filt(rng.standard_normal(len(t)), [900, 5200], 'band', 1) * np.sin(np.pi * t / d) ** 2
def crackle(d, n):
    x = np.zeros(int(d * SR))
    for a in rng.uniform(0, d - .03, n): i = int(a * SR); q = int(rng.uniform(.002, .012) * SR); x[i:i + q] += rng.standard_normal(q) * np.exp(-np.arange(q) / q * 5) * rng.uniform(.2, 1) ** 2
    return filt(x, [1200, 7500], 'band', 1)
def roar(d, lo=90, hi=700): t = T_(d); x = filt(rng.standard_normal(len(t)), [lo, hi], 'band', 1); return x * (1 + .35 * filt(rng.standard_normal(len(t)), 6) * 30) * np.clip(t / .3, 0, 1) * np.clip((d - t) / .3, 0, 1)
def gong(m, d=3., br=1.): t = T_(d); f = mt(m); return sum(a * np.sin(2 * np.pi * f * r * t * (1 + .0016 * np.exp(-t * 3)) + r * 2) * np.exp(-t * q) * (1 - np.exp(-t * (18 + 60 / r))) for r, a, q in ((1, 1, 1.0), (1.47, .7, 1.3), (2.09, .7, 1.5), (2.56, .5, 1.9), (3.39, .45 * br, 2.3), (4.08, .4 * br, 2.8), (5.2, .3 * br, 3.6), (6.9, .22 * br, 5)))
def tick(f=3200, d=.05): t = T_(d); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.52 * t)) * np.exp(-t * 90) + .5 * filt(rng.standard_normal(len(t)), 5000, 'high') * np.exp(-t * 260)
# ── les niveaux en pixels ── la même grille d'accords, jouée par une puce de vieille console ; une voix de plus à chaque niveau
def blip(m, d=.12, duty=.25, dec=.06): return filt(square(m, d, duty, dec), 5200, 'low', 1)
def bruit(d, hold, dec): n = int(d * SR); return np.repeat(rng.choice([-1., 1.], n // hold + 1), hold)[:n] * np.exp(-T_(d)[:n] / dec)  # le bruit des vieilles puces
def boum8(d=.30, f0=420, f1=50): t = T_(d); return np.where((np.cumsum(f1 + (f0 - f1) * np.exp(-t * 26)) / SR) % 1 < .5, 1., -1.) * np.exp(-t * 9)
for i in range(int((P.UP[3] - P.START) / .25)):
    t = P.START + i * .25; L = L0(t); c = CH[int(t // 2) % 4]
    if i % 2 == 0 or L >= 3: put(blip(c[0] - (12 if i % 4 else 0) + (12 if L >= 3 and i % 2 else 0), .22, .5, .10), t, .150, 0, .02)
    if L >= 2: put(blip(c[[0, 2, 3, 2][i % 4]] + 12, .13, .25, .05), t, .055 + .008 * L, -.3, .06); put(blip(c[[1, 3, 2, 3][i % 4]] + 12, .13, .25, .05), t + .125, .045 + .008 * L, .3, .06)
    if L >= 3: put(bruit(.05, 3, .012), t + .125, .060, .2, .02); put(boum8(.16, 300, 55), t, .20 if i % 2 == 0 else 0., 0, .02)
    if L >= 4: put(blip([86, 81, 84, 89, 88, 84][i % 6], .24, .5, .16), t, .062, 0, .25); put(blip([86, 81, 84, 89, 88, 84][i % 6] - 12, .24, .25, .16), t + .01, .040, .3, .25)
for k, h in enumerate(P.UP[:3]):
    put(boum8(.34, 420 + 90 * k), h, .42, .1, .05); put(bruit(.22, 7 - 2 * k, .05), h, .26, .2, .05); put(thump(.35), h, .8)
    for j, m in enumerate((62, 69, 74, 81, 86)[:3 + k]): put(blip(m + 12, .10, .5, .06), h + .045 * j, .085, .3, .12)  # la petite montée « niveau suivant »
# ── les coups ── bois, fer, acier, cristal, puis le grand gong
NOTE = {1.5: 38, 3.0: 46, 4.0: 53, 5.5: 57, 6.5: 48, 7.5: 55, 9.0: 50, 10.0: 53, 12.0: 57, 13.0: 38}
for k, h in enumerate(NOTE):
    up = h in P.UP; put(whoosh(.20), h - .20, .10 + .010 * k, .3)
    if k == 0: put(wood(230), h, 1., .1); put(wood(140), h + .01, .7); put(thump(.4), h, .9); put(clang(57, .5, .4), h, .07, .2); put(taiko(), h, .35, 0, .4)
    else: put(clang(NOTE[h] + 12, 1.4, .5 + .08 * k), h, .085 + .006 * k, .25, .35); put(gong(NOTE[h], 1.4 + .2 * k, .4 + .08 * k), h, (.10 + .012 * k) * (1.4 if up else .9), .1, .45); put(thump(), h, .75 if up else .5); put(taiko(), h, .25 + .05 * k if up else .2 + .03 * k, 0, .4)
# ── la musique, une couche de plus à chaque étape, jusqu'au noir de 13 s ──
for i in range(round((P.UP[-1] - P.UP[3]) / .25)):
    t = P.UP[3] + i * .25; K = L0(t) - P.FLAT; j = round(t / .25); c = CH[int(t // 2) % 4]; m = c[[0, 2, 1, 2, 3, 2, 1, 2][j % 8]] + 12
    put(pluck(m + 12, .8), t, .046 + .014 * (K - 1), .25 * math.sin(i), .35)
    if K >= 3 and j % 2 == 0: put(bell(m + 24, 1.), t, .018 + .008 * (K - 3), -.3, .6)
    if j % 4 == 0: put(filt(saw(c[0] - 12, .42), 420 + 130 * K) * np.exp(-T_(.42) * 3), t, .20)
    if j % 2 == 1: put(hat(), t, .035 + .010 * K, .3)
    if j % 8 in (0, 3, 6): put(taiko(), t, .10 + .05 * (K - 1), 0, .4)
    if K >= 4: put(taiko(), t, .10, .3 * (-1) ** i, .5)
for a, b in ((1.5, 2), (2, 4), (4, 6), (6, 8), (8, 10), (10, 12), (12, 13)):
    K = L0(a + .6) - P.FLAT; c = CH[int(a // 2) % 4]; d = b - a + .25; put(pad([m + 12 for m in c[1:]], d, 420 + 270 * K), a, .065 + .020 * K, 0, .5)
    if K >= 2: put(choir([m + 12 for m in c], d), a, .06 + .10 * (K - 2), 0, .8)
    if K >= 4: put(pad([c[0] - 12, c[0], c[2]], d, 900, .05), a, .18, 0, .5)
put(whoosh(2.6), P.UP[4], .05, 0, .5); put(crackle(P.UP[-1] - P.UP[5], 200), P.UP[5], .13, -.2, .1); put(crackle(4.2, 100), P.BURST, .10, -.2, .1); put(roar(P.UP[-1] - P.UP[6]), P.UP[6], .06, -.2, .2)  # le vent dans la salle froide, puis les braseros, puis la lave
# ── chaque pièce qui se pose ──
for i in range(8): put(clang([62, 65, 69, 74][i % 4] + 12, .35, .9), P.RIM + .18 + .0625 * i, .060, -.35 + .1 * i, .25); put(thump(.12, 160, 90), P.RIM + .18 + .0625 * i, .22)
for i in range(30): put(tick(2300 + 55 * i), P.RIV + .06 + i / 30 * .26, .10, .6 * math.sin(i / 30 * 2 * math.pi), .2)
t = T_(.75); put(filt(rng.standard_normal(len(t)), [1800, 6500], 'band', 1) * (np.clip(t / .03, 0, 1) * np.exp(-t * 4.2)) * (1 + .5 * np.sin(2 * np.pi * 31 * t)), P.ENG + .02, .20, 0, .3)  # les gravures brûlent
for k in range(12): put(bell([72, 76, 79, 84][k % 4] + 12 * (k // 4), 1.1), P.GOLD + .02 + .075 * k, .030 + .002 * k, -.4 + .07 * k, .8)
t = T_(1.0); put(filt(rng.standard_normal(len(t)), [250, 1500], 'band', 1) * np.clip(t / .1, 0, 1) * np.clip((1. - t) / .4, 0, 1) * (1 + .6 * np.sin(2 * np.pi * (5 + 6 * t) * t)), P.GOLD, .20, 0, .5)  # l'or coule
for k in range(7): put(flap(.14), P.MANE + .05 + .055 * k, .22 - .012 * k, .4 * (-1) ** k, .4); put(bell(84 + [0, 3, 7, 10, 12, 15, 19][k], .8), P.MANE + .10 + .055 * k, .034, .4 * (-1) ** k, .6)
for i in range(12): t0 = P.GEMS + .065 * i + .14; put(clang(93 + (i % 3) * 2, .5, 1.4), t0, .030, .5 * (-1) ** i, .6); put(bell([81, 86, 89, 93][i % 4] + (12 if i > 7 else 0), 1.5), t0, .044, .5 * (-1) ** i, .9)
RUN = [74, 77, 81, 86, 81, 84, 89, 93, 82, 86, 89, 94, 98, 101]
for k, m in enumerate(RUN): put(bell(m, 1.8), P.LET0 + k * P.LSTEP, .060 + .004 * k, -.5 + .07 * k, .9)
put(whoosh(.55), 11.45, .22, 0, .5); put(choir([74, 77, 81, 86], 1.2), 12., .42, 0, .9); put(np.sin(2 * np.pi * mt(38) * T_(1.4)) * np.exp(-T_(1.4) * 1.6), 12., .32, 0, .4); put(whoosh(.8, False), 12.02, .28, 0, .7)
# ── le noir : un souffle grave, deux battements de cœur, la montée ──
put(np.sin(2 * np.pi * mt(26) * T_(1.1)) * np.clip(T_(1.1) / .1, 0, 1), 13.02, .16, 0, .3); put(whoosh(.62), 13.33, .30, 0, .5); put(saw(38, .95, .012) * (T_(.95) / .95) ** 2 * .5, 13.0, .16, 0, .5)
for a in (13.25, 13.40, 13.65, 13.78): put(thump(.3, 70, 38), a, .5)
# ── la forme légendaire : tout l'orchestre, en ré majeur ; les ailes, le laurier, puis l'épée qui se loge ──
B = P.BURST; put(thump(1.2, 120, 36), B, 1.); put(taiko(), B, .9, 0, .6); put(gong(38, 5., 1.3), B, .26, 0, .8); put(filt(rng.standard_normal(int(2.4 * SR)), 4500, 'high') * np.exp(-T_(2.4) * 2.2), B, .15, 0, .5)
for k in range(8): put(flap(.20), B + .05 + .055 * k, .26 - .014 * k, .5 * (-1) ** k, .4)
for k in range(22): put(tick(2600 + 90 * k), B + .18 + .036 * k, .06, .5 * math.sin(k), .3)
put(whoosh(.45), P.SWORD0, .42, 0, .4); put(clang(74, 3.2, 1.4), P.SWORD, .20, 0, .8); put(clang(81, 2.2, 1.6), P.SWORD + .015, .09, .2, .8); put(thump(.9, 150, 34), P.SWORD, 1.); put(taiko(), P.SWORD, .7, 0, .5); put(gong(50, 4., 1.2), P.SWORD, .16, 0, .8)
for k, (c, th) in enumerate((((50, 54, 57, 62), (74, 78, 81, 78)), ((46, 50, 53, 58), (77, 74, 82, 77)), ((48, 52, 55, 60), (76, 79, 84, 79)), ((50, 54, 57, 62), (81, 78, 81, 86)), )):
    t = B + k * 1.125 if 0 else B + k; e = 1.35; put(choir([m + 12 for m in c], e), t, .48, 0, .8); put(pad([m + 12 for m in c], e, 2600, .03), t, .30, 0, .5); put(pad([c[0] - 12, c[0]], 1.2, 700, .02), t, .34, 0, .3)
    for j, m in enumerate(th): put(pad([m, m - 12], .36, 3600, .02), t + j * .25, .15, 0, .6); put(bell(m + 12, 1.2), t + j * .25, .03, .3, .8)
    for j in (0, .5, .75): put(taiko(), t + j, .36, 0, .5)
put(choir([62, 66, 69, 74], .9), 18., .38, 0, .8); put(pad([62, 66, 69, 74], .8, 2200, .03), 18., .24, 0, .5); put(taiko(), 18., .4, 0, .5)
for a in (16.5, 16.75): put(clang(86, .6, 1.), a, .05, 0, .5); put(thump(.25), a, .4)
for a in (17.25, 17.40): t = T_(.09); put(np.sin(2 * np.pi * (700 * t + 2600 * t * t)) * np.exp(-t * 22) * np.sign(np.sin(2 * np.pi * 350 * t)), a, .16)  # le chien répond
# ── la comparaison : la ligne passe, un accord suspendu ; la vieille puce répond à la cloche, puis tout se referme sur les pixels ──
put(whoosh(.5), P.CUT0, .34, -.4, .4); put(clang(69, .8, .8), P.CUT1, .06, 0, .6); put(thump(.35), P.CUT1, .6)
put(pad([57, 62, 64, 69], P.CUT2 - P.CUT1 + .3, 1500, .05), P.CUT1 - .02, .26, 0, .6); put(choir([69, 74, 76, 81], P.CUT2 - P.CUT1 + .3), P.CUT1, .22, .3, .8)
for i, m in enumerate((62, 66, 69)): put(blip(m, .16, .5, .09), P.CUT1 + .5 * i, .20, -.6, .05); put(bell(m + 24, 1.4), P.CUT1 + .25 + .5 * i, .085, .6, .9) if i < 2 else None
put(whoosh(.5), P.CUT2, .36, .4, .4); [put(blip(m, .12, .5, .07), P.CUT2 + .125 * i, .10 + .01 * i, .3, .05) for i, m in enumerate((81, 74, 69, 62))]
# ── mélange ──
def ir(d=2.4): t = T_(d); x = rng.standard_normal((len(t), 2)) * np.exp(-t * 3.0)[:, None]; return np.stack([filt(x[:, c], [180, 6500], 'band', 1) for c in (0, 1)], 1)
R = ir(); rv = np.stack([fftconvolve(wet[:, c], R[:, c]) for c in (0, 1)], 1); tail = rv[N:]; rv = rv[:N]; rv[:len(tail)] += tail; mix = dry + rv * .030
tt = np.arange(N) / SR
# les pixels sonnent petit, puis le son s'ouvre ; un vrai silence juste avant l'éclat, et le retour à la vieille puce après la comparaison
g = np.interp(tt - P.OFF, [P.START, -2.02, -2, -1, 0, 1.45, 1.5, 1.8, 2.95, 3, 3.3, 5.4, 5.5, 8.9, 9, 12.95, 13, 13.86, 13.90, 13.995, 14, 18.2, 18.75, 20., 20.5], [1.6, 1.6, 1.2, 1.25, 1.1, 1.1, 1.2, 2.1, 2.1, 1.15, 1.45, 1.35, 1.05, 1.0, .95, .95, 1.1, 1.1, .22, .22, 1.0, 1.0, 1.05, 1.1, 1.5]); mix *= g[:, None]
def level(x, target=-14., peak=-2.8):
    """sonie visée (mesure K simplifiée, blocs de 0,4 s) puis limiteur doux, crêtes mesurées entre les échantillons"""
    from scipy.signal import resample_poly
    k = sosfilt(butter(2, 60, 'high', fs=SR, output='sos'), x, axis=0); k = k + .58 * sosfilt(butter(1, 1700, 'high', fs=SR, output='sos'), k, axis=0); m = int(.4 * SR); b = np.array([(k[i:i + m] ** 2).mean(0).sum() for i in range(0, N - m, m // 4)]); l = -.691 + 10 * np.log10(b + 1e-12); b = b[l > -70]; l = l[l > -70]; b = b[l > -.691 + 10 * np.log10(b.mean()) - 10]; x = x * 10 ** ((target - (-.691 + 10 * np.log10(b.mean()))) / 20); c = 10 ** (peak / 20)
    up = np.abs(resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); need = np.minimum(1, c / np.maximum(up, 1e-9)); w = int(.004 * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    q = uniform_filter1d(minimum_filter1d(need, 2 * w + 1, mode='wrap'), 2 * w + 1, mode='wrap'); r = np.empty(N); v = 1.; a = math.exp(-1 / (.09 * SR))
    for i in range(N): v = min(q[i], 1 - (1 - v) * a); r[i] = v
    return x * r[:, None], r.min()
x = mix / np.abs(mix).max(); x = np.tanh(x * 1.5) / 1.5
for _ in range(3): x, low = level(x)
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
e = lambda a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print('limiteur', round(20 * math.log10(low), 1), 'dB |', ' '.join(f'{a / 2:g}s:{e(a / 2, a / 2 + .5):.0f}' for a in range(int(P.DUR * 2))))
