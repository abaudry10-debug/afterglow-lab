# Les dents, les griffes, les yeux, la langue et la crête du dos : de petits maillages à part, attachés aux os. Sortie : sortie/rex/acc.npz
import numpy as np, os
from sculpt import *
from sculpt import _U, _tx, _tz
rs = np.random.RandomState(7); PV, PF, PW, PM, PA = [], [], [], [], []   # points, faces, poids, matière, attribut libre
MAT = {'dent': 0, 'griffe': 1, 'oeil': 2, 'langue': 3, 'crete': 4}; nv = 0
def put(v, f, w, m, a=None):
    global nv
    v = np.asarray(v, float); PV.append(v); PF.append(np.asarray(f, int) + nv); W = np.zeros((len(v), len(BONES)), np.float32)
    if isinstance(w, str): W[:, BONES.index(w)] = 1
    else: W[:] = w
    PW.append(W); PM.append(np.full(len(f), MAT[m])); PA.append(np.zeros(len(v)) if a is None else a); nv += len(v)
def corne(base, d, up, L, r, courbe=.35, plat=1.0, n=12, k=9, exp=.75):
    """une corne courbe : base, direction, côté vers lequel elle se courbe"""
    d = d / np.linalg.norm(d); up = up - d * (up @ d); up /= np.linalg.norm(up); s = np.cross(d, up); V, F, T = [], [], []
    for i in range(k + 1):
        u = i / k; c = base + d * L * (u - .10 * u ** 3) + up * L * courbe * u * u; t = d * (1 - .3 * u * u) + up * 2 * courbe * u; t /= np.linalg.norm(t); a = np.cross(s, t); q = r * max(1e-3, (1 - u) ** exp) * (1 + .10 * np.sin(u * 3.1))
        for j in range(n): th = 2 * np.pi * j / n; V.append(c + a * np.cos(th) * q + s * np.sin(th) * q * plat); T.append(u)
    for i in range(k):
        for j in range(n): p, q = i * n + j, i * n + (j + 1) % n; F += [(p, q, q + n), (p, q + n, p + n)]
    return np.array(V), np.array(F), np.array(T)
Hw = lambda p: HO + HS * HR @ A(p); RJ = HR @ rotY(JOPEN); Jw = lambda p: JO + HS * RJ @ A(p); x = lambda K, i: [r[i] for r in K]
flip = A([1, -1, 1.])
# ── les dents ──
def dents(xs, L, haut):
    for hx, l in zip(xs, L):
        for s in (1, -1):
            K = UP if haut else JAW; j = rs.normal(0, .006); h = hx + j; w = np.interp(h, x(K, 0), x(K, 3)); m = np.interp(h, x(K, 0), x(K, 2 if haut else 1)); tip = K[-1][0]
            y = max(.022, w - .046); le = l * (1 + rs.normal(0, .10)) * (.55 if rs.rand() < .07 else 1)
            p = (h, y * s, m + (.030 if haut else -.030)); q = Hw(p) if haut else Jw(p); M = HR if haut else RJ
            av = np.clip((h - (tip - .20)) / .2, 0, 1); d = M @ A([-.10 + .16 * av + rs.normal(0, .03), (.10 if haut else .16) * s * (1 - av) + rs.normal(0, .03), -1 if haut else 1]); back = M @ A([-1, 0, 0.])
            v, f, t = corne(q, d, back, HS * (le + .03), HS * (.0165 + .10 * le), .20, .72, 10, 8, .62); put(v, f, 'head' if haut else 'jaw', 'dent', t)
dents([1.415, 1.375, 1.335, 1.29], [.045, .055, .060, .060], True)
dents([1.225, 1.150, 1.070, .990, .912, .836, .765, .700, .640, .582, .528, .478, .43], [.080, .105, .120, .125, .115, .118, .100, .096, .082, .074, .060, .052, .042], True)
dents([1.255, 1.215, 1.160], [.040, .060, .078], False); dents([1.095, 1.025, .955, .888, .822, .760, .700, .642, .588, .535, .485, .44], [.092, .100, .096, .100, .090, .088, .078, .074, .064, .056, .046, .038], False)
# ── la langue ──
V, F, T = [], [], []; n = 20; k = 26
for i in range(k + 1):
    u = i / k; jx = .02 + .98 * u; w = (.105 - .035 * u) * np.sqrt(max(1e-4, 1 - max(0, (u - .78) / .22) ** 2)); h = .040 * np.sqrt(max(1e-4, 1 - max(0, (u - .85) / .15) ** 2)); zc = np.interp(jx, x(JAW, 0), x(JAW, 1)) - .045 + .035 * np.sin(u * 3.0) + .02 * u * u
    for j in range(n): th = 2 * np.pi * j / n; V.append(Jw((jx, np.cos(th) * w, zc + np.sin(th) * h - (.018 * np.exp(-(np.cos(th) / .25) ** 2) if np.sin(th) > 0 else 0)))); T.append(u)
for i in range(k):
    for j in range(n): p, q = i * n + j, i * n + (j + 1) % n; F += [(p, q + n, q), (p, p + n, q + n)]
put(V, F, 'jaw', 'langue', A(T))
# ── les yeux ──
for s in (1, -1):
    c = Hw((.510, .202 * s, .233)); g = HR @ A([.42, .90 * s, -.02]); g /= np.linalg.norm(g); a = np.cross(g, HR @ A([0, 0, 1.])); a /= np.linalg.norm(a); b = np.cross(a, g); V, F, T = [], [], []; n, k = 64, 48; r = .066 * HS
    for i in range(k + 1):
        ph = np.pi * (i / k) ** 1.3
        for j in range(n): th = 2 * np.pi * j / n; V.append(c + r * (g * np.cos(ph) * (1.05 if ph < .5 else 1) + (a * np.cos(th) + b * np.sin(th)) * np.sin(ph))); T.append(ph)
    for i in range(k):
        for j in range(n): p, q = i * n + j, i * n + (j + 1) % n; F += [(p, q + n, q), (p, p + n, q + n)]
    put(V, F, 'head', 'oeil', A(T))
# ── les griffes ──
for s, S in ((1, '.L'), (-1, '.R')):
    m = A([1, s, 1.])
    for i, (p, r) in enumerate(TOES): d = p[-1] - p[-2]; d /= np.linalg.norm(d); v, f, t = corne((p[-1] - d * .03 + A([0, 0, .022])) * m, (d + A([0, 0, .06])) * m, A([0, 0, -1.]), .235, .066, .34, .78, 14, 10); put(v, f, f'toe{i}{S}', 'griffe', t)
    p, r = HALLUX; d = p[-1] - p[-2]; v, f, t = corne((p[-1] - d * .1) * m, d * m, A([.2, 0, -1.]), .11, .034, .3, .8); put(v, f, 'meta' + S, 'griffe', t)
    for p, r in FING: d = p[-1] - p[-2]; v, f, t = corne((p[-1] - d * .1) * m, d * m, A([-1., 0, -.3]), .125, .026, .38, .7); put(v, f, 'hand' + S, 'griffe', t)
# ── la crête : des écailles dressées le long du dos ──
xx = 3.42; B = []
while xx > -5.6: B.append(xx); xx -= .115 + .07 * rs.rand() + .03 * np.clip(-xx / 5, 0, 1)
P0 = []
for q in B:
    u = np.interp(q, SX, _U); X, Z, h, tx, tz = np.interp(u, _U, SX), np.interp(u, _U, SZ), np.interp(u, _U, SH), np.interp(u, _U, _tx), np.interp(u, _U, _tz); up = A([-tz, 0, tx]); y = rs.normal(0, .012); p = A([X, y, Z]) + up * (h + .25)
    for _ in range(40): p = p - up * float(field(p[None])[0]) * .9
    P0.append((p, up, A([tx, 0, tz]), h))
W0 = weights(np.array([p for p, *_ in P0]))
for (p, up, tg, h), w in zip(P0, W0): L = (.062 + .035 * rs.rand()) * np.clip(h / .45, .45, 1.15); v, f, t = corne(p - up * .022, up - tg * (.55 + .2 * rs.rand()), -tg, L + .02, L * .62, .15, .42, 10, 7, .8); put(v, f, w, 'crete', t)
np.savez('sortie/rex/acc.npz', v=np.concatenate(PV).astype(np.float32), f=np.concatenate(PF).astype(np.int32), w=np.c_[np.concatenate(PW), np.zeros((nv, 4), np.float32)], m=np.concatenate(PM), a=np.concatenate(PA).astype(np.float32)); print('accessoires :', nv, 'points')
