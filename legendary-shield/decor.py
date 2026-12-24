"""Place le bouclier dans la grande salle de l'épée (même décor, mêmes matières, mêmes lumières) et anime chaque version. build(L) renvoie l'exposition ; G.tick reçoit le temps ; G.move place le bouclier et le marteau (à part, pour le flou de mouvement)."""
import math
import numpy as np
import plan as P
from kit import *
import sword as SW, forge as FO, pixel as PX, scenes as SC
import bouclier as B, formes as S
setval = SC.setval
def dog():
    """Pixel, assis en bas à gauche comme dans l'épée ; il regarde le bouclier, sursaute aux coups, bondit quand l'épée se loge"""
    px = PX.Pixel(.46); q = P.CAM; w = 0.; e = .54; x, y = -e, -.72
    def tick(t):
        s = P.since(t); j = .07 * max(0, math.sin(min(1, s / .30) * math.pi)) * (s < .30); q = t - P.SWORD - .12
        if 0 < q < .84: j = .20 * abs(math.sin(q / .42 * math.pi)) * (1 if q < .42 else .6)
        k = P.ramp(t, 14., 14.4) * (1 - P.ramp(t, 20.6, 21.1)); px.pose(x, y, .25, .98, 1., .36 + .10 * math.exp(-s * 6), .08 * math.sin(t * P.TAU_ * 4 / P.DUR), (.45 + .3 * k) * math.sin(t * P.TAU_ * (44 if 0 else 45) / P.DUR), .5 * math.exp(-s * 7), 1. if s < .10 else 0., j)
    G.tick.append(tick); return px
def build(L):
    G.tick = []; G.move = []; G.fog = None; SUN = np.array([0, FO.W0, FO.WZ - 1.6]); SUN = SUN / np.linalg.norm(SUN)
    # la salle au soleil, telle que l'épée la laisse à son dernier niveau
    fogsetup((.030, .024, .032), .0088, 6., glow=(.85, .33, .085), gdir=SUN, gpow=40., mx=.90); M = FO.hall(12); FO.dais(M, 2.4); FO.add_anvil(); FO.rays((1., .58, .26), .20)
    def skyf(n, v, z): c = n.mix(n.rampf(z, .0, .5), (1.05, .42, .10), (.34, .24, .30)); c = addc(n, c, scol(n, (2.6, 1.15, .28), n.m('POWER', dotp(n, v, SUN), 60.))); return n.mix(clouds(n, v, z, 1.3, .45, .7, .0, .12), c, (1.35, .60, .18))
    sky(skyf, st=.05); sn = sun(SUN, 6.5, (1., .66, .34), .010); sn.visible_glossy = False; F = []
    for s in (-1, 1):
        F += [lamp((s * 2.5, y, .45), 260, (1., .26, .045), .5) for y in (5, 11, 17, 24, 32)] + [lamp((s * 6.6, 37, 6), 5200, (1., .30, .06), 1.5)]; F += [lamp((s * 1.2, 22.5, 1.2), 900, (1., .48, .18), .8), lamp((s * 1.0, 21.5, 9.), 900, (.26, .48, 1.), 1.)]
    G.coal = FO.coal(); fm = FO.flamem(e=1.55); ir = FO.iron('fer vasque'); cloth = mat('drap', (.012, .040, .17), .85, bump=(40., .4, 3.), Sheen_Weight=.5)
    for s in (-1, 1):
        FO.brazier((s * 1.42, 1.55, .13), 1.05, SW.gold(), ir, fm, 3 + s); F.append(lamp((s * 1.42, 1.45, 1.75), 36, (1., .40, .11), .16))
        for y in (6.8, 12.3, 17.8): FO.brazier((s * 3.75, y, 0), 1.5, M['gold'], ir, fm, y + s); F.append(lamp((s * 3.75, y - .1, 2.4), 210, (1., .40, .11), .3))
        for y in (8.1, 13.6, 19.1): FO.banner(s * 4.95, y, 10.5, 1.5, 4.6, s, cloth, M['gold'])
    # les lumières de studio de l'épée (chaude à gauche, froide à droite), tournées vers la face du bouclier : les mêmes pour les cinq versions
    A = [lamp((-1.75, -1.75, 2.75), 62, (1., .74, .46), kind='AREA', size=(.55, 2.4), look=(1.75, 1.75, -.85)), lamp((1.95, -1.35, 2.15), 40, (.35, .66, 1.), kind='AREA', size=(.45, 2.4), look=(-1.95, 1.35, -.3)), lamp((0, -3.0, 3.7), 46, (1., .86, .70), kind='AREA', size=(2.2, .5), look=(0, 3.0, -1.75)), lamp((-.5, -2.2, .75), 8, (1., .70, .42), kind='AREA', size=(1.2, .4), look=(.5, 2.0, .9))]
    for a in A: a.visible_camera = False
    fl = lamp(P.C + [.06, -.16, .05], 0, (1., .78, .48), .05); bl = [(f, f.data.energy) for f in F]; base = [a.data.energy for a in A]; mt = bpy.data.materials
    s = B.Shield(L); H = FO.add_hammer(); parts = Anim(s); G.shield = s
    def move(t): s.set(P.shield(t)); setm(H, P.hammer(t)); parts.move(t)
    G.move.append(move); eb = [FO.embers('braise', 420, (-2.8, -.7, .3), (2.8, 8., 5.), (1., .26, .03), 9., 3, (.0025, .0058))[0]]
    if L >= 4: eb.append(FO.embers('eclat', 120, (-.95, -.50, .8), (.95, .45, 3.3), (.03, .42, 1.), 9., 4, (.0015, .0040))[0])
    glow = lamp((0, -.75, P.CZ), 0., (.05, .42, 1.), .25) if L >= 4 else None; dog(); G.lueur, G.braises, G.studio = glow, eb, A  # pour projet.py
    def tick(t):
        k = 1 + .09 * math.sin(t * 17) + .06 * math.sin(t * 29 + 1); dk = P.ramp(t, P.BURST - .01, P.BURST + .22) if L == 5 else 1.; hit = P.since(t); fl.data.energy = 60 * math.exp(-hit * 11) * (hit < 3)
        for f, e in bl: f.data.energy = e * k * dk
        for a, e in zip(A, base): a.data.energy = e * max(dk, .06)
        sn.data.energy = 6.5 * dk; G.wbg.inputs[1].default_value = .05 * max(dk, .05); setval(mt['rais'], 'force', .20 * dk); [setval(mt[nm], 'temps', t) for nm in ('flamme', 'lave', 'chute')]
        for i, e in enumerate(eb): setm(e, tr(.06 * math.sin(t * .7 + i), 0, (t % 11) * (.16 + .1 * i) - .5))
        if L == 5: SC.dimmers(dk, mt)
        parts.tick(t)
        if glow: glow.data.energy = parts.light(t)
    G.tick.append(tick); return .15
def pop(u): u = P.clamp(u); return 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2  # arrive en dépassant un peu
class Anim:
    """ce qui bouge dans chaque version : pièces qui se posent, or qui coule, lettres qui s'allument, plumes qui s'ouvrent"""
    def __init__(a, s): a.s = s; a.mt = bpy.data.materials
    def pieces(a):
        """[(pièce, instant de départ, durée, vecteur de départ)] pour la version"""
        s, o = a.s, []
        if s.L == 2:
            for i, nm in enumerate(s.rim): p = s.piv[nm]; o.append((nm, 1.10 + .0625 * i, .20, np.array([p[0] * .75, -.30, p[2] * .75]), 1.25))
            o += [(nm, 2.02 + i / len(s.riv) * .94, .07, np.array([0, -.10, 0]), 2.0) for i, nm in enumerate(s.riv)]
        if s.L == 3: o += [(nm, 7.02 + .055 * k, .30, None, 0.) for nm, k in s.locks] + [('palmette', 7.35, .3, None, 0.), ('pointe', 7.45, .3, None, 0.)]
        if s.L == 4:
            for i, (g, c) in enumerate(s.gem): t0 = 8.75 + .125 * i; p = s.piv[g]; o += [(c, t0 - .06, .16, None, 0.), (g, t0, .24, np.array([p[0] * .5, -.55, .10]), 1.9)]
            o += [(nm, 9.35 + .035 * k, .28, None, 0.) for nm, k in getattr(s, 'shards', [])]
        if s.L == 5:
            o += [(nm, P.BURST + .04 + .055 * (row * 1.6 + 7 * v * .55), .42, None, 0.) for nm, sg, row, v in s.wing] + [(nm, P.BURST + .10 + .75 * u, .16, None, 0.) for nm, u in s.leaf]; o += [(nm, P.BURST + .02 + .03 * k, .3, None, 0.) for nm, k in s.locks]
        return o
    def move(a, t):
        """pose les pièces mobiles (dans le repère du bouclier) ; appelé trois fois par image pour le flou"""
        s = a.s; a.P_ = getattr(a, 'P_', None) or a.pieces()
        for nm, t0, d, v, k0 in a.P_:
            u = P.clamp((t - t0) / d)
            if v is None: s.move(nm, max(.001, pop(u)))
            else: w = P.sm(u); s.move(nm, (k0 + (1 - k0) * w) if u > 0 else .001, v * (1 - w) ** 1.5)
        if s.L == 5: q = P.clamp((t - P.SWORD0) / (P.SWORD - P.SWORD0)); s.sword.root.matrix_basis = Matrix((s.swordM(1.9 * (1 - q ** 2.4)) if t > P.SWORD0 - .02 else tr(0, 0, -50)).tolist())
    def tick(a, t):
        s, mt = a.s, a.mt; L = s.L
        if L == 2: c = P.ramp(t, 3.0, 3.45); s.key.value = c; setval(mt['chene'], 'grave', c); setval(mt['chene'], 'braise', 9. * c * math.exp(-max(0, t - 3.25) * 3.2) if t >= 3 else 0.)
        if L == 3: setval(mt['or coule'], 'coule', 1.35 * P.clamp((t - 5.5) / 1.1) - .02 if t < 6.7 else 9.)
        if L >= 4:
            on = 1. if L == 5 else P.ramp(t, 12., 12.12); setval(mt['yeux bouclier'], 'force', (2.6 + (10 * math.exp(-max(0, t - 12.) * 5) if L == 4 else 7. * (1 - P.ramp(t, P.BURST, P.BURST + .3)))) * on); pu = .85 + .30 * math.sin(t * P.TAU_ * 1.0)
            setval(s.mat, 'front', 9. if L == 5 else (P.clamp((t - 12.) / .75) * 1.25 if t >= 12 else -1.)); setval(s.mat, 'pouls', pu * (1. if t >= P.BURST or L == 4 else .8)); setval(mt['runes'], 'lettre', 99. if L == 5 else (t - P.LET0) / P.LSTEP + .6 if t >= P.LET0 else -9.); setval(mt['runes'], 'force', 1. if t >= P.BURST or L == 4 else .8)
        if L == 5: setval(mt['aura'], 'temps', t); setval(mt['aura'], 'force', P.ramp(t, P.BURST, P.BURST + .4) * (.55 + 1.6 * math.exp(-max(0, t - P.SWORD) * 3) * (t >= P.SWORD))); setval(mt['acier'], 'rune', -.05 + 1.5 * P.ramp(t, P.SWORD, P.SWORD + .8))
    def light(a, t):
        """la lueur bleue que le bouclier renvoie autour de lui"""
        if a.s.L == 4: return 1.0 * P.ramp(t, 8.8, 9.5) + 2.2 * P.ramp(t, 10., 11.8) + 6 * P.ramp(t, 12., 12.1) * (.45 + .55 * math.exp(-max(0, t - 12.) * 4))
        return 4. if t < P.BURST else 4.5 + 26 * math.exp(-max(0, t - P.SWORD) * 5) * (t >= P.SWORD)
