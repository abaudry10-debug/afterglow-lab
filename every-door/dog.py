"""Le vrai chien (os, chair, pelage), calculé en code. Repris de exact-ai/dog.py, avec un galop, un trot et un bond. Numpy seulement."""
import math
import numpy as np
from skimage.measure import marching_cubes
S = dict(hip=(-.33, 0, .565), mid=(-.04, 0, .555), chest=(.20, 0, .535), neck=(.31, 0, .66), head=(.425, 0, .865), muz=(.60, 0, .815), t1=(-.45, .02, .69), t2=(-.51, .05, .80), t3=(-.42, .11, .875), t4=(-.30, .13, .80))
for sd, n in ((1, 'l'), (-1, 'r')):
    S.update({f'sh{n}': (.21, sd * .095, .50), f'el{n}': (.165, sd * .115, .335), f'wr{n}': (.20, sd * .105, .125), f'pf{n}': (.255, sd * .105, .035), f'hj{n}': (-.31, sd * .085, .53), f'kn{n}': (-.215, sd * .12, .345), f'hk{n}': (-.375, sd * .11, .185), f'pb{n}': (-.325, sd * .11, .035)})
JN = list(S)
# os : (début, fin, rayon début, rayon fin)
BONES = [('hip', 'mid', .135, .135), ('mid', 'chest', .135, .165), ('chest', 'neck', .160, .125), ('neck', 'head', .122, .118), ('head', 'muz', .128, .047), ('hip', 't1', .10, .055), ('t1', 't2', .055, .066), ('t2', 't3', .066, .066), ('t3', 't4', .066, .035)]
for n in 'lr': BONES += [(f'sh{n}', f'el{n}', .082, .052), (f'el{n}', f'wr{n}', .05, .036), (f'wr{n}', f'pf{n}', .038, .043), (f'hj{n}', f'kn{n}', .105, .068), (f'kn{n}', f'hk{n}', .062, .034), (f'hk{n}', f'pb{n}', .034, .043)]
HEADB = 4

sm = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
def ry(p, o, a):  # tourne p autour de o, dans le plan de la course ; a > 0 : la patte part vers l'avant
    d = p - o; c, s = math.cos(a), math.sin(a); return o + np.array([d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c])
def joints(b, t, look=(0., 0.)):
    """b : état de Pixel (foulée g, course 0 → 1, bond u). look : la tête tourne (gauche, haut)"""
    J = {k: np.array(v, float) for k, v in S.items()}; g, run, air, u = b['g'], b['run'], b['air'], b['u']
    flex = .16 * math.sin(g + 1.2) * run; leap = math.cos(math.pi * u) if air else 0
    for n, ph in (('l', 0.), ('r', .55)):
        for ch, sg in ((('sh', 'el', 'wr', 'pf'), 0.), (('hj', 'kn', 'hk', 'pb'), 2.7)):
            q = g + ph + sg; sw = math.sin(q); lift = max(0., math.cos(q))
            a = .82 * sw * run; k = (-1.15 if ch[0] == 'sh' else .95) * lift * run; k2 = (-.8 if ch[0] == 'sh' else -.75) * lift * run
            if air: a = (.95 if ch[0] == 'sh' else -1.05) * (1 if u < .55 else 1 - 1.3 * (u - .55)); k = (-.5 if ch[0] == 'sh' else .3) * (1 - u); k2 = -.2
            p = [J[c + n] for c in ch]; p[1:] = [ry(x, p[0], a) for x in p[1:]]; p[2:] = [ry(x, p[1], k) for x in p[2:]]; p[3:] = [ry(x, p[2], k2) for x in p[3:]]
            for c, x in zip(ch, p): J[c + n] = x
    back_, front = ('hip', 'hjl', 'knl', 'hkl', 'pbl', 'hjr', 'knr', 'hkr', 'pbr', 't1', 't2', 't3', 't4'), ('chest', 'neck', 'head', 'muz', 'shl', 'ell', 'wrl', 'pfl', 'shr', 'elr', 'wrr', 'pfr'); o = J['mid'].copy()
    for n in back_: J[n] = ry(J[n], o, -flex)
    for n in front: J[n] = ry(J[n], o, flex * .8)
    hd = J['neck'].copy(); nod = -flex * .8 + b['pitch'] * .8 + look[1] - .10 * run
    for n in ('head', 'muz'):
        J[n] = ry(J[n], hd, nod); d = J[n] - hd; c, s = math.cos(look[0]), math.sin(look[0]); J[n] = hd + np.array([d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]])
    w = (.05 + .04 * (1 - run)) * math.sin(t * 15)
    for k, n in ((.4, 't2'), (1, 't3'), (1.2, 't4')): J[n] = J[n] + [0, w * k, 0]
    br = .006 * math.sin(t * 9) * (1 - run); J['mid'] = J['mid'] + [0, 0, br]
    M = np.eye(3); a = -b['pitch']; M = np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])
    return {k: M @ (v - [0, 0, .5]) + [0, 0, .5] for k, v in J.items()}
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
    body = x < .36; m = np.where(body, sm((-up - .05) / .5), m)                      # ventre
    m = np.maximum(m, sm((x - .24) / .1) * sm((.70 - z) / .12) * (z > .3))         # poitrail
    m = np.maximum(m, sm((.24 - z) / .12))                                           # pattes
    hd = (z > .72) & (x > .32); m = np.where(hd, np.maximum(sm((.845 - z) / .05), sm((x - .515) / .03) * sm((.875 - z) / .02)), m)
    brow = np.exp(-(((x - .535) / .03) ** 2 + ((ay - .045) / .018) ** 2 + ((z - .945) / .015) ** 2)); m = np.maximum(m, brow * hd)
    tail = (x < -.33) & (z > .62); m = np.where(tail, sm((.02 - (up * 1.0)) / .4) * .9, m)
    C = or_[None] * (1 - m[:, None]) + cr[None] * m[:, None]; ridge = sm((up - .75) / .25) * (z > .5) * (1 - hd) * .45; C = C * (1 - ridge[:, None]) + dk * ridge[:, None]
    ln = np.full(len(V), .050); ln = np.where(hd, .017 + .030 * sm((.47 - x) / .1), ln); ln = np.where((x > .45) & hd, .012, ln); ln = np.where((x < .42) & (x > .16) & (z > .42) & (z < .86), .066, ln)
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
    def xf(self, J):
        O, A = frames_of(J); M = A @ IA0; return M, O - np.einsum('ijk,ik->ij', M, O0)
    def skin(self, p, w, X, vec=False):
        M, T = X; out = np.zeros_like(p)
        for i in range(len(BONES)):
            k = np.nonzero(w[:, i] > .01)[0]
            if len(k): out[k] += w[k, i, None] * (p[k] @ M[i].T + (0 if vec else T[i]))
        return out
    def headm(self, X): M = np.eye(4); M[:3, :3] = X[0][HEADB]; M[:3, 3] = X[1][HEADB]; return M
    def fur_at(self, t, X, grow):
        r = self.skin(self.root, self.rw, X); d = self.skin(self.d, self.rw, X, True); d /= np.linalg.norm(d, axis=1)[:, None]; q = self.skin(self.droop, self.rw, X, True); l = (self.hl * grow)[:, None]
        k = np.array([0, .34, .68, 1.0]); pts = np.stack([r + d * l * a + q * l * a * a * .7 for a in k], 1); pts[..., 2] = np.maximum(pts[..., 2], .004); return pts
EYE = {1: np.array([.546, .062, .893]), -1: np.array([.546, -.062, .893])}
NOSE = np.array([.648, 0, .838])
