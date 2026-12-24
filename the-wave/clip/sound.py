"""The soundtrack, written in code (no outside sound): sea, a hum for the lines of light, a rumble that follows the Wave slider, then the wave breaking.
python clip/sound.py output.wav"""
import sys, os, wave
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import plan as PL
from scipy.signal import fftconvolve, butter, sosfilt
SR = 48000; N = int(PL.END * SR); rng = np.random.default_rng(3); TAIL = SR * 2
dry, wet = np.zeros((N + TAIL, 2)), np.zeros((N + TAIL, 2)); mt = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(sig, t, g=1., pan=0., rev=.25):
    s = np.asarray(sig) * g; i = int(round(t * SR)); n = min(len(s), N + TAIL - i); s = s[:n].copy(); f = min(96, n // 4); s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f); st = np.stack([s * min(1, 1 - pan), s * min(1, 1 + pan)], 1); dry[i:i + n] += st * (1 - rev * .5); wet[i:i + n] += st * rev
T_ = lambda d: np.arange(int(d * SR)) / SR
def filt(x, f, kind='low', o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def sweep(x, cut, bands=(120, 260, 520, 1000, 1900, 3600, 7000)):
    """noise that opens little by little: each band comes in when the opening (0 to 1, one value per sample) reaches it"""
    y = filt(x, bands[0]) * np.clip(cut * 3, 0, 1); K = len(bands) - 1
    for k in range(K): y += filt(x, [bands[k], bands[k + 1]], 'band', 1) * np.clip(cut * (K + 1) - k, 0, 1) * .8 ** k
    return y
def saw(m, d, det=.004): t = T_(d); return sum(2 * ((t * mt(m) * (1 + k * det) + k * .31) % 1) - 1 for k in (-1, 0, 1)) / 3
def pluck(m, d=1.2): t = T_(d); f = mt(m); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.2 + 1.8 * k)) / k ** 1.3 for k in range(1, 7))
def bell(m, d=1.6): t = T_(d); f = mt(m); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * q) for r, a, q in ((1, 1, 2.2), (2, .5, 3), (2.76, .3, 4.5), (5.4, .12, 8)))
def boom(d=1.6): t = T_(d); return np.sin(2 * np.pi * (34 * t + 62 * .07 * (1 - np.exp(-t / .07)))) * np.exp(-t * 2.8)
def taiko(): t = T_(.7); return np.sin(2 * np.pi * (58 * t + 3.2 * (1 - np.exp(-t / .04)))) * np.exp(-t * 6) + .35 * filt(rng.standard_normal(len(t)), 900) * np.exp(-t * 22)
D = PL.END + 1; tt = T_(D); W = np.interp(tt, np.arange(PL.N + 30) / PL.FPS, [PL.wave(min(f / PL.FPS, PL.END)) for f in range(PL.N + 30)]); F = np.interp(tt, np.arange(PL.N + 30) / PL.FPS, [PL.force(f / PL.FPS) for f in range(PL.N + 30)])
# the sea: always there, calm at first
for pan, ph in ((-.7, 0.), (.7, 1.7)): put(filt(noise(D), [260, 2400], 'band', 1) * (.55 + .45 * np.sin(2 * np.pi * tt / 3.4 + ph)) * (1 + 1.2 * W), 0, .085, pan, .2)
for a in (.05, .62, .9, 1.5, 1.95): put(np.sin(2 * np.pi * (520 * T_(.09) + 2600 * T_(.09) ** 2)) * np.exp(-T_(.09) * 45), a, .05 * rng.uniform(.6, 1), rng.uniform(-.5, .5), .5)  # small drops
# the lines of light: a hum, and one plucked note for each time the first frame would otherwise be silent
for m, g in ((62, .05), (69, .045), (74, .03), (81, .014)): put(np.sin(2 * np.pi * mt(m) * tt + .6 * np.sin(2 * np.pi * 5.1 * tt)) * (1 - PL.sm(tt, 4.4, 5.3)) * (.8 + .2 * np.sin(2 * np.pi * .7 * tt + m)), 0, g, (m % 5 - 2) * .15, .6)
for k, m in enumerate((62, 69, 74, 78, 81)): put(pluck(m, 1.6), .0 + .045 * k, .10, -.4 + .2 * k, .6)
# the slider: one small tick for every 4 % of the real value, climbing the scale of D
S = [0, 2, 4, 7, 9]; ti = np.arange(0, PL.END, .001); w = np.array([PL.wave(x) for x in ti])
for k in range(1, 25): x = ti[min(np.searchsorted(w, k * .04), len(ti) - 1)]; m = 62 + 12 * (k // 5) // 2 + S[k % 5]; put(pluck(m + 12, .35), x, .045 + .001 * k, .25 * (-1) ** k, .35)
# the water rises: a rumble and a wind that open with the slider, a held chord under them
put(sweep(noise(D), W ** 1.3) * W ** 1.4 * (1 - .35 * PL.sm(tt, 5.45, 6.2)), 0, .34, 0, .25); put(filt(noise(D), [28, 85], 'band', 1) * W ** 1.6, 0, 1.5, 0, .1)
for m in (38, 45, 50, 57, 62, 66): put(filt(saw(m, D, .005), 900) * PL.sm(W, .08, .9) * (1 - PL.sm(tt, 6.2, 7.4) * .5), 0, .055, (m % 3 - 1) * .3, .5)
for i, a in enumerate((2.4, 3.0, 3.6, 4.05, 4.5, 4.8, 5.05, 5.25)): put(taiko(), a, .16 + .045 * i, 0, .4)
# the lines go out one by one as the water fills them
for k in range(12): put(bell([74, 78, 81, 86, 90, 93, 98, 102, 105, 98, 102, 110][k], 1.), 4.6 + .052 * k, .035, .6 - .1 * k, .8)
# the wave stands, then falls on the rocks
B = 5.4; put(boom(), B, 1.0, 0, .2); put(taiko(), B, .8, 0, .5); n = T_(1.6); put(filt(noise(1.6), 900, 'high') * np.exp(-n * 2.0) * np.clip(n / .015, 0, 1), B, .20, 0, .5)
for m in (38, 50, 57, 62, 66, 69, 74): put(filt(saw(m, 1.9, .006), 3200) * np.clip(T_(1.9) / .03, 0, 1) * np.exp(-T_(1.9) * .7), B, .06, (m % 5 - 2) * .2, .6)
for a, g, p in ((5.72, .26, .5), (5.95, .34, .2), (6.3, .24, -.4), (6.62, .2, .6)): put(filt(noise(1.1), [400, 6500], 'band', 1) * np.exp(-T_(1.1) * 3.4) * np.clip(T_(1.1) / .03, 0, 1), a, g, p, .5); put(boom(.7), a, .35 * g / .3, p * .3, .2)
for k in range(60): a = 5.8 + rng.random() * 1.15; f = rng.uniform(1500, 5200); d = T_(.05); put(np.sin(2 * np.pi * (f * d + f * 9 * d * d)) * np.exp(-d * 90), a, rng.uniform(.01, .035), rng.uniform(-.8, .8), .5)  # falling drops
# mix: a large reverberation, a soft limit, about -14 LUFS
ir = np.stack([filt(rng.standard_normal(int(2.2 * SR)), [180, 5200], 'band', 1) * np.exp(-T_(2.2) * 2.9) for _ in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0)); rv = np.stack([fftconvolve(wet[:, c], ir[:, c])[:N + TAIL] for c in (0, 1)], 1)
x = (dry + .8 * rv)[:N]; x = np.stack([filt(x[:, c], 28, 'high') for c in (0, 1)], 1)
def lufs(x): k = np.stack([sosfilt(butter(2, 60, 'high', fs=SR, output='sos'), x[:, c]) + .58 * filt(x[:, c], 1700, 'high', 1) for c in (0, 1)], 1); q = (k ** 2).sum(1); b = np.array([q[i:i + int(.4 * SR)].mean() for i in range(0, len(q) - int(.4 * SR), int(.1 * SR))]); l = -.691 + 10 * np.log10(b + 1e-12); m = b[l > -70].mean(); return -.691 + 10 * np.log10(b[l > -.691 + 10 * np.log10(m) - 10].mean())
g = 10 ** ((-14 - lufs(x)) / 20)
for _ in range(6): y = np.tanh(x * g / .95) * .95 * .92; g *= 10 ** ((-14 - lufs(y)) / 20)
f = int(.18 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** .7
with wave.open(sys.argv[1], 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
print('volume moyen', round(lufs(y), 1), 'crête', round(float(np.abs(y).max()), 2), '| énergie par demi-seconde', [round(float(20 * np.log10(np.sqrt((y[i:i + SR // 2] ** 2).mean()) + 1e-9))) for i in range(0, N, SR // 2)])
