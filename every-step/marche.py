# L'animation du T-Rex, entièrement calculée : marche, équilibre, chair qui tremble, tête, rugissement. Rend une matrice par os, pour n'importe quel instant.
import numpy as np
from squelette import *
import plan as P
from plan import sm, clamp, lerp, key, n1, V0
A = np.array; I3 = np.eye(3); ALL = BONES + ['belly', 'throat', 'flesh.L', 'flesh.R']; IX = {b: i for i, b in enumerate(ALL)}
def rx(a): c, s = np.cos(a), np.sin(a); return A([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return A([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def M4(R=I3, p=(0, 0, 0)): m = np.eye(4); m[:3, :3] = R; m[:3, 3] = p; return m
def about(c, R, d=(0, 0, 0)): c = A(c, float); return M4(R, c - R @ c + A(d, float))
ap = lambda M, p: M[:3, :3] @ p + M[:3, 3]
# ── l'avancée du corps ──
STOP0, STOP1 = 19.55, 21.0
_ts = np.arange(-4, 32, 1 / 240); _v = V0 * (1 - A([sm((t - STOP0) / (STOP1 - STOP0)) for t in _ts])); _X = np.cumsum(_v) / 240; _X -= np.interp(0, _ts, _X)
X = lambda t: float(np.interp(t, _ts, _X))
STANCE = 1.24; SWING = 2 - STANCE
CONT = [(-3.5 + k, k % 2) for k in range(25)]           # (instant du pas, pied : 0 gauche, 1 droit) ; le dernier pas à 20,5 s
CONT = [c for c in CONT if c[0] <= P.LASTSTEP + 1e-6]
TRK = .30
def footpos(tc, side):
    s = 1 if side == 0 else -1; o = .10 if tc < 19 else (.32 if tc < 20 else -.12); w = TRK if tc < 19 else .42; return A([X(tc + STANCE / 2) + MTP[0] + o, s * w, MTP[2]])
def foot(side, t):
    """la base des doigts, l'angle du pied, l'angle des doigts, l'écartement"""
    L = [c for c, s in CONT if s == side]; past = [c for c in L if c <= t]; tc = past[-1]; fut = [c for c in L if c > t]; p0 = footpos(tc, side); u = (t - tc)
    if not fut or u < STANCE:
        if fut: q = clamp(u / STANCE); th = lerp(.72, .10, sm(q / .55)) if q < .55 else lerp(.10, -.46, sm((q - .55) / .45)); b = .62 * sm((q - .62) / .38) ** 1.4
        else: q = clamp(u / .9); th = lerp(.72, .48, sm(q)); b = 0
        sl = np.exp(-u * 14) * .16; return p0 + A([-.10 * np.sin(b) * 0, 0, .40 * np.sin(b)]), th, b - sl * (1 - np.exp(-u * 60)) * 0, 1 - .25 * sm(b / .5), u
    q = clamp((u - STANCE) / (fut[0] - tc - STANCE)); p1 = footpos(fut[0], side); e = sm(q * .97 + .03 * q); lift = .62 * np.sin(np.pi * clamp(q) ** .80) ** 1.25 + .40 * np.sin(.62) * (1 - sm(q / .35)); p = p0 + (p1 - p0) * e; p[2] = MTP[2] + lift
    th = float(_TH(q)); b = float(_B(q)); return p, th, b, .72 - .55 * np.sin(np.pi * q) + .28 * sm((q - .8) / .2), -1
_TH = key([[0, -.46], [.22, -.92], [.45, -.55], [.72, .42], [.90, .80], [1, .72]]); _B = key([[0, .62], [.25, 1.05], [.5, .80], [.78, .05], [.92, -.22], [1, -.02]])
def frame(d, pole): d = d / np.linalg.norm(d); n = np.cross(d, pole); n /= np.linalg.norm(n); return np.c_[d, n, np.cross(d, n)]
def hits(t, w, d, amp=1.0, delay=0.0):
    """la chair rebondit après chaque pas : une oscillation amortie"""
    s = 0.0
    for tc, _ in CONT:
        u = t - tc - delay
        if 0 < u < 1.6: s += np.exp(-d * u) * np.sin(w * u)
    return amp * s
# ── les courbes de la fin ──
JAWK = key([[0, .13], [19.5, .13], [21.6, .09], [22.25, .20], [22.46, .30], [22.80, .93], [23.3, 1.00], [24.5, .97], [25.2, .82], [25.65, .40], [25.95, .34], [26.35, .85], [26.62, 1.12], [26.95, 1.10], [28, 1.1]])
LOOK = key([[0, 0], [19.6, 0], [20.9, .85], [21.6, 1.15], [22.4, 1.05], [22.8, .92], [25.0, .95], [26.0, 1.2], [26.5, 1.42], [28, 1.42]])                              # tourne la tête vers nous
CROUCH = key([[0, 0], [20.4, 0], [21.7, .55], [22.3, -.15], [22.7, .75], [24.6, .85], [25.6, .10], [26.0, -.10], [26.55, 1.1], [27.2, 1.2], [28, 1.2]])      # le corps s'abaisse vers l'avant
REACH = key([[0, 0], [20.5, 0], [21.7, .35], [22.3, -.35], [22.72, .80], [24.8, .75], [25.7, -.25], [26.05, -.35], [26.6, 1.0], [26.95, 1.15], [28, 1.15]])         # le cou se tend
HPITCH = key([[0, 0], [20.6, 0], [21.7, .16], [22.3, .20], [22.75, -.20], [23.6, -.26], [24.8, -.16], [25.6, .10], [26.0, .12], [26.6, -.30], [28, -.30]])     # tête levée (négatif)
ROARK = key([[0, 0], [22.45, 0], [22.8, 1], [24.7, .85], [25.4, 0], [28, 0]])
def upright(v): return float(np.interp(v, [1, 2, 3, 4, 5, 6, 7, 8], [1, 1, .85, .65, .5, .32, .15, 0]))
def pose(t, up=0.0):
    """matrices monde de chaque os (dans l'ordre de ALL) à l'instant t"""
    if t >= P.END: t = t - P.DUR
    w = np.pi; ph = w * (t - .5); go = 1 - sm((t - STOP0) / 1.3)                                # ph = 0 : le pied droit ou gauche touche (k pair : gauche)
    st = lambda lag=0.: np.sin(ph - lag) * go; ct = lambda lag=0.: np.cos(ph - lag) * go
    br = np.sin(2 * np.pi * t / 3.1); still = 1 - go; rk = ROARK(t); tr = rk * (n1(t * 21) * .6 + n1(t * 34 + 9) * .4)
    cr = CROUCH(t); re = REACH(t)
    bob = (-.062 * np.cos(2 * ph - .9)) * go - .035 * go + hits(t, 13, 6, -.045)
    p = A([X(t) + .03 * np.sin(2 * ph) * go + .28 * cr + .55 * max(re, 0) * sm((t - 25.9) / .6), .075 * st(.35) , bob - .20 * max(cr, 0) + .012 * br * still])
    Rp = rz(.075 * ct(.2)) @ rotY(.015 * np.sin(2 * ph + .6) * go + .15 * cr - .50 * up) @ rx(.045 * st(.1)); H = A([-.05, 0, 3.10]); M = {}
    M['pelvis'] = M4(np.eye(3), p) @ about(H, Rp)
    # vers l'avant : torse, cou, tête
    c = {b: x for b, x in SPB}; zc = lambda x: float(np.interp(x, [s[0] for s in SPINE], [s[1] for s in SPINE])); piv = lambda a, b: A([(c[a] + c[b]) / 2, 0, zc((c[a] + c[b]) / 2)])
    look = LOOK(t); glance = .10 * np.sin(t * .9) * go + .05 * np.sin(t * 2.1 + 1) * go
    yaw = {'spine1': -.040 * ct(.2), 'spine2': -.045 * ct(.3), 'chest': -.040 * ct(.4) - .08 * look, 'neck1': .02 * ct(.5) + .15 * glance - .12 * look, 'neck2': .02 * ct(.6) + .2 * glance - .13 * look, 'neck3': .02 * ct(.7) + .25 * glance - .14 * look, 'head': .03 * ct(.8) + .4 * glance - .15 * look}
    nod = .045 * np.cos(2 * ph - 1.5) * go; hb = hits(t, 11, 5, .03, .04)
    raise_ = -.02 * br * still
    pit = {'spine1': .02 * cr + .010 * np.sin(2 * ph) * go, 'spine2': .02 * cr, 'chest': .10 * re + .16 * up, 'neck1': nod + .5 * hb + .19 * re + raise_ + .14 * up, 'neck2': nod + .5 * hb + .17 * re + raise_ + .10 * up, 'neck3': .5 * nod + .10 * re + .06 * up, 'head': -2.2 * nod - .8 * hb - .52 * re - .20 * cr + HPITCH(t) + .02 * tr + .06 * up + .03}
    rol = {'spine1': -.02 * st(.2), 'spine2': -.02 * st(.3), 'chest': -.01 * st(.4), 'neck1': 0, 'neck2': 0, 'neck3': .02 * st(.6), 'head': .03 * st(.9) + .02 * n1(t * 17 + 3) * rk + .06 * look * np.sin(t * 1.3)}
    prev = 'pelvis'
    for b in ['spine1', 'spine2', 'chest', 'neck1', 'neck2', 'neck3', 'head']:
        M[b] = M[prev] @ about(piv(prev, b) if b != 'head' else HO, rz(yaw[b]) @ rotY(pit[b]) @ rx(rol[b])); prev = b
    j = JAWK(t) + (.035 * np.sin(2 * ph - 2.2) * go) + .03 * tr + .02 * br * still * (1 - rk); M['jaw'] = M['head'] @ about(JO, HR @ rotY(j - JOPEN) @ HR.T)
    # vers l'arrière : la queue ondule, avec du retard
    prev = 'pelvis'
    for i, b in enumerate(['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7']):
        lag = .45 + .42 * i; a = (-.050 - .018 * i) * ct(lag) + (.05 * np.sin(t * 1.1 - .5 * i) + .03 * np.sin(t * 2.3 - .8 * i)) * still + .05 * rk * np.sin(t * 5 - i) * .4; b_ = -.018 * np.cos(2 * ph - .5 * i) * go + hits(t, 10, 5, .010, .05 * i) + .05 * cr * (i < 3) + up * (.02 if i < 1 else .10 if i > 2 else .03) * -1
        M[b] = M[prev] @ about(piv(b, prev), rz(-a) @ rotY(-b_)); prev = b
    # les jambes
    gz = 0.0
    for side, S, s in ((0, '.L', 1), (1, '.R', -1)):
        m = A([1, s, 1.]); h, k, an, mt = HIP * m, KNEE * m, ANK * m, MTP * m; hw = ap(M['pelvis'], h); fp, th, b, spr, u = foot(side, t); Lm = np.linalg.norm(an - mt); L1, L2 = np.linalg.norm(k - h), np.linalg.norm(an - k)
        out = .06 * s; aw = fp + Lm * A([-np.sin(th + .0), out * .3, np.cos(th)]) / np.sqrt(1 + (out * .3) ** 2); d = aw - hw; D = np.linalg.norm(d); mx = (L1 + L2) * .992
        if D > mx: aw = hw + d / D * mx; d = aw - hw; D = mx
        pole = A([1, .16 * s, .10]); ca = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D); dn = d / D; q = pole - dn * (pole @ dn); q /= np.linalg.norm(q); kw = hw + dn * L1 * ca + q * L1 * np.sqrt(max(0, 1 - ca * ca))
        rp = A([1, .16 * s, .10]); fr = lambda a, b_, pl: frame(b_ - a, pl)
        for nm, a0, b0, a1, b1 in (('thigh', h, k, hw, kw), ('shank', k, an, kw, aw), ('meta', an, mt, aw, fp)): R = fr(a1, b1, rp) @ fr(a0, b0, rp).T; M[nm + S] = M4(R, a1 - R @ a0)
        yw = -.06 * s; Rt = rz(yw) @ rotY(b); M['toes' + S] = M4(Rt, fp - Rt @ mt)
        for i, y0 in enumerate((0, s * .30, -s * .30)):
            cu = max(0, b) * .35; R = rz(-(1 - spr) * y0 * 1.0) @ rotY(cu); M[f'toe{i}{S}'] = M['toes' + S] @ about(mt + A([.05, 0, -.13]), R)
        hit = hits(t, 15, 5.5, 1.0, .02); M['flesh' + S] = M4(I3, (-.012 * hit, .010 * hit * s, -.030 * hit)) @ M['thigh' + S]
        # le petit bras
        sh, el, wr = SHO * m, ELB * m, WRI * m; sw = .10 * st(.6 + side * np.pi) + .05 * hits(t, 12, 5); g = .35 * rk + .12 * np.sin(t * 2.4 + side) * .4
        M['uparm' + S] = M['chest'] @ about(sh, rotY(-.25 * g + sw) @ rx(.25 * s * g)); M['forearm' + S] = M['uparm' + S] @ about(el, rotY(-.5 * g + .6 * sw)); M['hand' + S] = M['forearm' + S] @ about(wr, rotY(.35 * g + .5 * sw))
    hb = hits(t, 12, 4.2, 1.0, .03); M['belly'] = M4(I3, (-.02 * hb, .02 * st(1.0), -.050 * hb + .015 * br * still)) @ M['spine2']; tb = hits(t, 14, 4.5, 1.0, .06); M['throat'] = M4(I3, (.01 * tb, .02 * ct(1.5) + .012 * tr, -.035 * tb - .05 * rk * (1 + .5 * n1(t * 27)))) @ M['neck2']
    return A([M[b] for b in ALL])
mouth = lambda Ms: ap(Ms[IX['head']], HO + HS * HR @ A([.35, 0, -.22]))
# ── la caméra ──
CF = A([X(30) + 7.6, -4.55, .78])                       # la caméra de la finale, basse, presque de face
def cam(t):
    if t >= P.END: t -= P.DUR
    pos, tgt, fov = P.cam_walk(t, X(t))
    if t > P.DARK - .6:
        w = sm((t - P.DARK + .6) / 1.9); Ms = pose(t); hd = ap(Ms[IX['head']], HO + HS * HR @ A([.75, 0, .05])); drift = A([.12, -.10, .05]) * (t - 20); a = .004; 
        if t >= P.LASTSTEP: a += .05 * np.exp(-(t - P.LASTSTEP) * 5)
        a += .034 * ROARK(t) + .03 * sm((t - 26) / .5); j = lambda m: a * n1(t * 13 + m * 31)
        base = A([X(30) + 2.6, -.35, 2.85]); g = lerp(base, hd * A([.86, .86, .62]) + base * A([.14, .14, .38]) + A([0, 0, -.18]), sm((t - 20.4) / 1.3)); pf = CF + drift
        # la fin : la caméra entre dans la gueule, dans l'axe des mâchoires
        k = clamp((t - 25.98) / .92); H4 = Ms[IX['head']]; ax = H4[:3, :3] @ HR @ rotY(.42) @ A([1, 0, 0.]); m0 = ap(H4, HO + HS * HR @ A([.30, 0, -.24])); A1 = m0 + ax * 3.4; gorge = m0 - ax * .55; e = k ** 1.5; q = (1 - e) ** 2 * pf + 2 * e * (1 - e) * A1 + e * e * (m0 + ax * .05); pf = q; g = lerp(g, gorge, sm(k / .55)); fv = np.radians(key([[19, 48], [20.6, 46], [22.4, 41], [22.72, 45], [25.9, 46], [26.9, 78], [28, 78]])(t))
        pos = lerp(pos, pf, w) + A([j(5), j(6), j(7)]) * .5; tgt = lerp(tgt, g, w) + A([j(0), j(1), j(2)]); fov = lerp(fov, fv, w)
    return pos, tgt, float(fov)
if __name__ == '__main__':
    for t in (0, .5, 1, 5.5, 10.2, 19.4, 21, 22.8, 26.5): Ms = pose(t); print(t, np.round(ap(Ms[IX['head']], HO), 2), np.round(X(t), 2), [np.round(x, 2) for x in cam(t)])
