# Musique et effets de la version intégrée, entièrement synthétisés (même musique que ../v2/music.py, gestes recalés sur flow.py).  python3 music3.py DOSSIER  ->  music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm, ré mineur ; le minutage vient de flow.py et de ../v2/timeline.py ; la fin se replie sur le début (boucle). La réverbération qui dépasse la fin repart au début.
import sys, os, json, math, subprocess, wave
import numpy as np
from numba import njit, prange
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2')]
import flow
from timeline import DUR, when
SEG = dict(accroche=(0, 3.5), claude=(3.5, 6.0), script=(6.0, 7.5), noeuds=(7.5, 11.0), courbe=(11.0, 13.25), iles=(13.25, 15.25), couchant=(15.25, 17.5), vague=(17.5, 20.0), revelation=(20.0, 22.0), final=(22.0, 27.0))
SR = 48000; N = int(DUR * SR); PADN = 6 * SR; TOT = N + PADN; rng = np.random.default_rng(7); TAU = 2 * math.pi
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def bus(): return np.zeros((2, TOT), np.float32)
def put(b, t, x, g=1., pan=0.):   # x mono ou stéréo
    i = int(round(t * SR)); x = np.atleast_2d(x); x = np.vstack([x[0] * math.cos((pan + 1) * math.pi / 4), x[0] * math.sin((pan + 1) * math.pi / 4)]) * 1.414 if len(x) == 1 else x
    if i < 0: x = x[:, -i:]; i = 0
    n = min(x.shape[1], TOT - i)
    if n > 0: b[:, i:i + n] += (g * x[:, :n]).astype(np.float32)
def T_(d): return np.arange(int(d * SR)) / SR
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x, axis=-1)
def env(t, a, d, s=0., r=None, dur=None):
    e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / d))
    return e if r is None else e * np.clip((dur - t) / r, 0, 1)
@njit(parallel=True, fastmath=True, cache=True)
def additive(f0, ph, cut, n, sr, maxp, tilt):  # somme d'harmoniques en dents de scie, brillance cut[t] : sans repliement
    P = len(f0); o = np.zeros(n, np.float32); K = 8; res = np.zeros((K, n), np.float32)
    for k in prange(K):
        for v in range(k, P, K):
            for h in range(1, maxp + 1):
                f = f0[v] * h
                if f > 15000: break
                w = 2 * np.pi * f / sr; p = ph[v] * h; a = 1. / h ** tilt
                for i in range(n): 
                    q = f / cut[i]
                    if q < 5: res[k, i] += a * np.sin(p + w * i) / (1. + q * q * q)
    for k in range(K):
        for i in range(n): o[i] += res[k, i]
    return o
def saws(notes, dur, cut, det=.11, voices=3, maxp=40, tilt=1.0):   # stéréo, voix désaccordées
    n = int(dur * SR); c = (np.full(n, cut) if np.isscalar(cut) else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(cut)), cut)).astype(np.float32); o = []
    for ch in range(2):
        f = np.array([hz(m + det * (2 * (v + .5 * ch) / max(1, voices - .5) - 1)) for m in notes for v in range(voices)]); o.append(additive(f, rng.uniform(0, TAU, len(f)), c, n, SR, maxp, tilt) / len(notes) ** .7 / voices ** .6)
    return np.array(o)
def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
def sweep(d, f0, f1, q=.35, curve=1.6):  # bruit filtré glissant (souffles, montées), par petits blocs superposés
    n = int(d * SR); x = noise(d + .1); o = np.zeros(n); H = 1024; W = np.hanning(2 * H)
    for i in range(0, n - 2 * H, H):
        k = (i / n) ** curve; f = f0 * (f1 / f0) ** k; X = np.fft.rfft(x[i:i + 2 * H] * W); F = np.fft.rfftfreq(2 * H, 1 / SR); X *= np.exp(-(np.log2(np.maximum(F, 1) / f) / q) ** 2 / 2); o[i:i + 2 * H] += np.fft.irfft(X)
    return o / (np.abs(o).max() + 1e-9)
def bell(m, d=1.2, br=1.): t = T_(d); f = hz(m); return (np.sin(TAU * f * t + 1.4 * br * np.exp(-t * 9) * np.sin(TAU * 3.01 * f * t)) * np.exp(-t * 3.4 / d * 1.6) + .25 * np.sin(TAU * 2.003 * f * t) * np.exp(-t * 7)) * np.minimum(1, t / .002)
def kick(p=1.): t = T_(.42); f = 46 + 110 * np.exp(-t * 34); return np.tanh(1.7 * np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 8)) * np.clip((.42 - t) / .05, 0, 1) * p + .30 * filt(noise(.42), 'high', 1800) * np.exp(-t * 220)
def taiko(f=58, d=1.1): t = T_(d); q = f * (1 + .9 * np.exp(-t * 26)); return np.tanh(1.5 * np.sin(TAU * np.cumsum(q) / SR) * np.exp(-t * 4.2)) + .35 * filt(noise(d), 'low', 700) * np.exp(-t * 18) + .10 * filt(noise(d), 'band', [900, 3500]) * np.exp(-t * 40)
def clap(): t = T_(.35); e = sum(np.exp(-np.maximum(0, t - k) * 90) * (t >= k) for k in (0, .011, .023)) + .8 * np.exp(-t * 17); return filt(noise(.35), 'band', [900, 7000]) * e * .5
def hat(d=.05): t = T_(d * 5); return filt(noise(d * 5), 'high', 7500) * np.exp(-t / d) * .5
def impact(d=3.2, f=40): t = T_(d); return .55 * np.tanh(2.2 * np.sin(TAU * np.cumsum(f * (1 + 1.6 * np.exp(-t * 12))) / SR) * np.exp(-t * 1.6)) + .5 * filt(noise(d), 'low', 420) * np.exp(-t * 5) + .34 * filt(noise(d), 'band', [500, 7000]) * np.exp(-t * 9)
def ir(d, lo, hi, pre=.012):  # réverbération : bruit décroissant, plus sourd avec le temps
    n = int(d * SR); t = np.arange(n) / SR; o = []
    for _ in range(2): x = rng.standard_normal(n) * np.exp(-t * 6.9 / d); y = filt(x, 'low', hi); k = np.exp(-t * 3 / d); o.append(filt(x * k * .5 + y * (1 - k * .5), 'high', lo))
    o = np.array(o); o[:, :int(pre * SR)] *= .05; return o / np.sqrt((o ** 2).sum(axis=1, keepdims=True))
def verb(b, I): return np.array([fftconvolve(b[c], I[c])[:TOT] for c in range(2)], np.float32)
def pingpong(b, d, fb=.45, n=6):
    o = np.zeros_like(b); m = b.mean(axis=0); s = int(d * SR)
    for k in range(1, n): o[k % 2, k * s:] += m[:-k * s] * fb ** k
    return o
# ── harmonie : (début, fin, basse, accord) ──
CH = [(0, 2, 38, (62, 65, 69, 76)), (2, 3.5, 34, (62, 65, 70, 74)), (3.5, 5.5, 43, (58, 62, 67, 69)), (5.5, 7, 41, (57, 60, 65, 69)), (7, 8.5, 38, (57, 62, 65, 69)), (8.5, 10, 36, (55, 60, 64, 67)), (10, 12, 34, (58, 62, 65, 69)), (12, 14, 41, (57, 60, 65, 72)), (14, 16, 36, (60, 64, 67, 74)),
      (16, 17.5, 43, (58, 62, 67, 70)), (17.5, 20, 45, (57, 62, 64, 69)), (20, 22, 38, (62, 65, 69, 74)), (22, 24, 34, (62, 65, 70, 77)), (24, 25.0, 41, (60, 65, 69, 72)), (25.0, 27, 36, (60, 64, 67, 76))]
def chord(t): return next(c for c in CH if c[0] <= t < c[1])
pads, arp, bass, drums, lead, big, fx = [bus() for _ in range(7)]
for a, b, r, c in CH:   # nappe : ouverte dans l'accroche et au final, voilée pendant Claude Code
    lv, cut = (.9, [700, 3400]) if a < 3.5 else (.95, [600, 1500]) if a < 7 else (.6, [650, 1300]) if a < 10 else (.7, [900, 2000]) if a < 16 else (.8, [900, 4200]) if a < 20 else (1.0, [3400, 2600])
    d = b - a + .5; x = saws(c, d, cut); t = T_(d)[:x.shape[1]]; put(pads, a, x * np.minimum(1, t / (.05 if a in (0, 20) else .25)) * np.clip((d - t) / .5, 0, 1), (.30 * lv))
# basse : pulsation en croches, puis en doubles
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t); s = 7 <= t < 26.5
    if t < 10 and k % 2: continue
    g = .55 if t < 3.5 else .34 if t < 7 else .6 if t < 10 else .85 if t < 17.5 else .55 + .3 * (t - 17.5) / 2.5 if t < 20 else 1.0; g *= 1 if k % 2 == 0 else .72; d = .42 if t < 10 else .27; n = r if r >= 34 else r + 12; tt = T_(d); f = hz(n)
    x = saws((n, n + 12 if t >= 10 else n), d, np.array([2400, 800, 380]) * (1.5 if t >= 20 else 1), det=.05, voices=2, maxp=24).mean(axis=0) * .95 + np.sin(TAU * f * tt) * .42; put(bass, t, x * np.minimum(1, tt / .004) * np.exp(-tt / (d * .55)) * np.clip((d - tt) / .03, 0, 1), .34 * g)
# arpège : entre avec les premiers gestes dans Blender, se densifie, reste au final
PAT = [0, 2, 1, 3, 2, 4, 3, 5, 1, 3, 2, 5, 4, 3, 2, 1]
for k in range(int(DUR * 8)):
    t = k / 8; a, b, r, c = chord(t)
    if t < 4.0 or t > 26.4: continue
    if t < 10 and k % 2: continue
    q = PAT[k % 16]; m = (list(c) + [c[0] + 12, c[1] + 12])[q] + (12 if t >= 12 else 0); g = .24 if t < 7 else .30 if t < 10 else .34 + .2 * (t - 10) / 6 if t < 16 else .42 if t < 20 else .44; g *= [1, .6, .75, .6][k % 4]; put(arp, t, bell(m, .5, .7 + .06 * max(0, t - 7) if t < 20 else 1.3), .44 * g, math.sin(k * 1.7) * .55)
# batterie
kicks = [0, 1.0, 1.5, 2.0, 3.0] + [6.5] + [8 + .5 * k for k in range(16)] + [16, 16.5, 17] + [20 + .5 * k for k in range(13)]
for t in kicks: put(drums, t, kick(), .42 if t < 8 else .44 if t < 10 else .50 if t < 20 else .58)
for t in [11, 12, 13, 14, 15]: put(drums, t + .5 - .5, clap(), .0)
for k in range(7): put(drums, 8.5 + k, clap(), .22 + .04 * k)
for k in range(6): put(drums, 20.5 + k, clap(), .55)
for k in range(int(7 * 8)):
    t = 9 + k / 8; put(drums, t, hat(.03 if k % 4 != 2 else .07), (.14 + .18 * k / 56) * (1 if k % 2 == 0 else .6), .3 if k % 2 else -.2)
for k in range(int(6.4 * 8)): put(drums, 20 + k / 8, hat(.03 if k % 4 != 2 else .10), .34 * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
for t, f, g in [(0, 52, .9), (1.5, 58, .7), (3.0, 66, .5), (3.25, 74, .5), (6.5, 55, .6), (8, 50, .9), (11, 55, .7), (13.25, 52, .8), (15.25, 58, .5), (16, 50, .6)] + [(20 + k, 50, .9) for k in range(0, 7, 2)] + [(21.75, 66, .55), (23.5, 66, .5), (23.75, 74, .55), (25.0, 50, 1.0), (24.75, 72, .5), (24.875, 80, .5)]: put(big, t, taiko(f), g * .44)
for k in range(20): t = 17.5 + 2.5 * (1 - (1 - k / 20) ** 1.0); put(big, t, taiko(64 + k, .5), .08 + .34 * (k / 20) ** 1.3, .25 * (-1) ** k)   # roulement pendant que les fenêtres s'allument
# cuivres graves : naissance de la ville, révélation finale, sortie sur le canal
for t0, n, d, g in [(0, 26, 2.2, .9), (2.0, 34, 1.5, .5), (8.0, 34, 1.8, .45), (11.0, 29, 1.9, .5), (13.25, 36, 1.8, .55), (20, 26, 2.4, 1.0), (22, 34, 2.0, .6), (24, 29, 1.05, .55), (25.0, 36, 1.7, .85)]:
    x = saws((n, n + 12, n + 19), d, [400, 3600, 2300, 700], det=.09, voices=3, maxp=50); t = T_(d)[:x.shape[1]]; put(big, t0, np.tanh(2.0 * x) * np.minimum(1, t / .06) * np.exp(-t / (d * .6)) * np.clip((d - t) / .2, 0, 1), .30 * g)
# thème : quatre notes dans l'accroche, la phrase entière au final
def voice(m, d, g, t0):
    n = int((d + .35) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 5.1 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.25 * (1 / (1 + (h * hz(m) / 5200) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .07) * np.clip((d + .35 - t) / .35, 0, 1), .125 * g)
for t0, m, d in [(1.5, 69, .5), (2.0, 74, .5), (2.5, 77, .5), (3.0, 81, .6)]: voice(m, d, .7, t0)
for t0, m, d in [(20, 74, 1.0), (21, 77, .5), (21.5, 81, .5), (22, 82, 1.0), (23, 81, .5), (23.5, 77, .5), (24, 81, .5), (24.5, 84, .5), (25.0, 88, 1.4)]: voice(m, d, 1., t0); voice(m - 12, d, .7, t0)
# ── effets, chacun lié à une image ──
def ev(n, T, d=None): x = when(n, T); return d if x is None else x
# accroche : la terre gronde, la ville monte, les fenêtres s'allument, la caméra file
put(fx, 0, impact(3.0, 38), .55); g = T_(1.3); put(fx, .0, filt(noise(1.3), 'band', [60, 420]) * np.sin(np.pi * np.minimum(1, g / 1.3)) ** .6, .85)
for k in range(26): put(fx, .02 + 1.0 * (k / 26) ** .8, filt(noise(.09), 'band', [300 + 40 * k, 2200 + 90 * k]) * np.exp(-T_(.09) * 45), .16, rng.uniform(-.7, .7))
LIT = [86, 81, 88, 93, 89, 84, 91, 96, 98, 93, 101, 96]
for k in range(16): put(fx, ev('hook', .95) + 1.0 * k / 16, bell(LIT[k % 12], .5, .5), .045, rng.uniform(-.8, .8))
x = sweep(1.5, 250, 2600, .55); put(fx, 1.95, x * np.sin(np.pi * np.linspace(0, 1, len(x)) ** 1.6) ** 1.3, .30, -.1)
# Claude Code : la bande se rembobine, touches du clavier, réponse
x = sweep(2.5, 3200, 240, .5, .8); t = np.linspace(0, 1, len(x)); put(fx, 3.5, x * (1 - t) ** .5 * np.minimum(1, t * 25) * (.65 + .35 * np.sin(TAU * 13 * t * t * 2)), .34)
keys = [3.58 + .97 * k / 34 for k in range(34)]   # la frappe visible dans la vraie session, puis le fichier apparaît à 4,73 s
for t in keys: d = T_(.035); put(fx, t, (filt(noise(.035), 'band', [1800, 6500]) * np.exp(-d * 190) + .5 * np.sin(TAU * 190 * d) * np.exp(-d * 120)), rng.uniform(.10, .16), rng.uniform(-.25, .25))
put(fx, keys[-1] + .12, bell(74, .6, .4) + 0, .10); put(fx, keys[-1] + .20, bell(81, .7, .4), .10)
# le script : la ligne s'exécute, la flèche sort du sol
for t in (6.0, 6.5): put(fx, t - .02, bell(98, .12, .2), .09)
t = flow.SPIRE[0]; x = sweep(1.0, 300, 4200, .35); put(fx, t, x * np.linspace(0, 1, len(x)) ** .6 * np.clip((1 - np.linspace(0, 1, len(x))) * 9, 0, 1), .17); put(fx, t, impact(1.4, 48), .40); put(fx, t, filt(noise(.9), 'band', [80, 900]) * np.exp(-T_(.9) * 5), .34); [put(fx, t + .42, bell(m, 1.6, .4), .08) for m in (86, 93)]
# le câble : prise, branchement, l'énergie descend du ciel, les premiers immeubles se lèvent
c = lambda g=.2: (filt(noise(.05), 'band', [1200, 5200]) * np.exp(-T_(.05) * 120)) * g
t = flow.PLUG; put(fx, 7.55, c(), 1); put(fx, t, c(.34), 1); [put(fx, t + q, bell(m, .6, .5), .13) for q, m in ((0, 86), (.06, 93))]; put(fx, t, impact(1.6, 44), .42); x = sweep(.45, 5200, 420, .4, .8); put(fx, t, x * np.linspace(1, .1, len(x)), .22)
for k in range(14): put(fx, t + .12 + .055 * k, filt(noise(.10), 'band', [200, 1500]) * np.exp(-T_(.10) * 38) + .4 * bell(62 + [0, 3, 7, 10, 12][k % 5], .10, .3)[:int(.10 * SR)], .13, rng.uniform(-.6, .6))
# la densité : un tintement par vague d'immeubles, de plus en plus serrés et de plus en plus hauts
a, b = flow.DENS
for k in range(34): put(fx, a + (b - a) * (k / 34) ** .8, filt(noise(.07), 'band', [350 + 45 * k, 1800 + 110 * k]) * np.exp(-T_(.07) * 50) + .35 * bell(62 + [0, 3, 7, 10, 12][k % 5] + 12 * (k // 12), .07, .3)[:int(.07 * SR)], .12 + .003 * k, rng.uniform(-.7, .7))
# la courbe : elle quitte le nœud, puis la ville grandit
t0, t1 = flow.SKY; x = sweep(.5, 900, 4200, .4); put(fx, t0 - .08, x * np.sin(np.pi * np.linspace(0, 1, len(x))), .12); d = T_(t1 - t0); put(fx, t0, np.sin(TAU * np.cumsum(hz(50) * 2 ** (d / d[-1] * 1.58)) / SR) * np.sin(np.pi * np.minimum(1, d / d[-1])) ** .6, .12); x = sweep(t1 - t0, 140, 1300, .5); put(fx, t0, x * np.linspace(0, 1, len(x)), .20); put(fx, t0 + .1, filt(noise(1.5), 'band', [50, 300]) * np.sin(np.pi * T_(1.5) / 1.5) ** .8, .45)
# les îles : un tambour et une note par île
t0, t1 = flow.ISL
for k in range(8): t = t0 + .08 + (t1 - t0 - .35) * k / 7; put(fx, t, taiko(52 + 5 * k, .5), .22, (-.6, .6, -.4, .4, -.7, .7, -.2, .2)[k]); put(fx, t, bell([74, 77, 81, 86, 89, 93, 98, 101][k], .6, .5), .08, (.6, -.6, .4, -.4, .7, -.7, .2, -.2)[k])
# lumière : le couchant se lève, puis la vague de fenêtres
t0, t1 = flow.SUN; put(fx, t0, c(.22), 1); x = sweep(t1 - t0, 200, 1700, .8); put(fx, t0, x * np.sin(np.pi * np.linspace(0, 1, len(x))), .17)
for k in range(70): u = (k / 70) ** .8; put(fx, 17.75 + 1.75 * u, bell(LIT[(k * 5) % 12] - 12 * (k % 3 == 0) + (12 if u > .7 and k % 2 else 0), .35, .5), .045 + .045 * u, rng.uniform(-.9, .9))
x = sweep(2.5, 120, 6500, .5, 1.3); t = np.linspace(0, 1, len(x)); put(fx, 17.5, x * t ** 1.7 * np.clip((1 - t) * 40, 0, 1), .50)
# final : la révélation, la cascade frôlée, le canal, la ville qui se replie
put(fx, 20.0, impact(3.4, 36), .80); q = T_(7.0); w = np.stack([filt(noise(7.0), 'band', [350, 6500]) for _ in range(2)]); near = np.exp(-((q - 4.45) / .75) ** 2); put(fx, 20.0, w * (.02 + .34 * near) * np.clip((6.6 - q) / .5, 0, 1) * np.minimum(1, q / .1), .42)
x = sweep(1.6, 2600, 260, .55, .8); put(fx, 20.35, x * np.sin(np.pi * np.linspace(0, 1, len(x)) ** .8), .30, .1)   # le grand recul
x = sweep(1.5, 300, 3000, .55); put(fx, 23.55, x * np.linspace(0, 1, len(x)) ** 1.7 * np.clip((1 - np.linspace(0, 1, len(x))) * 14, 0, 1), .30); put(fx, 25.0, impact(1.8, 40), .55); [put(fx, 25.0 + .05 * k, bell(m, 1.4, .5), .07, (-.5, .5)[k % 2]) for k, m in enumerate((84, 88, 91, 96))]
x = sweep(.62, 5200, 160, .6, 1.0); t = np.linspace(0, 1, len(x)); put(fx, 26.38, x * t ** 1.4 * np.clip((1 - t) * 30, 0, 1), .42); put(fx, 26.5, filt(noise(.5), 'band', [50, 300]) * np.linspace(0, 1, int(.5 * SR)) ** 1.5, .55)   # aspiration vers le début
# ── mélange ──
tt = np.arange(TOT) / SR; duck = np.ones(TOT)
for t in kicks: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .42 * np.exp(-np.arange(n) / SR / .11))
hall, room = ir(3.6, 180, 3800), ir(1.1, 250, 7000)
arpd = arp + .55 * pingpong(arp, .375, .5); cutm = np.ones(TOT); i0, i1 = int(26.45 * SR), int(27 * SR); cutm[i0:i1] = np.linspace(1, .15, i1 - i0); cutm[i1:] = .15
mus = (pads * duck + .35 * verb(pads, hall)) + bass * duck + arpd * duck + .40 * verb(arpd, hall) + drums + .10 * verb(drums, room) + big + .28 * verb(big, hall) + lead + .55 * verb(lead, hall); mus = mus * cutm
fxs = fx + .22 * verb(fx, hall)
def wrap(b): o = b[:, :N].copy(); o[:, :PADN] += b[:, N:N + PADN]; return o
def tone(b):   # moins d'infra-graves (inaudibles sur un téléphone), un peu d'air
    b = filt(b, 'high', 32); return b - .42 * filt(b, 'low', 85, 1) + .45 * filt(b, 'high', 4200, 1)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]
def tp(x): return max(np.abs(resample_poly(x[c], 4, 1)).max() for c in range(2))
def loud(x):
    write('/tmp/_l.wav', x); r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', '/tmp/_l.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr; return float(r.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0])
def write(p, x):
    d = (np.clip(x.T + rng.uniform(-1, 1, x.T.shape) / 2 ** 24, -1, 1) * (2 ** 23 - 1)).astype(np.int32); b = d.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b); w.close()
def limit(x, top):  # gain calculé sur la crête vraie, anticipation 4 ms, relâchement 90 ms
    pk = np.maximum(*[np.abs(resample_poly(x[c], 4, 1)).reshape(-1, 4).max(axis=1) for c in range(2)]); g = np.minimum(1, top / np.maximum(pk, 1e-9)); L = int(.004 * SR); from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(g, 2 * L + 1, mode='wrap'); r = math.exp(-1 / (.09 * SR)); y = 1.
    @njit
    def rel(g, y, r):
        for i in range(len(g)): y = min(g[i], 1 - (1 - y) * r); g[i] = y
        return g
    return x * uniform_filter1d(rel(g.copy(), 1., r), L, mode='wrap')
tt = tt[:N]; ride = np.interp(tt, [0, 3.4, 3.6, 7.9, 8.1, 15.9, 16.1, 19.9, 20.0, 27], [1.25, 1.25, 1.0, 1.05, 1.16, 1.22, 1.15, 1.2, 1.12, 1.12]); mus = mus * ride; fxs = fxs * 1.75   # niveaux par partie
mus = np.tanh(mus * 1.1) / 1.1; g = 1.; m = mus + fxs
for _ in range(5): y = limit(m * g, 10 ** (-1.35 / 20)); e = -14.0 - loud(y); g *= 10 ** (e / 20)
y = limit(m * g, 10 ** (-1.35 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9))
write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)   # les deux pistes, additionnées, redonnent le mélange
db = lambda v: 20 * math.log10(max(v, 1e-9)); print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}')
for a, b in list(SEG.values()): i, j = int(a * SR), int(b * SR); print(f'{a:5.1f}-{b:<5.1f} mix {db(np.sqrt((y[:, i:j] ** 2).mean())):6.1f} dB   musique {db(np.sqrt(((mus * k)[:, i:j] ** 2).mean())):6.1f}   effets {db(np.sqrt(((fxs * k)[:, i:j] ** 2).mean())):6.1f}')
