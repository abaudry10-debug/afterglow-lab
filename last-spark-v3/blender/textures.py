# Textures répétables écrites en code : pierre taillée (normales), bruits, veines, vagues.   python3 textures.py ../game/textures
import sys, numpy as np, cv2
out = sys.argv[1]; N = 1024; rng = np.random.default_rng(3)
def fbm(beta, lo=1, hi=512, seed=0):   # bruit spectral : se répète sans couture
    r = np.random.default_rng(seed); f = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]) * N; a = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -beta, 0); x = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(a.shape)), (N, N)); x -= x.mean(); return np.clip(x / x.std() / 5 + .5, 0, 1)
def worley(n, seed, warp=0.):   # distances aux deux plus proches germes, sur un tore
    r = np.random.default_rng(seed); P = r.random((n, 2)) * N; y, x = np.mgrid[0:N, 0:N].astype(np.float32)
    if warp: x = x + (fbm(1.7, 2, 40, seed + 1) - .5) * warp; y = y + (fbm(1.7, 2, 40, seed + 2) - .5) * warp
    F1 = np.full((N, N), 1e9, np.float32); F2 = F1.copy(); I = np.zeros((N, N), np.int32)
    for k, (a, b) in enumerate(P):
        dx = np.abs(x - a) % N; dy = np.abs(y - b) % N; dx = np.minimum(dx, N - dx); dy = np.minimum(dy, N - dy); d = np.sqrt(dx * dx + dy * dy); c = d < F1; F2 = np.where(c, F1, np.minimum(F2, d)); I = np.where(c, k, I); F1 = np.where(c, d, F1)
    return F1, F2, I, P, x, y
def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.dstack([-gx, gy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
def facets(n, seed, slope):   # chaque cellule est un petit pan incliné : pierre taillée au ciseau
    F1, F2, I, P, x, y = worley(n, seed, 60); r = np.random.default_rng(seed + 9); g = r.normal(0, slope, (n, 2)); dx = (x - P[I, 0] + N / 2) % N - N / 2; dy = (y - P[I, 1] + N / 2) % N - N / 2; h = g[I, 0] * dx + g[I, 1] * dy + r.random(n)[I] * 6; e = np.clip((F2 - F1) / 7, 0, 1); return h - (1 - e) ** 2 * 7
blur = lambda a, s: cv2.GaussianBlur(np.pad(a, 32, mode='wrap').astype(np.float32), (0, 0), s)[32:-32, 32:-32]
h = blur(facets(70, 1, .20), 2.2) + blur(facets(420, 5, .13), 1.4) * .7 + (fbm(1.4, 4, 200, 8) - .5) * 16; n = normal(h, .30); cv2.imwrite(f'{out}/chisel_n.png', ((n * .5 + .5)[..., ::-1] * 255).astype(np.uint8))
hh = np.clip((h - h.mean()) / h.std() / 5 + .5, 0, 1)
F1, F2, *_ = worley(90, 21, 150); v = np.exp(-((F2 - F1) / 6.5) ** 2); F1, F2, *_ = worley(420, 25, 90); v2 = np.exp(-((F2 - F1) / 4.) ** 2) * fbm(1.6, 2, 30, 4) ** 2 * 1.6; veins = np.clip(v * (.45 + .8 * fbm(1.8, 2, 30, 6)) + v2 * .55, 0, 1); F1, *_ = worley(900, 31); dots = np.clip(1 - F1 / 9, 0, 1) ** 1.5
im = np.dstack([fbm(1.65, 1, 400, 11), veins, dots, hh]); cv2.imwrite(f'{out}/noise.png', (im[..., [2, 1, 0, 3]] * 255).astype(np.uint8))   # R fbm, G veines, B points, A relief
w = fbm(1.9, 3, 60, 41); F1, F2, *_ = worley(60, 44, 80); caus = np.clip(1 - (F2 - F1) / 40, 0, 1) ** 3; n = normal(w * 60 + blur(caus, 3) * 2, 1.); cv2.imwrite(f'{out}/water_n.png', ((n * .5 + .5)[..., ::-1] * 255).astype(np.uint8)); cv2.imwrite(f'{out}/caustics.png', (blur(caus, 1.) * 255).astype(np.uint8))
