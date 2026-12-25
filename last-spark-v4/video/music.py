# Musique et effets de la version 4, entièrement synthétisés.  python3 music.py DOSSIER -> music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm. La musique suit ce qui se passe à l'écran : la forêt apporte la basse et l'arpège ; le curseur à zéro la fait taire ;
# chaque ligne du shader ajoute un instrument (grosse caisse, claquements, charleston) ; les ruines amènent le thème ; le Cœur ouvre tout en ré majeur ;
# la touche R défait la musique, qui retombe sur la boîte à musique du début : la fin déborde sur le début, boucle.
import sys, os
from synth import *
from timeline import DUR, HIT, EDITOR, SLEEPS, WAKES, LAGOON, RUINS, HEART, DAWN, LINES, COLORS, CODE, UNFOLD
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True); N = int(DUR * SR); PADN = 6 * SR; TOT = N + PADN
bus = lambda: np.zeros((2, TOT), np.float32); H1, H2, H3, HH, HS = [HIT[k] for k in ('bloom', 'tide', 'ember', 'heart', 'sleep')]; HH = round(HH * 2) / 2
# (début, fin, basse, accord)
CH = [(0, 1.5, 38, (62, 65, 69, 76)), (1.5, 4, 34, (62, 65, 70, 74)), (4, 5, 41, (60, 65, 69, 72)), (5, 6, 33, (60, 64, 69, 72)), (6, 7.5, 41, (60, 65, 69, 76)), (7.5, 9, 38, (62, 65, 69, 74)), (9, 10, 34, (62, 65, 70, 74)), (10, 11, 41, (60, 65, 69, 76)), (11, 12.5, 36, (60, 64, 67, 74)),
      (12.5, 13.5, 38, (62, 65, 69, 74)), (13.5, 14, 34, (62, 65, 70, 77)), (14, 14.5, 41, (60, 65, 69, 76)), (14.5, 15, 36, (60, 64, 67, 74)), (15, 17.5, 33, (62, 64, 69, 76)), (17.5, 19.5, 38, (62, 66, 69, 78)), (19.5, 21, 43, (62, 67, 71, 78)), (21, 22, 45, (61, 64, 69, 76)), (22, 22.5, 38, (62, 66, 69, 74)), (22.5, 24.5, 38, (62, 65, 69, 76))]
BREAK, BACK = HEART, HS      # le Cœur tremble (plus de batterie) ; la touche R (la musique se défait)
Z0, Z1 = 5, 6                # dans l'éditeur, le curseur est à zéro : presque plus rien
hush = lambda t: Z0 <= t < Z1
chord = lambda t: next(c for c in CH if c[0] <= t < c[1])
pads, box, arp, bass, drums, lead, big, fx = [bus() for _ in range(8)]
for a, b, r, c in CH:
    lv, cut = (.42, [500, 900]) if a < H1 or a == Z0 else (.72, [900, 2400]) if a < H2 else (.80, [1100, 2600]) if a < H3 else (.85, [1300, 3200]) if a < BREAK else (.75, [500, 2200]) if a < HH else (1., [4200, 2800]) if a < BACK else (.42, [1400, 300, 500])
    d = b - a + .5; put(pads, a, pad(c, d, cut, .04 if a in (H1, HH) else .25, .5), .30 * lv)
put(pads, BREAK, pad((57, 69, 76, 81), 2.0, [400, 5200], 1.5, .05), .22)
# boîte à musique : trois notes montantes, comme les trois étincelles ; elle ouvre et referme le clip
def music_box(m, t, g, pan=0.): put(box, t, bell(m, 1.5, .5) + .25 * bell(m + 12, 1.5, .3), .44 * g, pan)
for t, m, g in [(0, 86, 1.), (.5, 89, .9), (1.0, 93, 1.), (1.25, 91, .7), (5.0, 93, .6), (5.25, 89, .5), (5.5, 88, .6), (22.75, 93, .5), (23.0, 89, .55), (23.5, 86, .6), (24.0, 81, .7), (24.25, 85, .8)]: music_box(m, t, g, .4 * math.sin(m * 1.3)); music_box(m - 12, t, g * .45, -.3)
# basse
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t)
    if t < H1 or hush(t) or BREAK <= t < HH or t >= BACK or (t < LINES[1] and k % 2): continue
    g = .62 if t < H2 else .80 if t < H3 else .95 if t < BREAK else 1.; g *= 1 if k % 2 == 0 else .65; d = .42 if t < H2 else .27; n = r if r >= 34 else r + 12; u = T_(d); x = saws((n, n + 12), d, np.array([1900, 700, 350]), det=.05, voices=2, maxp=24).mean(axis=0)[:len(u)] * .9 + np.sin(TAU * hz(n) * u) * .5
    put(bass, t, x * np.minimum(1, u / .004) * np.exp(-u / (d * .6)) * np.clip((d - u) / .03, 0, 1), .36 * g)
# arpège de verre
PAT = [0, 2, 4, 1, 3, 5, 2, 4]
for k in range(int(DUR * 8)):
    t = k / 8; a, b, r, c = chord(t)
    if t < H1 or hush(t) or BREAK <= t < HH or t >= BACK or (t < H2 and k % 2): continue
    m = (*c, c[0] + 12, c[1] + 12)[PAT[k % 8]] + 12; g = .34 if t < H2 else .40 if t < BREAK else .48; put(arp, t, bell(m, .6, .8), .42 * g * [1, .6, .8, .6][k % 4], math.sin(k * 1.7) * .6)
for k in range(20): t = BREAK + k / 8; put(arp, t, bell((69, 74, 76, 81)[k % 4] + 12 * (k // 10), .5, .8), .05 + .010 * k, .6 * (-1) ** k)
# percussions : chaque ligne du shader réactivée ajoute une couche
K = [2, 3, 6, 6.5, 7, H2, 8, 8.5] + [LINES[0] + .5 * k for k in range(12)] + [HH + .5 * k for k in range(10)]
for t in K: put(drums, t, kick(), .30 if t < H2 else .36 if t < LINES[0] else .46 if t < BREAK else .58)
for t in [LINES[1], 11, 12, 13, 14, 14.75]: put(drums, t, clap(), .30 if t < H3 else .38)
for t in [18, 19, 20, 21, 22, 22.25]: put(drums, t, clap(), .50)
for k in range(int((BREAK - LINES[2]) * 8)): t = LINES[2] + k / 8; put(drums, t, hat(.03 if k % 4 != 2 or t < H3 else .09), (.20 if t < H3 else .28) * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for k in range(int(5 * 8)): put(drums, HH + k / 8, hat(.03 if k % 4 != 2 else .10), .34 * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for t, f, g in [(H1, 52, .7), (EDITOR, 54, .5), (Z1, 50, .6), (7, 56, .5), (H2, 50, .85), (LINES[0], 54, .6), (LINES[1], 52, .6), (LINES[2], 48, .8), (12, 60, .5), (H3, 48, .9), (COLORS[0], 56, .6), (COLORS[1], 60, .6), (COLORS[2], 50, .8), (14.75, 64, .6), (BREAK, 52, .8), (HH, 44, 1.1), (18.5, 50, .6), (19, 52, .9), (19.5, 48, .8), (21, 54, .7), (22, 48, .8), (BACK, 50, .8)]: put(big, t, taiko(f), .42 * g)
for t in CODE: put(big, t, taiko(58, .6), .26)      # chaque ligne du script du Cœur
for k in range(18): put(big, CODE[3] + .05 + 1.32 * (1 - (1 - k / 18) ** 1.25), taiko(52 + 2.2 * k, .45), .05 + .34 * (k / 18) ** 1.5, .3 * (-1) ** k)
# thème : il n'entre qu'à la troisième étincelle
def voice(m, d, g, t0):
    n = int((d + .35) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 5.1 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.25 * (1 / (1 + (h * hz(m) / 5200) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .07) * np.clip((d + .35 - t) / .35, 0, 1), .11 * g)
for t0, m, d in [(H2, 74, 1.), (LINES[0], 77, .5), (LINES[0] + .5, 76, .5), (LINES[1], 74, 1.), (LINES[2], 79, .5), (LINES[2] + .5, 76, .75)]: voice(m, d, .42, t0)
for t0, m, d in [(H3, 81, .5), (H3 + .5, 79, .5), (COLORS[0], 82, .5), (COLORS[1], 84, .5), (COLORS[2], 79, .5)]: voice(m, d, .85, t0)
for t0, m, d in [(0, 78, 1.), (1, 81, .5), (1.5, 86, .5), (2, 83, .5), (2.5, 86, .5), (3, 90, .5), (3.5, 88, .5), (4, 85, .5), (4.5, 86, .5)]: voice(m, d, 1., HH + t0); voice(m - 12, d, .7, HH + t0)
# ── effets : chacun suit une image ──
def pluck(t, m, g, pan=0.): put(fx, t, bell(m, .5, .6), g, pan)
def chirp(t, f0, f1, g, pan, d=.13): u = T_(d); put(fx, t, np.sin(TAU * np.cumsum(f0 * (f1 / f0) ** (u / d)) / SR) * np.sin(np.pi * u / d) ** 1.2, g, pan)   # un galet ouvre les yeux
def ticks(t0, d, g):   # le curseur de Godot avance
    for k in range(26): q = (k / 26) ** .62; put(fx, t0 + d * q, filt(noise(.02), 'band', [2600, 8000]) * np.exp(-T_(.02) * 260) + .4 * np.sin(TAU * (900 + 900 * q) * T_(.02)) * np.exp(-T_(.02) * 190), g * (1 - .6 * q), .2)
def wire(t, d, g):   # l'onde passe en fil de fer : frisson électrique qui s'éloigne
    x = sweep(d, 6200, 900, .35, .7); u = np.arange(len(x)) / SR; put(fx, t, x * np.exp(-u * 2.2 / d) * (.6 + .4 * np.sin(TAU * 34 * u)) * np.minimum(1, u / .02), g)
def slider(t0, d, f0, f1, g):   # dans l'éditeur, le curseur glisse
    for k in range(18): q = k / 17; u = T_(.022); put(fx, t0 + d * (q * q * (3 - 2 * q)), filt(noise(.022), 'band', [2600, 8000]) * np.exp(-u * 240) + .5 * np.sin(TAU * f0 * (f1 / f0) ** q * u) * np.exp(-u * 170), g, .2)
def click(t0, g=.5): u = T_(.05); put(fx, t0, filt(noise(.05), 'band', [900, 5200]) * np.exp(-u * 110) + .5 * np.sin(TAU * 190 * u) * np.exp(-u * 70), g)      # une touche du clavier
x = sweep(1.3, 500, 2600, .5); put(fx, .1, x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5, .10)
for h, snd, ding, col in ((H1, s_bloom, 86, 0), (H2, s_tide, 90 - 1, 1), (H3, s_ember, 93, 2)):
    put(fx, h - .62, s_charge(), .8); put(fx, h, snd(), (.95, 1.05, 1.05)[col]); wire(h + .02, (2.2, 1.9, 1.6)[col], (.26, .30, .34)[col]); ticks(h + .05, (2.3, .5, .4)[col], .16)
    chirp(h + .05, 700, 2600, .10, 0, .36); put(fx, h + .42, bell(ding, 1.4, .7), .34); put(fx, h + .42, bell(ding + 12, .9, .4), .14)
for k, t in enumerate((.95, 1.10, 1.45, 1.70, 2.05)): u = T_(.5); put(fx, H1 + t, np.sin(TAU * np.cumsum(150 * (1 + .05 * k) * (1 + .9 * u / .5)) / SR) * np.exp(-u * 7) * np.minimum(1, u / .02) + .5 * filt(noise(.5), 'band', [500, 2400]) * np.exp(-u * 9) * np.minimum(1, u / .05), .26, (-.6, .6, -.4, .5, 0)[k]); pluck(H1 + t + .06, (74, 77, 81, 82, 86)[k] + 12, .12, (.5, -.5, .3, -.3, 0)[k])   # les arbres s'ouvrent
# la caméra recule jusqu'à la fenêtre de Godot, le curseur descend à zéro, remonte, et on replonge dans la vue 3D
put(fx, EDITOR - .05, sweep(.75, 3800, 300, .5, .8), .20); slider(SLEEPS[0], .75, 1700, 420, .18); put(fx, SLEEPS[0], sweep(.9, 2400, 180, .5, .8), .15); slider(WAKES[0], .6, 420, 2100, .20); put(fx, WAKES[0], sweep(.8, 300, 4200, .5), .15); x = sweep(.6, 400, 6500, .5, 1.3); put(fx, 6.45, x * up(.6)[:len(x)], .26)
put(fx, 6.98, sweep(.5, 5200, 500, .5, .8), .16); put(fx, LAGOON - .1, sweep(.4, 900, 3800, .5), .10)
# les trois lignes du shader, puis les trois couleurs
bub = s_tide()[:, :int(1.3 * SR)] * np.clip((1.3 - T_(1.3)) / .5, 0, 1)
for t0, x, g in ((LINES[0], glass([62, 69, 74, 77], .05, 1.6, .6), .40), (LINES[1], bub, .42), (LINES[2], s_bloom()[:, :int(2.2 * SR)], .50)): click(t0 - .03); put(fx, t0, x, g)
for t0, n in zip(COLORS, ((74, 77, 82), (77, 81, 84), (72, 79, 86))): click(t0 - .02, .35); put(fx, t0, glass(n, .03, 1.2, .9), .36); chirp(t0, 900, 2400, .08, 0, .25)
for t0 in CODE: click(t0 - .02, .45)
for k, (t, f) in enumerate(((H2 + .22, 560), (H2 + .38, 700), (H3 + .16, 600), (H3 + .28, 760), (H3 + .42, 880))): chirp(t, f, f * 1.9, .13, .5 * (-1) ** k)
for k in range(40): t = LINES[1] + 1.6 * k / 40; u = T_(.10); put(fx, t, np.sin(TAU * np.cumsum(rng.uniform(420, 900) * (1 + 1.6 * u / .10)) / SR) * np.sin(np.pi * u / .10) ** 2, .06, rng.uniform(-.8, .8))   # l'eau bouge
put(fx, HIT['ring'], s_ring(), .7); u = T_(1.4); put(fx, CODE[3], (np.sin(TAU * 38 * u) + .6 * np.sin(TAU * 57 * u) + .5 * filt(noise(1.4), 'low', 160)) * (u / 1.4) ** 1.6 * (.7 + .3 * np.sin(TAU * 11 * u)), .50)   # le Cœur tremble
put(fx, HIT['heart'] - 1.5, s_heart(), 1.05); wire(DAWN, 2.0, .30); ticks(DAWN + .3, 1.2, .12); put(fx, UNFOLD - .05, sweep(.45, 700, 3400, .5), .12)      # l'inspecteur s'ouvre
for k in range(24): pluck(DAWN + .1 + 2.2 * (k / 24) ** .9, (74, 78, 81, 86, 90, 93)[k % 6] + (12 if k > 12 else 0), .08, rng.uniform(-.8, .8))
u = T_(1.3); f = 74 * (1 + .55 * np.sin(np.pi * u / 1.3)); put(fx, DAWN + .35, np.tanh(2.2 * sum(np.sin(TAU * h * np.cumsum(f) / SR) / h for h in (1, 2, 3, 4))) * np.sin(np.pi * u / 1.3) ** .8 * (.8 + .2 * np.sin(TAU * 21 * u)), .26, .4)   # la colline ouvre les yeux
x = sweep(1.8, 3800, 420, .6, .8); put(fx, DAWN + 1.1, x * np.sin(np.pi * np.linspace(0, 1, len(x)) ** .8), .24)
for t, f in ((21.8, 620), (21.95, 760), (22.1, 940)): chirp(t, f, f * 1.8, .12, rng.uniform(-.5, .5))
u = T_(.07); put(fx, HS, filt(noise(.07), 'band', [900, 5200]) * np.exp(-u * 85) + .6 * np.sin(TAU * 210 * u) * np.exp(-u * 60), .55)   # la touche R
x = sweep(1.6, 5200, 160, .5, .9); q = np.linspace(0, 1, len(x)); put(fx, HS + .04, x * (1 - q) ** .6 * np.minimum(1, q * 14) * (.65 + .35 * np.sin(TAU * 15 * (1 - q) ** 2 * 2.4)), .46); u = T_(1.5); put(fx, HS + .04, np.sin(TAU * np.cumsum(520 * 2 ** (-2.6 * u / 1.5)) / SR) * (1 - u / 1.5) ** 1.2 * np.minimum(1, u / .02), .20)
for k, m in enumerate((93, 89, 86)): put(fx, HS + .35 + .37 * k, bell(m, .7, .5), .20)   # les quatre curseurs redescendent
put(fx, 24.22, bell(98, 1.0, .3), .10)
# ── mélange ──
duck = np.ones(TOT)
for t in K + [H1, H2, H3, HH]: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .42 * np.exp(-np.arange(n) / SR / .11))
hall, room = ir(3.6, 180, 3800), ir(1.1, 250, 7000); arpd = arp + .5 * pingpong(arp, .375, .5); boxd = box + .45 * pingpong(box, .375, .45)
mus = (pads * duck + .35 * verb(pads, hall)) + bass * duck + arpd * duck + .40 * verb(arpd, hall) + boxd + .6 * verb(boxd, hall) + drums + .10 * verb(drums, room) + big + .28 * verb(big, hall) + lead + .55 * verb(lead, hall); fxs = fx + .25 * verb(fx, hall)
def wrap(b): o = b[:, :N].copy(); o[:, :PADN] += b[:, N:N + PADN] * np.exp(-np.arange(PADN) / SR * 1.5); return o
def tone(b): b = filt(b, 'high', 32); return b - .42 * filt(b, 'low', 85, 1) + .40 * filt(b, 'high', 4200, 1)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
ride = np.interp(tt, [0, 1.45, 1.5, 4.9, 5.05, 5.9, 6.0, 7.45, 7.5, 12.45, 12.5, 14.9, 15, 17.3, 17.4, 17.45, 17.5, 22.5, 23.4, 24.5], [.80, .80, 1.30, 1.35, .60, .60, 1.25, 1.35, 1.30, 1.45, 1.40, 1.45, 1.05, 1.45, .30, .30, 1.70, 1.70, .95, .80]); gate = np.interp(tt, [0, 17.30, 17.36, 17.45, 17.47, 24.5], [1, 1, .22, .22, 1, 1])   # un souffle de silence avant l'ouverture du Cœur
mus = np.tanh(mus * ride * 1.1) / 1.1 * gate; fxs = fxs * 1.45; m = mus + fxs; g = 1.
for _ in range(5): y = limit(m * g, 10 ** (-1.4 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.4 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9)); write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}'); rms = lambda q, a, b: db(np.sqrt((q[:, int(a * SR):int(b * SR)] ** 2).mean()))
for n, a, b in (('endormi', 0, H1), ('forêt', H1, 4), ('éditeur', 4, 7), ('  à zéro', 5.2, 5.9), ('puits', H2, 9), ('ligne 1', 9, 10), ('ligne 2', 10, 11), ('ligne 3', 11, 12), ('ruines', H3, BREAK), ('script du Cœur', BREAK, 17.3), ('aube', 17.5, BACK), ('retour', BACK + .1, DUR)): print(f'{n:16s} mix {rms(y, a, b):6.1f} dB  musique {rms(mus * k, a, b):6.1f}  effets {rms(fxs * k, a, b):6.1f}')
