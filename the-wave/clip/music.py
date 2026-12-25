"""The soundtrack of the 25 s film, written in code (no outside sound). Every sound follows a value of film.py: the sun lifts the chord, the Wave slider opens the rumble, Foam brings the hiss. It loops.
python clip/music.py output.wav"""
import sys, os, wave
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import film as PL
from scipy.signal import fftconvolve, butter, sosfilt
SR = 48000; N = int(PL.END * SR); rng = np.random.default_rng(5); sm = PL.sm
dry, wet = np.zeros((N, 2)), np.zeros((N, 2)); mt = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(sig, t, g=1., pan=0., rev=.25):
    s = np.asarray(sig) * g; i = int(round(t * SR)); n = len(s); s = s.copy(); f = min(96, n // 4); s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f); ix = (i + np.arange(n)) % N; st = np.stack([s * min(1, 1 - pan), s * min(1, 1 + pan)], 1); np.add.at(dry, ix, st * (1 - rev * .5)); np.add.at(wet, ix, st * rev)
T_ = lambda d: np.arange(int(d * SR)) / SR
def filt(x, f, kind='low', o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def sweep(x, cut, bands=(120, 260, 520, 1000, 1900, 3600, 7000)):
    """sound that opens little by little: each band comes in when the opening (0 to 1, one value per sample) reaches it"""
    y = filt(x, bands[0]) * np.clip(cut * 3, 0, 1); K = len(bands) - 1
    for k in range(K): y += filt(x, [bands[k], bands[k + 1]], 'band', 1) * np.clip(cut * (K + 1) - k, 0, 1) * .8 ** k
    return y
def saw(m, d, det=.004): t = T_(d); return sum(2 * ((t * mt(m) * (1 + k * det) + k * .31) % 1) - 1 for k in (-1, 0, 1)) / 3
def pluck(m, d=1.2): t = T_(d); f = mt(m); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.2 + 1.8 * k)) / k ** 1.3 for k in range(1, 7))
def bell(m, d=1.6): t = T_(d); f = mt(m); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * q) for r, a, q in ((1, 1, 2.2), (2, .5, 3), (2.76, .3, 4.5), (5.4, .12, 8)))
def boom(d=1.6, f=34): t = T_(d); return np.sin(2 * np.pi * (f * t + 62 * .07 * (1 - np.exp(-t / .07)))) * np.exp(-t * 2.8)
def taiko(): t = T_(.7); return np.sin(2 * np.pi * (58 * t + 3.2 * (1 - np.exp(-t / .04)))) * np.exp(-t * 6) + .35 * filt(rng.standard_normal(len(t)), 900) * np.exp(-t * 22)
def stone(f): t = T_(.16); return (np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 2.7 * t)) * np.exp(-t * 45) + .8 * filt(rng.standard_normal(len(t)), [300, 2600], 'band', 1) * np.exp(-t * 60)
def click(): t = T_(.03); return filt(rng.standard_normal(len(t)), 2500, 'high') * np.exp(-t * 260)
def whoosh(d): t = T_(d); u = t / d; return filt(rng.standard_normal(len(t)), [350, 4200], 'band', 1) * np.sin(np.pi * u ** 1.4) ** 2
def splash(d=1.2, lo=400): t = T_(d); return filt(rng.standard_normal(len(t)), [lo, 6500], 'band', 1) * np.exp(-t * 3.2) * np.clip(t / .03, 0, 1)
tt = np.arange(N) / SR; fr = np.arange(PL.N + 1) / PL.FPS; C = lambda f: np.interp(tt, fr, [f(min(x, PL.END - 1e-6)) for x in fr]); W, FO, SU, VI = C(PL.wave), C(PL.foam), C(PL.sun), C(PL.view); inside = np.where((tt > 2.4) & (tt < 6.2), VI, 0.)
# the sea, muffled while we are inside Blender
for pan, ph in ((-.7, 0.), (.7, 1.7)): put(filt(noise(PL.END), [260, 2400], 'band', 1) * (.55 + .45 * np.sin(2 * np.pi * tt / (25 / 7) + ph)) * (1 + 1.1 * W) * (1 - .92 * inside), 0, .062, pan, .2)
for a in (.05, .62, .9, 1.5, 1.95, 6.5, 7.1, 7.7, 8.2): put(np.sin(2 * np.pi * (520 * T_(.09) + 2600 * T_(.09) ** 2)) * np.exp(-T_(.09) * 45), a, .04 * rng.uniform(.6, 1), rng.uniform(-.5, .5), .5)
# the lines of light hum as long as they shine
L = np.interp(tt, fr, [PL.ribs(min(x, PL.END - 1e-6), 25).mean() for x in fr])
for m, g in ((62, .042), (69, .038), (74, .026), (81, .012)): put(np.sin(2 * np.pi * mt(m) * tt + .6 * np.sin(2 * np.pi * 5.1 * tt)) * L * (1 - .55 * W) * (.8 + .2 * np.sin(2 * np.pi * .7 * tt + m)), 0, g, (m % 5 - 2) * .15, .6)
for k, m in enumerate((62, 69, 74, 78, 81)): put(pluck(m, 1.6), .045 * k, .09, -.4 + .2 * k, .6)
# sliders: a small tick for every step of the real value, climbing the scale of D
S = [0, 2, 4, 7, 9]; ti = np.arange(0, PL.END, .002)
def ticks(f, a, b, base, v0, v1, n, g=.045, down=False):
    x = ti[(ti >= a) & (ti < b)]; v = np.array([f(q) for q in x])
    for k in range(1, n + 1):
        lim = v0 + (v1 - v0) * k / n; j = np.flatnonzero(v <= lim if down else v >= lim)
        if len(j): i = n - k if down else k; put(pluck(base + 12 * (i // 5) + S[i % 5], .4), x[j[0]], g * (1 + .3 * k / n), .25 * (-1) ** k, .35)
ticks(PL.wave, .3, 2.4, 74, 0, .10, 5, .04); ticks(PL.sun, 5.7, 9.1, 62, -4, 22, 12, .05); ticks(PL.chop, 8.9, 9.8, 74, 0, .45, 5, .045); ticks(PL.wave, 9.6, 16.7, 62, 0, 1, 24, .046); ticks(PL.foam, 16.8, 18.25, 74, 0, 1, 8, .05); ticks(PL.wave, 22.4, 24.9, 62, 1, 0, 14, .05, True)
# through the line of light, into Blender and back
put(whoosh(.9), 2.35, .30, -.2, .5); put(whoosh(.9), 5.35, .30, .2, .5); put(whoosh(.9), 11.2, .16, -.3, .5); put(whoosh(.9), 13.45, .16, -.3, .5)
for a in (3.02, 3.12, 3.22, 3.32, 3.5, 5.8, 8.95, 9.85, 16.85): put(click(), a, .22, 0, .1)
# the coast is carved: stones, faster and lower, then the lighthouse stands up
for k in range(34):
    a = 3.62 + 1.5 * (k / 34) ** .85; put(stone(rng.uniform(150, 420) * (1 - .25 * k / 34)), a, .10 + .16 * (k / 34), rng.uniform(-.7, .7), .3)
put(filt(noise(1.6), [40, 160], 'band', 1) * np.sin(np.pi * T_(1.6) / 1.6) ** .7, 3.6, 1.1, 0, .1); put(boom(1.2, 45), 5.08, .55); put(bell(86, 1.8), 5.0, .10, .4, .8); put(bell(93, 1.8), 5.1, .07, .4, .8)
# night, then the sun: a chord that opens with its height
up = np.clip((SU + 4) / 26, 0, 1); gate = sm(tt, 5.5, 6.2) * (1 - sm(tt, 9.6, 10.6))
for m, k in ((38, 0.), (45, .0), (50, .1), (57, .2), (62, .3), (66, .4), (69, .5), (74, .62), (78, .74), (81, .86)): put(filt(saw(m, PL.END, .005), 700 + 28 * (m - 38)) * gate * sm(up, k - .1, k + .25), 0, .055, (m % 5 - 2) * .2, .6)
for k, m in enumerate((74, 78, 81, 86, 90, 93)): put(bell(m, 2.), 7.6 + .2 * k, .035, -.5 + .2 * k, .9)
# one push on the flat sea
put(np.sin(2 * np.pi * (420 * T_(.16) + 1500 * T_(.16) ** 2)) * np.exp(-T_(.16) * 22), 9.35, .30, 0, .9); put(boom(.9, 50), 9.36, .35)
# the water rises: a rumble that opens with the slider, a held chord under it, drums closer and closer
R = W * (tt > 9.6) * (1 - sm(tt, 22.5, 24.6) * .3); put(sweep(noise(PL.END), R ** 1.3) * R ** 1.4 * (1 - .75 * np.exp(-((tt - 16.75) / .16) ** 2)) * (1 - .35 * sm(tt, 18.6, 19.6)), 0, .27, 0, .25); put(filt(noise(PL.END), [28, 85], 'band', 1) * R ** 1.6, 0, 1.15, 0, .1)
rise = sm(tt, 9.8, 16.4) * (1 - sm(tt, 16.6, 16.75))
for m in (38, 45, 50, 57, 62, 65): put(filt(saw(m, PL.END, .005), 900) * rise, 0, .052, (m % 3 - 1) * .3, .5)
beats = [10.0, 11.0, 12.0, 12.5, 13.0, 13.5, 14.0, 14.375, 14.75, 15.0, 15.25, 15.5, 15.6875, 15.875, 16.0625, 16.1875, 16.3125, 16.4375]
for i, a in enumerate(beats): put(taiko(), a, .14 + .026 * i, 0, .4)
for k in range(12): put(bell([74, 78, 81, 86, 90, 93, 98, 102, 105, 98, 102, 110][k], 1.), 15.8 + .06 * k, .03, .6 - .1 * k, .8)
# glass wave: held breath, then the foam
put(boom(1.4), 16.62, .9, 0, .3); put(bell(81, 2.4), 16.66, .07, -.2, .9); put(bell(86, 2.4), 16.7, .05, .2, .9)
put(filt(noise(PL.END), 2600, 'high') * FO * sm(tt, 16.8, 18.2) * (1 - sm(tt, 18.3, 24.)), 0, .055, 0, .3)
for k in range(110): a = 16.95 + 1.35 * rng.random() ** .6; f = rng.uniform(1500, 5200); d = T_(.05); put(np.sin(2 * np.pi * (f * d + f * 9 * d * d)) * np.exp(-d * 90), a, rng.uniform(.01, .03), rng.uniform(-.8, .8), .5)
# full power
B = 18.3; put(boom(2.), B, 1.1, 0, .2); put(taiko(), B, .9, 0, .5); n = T_(2.); put(filt(noise(2.), 900, 'high') * np.exp(-n * 1.7) * np.clip(n / .015, 0, 1), B, .20, 0, .5)
for a, ch in ((18.3, (38, 50, 57, 62, 66, 69, 74)), (19.4, (43, 50, 55, 59, 62, 67, 71)), (20.5, (38, 50, 57, 62, 66, 69, 78)), (21.6, (45, 52, 57, 61, 64, 69, 73))):
    for m in ch: put(filt(saw(m, 1.35, .006), 3000) * np.clip(T_(1.35) / .03, 0, 1) * np.exp(-T_(1.35) * .8), a, .055, (m % 5 - 2) * .2, .6)
    put(taiko(), a, .5, 0, .5); put(taiko(), a + .55, .3, 0, .5); put(taiko(), a + .825, .3, 0, .5)
# the two hits on the cliff, at the times of params/B.json (in the picture: 19.15 and 20.75), and smaller splashes around them
for a, g in ((19.15, 1.), (20.75, .62)): put(boom(2.4, 30), a, 1.0 * g, .25, .3); put(splash(2.6, 180), a, .62 * g, .3, .6); put(filt(noise(2.8), [500, 5200], 'band', 1) * np.clip(T_(2.8) / .5, 0, 1) * np.exp(-T_(2.8) * 1.3), a + .1, .20 * g, .35, .6)
for a, g, p in ((18.75, .22, -.3), (19.7, .22, .3), (20.2, .22, .4), (21.4, .24, .6), (22.0, .2, .2)): put(splash(), a, g, p, .5); put(boom(.8, 40), a, .4 * g / .3, p * .3, .2)
for k in range(150): a = 19.2 + rng.random() * 3.6; f = rng.uniform(1500, 5200); d = T_(.05); put(np.sin(2 * np.pi * (f * d + f * 9 * d * d)) * np.exp(-d * 90), a, rng.uniform(.008, .026), rng.uniform(-.8, .8), .5)
# the sea goes back down
put(filt(noise(2.6), [180, 1500], 'band', 1) * np.sin(np.pi * T_(2.6) / 2.6) ** 1.2, 22.5, .26, 0, .4)
for m in (50, 57, 62, 66, 69): put(filt(saw(m, 2.7, .005), 1200) * np.exp(-T_(2.7) * 1.1), 22.6, .05, (m % 5 - 2) * .2, .7)
# the sun sets, the lines light up again one by one: the notes of the title come back
for k, m in enumerate((62, 66, 69, 74, 78, 81)): put(pluck(m, 1.4), 23.75 + .13 * k, .075, -.5 + .2 * k, .7)
# mix: a large reverberation that wraps around, a soft limit, about -14 LUFS
ir = np.stack([filt(rng.standard_normal(int(2.2 * SR)), [180, 5200], 'band', 1) * np.exp(-T_(2.2) * 2.9) for _ in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0)); w2 = np.r_[wet[-SR * 3:], wet]; rv = np.stack([fftconvolve(w2[:, c], ir[:, c])[SR * 3:SR * 3 + N] for c in (0, 1)], 1)
x = dry + .8 * rv; x = np.stack([filt(np.r_[x[-SR:, c], x[:, c]], 28, 'high')[SR:] for c in (0, 1)], 1)
def rms(x, i, n): return 20 * np.log10(np.sqrt((x[i:i + n] ** 2).mean()) + 1e-9)
# target energy per half second: quiet inside Blender and at night, louder and louder with the wave
want = np.interp(np.arange(0, 25, .5) + .25, [0, 2.2, 3, 5, 6, 9, 9.8, 13, 16.3, 16.75, 18, 18.4, 20.5, 22.3, 24.2, 25], [-21, -22, -22, -18, -24, -18.5, -21, -17, -12.5, -15.5, -13.5, -10.5, -10, -12, -20, -21]); have = np.array([rms(x, i, SR // 2) for i in range(0, N, SR // 2)]); have += np.median(want - have); g = np.clip(want - have, -7, 7); x *= 10 ** (np.interp(tt, np.arange(0, 25, .5) + .25, g, period=25) / 20)[:, None]
def lufs(x): k = np.stack([sosfilt(butter(2, 60, 'high', fs=SR, output='sos'), x[:, c]) + .58 * filt(x[:, c], 1700, 'high', 1) for c in (0, 1)], 1); q = (k ** 2).sum(1); b = np.array([q[i:i + int(.4 * SR)].mean() for i in range(0, len(q) - int(.4 * SR), int(.1 * SR))]); l = -.691 + 10 * np.log10(b + 1e-12); m = b[l > -70].mean(); return -.691 + 10 * np.log10(b[l > -.691 + 10 * np.log10(m) - 10].mean())
g = 10 ** ((-14 - lufs(x)) / 20)
for _ in range(6): y = np.tanh(x * g / .95) * .95 * .92; g *= 10 ** ((-14 - lufs(y)) / 20)
with wave.open(sys.argv[1], 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
print('volume moyen', round(lufs(y), 1), 'crête', round(float(np.abs(y).max()), 2), '| énergie par demi-seconde', [round(float(rms(y, i, SR // 2))) for i in range(0, N, SR // 2)])
