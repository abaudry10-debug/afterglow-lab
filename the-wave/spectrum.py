"""Small waves on the big one: a tile of real sea computed with the oceanographers' formula (Tessendorf, Phillips spectrum).
Gives the displacement map that Geometry Nodes reads."""
import numpy as np
class Sea:
    def __init__(s, n=512, size=48., wind=9., direction=(1., .35), chop=1.1, small=.12, seed=3, height=1.):
        r = np.random.default_rng(seed); s.n, s.L, s.chop = n, size, chop; k = 2 * np.pi * np.fft.fftfreq(n, size / n); s.kx, s.ky = np.meshgrid(k, k, indexing='ij'); K = np.hypot(s.kx, s.ky); K[0, 0] = 1; s.K = K
        d = np.array(direction) / np.hypot(*direction); L = wind ** 2 / 9.81; co = (s.kx * d[0] + s.ky * d[1]) / K
        ph = np.exp(-1 / (K * L) ** 2) / K ** 4 * (np.abs(co) ** 2 * np.where(co < 0, .25, 1) + .12) * np.exp(-(K * small) ** 2); ph[0, 0] = 0
        s.h0 = (r.normal(size=(n, n)) + 1j * r.normal(size=(n, n))) * np.sqrt(ph / 2); s.w = np.sqrt(9.81 * K); a = np.fft.ifft2(s.spec(0)).real; s.h0 *= height * .25 / a.std() if a.std() else 1
    def spec(s, t): e = np.exp(1j * s.w * t); h = s.h0 * e; m = np.conj(np.roll(np.roll(s.h0[::-1, ::-1], 1, 0), 1, 1)); return h + m * np.conj(e)
    def at(s, t):
        """displacement (n, n, 3) in metres, and how much the crests fold (where foam is born)"""
        H = s.spec(t); f = lambda A: np.fft.ifft2(A).real; ux, uy = s.kx / s.K, s.ky / s.K; z = f(H); dx, dy = f(-1j * ux * H) * -s.chop, f(-1j * uy * H) * -s.chop
        jxx, jyy, jxy = f(ux * s.kx * H) * s.chop, f(uy * s.ky * H) * s.chop, f(ux * s.ky * H) * s.chop; J = (1 - jxx) * (1 - jyy) - jxy ** 2; return np.stack([dx, dy, z], -1), 1 - J
