"""Un petit moteur de rendu logiciel (numba) : assez simple pour ressembler aux consoles d'avant.
Réglages : résolution, sommets arrondis au pixel entier, textures affines, filtrage, brume."""
import numpy as np
from numba import njit
@njit(cache=True, fastmath=True)
def draw(P, UV, C, T, tex, W, H, fx, snap, affine, filt, fog, fogc, img, zb, hole, thr):
    S = tex.shape[1]; Q = np.empty((8, 8)); R = np.empty((8, 8)); near = .08
    for n in range(P.shape[0]):
        m = 0
        for i in range(3):  # découpage au plan proche
            j = (i + 1) % 3; a, b = P[n, i], P[n, j]; ia, ib = a[2] >= near, b[2] >= near
            if ia:
                for k in range(3): Q[m, k] = a[k]
                Q[m, 3] = UV[n, i, 0]; Q[m, 4] = UV[n, i, 1]
                for k in range(3): Q[m, 5 + k] = C[n, i, k]
                m += 1
            if ia != ib:
                u = (near - a[2]) / (b[2] - a[2])
                for k in range(3): Q[m, k] = a[k] + (b[k] - a[k]) * u
                for k in range(2): Q[m, 3 + k] = UV[n, i, k] + (UV[n, j, k] - UV[n, i, k]) * u
                for k in range(3): Q[m, 5 + k] = C[n, i, k] + (C[n, j, k] - C[n, i, k]) * u
                m += 1
        if m < 3: continue
        for i in range(m):
            z = Q[i, 2]; x = W * .5 + fx * Q[i, 0] / z; y = H * .5 - fx * Q[i, 1] / z
            if snap: x = np.floor(x + .5); y = np.floor(y + .5)
            R[i, 0] = x; R[i, 1] = y; R[i, 2] = 1 / z
        t = T[n]
        for f in range(1, m - 1):
            x0, y0, x1, y1, x2, y2 = R[0, 0], R[0, 1], R[f, 0], R[f, 1], R[f + 1, 0], R[f + 1, 1]; ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(ar) < 1e-9: continue
            xa = int(max(0, np.floor(min(x0, x1, x2)))); xb = int(min(W - 1, np.ceil(max(x0, x1, x2)))); ya = int(max(0, np.floor(min(y0, y1, y2)))); yb = int(min(H - 1, np.ceil(max(y0, y1, y2))))
            for y in range(ya, yb + 1):
                for x in range(xa, xb + 1):
                    px, py = x + .5, y + .5; w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / ar; w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / ar; w0 = 1 - w1 - w2
                    if w0 < 0 or w1 < 0 or w2 < 0: continue
                    iz = w0 * R[0, 2] + w1 * R[f, 2] + w2 * R[f + 1, 2]
                    if iz <= zb[y, x]: continue
                    if affine: a0, a1, a2 = w0, w1, w2
                    else: a0, a1, a2 = w0 * R[0, 2] / iz, w1 * R[f, 2] / iz, w2 * R[f + 1, 2] / iz
                    c0 = a0 * Q[0, 5] + a1 * Q[f, 5] + a2 * Q[f + 1, 5]; c1 = a0 * Q[0, 6] + a1 * Q[f, 6] + a2 * Q[f + 1, 6]; c2 = a0 * Q[0, 7] + a1 * Q[f, 7] + a2 * Q[f + 1, 7]
                    if t >= 0:
                        u = (a0 * Q[0, 3] + a1 * Q[f, 3] + a2 * Q[f + 1, 3]) * S; v = (a0 * Q[0, 4] + a1 * Q[f, 4] + a2 * Q[f + 1, 4]) * S
                        if filt:
                            u -= .5; v -= .5; iu = int(np.floor(u)); iv = int(np.floor(v)); fu = u - iu; fv = v - iv; t0 = 0.; t1 = 0.; t2 = 0.; t3 = 0.
                            for q in range(4):
                                du, dv = q & 1, q >> 1; ww = (fu if du else 1 - fu) * (fv if dv else 1 - fv); s = tex[t, (iv + dv) % S, (iu + du) % S]; al = ww * s[3]; t0 += al * s[0]; t1 += al * s[1]; t2 += al * s[2]; t3 += al
                            if t3 < thr: continue
                            t0 /= t3; t1 /= t3; t2 /= t3
                        else:
                            s = tex[t, int(np.floor(v)) % S, int(np.floor(u)) % S]
                            if s[3] < .5: continue
                            t0, t1, t2 = s[0], s[1], s[2]
                        c0 *= t0; c1 *= t1; c2 *= t2
                    zb[y, x] = iz; hole[y, x] = 1 if t == -2 else 0
                    k = 1 - np.exp(-fog * max(0., 1 / iz - 3)) if fog > 0 else 0.
                    img[y, x, 0] = c0 + (fogc[0] - c0) * k; img[y, x, 1] = c1 + (fogc[1] - c1) * k; img[y, x, 2] = c2 + (fogc[2] - c2) * k
