"""La bande-son, fabriquée en code : chaque explosion est refaite avec les moyens de son époque, du bip à la déflagration.
    python clip/sound.py sortie.wav"""
import math, os, sys, wave
import numpy as np
from scipy import signal as sg
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import plan as P
SR = 48000; N = int(P.DUR * SR); TAU = 2 * math.pi
rng = np.random.default_rng(16)
T = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi, o=2): return sg.sosfilt(sg.butter(o, [max(lo, 18) / (SR / 2), min(hi, SR * .49) / (SR / 2)], 'band', output='sos'), x)
def lp(x, f, o=2): return sg.sosfilt(sg.butter(o, min(f, SR * .49) / (SR / 2), output='sos'), x)
def hp(x, f, o=2): return sg.sosfilt(sg.butter(o, f / (SR / 2), 'high', output='sos'), x)
def crush(x, rate, bits): k = max(1, int(SR / rate)); y = np.repeat(x[::k], k)[:len(x)]; q = 2 ** (bits - 1); return np.round(y * q) / q
def square(f, d, duty=.5): t = T(d); ph = np.cumsum(np.broadcast_to(f, t.shape)) / SR; return np.where(ph % 1 < duty, 1., -1.)
def tri(f, d): t = T(d); ph = np.cumsum(np.broadcast_to(f, t.shape)) / SR; return 4 * np.abs(ph % 1 - .5) - 1
def saw(f, d): t = T(d); ph = np.cumsum(np.broadcast_to(f, t.shape)) / SR; return 2 * (ph % 1) - 1
def sine(f, d): t = T(d); return np.sin(TAU * np.cumsum(np.broadcast_to(f, t.shape)) / SR)
def fade(x, a=.002, b=.01): n, m = int(a * SR) + 1, int(b * SR) + 1; x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x


# quatre pistes (bruitages, musique, et leurs départs de réverbération), en deux temps : avant et après le noir
Z = lambda: np.zeros((2, 2, N)); mix, send, mus, mrev, duck = Z(), Z(), Z(), Z(), np.ones(N)
def put(x, t, g=1., pan=0., rev=0., bus=None):
    """pose un son (mono ou stéréo) à l'instant t"""
    k = int(t >= P.CUT - .08); B = (mix if bus is None else bus)[k]; R = (send if bus is None else mrev)[k]; i = int(round(t * SR)); x = np.atleast_2d(x); 
    if i < 0: x = x[:, -i:]; i = 0
    n = min(x.shape[1], N - i)
    if n <= 0: return
    l, r = (math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)); L, Q = x[0, :n], x[-1, :n]; B[0, i:i + n] += L * g * l * 1.414; B[1, i:i + n] += Q * g * r * 1.414
    if rev: R[0, i:i + n] += L * g * rev; R[1, i:i + n] += Q * g * rev


# ── les explosions ──
def blast(d, tau, bright, seed, sub=1., f0=95, f1=30, crack=1., grit=.5):
    """une vraie déflagration : claquement, souffle par bandes d'octave (l'aigu meurt vite, le grave traîne), infrabasse qui tombe"""
    r = np.random.default_rng(seed); t = T(d); o = np.zeros((2, len(t)))
    for c in range(2):
        n = r.standard_normal(len(t)); 
        for k, f in enumerate((36, 63, 110, 200, 380, 750, 1500, 3000, 6000, 11000)):
            tk = tau * (f / 110) ** -.52; g = (.9, 1.2, 1.3, 1.2, 1., .75, .58, .44, .32, .2)[k] * (bright ** max(0, k - 3)); e = np.exp(-t / tk) * (1 - np.exp(-t / (.0012 + .5 / f))); m = 1 + grit * lp(r.standard_normal(len(t)), 14, 1) * 22 if k < 7 else 1; o[c] += bp(n, f * .7, f * 1.42) * g * e * np.clip(m, .2, 2.4) * (f / 200) ** -.12 * 1.6
        o[c] += crack * hp(r.standard_normal(len(t)), 1800) * np.exp(-t / .010) * .9
    f = f1 + (f0 - f1) * np.exp(-t / .11); s = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / (tau * .75)) * (1 - np.exp(-t / .002)); o += sub * np.tanh(s * 2.2) * .85; return np.tanh(o * .8)
def debris(d, n, seed, metal=.5):
    r = np.random.default_rng(seed); o = np.zeros((2, int(d * SR)))
    for _ in range(n):
        a = .18 + r.random() ** 1.3 * (d - .5); g = r.uniform(.15, 1) * math.exp(-a * .8); q = T(.16)
        if r.random() < metal: f = r.uniform(900, 4200); x = sum(np.sin(TAU * f * k * q) * np.exp(-q * (22 + 16 * j)) for j, k in enumerate((1, 1.51, 2.27, 3.08))) * .3
        else: x = bp(r.standard_normal(len(q)), r.uniform(200, 900), r.uniform(1500, 5000)) * np.exp(-q * r.uniform(30, 80)) * 1.4
        i = int(a * SR); p = r.uniform(0, 1); m = min(len(q), o.shape[1] - i); o[0, i:i + m] += x[:m] * g * (1 - p); o[1, i:i + m] += x[:m] * g * p
    return o
def retro(v):
    """versions 1 à 6 : consoles d'époque"""
    r = np.random.default_rng(v)
    if v == 1: t = T(.22); return fade(square(np.where(t < .07, 330, np.where(t < .14, 220, 110)), .22)) * .42
    if v == 2: d = .32; t = T(d); return fade(.55 * crush(r.standard_normal(len(t)).clip(-1, 1), 2600, 1) * np.exp(-t * 11) + .35 * square(180 * np.exp(-t * 7) + 40, d) * np.exp(-t * 9)) * .8
    if v == 3: d = .5; t = T(d); return fade(.6 * crush(r.standard_normal(len(t)).clip(-1, 1), 5200, 2) * np.exp(-t * 7.5) + .7 * tri(150 * np.exp(-t * 9) + 45, d) * np.exp(-t * 6)) * .9
    if v == 4: d = .7; t = T(d); k = np.repeat(r.standard_normal(len(t) // 6 + 1), 6)[:len(t)].clip(-1.4, 1.4); return fade(crush(.55 * k * np.exp(-t * 5.6) + .8 * tri(130 * np.exp(-t * 8) + 42, d) * np.exp(-t * 4.8), 9000, 4)) * .95
    if v == 5: x = blast(.85, .30, .8, 50, .9, 110, 40, .6)[0]; return crush(lp(x, 5200), 11000, 6) * .95
    x = blast(.95, .36, .85, 60, 1., 105, 38, .7); return np.stack([crush(q, 16000, 7) for q in x])
for i, b in enumerate(P.B):
    v = i + 1
    if v <= 6: put(retro(v), b, (.62, .66, .70, .74, .80, .86)[i], 0, (0, 0, 0, .05, .10, .14)[i]); dp, rl = .35, .16
    elif v < 16:
        q = (v - 7) / 8; x = blast(1.25 + 1.3 * q, .38 + .34 * q, .9 + .06 * q, 70 + v, .9 + .25 * q, 100, 34 - 4 * q, .7 + .5 * q, .35 + .4 * q); put(x, b, .86 + .16 * q, 0, .14 + .16 * q); dp, rl = .55 + .2 * q, .22 + .16 * q
        if v >= 9: put(debris(1.3 if v < 11 else 1.6, 10 + 5 * (v - 9), v, .3 if v < 12 else .6), b, .30 + .03 * (v - 9), 0, .25)
        if v >= 13: t = T(.5); w = hp(rng.standard_normal(len(t)), 700) * np.exp(-((t - .10) / .06) ** 2) * .5; put(np.stack([w, np.roll(w, 400)]), b + .02, .5, 0, .3)     # le souffle qui passe
    else:
        x = blast(6.4, 1.15, .97, 99, 1.3, 120, 24, 1.5, .8); t = T(6.4); mu = np.clip((t - .22) / .5, 0, 1); y = np.stack([lp(c, 850, 2) for c in x]); x = x * (1 - mu * .80) + y * mu * 1.0; put(x, b, 1.22, 0, .30); x2 = np.repeat(blast(2.6, .8, .8, 98, 1.2, 70, 22, 0., .9), 2, 1); put(np.stack([lp(c, 700) for c in x2]) * np.clip(T(5.2) / .4, 0, 1), b + .1, .50, 0, .3); put(debris(5.6, 60, 161, .65), b + .3, .34, 0, .5); dp, rl = .85, 1.0
        for k, p in enumerate(P.POPS): z = blast(2.0, .62, .75, 200 + k, 1.1, 80, 28, .25, .6); put(np.stack([lp(c, 1500) for c in z]), b + p, .62, (-.35, .35, -.15, .2)[k], .35)
        for f, g in ((3150, .030), (3163, .024)): z = sine(f, 2.6) * np.exp(-T(2.6) * 1.5) * np.clip(T(2.6) / .15, 0, 1); put(z, b + .15, g)                  # l'oreille qui siffle
    j = int(b * SR); m = int((.1 + rl * 3) * SR); e = 1 - dp * np.exp(-np.arange(m) / SR / rl); duck[j:j + m] = np.minimum(duck[j:j + m], e[:max(0, min(m, N - j))])


# ── Pixel saute, le baril tombe, le bouton claque ──
for i, b in enumerate(P.B):
    v = max(1, i); q = i / 15; a = b - .62
    if i < 6: x = fade(square(np.linspace(260 + 20 * i, 620 + 40 * i, int(.14 * SR)), .14, .5 if i < 3 else .25)) * .16; put(x if i < 4 else lp(x, 4000), a, 1.)
    else: t = T(.26); x = bp(rng.standard_normal(len(t)), 300, 1600 + 1500 * q) * np.exp(-((t - .09) / .055) ** 2) * .30 + sine(np.linspace(210, 420, len(t)), .26) * np.exp(-t * 14) * .10; put(x, a, 1., -.35, .08)
    if 0 < i < 15:                            # sifflement du baril puis choc de tôle
        t = T(.40); f = np.linspace(1500, 520, len(t)); x = (square(f, .40, .25) * .05 if i < 5 else sine(f, .40) * .075 + bp(rng.standard_normal(len(t)), 500, 2400) * .05 * q) * np.linspace(.2, 1, len(t)); put(fade(x), b - .60, 1., .1, .05)
        if i < 5: put(fade(crush(rng.standard_normal(int(.06 * SR)).clip(-1, 1), 3000 + 1500 * i, 2) * np.exp(-T(.06) * 60)) * .22, b - .20)
        else: t = T(.45); x = sum(np.sin(TAU * fr * t) * np.exp(-t * de) * g for fr, de, g in ((168, 18, .5), (311, 15, .35), (523, 19, .25), (871, 24, .18), (1430, 34, .12))) + bp(rng.standard_normal(len(t)), 150, 2500) * np.exp(-t * 60) * .6; put(x, b - .20, .22 + .12 * q, .1, .12)
    t = T(.05); put((square(900, .05) * np.exp(-t * 90) * .10) if i < 5 else (bp(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 130) * .6 + sine(190, .05) * np.exp(-t * 60) * .4), b - .012, .7 if i < 15 else 1.3, -.35)


# ── la musique : même mélodie, instruments de plus en plus riches (ré mineur, 120 battements par minute) ──
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
CH = [(38, (62, 65, 69)), (34, (62, 65, 70)), (41, (60, 65, 69)), (36, (60, 64, 67))]                      # Rém, Sib, Fa, Do : une mesure chacun (2 s)
MEL = [74, 77, 81, 77, 74, 77, 82, 77, 72, 77, 81, 77, 72, 76, 79, 76]                                       # croches de l'arpège
def env(d, a, r): t = T(d); return np.minimum(1, t / a) * np.exp(-t / r)
def pluck(f, d=.3, c=2600): t = T(d); x = sum(saw(f * k, d) for k in (.997, 1.003)) * .5; return lp(x, c) * np.exp(-t * 9)
def kick(q=1.): t = T(.32); return np.tanh(np.sin(TAU * np.cumsum(46 + 130 * np.exp(-t * 38)) / SR) * np.exp(-t * 11) * 1.8) * q + hp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 400) * .2
def hat(d=.05): t = T(d); return hp(rng.standard_normal(len(t)), 7500) * np.exp(-t / d * 5)
def braam(n, d=1.4): t = T(d); x = sum(saw(hz(n) * k, d) for k in (.995, 1., 1.006, .5, 1.498)) / 3; c = np.exp(-t * 2.2); return np.tanh((lp(x, 420) * (1 - c) * .9 + lp(x, 2400) * c) * 1.7) * np.minimum(1, t / .02) * np.exp(-t * 1.7)
def strings(n, d, c=2400): t = T(d); return sum(lp(sum(saw(hz(n) * (1 + k) * (1 + .0018 * np.sin(TAU * (5 + s) * t)), d) for k in (-.004, .0, .005)) / 3, c) * p for s, p in ((0, .5), (.4, .5))) * np.minimum(1, t / .10) * np.minimum(1, (d - t) / .12)
s8 = P.BEAT / 2; k = 0
for e in range(int(P.CUT / s8)):
    t0 = e * s8; bar = int(t0 // 2) % 4; root, ch = CH[bar]; v = P.ver(t0 + 1e-4)[0] if t0 >= P.B[0] - 1e-6 else 0; n = MEL[(e % 8) + (bar * 8) % 16 - (0 if (e % 8) + (bar * 8) % 16 < 16 else 16)]
    if v >= 1 or e % 2 == 0:                   # la mélodie
        if v <= 2: x = fade(square(hz(n - 12), .11)) * .10
        elif v == 3: x = fade(square(hz(n), .13, .25)) * np.exp(-T(.13) * 8) * .10
        elif v <= 5: x = fade(square(hz(n), .2, .125 + .05 * (e % 2))) * np.exp(-T(.2) * 9) * .11
        else: x = pluck(hz(n), .35, 1800 + 260 * v) * .20
        put(x, t0, 1., .25 * (1 if e % 2 else -1) * (v > 4), .0 if v < 4 else .12 + .015 * v, mus)
        if v >= 9: put(pluck(hz(n + 12), .25, 5000) * .07, t0 + s8 / 2, 1., -.4, .3, mus)
    if v >= 2:                                 # la basse
        f = hz(root + (12 if e % 4 == 3 else 0)); d = s8 * .92
        x = tri(f * 2, d) * .24 if v <= 4 else lp(saw(f, d) * .5 + square(f, d) * .3, 380 + 45 * v) * .50; put(fade(x * np.exp(-T(d) * 3)), t0, 1., 0, 0, mus)
    if v >= 4 and e % 2 == 0: put(kick() if v > 5 else crush(kick(), 8000, 5), t0, .34 if v < 9 else .42, 0, 0, mus)
    if v >= 5: put(hat(.05 if e % 2 else .025), t0, .10 if v < 11 else .13, .3, .05, mus)
    if v >= 11: put(hat(.02), t0 + s8 / 2, .07, -.3, .05, mus)
    if v >= 8 and e % 8 == 0:                  # les accords
        for m in ch: put(strings(m, 2.0, 1300 + 160 * v), t0, .065 + .008 * (v - 8), rng.uniform(-.5, .5), .4, mus)
for i in range(9, 15): root = CH[int(P.B[i] // 2) % 4][0]; put(braam(root), P.B[i], .17 + .025 * (i - 9), 0, .3, mus)
# montée avant le noir, puis presque rien : le vent, un battement grave
t = T(1.6); u = t / 1.6; put((bp(rng.standard_normal(len(t)), 500, 6000) * u ** 3 * .35 + saw(np.linspace(146, 587, len(t)), 1.6) * u ** 3 * .05) * np.where(u < .985, 1, 0), P.CUT - 1.6, 1., 0, .2, mus)
t = T(1.2); wind = np.stack([bp(rng.standard_normal(len(t)), 220, 700), bp(rng.standard_normal(len(t)), 220, 700)]) * np.sin(math.pi * t / 1.2) * .22; put(wind, P.CUT - .05, 1.); 
for q in (P.CUT + .1, P.CUT + .5): put(sine(52, .35) * np.exp(-T(.35) * 11), q, .5, 0, .1)
# le ralenti : accords larges, grosse caisse à demi-vitesse, une note claire quand les lunettes se posent
b = P.B[-1]
for j, (root, ch, d) in enumerate(((38, (62, 65, 69, 74), 2.), (34, (62, 65, 70, 74), 2.), (41, (60, 65, 69, 77), 2.4))):
    t0 = b + .5 + j * 2.; d = min(d, P.DUR - t0 - .15) + .05
    for m in ch: put(strings(m, d, 2600) * np.minimum(1, T(d) / .35), t0, .105, rng.uniform(-.6, .6), .5, mus); put(sum(sine(hz(m) * k, d) * a for k, a in ((1, .5), (2, .25), (3, .1))) * np.minimum(1, T(d) / .5) * np.minimum(1, (d - T(d)) / .2) * (1 + .15 * np.sin(TAU * 5.2 * T(d))), t0, .040, rng.uniform(-.6, .6), .6, mus)
    put(lp(saw(hz(root), d) * .5 + sine(hz(root), d) * .7, 260) * np.minimum(1, (d - T(d)) / .1), t0, .26, 0, .05, mus)
for q in (1., 2., 3., 4., 5.): put(kick(1.1), b + q, .55, 0, .15, mus); put(braam(38 if q in (1., 5.) else 34 if q < 4 else 41, 1.2), b + q, .13, 0, .3, mus)
for q, n in ((1.12, 86), (1.17, 93)): put(sum(np.sin(TAU * hz(n) * k * T(1.4)) * np.exp(-T(1.4) * dk) * a for k, dk, a in ((1, 3.5, .5), (2.76, 7, .22), (5.4, 12, .1))), b + q, .22, .2, .45)
for q in np.arange(P.B[-1] + 2.3, 25.4, .212 * 2): t = T(.09); put(bp(rng.standard_normal(len(t)), 250, 1800) * np.exp(-t * 55), q, .13, -.3, .1)                                       # ses pas dans l'eau
# la boucle : tout redevient un bip
for j, (q, n) in enumerate(((25.5, 81), (25.6, 77), (25.7, 74), (25.8, 69), (25.9, 62))): put(fade(square(hz(n - 12), .08)) * .15, q, 1.)


def reverb(x, d, pre, damp, seed):
    r = np.random.default_rng(seed); t = T(d); o = np.empty_like(x)
    for c in range(2): h = r.standard_normal(len(t)); h = (lp(h, damp) * np.exp(-t * 6.9 / d) + hp(h, damp) * .3 * np.exp(-t * 16 / d)); h[:int(pre * SR)] = 0; h /= np.sqrt((h ** 2).sum()); o[c] = sg.fftconvolve(x[c], h)[:x.shape[1]]
    return o
for c in range(2): duck = sg.sosfiltfilt(sg.butter(1, 60 / (SR / 2), output='sos'), duck)
gate = np.where(np.arange(N) < P.CUT * SR, 1., np.exp(-(np.arange(N) / SR - P.CUT) / .07)); o = sum((mix[k] + reverb(send[k], 2.6, .018, 2600, 1) * .9 + (mus[k] + reverb(mrev[k], 2.2, .025, 4200, 2) * .8) * duck * .92) * (1 if k else gate) for k in (0, 1))
# la fin : l'image se réduit en pixels, le son aussi
i0 = int(25.5 * SR)
for c in range(2): seg = o[c, i0:].copy(); n = len(seg); q = np.linspace(0, 1, n); o[c, i0:] = seg * (1 - np.minimum(1, q * 3)) + crush(seg * .8, 4000, 4) * np.minimum(1, q * 3) * (1 - q) ** 1.2
o = hp(o, 30)


def limiter(x, ceil):
    """limiteur à anticipation (crêtes mesurées en suréchantillonnage ×4)"""
    up = sg.resample_poly(x, 4, 1, axis=1); p = np.abs(up).max(0)[:x.shape[1] * 4].reshape(-1, 4).max(1); g = np.minimum(1, ceil / np.maximum(p, 1e-9)); w = int(.004 * SR); from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(g, 2 * w + 1); r = np.empty_like(g); a = 1.; k = math.exp(-1 / (.09 * SR))
    for i in range(len(g)): a = min(g[i], 1 - (1 - a) * k); r[i] = a
    return x * uniform_filter1d(r, w)
def lufs(x):
    a = sg.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=1); a = sg.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], a, axis=1); n = int(.4 * SR); h = int(.1 * SR); c = np.cumsum((a ** 2).sum(0)); m = np.array([(c[i + n] - c[i]) / n for i in range(0, x.shape[1] - n - 1, h)]); L = -.691 + 10 * np.log10(m + 1e-12); m = m[L > -70]; L = L[L > -70]; g = -.691 + 10 * np.log10(m.mean()) - 10; return -.691 + 10 * math.log10(m[L > g].mean())
y = o
for _ in range(5): g = 10 ** ((-14. - lufs(y)) / 20); o = o * g; y = limiter(np.tanh(o * .9) / .9, 10 ** (-1.7 / 20))
print('LUFS', round(lufs(y), 2), 'crête', round(20 * math.log10(np.abs(sg.resample_poly(y, 4, 1, axis=1)).max()), 2))
E = [round(20 * math.log10(np.sqrt((y[:, int(b * SR):int((b + .25) * SR)] ** 2).mean()) + 1e-9), 1) for b in P.B]; print('explosions, dB efficaces :', E, '| silence avant la dernière :', round(20 * math.log10(np.sqrt((y[:, int(18.9 * SR):int(19.4 * SR)] ** 2).mean()) + 1e-9), 1))
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
