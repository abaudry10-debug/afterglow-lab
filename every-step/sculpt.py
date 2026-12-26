# Le T-Rex, sculpté en code : des volumes fondus les uns dans les autres (champ de distance), puis un maillage, puis le poids de chaque os.
# Aucun modèle extérieur. Repère : x vers l'avant, y vers sa gauche, z vers le haut, en mètres. Sortie : sortie/rex/<nom>.npz
#   python sculpt.py [finesse en m = 0.012] [nom = rex]
import sys, os, time, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.interpolate import PchipInterpolator
from squelette import *

A = np.array
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def lut(K, n=1024):
    K = A(K, float); x = np.linspace(K[0, 0], K[-1, 0], n); return x, [PchipInterpolator(K[:, 0], K[:, j])(x) for j in range(1, K.shape[1])]

# ── les volumes de base ──
def rc(a, b, ra, rb, sq=None):
    """cône arrondi de a (rayon ra) à b (rayon rb) ; sq = (axe, facteur) écrase le volume le long d'un axe"""
    a, b = A(a, float), A(b, float)
    def f(P):
        Q = P; s = 1.0; aa, bb = a, b
        if sq is not None:
            u = A(sq[0], float); u /= np.linalg.norm(u); m = 1 / sq[1] - 1; c = (a + b) / 2
            Q = P + np.outer((P - c) @ u, u) * m; aa = a + u * ((a - c) @ u) * m; bb = b + u * ((b - c) @ u) * m; s = min(1, sq[1]) ** 0.5
        ba = bb - aa; l2 = ba @ ba; h = np.clip((Q - aa) @ ba / l2, 0, 1); d = Q - aa - np.outer(h, ba); return (np.sqrt((d * d).sum(1)) - (ra + (rb - ra) * h)) * s
    r = max(ra, rb); f.lo = np.minimum(a, b) - r; f.hi = np.maximum(a, b) + r; return f
def ell(c, r, R=None):
    c, r = A(c, float), A(r, float); R = np.eye(3) if R is None else A(R, float)
    def f(P):
        q = (P - c) @ R; k0 = np.sqrt(((q / r) ** 2).sum(1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(1)); return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
    m = np.abs(R) @ r; f.lo, f.hi = c - m, c + m; return f
def chain(pts, rad, sq=None):
    L = [rc(pts[i], pts[i + 1], rad[i], rad[i + 1], sq) for i in range(len(pts) - 1)]
    def f(P):
        d = L[0](P)
        for g in L[1:]: d = np.minimum(d, g(P))
        return d
    f.lo = np.min([g.lo for g in L], 0); f.hi = np.max([g.hi for g in L], 0); return f
def rotY(a): c, s = np.cos(a), np.sin(a); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])   # colonnes = axes ; a > 0 baisse le nez
def section(y, z, w, hu, hd, eu, ed, taper=0.0):
    h = np.where(z > 0, hu, hd); e = np.where(z > 0, eu, ed); zr = np.clip(z / np.maximum(hu, 1e-4), 0, 1); w = w * (1 - taper * zr * zr * (3 - 2 * zr))
    r = ((np.abs(y) / np.maximum(w, 1e-4)) ** e + (np.abs(z) / np.maximum(h, 1e-4)) ** e) ** (1 / e); q = np.sqrt(y * y + z * z); return np.where(r > 1e-3, q * (1 - 1 / np.maximum(r, 1e-3)), -np.minimum(w, h))
def loft(K, taper=0.0, eu=2.2, ed=2.2, round0=0.05, round1=0.05):
    """profil le long de x : colonnes x, haut, bas, demi-largeur"""
    x, (T, B, W) = lut(K); x0, x1 = x[0], x[-1]
    def f(P):
        px = np.clip(P[:, 0], x0, x1); t, b, w = np.interp(px, x, T), np.interp(px, x, B), np.interp(px, x, W); m = (t + b) / 2; h = np.maximum((t - b) / 2, 1e-3)
        s = np.sqrt(np.clip(1 - np.clip((x0 + round0 - px) / round0, 0, 1) ** 2, 1e-4, 1)) * np.sqrt(np.clip(1 - np.clip((px - x1 + round1) / round1, 0, 1) ** 2, 1e-4, 1))
        d = section(P[:, 1], P[:, 2] - m, w * s, h * s, h * s, eu, ed, taper); dx = P[:, 0] - px; return np.where(dx == 0, d, np.sqrt(np.maximum(d, 0) ** 2 + dx * dx) + np.minimum(d, 0) * (np.abs(dx) < 1e-9))
    f.lo = A([x0, -W.max(), B.min()]); f.hi = A([x1, W.max(), T.max()]); return f
def inframe(g, O, R, s=1.0):
    O, R = A(O, float), A(R, float)
    def f(P): return g((P - O) @ R / s) * s
    c = A([[x, y, z] for x in (g.lo[0], g.hi[0]) for y in (g.lo[1], g.hi[1]) for z in (g.lo[2], g.hi[2])]) * s @ R.T + O; f.lo, f.hi = c.min(0), c.max(0); return f

# ── la colonne : la queue, le bassin, le torse, le cou ──
_sx = np.linspace(0, 1, 700); SPI = A(SPINE, float); _u0 = np.r_[0, np.cumsum(np.hypot(np.diff(SPI[:, 0]), np.diff(SPI[:, 1])))]
_U = np.linspace(0, _u0[-1], 700); SX, SZ, SH, SD, SW = [PchipInterpolator(_u0, SPI[:, j])(_U) for j in range(5)]
_tx, _tz = np.gradient(SX, _U), np.gradient(SZ, _U); _n = np.hypot(_tx, _tz); _tx /= _n; _tz /= _n
from scipy.spatial import cKDTree
_KD = cKDTree(np.c_[SX, SZ])
def spine_uv(P):
    _, i = _KD.query(P[:, [0, 2]]); dx, dz = P[:, 0] - SX[i], P[:, 2] - SZ[i]; u = np.clip(_U[i] + dx * _tx[i] + dz * _tz[i], 0, _U[-1]); over = np.maximum(_U[i] + dx * _tx[i] + dz * _tz[i] - _U[-1], 0) + np.maximum(-(_U[i] + dx * _tx[i] + dz * _tz[i]), 0)
    X, Z, tx, tz = np.interp(u, _U, SX), np.interp(u, _U, SZ), np.interp(u, _U, _tx), np.interp(u, _U, _tz); n = -(P[:, 0] - X) * tz + (P[:, 2] - Z) * tx; return u, n, over
def body(P):
    u, n, ov = spine_uv(P); d = section(P[:, 1], n, np.interp(u, _U, SW), np.interp(u, _U, SH), np.interp(u, _U, SD), 1.75, 2.15); return np.where(ov > 0, np.sqrt(np.maximum(d, 0) ** 2 + ov * ov), d)
body.lo = A([SX.min() - .1, -1, 1.6]); body.hi = A([SX.max() + .5, 1, 5.2])

# ── la tête, dans son propre repère (origine : l'arrière du crâne) ──
UP = [[-.22, .20, -.20, .26], [0, .30, -.17, .355], [.15, .355, -.135, .390], [.32, .392, -.115, .368], [.46, .408, -.115, .305], [.60, .385, -.125, .232], [.75, .322, -.142, .204], [.90, .292, -.146, .194], [1.05, .278, -.126, .182], [1.20, .252, -.095, .160], [1.32, .190, -.080, .134], [1.41, .110, -.070, .096], [1.46, .02, -.04, .05]]
JAW = [[-.10, .05, -.16, .27], [0, .05, -.21, .315], [.15, .045, -.265, .318], [.32, .02, -.27, .272], [.50, -.01, -.235, .215], [.70, -.02, -.195, .180], [.90, -.015, -.175, .162], [1.08, -.01, -.180, .144], [1.20, -.015, -.165, .112], [1.29, -.03, -.12, .06]]
def head():
    H = lambda g: inframe(g, HO, HR, HS); J = lambda g: inframe(g, JO, HR @ rotY(JOPEN), HS); L = []; add = lambda f, bone, k=.05, op='+', fr=H: L.append((fr(f), bone, k * HS, op))
    add(loft(UP, taper=.42, eu=2.3, ed=3.0, round0=.12, round1=.05), 'head', .12)
    add(ell((.10, .20, .16), (.26, .16, .20)), 'head', .10)                                    # les muscles de la tempe
    add(rc((.50, .245, .02), (.10, .335, -.04), .055, .095), 'head', .10)                      # la pommette
    add(ell((.80, .215, .10), (.17, .045, .085), rotY(.10)), 'head', .05, '-')                 # le creux devant l'œil
    add(rc((.66, .165, .280), (1.05, .128, .215), .036, .024), 'head', .10)                        # l'arête du museau
    add(ell((.520, .318, .232), (.105, .080, .078)), 'head', .06, '-')                         # l'orbite
    add(ell((.505, .204, .230), (.094, .076, .074)), 'head', .030)                              # les paupières (le globe est à part)
    add(ell((.518, .298, .234), (.066, .066, .040)), 'head', .008, '-')
    add(chain([(.77, .125, .270), (.655, .176, .328), (.56, .218, .334), (.46, .238, .326), (.355, .262, .280)], [.034, .068, .056, .054, .044]), 'head', .038)  # la crête du sourcil
    add(ell((.33, .250, .295), (.085, .055, .065), rotY(.3)), 'head', .05)
    add(ell((.185, .400, .235), (.115, .075, .090), rotY(-.2)), 'head', .08, '-')              # le creux de la tempe
    add(rc((.385, .272, .235), (.33, .318, .02), .036, .050), 'head', .06)                     # l'os derrière l'œil
    add(rc((.655, .190, .245), (.60, .235, .03), .030, .040), 'head', .06)                     # l'os devant l'œil
    add(ell((.36, .335, -.045), (.10, .045, .05)), 'head', .06)
    for i in range(11): u = i / 10; hx = 1.12 - .74 * u; add(ell((hx, np.interp(hx, [r[0] for r in UP], [r[3] for r in UP]) - .016, np.interp(hx, [r[0] for r in UP], [r[2] for r in UP]) + .034), (.036, .014, .020)), 'head', .022)   # les lèvres, bosselées
    for i in range(9): u = i / 8; jx = .98 - .66 * u; add(ell((jx, np.interp(jx, [r[0] for r in JAW], [r[3] for r in JAW]) - .018, np.interp(jx, [r[0] for r in JAW], [r[1] for r in JAW]) - .10 - .03 * (i % 2)), (.034, .014, .022)), 'jaw', .024, fr=J)
    rs = np.random.RandomState(4)
    for i in range(13):
        hx = .68 + .052 * i; z = np.interp(hx, [r[0] for r in UP], [r[1] for r in UP]); add(ell((hx, .035 * rs.rand(), z - .012), (.034 + .014 * rs.rand(), .040 + .02 * rs.rand(), .024 + .014 * rs.rand())), 'head', .028)
    add(ell((1.315, .128, .085), (.036, .030, .024), rotY(-.4)), 'head', .02, '-')             # la narine
    add(chain([(1.275, .118, .108), (1.32, .108, .122), (1.36, .092, .095)], [.014, .017, .013]), 'head', .02)
    add(ell((.24, .310, -.09), (.20, .055, .065)), 'head', .09)                                 # le coin de la bouche
    # la mâchoire
    add(loft(JAW, taper=0, eu=3.2, ed=2.1, round0=.10, round1=.05), 'jaw', .035, fr=J)
    add(rc((.02, .19, -.02), (.05, .17, -.30), .15, .16), 'jaw', .13, fr=H)                    # les muscles qui ferment la bouche
    add(rc((.06, .275, .02), (.20, .262, -.27), .095, .085), 'jaw', .12, fr=H)
    # l'intérieur : le palais, le creux sous la langue, la gorge
    x = lambda K, i: [r[i] for r in K]; hx = np.linspace(.26, 1.375, 14); b = np.interp(hx, x(UP, 0), x(UP, 2)); w = np.interp(hx, x(UP, 0), x(UP, 3))
    add(loft(np.c_[hx, b + .075 - .02 * (hx - .26), b - .11, np.maximum(w - .062, .02)], eu=2.0, ed=4, round0=.15, round1=.08), 'head', .02, '-')
    jx = np.linspace(.20, 1.21, 14); t = np.interp(jx, x(JAW, 0), x(JAW, 1)); w = np.interp(jx, x(JAW, 0), x(JAW, 3))
    add(loft(np.c_[jx, t + .12, t - .075, np.maximum(w - .058, .02)], eu=4, ed=2.2, round0=.15, round1=.08), 'jaw', .02, '-', fr=J)
    add(ell((.26, 0, -.18), (.42, .175, .125), rotY(.24)), 'head', .05, '-'); add(ell((-.10, 0, -.20), (.30, .10, .085), rotY(.35)), 'head', .04, '-')
    return L

def limbs():
    L = []; add = lambda f, bone, k=.12, op='+': L.append((f, bone, k, op)); h, k, a, m = HIP, KNEE, ANK, MTP; lat = A([0, 1, 0.]); mix = lambda p, q, u, d=(0, 0, 0): p + (q - p) * u + A(d)
    # la cuisse : très large de côté, plate vue de face
    add(rc(mix(h, k, .02, (-.06, .02, .10)), mix(h, k, .66, (-.02, .02, 0)), .64, .42, (lat, .60)), 'thigh', .30)
    add(rc(mix(h, k, .10, (.26, .03, .18)), mix(h, k, .92, (.04, .03, .02)), .29, .22, (lat, .80)), 'thigh', .16)       # le devant
    add(rc(mix(h, k, .10, (-.42, .0, .10)), mix(h, k, .98, (-.20, .0, -.06)), .30, .19, (lat, .74)), 'thigh', .16)      # l'arrière
    add(rc(h + A([.38, -.08, .42]), h + A([-.55, -.08, .36]), .26, .24, (lat, .75)), 'pelvis', .28)                    # la hanche
    add(ell(k + A([.03, .01, .0]), (.205, .175, .22)), 'thigh', .12)                                                   # le genou
    # le mollet
    add(rc(mix(k, a, .04, (-.06, 0, 0)), mix(k, a, .60, (-.04, 0, 0)), .285, .190, (lat, .84)), 'shank', .14); add(rc(mix(k, a, .10, (-.18, .03, -.02)), mix(k, a, .55, (-.13, .01, -.02)), .190, .120), 'shank', .10); add(rc(mix(k, a, .4), a, .165, .130), 'shank', .12)
    add(rc(mix(k, a, .55, (-.075, 0, .0)), a + A([-.110, 0, .02]), .055, .062), 'shank', .06)                          # le tendon
    add(ell(a + A([-.01, 0, 0]), (.160, .148, .160)), 'shank', .09)
    # le pied
    add(rc(a, m + A([-.02, 0, .03]), .138, .142, (lat, 1.10)), 'meta', .08); add(rc(mix(a, m, .15, (.070, 0, .04)), mix(a, m, .95, (.06, 0, .06)), .052, .062), 'meta', .06); add(rc(mix(a, m, .1, (-.075, 0, -.06)), m + A([-.12, 0, -.03]), .062, .085), 'meta', .07)
    add(ell(m + A([.0, 0, -.06]), (.225, .225, .150)), 'toes', .11)
    for i, T in enumerate(TOES):
        pts, rad = T; add(chain(pts, rad), f'toe{i}', .045)
        for j in range(1, len(pts) - 1): add(ell(A(pts[j]) + A([0, 0, -.022]), (rad[j] * 1.15, rad[j] * 1.10, rad[j] * .92)), f'toe{i}', .03); add(ell(A(pts[j]) + A([0, 0, .035]), (rad[j] * .75, rad[j] * .8, rad[j] * .72)), f'toe{i}', .03)
    p, r = HALLUX; add(chain(p, r), 'meta', .04)
    # le bras
    s, e, w = SHO, ELB, WRI; add(ell(s + A([-.02, -.05, .02]), (.24, .13, .27)), 'chest', .18); add(rc(s, e, .145, .092), 'uparm', .09); add(rc(s + A([.05, .01, 0]), e + A([.02, 0, .05]), .06, .045), 'uparm', .05); add(rc(e, w, .090, .058), 'forearm', .05)
    for p, r in FING: add(chain(p, r), 'hand', .03)
    return L

def torso():
    L = []; add = lambda f, bone, k=.2, op='+': L.append((f, bone, k, op))
    add(rc((1.75, .52, 3.15), (2.35, .50, 2.72), .24, .17, ((0, 1, 0), .55)), 'chest', .20)                              # l'omoplate
    add(rc((2.30, .20, 3.92), (3.05, .17, 4.36), .20, .15), 'neck1', .22); add(rc((2.45, .36, 3.45), (3.25, .33, 4.02), .22, .16), 'neck2', .20)   # les muscles du cou
    add(rc((2.55, .06, 2.92), (3.45, .10, 3.80), .20, .16), 'neck2', .22)                                                # la gorge
    add(rc((-.35, .28, 3.05), (-3.6, .09, 2.93), .37, .12), 'tail1', .30)                                                # le grand muscle de la queue
    add(ell((1.45, .40, 2.78), (.95, .42, .60)), 'spine2', .30)                                                          # les côtes
    for i in range(5): x = 1.12 + .235 * i; add(rc((x + .13, .735 - .03 * abs(i - 2), 3.20 - .02 * i), (x - .10, .74 - .05 * abs(i - 2), 2.60 + .02 * i), .030, .022), 'spine2', .16)
    add(ell((1.35, 0, 2.36), (1.15, .40, .26)), 'spine2', .25)                                                           # le ventre
    return L

PR = [(body, None, .2, '+')] + torso() + limbs() + head()

def wrinkle(P, d):
    """les plis de la peau : le cou, l'aine, la gorge, les articulations"""
    m = np.abs(d) < .10; Q = P[m]; u, n, _ = spine_uv(Q); y = np.abs(Q[:, 1]); o = np.zeros(len(Q))
    wob = .06 * np.sin(Q[:, 2] * 5.1 + 1.3) + .05 * np.sin(y * 9 + Q[:, 2] * 3.7) + .03 * np.sin(Q[:, 2] * 13 + y * 11)
    irr = .55 + .45 * np.sin(Q[:, 0] * 3.3 + 2.1 * np.sin(Q[:, 2] * 2.9 + y * 4)) * np.sin(Q[:, 2] * 4.1 + 1.9 * np.sin(y * 5.3 + Q[:, 0] * 2.2))
    def folds(c, w, f, amp, sel=1): g = np.exp(-((u - c) / w) ** 2); s = .5 + .5 * np.sin((u + wob * 1.6) * f + 1.4 * np.sin(u * f * .37)); return -amp * g * irr * (1 - s) ** 3 * sel
    leg = np.minimum(np.linalg.norm(np.c_[Q[:, 0], y, Q[:, 2]] - HIP, axis=1) / 1.0, 1.6); torso_only = np.clip((Q[:, 2] - 2.0) / .4, 0, 1)
    uh = np.interp(3.12, SX, _U); o += folds(uh, .42, 38, .020, np.clip((Q[:, 0] - 2.4) / .3, 0, 1)) * np.clip((3.66 - Q[:, 0]) / .15, 0, 1)
    o += folds(np.interp(2.5, SX, _U), .30, 24, .018, np.clip((3.4 - Q[:, 2]) / .4, 0, 1) * np.clip((Q[:, 2] - 2.4) / .2, 0, 1))
    o += folds(np.interp(-1.2, SX, _U), 1.0, 17, .008, torso_only)
    def ring(c, ax, r, f, amp): ax = A(ax, float) / np.linalg.norm(ax); q = np.c_[Q[:, 0], y, Q[:, 2]] - c; s = q @ ax; g = np.exp(-(np.linalg.norm(q, axis=1) / r) ** 2); return -amp * g * (.5 + .5 * np.sin((s + wob * .25) * f)) ** 3
    o += ring(KNEE + A([.05, 0, .05]), ANK - KNEE, .22, 95, .010) + ring(ANK, MTP - ANK, .17, 120, .008) + ring(MTP + A([.02, 0, .04]), A([1, 0, -.6]), .17, 105, .008)
    o += ring(A([.72, .62, 2.62]), A([.7, 0, .7]), .40, 34, .016) + ring(SHO + A([.02, .05, 0]), A([.8, 0, .5]), .24, 60, .008)
    # la peau pend et bosselle un peu
    o += .010 * np.sin(Q[:, 0] * 4.7 + 2 * np.sin(Q[:, 2] * 3.1)) * np.sin(Q[:, 2] * 5.9 + 1.7 * np.sin(Q[:, 0] * 2.3)) * np.clip((Q[:, 2] - 1.2) / .6, 0, 1) * np.clip((3.4 - Q[:, 0]) / .3, 0, 1)
    d = d.copy(); d[m] -= o; return d

def field(P, detail=True, only=None):
    """distance signée ; P : points (la moitié gauche suffit, y → |y|)"""
    P = P.copy(); P[:, 1] = np.abs(P[:, 1]); lo, hi = P.min(0), P.max(0); d = np.full(len(P), 9.0)
    for f, bone, k, op in (PR if only is None else only):
        mg = k + .12
        if (f.hi + mg < lo).any() or (f.lo - mg > hi).any(): continue
        m = ((P > f.lo - mg) & (P < f.hi + mg)).all(1)
        if not m.any(): continue
        e = f(P[m]); d[m] = smin(d[m], e, k) if op == '+' else smax(d[m], -e, k)
    return wrinkle(P, d) if detail and (np.abs(d) < .1).any() else d

def mesh(V):
    lo = A([-7.3, -2 * V, -.06]); hi = A([5.75, 1.05, 5.15]); B = 16; nb = np.ceil((hi - lo) / (B * V)).astype(int); D = np.full(nb * B + 1, 1.0, np.float32); r = np.arange(B); T0 = time.time()
    G = np.stack(np.meshgrid(r, r, r, indexing='ij'), -1).reshape(-1, 3); C = np.stack(np.meshgrid(*[np.arange(n) for n in nb], indexing='ij'), -1).reshape(-1, 3); ctr = lo + (C + .5) * B * V; hd = B * V * .87
    with ThreadPoolExecutor(14) as ex:
        parts = np.array_split(np.arange(len(C)), max(1, len(C) // 1500)); dc = np.concatenate(list(ex.map(lambda i: field(ctr[i], False), parts))); act = np.nonzero(np.abs(dc) < hd * 1.5 + .06)[0]
        for i in np.nonzero(dc < -(hd * 1.5 + .06))[0]: c = C[i] * B; D[c[0]:c[0] + B, c[1]:c[1] + B, c[2]:c[2] + B] = -1
        def job(I):
            P = (lo + (C[I][:, None] * B + G[None]) * V).reshape(-1, 3); d = field(P).reshape(len(I), B, B, B)
            for q, i in enumerate(I): c = C[i] * B; D[c[0]:c[0] + B, c[1]:c[1] + B, c[2]:c[2] + B] = d[q]
        list(ex.map(job, np.array_split(act, max(1, len(act) // 12))))
    print(f'champ : {len(act)} blocs, {time.time() - T0:.1f} s', flush=True)
    j0 = 2; D[:, 0], D[:, 1] = D[:, 4], D[:, 3]; S = np.concatenate([D[:, :j0:-1], D[:, j0:]], 1); ylo = -(D.shape[1] - 1 - j0) * V   # la moitié droite en miroir
    return S, A([lo[0], ylo, lo[2]])

def weights(P, sig=.075):
    """à quel os chaque point obéit : la distance à chaque volume, puis un fondu"""
    Q = P.copy(); side = P[:, 1] < 0; Q[:, 1] = np.abs(P[:, 1]); N = len(P); E = {}
    for f, bone, k, op in PR:
        if bone is None or op == '-': continue
        d = np.full(N, 9.0); m = ((Q > f.lo - .6) & (Q < f.hi + .6)).all(1); d[m] = f(Q[m]); E[bone] = np.minimum(E.get(bone, 9.0), d)
    u, n, _ = spine_uv(Q); db = body(Q); W = np.zeros((N, len(BONES)), np.float32); ix = {b: i for i, b in enumerate(BONES)}; tot = np.zeros(N)
    torso_like = {'pelvis', 'spine2', 'chest', 'neck1', 'neck2', 'tail1'}
    dt = np.minimum(db, np.min([E.pop(b) for b in list(E) if b in torso_like], 0)); lim = {b: v for b, v in E.items()}
    allm = np.minimum(dt, np.min(list(lim.values()), 0)); wt = np.exp(-np.maximum(dt - allm, 0) / .11)
    # la chaîne du dos : fondu linéaire entre deux os voisins
    c = np.interp([b[1] for b in SPB], SX, _U); order = np.argsort(c); c = c[order]; nm = [SPB[i][0] for i in order]; j = np.clip(np.searchsorted(c, u) - 1, 0, len(c) - 2); q = np.clip((u - c[j]) / (c[j + 1] - c[j]), 0, 1); q = q * q * (3 - 2 * q)
    for a in range(len(nm)): W[:, ix[nm[a]]] += wt * ((j == a) * (1 - q) + (j + 1 == a) * q)
    tot += wt
    for b, d in lim.items():
        s = .045 if b in ('head', 'jaw') else .03 if b in ('uparm', 'forearm', 'hand') or b.startswith('toe') else .085; w = np.exp(-np.maximum(d - allm, 0) / s)
        if b in ('thigh',): w *= 1.0
        for sd, S in ((side, '.R'), (~side, '.L')):
            nmb = b if b in ix else b + S
            if nmb in ix: W[sd, ix[nmb]] += w[sd]
        tot += w
    return W / tot[:, None]

def chair(P, W):
    """ajoute les zones molles : le ventre, la gorge, la cuisse ; elles prennent du poids aux os voisins"""
    y = np.abs(P[:, 1]); g = lambda c, r, a: a * np.exp(-(((P[:, 0] - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((P[:, 2] - c[2]) / r[2]) ** 2)); th = W[:, BONES.index('thigh.L')] + W[:, BONES.index('thigh.R')]
    b = g((1.30, 0, 2.28), (.85, .75, .50), .95) * (1 - th); q = g((2.92, 0, 3.05), (.50, .40, .42), .95); f = g((.18, .62, 2.62), (.50, .5, .50), .9) * th; s = 1 - np.clip(b + q + f, 0, 1); L = P[:, 1] >= 0
    return np.c_[W * s[:, None], b, q, f * L, f * ~L].astype(np.float32)

def smooth_w(W, Fq, n, it):
    import scipy.sparse as sp
    e = np.concatenate([Fq[:, [0, 1]], Fq[:, [1, 2]], Fq[:, [2, 0]]]); M = sp.coo_matrix((np.ones(len(e) * 2, np.float32), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); M.data[:] = 1; M = sp.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    for _ in range(it): W = .4 * W + .6 * (M @ W)
    return W

if __name__ == '__main__':
    V = float(sys.argv[1]) if len(sys.argv) > 1 else .012; nom = sys.argv[2] if len(sys.argv) > 2 else 'rex'; T0 = time.time(); S, org = mesh(V)
    from skimage.measure import marching_cubes
    v, f, _, _ = marching_cubes(S, 0.0, spacing=(V, V, V)); v = v + org; f = f[:, ::-1].astype(np.int32); print(f'{len(v)} points, {len(f)} triangles, {time.time() - T0:.1f} s', flush=True)
    # on garde le plus gros morceau
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    nc, lab = connected_components(sp.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (len(v), len(v)))); big = np.bincount(lab).argmax(); keep = lab == big; print('morceaux', nc, 'hors du corps', (~keep).sum()); ren = np.cumsum(keep) - 1; f = ren[f[keep[f[:, 0]]]].astype(np.int32); v = v[keep]
    # recale les points sur la surface exacte, puis lisse un rien
    chunks = np.array_split(np.arange(len(v)), 40); srt = np.argsort(v[:, 0], kind='stable'); inv = np.argsort(srt); v = v[srt]; f = inv[f].astype(np.int32)
    with ThreadPoolExecutor(14) as ex: W = np.concatenate(list(ex.map(lambda i: weights(v[i]), chunks)))
    W = smooth_w(W, f, len(v), max(4, int(10 * .012 / V))); W[W < .004] = 0; W /= W.sum(1, keepdims=True); W = chair(v, W)
    u, n, _ = spine_uv(v); H = (v - HO) @ HR / HS; J = (v - JO) @ (HR @ rotY(JOPEN)) / HS; x = lambda K, i: [r[i] for r in K]
    # l'intérieur de la bouche : ce qui est à la fois sous le palais, au-dessus de la mâchoire et entre les dents
    wu, wj = np.interp(H[:, 0], x(UP, 0), x(UP, 3)), np.interp(J[:, 0], x(JAW, 0), x(JAW, 3)); bu, tj = np.interp(H[:, 0], x(UP, 0), x(UP, 2)), np.interp(J[:, 0], x(JAW, 0), x(JAW, 1))
    ins = lambda a, b, y: np.clip((b - y) / (b - a), 0, 1); ay = np.abs(v[:, 1]) / HS; mou = ((J[:, 0] < 1.235) & (H[:, 0] > -.45) & (H[:, 0] < 1.42) & (H[:, 2] < bu + .085) & (J[:, 2] > tj - .10)) * np.maximum(ins(.0, .022, ay - np.where(H[:, 0] < .27, .185, np.minimum(wu, np.maximum(wj, .02)) - .052)), 0)
    os.makedirs('sortie/rex', exist_ok=True); hu, hd = np.interp(u, _U, SH), np.interp(u, _U, SD); dors = np.clip(np.where(n > 0, n / hu, n / hd), -1.2, 1.2); ln = W[:, [BONES.index(b + s) for b in ('thigh', 'shank', 'meta', 'toes', 'toe0', 'toe1', 'toe2', 'uparm', 'forearm', 'hand') for s in ('.L', '.R')]].sum(1); dors = dors * (1 - ln) + ln * np.clip((v[:, 2] - .9) / 2.2 + (np.abs(v[:, 1]) - .42) * 1.6, -.2, .75)
    tete = np.clip(W[:, BONES.index('head')] + W[:, BONES.index('jaw')], 0, 1); g3 = lambda c, r: np.exp(-(((H[:, 0] - c[0]) / r[0]) ** 2 + ((ay - c[1]) / r[1]) ** 2 + ((H[:, 2] - c[2]) / r[2]) ** 2)); rou = np.clip(g3((.58, .20, .34), (.22, .10, .07)) + .55 * g3((.95, .05, .30), (.35, .10, .07)), 0, 1) * tete; oeil = np.clip(1.25 * np.exp(-(((H[:, 0] - .515) / .105) ** 2 + ((H[:, 2] - .235) / .085) ** 2) ** 1.5) * tete * (ay > .1), 0, 1); gorge = np.clip((.42 - H[:, 0]) / .34, 0, 1)
    np.savez(f'sortie/rex/{nom}.npz', dors=dors.astype(np.float32), tete=tete.astype(np.float32), patte=ln.astype(np.float32), rouille=rou.astype(np.float32), gorge=gorge.astype(np.float32), cerne=oeil.astype(np.float32), v=v.astype(np.float32), f=f, w=W.astype(np.float32), u=u.astype(np.float32), n=n.astype(np.float32), mouth=mou.astype(np.float32)); print(f'fini en {time.time() - T0:.1f} s', v.min(0), v.max(0))
