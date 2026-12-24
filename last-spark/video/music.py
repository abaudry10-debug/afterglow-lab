# Musique et effets de l'épisode 02, entièrement synthétisés.  python3 music.py DOSSIER -> music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm, ré mineur qui s'ouvre en ré majeur quand le Cœur s'éveille. Les sons des sources sont ceux du jeu (synth.py). La fin déborde sur le début : boucle.
import sys, os
from synth import *
from timeline import DUR, SEG, HIT, STEPS, CODE, when
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True); N = int(DUR * SR); PADN = 6 * SR; TOT = N + PADN
bus = lambda: np.zeros((2, TOT), np.float32)
def pingpong(b, d, fb=.45, n=6):
    o = np.zeros_like(b); m = b.mean(axis=0); s = int(d * SR)
    for k in range(1, n): o[k % 2, k * s:] += m[:-k * s] * fb ** k
    return o
# (début, fin, basse, accord)
CH = [(0, 3, 38, (62, 65, 69, 76)), (3, 6, 34, (58, 62, 65, 69)), (6, 8, 43, (58, 62, 65, 70)), (8, 10, 45, (57, 60, 64, 67)), (10, 11, 36, (60, 64, 67, 74)), (11, 13, 41, (60, 65, 69, 72)), (13, 15, 36, (60, 64, 67, 74)), (15, 16.5, 43, (58, 62, 65, 70)),
      (16.5, 18.5, 34, (62, 65, 69, 74)), (18.5, 19.5, 36, (60, 64, 67, 72)), (19.5, 20.5, 41, (60, 65, 69, 76)), (20.5, 22, 33, (62, 64, 69, 76)), (22, 24, 38, (62, 66, 69, 78)), (24, 25, 43, (62, 67, 71, 78)), (25, 26, 45, (61, 64, 69, 76)), (26, 27, 38, (62, 66, 69, 74))]
chord = lambda t: next(c for c in CH if c[0] <= t < c[1])
pads, arp, bass, drums, lead, big, fx = [bus() for _ in range(7)]
for a, b, r, c in CH:
    lv, cut = (.9, [900, 3000]) if a < 3 else (.8, [1800, 600]) if a < 6 else (.55, [700, 1500]) if a < 11 else (.75, [1000, 2400]) if a < 16 else (.85, [1300, 3000]) if a < 20.5 else (.7, [500, 1400]) if a < 22 else (1., [4000, 2600])
    d = b - a + .5; put(pads, a, pad(c, d, cut, .04 if a in (0, 22) else .22, .5), .30 * lv)
# basse : croches qui respirent, tenue pendant le prompt, silence avant l'éveil
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t)
    if t < .5 or 3 <= t < 6 or 20.5 <= t < 22 or (t < 11 and k % 2) or t > 26.4: continue
    g = (.5 if t < 3 else .55 if t < 11 else .8 if t < 20.5 else 1.) * (1 if k % 2 == 0 else .65); d = .42 if t < 11 else .27; n = r if r >= 34 else r + 12; u = T_(d); x = saws((n, n + 12), d, np.array([1900, 700, 350]), det=.05, voices=2, maxp=24).mean(axis=0)[:len(u)] * .9 + np.sin(TAU * hz(n) * u) * .5
    put(bass, t, x * np.minimum(1, u / .004) * np.exp(-u / (d * .6)) * np.clip((d - u) / .03, 0, 1), .36 * g)
put(bass, 3, pad((34, 46), 3.0, [500, 260], .1, .5), .22)
# arpège de verre
PAT = [0, 2, 4, 1, 3, 5, 2, 4]
for k in range(int(DUR * 8)):
    t = k / 8; a, b, r, c = chord(t)
    if 3 <= t < 6 or 20.5 <= t < 22 or t < .5 or t > 26.6 or (t < 11 and k % 2): continue
    m = (*c, c[0] + 12, c[1] + 12)[PAT[k % 8]] + 12; g = .34 if t < 11 else .40 if t < 20.5 else .46; put(arp, t, bell(m, .6, .8), .42 * g * [1, .6, .8, .6][k % 4], math.sin(k * 1.7) * .6)
# percussions : une couche de plus à chaque partie
K = [6 + k for k in range(5)] + [11 + .5 * k for k in range(19)] + [22 + k * .5 for k in range(9)]
for t in K: put(drums, t, kick(), .40 if t < 11 else .48 if t < 22 else .56)
for t in [k + .5 for k in range(11, 20)]: put(drums, t, clap(), .30)
for t in [22.5, 23.5, 24.5, 25.5]: put(drums, t, clap(), .48)
for k in range(8 * 5): put(drums, 6 + k / 8, hat(.03), .12 + .10 * k / 40, .3 if k % 2 else -.2) if k % 2 == 0 else None
for k in range(int(9.5 * 8)): put(drums, 11 + k / 8, hat(.03 if k % 4 != 2 else .08), .26 * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for k in range(int(4.4 * 8)): put(drums, 22 + k / 8, hat(.03 if k % 4 != 2 else .10), .34 * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for t, f, g in [(6, 52, .7), (10.5, 58, .4), (10.75, 66, .5), (11, 52, .7), (15, 50, .7), (18.5, 54, .6), (22, 46, 1.), (23, 50, .7), (24, 50, .9), (24.75, 62, .5), (25, 50, .9), (26, 48, .8)]: put(big, t, taiko(f), .42 * g)
for k in range(14): put(big, 20.6 + 1.4 * (1 - (1 - k / 14) ** 1.15), taiko(56 + 2 * k, .5), .06 + .30 * (k / 14) ** 1.4, .3 * (-1) ** k)
# thème
def voice(m, d, g, t0):
    n = int((d + .35) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 5.1 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.25 * (1 / (1 + (h * hz(m) / 5200) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .07) * np.clip((d + .35 - t) / .35, 0, 1), .11 * g)
for t0, m, d in [(1.0, 69, .5), (1.5, 74, .5), (2.0, 77, .5), (2.5, 76, .5), (16.5, 77, 1.), (17.5, 74, 1.), (18.5, 76, .5), (19.0, 79, .5), (19.5, 81, 1.)]: voice(m, d, .7, t0)
for t0, m, d in [(22, 78, 1.), (23, 81, .5), (23.5, 86, .5), (24, 83, .5), (24.5, 86, .5), (25, 85, .5), (25.5, 88, .5), (26, 90, .9)]: voice(m, d, 1., t0); voice(m - 12, d, .7, t0)
# ── effets : chacun suit une image ──
put(fx, HIT['hook'] - .62, s_charge(), .7); put(fx, HIT['hook'], s_bloom(), 1.0)
x = sweep(2.9, 3400, 220, .5, .8); q = np.linspace(0, 1, len(x)); put(fx, 3.0, x * (1 - q) ** .5 * np.minimum(1, q * 25) * (.65 + .35 * np.sin(TAU * 13 * q * q * 2)), .32)
for k in range(44): u = T_(.035); put(fx, 3.33 + 2.0 * k / 44 + rng.uniform(-.012, .012), filt(noise(.035), 'band', [1800, 6500]) * np.exp(-u * 190) + .5 * np.sin(TAU * 190 * u) * np.exp(-u * 120), rng.uniform(.08, .13), rng.uniform(-.25, .25))
put(fx, 5.5, bell(86, .6, .4), .12); x = sweep(.55, 300, 5000, .4); put(fx, 5.46, x * up(.55)[:len(x)], .28)
for i, (T, w) in enumerate(STEPS): t = when('build', T); put(fx, t, filt(noise(.05), 'band', [1200, 5200]) * np.exp(-T_(.05) * 120), .22); put(fx, t, bell([62, 65, 69, 70, 74, 77, 81, 82, 86][i] + 12, .7, .5), .14, (-.4, .4)[i % 2])
x = sweep(1.0, 60, 240, .7); put(fx, 6.0, x * np.sin(np.pi * np.linspace(0, 1, len(x))), .7)   # le relief se lève
for k in range(12): put(fx, when('build', 1.30 + .062 * k), taiko(70 - 2 * (k % 5), .4), .20, rng.uniform(-.6, .6))   # les ruines
for k in range(30): u = T_(.08); put(fx, when('build', 2.25 + 1.5 * k / 30), filt(noise(.08), 'band', [900 + 60 * k, 3200 + 90 * k]) * np.exp(-u * 45) + .3 * bell(74 + [0, 3, 7, 10, 12][k % 5], .08, .3)[:len(u)], .12, rng.uniform(-.8, .8))
put(fx, when('build', 4.45), glass([86, 93], .08, .8), .30)   # le robot
x = sweep(2.0, 300, 4200, .5, 1.2); q = np.linspace(0, 1, len(x)); put(fx, 11.05, x * np.sin(np.pi * q ** 1.4) ** .8, .30)
for k in range(26): put(fx, 11.3 + 1.5 * (k / 26) ** .8, bell([74, 77, 81, 84, 89, 93][k % 6] + (12 if k > 14 else 0), .6, .5), .09, rng.uniform(-.8, .8))
put(fx, 13.2, s_bloom(), .62)
t = HIT['tide']
for q in CODE[:6]: put(fx, t + q, filt(noise(.03), 'band', [2000, 7000]) * np.exp(-T_(.03) * 190), .14)
put(fx, t - .62, s_charge(), .8); put(fx, t, s_tide(), 1.0); t = HIT['ember']; put(fx, t - .62, s_charge(), .8); put(fx, t, s_ember(), 1.0)
put(fx, HIT['heart'] - 1.5, s_heart(), 1.0); x = sweep(3.4, 2200, 260, .6, .8); put(fx, 22.4, x * np.sin(np.pi * np.linspace(0, 1, len(x)) ** .7), .24)
put(fx, 25.3, bell(86, 1.2, .5), .10); put(fx, 25.65, bell(93, 1.4, .5), .10); x = sweep(.5, 300, 6000, .5); put(fx, 26.5, x * up(.5)[:len(x)], .26)
# ── mélange ──
duck = np.ones(TOT)
for t in K + [HIT[k] for k in HIT]: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .42 * np.exp(-np.arange(n) / SR / .11))
hall, room = ir(3.6, 180, 3800), ir(1.1, 250, 7000); arpd = arp + .5 * pingpong(arp, .375, .5)
mus = (pads * duck + .35 * verb(pads, hall)) + bass * duck + arpd * duck + .40 * verb(arpd, hall) + drums + .10 * verb(drums, room) + big + .28 * verb(big, hall) + lead + .55 * verb(lead, hall); fxs = fx + .25 * verb(fx, hall)
def wrap(b): o = b[:, :N].copy(); o[:, :PADN] += b[:, N:N + PADN] * np.exp(-np.arange(PADN) / SR * 1.5); return o
def tone(b): b = filt(b, 'high', 32); return b - .42 * filt(b, 'low', 85, 1) + .40 * filt(b, 'high', 4200, 1)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
ride = np.interp(tt, [0, 2.9, 3.1, 5.9, 6.1, 10.9, 11.1, 20.4, 20.6, 21.9, 22, 27], [1., 1., 1.1, 1.1, 1.25, 1.25, 1.1, 1.1, 1.2, 1.2, 1.08, 1.08]); mus = np.tanh(mus * ride * 1.1) / 1.1; fxs = fxs * 1.45; m = mus + fxs; g = 1.
for _ in range(5): y = limit(m * g, 10 ** (-1.4 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.4 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9)); write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}')
for n, (a, b) in SEG.items(): i, j = int(a * SR), int(b * SR); print(f'{n:10s} mix {db(np.sqrt((y[:, i:j] ** 2).mean())):6.1f} dB  musique {db(np.sqrt(((mus * k)[:, i:j] ** 2).mean())):6.1f}  effets {db(np.sqrt(((fxs * k)[:, i:j] ** 2).mean())):6.1f}')
