"""Simulation de fluide des explosions : combustion, dilatation, poussée d'Archimède, suie, poussière.
Grille décalée (MAC), advection MacCormack, projection exacte par transformées en cosinus/sinus.
Bords ouverts sur les côtés et en haut (p = 0), sol plein en bas. Tout est déterministe (graine)."""
import numpy as np, time
from numba import njit, prange
from scipy import fft as sfft

F4 = np.float32


@njit(fastmath=True, inline="always", cache=True)
def tri(a, x, y, z):
    nx, ny, nz = a.shape
    x = min(max(x, 0.0), nx - 1.001); y = min(max(y, 0.0), ny - 1.001); z = min(max(z, 0.0), nz - 1.001)
    i = int(x); j = int(y); k = int(z); fx = np.float32(x - i); fy = np.float32(y - j); fz = np.float32(z - k)
    gx = np.float32(1) - fx; gy = np.float32(1) - fy; gz = np.float32(1) - fz
    return (gx * (gy * (gz * a[i, j, k] + fz * a[i, j, k + 1]) + fy * (gz * a[i, j + 1, k] + fz * a[i, j + 1, k + 1]))
            + fx * (gy * (gz * a[i + 1, j, k] + fz * a[i + 1, j, k + 1]) + fy * (gz * a[i + 1, j + 1, k] + fz * a[i + 1, j + 1, k + 1])))


@njit(fastmath=True, inline="always", cache=True)
def tile(N, x, y, z, c):
    """bruit en tuile périodique, interpolé"""
    n = N.shape[1]
    xf = np.floor(x); yf = np.floor(y); zf = np.floor(z); fx = np.float32(x - xf); fy = np.float32(y - yf); fz = np.float32(z - zf)
    i = int(xf) % n; j = int(yf) % n; k = int(zf) % n; i1 = (i + 1) % n; j1 = (j + 1) % n; k1 = (k + 1) % n; g = np.float32(1)
    return ((g - fx) * ((g - fy) * ((g - fz) * N[c, i, j, k] + fz * N[c, i, j, k1]) + fy * ((g - fz) * N[c, i, j1, k] + fz * N[c, i, j1, k1]))
            + fx * ((g - fy) * ((g - fz) * N[c, i1, j, k] + fz * N[c, i1, j, k1]) + fy * ((g - fz) * N[c, i1, j1, k] + fz * N[c, i1, j1, k1])))


@njit(fastmath=True, inline="always", cache=True)
def trimm(a, x, y, z):
    nx, ny, nz = a.shape
    x = min(max(x, 0.0), nx - 1.001); y = min(max(y, 0.0), ny - 1.001); z = min(max(z, 0.0), nz - 1.001)
    i = int(x); j = int(y); k = int(z); fx = np.float32(x - i); fy = np.float32(y - j); fz = np.float32(z - k)
    gx = np.float32(1) - fx; gy = np.float32(1) - fy; gz = np.float32(1) - fz
    a0 = a[i, j, k]; a1 = a[i, j, k + 1]; a2 = a[i, j + 1, k]; a3 = a[i, j + 1, k + 1]
    b0 = a[i + 1, j, k]; b1 = a[i + 1, j, k + 1]; b2 = a[i + 1, j + 1, k]; b3 = a[i + 1, j + 1, k + 1]
    v = gx * (gy * (gz * a0 + fz * a1) + fy * (gz * a2 + fz * a3)) + fx * (gy * (gz * b0 + fz * b1) + fy * (gz * b2 + fz * b3))
    return v, min(a0, a1, a2, a3, b0, b1, b2, b3), max(a0, a1, a2, a3, b0, b1, b2, b3)


@njit(fastmath=True, inline="always", cache=True)
def back(u, v, w, x, y, z, h):
    """remonte la trajectoire (point milieu) ; x, y, z en cellules, h = dt/dx"""
    a = tri(u, x, y - .5, z - .5); b = tri(v, x - .5, y, z - .5); c = tri(w, x - .5, y - .5, z)
    xm = x - .5 * h * a; ym = y - .5 * h * b; zm = z - .5 * h * c
    a = tri(u, xm, ym - .5, zm - .5); b = tri(v, xm - .5, ym, zm - .5); c = tri(w, xm - .5, ym - .5, zm)
    return x - h * a, y - h * b, z - h * c


@njit(parallel=True, fastmath=True, cache=True)
def copy4(a, b):
    for i in prange(a.shape[0]): b[i] = a[i]
@njit(parallel=True, fastmath=True, cache=True)
def zero(a):
    for i in prange(a.shape[1]): a[:, i] = 0


@njit(parallel=True, fastmath=True, cache=True)
def advu(q, t1, out, u, v, w, h, ox, oy, oz, bl):
    """MacCormack pour une composante de vitesse, seulement près de la fumée (ailleurs l'air bouge à peine)"""
    nx, ny, nz = q.shape
    for b in prange(len(bl)):
        for i in range(bl[b, 0] * 8, min(bl[b, 0] * 8 + 8, nx)):
            for j in range(bl[b, 1] * 8, min(bl[b, 1] * 8 + 8, ny)):
                for k in range(bl[b, 2] * 8, min(bl[b, 2] * 8 + 8, nz)): x, y, z = back(u, v, w, i + ox, j + oy, k + oz, h); t1[i, j, k] = tri(q, x - ox, y - oy, z - oz)
    for b in prange(len(bl)):
        for i in range(bl[b, 0] * 8, min(bl[b, 0] * 8 + 8, nx)):
            for j in range(bl[b, 1] * 8, min(bl[b, 1] * 8 + 8, ny)):
                for k in range(bl[b, 2] * 8, min(bl[b, 2] * 8 + 8, nz)):
                    xf, yf, zf = back(u, v, w, i + ox, j + oy, k + oz, -h); e = q[i, j, k] - tri(t1, xf - ox, yf - oy, zf - oz)
                    if abs(e) < 1e-7: out[i, j, k] = t1[i, j, k]; continue
                    x, y, z = back(u, v, w, i + ox, j + oy, k + oz, h); _, lo, hi = trimm(q, x - ox, y - oy, z - oz); out[i, j, k] = min(max(t1[i, j, k] + np.float32(.5) * e, lo), hi)


@njit(parallel=True, fastmath=True, cache=True)
def advs(Q, O, u, v, w, h, bl, tmp):
    """MacCormack pour tous les champs transportés à la fois : une seule remontée de trajectoire par cellule"""
    nf, nx, ny, nz = Q.shape; c = .5
    for b in prange(len(bl)):
        for i in range(bl[b, 0] * 8, min(bl[b, 0] * 8 + 8, nx)):
            for j in range(bl[b, 1] * 8, min(bl[b, 1] * 8 + 8, ny)):
                for k in range(bl[b, 2] * 8, min(bl[b, 2] * 8 + 8, nz)):
                    x, y, z = back(u, v, w, i + c, j + c, k + c, h)
                    for f in range(nf): tmp[f, i, j, k] = tri(Q[f], x - c, y - c, z - c)
    for b in prange(len(bl)):
        for i in range(bl[b, 0] * 8, min(bl[b, 0] * 8 + 8, nx)):
            for j in range(bl[b, 1] * 8, min(bl[b, 1] * 8 + 8, ny)):
                for k in range(bl[b, 2] * 8, min(bl[b, 2] * 8 + 8, nz)):
                    xf, yf, zf = back(u, v, w, i + c, j + c, k + c, -h); x, y, z = back(u, v, w, i + c, j + c, k + c, h)
                    for f in range(nf):
                        a = tmp[f, i, j, k]; e = Q[f, i, j, k] - tri(tmp[f], xf - c, yf - c, zf - c); _, lo, hi = trimm(Q[f], x - c, y - c, z - c); O[f, i, j, k] = min(max(a + np.float32(.5) * e, lo), hi)


@njit(parallel=True, fastmath=True, cache=True)
def active(Q, grow):
    """blocs de 8 cellules qui contiennent quelque chose, élargis de quelques blocs"""
    nf, nx, ny, nz = Q.shape; A, B, C = (nx + 7) // 8, (ny + 7) // 8, (nz + 7) // 8; o = np.zeros((A, B, C), np.uint8)
    for a in prange(A):
        for b in range(B):
            for c in range(C):
                hit = 0
                for f in range(nf):
                    for i in range(a * 8, min(a * 8 + 8, nx)):
                        for j in range(b * 8, min(b * 8 + 8, ny)):
                            for k in range(c * 8, min(c * 8 + 8, nz)):
                                if Q[f, i, j, k] > 1e-4: hit = 1; break
                            if hit: break
                        if hit: break
                    if hit: break
                o[a, b, c] = hit
    for g in range(grow):
        q = o.copy()
        for a in prange(A):
            for b in range(B):
                for c in range(C):
                    if q[a, b, c] == 0:
                        for i in range(max(a - 1, 0), min(a + 2, A)):
                            for j in range(max(b - 1, 0), min(b + 2, B)):
                                for k in range(max(c - 1, 0), min(c + 2, C)):
                                    if q[i, j, k]: o[a, b, c] = 1
    return o


@njit(parallel=True, fastmath=True, cache=True)
def diverge(u, v, w, s, out):
    nx, ny, nz = out.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                out[i, j, k] = u[i + 1, j, k] - u[i, j, k] + v[i, j + 1, k] - v[i, j, k] + w[i, j, k + 1] - w[i, j, k] - s[i, j, k]


@njit(parallel=True, fastmath=True, cache=True)
def grad(u, v, w, p):
    nx, ny, nz = p.shape
    for i in prange(nx + 1):
        for j in range(ny):
            for k in range(nz):
                a = p[i, j, k] if i < nx else -p[nx - 1, j, k]
                b = p[i - 1, j, k] if i > 0 else -p[0, j, k]
                u[i, j, k] -= a - b
    for i in prange(nx):
        for j in range(ny + 1):
            for k in range(nz):
                a = p[i, j, k] if j < ny else -p[i, ny - 1, k]
                b = p[i, j - 1, k] if j > 0 else -p[i, 0, k]
                v[i, j, k] -= a - b
    for i in prange(nx):
        for j in range(ny):
            w[i, j, 0] = 0
            for k in range(1, nz + 1):
                a = p[i, j, k] if k < nz else -p[i, j, nz - 1]
                w[i, j, k] -= a - p[i, j, k - 1]


@njit(parallel=True, fastmath=True, cache=True)
def scale3(a, lx, ly, lz):
    nx, ny, nz = a.shape
    for i in prange(nx):
        for j in range(ny):
            e = lx[i] + ly[j]
            for k in range(nz):
                a[i, j, k] /= -(e + lz[k])


@njit(parallel=True, fastmath=True, cache=True)
def forces(u, v, w, T, S, F, D, buoy, weight, dt, wind, drag):
    nx, ny, nz = T.shape; q = np.float32(np.exp(-drag * dt)); u *= q; v *= q; w *= q
    for i in prange(nx):
        for j in range(ny):
            for k in range(1, nz):
                t = np.float32(.5) * (T[i, j, k] + T[i, j, k - 1]); s = np.float32(.5) * (S[i, j, k] + S[i, j, k - 1] + F[i, j, k] + F[i, j, k - 1] + D[i, j, k] + D[i, j, k - 1])
                w[i, j, k] += dt * (buoy * t - weight * min(s, np.float32(2.0)))
    for i in prange(1, nx):
        for j in range(ny):
            for k in range(nz):
                u[i, j, k] += dt * wind * min(S[i, j, k], np.float32(1.0))


@njit(parallel=True, fastmath=True, cache=True)
def confine(u, v, w, eps, om, act):
    """confinement de tourbillons : rend au fluide les petits rouleaux que la grille efface"""
    nx, ny, nz = om.shape[1:]
    for i in prange(1, nx - 1):
        for j in range(1, ny - 1):
            for k in range(1, nz - 1):
                if act[i >> 3, j >> 3, k >> 3] == 0: om[0, i, j, k] = 0; om[1, i, j, k] = 0; om[2, i, j, k] = 0; om[3, i, j, k] = 0; continue
                wy = (w[i, j + 1, k] + w[i, j + 1, k + 1] - w[i, j - 1, k] - w[i, j - 1, k + 1]) * .25
                vz = (v[i, j, k + 1] + v[i, j + 1, k + 1] - v[i, j, k - 1] - v[i, j + 1, k - 1]) * .25
                uz = (u[i, j, k + 1] + u[i + 1, j, k + 1] - u[i, j, k - 1] - u[i + 1, j, k - 1]) * .25
                wx = (w[i + 1, j, k] + w[i + 1, j, k + 1] - w[i - 1, j, k] - w[i - 1, j, k + 1]) * .25
                vx = (v[i + 1, j, k] + v[i + 1, j + 1, k] - v[i - 1, j, k] - v[i - 1, j + 1, k]) * .25
                uy = (u[i, j + 1, k] + u[i + 1, j + 1, k] - u[i, j - 1, k] - u[i + 1, j - 1, k]) * .25
                a = wy - vz; b = uz - wx; c = vx - uy
                om[0, i, j, k] = a; om[1, i, j, k] = b; om[2, i, j, k] = c; om[3, i, j, k] = np.sqrt(a * a + b * b + c * c)
    for i in prange(2, nx - 2):
        for j in range(2, ny - 2):
            for k in range(1, nz - 2):
                if act[i >> 3, j >> 3, k >> 3] == 0: continue
                gx = om[3, i + 1, j, k] - om[3, i - 1, j, k]; gy = om[3, i, j + 1, k] - om[3, i, j - 1, k]; gz = om[3, i, j, k + 1] - om[3, i, j, k - 1]
                n = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-3
                gx /= n; gy /= n; gz /= n
                a = om[0, i, j, k]; b = om[1, i, j, k]; c = om[2, i, j, k]
                fx = eps * (gy * c - gz * b); fy = eps * (gz * a - gx * c); fz = eps * (gx * b - gy * a)
                u[i, j, k] += .5 * fx; v[i, j, k] += .5 * fy; w[i, j, k] += .5 * fz


@njit(parallel=True, fastmath=True, cache=True)
def burn(T, S, F, s, dt, rate, heat, soot, expand, cool, cool2, sfade):
    nx, ny, nz = T.shape
    k1 = np.float32(1 - np.exp(-rate * dt)); fade = np.float32(np.exp(-sfade * dt))
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                t = T[i, j, k]; b = np.float32(0)
                f = F[i, j, k]
                if f > 1e-5 and t > .06:
                    b = f * k1 * min(np.float32(1), t * 3)
                    F[i, j, k] = f - b
                    t += b * heat; S[i, j, k] += b * soot
                s[i, j, k] = b * expand / dt
                t -= dt * (cool * t + cool2 * t * t * t * t)
                T[i, j, k] = max(t, np.float32(0)); S[i, j, k] *= fade


@njit(parallel=True, fastmath=True, cache=True)
def lift(D, u, v, H, dt, rate, ztop):
    """le souffle soulève la poussière du sol"""
    nx, ny, nz = D.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(ztop):
                sp = np.sqrt((.5 * (u[i, j, k] + u[i + 1, j, k])) ** 2 + (.5 * (v[i, j, k] + v[i, j + 1, k])) ** 2)
                a = max(sp - 2.5, 0.0)
                D[i, j, k] = min(D[i, j, k] + dt * rate * a * H[i, j] * (1 - k / ztop), 1.6)


@njit(parallel=True, fastmath=True, cache=True)
def buffet(u, v, w, T, N, off, fr, amp, bl):
    """petites bourrasques dans les gaz chauds : elles réveillent les volutes que la grille lisserait"""
    nx, ny, nz = T.shape; n = N.shape[1]
    for b in prange(len(bl)):
        for i in range(max(1, bl[b, 0] * 8), min(bl[b, 0] * 8 + 8, nx - 1)):
            for j in range(max(1, bl[b, 1] * 8), min(bl[b, 1] * 8 + 8, ny - 1)):
                for k in range(max(1, bl[b, 2] * 8), min(bl[b, 2] * 8 + 8, nz - 1)):
                    t = T[i, j, k]
                    if t > .02:
                        a = amp * min(t * 1.5, 1.0) * min(1.0, k * .25)
                        x = i * fr + off[0]; y = j * fr + off[1]; z = k * fr + off[2]; e = .5
                        # rotationnel d'un potentiel : des tourbillons purs, sans compression
                        u[i, j, k] += a * ((tile(N, x, y + e, z, 2) - tile(N, x, y - e, z, 2)) - (tile(N, x, y, z + e, 1) - tile(N, x, y, z - e, 1)))
                        v[i, j, k] += a * ((tile(N, x, y, z + e, 0) - tile(N, x, y, z - e, 0)) - (tile(N, x + e, y, z, 2) - tile(N, x - e, y, z, 2)))
                        w[i, j, k] += a * ((tile(N, x + e, y, z, 1) - tile(N, x - e, y, z, 1)) - (tile(N, x, y + e, z, 0) - tile(N, x, y - e, z, 0)))


@njit(parallel=True, fastmath=True, cache=True)
def splat(T, S, F, u, v, w, px, py, pz, vx, vy, vz, r, aT, aS, aF, dt):
    """éclats en feu : chaque débris laisse chaleur, suie et vitesse dans la grille"""
    nx, ny, nz = T.shape
    for n in range(len(px)):
        R = r[n]; i0 = max(int(px[n] - R - 1), 1); i1 = min(int(px[n] + R + 2), nx - 1); j0 = max(int(py[n] - R - 1), 1); j1 = min(int(py[n] + R + 2), ny - 1)
        k0 = max(int(pz[n] - R - 1), 1); k1 = min(int(pz[n] + R + 2), nz - 1)
        for i in range(i0, i1):
            for j in range(j0, j1):
                for k in range(k0, k1):
                    d = np.sqrt((i + .5 - px[n]) ** 2 + (j + .5 - py[n]) ** 2 + (k + .5 - pz[n]) ** 2) / R
                    if d < 1:
                        g = (1 - d * d) ** 2; m = g * .5
                        T[i, j, k] = max(T[i, j, k], aT[n] * g); S[i, j, k] = min(S[i, j, k] + aS[n] * g * dt, 3.0); F[i, j, k] += aF[n] * g * dt
                        u[i, j, k] += m * (vx[n] - u[i, j, k]); v[i, j, k] += m * (vy[n] - v[i, j, k]); w[i, j, k] += m * (vz[n] - w[i, j, k])


_noise = None
def noise_tile():
    """trois bruits lisses périodiques (96³), partagés par la simulation et le rendu"""
    global _noise
    if _noise is None:
        rng = np.random.default_rng(3); n = 96; k = np.fft.fftfreq(n) * n; kz = np.fft.rfftfreq(n) * n
        K = np.sqrt(k[:, None, None] ** 2 + k[None, :, None] ** 2 + kz[None, None, :] ** 2); A = np.where((K > 3) & (K < 30), (K + 1e-6) ** -2.4, 0)
        _noise = np.stack([np.fft.irfftn(np.fft.rfftn(rng.standard_normal((n, n, n))) * A, s=(n, n, n)) for _ in range(3)]).astype(F4); _noise /= _noise.std()
    return _noise


@njit(parallel=True, fastmath=True, cache=True)
def bspline(c, out, sx, sy, sz, amp):
    """interpolation cubique (B-spline) d'une petite grille vers la grande, ajoutée à out"""
    nx, ny, nz = out.shape; mx, my, mz = c.shape
    wz = np.empty((nz, 4), np.float32); kz = np.empty((nz, 4), np.int64)
    for k in range(nz):
        t = k * sz; i = int(np.floor(t)); f = t - i; w = ((1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6)
        for q in range(4): a = abs(i - 1 + q); kz[k, q] = a if a < mz else 2 * (mz - 1) - a; wz[k, q] = w[q]
    for i in prange(nx):
        t = i * sx; i0 = int(np.floor(t)); f = t - i0; wx = ((1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6); P = np.zeros((my, mz), np.float32)
        for q in range(4):
            a = abs(i0 - 1 + q); a = a if a < mx else 2 * (mx - 1) - a
            for y in range(my):
                for z in range(mz): P[y, z] += np.float32(wx[q]) * c[a, y, z]
        L = np.empty(mz, np.float32)
        for j in range(ny):
            t = j * sy; j0 = int(np.floor(t)); f = t - j0; wy = ((1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6); L[:] = 0
            for q in range(4):
                a = abs(j0 - 1 + q); a = a if a < my else 2 * (my - 1) - a
                for z in range(mz): L[z] += np.float32(wy[q]) * P[a, z]
            for k in range(nz): out[i, j, k] += amp * (wz[k, 0] * L[kz[k, 0]] + wz[k, 1] * L[kz[k, 1]] + wz[k, 2] * L[kz[k, 2]] + wz[k, 3] * L[kz[k, 3]])


def noise3(rng, shape, n0, octaves=4, gain=.5):
    """bruit lisse : tirages au hasard sur des grilles de plus en plus fines, interpolés (même motif quelle que soit la résolution)"""
    from scipy.ndimage import spline_filter
    out = np.zeros(shape, F4); a = 1.0
    for o in range(octaves):
        g = [max(2, int(round(n0 * 2 ** o * s / shape[0]))) + 3 for s in shape]; c = spline_filter(rng.standard_normal(g).astype(F4), 3, output=F4, mode='mirror')
        bspline(c, out, *[(q - 3) / s for s, q in zip(shape, g)], F4(a)); a *= gain
    return out / out[::2, ::2, ::2].std()


class Sim:
    def __init__(self, n, height=1.5, size=9.0, seed=1, center=(.5, .5), **kw):
        """n cellules en largeur, size mètres de large"""
        self.dx = size / n; self.shape = (n, n, int(round(n * height / 8)) * 8); nx, ny, nz = self.shape
        self.o = np.array([-size * center[0], -size * center[1], 0.0]); self.rng = np.random.default_rng(seed); self.t = 0.0
        z = lambda s: np.zeros(s, F4)
        self.u, self.v, self.w = z((nx + 1, ny, nz)), z((nx, ny + 1, nz)), z((nx, ny, nz + 1))
        self.nu, self.nv, self.nw, self.tu, self.tv, self.tw = (np.zeros_like(a) for a in (self.u, self.v, self.w) * 2); self.Q, self.O, self.tmp = (z((4, *self.shape)) for _ in range(3)); self.s = z(self.shape); self.names()
        self.lx = (2 - 2 * np.cos(np.pi * (np.arange(nx) + 1) / nx)).astype(F4); self.ly = (2 - 2 * np.cos(np.pi * (np.arange(ny) + 1) / ny)).astype(F4)
        self.lz = (2 - 2 * np.cos(np.pi * (np.arange(nz) + .5) / nz)).astype(F4)
        self.p = dict(buoy=16.0, weight=1.2, eps=16.0, rate=13.0, heat=1.1, soot=1.2, expand=2.0, cool=.22, cool2=.60, drag=1.3, sfade=.05, wind=0.0, dust=0.0, dust_h=.5, blast=18.0, turb=14.0, r0=.85, fuel=1.0, blobs=40, up=1.0, thrust=3.0, buffet=120.0, trails=0, trail_v=11.0, trail_r=.16)
        self.p.update(kw)

    def names(self): self.T, self.S, self.F, self.D = self.Q

    def grid(self):
        nx, ny, nz = self.shape
        x = (np.arange(nx) + .5) * self.dx + self.o[0]; y = (np.arange(ny) + .5) * self.dx + self.o[1]; z = (np.arange(nz) + .5) * self.dx
        return x[:, None, None], y[None, :, None], z[None, None, :]

    def ignite(self, at=(0, 0, .55), r=None, power=1.0, seed=0, fuel=None, blobs=None):
        """allume le carburant : une grappe de boules bosselées, chacune projetée dans sa direction (surtout vers le haut)"""
        p = self.p; rng = np.random.default_rng((seed, 77)); r = r or p['r0']; X, Y, Z = self.grid(); n = blobs or p['blobs']; fuel = fuel or p['fuel']
        W = self.shape[0] * self.dx; bump = noise3(rng, self.shape, W / r * 1.3, 5, .62)
        a_ = np.arange(n) * 2.39996 + rng.uniform(0, 6.28) + rng.normal(0, .25, n); zz = np.clip((np.arange(n) + .5) / n * 1.02 + rng.normal(0, .06, n), .04, .999)[rng.permutation(n)] ** (1 / p['up'])
        q = np.stack([np.cos(a_) * np.sqrt(1 - zz ** 2), np.sin(a_) * np.sqrt(1 - zz ** 2), zz], 1); q[0] = (0, 0, 1)   # directions réparties : la boule reste droite
        vel = [noise3(rng, self.shape, W / r * 2.0, 4, .75) * F4(p['turb'] * power) for _ in range(3)]; M = np.zeros(self.shape, F4)
        for m in range(n):
            a = rng.uniform(.3, 1.0) if m else .1; R = r * (rng.uniform(.26, .5) if m else .7); c = np.array(at) + q[m] * r * a; c[2] = max(c[2], R * .55); sp = p['blast'] * power * rng.uniform(.6, 1.15) * (.4 if m == 0 else 1 - .35 * q[m][2] ** 4)
            dX, dY, dZ = X - c[0], Y - c[1], Z - c[2]; d = np.sqrt(dX * dX + dY * dY + dZ * dZ).astype(F4); w = np.clip((R * (1 + .36 * bump) - d) / (.3 * R), 0, 1).astype(F4)
            M = np.maximum(M, w)
            for i, (e, dd) in enumerate(zip(q[m], (dX, dY, dZ))): vel[i] += (w * F4(sp) * (F4(e) + .75 * dd / F4(R))).astype(F4)
        vel[2] += M * F4(p['thrust'] * power)
        self.F += M * F4(fuel) * np.clip(1 + .75 * bump, .05, 3).astype(F4); self.T[:] = np.maximum(self.T, M * np.clip(.95 + .3 * bump, .2, 1.6).astype(F4))
        vx, vy, vz = (v * M for v in vel)
        self.u[1:-1] += .5 * (vx[1:] + vx[:-1]); self.v[:, 1:-1] += .5 * (vy[:, 1:] + vy[:, :-1]); self.w[:, :, 1:-1] += .5 * (vz[:, :, 1:] + vz[:, :, :-1])
        if p['trails']:
            n = p['trails']; q = rng.standard_normal((n, 3)); q[:, 2] = np.abs(q[:, 2]) * 1.3 + .45; q /= np.linalg.norm(q, axis=1)[:, None]
            tr = dict(p=np.array(at) + q * r * .5, v=q * p['trail_v'] * rng.uniform(.65, 1.25, (n, 1)), r=p['trail_r'] * rng.uniform(.7, 1.3, n), life=rng.uniform(.7, 1.5, n), t0=np.full(n, self.t))
            old = getattr(self, 'tr', None); self.tr = {k: np.concatenate([old[k], tr[k]]) for k in tr} if old else tr

    def step(self, dt):
        p = self.p; h = dt / self.dx; u, v, w = self.u, self.v, self.w
        act = self.act = np.pad(active(self.Q, 2), ((0, 1),) * 3, mode="edge"); nu, nv, nw = self.nu, self.nv, self.nw; bl = np.argwhere(act).astype(np.int64)
        for q, o, t1, of in ((u, nu, self.tu, (0., .5, .5)), (v, nv, self.tv, (.5, 0., .5)), (w, nw, self.tw, (.5, .5, 0.))): copy4(q, o); copy4(q, t1); advu(q, t1, o, u, v, w, h, *of, bl)
        zero(self.O); zero(self.tmp); advs(self.Q, self.O, u, v, w, h, bl, self.tmp)
        self.Q, self.O = self.O, self.Q; self.names(); self.nu, self.nv, self.nw = u, v, w; self.u, self.v, self.w = u, v, w = nu, nv, nw; T, S, F, D = self.T, self.S, self.F, self.D
        if getattr(self, 'tr', None):
            q = self.tr; age = self.t - q['t0']; q['v'] *= np.exp(-.55 * dt); q['v'][:, 2] -= 9.8 * dt; q['p'] += q['v'] * dt
            k = np.clip(1 - age / q['life'], 0, 1) * (q['p'][:, 2] > .05); on = k > 0
            if on.any():
                g = (q['p'][on] - self.o) / self.dx; vv = q['v'][on] * .55; R = np.maximum(q['r'][on] * (.6 + .6 * k[on]) / self.dx, 1.3)
                splat(T, S, F, u, v, w, g[:, 0], g[:, 1], g[:, 2], vv[:, 0], vv[:, 1], vv[:, 2], R, 1.15 * k[on] ** .5, np.full(on.sum(), 34.0), 5 * k[on], dt)
        burn(T, S, F, self.s, dt, p['rate'], F4(p['heat']), F4(p['soot']), F4(p['expand']), F4(p['cool']), F4(p['cool2']), p['sfade'])
        forces(u, v, w, T, S, F, D, F4(p['buoy']), F4(p['weight']), F4(dt), F4(p['wind']), F4(p['drag']))
        if p['buffet']:
            age = self.t; am = p['buffet'] * dt * (np.exp(-age / .5) + .18)
            for fr, g in ((.16, 1.0), (.37, .8)): buffet(u, v, w, T, noise_tile(), np.array([age * 9 * fr + 11 * g, 7.3 * g, -age * 21 * fr], F4), F4(fr), F4(am * g), bl)
        if p['dust']:
            if not hasattr(self, 'H'): self.H = np.clip(1 + .55 * noise3(np.random.default_rng(5), (*self.shape[:2], 4), 14, 4, .6)[:, :, 0], .05, 2.5)
            lift(D, u, v, self.H, dt, p['dust'], max(2, int(p['dust_h'] / self.dx)))
        if p['eps']:
            if not hasattr(self, 'om'): self.om = np.zeros((4, *self.shape), F4)
            confine(u, v, w, F4(p['eps'] * dt * (np.exp(-self.t / .6) + .15)), self.om, act)
        self.project(self.s * F4(self.dx))
        self.t += dt

    def project(self, src):
        d = np.empty(self.shape, F4); diverge(self.u, self.v, self.w, src, d); k = dict(workers=4, overwrite_x=True)
        d = sfft.dst(d, 2, axis=0, **k); d = sfft.dst(d, 2, axis=1, **k); d = sfft.dct(d, 4, axis=2, **k)
        scale3(d, self.lx, self.ly, self.lz)
        d = sfft.idct(d, 4, axis=2, **k); d = sfft.idst(d, 2, axis=1, **k); d = sfft.idst(d, 2, axis=0, **k)
        grad(self.u, self.v, self.w, d)

    def vmax(self):
        return max(np.abs(a[::2, ::2, ::2]).max() for a in (self.u, self.v, self.w))

    def frame(self, dt, cfl=4.0, smax=12):
        n = int(np.clip(np.ceil(self.vmax() * dt / self.dx / cfl), 1, smax))
        for _ in range(n): self.step(dt / n)
        return n


if __name__ == '__main__':
    s = Sim(96, size=9); s.ignite(); print(s.shape)
    s.step(1 / 60)
    for f in range(6):
        t = time.time(); n = s.frame(1 / 30); print(f, n, round(time.time() - t, 2), 'v', s.vmax(), 'T', s.T.max(), 'S', s.S.max(), 'F', s.F.sum() * s.dx ** 3)
    d = np.empty(s.shape, F4); diverge(s.u, s.v, s.w, s.s * F4(s.dx), d); print('div', np.abs(d).max())
