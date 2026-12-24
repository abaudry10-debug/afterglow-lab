# Son provisoire de la prévisualisation : la musique de la version 3, et un effet par geste montré à l'écran.
#   python3 son_apercu.py DOSSIER_SON_V3 SORTIE.wav        (DOSSIER_SON_V3 : music.wav et fx.wav produits par ../../last-spark-v3/video/music.py)
import sys
from synth import *
from apercu import SKIP, A_END, C_END, LINES, DUR
def read(p):
    w = wave.open(p); b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 3); x = np.zeros((len(b), 4), np.uint8); x[:, 1:] = b; return (x.view(np.int32).reshape(-1, 2).T / 2 ** 31).astype(np.float32)
N = int(DUR * SR); a = int(SKIP * SR); m = read(sys.argv[1] + '/music.wav')[:, a:a + N]; v3 = read(sys.argv[1] + '/fx.wav')[:, a:a + int(A_END * SR)]
fade = np.ones(N); t = np.arange(N) / SR; fade *= np.clip((DUR - t) / .35, 0, 1) * np.clip(t / .01, 0, 1)
fx = np.zeros((2, N + 6 * SR), np.float32); v3 *= np.clip((A_END - np.arange(v3.shape[1]) / SR) / .3, 0, 1); put(fx, 0, v3, 1.)
def ticks(t0, d, f0, f1, g):   # le curseur glisse : un petit cran par pas
    for k in range(18): q = k / 17; u = T_(.022); put(fx, t0 + d * (q * q * (3 - 2 * q)), filt(noise(.022), 'band', [2600, 8000]) * np.exp(-u * 240) + .5 * np.sin(TAU * f0 * (f1 / f0) ** q * u) * np.exp(-u * 170), g, .2)
def key(t0): u = T_(.05); put(fx, t0, filt(noise(.05), 'band', [900, 5200]) * np.exp(-u * 110) + .5 * np.sin(TAU * 190 * u) * np.exp(-u * 70), .5)
put(fx, A_END - .05, sweep(.75, 3800, 300, .5, .8), .22); ticks(4.95, .75, 1700, 420, .20); put(fx, 4.95, sweep(.9, 2400, 180, .5, .8) * .8, .16)
ticks(5.95, .6, 420, 2100, .22); put(fx, 5.95, sweep(.8, 300, 4200, .5), .16); put(fx, 6.45, sweep(.6, 400, 6500, .5, 1.3) * up(.6)[:int(.6 * SR)], .30); put(fx, C_END, impact(1.6, 46), .45)
for t0, x, g in ((LINES[0], glass([62, 69, 74, 77], .05, 1.8, .6), .42), (LINES[1], s_tide()[:, :int(1.4 * SR)] * np.clip((1.4 - T_(1.4)) / .5, 0, 1), .50), (LINES[2], s_bloom()[:, :int(3 * SR)], .62)): key(t0 - .03); put(fx, t0, x, g)
x = (m * .92 + fx[:, :N]) * fade; g = 10 ** ((-14.2 - loud(x)) / 20); x = limit(x * g, 10 ** (-1.4 / 20)); write(sys.argv[2], x.astype(np.float32)); print('niveau', round(loud(x), 1), 'LUFS, crête', round(db(tp(x)), 1), 'dB')
