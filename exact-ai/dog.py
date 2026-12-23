"""Pixel en deux versions : le jouet arrondi (pièces rigides) et le vrai chien (os, muscles, pelage), tous deux calculés en code.
Numpy seulement ; scene.py en fait des objets Blender. Repère local : x devant, z haut, mètres."""
import math
import numpy as np
from skimage.measure import marching_cubes
import plan as P

def rot(ax, a):
    c, s = math.cos(a), math.sin(a); M = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; M[i, i] = c; M[j, j] = c; M[i, j] = -s; M[j, i] = s; return M
def tr(x, y, z): M = np.eye(4); M[:3, 3] = (x, y, z); return M
def sc(x, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.0])

# ── le jouet ── nom, centre, demi-tailles, rayon, matière, groupe
TOY = [('body', (-.06, 0, .40), (.42, .215, .185), .15, 'coat', 'body'), ('belly', (.10, 0, .345), (.27, .180, .165), .13, 'cream', 'body'),
       ('harness', (-.02, 0, .41), (.055, .224, .194), .05, 'red', 'body'), ('collar', (.22, 0, .585), (.145, .195, .058), .05, 'gold', 'body'),
       ('head', (.27, 0, .79), (.225, .285, .225), .135, 'coat', 'head'), ('screen', (.455, 0, .80), (.055, .215, .145), .05, 'screen', 'head'),
       ('muzzle', (.525, 0, .672), (.05, .075, .040), .035, 'cream', 'head'), ('nose', (.578, 0, .697), (.02, .034, .024), .018, 'black', 'head'),
       ('tail', (-.52, 0, .66), (.052, .052, .17), .05, 'coat', 'tail'), ('tailtip', (-.52, 0, .80), (.056, .056, .062), .05, 'cream', 'tail')]
for sd in (1, -1):
    TOY.append((f'ear{sd}', (.20, sd * .185, 1.045), (.05, .072, .135), .045, 'coat', f'ear{sd}')); TOY.append((f'inear{sd}', (.236, sd * .185, 1.04), (.02, .042, .09), .018, 'cream', f'ear{sd}'))
    for q, x in (('f', .21), ('b', -.33)): TOY.append((f'leg{q}{sd}', (x, sd * .135, .18), (.08, .075, .15), .06, 'coat', f'{q}{sd}')); TOY.append((f'paw{q}{sd}', (x + .015, sd * .135, .046), (.10, .085, .046), .04, 'cream', f'{q}{sd}'))

def toy_groups(t):
    """matrice de chaque groupe de pièces à l'instant t"""
    b = P.body(t); g, run, air = b['g'], b['run'], b['air']; q = b['squash']; s = b['s']
    root = tr(b['x'], 0, b['z']) @ sc(s * (1 + .5 * q), s * (1 + .5 * q), s * (1 - q)); G = {}
    bodyM = root @ tr(0, 0, .38) @ rot('y', b['pitch']) @ tr(0, 0, -.38); G['body'] = bodyM
    nod = -.55 * b['pitch'] + .05 * math.sin(2 * g + .8) * run; look = 0.0
    if 5.75 < t < 7.4: look = .55 * math.sin((t - 5.75) * 3.8) * P.ramp(t, 5.75, 6) * (1 - P.ramp(t, 7.1, 7.4))  # il cherche où sont passés les obstacles
    if 12 < t < 13.4: look = .35 * math.sin((t - 12) * 6)
    if 13.32 < t: nod += .20 * P.ramp(t, 13.35, 13.6) * (1 - P.ramp(t, 14.3, 14.6))
    G['head'] = bodyM @ tr(.18, 0, .62) @ rot('z', look) @ rot('y', nod) @ tr(-.18, 0, -.62)
    flop = .28 * math.sin(2 * g - .7) * run + (.5 if air else 0)
    for sd in (1, -1): G[f'ear{sd}'] = G['head'] @ tr(.2, sd * .185, .93) @ rot('x', -sd * .2) @ rot('y', -flop * .8) @ tr(-.2, -sd * .185, -.93)
    G['tail'] = bodyM @ tr(-.42, 0, .5) @ rot('x', .45 * math.sin(t * 17)) @ rot('y', -.55 + .15 * math.sin(2 * g)) @ tr(.46, 0, -.5)
    for sd in (1, -1):
        for k, x, ph in (('f', .21, 0), ('b', -.33, 2.5)):
            a = .85 * math.sin(g + ph + sd * .28) * run
            if air: a = (-1.05 if k == 'f' else 1.05) * math.cos(math.pi * .8 * (t - P.JUMP[0] - .2) / (P.JUMP[1] - P.JUMP[0]))
            up = .07 * max(0, math.cos(g + ph + sd * .28)) * run * (1 - air); G[f'{k}{sd}'] = bodyM @ tr(x, 0, .33 + up) @ rot('y', -a) @ tr(-x, 0, -.33)
    return G

# ── le vrai chien ── articulations debout (S), couché la tête sur les pattes (L), tête relevée (U)
S = dict(hip=(-.33, 0, .565), mid=(-.04, 0, .555), chest=(.20, 0, .535), neck=(.31, 0, .66), head=(.425, 0, .865), muz=(.60, 0, .815), t1=(-.43, 0, .66), t2=(-.44, 0, .80), t3=(-.34, 0, .865), t4=(-.23, 0, .80))
L = dict(hip=(-.30, 0, .215), mid=(-.03, .0, .215), chest=(.20, 0, .20), neck=(.33, 0, .235), head=(.49, 0, .20), muz=(.665, 0, .125), t1=(-.43, .03, .20), t2=(-.55, .10, .10), t3=(-.56, .24, .065), t4=(-.46, .34, .06))
for sd, n in ((1, 'l'), (-1, 'r')):
    S.update({f'sh{n}': (.21, sd * .095, .50), f'el{n}': (.165, sd * .115, .335), f'wr{n}': (.20, sd * .105, .125), f'pf{n}': (.255, sd * .105, .035), f'hj{n}': (-.31, sd * .085, .53), f'kn{n}': (-.215, sd * .12, .345), f'hk{n}': (-.375, sd * .11, .185), f'pb{n}': (-.325, sd * .11, .035)})
    L.update({f'sh{n}': (.21, sd * .125, .185), f'el{n}': (.17, sd * .155, .065), f'wr{n}': (.42, sd * .135, .045), f'pf{n}': (.52, sd * .125, .035), f'hj{n}': (-.27, sd * .115, .19), f'kn{n}': (-.10, sd * .20, .135), f'hk{n}': (-.31, sd * .215, .05), f'pb{n}': (-.15, sd * .235, .035)})
JN = list(S)
U = dict(L); U.update(neck=(.31, 0, .33), head=(.40, 0, .50), muz=(.572, -.03, .46))
# os : (début, fin, rayon début, rayon fin)
BONES = [('hip', 'mid', .135, .135), ('mid', 'chest', .135, .165), ('chest', 'neck', .160, .125), ('neck', 'head', .122, .118), ('head', 'muz', .128, .047), ('hip', 't1', .10, .05), ('t1', 't2', .05, .055), ('t2', 't3', .055, .055), ('t3', 't4', .055, .03)]
for n in 'lr': BONES += [(f'sh{n}', f'el{n}', .082, .052), (f'el{n}', f'wr{n}', .05, .036), (f'wr{n}', f'pf{n}', .038, .043), (f'hj{n}', f'kn{n}', .105, .068), (f'kn{n}', f'hk{n}', .062, .034), (f'hk{n}', f'pb{n}', .034, .043)]
HEADB = 4

def joints(t):
    a, c = P.lie(t), P.lift(t); out = {}
    for i, n in enumerate(JN):
        front = .12 if n[:2] in ('hj', 'kn', 'hk', 'pb', 'hi') else 0; u = float(P.sm((a - front * 0) if a in (0, 1) else a))
        p = np.array(S[n]) * (1 - u) + np.array(L[n]) * u + np.array([0, 0, .02 * math.sin(math.pi * u)]); p = p * (1 - c) + np.array(U[n]) * c; out[n] = p
    if t > 15.7:  # respiration, petits gestes
        br = .008 * math.sin((t - 17) * 3.0) * (.4 + .6 * a)
        for n in ('mid', 'chest'): out[n] = out[n] + [0, 0, br]
        w = (.10 * math.sin(t * 15) * (1 - a) + .05 * math.sin(t * 15) * c)
        for k, n in ((.4, 't2'), (1, 't3'), (1.2, 't4')): out[n] = out[n] + [0, w * k, 0]
        yw = math.exp(-((t - 16.52) / .16) ** 2); out['muz'] = out['muz'] + [0, 0, .035 * yw]; out['head'] = out['head'] + [-.01 * yw, 0, .015 * yw]
    return out

def frames_of(J):
    """repère de chaque os : origine, axes (long, côté, dessus)"""
    O, A = [], []
    for a, b, *_ in BONES:
        d = J[b] - J[a]; l = np.linalg.norm(d); d = d / l; y = np.array([0, 1., 0]); y = y - d * (y @ d); n = np.linalg.norm(y); y = y / n if n > .2 else np.array([1., 0, 0]); z = np.cross(d, y); O.append(J[a]); A.append(np.stack([d * l, y, z], 1))
    return np.array(O), np.array(A)
Sj = {k: np.array(v) for k, v in S.items()}
O0, A0 = frames_of(Sj); IA0 = np.linalg.inv(A0)

def capsules(p):
    out = []
    for a, b, r0, r1 in BONES:
        A_, B_ = Sj[a], Sj[b]; d = B_ - A_; h = np.clip((p - A_) @ d / (d @ d), 0, 1); out.append(np.linalg.norm(p - A_ - h[:, None] * d, axis=1) - (r0 + (r1 - r0) * h))
    return np.stack(out, 1)
def ears(p):
    o = []
    for sd in (1, -1):
        q = p - np.array([.375, sd * .085, .945]); ang = sd * -.18; y, z = q[:, 1] * math.cos(ang) - q[:, 2] * math.sin(ang), q[:, 1] * math.sin(ang) + q[:, 2] * math.cos(ang); x = q[:, 0]
        h = np.clip(z / .15, 0, 1); o.append(np.maximum(np.sqrt((x / .45) ** 2 + y ** 2) - .068 * (1 - h) ** .8, np.abs(z - .06) - .10) * .7)
    return np.minimum(*o)
def sdf(p):
    c = capsules(p); body = c[:, :9]; k = .035
    s = -k * np.log(np.exp(-np.clip(c, -1, 1) / k).sum(1)); return -.012 * np.log(np.exp(-s / .012) + np.exp(-np.clip(ears(p), -.3, .8) / .012))
def build(h=.0135):
    xs, ys, zs = np.arange(-.62, .74, h), np.arange(-.30, .30, h), np.arange(-.04, 1.16, h); g = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
    d = np.concatenate([sdf(q) for q in np.array_split(g, 12)]).reshape(len(xs), len(ys), len(zs)); V, F, N, _ = marching_cubes(d, 0, spacing=(h, h, h)); V = V + [xs[0], ys[0], zs[0]]
    e = .004; N = np.stack([sdf(V + np.eye(3)[i] * e) - sdf(V - np.eye(3)[i] * e) for i in range(3)], 1); N /= np.linalg.norm(N, axis=1)[:, None]
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); 
    if (np.einsum('ij,ij->i', fn, N[F[:, 0]]) < 0).mean() > .5: F = F[:, ::-1]
    c = capsules(V); w = np.exp(-(c - c.min(1)[:, None]) / .022); isear = (V[:, 2] > .93) & (V[:, 0] > .25)
    w[isear] = 0; w[isear, HEADB] = 1; hd = (V[:, 0] > .40) & (V[:, 2] > .70); w[hd, 9:] = 0; w[w < .02] = 0; w /= w.sum(1)[:, None]
    return V, F, N, w
def coat(V, N):
    """couleur du pelage shiba et longueur des poils, selon l'endroit"""
    x, y, z = V.T; ay = np.abs(y); or_ = np.array([.86, .33, .075]); cr = np.array([.95, .85, .68]); dk = np.array([.50, .15, .03])
    m = np.zeros(len(V)); up = N[:, 2]
    body = x < .36; m = np.where(body, P.sm((-up - .05) / .5), m)                      # ventre
    m = np.maximum(m, P.sm((x - .24) / .1) * P.sm((.70 - z) / .12) * (z > .3))         # poitrail
    m = np.maximum(m, P.sm((.24 - z) / .12))                                           # pattes
    hd = (z > .72) & (x > .32); m = np.where(hd, np.maximum(P.sm((.845 - z) / .05), P.sm((x - .515) / .03) * P.sm((.875 - z) / .02)), m)
    brow = np.exp(-(((x - .535) / .03) ** 2 + ((ay - .045) / .018) ** 2 + ((z - .945) / .015) ** 2)); m = np.maximum(m, brow * hd)
    tail = (x < -.33) & (z > .62); m = np.where(tail, P.sm((.02 - (up * 1.0)) / .4) * .9, m)
    C = or_[None] * (1 - m[:, None]) + cr[None] * m[:, None]; ridge = P.sm((up - .75) / .25) * (z > .5) * (1 - hd) * .45; C = C * (1 - ridge[:, None]) + dk * ridge[:, None]
    ln = np.full(len(V), .050); ln = np.where(hd, .017 + .030 * P.sm((.47 - x) / .1), ln); ln = np.where((x > .45) & hd, .012, ln); ln = np.where((x < .42) & (x > .16) & (z > .42) & (z < .86), .066, ln)
    ln = np.where(z < .30, .024, ln); ln = np.where(z < .08, .012, ln); ln = np.where(tail, .070, ln); ln = np.where((z > .955) & hd, .016, ln); return C, ln
class Real:
    def __init__(self, nh=52000):
        self.V, self.F, self.N, self.w = build(); V, F = self.V, self.F; self.col, self.len = coat(V, self.N); r = np.random.default_rng(3)
        ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); face = (V[F[:, 0], 2] > .72) & (V[F[:, 0], 0] > .3); ar = ar * np.where(face, 2.6, 1); f = r.choice(len(F), nh, p=ar / ar.sum()); u, v = r.random(nh), r.random(nh); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]
        self.f, self.b = f, np.stack([1 - u - v, u, v], 1); self.root = np.einsum('ij,ijk->ik', self.b, V[F[f]]); n = np.einsum('ij,ijk->ik', self.b, self.N[F[f]]); n /= np.linalg.norm(n, axis=1)[:, None]
        x, y, z = self.root.T; leg = z < .36; hd = (z > .72) & (x > .32); fl = np.stack([np.where(leg, -.25, np.where(hd, -.75, -1.0)), np.where(hd, .25 * np.sign(y), 0), np.where(leg, -1.0, np.where(hd, .15, -.35))], 1)
        tail = (x < -.36) & (z > .62); fl[tail] = n[tail] * .5 + np.array([.1, 0, .5]); fl = fl - n * np.einsum('ij,ij->i', fl, n)[:, None]; fl /= np.linalg.norm(fl, axis=1)[:, None] + 1e-6
        cell = np.floor(self.root / .026).astype(int); h = (cell @ np.array([73856093, 19349663, 83492791])) % 99991; cl = np.random.default_rng(5).normal(size=(99991, 3))[h]
        self.d = n * .62 + fl * .95 + cl * .16 + r.normal(size=(nh, 3)) * .10; self.d /= np.linalg.norm(self.d, axis=1)[:, None]; self.droop = fl * .55 - n * .25
        c, ln = coat(self.root, n); self.hl = ln * r.uniform(.72, 1.15, nh); self.hc = c * r.uniform(.78, 1.22, (nh, 1)); eye = np.zeros(nh, bool)
        for sd in (1, -1): eye |= np.linalg.norm(self.root - EYE[sd], axis=1) < .030
        nz = np.linalg.norm(self.root - np.array([.645, 0, .835]), axis=1) < .034; self.hl[eye | nz] = .002; self.rw = np.einsum('ij,ijk->ik', self.b, self.w[F[f]])
    def xf(self, t):
        O, A = frames_of(joints(t)); M = A @ IA0; return M, O - np.einsum('ijk,ik->ij', M, O0)
    def skin(self, p, w, X, vec=False):
        M, T = X; out = np.zeros_like(p)
        for i in range(len(BONES)):
            k = np.nonzero(w[:, i] > .01)[0]
            if len(k): out[k] += w[k, i, None] * (p[k] @ M[i].T + (0 if vec else T[i]))
        return out
    def headm(self, X): M = np.eye(4); M[:3, :3] = X[0][HEADB]; M[:3, 3] = X[1][HEADB]; return M
    def mesh_at(self, t):
        X = self.xf(t); return self.skin(self.V, self.w, X), X
    def fur_at(self, t, X, grow):
        r = self.skin(self.root, self.rw, X); d = self.skin(self.d, self.rw, X, True); d /= np.linalg.norm(d, axis=1)[:, None]; q = self.skin(self.droop, self.rw, X, True); l = (self.hl * grow)[:, None]
        k = np.array([0, .34, .68, 1.0]); pts = np.stack([r + d * l * a + q * l * a * a * .7 for a in k], 1); pts[..., 2] = np.maximum(pts[..., 2], .004); return pts
EYE = {1: np.array([.546, .062, .893]), -1: np.array([.546, -.062, .893])}
NOSE = np.array([.648, 0, .838])
