# Musique et effets de la version « cinéma », entièrement synthétisés.   python3 music5.py DOSSIER  ->  music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm, ré mineur, 12 mesures de 2 s : la boucle tombe juste. Plus ample et moins nerveuse que ../v4/music4.py : une seule montée, de l'accroche aux lumières, sans coup sec sur les mouvements de caméra.
# Chaque modèle a sa note : on l'entend quand le modèle sort de l'île, puis de nouveau quand ses copies apparaissent.
import os, sys, math, json
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '..', 'v4'), os.path.join(H, '..', 'v3'), os.path.join(H, '..', 'v2')]
import flow4, flow5 as F5; flow4.DUR = F5.DUR
from synth import *
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True)
SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91, 93]
CH = [(0, 2, 38, (62, 65, 69, 76)), (2, 4, 34, (62, 65, 70, 74)), (4, 5, 36, (60, 64, 67, 76)), (5, 6, 43, (58, 62, 67, 69)), (6, 8, 38, (57, 62, 65, 69)), (8, 9.5, 34, (58, 62, 65, 69)), (9.5, 11, 36, (60, 64, 67, 72)), (11, 12.5, 41, (60, 65, 69, 72)),
      (12.5, 14, 43, (62, 67, 70, 74)), (14, 16, 45, (57, 62, 64, 69)), (16, 18, 38, (62, 65, 69, 77)), (18, 20, 34, (62, 65, 70, 77)), (20, 22, 41, (60, 65, 69, 77)), (22, 24, 36, (60, 64, 67, 76))]
chord = lambda t: next(c for c in CH if c[0] <= t < c[1]); lv = lambda t, K: float(np.interp(t, [k[0] for k in K], [k[1] for k in K]))
pads, arp, bass, drums, lead, big, fx = [bus() for _ in range(7)]
ENERGY = [(0, .80), (4.9, .86), (5.2, .55), (7.5, .55), (9.5, .62), (13.7, .92), (14.2, .70), (15.9, .95), (16, 1.), (20.4, 1.), (20.6, .82), (23.9, .84)]
for a, b, r, c in CH:   # nappe, avec des attaques longues : la musique porte la caméra au lieu de la ponctuer
    e = lv(a, ENERGY); d = b - a + .7; x = saws(c, d, [900 + 2200 * e ** 2, 1500 + 3000 * lv(min(b, 23.9), ENERGY) ** 2]); t = np.arange(x.shape[1]) / SR; put(pads, a - .05 if a else 0, x * np.minimum(1, t / (.08 if a in (0, 16) else .35)) * np.clip((d - t) / .7, 0, 1), .30 * (.62 + .42 * e))
    s = (c[0] - 12, c[2] - 12); x = saws(s, d, [600, 1400 * e + 300], det=.05); t = np.arange(x.shape[1]) / SR; put(pads, a, x * np.minimum(1, t / .3) * np.clip((d - t) / .6, 0, 1), .15 * e)
def note(t, n, d, g, br=1.):
    n = n if n >= 34 else n + 12; tt = T_(d); x = saws((n, n + 12), d, np.array([1900, 700, 360]) * br, det=.05, voices=2, maxp=24).mean(axis=0) * .9 + np.sin(TAU * hz(n) * tt) * .46; put(bass, t, x * np.minimum(1, tt / .006) * np.exp(-tt / (d * .6)) * np.clip((d - tt) / .04, 0, 1), .34 * g)
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t); e = lv(t, ENERGY)
    if 5 <= t < 9.5 and k % 4 or 14 <= t < 15 and k % 2 or t >= 23.5: continue
    note(t, r, .6 if 5 <= t < 9.5 else .28, e * (1 if k % 2 == 0 else .62), .8 + .6 * e)
PAT = [0, 2, 1, 3, 2, 4, 3, 5, 1, 3, 2, 5, 4, 3, 2, 1]
for k in range(int(DUR * 8)):   # arpège : le fil qui relie toute la vidéo
    t = k / 8; a, b, r, c = chord(t); e = lv(t, ENERGY)
    if 5.75 <= t < 9.5 and k % 2: continue
    m = (list(c) + [c[0] + 12, c[1] + 12])[PAT[k % 16]] + (12 if t < 5 or t >= 12.5 else 0); put(arp, t, bell(m, .55, .6 + .5 * e), .44 * (.18 + .24 * e) * [1, .6, .75, .6][k % 4], math.sin(k * 1.7) * .55)
kicks = [.5 * k for k in range(10)] + [6, 7, 8, 9] + [9.5 + .5 * k for k in range(9)] + [15, 15.5] + [16 + .5 * k for k in range(9)] + [20.5 + .5 * k for k in range(6)]
for t in kicks: put(drums, t, kick(), .50 * lv(t, ENERGY) * (.6 if 5 < t < 9.5 else 1))
for t in [1.5, 2.5, 3.5, 4.5] + [10.5 + k for k in range(4)] + [16.5 + k for k in range(4)] + [21.5, 22.5]: put(drums, t, clap(), .34 * lv(t, ENERGY))
for k in range(int(DUR * 8)):
    t = k / 8; e = lv(t, ENERGY)
    if 5 <= t < 7.5 or 14 <= t < 15 or t >= 23.5: continue
    put(drums, t, hat(.03 if k % 4 != 2 else .08), .26 * e ** 1.5 * (1 if k % 2 == 0 else .5), .3 if k % 2 else -.2)
for k in range(24): t = 14 + 2 * k / 24; put(big, t, taiko(58 + 1.2 * k, .5), .05 + .30 * (k / 24) ** 1.5, .25 * (-1) ** k)
for t, f, g in [(0, 50, .7), (4, 54, .4), (9.5, 50, .5), (11, 54, .5), (12.5, 52, .6), (14, 48, .6), (16, 46, 1.), (18, 50, .7), (20.5, 48, .7), (23, 60, .35), (23.5, 66, .4)]: put(big, t, taiko(f), .55 * g)
for t0, n, d, g in [(0, 26, 1.9, .55), (11, 29, 1.4, .4), (12.5, 31, 1.5, .55), (14, 33, 1.9, .5), (16, 26, 2.2, .95), (18, 34, 2.0, .75), (20, 29, 1.6, .5)]:   # cuivres graves
    x = saws((n, n + 12, n + 19), d, [500, 3400, 2000, 700], det=.09, voices=3, maxp=50); t = np.arange(x.shape[1]) / SR; put(big, t0, np.tanh(1.8 * x) * np.minimum(1, t / .09) * np.exp(-t / (d * .6)) * np.clip((d - t) / .2, 0, 1), .28 * g)
def voice(m, d, g, t0):
    n = int((d + .45) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 4.8 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.35 * (1 / (1 + (h * hz(m) / 4800) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .08) * np.clip((d + .45 - t) / .45, 0, 1), .125 * g)
for t0, m, d in [(0, 74, 1.0), (1, 77, .5), (1.5, 81, .5), (2, 82, 1.0), (3, 81, .5), (3.5, 77, .5), (4, 79, .9)]: voice(m, d, .75, t0)
for t0, m, d in [(11, 72, .75), (11.75, 77, .75), (12.5, 79, .75), (13.25, 82, .75), (14, 81, 1.0), (15, 88, .95)]: voice(m, d, .5 + .035 * (t0 - 11), t0)
for t0, m, d in [(16, 86, 1.0), (17, 89, .5), (17.5, 86, .5), (18, 89, 1.0), (19, 88, .5), (19.5, 86, .5), (20, 84, 1.0), (21, 81, 1.0), (22, 79, 1.0), (23, 76, .9)]: voice(m, d, .95 if t0 < 20.5 else .7, t0); voice(m - 12, d, .65 if t0 < 20.5 else .45, t0)
# ── effets, chacun lié à une image ──
lin = lambda x: np.linspace(0, 1, len(x))
def whoosh(t, d, f0, f1, g, pan=0., peak=.5): x = sweep(d, f0, f1, .5); u = lin(x); put(fx, t, x * np.where(u < peak, (u / peak) ** 1.6, np.clip((1 - u) / (1 - peak), 0, 1) ** 1.2), g, pan)
put(fx, 0, impact(2.4, 40), .55)
put(fx, 1.3, bell(86, .9, .6), .20); put(fx, 1.36, bell(93, .9, .5), .12)                     # le premier modèle s'allume
for k in range(14): put(fx, 2.3 + .10 * k, bell(SCALE[k] + 12, .5, .6), .10, -.7 + 1.4 * k / 13)   # les 14 couleurs
x = sweep(1.0, 3600, 160, .5, .8); u = lin(x); put(fx, 4.95, x * (1 - u) ** .5 * np.minimum(1, u * 14), .30); put(fx, 5.70, impact(1.4, 40), .40)   # la ville rentre dans le sol
for k in range(14): t = F5.POP(k); j = F5.RISE.index(k); put(fx, t, bell(SCALE[j] + 12, .7, .6), .19, (j % 7 - 3) / 5); put(fx, t, filt(noise(.14), 'band', [180, 1300]) * np.exp(-T_(.14) * 28), .26, (j % 7 - 3) / 5)
CNT = {int(k): v for k, v in json.load(open(f'{H}/compte5.json'))['debout'].items()}
for i, k in enumerate(F5.ORDER):   # chaque vague de copies : la note du modèle, en grappe, et un souffle grave qui grandit
    t = F5.COPY(k)[0]; j = F5.RISE.index(k); n = 7 if i else 12; g = .5 + .5 * i / 13
    for q in range(n): put(fx, t + .05 + (.075 if i else .07) * q, bell(SCALE[j] + (0, 12, 7, 12, 0, 12, 7, 12, 0, 12, 7, 12)[q], .3, .5), .105 * (1 - .06 * q), rng.uniform(-.8, .8))
    put(fx, t, filt(noise(.9), 'band', [120, 700 + 90 * i]) * np.sin(np.pi * np.minimum(1, T_(.9) / .9)) ** 1.5, .20 * g, rng.uniform(-.4, .4))
for f in range(round(9.7 * 30), round(13.8 * 30)):   # un grain quand le compteur avance
    d = CNT.get(f, 2506) - CNT.get(f - 1, 0) if f > 291 else 0
    if d > 0: put(fx, f / 30, filt(noise(.05), 'band', [500, 3800]) * np.exp(-T_(.05) * 70), min(.13, .03 + .0011 * d), rng.uniform(-.6, .6))
put(fx, 13.75, impact(1.8, 42), .50); LIT = [86, 81, 88, 93, 89, 84, 91, 96, 98, 93, 101, 96]
for k in range(70): u = (k / 70) ** .8; put(fx, 13.8 + 2.0 * u, bell(LIT[(k * 5) % 12] - 12 * (k % 3 == 0) + (12 if u > .7 and k % 2 else 0), .4, .5), .045 + .045 * u, rng.uniform(-.9, .9))   # les fenêtres s'allument
x = sweep(2.2, 140, 5200, .5, 1.3); u = lin(x); put(fx, 13.8, x * u ** 1.6 * np.clip((1 - u) * 30, 0, 1), .38); put(fx, 16.0, impact(3.0, 36), .70)
wind = np.stack([filt(noise(5.), 'band', [180, 1500]) for _ in range(2)]); q = np.arange(wind.shape[1]) / SR; put(fx, 15.9, wind * np.minimum(1, q / 1.2) * np.clip((4.9 - q) / 1.2, 0, 1), .07)   # l'air, en hauteur
q = T_(5.); w = np.stack([filt(noise(5.), 'band', [260, 6500]) for _ in range(2)]); near = np.exp(-((q - 2.35) / .85) ** 2); put(fx, 20.4, w * (.05 + .20 * near) * np.minimum(1, q / .3) * np.clip((4.6 - q) / 1.0, 0, 1), .50)   # la cascade, au plus près quand la caméra passe le bord (vers 22,8 s), et qui s'entend encore au début
put(fx, 20.5, impact(2.0, 40), .45); x = sweep(1.1, 260, 4200, .55, 1.); u = lin(x); put(fx, 22.9, x * u ** 1.5 * np.clip((1 - u) * 20, 0, 1), .24)
# ── mélange ──
duck = np.ones(TOT)
for t in kicks: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .30 * np.exp(-np.arange(n) / SR / .12))
hall, room = ir(3.4, 170, 3800), ir(1.1, 250, 7000); arpd = arp + .55 * pingpong(arp, .375, .5)
mus = (pads * duck + .40 * verb(pads, hall)) + bass * duck + arpd * duck + .45 * verb(arpd, hall) + drums + .12 * verb(drums, room) + big + .30 * verb(big, hall) + lead + .60 * verb(lead, hall); fxs = fx + .28 * verb(fx, hall)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
SEG = [(0, 2, -1.2), (2, 5, -1.), (5, 6, -2.6), (6, 7.6, -2.4), (7.6, 9.5, -2.6), (9.5, 11, -1.6), (11, 12.5, -.8), (12.5, 14, 0.), (14, 15, -.2), (15, 16, .8), (16, 18.5, 1.4), (18.5, 20.5, 1.3), (20.5, 22.5, .3), (22.5, 24, -.2)]
m = mus + 1.5 * fxs; lvl = [db(np.sqrt((m[:, int(a * SR):int(b * SR)] ** 2).mean())) for a, b, _ in SEG]; ref = np.mean([l - c for l, (_, _, c) in zip(lvl, SEG)]); G = [max(-5, min(6, c + ref - l)) for l, (_, _, c) in zip(lvl, SEG)]
P = [(x, g) for (a, b, _), g in zip(SEG, G) for x in (a + .15, b - .15)]; g0 = (G[0] + G[-1]) / 2; P = [(0, g0)] + P + [(DUR, g0)]; ride = 10 ** (np.interp(tt, [p[0] for p in P], [p[1] for p in P]) / 20); mus = mus * ride; fxs = fxs * 1.5 * ride; print('corrections (dB)', [round(g, 1) for g in G])
mus = np.tanh(mus * 1.05) / 1.05; g = 1.; m = mus + fxs
for _ in range(5): y = limit(m * g, 10 ** (-1.6 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.6 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9))
write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}'); print('niveau par seconde', [round(db(np.sqrt((y[:, i * SR:(i + 1) * SR] ** 2).mean())), 1) for i in range(int(DUR))])
