"""Place le bouclier dans la grande salle de l'épée (même décor, mêmes matières, mêmes lumières de face) et anime chaque version. build(L) renvoie l'exposition ; G.tick reçoit le temps ; G.move place le bouclier et le marteau (à part, pour le flou de mouvement)."""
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
        k = P.ramp(t, 14., 14.4) * (1 - P.ramp(t, 20.6, 21.1)); px.pose(x, y, .25, .98, 1., .36 + .10 * math.exp(-s * 6), .08 * math.sin(t * P.TAU_ * 4 / P.CYC), (.45 + .3 * k) * math.sin(t * P.TAU_ * (44 if 0 else 45) / P.CYC), .5 * math.exp(-s * 7), 1. if s < .10 else 0., j)
    G.tick.append(tick); return px
def lamps_face(k=1.):
    """les lumières de studio de l'épée (chaude à gauche, froide à droite), tournées vers la face du bouclier : les mêmes pour toutes les versions"""
    A = [lamp((-1.75, -1.75, 2.75), 62 * k, (1., .74, .46), kind='AREA', size=(.55, 2.4), look=(1.75, 1.75, -.85)), lamp((1.95, -1.35, 2.15), 40 * k, (.35, .66, 1.), kind='AREA', size=(.45, 2.4), look=(-1.95, 1.35, -.3)), lamp((0, -3.0, 3.7), 46 * k, (1., .86, .70), kind='AREA', size=(2.2, .5), look=(0, 3.0, -1.75)), lamp((-.5, -2.2, .75), 8 * k, (1., .70, .42), kind='AREA', size=(1.2, .4), look=(.5, 2.0, .9))]
    for a in A: a.visible_camera = False
    return A
def put(s, H, fl=None):
    """le bouclier, le marteau et l'éclair du coup"""
    G.shield = s; parts = Anim(s)
    def move(t): s.set(P.shield(t)); setm(H, P.hammer(t)); parts.move(t)
    G.move.append(move); fl = lamp(P.C + [.06, -.16, .05], 0, (1., .78, .48), .05); return parts, lambda t: setattr(fl.data, 'energy', 60 * math.exp(-P.since(t) * 11) * (P.since(t) < 3))
def build(L):
    """L : le niveau affiché, de 5 (3D toute simple) à 9 (légendaire)"""
    G.tick = []; G.move = []; G.fog = None; return toy() if L == 5 else hall(L)
def toy():
    """niveau 5 : la même salle en blocs, sans aucune texture"""
    q = lambda nm, hx, r=.75, **k: mat(nm, lin(hx), r, False, **k); W0, WZ, WR = FO.W0, FO.WZ, FO.WR; mur, pil, sol, enc = q('mur', '#6d5f86'), q('pilier', '#8d7da8'), q('sol', '#8a5a48'), q('enc', '#4a5274'); feu, jaune = q('feu', '#ff7a2e', emit=1.6), q('jaune', '#ffd873', emit=1.5)
    add('sol', [(np.array([[-30, -8, 0], [30, -8, 0], [30, W0, 0], [-30, W0, 0]], float), np.array([[0, 1, 2, 3]]))], sol, False); add('fond', [(np.array([[-30, W0, 0], [30, W0, 0], [30, W0, 40], [-30, W0, 40]], float), np.array([[0, 1, 2, 3]]))], mur, False)
    a = np.arange(16) / 16 * TAU + TAU / 32; add('rosace', [(np.c_[np.r_[0, WR * np.cos(a)], np.full(17, W0 - .3), np.r_[WZ, WZ + WR * np.sin(a)]], np.array([(0, 1 + k, 1 + (k + 1) % 16, 1 + (k + 1) % 16) for k in range(16)]))], jaune, False); add('croisee', [bev((0, W0 - .5, WZ), (WR, .2, .22), .02), bev((0, W0 - .56, WZ), (.22, .2, WR), .02)] + [SW.torus(WR, .42, 16, 6, 'y', (0, W0 - .4, WZ))], pil, False)
    add('piliers', [bev((s * 5., y, 8), (.72, .72, 8), .04) for s in (-1, 1) for y in (9., 14.5, 20., 36.)] + [bev((s * 5., y, 10.4), (1., 1., .25), .04) for s in (-1, 1) for y in (9., 14.5, 20.)], pil, False); add('marches', [bev((0, 38 + k * 1.6, .3 + .5 * k), (6.2, 5, .3), .03) for k in range(4)], pil, False)
    add('lave', [bev((s * 2.5, 22.6, .02), (.55, 20, .05), .01) for s in (-1, 1)] + [bev((s * 7.6, 41, 7.5), (.8, .2, 7.5), .02) for s in (-1, 1)], feu, False); add('tentures', [bev((s * 4.6, y, 8.2), (.75, .05, 2.3), .01) for s in (-1, 1) for y in (8.1, 13.6)], q('drap', '#35408f'), False); fl = []
    for s in (-1, 1):
        for x, y, k in ((1.42, 1.55, 1.05), (3.75, 6.8, 1.5), (3.75, 12.3, 1.5)): add('vasque', [bev((s * x, y, .62 * k), (.24 * k, .24 * k, .07 * k), .01), bev((s * x, y, .28 * k), (.05, .05, .28 * k), .01)], enc, False); V, F = lathe([(.001, 0), (.19 * k, .02), (.12 * k, .30 * k), (.001, .66 * k)], 5); o = obj('flamme', mkmesh('flamme', V, F, feu, False)); fl.append((o, (s * x, y, .69 * k), x + s))
        add('gardiens', [bev((s * 3.35, 28, 2.6), (1.35, 1., 2.6), .05), bev((s * 3.35, 27.6, 5.9), (.95, .9, .85), .05)] + [bev((s * 3.35 + e * .6, 27.8, 7.2), (.22, .22, .55), .04) for e in (-1, 1)], q('statue', '#7d7690'), False)
    add('estrade', [lathe([(2.02, 0), (2.02, .13), (1.80, .13), (1.80, .25), (.001, .25)], 24)], q('estrade', '#9a6a52'), False); FO.toy_anvil(enc, q('bil', '#a59cb8')); H = FO.toy_hammer(q('mar', '#b7c2d8'), q('man', '#9a6238')); s = B.Shield(1); flat = {'planches': mat('planche', (1, 1, 1), .8, False, attr=True), 'traverses': q('traverse', '#6b4a48'), 'tete': q('museau', '#d9a56c'), 'clous': q('clou', '#4a5274'), 'dos': q('dos', '#4a3038')}
    for nm, o in s.parts.items(): o.data.materials.clear(); o.data.materials.append(flat[nm])
    c = s.parts['planches'].data.attributes['col']; w = np.empty(4 * len(c.data), np.float32); c.data.foreach_get('color', w); w = w.reshape(-1, 4); v = w[:, 0] / w[:, 0].mean(); w[:, :3] = np.array(lin('#ad7747')) * (1 + (v - 1) * 1.6)[:, None]; c.data.foreach_set('color', w.ravel())
    sky(lambda n, v, z: (.40, .36, .60), st=.75); G.studio = [sun((-.55, -.85, 1.0), 2.4, (1., .90, .76), .02)]; lamp((0, 3.0, 1.0), 60, (1., .5, .15), .4); parts, flash = put(s, H); dog(); G.lueur, G.braises = None, []
    def tick(t):
        flash(t); [setm(o, tr(*p) @ sc(1, 1, 1 + .22 * math.sin(math.floor(t * 8) * 2.1 + k * 3))) for o, p, k in fl]
    G.tick.append(tick); return 0.
STATE = {  # la salle s'éveille d'étape en étape : pierre froide, feux et lune, lave et runes, soleil
    6: dict(fog=(.050, .056, .066), fd=.013, glow=(.36, .40, .46), ray=(.70, .80, 1.), rf=.030, sky=((.34, .38, .44), (.16, .18, .22), (.9, 1.0, 1.15), (.40, .44, .50)), amb=.055, sun=(1.2, (.74, .84, 1.))),
    7: dict(fog=(.012, .020, .040), fd=.0105, glow=(.10, .22, .48), ray=(.30, .52, 1.), rf=.05, sky=((.16, .30, .62), (.03, .06, .16), (.9, 1.2, 1.8), (.22, .34, .60)), amb=.035, sun=(.9, (.42, .62, 1.))),
    8: dict(fog=(.034, .016, .016), fd=.0105, glow=(.30, .16, .20), ray=(.30, .52, 1.), rf=.06, sky=((.16, .30, .62), (.03, .06, .16), (.9, 1.2, 1.8), (.22, .34, .60)), amb=.035, sun=(.9, (.42, .62, 1.))),
    9: dict(fog=(.030, .024, .032), fd=.0088, glow=(.85, .33, .085), ray=(1., .58, .26), rf=.20, sky=((1.05, .42, .10), (.34, .24, .30), (2.6, 1.15, .28), (1.35, .60, .18)), amb=.05, sun=(6.5, (1., .66, .34)))}
def hall(L):
    """la grande salle de l'épée, dans l'état du niveau : 6 pierre froide, 7 clair de lune et braseros, 8 lave et runes, 9 soleil dans la rosace"""
    Z, K, day = STATE[L], L - 4, L == 9; SUN = np.array([0, FO.W0, FO.WZ - 1.6]); SUN = SUN / np.linalg.norm(SUN)
    fogsetup(Z['fog'], Z['fd'], 6. if day else 5., glow=Z['glow'], gdir=SUN, gpow=40. if day else 20., mx=.90); M = FO.hall({6: 9, 7: 9, 8: 11, 9: 12}[L]); FO.dais(M, 2.4 if L >= 8 else 0.); FO.add_anvil(); FO.rays(Z['ray'], Z['rf']); c0, c1, c2, c3 = Z['sky']
    def skyf(n, v, z): c = n.mix(n.rampf(z, .0, .5), c0, c1); c = addc(n, c, scol(n, c2, n.m('POWER', dotp(n, v, SUN), 60. if day else 120.))); return n.mix(clouds(n, v, z, 1.3, .45, .7, .0, .12), c, c3)
    sky(skyf, st=Z['amb']); se, sc_ = Z['sun']; sn = sun(SUN, se, sc_, .010); sn.visible_glossy = not day; F = []
    for s in (-1, 1):
        if L >= 8: F += [lamp((s * 2.5, y, .45), 260, (1., .26, .045), .5) for y in (5, 11, 17, 24, 32)] + [lamp((s * 6.6, 37, 6), 5200, (1., .30, .06), 1.5)]
        F += [lamp((s * 1.2, 22.5, 1.2), 900, (1., .48, .18) if L > 6 else (.55, .66, .85), .8), lamp((s * 1.0, 21.5, 9.), 900, (.26, .48, 1.) if L > 6 else (.50, .60, .80), 1.)]
    G.coal = FO.coal(); fm = FO.flamem(e=1.55); ir = FO.iron('fer vasque'); cloth = mat('drap', (.012, .040, .17), .85, bump=(40., .4, 3.), Sheen_Weight=.5); old = list(bpy.data.objects)
    for s in (-1, 1):
        FO.brazier((s * 1.42, 1.55, .13), 1.05, SW.gold(), ir, fm, 3 + s); F.append(lamp((s * 1.42, 1.45, 1.75), 36 if L > 6 else 0, (1., .40, .11), .16))
        for y in (6.8, 12.3, 17.8): FO.brazier((s * 3.75, y, 0), 1.5, M['gold'], ir, fm, y + s); F.append(lamp((s * 3.75, y - .1, 2.4), 210 if L > 6 else 0, (1., .40, .11), .3))
        if L > 6: [FO.banner(s * 4.95, y, 10.5, 1.5, 4.6, s, cloth, M['gold']) for y in (8.1, 13.6, 19.1)]
    if L == 6: [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o not in old and o.data and hasattr(o.data, 'materials') and any(m and m.name in ('flamme',) for m in o.data.materials)]  # les vasques sont encore froides
    A = lamps_face({6: .80, 7: .85, 8: .85, 9: 1.}[L]); bl = [(f, f.data.energy) for f in F]; base = [a.data.energy for a in A]; mt = bpy.data.materials
    parts, flash = put(B.Shield(K), FO.add_hammer()); eb = [FO.embers('braise', 420, (-2.8, -.7, .3), (2.8, 8., 5.), (1., .26, .03) if L > 6 else (.75, .82, .95), 9. if L > 6 else 1.2, 3, (.0025, .0058) if L > 6 else (.0015, .0036))[0]]
    if L >= 8: eb.append(FO.embers('eclat', 120, (-.95, -.50, .8), (.95, .45, 3.3), (.03, .42, 1.), 9., 4, (.0015, .0040))[0])
    glow = lamp((0, -.75, P.CZ), 0., (.05, .42, 1.), .25) if L >= 8 else None; dog(); G.lueur, G.braises, G.studio = glow, eb, A  # pour projet.py
    def tick(t):
        k = 1 + .09 * math.sin(t * 17) + .06 * math.sin(t * 29 + 1); dk = P.ramp(t, P.BURST - .01, P.BURST + .22) if day else 1.; flash(t)
        for f, e in bl: f.data.energy = e * (k if L > 6 else 1.) * dk
        for a, e in zip(A, base): a.data.energy = e * max(dk, .06)
        sn.data.energy = se * dk; G.wbg.inputs[1].default_value = Z['amb'] * max(dk, .05); setval(mt['rais'], 'force', Z['rf'] * dk); [setval(mt[nm], 'temps', t) for nm in ('flamme', 'lave', 'chute') if nm in mt]
        for i, e in enumerate(eb): setm(e, tr(.06 * math.sin(t * .7 + i), 0, ((t + 11) % 11) * (.16 + .1 * i) * (1. if L > 6 else .3) - .5))
        if day: SC.dimmers(dk, mt)
        parts.tick(t)
        if glow: glow.data.energy = parts.light(t)
    G.tick.append(tick); return .15 if L != 6 else .25
def pop(u): u = P.clamp(u); return 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2  # arrive en dépassant un peu
class Anim:
    """ce qui bouge dans chaque version : pièces qui se posent, or qui coule, lettres qui s'allument, plumes qui s'ouvrent"""
    def __init__(a, s): a.s = s; a.mt = bpy.data.materials
    def pieces(a):
        """[(pièce, instant de départ, durée, vecteur de départ)] pour la version"""
        s, o = a.s, []
        if s.L == 2:
            for i, nm in enumerate(s.rim): p = s.piv[nm]; o.append((nm, P.RIM + .0625 * i, .20, np.array([p[0] * .75, -.30, p[2] * .75]), 1.25))
            o += [(nm, P.RIV + i / len(s.riv) * .26, .07, np.array([0, -.10, 0]), 2.0) for i, nm in enumerate(s.riv)]
        if s.L == 3: o += [(nm, P.MANE + .02 + .055 * k, .30, None, 0.) for nm, k in s.locks] + [('palmette', P.MANE + .35, .3, None, 0.), ('pointe', P.MANE + .45, .3, None, 0.)]
        if s.L == 4:
            for i, (g, c) in enumerate(s.gem): t0 = P.GEMS + .065 * i; p = s.piv[g]; o += [(c, t0 - .06, .16, None, 0.), (g, t0, .24, np.array([p[0] * .5, -.55, .10]), 1.9)]
            o += [(nm, P.SHARDS + .035 * k, .28, None, 0.) for nm, k in getattr(s, 'shards', [])]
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
        if L == 2: c = P.ramp(t, P.ENG, P.ENG + .45); s.key.value = c; setval(mt['chene'], 'grave', c); setval(mt['chene'], 'braise', 9. * c * math.exp(-max(0, t - P.ENG - .25) * 3.2) if t >= P.ENG else 0.)
        if L == 3: setval(mt['or coule'], 'coule', 1.35 * P.clamp((t - P.GOLD) / .92) - .02 if t < P.GOLD + .97 else 9.)
        if L >= 4:
            on = 1. if L == 5 else P.ramp(t, 12., 12.12); setval(mt['yeux bouclier'], 'force', (2.6 + (10 * math.exp(-max(0, t - 12.) * 5) if L == 4 else 7. * (1 - P.ramp(t, P.BURST, P.BURST + .3)))) * on); pu = .85 + .30 * math.sin(t * P.TAU_ * 1.0)
            setval(s.mat, 'front', 9. if L == 5 else (P.clamp((t - 12.) / .75) * 1.25 if t >= 12 else -1.)); setval(s.mat, 'pouls', pu * (1. if t >= P.BURST or L == 4 else .8)); setval(mt['runes'], 'lettre', 99. if L == 5 else (t - P.LET0) / P.LSTEP + .6 if t >= P.LET0 else -9.); setval(mt['runes'], 'force', 1. if t >= P.BURST or L == 4 else .8)
        if L == 5: setval(mt['aura'], 'temps', t); setval(mt['aura'], 'force', P.ramp(t, P.BURST, P.BURST + .4) * (.55 + 1.6 * math.exp(-max(0, t - P.SWORD) * 3) * (t >= P.SWORD))); setval(mt['acier'], 'rune', -.05 + 1.5 * P.ramp(t, P.SWORD, P.SWORD + .8))
    def light(a, t):
        """la lueur bleue que le bouclier renvoie autour de lui"""
        if a.s.L == 4: return 1.0 * P.ramp(t, 9.2, 9.8) + 2.2 * P.ramp(t, 10., 11.8) + 6 * P.ramp(t, 12., 12.1) * (.45 + .55 * math.exp(-max(0, t - 12.) * 4))
        return 4. if t < P.BURST else 4.5 + 26 * math.exp(-max(0, t - P.SWORD) * 5) * (t >= P.SWORD)
