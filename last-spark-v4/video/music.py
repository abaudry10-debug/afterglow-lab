# Musique et effets de la version 3, entièrement synthétisés.  python3 music.py DOSSIER -> music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm. Une couche de plus à chaque étincelle : 0 = une boîte à musique seule ; 1 = basse et arpège ; 2 = batterie ; 3 = thème ;
# le Cœur ouvre tout en ré majeur ; la touche R défait la musique, qui retombe sur la boîte à musique du début : la fin déborde sur le début, boucle.
import sys, os
from synth import *
from timeline import DUR, SHOTS, HIT
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True); N = int(DUR * SR); PADN = 6 * SR; TOT = N + PADN
bus = lambda: np.zeros((2, TOT), np.float32); H1, H2, H3, HH, HS = [HIT[k] for k in ('bloom', 'tide', 'ember', 'heart', 'sleep')]; HH = round(HH * 2) / 2
# (début, fin, basse, accord)
CH = [(0, 2, 38, (62, 65, 69, 76)), (2, 4, 34, (62, 65, 70, 74)), (4, 5.5, 41, (60, 65, 69, 72)), (5.5, 6.5, 36, (60, 64, 67, 74)), (6.5, 8.5, 38, (62, 65, 69, 74)), (8.5, 9.5, 34, (62, 65, 70, 74)), (9.5, 10.5, 36, (60, 64, 67, 72)), (10.5, 12, 41, (60, 65, 69, 76)), (12, 13, 36, (60, 64, 67, 74)),
      (13, 15, 33, (62, 64, 69, 76)), (15, 17, 38, (62, 66, 69, 78)), (17, 18.5, 43, (62, 67, 71, 78)), (18.5, 19.5, 45, (61, 64, 69, 76)), (19.5, 20.5, 38, (62, 66, 69, 74)), (20.5, 22.5, 38, (62, 65, 69, 76))]
BREAK, BACK = 13, 20.5      # le Cœur tremble (plus de batterie) ; la touche R (la musique se défait)
chord = lambda t: next(c for c in CH if c[0] <= t < c[1])
pads, box, arp, bass, drums, lead, big, fx = [bus() for _ in range(8)]
for a, b, r, c in CH:
    lv, cut = (.42, [500, 900]) if a < H1 else (.72, [900, 2400]) if a < H2 else (.80, [1100, 2600]) if a < H3 else (.85, [1300, 3200]) if a < BREAK else (.75, [500, 2200]) if a < HH else (1., [4200, 2800]) if a < BACK else (.42, [1400, 300, 500])
    d = b - a + .5; put(pads, a, pad(c, d, cut, .04 if a in (H1, HH) else .25, .5), .30 * lv)
put(pads, BREAK, pad((57, 69, 76, 81), 2.0, [400, 5200], 1.5, .05), .22)
# boîte à musique : trois notes montantes, comme les trois étincelles ; elle ouvre et referme le clip
def music_box(m, t, g, pan=0.): put(box, t, bell(m, 1.5, .5) + .25 * bell(m + 12, 1.5, .3), .44 * g, pan)
for t, m, g in [(0, 86, 1.), (.5, 89, .9), (1.0, 93, 1.), (1.5, 88, .7), (1.75, 91, .7), (20.75, 93, .5), (21.0, 89, .55), (21.5, 86, .6), (22.0, 81, .7), (22.25, 85, .8)]: music_box(m, t, g, .4 * math.sin(m * 1.3)); music_box(m - 12, t, g * .45, -.3)
# basse
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t)
    if t < H1 or BREAK <= t < HH or t >= BACK or (t < H2 and k % 2): continue
    g = .62 if t < H2 else .80 if t < H3 else .95 if t < BREAK else 1.; g *= 1 if k % 2 == 0 else .65; d = .42 if t < H2 else .27; n = r if r >= 34 else r + 12; u = T_(d); x = saws((n, n + 12), d, np.array([1900, 700, 350]), det=.05, voices=2, maxp=24).mean(axis=0)[:len(u)] * .9 + np.sin(TAU * hz(n) * u) * .5
    put(bass, t, x * np.minimum(1, u / .004) * np.exp(-u / (d * .6)) * np.clip((d - u) / .03, 0, 1), .36 * g)
# arpège de verre
PAT = [0, 2, 4, 1, 3, 5, 2, 4]
for k in range(int(DUR * 8)):
    t = k / 8; a, b, r, c = chord(t)
    if t < H1 or BREAK <= t < HH or t >= BACK or (t < 4.5 and k % 2): continue
    m = (*c, c[0] + 12, c[1] + 12)[PAT[k % 8]] + 12; g = .34 if t < H2 else .40 if t < BREAK else .48; put(arp, t, bell(m, .6, .8), .42 * g * [1, .6, .8, .6][k % 4], math.sin(k * 1.7) * .6)
for k in range(16): t = BREAK + k / 8; put(arp, t, bell((69, 74, 76, 81)[k % 4] + 12 * (k // 8), .5, .8), .05 + .012 * k, .6 * (-1) ** k)
# percussions : une couche de plus à chaque étincelle
K = [H1 + .5 + k for k in range(4)] + [H2 + .5 * k for k in range(13)] + [HH + .5 * k for k in range(11)]
for t in K: put(drums, t, kick(), .30 if t < H2 else .46 if t < BREAK else .58)
for t in [7, 8, 9, 10, 11, 12, 12.75]: put(drums, t, clap(), .30 if t < H3 else .38)
for t in [15.5, 16.5, 17.5, 18.5, 19.5, 20.25]: put(drums, t, clap(), .50)
for k in range(int((BREAK - 4) * 8)): t = 4 + k / 8; put(drums, t, hat(.03 if k % 4 != 2 or t < H3 else .09), (.10 if t < H2 else .22 if t < H3 else .28) * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for k in range(int(5.5 * 8)): put(drums, HH + k / 8, hat(.03 if k % 4 != 2 else .10), .34 * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for t, f, g in [(H1, 52, .7), (5.5, 54, .5), (H2, 50, .85), (9.25, 62, .5), (9.5, 56, .6), (H3, 48, .9), (12.75, 64, .6), (BREAK, 52, .8), (HH, 44, 1.1), (16, 50, .6), (16.5, 52, .9), (17, 48, .8), (18.5, 54, .7), (19.5, 48, .8), (BACK, 50, .8)]: put(big, t, taiko(f), .42 * g)
for k in range(22): put(big, BREAK + .3 + 1.52 * (1 - (1 - k / 22) ** 1.25), taiko(52 + 1.8 * k, .45), .04 + .34 * (k / 22) ** 1.5, .3 * (-1) ** k)
# thème : il n'entre qu'à la troisième étincelle
def voice(m, d, g, t0):
    n = int((d + .35) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 5.1 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.25 * (1 / (1 + (h * hz(m) / 5200) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .07) * np.clip((d + .35 - t) / .35, 0, 1), .11 * g)
for t0, m, d in [(H2, 74, 1.), (H2 + 1, 77, .5), (H2 + 1.5, 76, .5), (8.5, 74, 1.)]: voice(m, d, .42, t0)
for t0, m, d in [(H3, 81, .75), (H3 + .75, 79, .25), (H3 + 1, 77, .5), (12, 79, .5), (12.5, 76, .5)]: voice(m, d, .85, t0)
for t0, m, d in [(15, 78, 1.), (16, 81, .5), (16.5, 86, .5), (17, 83, .5), (17.5, 86, .5), (18, 90, .5), (18.5, 88, .5), (19, 85, .5), (19.5, 86, 1.)]: voice(m, d, 1., t0); voice(m - 12, d, .7, t0)
# ── effets : chacun suit une image ──
def pluck(t, m, g, pan=0.): put(fx, t, bell(m, .5, .6), g, pan)
def chirp(t, f0, f1, g, pan, d=.13): u = T_(d); put(fx, t, np.sin(TAU * np.cumsum(f0 * (f1 / f0) ** (u / d)) / SR) * np.sin(np.pi * u / d) ** 1.2, g, pan)   # un galet ouvre les yeux
def ticks(t0, d, g):   # le curseur de Godot avance
    for k in range(26): q = (k / 26) ** .62; put(fx, t0 + d * q, filt(noise(.02), 'band', [2600, 8000]) * np.exp(-T_(.02) * 260) + .4 * np.sin(TAU * (900 + 900 * q) * T_(.02)) * np.exp(-T_(.02) * 190), g * (1 - .6 * q), .2)
def wire(t, d, g):   # l'onde passe en fil de fer : frisson électrique qui s'éloigne
    x = sweep(d, 6200, 900, .35, .7); u = np.arange(len(x)) / SR; put(fx, t, x * np.exp(-u * 2.2 / d) * (.6 + .4 * np.sin(TAU * 34 * u)) * np.minimum(1, u / .02), g)
chirp(.42, 520, 980, .16, -.6); chirp(.60, 640, 1250, .14, .6); x = sweep(1.6, 500, 2600, .5); put(fx, .1, x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5, .10)
for h, snd, ding, col in ((H1, s_bloom, 86, 0), (H2, s_tide, 90 - 1, 1), (H3, s_ember, 93, 2)):
    put(fx, h - .62, s_charge(), .8); put(fx, h, snd(), (.95, 1.05, 1.05)[col]); wire(h + .02, (2.2, 1.9, 1.6)[col], (.26, .30, .34)[col]); ticks(h + .05, (2.6, 2.1, 1.6)[col], .16)
    chirp(h + .05, 700, 2600, .10, 0, .36); put(fx, h + .42, bell(ding, 1.4, .7), .34); put(fx, h + .42, bell(ding + 12, .9, .4), .14)
for k, t in enumerate((.95, 1.10, 1.45, 1.70, 2.05)): u = T_(.5); put(fx, H1 + t, np.sin(TAU * np.cumsum(150 * (1 + .05 * k) * (1 + .9 * u / .5)) / SR) * np.exp(-u * 7) * np.minimum(1, u / .02) + .5 * filt(noise(.5), 'band', [500, 2400]) * np.exp(-u * 9) * np.minimum(1, u / .05), .26, (-.6, .6, -.4, .5, 0)[k]); pluck(H1 + t + .06, (74, 77, 81, 82, 86)[k] + 12, .12, (.5, -.5, .3, -.3, 0)[k])   # les arbres s'ouvrent
for t0, n in ((9.52, 3),):   # les pas du robot
    for k in range(n): u = T_(.08); put(fx, t0 + .16 * k, filt(noise(.08), 'band', [500, 2600]) * np.exp(-u * 60) + .5 * np.sin(TAU * 170 * u) * np.exp(-u * 50), .20, .3)
for k, (t, f) in enumerate(((H2 + .22, 560), (H2 + .38, 700), (H3 + .16, 600), (H3 + .28, 760), (H3 + .42, 880))): chirp(t, f, f * 1.9, .13, .5 * (-1) ** k)
for k in range(40): t = H2 + .5 + 2.3 * k / 40; u = T_(.10); put(fx, t, np.sin(TAU * np.cumsum(rng.uniform(420, 900) * (1 + 1.6 * u / .10)) / SR) * np.sin(np.pi * u / .10) ** 2, .06, rng.uniform(-.8, .8))   # l'eau bouge
put(fx, BREAK, s_ring(), .7); u = T_(1.9); put(fx, BREAK + .1, (np.sin(TAU * 38 * u) + .6 * np.sin(TAU * 57 * u) + .5 * filt(noise(1.9), 'low', 160)) * (u / 1.9) ** 1.6 * (.7 + .3 * np.sin(TAU * 11 * u)), .50)   # le Cœur tremble
put(fx, HIT['heart'] - 1.5, s_heart(), 1.05); wire(SHOTS['dawn'][0], 2.0, .30)
for k in range(24): pluck(SHOTS['dawn'][0] + .1 + 2.2 * (k / 24) ** .9, (74, 78, 81, 86, 90, 93)[k % 6] + (12 if k > 12 else 0), .08, rng.uniform(-.8, .8))
u = T_(1.3); f = 74 * (1 + .55 * np.sin(np.pi * u / 1.3)); put(fx, 17.45, np.tanh(2.2 * sum(np.sin(TAU * h * np.cumsum(f) / SR) / h for h in (1, 2, 3, 4))) * np.sin(np.pi * u / 1.3) ** .8 * (.8 + .2 * np.sin(TAU * 21 * u)), .26, .4)   # la colline ouvre les yeux
x = sweep(1.8, 3800, 420, .6, .8); put(fx, 18.2, x * np.sin(np.pi * np.linspace(0, 1, len(x)) ** .8), .24)
for t, f in ((19.9, 620), (20.05, 760), (20.2, 940)): chirp(t, f, f * 1.8, .12, rng.uniform(-.5, .5))
u = T_(.07); put(fx, HS, filt(noise(.07), 'band', [900, 5200]) * np.exp(-u * 85) + .6 * np.sin(TAU * 210 * u) * np.exp(-u * 60), .55)   # la touche R
x = sweep(1.6, 5200, 160, .5, .9); q = np.linspace(0, 1, len(x)); put(fx, HS + .04, x * (1 - q) ** .6 * np.minimum(1, q * 14) * (.65 + .35 * np.sin(TAU * 15 * (1 - q) ** 2 * 2.4)), .46); u = T_(1.5); put(fx, HS + .04, np.sin(TAU * np.cumsum(520 * 2 ** (-2.6 * u / 1.5)) / SR) * (1 - u / 1.5) ** 1.2 * np.minimum(1, u / .02), .20)
for k, m in enumerate((93, 89, 86)): put(fx, HS + .35 + .37 * k, bell(m, .7, .5), .20)   # le compteur redescend
put(fx, 22.22, bell(98, 1.0, .3), .10)
# ── mélange ──
duck = np.ones(TOT)
for t in K + [H1, H2, H3, HH]: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .42 * np.exp(-np.arange(n) / SR / .11))
hall, room = ir(3.6, 180, 3800), ir(1.1, 250, 7000); arpd = arp + .5 * pingpong(arp, .375, .5); boxd = box + .45 * pingpong(box, .375, .45)
mus = (pads * duck + .35 * verb(pads, hall)) + bass * duck + arpd * duck + .40 * verb(arpd, hall) + boxd + .6 * verb(boxd, hall) + drums + .10 * verb(drums, room) + big + .28 * verb(big, hall) + lead + .55 * verb(lead, hall); fxs = fx + .25 * verb(fx, hall)
def wrap(b): o = b[:, :N].copy(); o[:, :PADN] += b[:, N:N + PADN] * np.exp(-np.arange(PADN) / SR * 1.5); return o
def tone(b): b = filt(b, 'high', 32); return b - .42 * filt(b, 'low', 85, 1) + .40 * filt(b, 'high', 4200, 1)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
ride = np.interp(tt, [0, 1.9, 2, 6.4, 6.5, 10.4, 10.5, 12.9, 13, 14.8, 14.9, 14.95, 15, 20.5, 21.4, 22.5], [.80, .80, 1.35, 1.45, 1.35, 1.45, 1.40, 1.45, 1.05, 1.45, .30, .30, 1.70, 1.70, .95, .80]); gate = np.interp(tt, [0, 14.80, 14.86, 14.95, 14.97, 22.5], [1, 1, .22, .22, 1, 1])   # un souffle de silence avant l'ouverture du Cœur
mus = np.tanh(mus * ride * 1.1) / 1.1 * gate; fxs = fxs * 1.45; m = mus + fxs; g = 1.
for _ in range(5): y = limit(m * g, 10 ** (-1.4 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.4 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9)); write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}'); rms = lambda q, a, b: db(np.sqrt((q[:, int(a * SR):int(b * SR)] ** 2).mean()))
for n, a, b in (('endormi', 0, H1), ('étincelle 1', H1, H2), ('étincelle 2', H2, H3), ('étincelle 3', H3, BREAK), ('le Cœur tremble', BREAK, 14.8), ('aube', 15, 20.5), ('retour', 20.6, 22.5)): print(f'{n:16s} mix {rms(y, a, b):6.1f} dB  musique {rms(mus * k, a, b):6.1f}  effets {rms(fxs * k, a, b):6.1f}')
