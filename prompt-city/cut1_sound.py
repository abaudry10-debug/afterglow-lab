# Son provisoire de l'aperçu : nappe, basse, arpège, impacts calés sur les coupes. python3 cut1_sound.py SORTIE.wav   (120 BPM, 27 s, boucle)
import numpy as np, sys, wave
SR = 48000; N = 27 * SR; rng = np.random.default_rng(4); mix = np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(t, x, g=1., pan=0.):   # ce qui dépasse la fin revient au début : la boucle est continue
    i = (int(t * SR) + np.arange(len(x))) % N; mix[i, 0] += x * g * (1 - pan) ** .5; mix[i, 1] += x * g * (1 + pan) ** .5
def lp(x, fc):  # filtre passe-bas doux, par FFT
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def env(n, a, r): t = np.arange(n) / SR; return np.clip(t / a, 0, 1) * np.clip((n / SR - t) / r, 0, 1)
def pad(t, d, notes, g, fc):
    n = int(d * SR); tt = np.arange(n) / SR; x = sum(2 * ((hz(m) * c * tt + rng.random()) % 1) - 1 for m in notes for c in (.997, 1.003)); y = lp(x, fc) * env(n, .35, .6); add(t, y, g / len(notes), -.25); add(t + .011, y, g / len(notes), .25)
def pluck(t, m, g, pan): n = int(.5 * SR); tt = np.arange(n) / SR; add(t, (np.sin(2 * np.pi * hz(m) * tt) + .35 * np.sin(4 * np.pi * hz(m) * tt)) * np.exp(-tt * 9) * np.clip(tt / .003, 0, 1), g, pan); 
def kick(t, g=.5): n = int(.35 * SR); tt = np.arange(n) / SR; add(t, np.sin(2 * np.pi * (46 * tt + 7 * (1 - np.exp(-tt * 28)))) * np.exp(-tt * 9) * np.clip(tt / .002, 0, 1), g)
def boom(t, g=.6): n = int(1.6 * SR); tt = np.arange(n) / SR; add(t, np.sin(2 * np.pi * (38 * tt + 6 * (1 - np.exp(-tt * 12)))) * np.exp(-tt * 2.6), g); add(t, lp(rng.standard_normal(n), 1800) * np.exp(-tt * 6), g * .5)
def rise(t1, d, g): n = int(d * SR); k = np.arange(n) / n; w = lp(rng.standard_normal(n), 5000); add(t1 - d, w * k ** 3, g)
def tick(t, g=.12, m=88): n = int(.05 * SR); tt = np.arange(n) / SR; add(t, np.sin(2 * np.pi * hz(m) * tt) * np.exp(-tt * 90), g)
CH = [(38, 57, 62, 65), (34, 58, 62, 65), (41, 57, 60, 65), (36, 55, 60, 64)]
for b in range(0, 27, 3): c = CH[b // 3 % 4]; big = b >= 21 or b < 2; pad(b, 3.5, c[1:], .30 if big else .17, 1900 if big else 900); pad(b, 3.3, (c[0],), .20, 260)
for k in range(8 * 27 // 2):   # arpège en croches, plus haut quand la ville pousse
    t = k * .25; c = CH[int(t) // 3 % 4]
    if 5 <= t < 21 or t >= 23: pluck(t, c[1 + k % 3] + (24 if 11.5 <= t < 17 and k % 2 else 12), .07 if t < 10 else .10, -.4 if k % 2 else .4)
for k in range(54):
    t = k * .5
    if 5 <= t < 20.5 or t >= 22.5 or t < 2: kick(t, .42)
for t, g in ((0, .75), (5, .45), (10, .4), (17, .4), (21, .9)): boom(t, g); rise(t if t else 27, 1.2 if g > .6 else .6, .35 if g > .6 else .18)
for k in range(24): tick(2.02 + k * .047, .035 + .02 * (k % 3), 84 + rng.integers(0, 5))   # frappe du prompt
for i, t in enumerate((5.55, 6.1, 6.65, 6.89, 7.13, 7.37, 7.61, 8.0)): pluck(t, 62 + (0, 3, 5, 7, 10, 12, 15, 19)[i], .22, 0); kick(t, .25)   # une note par pièce posée
for t in (11.0, 20.0): tick(t, .3, 80); boom(t, .35); pluck(t, 74, .25, 0)   # les deux câbles
mix = np.tanh(mix * 1.15); mix *= .80 / np.abs(mix).max()
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
