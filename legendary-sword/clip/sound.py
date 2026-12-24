"""La bande-son, écrite en code (aucun son extérieur) : coups de marteau accordés, musique qui gagne une couche par niveau, noir, sept notes pour sept lettres, éclat, puis le bâton de bois.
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
    i = int(round(t * SR)); s = np.asarray(sig) * g; f = min(96, len(s) // 4); s = s.copy(); s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f); ix = (i + np.arange(len(s))) % N; st = np.stack([s * min(1, 1 - pan), s * min(1, 1 + pan)], 1); np.add.at(dry, ix, st * (1 - rev * .5)); np.add.at(wet, ix, st * rev)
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
CH = [(50, 53, 57, 62), (46, 50, 53, 58), (53, 57, 60, 65), (48, 52, 55, 60)]  # ré mineur, si bémol, fa, do
H = P.HITS
# ── les coups ──
for k, h in enumerate(H[:-1]):
    put(whoosh(.20), h - .20, .10 + .012 * k, .2)
    if k == 0: put(wood(300), h, .8); put(square(50, .12, .5, .05), h, .22)
    elif k <= 3: put(square([57, 62, 69, 74][k], .3, .25, .10), h, .20); put(thump(.3), h, .5); put(clang([62, 62, 65, 69][k], .7, .5), h, .10 + .03 * k)
    else: put(clang([62, 65, 69, 70, 74, 72, 77][k - 4], 1.9, .7 + .06 * k), h, .15 + .008 * k, 0, .4 + .03 * k); put(thump(), h, .75); put(taiko(), h, .25 + .05 * k, 0, .4)
# ── la musique, une couche de plus à chaque niveau (jusqu'au noir de 16 s) ──
for i in range(int(16 / .25)):
    t = i * .25; L = P.level(t + 1e-6)[0]; c = CH[int(t // 2) % 4]; n = [0, 2, 1, 2, 3, 2, 1, 2][i % 8]; m = c[n] + 12
    if 2 <= L <= 4: put(square(m + (12 if L > 2 else 0), .22, [.5, .5, .25, .125][L - 1], .09), t, .055)
    if L >= 5: put(pluck(m + 12, .9), t, .075 + .004 * (L - 5), .25 * math.sin(i), .35)
    if L >= 7 and i % 2 == 0: put(bell(m + 24, 1.), t, .018 + .004 * (L - 7), -.3, .6)
    if L >= 3 and i % 4 == 0: put(filt(saw(c[0] - 12, .42), 380 + 60 * L) * np.exp(-T_(.42) * 3), t, .20)
    if L >= 4 and i % 2 == 1: put(hat(), t, .05 + .004 * L, .3)
    if L >= 6 and i % 8 in (0, 3, 6): put(taiko(), t, .20 + .035 * (L - 6), 0, .4)
    if L >= 11: put(taiko(), t, .13, .3 * (-1) ** i, .5)
for b in range(8):
    t = b * 2.; L = P.level(t + 1.)[0]; c = CH[b % 4]
    if L >= 5: put(pad([m + 12 for m in c[1:]], 2.25, 700 + 160 * (L - 5)), t, .10 + .012 * (L - 5), 0, .5)
    if L >= 8: put(choir([m + 12 for m in c], 2.3), t, .22 + .04 * (L - 8), 0, .8)
    if L >= 10: put(pad([c[0] - 12, c[0], c[2]], 2.2, 900, .05), t, .20, 0, .5)
for a, g in ((0, .16), (.25, .16), (23.5, .10), (23.75, .13)): put(wood(430), a, g, 0, .05)  # deux petits coups secs avant le premier : l'image de départ n'est pas muette, et la boucle s'enchaîne
# ── les gestes de chaque niveau : plumes, gemme, salle, runes, feu ; et le foyer qui crépite ──
def flap(d=.16): t = T_(d); return filt(rng.standard_normal(len(t)), [900, 5200], 'band', 1) * np.sin(np.pi * t / d) ** 2
def crackle(d, n):
    x = np.zeros(int(d * SR))
    for a in rng.uniform(0, d - .03, n): i = int(a * SR); q = int(rng.uniform(.002, .012) * SR); x[i:i + q] += rng.standard_normal(q) * np.exp(-np.arange(q) / q * 5) * rng.uniform(.2, 1) ** 2
    return filt(x, [1200, 7500], 'band', 1)
def roar(d, lo=90, hi=700): t = T_(d); x = filt(rng.standard_normal(len(t)), [lo, hi], 'band', 1); return x * (1 + .35 * filt(rng.standard_normal(len(t)), 6) * 30) * np.clip(t / .3, 0, 1) * np.clip((d - t) / .3, 0, 1)
for a, b, g in ((5.5, 10., .5), (10., 16., .8), (17.5, 21.5, .6)): put(crackle(b - a, int(26 * (b - a))), a, .20 * g, -.2, .1); put(roar(b - a), a, .10 * g, -.2, .2)
for k in range(5): put(flap(), 7.06 + .085 * k, .20 - .015 * k, -.35 + .1 * k, .4); put(bell(86 + [0, 3, 7, 10, 12][k], .8), 7.10 + .085 * k, .035, -.3 + .15 * k, .6)
put(whoosh(.42), 8.56, .12, -.2, .5); put(clang(93, .7, 1.4), 9.0, .055, -.2, .7); put(bell(98, 2.2), 9.0, .075, -.2, .9)
put(whoosh(1.6, False), 10.02, .30, .2, .8); put(np.sin(2 * np.pi * mt(38) * T_(2.6)) * np.exp(-T_(2.6) * 1.4), 10., .30, 0, .5)
for k in range(9): put(bell([74, 77, 81, 86, 89, 93, 98, 101, 105][k], 1.6), 12.05 + .1 * k, .045, -.4 + .1 * k, .9)
put(whoosh(1.1, False), 14., .42, 0, .5); put(roar(2., 120, 1600), 14., .16, .1, .4)
# ── le noir : un souffle grave, sept notes pour sept lettres ──
put(np.sin(2 * np.pi * mt(26) * T_(1.5)) * np.clip(T_(1.5) / .2, 0, 1), 16.05, .16, 0, .3); put(whoosh(1.0), 16.5, .26, 0, .5); put(saw(38, 1.45, .012) * (T_(1.45) / 1.45) ** 2 * .5, 16.05, .16, 0, .5)
for k, m in enumerate((62, 65, 69, 72, 74, 77, 81)): put(bell(m + 12, 1.8), P.LET0 + k * P.LSTEP, .085 + .008 * k, -.3 + .1 * k, .8)
# ── le soleil : tout l'orchestre, en ré majeur ──
B = P.BURST; put(thump(1.2, 120, 36), B, 1.); put(taiko(), B, .9, 0, .6); put(clang(74, 3., 1.2), B, .10, 0, .9); put(filt(rng.standard_normal(int(2.4 * SR)), 4500, 'high') * np.exp(-T_(2.4) * 2.2), B, .16, 0, .5)
for k, (c, th) in enumerate((((50, 54, 57, 62), (74, 78, 81, 78)), ((46, 50, 53, 58), (77, 74, 82, 77)), ((48, 52, 55, 60), (76, 79, 84, 79)), ((50, 54, 57, 62), (81, 78, 81, 86)))):
    t = B + k; put(choir([m + 12 for m in c], 1.35), t, .48, 0, .8); put(pad([m + 12 for m in c], 1.35, 2600, .03), t, .30, 0, .5); put(pad([c[0] - 12, c[0]], 1.2, 700, .02), t, .34, 0, .3)
    for j, m in enumerate(th): put(pad([m, m - 12], .36, 3600, .02), t + j * .25, .15, 0, .6); put(bell(m + 12, 1.2), t + j * .25, .03, .3, .8)
    for j in (0, .5, .75): put(taiko(), t + j, .36, 0, .5)
# ── l'épée se brise, le bâton retombe ──
E = P.END; put(whoosh(.35), E - .35, .32, .3, .3); put(clang(81, 1.2, 1.6), E, .20, 0, .5); put(thump(.7, 130, 38), E, .9)
for k in range(46): s = rng.random() ** 2 * .7; put(bell(rng.integers(88, 108), .35), E + .01 + s, .035 * (1 - s), rng.uniform(-.7, .7), .4)
for a, f, g in ((0, 520, .8), (.34, 600, .4), (.54, 680, .22)): put(wood(f), P.FALL + a, g, 0, .1)
for k, (m, d) in enumerate(((74, .25), (78, .25), (81, .25), (86, .25))): put(square(m, .24, .25, .10), P.LINE + k * .25, .085)
for a in (.30, .42): t = T_(.09); put(np.sin(2 * np.pi * (700 * t + 2600 * t * t)) * np.exp(-t * 22) * np.sign(np.sin(2 * np.pi * 350 * t)), P.LINE + 1. - .3 + a, .20)  # deux petits jappements
# ── mélange ──
def ir(d=2.4): t = T_(d); x = rng.standard_normal((len(t), 2)) * np.exp(-t * 3.0)[:, None]; return np.stack([filt(x[:, c], [180, 6500], 'band', 1) for c in (0, 1)], 1)
R = ir(); rv = np.stack([fftconvolve(wet[:, c], R[:, c]) for c in (0, 1)], 1); tail = rv[N:]; rv = rv[:N]; rv[:len(tail)] += tail; mix = dry + rv * .030
tt = np.arange(N) / SR
# le départ est pauvre (étouffé, presque en mono), puis le son s'ouvre ; un vrai silence avant le soleil et après l'éclat
g = np.interp(tt, [0, 3.9, 4, 5.4, 5.5, 8.4, 8.5, 10, 16, 17.36, 17.40, 17.495, 17.5, 21.5, 21.9, 22.2, 24], [2.6, 2.4, 1.7, 1.6, 1.15, 1.25, 1.05, .95, 1.0, 1.0, .25, .25, 1.0, .95, 1., 1.9, 2.4]); mix *= g[:, None]
def level(x, target=-14., peak=-1.6):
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
print('limiteur', round(20 * math.log10(low), 1), 'dB |', ' '.join(f'{a / 2:g}s:{e(a / 2, a / 2 + .5):.0f}' for a in range(0, 48)))
