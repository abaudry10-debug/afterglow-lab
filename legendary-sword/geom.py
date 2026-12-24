"""Formes de base en numpy (reprises de exact-ai/scene.py) : boîtes arrondies, tours, tubes, boules, bruit."""
import math
import numpy as np
TAU = 2 * math.pi
def lin(h): return np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
def join(parts):
    V, F, C, n, I = [], [], [], 0, []
    for k, p in enumerate(parts): V.append(p[0]); F.append(np.asarray(p[1]) + n); C.append(np.broadcast_to(p[2], (len(p[0]), 3))); I.append(np.full(len(p[1]), p[3] if len(p) > 3 else 0)); n += len(p[0])
    return np.concatenate(V), np.concatenate(F), np.concatenate(C), np.concatenate(I)
def rbox(c, h, r, seg=4):
    """boîte aux bords ronds : cube subdivisé ramené sur un noyau + rayon"""
    g = np.concatenate([np.linspace(-1, -.0001, seg + 1), np.linspace(.0001, 1, seg + 1)]); n = len(g); V, F = [], []
    inn = np.maximum(np.array(h) - r, 0)
    for ax in range(3):
        for s in (1, -1):
            a, b = np.meshgrid(g, g, indexing='ij'); p = np.zeros((n * n, 3)); p[:, ax] = s; p[:, (ax + 1) % 3] = a.ravel(); p[:, (ax + 2) % 3] = b.ravel()
            q = np.sign(p) * inn; e = np.sign(p) * np.maximum(0, np.abs(p)); a1, a2 = (ax + 1) % 3, (ax + 2) % 3; e = p.copy()
            for k in (a1, a2): e[:, k] = np.tan((np.abs(p[:, k])) * math.pi / 4) * np.sign(p[:, k])
            e /= np.linalg.norm(e, axis=1)[:, None]; b0 = sum(len(v) for v in V); V.append(q + e * r + np.array(c)); i, j = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing='ij'); k = (i * n + j).ravel() + b0; f = np.stack([k, k + n, k + n + 1, k + 1], 1); F.append(f if s > 0 else f[:, ::-1])
    return np.concatenate(V), np.concatenate(F)
def lathe(prof, n=20, c=(0, 0, 0)):
    p = np.asarray(prof, float); m = len(p); a = np.arange(n) / n * TAU; V = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (n, 1))], -1).reshape(-1, 3) + np.array(c); i, j = np.meshgrid(np.arange(n), np.arange(m - 1), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (i + 1) % n; return V, np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1)[:, ::-1] if p[0, 1] > p[-1, 1] else np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1)
def tube(A, B, r0, r1, n=10, cap=True):
    A, B = np.array(A, float), np.array(B, float); d = B - A; l = np.linalg.norm(d); d /= l; x = np.cross(d, [0, 0, 1]) if abs(d[2]) < .9 else np.cross(d, [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x)
    pr = [(0, 0), (r0, 0), (r1, l), (0, l)] if cap else [(r0, 0), (r1, l)]; V, F = lathe(pr, n); return A + V[:, :1] * x + V[:, 1:2] * y + V[:, 2:] * d, F
def ball(c, r, n=16):
    k = np.linspace(-math.pi / 2, math.pi / 2, n // 2 + 1); r = np.broadcast_to(r, 3); V, F = lathe(np.c_[np.cos(k), np.sin(k)], n); return V * r + np.array(c), F
_r = np.random.default_rng(11).random((256, 256))
def vn(x, y):
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); f, g = x - i, y - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); q = lambda a, b: _r[a & 255, b & 255]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g
def fbm(x, y, o=5):
    s, a = 0, .5
    for _ in range(o): s = s + a * vn(x, y); x, y, a = x * 1.62 + y * 1.18 + 3.1, -x * 1.18 + y * 1.62 + 7.7, a * .5
    return s
