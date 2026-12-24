# Les instruments de l'épisode 01 (tout est synthétisé, aucun échantillon) : repris de ../v3/music3.py, rangés ici pour servir à music4.py.
import sys, math, subprocess, wave
import numpy as np
from numba import njit, prange
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
import flow4
DUR = flow4.DUR
SR = 48000; N = int(DUR * SR); PADN = 6 * SR; TOT = N + PADN; rng = np.random.default_rng(7); TAU = 2 * math.pi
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
def wrap(b): o = b[:, :N].copy(); o[:, :PADN] += b[:, N:N + PADN]; return o
def tone(b):   # moins d'infra-graves (inaudibles sur un téléphone), un peu d'air
    b = filt(b, 'high', 32); return b - .42 * filt(b, 'low', 85, 1) + .45 * filt(b, 'high', 4200, 1)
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
db = lambda v: 20 * math.log10(max(v, 1e-9))
