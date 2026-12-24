# Musique et effets de la version « 2,506 buildings. 14 designs. », entièrement synthétisés.   python3 music4.py DOSSIER  ->  music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm, ré mineur, 11 mesures de 2 s. L'énergie monte par paliers et ne redescend que pour le prompt (4-6 s). Chaque modèle a sa note : les 14 mêmes notes montent dans l'accroche, puis quand les modèles sortent de l'île.
import os, json
from synth import *
import flow, flow4 as F4
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True)
SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91, 93]   # une note par modèle
CH = [(0, 2, 38, (62, 65, 69, 76)), (2, 3, 34, (62, 65, 70, 74)), (3, 4, 36, (60, 64, 67, 76)), (4, 5, 43, (58, 62, 67, 69)), (5, 6, 45, (57, 61, 64, 69)), (6, 7, 34, (58, 62, 65, 69)), (7, 8, 36, (60, 64, 67, 72)), (8, 10.5, 38, (62, 65, 69, 74)), (10.5, 11.5, 34, (62, 65, 70, 74)), (11.5, 13, 41, (60, 65, 69, 72)),
      (13, 14.5, 43, (62, 67, 70, 74)), (14.5, 17, 45, (57, 62, 64, 69)), (17, 19, 38, (62, 65, 69, 77)), (19, 21, 34, (62, 65, 70, 77)), (21, 22, 36, (60, 64, 67, 76))]
def chord(t): return next(c for c in CH if c[0] <= t < c[1])
pads, arp, bass, drums, lead, big, fx = [bus() for _ in range(7)]
for a, b, r, c in CH:   # nappe
    lv, cut = (.95, [1500, 3600]) if a < 4 else (.85, [500, 1500]) if a < 6 else (.7, [900, 2400]) if a < 8 else (.72, [1100, 2600]) if a < 13 else (.85, [1200, 4400]) if a < 17 else (1.05, [3600, 3000])
    d = b - a + .4; x = saws(c, d, cut); t = T_(d)[:x.shape[1]]; put(pads, a, x * np.minimum(1, t / (.04 if a in (0, 8, 17) else .15)) * np.clip((d - t) / .4, 0, 1), .30 * lv)
def note(t, n, d, g, br=1.):   # basse
    n = n if n >= 34 else n + 12; tt = T_(d); f = hz(n); x = saws((n, n + 12), d, np.array([2400, 800, 380]) * br, det=.05, voices=2, maxp=24).mean(axis=0) * .95 + np.sin(TAU * f * tt) * .42; put(bass, t, x * np.minimum(1, tt / .004) * np.exp(-tt / (d * .55)) * np.clip((d - tt) / .03, 0, 1), .34 * g)
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t)
    if 3.5 <= t < 4 or 4 <= t < 6 and k % 2 or 7.75 <= t < 8 or t >= 21.75: continue
    g = .95 if t < 4 else .42 if t < 6 else .60 + .1 * (t - 6) if t < 8 else .88 if t < 13 else .92 if t < 14.5 else .60 + .13 * (t - 14.5) if t < 17 else 1.05; note(t, r, .42 if 4 <= t < 6 else .27, g * (1 if k % 2 == 0 else .74), 1.5 if t >= 17 or t < 4 else 1.)
PAT = [0, 2, 1, 3, 2, 4, 3, 5, 1, 3, 2, 5, 4, 3, 2, 1]
for k in range(int(DUR * 8)):   # arpège : présent dès l'accroche, absent sous le prompt, puis de plus en plus haut
    t = k / 8; a, b, r, c = chord(t)
    if 3 <= t < 5 or t >= 21.5 or (5 <= t < 6 and k % 2): continue
    m = (list(c) + [c[0] + 12, c[1] + 12])[PAT[k % 16]] + (12 if t < 3 or t >= 11.5 else 0); g = .40 if t < 3 else .22 if t < 6 else .26 if t < 8 else .34 + .14 * (t - 8) / 9 if t < 17 else .46; put(arp, t, bell(m, .5, 1.1 if t < 3 or t > 17 else .7 + .05 * (t - 6)), .44 * g * [1, .6, .75, .6][k % 4], math.sin(k * 1.7) * .55)
# batterie
kicks = [0, .5, 1, 1.5, 2, 2.5, 3] + [4, 5] + [6, 6.5, 7] + [8 + .5 * k for k in range(13)] + [14.5, 15, 15.5, 16, 16.5, 16.75] + [17 + .5 * k for k in range(9)]
for t in kicks: put(drums, t, kick(), .56 if t < 4 else .36 if t < 6 else .42 + .05 * (t - 6) if t < 8 else .52 if t < 14.5 else .44 if t < 17 else .60)
for t in [.5, 1.5, 2.5] + [8.5 + k for k in range(6)] + [17.5 + k for k in range(4)]: put(drums, t, clap(), .34 if t < 4 else .28 + .02 * (t - 8) if t < 14.5 else .55)
for k in range(int(DUR * 8)):
    t = k / 8
    if 3 <= t < 4 or 4 <= t < 5 or 7.75 <= t < 8 or 14.5 <= t < 15.5 or t >= 21.5: continue
    g = .26 if t < 3 else .10 if t < 6 else .16 if t < 8 else .22 + .014 * (t - 8) if t < 17 else .36; put(drums, t, hat(.03 if k % 4 != 2 else .09), g * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for t, f, g in [(0, 50, 1.), (1, 58, .6), (2, 54, .7), (2.5, 60, .7), (3, 64, .6), (4, 48, .6), (6, 52, .7), (7.75, 66, .5), (7.875, 74, .6), (8, 48, 1.), (9.5, 58, .5), (10.5, 54, .8), (11.5, 52, .8), (13, 48, 1.), (13.5, 58, .5), (14.5, 50, .7), (17, 48, 1.), (18, 50, .8), (19, 52, .9), (20, 54, .8), (20.5, 56, .8), (20.75, 66, .6), (21, 48, 1.), (21.5, 66, .5), (21.625, 72, .5), (21.75, 78, .6), (21.875, 84, .6)]: put(big, t, taiko(f), g * .44)
for k in range(28): t = 14.5 + 2.5 * k / 28; put(big, t, taiko(60 + 1.2 * k, .5), .07 + .36 * (k / 28) ** 1.4, .25 * (-1) ** k)   # roulement pendant que les fenêtres s'allument
for k in range(8): put(drums, 13.5 + k / 8, clap(), .08 + .022 * k)
# cuivres graves sur les temps forts
for t0, n, d, g in [(0, 26, 1.9, 1.0), (2, 34, 1.0, .6), (3, 36, .9, .6), (4, 31, 1.2, .4), (8, 26, 2.0, .75), (10.5, 34, 1.0, .5), (11.5, 29, 1.5, .55), (13, 31, 1.4, .75), (17, 26, 2.2, 1.0), (19, 34, 1.8, .8), (21, 36, 1.0, .85)]:
    x = saws((n, n + 12, n + 19), d, [500, 3800, 2300, 700], det=.09, voices=3, maxp=50); t = T_(d)[:x.shape[1]]; put(big, t0, np.tanh(2.0 * x) * np.minimum(1, t / .05) * np.exp(-t / (d * .6)) * np.clip((d - t) / .2, 0, 1), .30 * g)
def voice(m, d, g, t0):   # thème
    n = int((d + .35) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 5.1 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.25 * (1 / (1 + (h * hz(m) / 5200) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .05) * np.clip((d + .35 - t) / .35, 0, 1), .125 * g)
for t0, m, d in [(0, 74, .5), (.5, 77, .5), (1, 81, .5), (1.5, 77, .25), (1.75, 79, .25), (2, 82, .5), (2.5, 81, .5)]: voice(m, d, .85, t0)   # l'accroche : quatre notes qui montent
for t0, m, d in [(11.5, 72, .5), (12, 77, .5), (12.5, 81, .5), (13, 82, .75), (13.75, 79, .75)]: voice(m, d, .60, t0)   # les îles : le thème revient à mi-voix
for t0, m, d in [(14.5, 81, 1.2), (15.75, 88, 1.2)]: voice(m, d, .5, t0)
for t0, m, d in [(17, 86, 1.0), (18, 89, .5), (18.5, 86, .5), (19, 89, .75), (19.75, 88, .25), (20, 86, .5), (20.5, 89, .5), (21, 88, .75)]: voice(m, d, 1., t0); voice(m - 12, d, .75, t0)
# ── effets, chacun lié à une image ──
W_ = lambda a, b, k: a + (b - a) * k; lin = lambda x: np.linspace(0, 1, len(x)); tick = lambda g=.2: filt(noise(.05), 'band', [1200, 5200]) * np.exp(-T_(.05) * 120) * g
def whoosh(t, d, f0, f1, g, pan=0., peak=.5): x = sweep(d, f0, f1, .5); u = lin(x); put(fx, t, x * np.where(u < peak, (u / peak) ** 1.6, np.clip((1 - u) / (1 - peak), 0, 1) ** 1.2), g, pan)
put(fx, 0, impact(2.0, 40), .85); whoosh(0, 1.9, 500, 2600, .22, -.3, .7)
put(fx, .5, bell(86, .8, .6), .18); put(fx, .52, bell(93, .8, .5), .12); put(fx, 1.5, bell(89, .6, .5), .10)   # le premier modèle s'allume
for t0, base in ((2.0, 74), (2.5, 77)):   # ses copies répondent
    put(fx, t0, impact(.9, 52), .45)
    for k in range(12): put(fx, t0 + .03 + .026 * k, bell(base + [0, 3, 7, 12][k % 4], .25, .6), .085, rng.uniform(-.8, .8))
whoosh(2.0, 1.2, 300, 1800, .30, .2, .6)
for k in range(14): put(fx, 3.0 + .045 * k, bell(SCALE[k] + 12, .5, .7), .13, -.7 + 1.4 * k / 13)   # les 14 modèles
put(fx, 3.62, impact(1.0, 46), .5)
x = sweep(1.9, 3400, 220, .5, .8); u = lin(x); put(fx, 4.0, x * (1 - u) ** .5 * np.minimum(1, u * 25) * (.65 + .35 * np.sin(TAU * 13 * u * u * 2)), .34); put(fx, 4.0, impact(1.2, 42), .45)   # la bande se rembobine
for k in range(36): d = T_(.035); put(fx, 4.18 + 1.05 * k / 46 * 1.28, filt(noise(.035), 'band', [1800, 6500]) * np.exp(-d * 190) + .5 * np.sin(TAU * 190 * d) * np.exp(-d * 120), rng.uniform(.13, .20), rng.uniform(-.25, .25))
whoosh(5.6, .42, 4200, 500, .30, 0, .8); put(fx, 6.0, impact(1.3, 44), .60)
for k in range(14): t = F4.POP(k); j = F4.ORDER.index(k); put(fx, t, bell(SCALE[j] + 12, .55, .6), .17, (F4.SPOT[k][0]) / 4.5); put(fx, t, filt(noise(.12), 'band', [200, 1600]) * np.exp(-T_(.12) * 32), .30, F4.SPOT[k][0] / 4.5)
x = sweep(.9, 300, 4600, .35); put(fx, 7.1, x * lin(x) ** 1.2 * np.clip((1 - lin(x)) * 12, 0, 1), .26)
put(fx, 8.0, impact(2.2, 40), .85); whoosh(8.0, .5, 5200, 700, .28, 0, .15)
BLD = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3', 'reperes.json')))['immeubles']; r = np.random.default_rng(3)
ev = [8.27 + .08 * max(0, math.hypot(b[0], b[1]) - 3.6) for b in BLD if b[6] <= 268][::5] + [F4.city_at(b[6] / 30) for b in BLD if b[6] > 268][::9]
for k, t in enumerate(sorted(ev)): put(fx, t, filt(noise(.06), 'band', [350 + 12 * k, 2000 + 40 * k]) * np.exp(-T_(.06) * 55) + .35 * bell(SCALE[(k * 5) % 14] + 12 * (k > 40), .06, .3)[:int(.06 * SR)], .11, r.uniform(-.7, .7))   # un grain par groupe d'immeubles qui naissent
t0, t1 = 10.5, 11.4; d = T_(t1 - t0); put(fx, t0, np.sin(TAU * np.cumsum(hz(50) * 2 ** (d / d[-1] * 2)) / SR) * np.sin(np.pi * np.minimum(1, d / d[-1])) ** .6, .16); whoosh(t0, 1.0, 180, 2600, .34, 0, .85); put(fx, t0, impact(.9, 50), .4)
T0, T1 = flow.ISL
for k in range(8): t = F4.city_at(T0 + .08 + (T1 - T0 - .35) * k / 7); put(fx, t, taiko(52 + 5 * k, .5), .30, (-.6, .6, -.4, .4, -.7, .7, -.2, .2)[k]); put(fx, t, bell([74, 77, 81, 86, 89, 93, 98, 101][k], .6, .5), .10, (.6, -.6, .4, -.4, .7, -.7, .2, -.2)[k])
put(fx, 13.0, impact(1.8, 42), .75); [put(fx, 13.0 + .04 * k, bell(m, 1.2, .5), .09, (-.5, .5)[k % 2]) for k, m in enumerate((86, 91, 94, 98))]
whoosh(13.1, 1.4, 200, 2400, .24, 0, .8)
LIT = [86, 81, 88, 93, 89, 84, 91, 96, 98, 93, 101, 96]
for k in range(80): u = (k / 80) ** .8; put(fx, 14.6 + 2.3 * u, bell(LIT[(k * 5) % 12] - 12 * (k % 3 == 0) + (12 if u > .7 and k % 2 else 0), .35, .5), .05 + .05 * u, rng.uniform(-.9, .9))
x = sweep(2.5, 120, 6500, .5, 1.3); u = lin(x); put(fx, 14.5, x * u ** 1.5 * np.clip((1 - u) * 40, 0, 1), .55)
put(fx, 17.0, impact(3.2, 36), .95); q = T_(4.0); w = np.stack([filt(noise(4.0), 'band', [350, 6500]) for _ in range(2)]); near = np.exp(-((q - 2.0) / .42) ** 2); put(fx, 17.0, w * (.03 + .36 * near) * np.clip((3.4 - q) / .4, 0, 1) * np.minimum(1, q / .1), .50)   # la cascade, au plus près vers 19 s
whoosh(17.1, 1.3, 2600, 300, .30, .2, .3); whoosh(19.6, 1.4, 300, 3600, .34, 0, .93)   # sous l'île ; remontée le long de la tour
put(fx, 21.0, impact(1.2, 42), .8); whoosh(21.0, 1.0, 4200, 260, .36, 0, .35)
for k in range(14): put(fx, 21.02 + .045 * (13 - k), bell(SCALE[k] + 12, .4, .7), .10, .7 - 1.4 * k / 13)   # les 14 notes redescendent
x = sweep(.5, 260, 5200, .6, 1.0); u = lin(x); put(fx, 21.5, x * u ** 1.4 * np.clip((1 - u) * 30, 0, 1), .40)
# ── mélange ──
duck = np.ones(TOT)
for t in kicks: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .42 * np.exp(-np.arange(n) / SR / .11))
hall, room = ir(3.0, 180, 3800), ir(1.1, 250, 7000); arpd = arp + .55 * pingpong(arp, .375, .5)
mus = (pads * duck + .35 * verb(pads, hall)) + bass * duck + arpd * duck + .40 * verb(arpd, hall) + drums + .10 * verb(drums, room) + big + .26 * verb(big, hall) + lead + .50 * verb(lead, hall); fxs = fx + .22 * verb(fx, hall)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
# courbe d'énergie voulue (dB, relative) : chaque partie est ramenée vers sa cible, par glissements lents
SEG = [(0, 2, -1.), (2, 4, -1.), (4, 5, -4.2), (5, 6, -4.2), (6, 7.5, -2.6), (7.5, 8, -3.4), (8, 9, -1.4), (9, 10.5, -1.2), (10.5, 13, -.8), (13, 14.5, -.4), (14.5, 15.75, -.4), (15.75, 17, .6), (17, 21, 1.4), (21, 22, 1.)]
m = mus + 1.6 * fxs; lvl = [db(np.sqrt((m[:, int(a * SR):int(b * SR)] ** 2).mean())) for a, b, _ in SEG]; ref = np.mean([l - c for l, (_, _, c) in zip(lvl, SEG)]); G = [max(-5, min(6, c + ref - l)) for l, (_, _, c) in zip(lvl, SEG)]
P = [(x, g) for (a, b, _), g in zip(SEG, G) for x in (a + .06, b - .06)]; ride = 10 ** (np.interp(tt, [p[0] for p in P], [p[1] for p in P]) / 20); mus = mus * ride; fxs = fxs * 1.6 * ride; print('corrections (dB)', [round(g, 1) for g in G])
mus = np.tanh(mus * 1.1) / 1.1; g = 1.; m = mus + fxs
for _ in range(5): y = limit(m * g, 10 ** (-1.35 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.35 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9))
write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}')
for a, b, _ in SEG: i, j = int(a * SR), int(b * SR); print(f'{a:5.1f}-{b:<5.1f} mélange {db(np.sqrt((y[:, i:j] ** 2).mean())):6.1f} dB')
