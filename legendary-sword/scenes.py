"""Assemble chaque niveau en trois dimensions (5 à 12) : décor, lumières, épée, marteau, Pixel. build(L) renvoie l'exposition ; G.tick reçoit le temps ; G.move place l'épée et le marteau (à part, pour le flou de mouvement)."""
import math
import numpy as np
from kit import *
import plan as P, sword as SW, forge as FO, pixel as PX
def setval(m, name, v): m.node_tree.nodes[name].outputs[0].default_value = v
def flash_lamp():
    """l'éclair du coup : lumière brève au point de contact"""
    l = lamp(P.C + [0, -.12, .10], 0, (1., .78, .48), .05); G.tick.append(lambda t: setattr(l.data, 'energy', 95 * math.exp(-P.since(t) * 11))); return l
def dog(L):
    px = PX.Pixel(.46)
    def spot(k):  # sa place à chaque niveau : toujours en bas à gauche de l'image, il y va d'un bond au moment du coup
        a, b = P.span(k); m = min(a + .55 * (b - a), 20.); q = P.camera(max(m, 4.2))[0]; w = .92 * math.atan2(q[0], -q[1]); e = .47 if k <= 11 else .54; return np.array([-e * math.cos(w) + .76 * math.sin(w), -e * math.sin(w) - .76 * math.cos(w), w])
    A, B = spot(max(5, L - 1)), spot(L)
    def tick(t):
        s = P.since(t); j = .10 * max(0, math.sin(min(1, s / .30) * math.pi)) * (s < .30); up = P.ramp(t, P.HITS[10] + .1, P.LET0 + .3); z = .25 if L >= 9 else 0.
        c = A + (B - A) * P.sm(s / .30) if P.level(t)[0] == L else B; px.pose(c[0], c[1], z, .95 + c[2], 1., .10 + .42 * up + .10 * math.exp(-s * 6), .10 * math.sin(t * 1.1), .5 * math.sin(t * 13), .5 * math.exp(-s * 7), 1. if s < .10 else 0., j)
    G.tick.append(tick); return px
def softboxes(e, cold=(.35, .66, 1.), top=1.):
    A = [lamp((-1.9, -1.6, 2.5), 80 * e, (1., .74, .46), kind='AREA', size=(.5, 2.6), look=(1.9, 1.6, -.6)), lamp((2.1, -1.2, 2.2), 48 * e, cold, kind='AREA', size=(.4, 2.6), look=(-2.1, 1.2, -.2)), lamp((0, -3.0, 3.6), 45 * e, (1., .86, .70), kind='AREA', size=(2.2, .5), look=(0, 3.0, -1.6)), lamp((-.6, -2.2, .55), 9 * e, (1., .70, .42), kind='AREA', size=(1.2, .4), look=(.6, 2.0, .15)), lamp((-.05, .15, 3.05), 44 * e * top, (1., .88, .74), kind='AREA', size=(1.5, .34), look=(0, 0, -1)), lamp((.55, -.35, 3.05), 22 * e * top, cold, kind='AREA', size=(1.7, .20), look=(0, 0, -1))]
    for a in A: a.visible_camera = False
    base = [a.data.energy for a in A]; return A, base
def build(L):
    G.tick = []; G.move = []; G.fog = None; flash_lamp()
    if L == 5: r = toy()
    elif L <= 8: r = small(L)
    else: r = great(L)
    dog(L); return r
def toy():
    FO.room(5); q = lambda nm, hx, r=.55, **k: mat(nm, lin(hx), r, False, **k); FO.toy_anvil(q('enc', '#59637f'), q('bil', '#8a5a34')); H = FO.toy_hammer(q('mar', '#aab4cc'), q('man', '#b97a44')); S = FO.ToySword(q('lam', '#d5deef', .35), q('gar', '#ffc93c'), q('poi', '#7a4524')); G.move.append(lambda t: (S.set(P.sword(t)), setm(H, P.hammer(t))))
    sky(lambda n, v, z: (.42, .46, .72), st=1.); sun((-.5, -.8, 1.1), 2.6, (1., .93, .82), .02); lamp((0, 2.0, 1.2), 30, (1., .5, .15), .3); return 0.
def small(L):
    FO.room(L); FO.add_anvil(L); FO.pedestal(woodblock(), FO.iron('cercle fer')); S = SW.Sword(L); H = FO.add_hammer() ; G.move.append(lambda t: (S.set(P.sword(t)), setm(H, P.hammer(t)))); sky(lambda n, v, z: (.10, .13, .22), st=.35); softboxes(.42 if L == 6 else .55)
    fl = [lamp((0, 2.35, 1.15), 85, (1., .36, .09), .35), lamp((0, 1.7, .9), 34, (1., .42, .13), .25)]; b = [f.data.energy for f in fl]
    if L >= 8:
        w = lamp((2.6, -.6, 3.0), 120, (.45, .62, 1.), kind='AREA', size=(.7, .9), look=(-2.3, 1.0, -2.0)); w.visible_camera = False
    m = bpy.data.materials['flamme']
    def tick(t):
        k = 1 + .10 * math.sin(t * 17) + .07 * math.sin(t * 29 + 1); [setattr(f.data, 'energy', e * k) for f, e in zip(fl, b)]; setval(m, 'temps', t)
        if L == 7: unfold(S, P.ramp(t, 7.0, 7.75))
        if L == 8: gem_in(S, t - 8.5)
    G.tick.append(tick); FO.embers('braise', 90, (-1.4, -.5, .7), (1.4, 2.3, 2.9), (1., .30, .04), 12., 3, (.002, .005)); return .35
def woodblock(): return FO.woodm()
def unfold(S, u):
    """les plumes d'or se déploient en éventail, l'une après l'autre"""
    for sd, s in (('D', 1), ('G', -1)):
        for k in range(5): a = P.sm(u * 1.8 - k * .16); setattr(S.parts[f'plume{sd}{k}'], 'rotation_euler', (0, s * (1 - a) * (-1.25 + .25 * k), 0)); S.parts[f'plume{sd}{k}'].scale = (max(.02, a),) * 3
        a = P.sm(u * 1.8); S.parts[f'petites{sd}'].scale = (max(.02, a),) * 3
def gem_in(S, s):
    u = P.sm(s / .5); k = 1 + 2.4 * (1 - u)
    for sg in (1, -1): o = S.parts[f'gemme{sg}']; o.location = (0, -sg * (.0185 + .5 * (1 - u) ** 2), 0); o.scale = (k,) * 3
def great(L):
    """la grande salle : 9 clair de lune, 10 runes, 11 lave et feu bleu, 12 soleil dans la rosace"""
    day, hot = L == 12, L >= 11; SUN = np.array([0, FO.W0, FO.WZ - 1.6]); SUN = SUN / np.linalg.norm(SUN)
    if day: fogsetup((.030, .024, .032), .0088, 6., glow=(.85, .33, .085), gdir=SUN, gpow=40., mx=.90)
    else: fogsetup((.012, .020, .040) if not hot else (.034, .016, .016), .0105, 5., glow=(.10, .22, .48) if not hot else (.30, .16, .20), gdir=SUN, gpow=20., mx=.90)
    M = FO.hall(L); FO.dais(M, 2.4 if L >= 10 else 0.); FO.add_anvil(); ry = FO.rays((1., .58, .26) if day else (.30, .52, 1.), .20 if day else .05); sc_ = [1.]
    def skyf(n, v, z):
        if not day: c = n.mix(n.rampf(z, .0, .5), (.16, .30, .62), (.03, .06, .16)); c = addc(n, c, scol(n, (.9, 1.2, 1.8), n.m('POWER', dotp(n, v, SUN), 120.))); return n.mix(clouds(n, v, z, 1.3, .45, .7, .0, .12), c, (.22, .34, .60))
        c = n.mix(n.rampf(z, .0, .5), (1.05, .42, .10), (.34, .24, .30)); c = addc(n, c, scol(n, (2.6, 1.15, .28), n.m('POWER', dotp(n, v, SUN), 60.))); return n.mix(clouds(n, v, z, 1.3, .45, .7, .0, .12), c, (1.35, .60, .18))
    sky(skyf, st=.05 if day else .035); sn = sun(SUN, 6.5 if day else .9, (1., .66, .34) if day else (.42, .62, 1.), .010); sn.visible_glossy = not day
    B = []
    for s in (-1, 1):
        if hot: B += [lamp((s * 2.5, y, .45), 260, (1., .26, .045), .5) for y in (5, 11, 17, 24, 32)] + [lamp((s * 6.6, 37, 6), 5200, (1., .30, .06), 1.5)]
        B += [lamp((s * 1.2, 22.5, 1.2), 900, (1., .48, .18), .8), lamp((s * 1.0, 21.5, 9.), 900, (.26, .48, 1.), 1.)]
    G.coal = FO.coal(); fm = FO.flamem(e=1.55); ir = FO.iron('fer vasque'); cloth = mat('drap', (.012, .040, .17), .85, bump=(40., .4, 3.), Sheen_Weight=.5)
    for s in (-1, 1):
        FO.brazier((s * 1.42, 1.55, .13), 1.05, SW.gold(), ir, fm, 3 + s); B.append(lamp((s * 1.42, 1.45, 1.75), 36, (1., .40, .11), .16))
        for y in (6.8, 12.3, 17.8): FO.brazier((s * 3.75, y, 0), 1.5, M['gold'], ir, fm, y + s); B.append(lamp((s * 3.75, y - .1, 2.4), 210, (1., .40, .11), .3))
        for y in (8.1, 13.6, 19.1): FO.banner(s * 4.95, y, 10.5, 1.5, 4.6, s, cloth, M['gold'])
    A, base = softboxes(.46 if day else .55, top=.02 if day else .8 if L == 9 else .38); S = SW.Sword(L); H = FO.add_hammer(); G.move.append(lambda t: (S.set(P.sword(t)), setm(H, P.hammer(t)))); bl = [(f, f.data.energy) for f in B]; mt = bpy.data.materials
    C_ = []
    if L >= 10: C_ = [lamp((0, -.30, 2.0), 5, (.05, .42, 1.), .15), lamp((0, .35, 2.1), 12, (.05, .42, 1.), .15)]
    au = None
    if hot: am = FO.auram(1.5); au = FO.aura(am); au.parent = S.root
    eb = [FO.embers('braise', 420, (-2.8, -.7, .3), (2.8, 8., 5.), (1., .26, .03), 9., 3, (.0025, .0058))[0]]
    if L >= 10: eb.append(FO.embers('eclat', 140, (-.55, -.35, 1.0), (.55, .45, 3.2), (.08, .55, 1.), 12., 4, (.0015, .0045))[0])
    def tick(t):
        Ms = P.sword(t); k = 1 + .09 * math.sin(t * 17) + .06 * math.sin(t * 29 + 1); dk = 1.
        if day: dk = P.ramp(t, P.BURST - .01, P.BURST + .22)  # l'onde apporte le noir, puis le soleil entre
        for f, e in bl: f.data.energy = e * k * dk
        for a, e in zip(A, base): a.data.energy = e * max(dk, .05)
        sn.data.energy = (6.5 if day else .9) * dk; G.wbg.inputs[1].default_value = (.05 if day else .035) * max(dk, .05); setval(mt['rais'], 'force', (.20 if day else .05) * dk); setval(mt['flamme'], 'temps', t); setval(mt['lave'], 'temps', t); setval(mt['chute'], 'temps', t)
        for i, e in enumerate(eb): setm(e, tr(.06 * math.sin(t * .7 + i), 0, (t - P.HITS[L - 2]) * (.16 + .1 * i)))
        for c, o in zip(C_, ((0, -.30, .40), (0, .35, .5))): p = Ms @ np.array([*o, 1]); setm(c, tr(*p[:3]))
        if day: G.dim = dk; dimmers(dk, mt); setval(mt['acier'], 'rune', 9. if t >= P.BURST else -9.); setval(mt['acier'], 'lettre', letters(t)); setval(mt['yeux'], 'force', 40. * (t > P.LET0)); setval(mt['cercle'], 'force', 2.4 * P.ramp(t, P.LET0, P.LET0 + .8))
        if au: setval(mt['feu bleu'], 'temps', t); setval(mt['feu bleu'], 'force', 1.5 * P.ramp(t, P.HITS[9], P.HITS[9] + .35) if L == 11 else .62 * dk)
        if L == 10: setval(mt['acier'], 'rune', -.05 + 1.4 * P.ramp(t, 12.0, 12.9))
    G.tick.append(tick); return .15
def letters(t):
    """dans le noir, hauteur au-dessus de laquelle les lettres sont allumées (la 1re est la plus proche de la pointe)"""
    if t < P.LET0: return 9.
    return .9372 - .0745 * (math.floor((t - P.LET0) / P.LSTEP) + 1) - (.0745 if (t - P.LET0) / P.LSTEP >= 4 else 0)
def dimmers(k, mt):
    for nm, e in (('lave', None), ('chute', None), ('flamme', None), ('charbon', None)):
        for nd in mt[nm].node_tree.nodes:
            if nd.type == 'EMISSION' or nd.type == 'BSDF_PRINCIPLED':
                i = nd.inputs['Strength'] if nd.type == 'EMISSION' else nd.inputs['Emission Strength']
                if i.is_linked:
                    src = i.links[0].from_node
                    if src.name != 'attenue': n = N(mt[nm].node_tree); q = n.m('MULTIPLY', i.links[0].from_socket, 1.); q.name = 'attenue'; mt[nm].node_tree.links.new(q.outputs[0], i); src = q
                    src.inputs[1].default_value = max(k, .004)
    G.fog.nodes['brume'].inputs[1].default_value = max(k, .03)
    for nd in mt['ciel'].node_tree.nodes:
        if nd.type == 'EMISSION': nd.inputs[1].default_value = max(k, .012)
