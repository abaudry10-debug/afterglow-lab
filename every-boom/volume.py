"""Rendu des volumes : fumée, feu et poussière éclairés par le soleil, le ciel et leur propre lumière.
Lancer de rayons à travers la grille de la simulation, en lumière linéaire (le montage fait l'exposition)."""
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter, zoom
from sim import tri, tile, noise_tile

F4 = np.float32


def fire_ramp(n=1024, tmax=2.0):
    """couleur du feu selon la température (1 ≈ 1 500 K) : rouge sombre, orange, jaune, blanc chaud"""
    t = np.linspace(0, tmax, n); e = np.clip((t - .10) / 1.0, 0, None)
    I = e ** 2.6
    r = I * 1.0; g = I * np.clip(.075 + .235 * e ** 1.1, 0, .56); b = I * np.clip(.0 + .028 * e ** 3, 0, .20)
    return np.stack([r, g, b], 1).astype(F4)


@njit(parallel=True, fastmath=True, cache=True)
def sun_march(sig, L, out, st, n):
    nx, ny, nz = sig.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                a = np.float32(0); s = np.float32(.8); d = np.float32(st)
                for m in range(n):
                    x = i + L[0] * s; y = j + L[1] * s; z = k + L[2] * s
                    if x < 0 or y < 0 or z < 0 or x > nx - 1 or y > ny - 1 or z > nz - 1: break
                    a += tri(sig, x, y, z) * d; s += d; d *= np.float32(1.06)
                    if a > 9: break
                out[i, j, k] = a


def down(a, f):
    nx, ny, nz = (s // f for s in a.shape)
    return a[:nx * f, :ny * f, :nz * f].reshape(nx, f, ny, f, nz, f).mean((1, 3, 5), dtype=F4)


@njit(parallel=True, fastmath=True, cache=True)
def occupancy(sig, f, thr):
    nx = (sig.shape[0] + f - 1) // f; ny = (sig.shape[1] + f - 1) // f; nz = (sig.shape[2] + f - 1) // f
    o = np.zeros((nx + 2, ny + 2, nz + 2), np.uint8)
    X, Y, Z = sig.shape
    for a in prange(nx):
        for b in range(ny):
            for c in range(nz):
                hit = False
                for i in range(a * f, min(a * f + f, X)):
                    for j in range(b * f, min(b * f + f, Y)):
                        for k in range(c * f, min(c * f + f, Z)):
                            if sig[i, j, k] > thr: hit = True; break
                        if hit: break
                    if hit: break
                if hit: o[a + 1, b + 1, c + 1] = 1
    q = np.zeros((nx, ny, nz), np.uint8)
    for a in prange(nx):
        for b in range(ny):
            for c in range(nz):
                m = 0
                for i in range(3):
                    for j in range(3):
                        for k in range(3): m |= o[a + i, b + j, c + k]
                q[a, b, c] = m
    return q


@njit(parallel=True, fastmath=True, cache=True)
def march(sig, T, dust, sun, amb, fire, occ, of, lf, org, dx, cam, R, f, cx, cy, x0, y0, W, H, sc, depth, Ls, csun, csky, cgnd, smoke_alb, dust_alb, ramp, tmax, kfire, efire, step, jit, det, N, nc, nk, tm, sm, out, g1):
    """un rayon par pixel ; out = rgb diffusé + émis, puis transmittance"""
    nx, ny, nz = sig.shape; nr = len(ramp); hi = np.array([nx - 1.0, ny - 1.0, nz - 1.0]); ilf = np.float32(1.0 / lf)
    for py in prange(H):
        for px in range(W):
            X = (x0 + (px + .5) * sc - cx) / f; Y = (cy - (y0 + (py + .5) * sc)) / f
            dx0 = R[0, 0] * X + R[0, 1] * Y + R[0, 2]; dy0 = R[1, 0] * X + R[1, 1] * Y + R[1, 2]; dz0 = R[2, 0] * X + R[2, 1] * Y + R[2, 2]
            ln = np.sqrt(dx0 * dx0 + dy0 * dy0 + dz0 * dz0); d = (dx0 / ln, dy0 / ln, dz0 / ln)
            o = ((cam[0] - org[0]) / dx - .5, (cam[1] - org[1]) / dx - .5, (cam[2] - org[2]) / dx - .5)
            t0 = 0.0; t1 = depth[py, px] * ln / dx
            for a in range(3):
                if abs(d[a]) < 1e-9:
                    if o[a] < 0 or o[a] > hi[a]: t1 = -1.0
                    continue
                ta = -o[a] / d[a]; tb = (hi[a] - o[a]) / d[a]
                t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb))
            r = np.float32(0); g = np.float32(0); b = np.float32(0); tr = np.float32(1)
            if t1 > t0:
                mu = d[0] * Ls[0] + d[1] * Ls[1] + d[2] * Ls[2]
                # diffusion vers l'avant (liseré au soleil) + un lobe arrière
                ph = np.float32(.72 * (1 - g1 * g1) / (1 + g1 * g1 - 2 * g1 * mu) ** 1.5 + .28 * (1 - .09) / (1 + .09 + .6 * mu) ** 1.5)
                t = t0 + jit[(py) % jit.shape[0], (px) % jit.shape[1]] * step
                while t < t1:
                    x = o[0] + d[0] * t; y = o[1] + d[1] * t; z = o[2] + d[2] * t
                    if occ[int(x) // of, int(y) // of, int(z) // of] == 0:
                        t += of * .5; continue
                    # détail plus fin que la grille : un bruit qui grandit et monte avec la boule de feu
                    q0 = (x * dx + org[0] - nc[0]) * nk[0]; q1 = (y * dx + org[1] - nc[1]) * nk[1]; q2 = (z * dx + org[2] - nc[2]) * nk[2]; md = np.float32(0)
                    if det > 0:
                        a0 = tile(N, q0, q1, q2, 0) + .5 * tile(N, q0 * 2.3, q1 * 2.3, q2 * 2.3, 0); a1 = tile(N, q0, q1, q2, 1) + .5 * tile(N, q0 * 2.3, q1 * 2.3, q2 * 2.3, 1); a2 = tile(N, q0, q1, q2, 2) + .5 * tile(N, q0 * 2.3, q1 * 2.3, q2 * 2.3, 2)
                        xs = x + det * a0; ys = y + det * a1; zs = max(z + det * a2, 0.)
                    else: xs = x; ys = y; zs = z
                    s = tri(sig, xs, ys, zs)
                    if tm > 0 and s > 1e-3: md = np.float32(.7 * tile(N, q0 + 31., q1 + 17., q2 + 5., 0) + .55 * tile(N, q0 * 2.3 + 11., q1 * 2.3, q2 * 2.3, 1) + .4 * tile(N, q0 * 5.1, q1 * 5.1 + 7., q2 * 5.1, 2)); s *= min(max(np.float32(1) - sm * md, np.float32(.12)), np.float32(3))
                    if s > 1e-3:
                        tt = tri(T, xs, ys, zs) * max(np.float32(1) + tm * md, np.float32(.05)); hot = min(max((tt - np.float32(.12)) * 3, np.float32(0)), np.float32(1))
                        sg = s + kfire * hot * hot
                        al = np.float32(1) - np.exp(-sg * np.float32(step))
                        lx = x * ilf; ly = y * ilf; lz = z * ilf
                        su = tri(sun, lx, ly, lz); am = tri(amb, lx, ly, lz)
                        dd = tri(dust, xs, ys, zs); fd = dd / (s + np.float32(1e-3)); fd = min(max(fd, np.float32(0)), np.float32(1))
                        # soleil : simple diffusion + deux octaves de diffusion multiple approchée
                        e1 = np.exp(-su); e2 = np.exp(-su * np.float32(.32)); e3 = np.exp(-su * np.float32(.1))
                        sl = (ph * e1 + np.float32(.42) * e2 + np.float32(.16) * e3) * (np.float32(1) - np.float32(.45) * np.exp(-s * np.float32(6)))
                        up = am; gn = np.float32(1) - np.float32(.75) * am
                        ix = tt / tmax * (nr - 1); ii = min(int(ix), nr - 2); fr = np.float32(ix - ii); w = tr * al
                        em = efire * hot
                        for c in range(3):
                            alb = smoke_alb[c] * (np.float32(1) - fd) + dust_alb[c] * fd
                            l = alb * (csun[c] * sl + csky[c] * up + cgnd[c] * gn * np.float32(.5) + tri(fire[c], lx, ly, lz))
                            l += (ramp[ii, c] * (np.float32(1) - fr) + ramp[ii + 1, c] * fr) * em
                            if c == 0: r += w * l
                            elif c == 1: g += w * l
                            else: b += w * l
                        tr *= np.float32(1) - al
                        if tr < .004: tr = np.float32(0); break
                    t += step
            out[py, px, 0] = r; out[py, px, 1] = g; out[py, px, 2] = b; out[py, px, 3] = tr


_blue = None
def blue(n=128):
    """bruit bleu approché : le décalage de départ des rayons ne se voit pas"""
    global _blue
    if _blue is None:
        rng = np.random.default_rng(1); a = rng.random((n, n))
        for _ in range(12):
            a = a - gaussian_filter(a, 1.4, mode='wrap'); o = a.ravel().argsort(); b = np.empty(n * n); b[o] = (np.arange(n * n) + .5) / (n * n); a = b.reshape(n, n)
        _blue = a.astype(F4)
    return _blue


class Look:
    """tout ce qui règle l'aspect du volume"""
    def __init__(s, **k):
        s.ext = 9.0       # opacité de la suie (par mètre et par unité)
        s.ext_dust = 2.2; s.kfire = 6.0; s.efire = 2.6; s.tscale = 1.0
        s.sun = (.45, -.35, .55); s.csun = (4.5, 3.9, 3.1); s.csky = (.55, .75, 1.1); s.cgnd = (.35, .24, .16)
        s.smoke = (.07, .062, .058); s.dust = (.62, .44, .29); s.glow = 1.0; s.detail = 1.4; s.nc = (0, 0, 0); s.nk = (7., 7., 7.); s.tmod = .20; s.smod = .35; s.step = .7; s.g = .55; s.gs = 1.0
        s.__dict__.update(k)


def light(S, T, D, dx, lk, lf=2):
    """volumes de lumière à résolution réduite : soleil, ciel, lueur du feu"""
    sig = (S * lk.ext + D * lk.ext_dust) * F4(dx)
    s2 = down(sig, lf) * lf                       # épaisseur optique par cellule réduite
    L = np.array(lk.sun, float); L /= np.linalg.norm(L); sun = np.empty_like(s2); sun_march(s2, L.astype(F4), sun, 1.3, 26)
    # ciel : cinq directions vers le haut
    s4 = down(s2, 2) * 2; amb = np.zeros_like(s4); tmp = np.empty_like(s4)
    for q in ((0, 0, 1), (.8, 0, .6), (-.8, 0, .6), (0, .8, .6), (0, -.8, .6)):
        sun_march(s4, np.array(q, F4), tmp, 1.5, 14); amb += np.exp(-.75 * tmp) / 5
    # lueur : l'émission diffusée à plusieurs échelles, freinée par la fumée traversée
    ramp = fire_ramp(); t4 = down(np.clip(T * lk.tscale, 0, 2), lf * 2); e = ramp[(t4 / 2 * 1023).astype(int)]; hot = np.clip((t4 - .12) * 3, 0, 1)[..., None]; e = e * hot
    f = np.zeros((3, *t4.shape), F4); m = dx * lf * 2
    for sm, w in ((.16, .8), (.42, .42), (1.1, .16), (2.6, .07)):
        for c in range(3): f[c] += w * gaussian_filter(e[..., c], sm * lk.gs / m, mode='constant', truncate=3)
    f *= lk.efire * lk.glow
    up = lambda a: np.clip(zoom(a, [q / p for q, p in zip(s2.shape, a.shape)], order=1), 0, None).astype(F4)
    return sig, sun, up(amb), np.stack([up(q) for q in f]), (e.sum((0, 1, 2)) * m ** 3 * lk.efire)


def render(S, T, D, org, dx, cam, lk, box=(0, 0, 1080, 1920), sc=1.0, depth=None, lit=None, nlf=2):
    """cam = dict(pos, R, f, cx, cy) en pixels de l'image finale ; sc = pixels finaux par pixel calculé"""
    sig, sun, amb, fire, E = lit or light(S, T, D, dx, lk, nlf); x0, y0, x1, y1 = box; W, H = int(round((x1 - x0) / sc)), int(round((y1 - y0) / sc))
    if depth is None: depth = np.full((H, W), 1e9, F4)
    occ = occupancy(np.maximum(sig, (T * lk.tscale > .15) * F4(.01)), 6, 2e-3); out = np.empty((H, W, 4), F4); d = D * F4(lk.ext_dust * dx)
    v = lambda a: np.array(a, F4); L = np.array(lk.sun, float); L /= np.linalg.norm(L)
    march(sig, (T * F4(lk.tscale)).astype(F4), d, sun, amb, fire, occ, 6, nlf, np.array(org, float), dx, np.array(cam['pos'], float), np.array(cam['R'], float), cam['f'], cam['cx'], cam['cy'], x0, y0, W, H, sc, depth,
          L, v(lk.csun), v(lk.csky), v(lk.cgnd), v(lk.smoke), v(lk.dust), fire_ramp(), 2.0, F4(lk.kfire * dx), F4(lk.efire), lk.step, blue(), F4(lk.detail), noise_tile(), np.array(lk.nc, float), np.array(lk.nk, float), F4(lk.tmod), F4(lk.smod), out, F4(lk.g))
    return out, E


def camera(pos, f, horizon, cx=540, yaw=0.0, pitch=0.0):
    """caméra qui regarde vers +y ; horizon = ligne d'horizon en pixels (objectif à décentrement)"""
    cy, sy = np.cos(yaw), np.sin(yaw); r = np.array([cy, sy, 0]); fw = np.array([-sy, cy, 0]); u = np.array([0, 0, 1.0])
    cp, sp = np.cos(pitch), np.sin(pitch); fw, u = fw * cp + u * sp, u * cp - fw * sp
    return dict(pos=np.array(pos, float), R=np.stack([r, u, fw], 1), f=f, cx=cx, cy=horizon)


def film(x, exposure=1.0, punch=1.45, sat=1.42):
    """courbe de film simple : hautes lumières qui se désaturent, noirs denses (entrée linéaire, sortie 0-1 sRGB)"""
    M = np.array([[.842, .079, .079], [.042, .878, .079], [.042, .079, .879]], F4)   # mélange de type AgX
    x = np.maximum(x * exposure, 0) @ M.T.astype(F4); l = np.clip((np.log2(np.maximum(x, 1e-7) / .18) + 10) / 16.5, 0, 1); l2 = l * l; l4 = l2 * l2
    y = 15.5 * l4 * l2 - 40.14 * l4 * l + 31.96 * l4 - 6.868 * l2 * l + .4298 * l2 + .1191 * l - .00232
    y = np.clip(y, 0, 1) ** punch; g = y @ np.array([.2126, .7152, .0722], F4); y = g[..., None] + (y - g[..., None]) * sat
    return np.clip(np.maximum(y, 0) @ np.linalg.inv(M).astype(F4).T, 0, 1)
