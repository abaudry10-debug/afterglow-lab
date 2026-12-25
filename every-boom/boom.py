"""Les explosions simulées (versions 11 à 16) : réglages, calcul, enregistrement image par image.
    python boom.py 14          calcule et enregistre la version 14 → film/sims/v14/0000.npz …
    python boom.py 16 .4       la même à 40 % de la résolution, pour régler (dossier v16@40)"""
import os, sys, time
import numpy as np
import plan as P
from sim import Sim, F4
HERE = os.path.dirname(os.path.abspath(__file__)); DIR = os.path.join(HERE, '..', 'film', 'every-boom', 'sims')
# n : cellules en largeur ; size : mètres ; le reste = réglages du fluide
CFG = {
    11: dict(n=96, height=1.35, size=9.0, seed=2, trails=0),
    12: dict(n=136, height=1.35, size=9.0, seed=5, trails=11, trail_v=11.5),
    13: dict(n=168, height=1.35, size=9.4, seed=17, trails=9, dust=.55, dust_h=.35),
    14: dict(n=184, height=1.35, size=9.4, seed=14, trails=10, dust=.35, dust_h=.3),
    15: dict(n=200, height=1.35, size=9.4, seed=21, trails=14, trail_v=12.5, dust=.35, dust_h=.3),
    16: dict(n=300, height=1.34, size=27., seed=33, trails=6, trail_v=19., trail_r=.30, dust=.10, dust_h=.9, r0=2.3, blast=17., thrust=17., up=1.5, turb=22., buoy=19., cool=.05, cool2=.22, rate=7., drag=.72, buffet=170., eps=11., expand=1.35),
}
def fires(lv):
    """(instant, position, rayon, puissance, graine)"""
    if lv < 16: return [(0., (0, 0, .75), None, 1., 17 if lv == 13 else lv)]
    sp = [((-3.9, -1.0, 1.0), .95, .8, 42), ((4.4, -.4, 1.1), 1.1, .85, 43), ((-1.6, -1.6, 1.0), 1.15, .8, 44), ((2.3, -1.3, 1.1), 1.2, .8, 45)]
    return [(0., (-1.3, -.4, 1.7), 1.9, 1., 40), (.10, (1.1, 1.0, 2.0), 2.2, 1.0, 47)] + [(P.simt(s), *q) for s, q in zip(P.POPS, sp)]
def times(lv):
    """instants de la simulation, une valeur par image affichée"""
    if lv < 16: n = round(((P.B[lv] if lv < 15 else P.CUT) - P.B[lv - 1]) * 30) + 4; return (np.arange(n) + .5) / 30
    n = P.NF - round(P.B[-1] * 30); r = np.array([P.rate((i + .5) / 30) for i in range(n)]); return (np.cumsum(r) - .5 * r) / 30


def pack(s):
    """rogne au volume utile et range chaque champ sur 8 bits"""
    S = s.S + .3 * s.F; q = np.maximum(S * 9, np.maximum(s.D * 2.2, (s.T - .10) * 3)) > .03; I = [np.flatnonzero(q.any(tuple(b for b in range(3) if b != a))) for a in range(3)]
    if not len(I[0]): I = [np.array([0, 7])] * 3
    k = tuple(slice(max(0, i[0] - 2), i[-1] + 3) for i in I); u = lambda a, m, g: (np.clip(a[k] / m, 0, 1) ** g * 255 + .5).astype(np.uint8)
    return dict(S=u(S, 3., .5), T=u(s.T, 2.2, .8), D=u(s.D, 1.7, .5), org=s.o + np.array([a.start for a in k]) * s.dx, dx=s.dx)
def load(lv, i, res=1.):
    z = np.load(f"{DIR}/v{lv}{'' if res == 1 else f'@{round(res * 100)}'}/{i:04d}.npz"); u = lambda a, m, g: ((np.arange(256) / 255.) ** (1 / g) * m).astype(F4)[a]
    return u(z['S'], 3., .5), u(z['T'], 2.2, .8), u(z['D'], 1.7, .5), z['org'], float(z['dx'])


def run(lv, res=1., last=None):
    c = dict(CFG[lv]); c['n'] = int(round(c['n'] * res / 8)) * 8; d = f"{DIR}/v{lv}{'' if res == 1 else f'@{round(res * 100)}'}"; os.makedirs(d, exist_ok=True); s = Sim(**c); print('grille', s.shape, flush=True); t = 0.; T = times(lv); F = fires(lv); t0 = time.time()
    for i, q in enumerate(T[:last]):
        while t < q - 1e-6:                   # avance en s'arrêtant sur chaque mise à feu
            nx = min([f[0] for f in F if f[0] > t + 1e-6] + [q])
            for f in [f for f in F if abs(f[0] - t) < 1e-6]: s.ignite(f[1], f[2], f[3], f[4]); s.step(1 / 240) if t == 0 else None
            F = [f for f in F if f[0] > t + 1e-6]; k = s.frame(nx - t, cfl=5, smax=10); t = nx
        np.savez(f'{d}/{i:04d}.npz', **pack(s)); 
        if i % 15 == 0: print(i, round(t, 3), 'pas', k, 'vmax', round(float(s.vmax()), 1), 'T', round(float(s.T.max()), 2), round(time.time() - t0), 's', flush=True)


if __name__ == '__main__': run(int(sys.argv[1]), float(sys.argv[2]) if len(sys.argv) > 2 else 1., int(sys.argv[3]) if len(sys.argv) > 3 else None)
