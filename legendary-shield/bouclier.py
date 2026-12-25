"""Le bouclier des gardiens en cinq versions : une même silhouette, un modèle et des matières refaits à chaque étape. Shield(L) construit la version L ; toutes les pièces sont attachées à root.
1 planches grossières · 2 chêne, fer et premières gravures · 3 acier damassé, or, tête ciselée · 4 gemmes, runes et veines de lumière · 5 émail, grandes ailes, l'épée légendaire dans son fourreau d'or"""
import math
import numpy as np
import plan as P
from kit import *
import sword as SW, forge as FO
import formes as S
from formes import TAU, place, ribbon, rnd, wire, contour, mir, onto, sst
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon
BLEU = (.0, .30, 1.)
def quad(F): F = np.asarray(F); return F if F.shape[1] == 4 else np.c_[F, F[:, 2]]
def merge(qs): V, F, n = [], [], 0; [(V.append(np.asarray(a)), F.append(quad(b) + k)) for (a, b, *_), k in zip(qs, np.r_[0, np.cumsum([len(q[0]) for q in qs])[:-1]])]; return np.concatenate(V), np.concatenate(F)
def drape(V, F, h=0., lift=None):
    """un ornement dessiné à plat (x, z), épais selon y, épouse le bombé"""
    V = np.asarray(V, float); return place(V[:, [0, 2]], h - V[:, 1] + (0 if lift is None else lift(V[:, 0], V[:, 2]))), F
# ── les matières propres au bouclier ── (l'or, le fer, les gemmes, le cuir et l'acier viennent de l'épée)
def masks(n): return n('SeparateXYZ', n('Attribute', attribute_name='guv').outputs['Vector']).outputs
def crude():
    """bois brut, plat et terne : une seule teinte, presque pas de relief"""
    m, n = newmat('bois brut'); a = n('Attribute', attribute_name='col').outputs['Color']; no = n('TexNoise', n('VectorMath', n('TexCoord').outputs['Object'], (9., 9., 1.6), operation='MULTIPLY'), None, 2., 2., .5).outputs[0]; c = n.mix(n.m('MULTIPLY', n.rampf(no, .35, .7), .35), a, (.075, .052, .036)); out(n, bsdf(n, c, .88), False); return m
def oak():
    """chêne huilé : veines, pores, gravures brûlées ; guv : (gravure, joint, -) ; « braise » : le trait vient d'être gravé"""
    m, n = newmat('chene'); ob = n('TexCoord').outputs['Object']; g = list(masks(n)); g[0] = n.m('MULTIPLY', g[0], SW.val(n, 'grave', 1.)); pl = n('Attribute', attribute_name='col').outputs['Color']; q = n('VectorMath', ob, pl, operation='ADD').outputs[0]
    w = n('TexNoise', n('VectorMath', q, (13., 6., 1.15), operation='MULTIPLY'), None, 1.6, 6., .62); w.inputs['Distortion'].default_value = .9; v = n.m('SINE', n.m('MULTIPLY', w.outputs[0], 46.)); fi = n('TexNoise', n('VectorMath', q, (420., 60., 7.), operation='MULTIPLY'), None, 1., 4., .6).outputs[0]
    c = n.mix(n.rampf(v, -.8, .9), (.165, .070, .026), (.300, .142, .056)); c = n.mix(n.m('MULTIPLY', n.rampf(fi, .52, .72), .6), c, (.050, .020, .009)); c = n.mix(n.m('MULTIPLY', n.rampf(w.outputs[0], .55, .75), .5), c, (.090, .034, .013)); c = n.mix(g[1], c, (.012, .006, .004)); c = n.mix(n.m('MULTIPLY', g[0], .93), c, (.014, .007, .005))
    b = n('Bump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .0014; n.set(b, 'Height', n.m('ADD', n.m('MULTIPLY', v, .35), n.m('MULTIPLY', fi, -.7))); s = bsdf(n, c, n.m('ADD', .30, n.m('MULTIPLY', fi, .28)), Coat_Weight=.25, Coat_Roughness=.25); n.set(s, 'Normal', b)
    br = SW.val(n, 'braise', 0.); n.set(s, 'Emission Color', (1., .20, .02)); n.set(s, 'Emission Strength', n.m('MULTIPLY', g[0], br)); out(n, s, False); return m
def damask(blue=0., glow=False):
    """acier damassé sombre, rinceaux dorés incrustés ; guv : (or, bande, veine de lumière)"""
    m, n = newmat('damas'); ob = n('TexCoord').outputs['Object']; g = masks(n); so = n('SeparateXYZ', ob); r = n('VectorMath', n('VectorMath', ob, (0, .2, .03), operation='ADD').outputs[0], None, operation='LENGTH').outputs['Value']
    w = n('TexNoise', n('VectorMath', ob, (3.4, 1., 3.4), operation='MULTIPLY'), None, 1.5, 3., .5).outputs[0]; wa = n.m('SINE', n.m('ADD', n.m('MULTIPLY', w, 88.), n.m('MULTIPLY', r, 60.))); da = n.rampf(wa, -.6, .6); no = n('TexNoise', ob, None, 14., 4., .55).outputs[0]
    hi, lo = np.array((.42, .46, .52)) * (1 - blue) + np.array((.07, .20, .56)) * blue, np.array((.045, .052, .066)) * (1 - blue) + np.array((.008, .030, .12)) * blue
    c = n.mix(da, tuple(lo), tuple(hi)); c = n.mix(g[1], c, tuple(np.array((.040, .043, .052)) * (1 - .4 * blue))); rg = n.m('ADD', n.m('SUBTRACT', .30, n.m('MULTIPLY', da, .10)), n.m('MULTIPLY', n.m('SUBTRACT', no, .5), .26)); au = n.mix(n.m('MULTIPLY', no, .4), (.98, .60, .19), (.78, .40, .10)); c = n.mix(g[0], c, au); rg = n.m('MAXIMUM', n.m('ADD', n.m('MULTIPLY', rg, n.m('SUBTRACT', 1., g[0])), n.m('MULTIPLY', g[0], .20)), .07)
    b = n('Bump'); b.inputs['Strength'].default_value = .30; b.inputs['Distance'].default_value = .0006; n.set(b, 'Height', n.m('ADD', n.m('MULTIPLY', da, .8), no)); s = bsdf(n, c, rg, Metallic=1.); n.set(s, 'Normal', b)
    if glow: veins(n, s, g[2], so)
    out(n, s, False); return m
def veins(n, s, mask, so, e=2.0):
    """la lumière part de la tête et court dans les gravures : « front » = distance atteinte, « pouls » = intensité"""
    f, k = SW.val(n, 'front', 9.), SW.val(n, 'pouls', 1.); d = n.m('SQRT', n.m('ADD', n.m('POWER', so.outputs[0], 2.), n.m('POWER', so.outputs[2], 2.))); on = n.m('SUBTRACT', 1., n.rampf(d, n.m('SUBTRACT', f, .05), f)); tete = n.m('MULTIPLY', on, n.rampf(d, n.m('SUBTRACT', f, .16), f)); n.set(s, 'Emission Color', n.mix(tete, (.0, .30, 1.), (.08, .55, 1.))); n.set(s, 'Emission Strength', n.m('MULTIPLY', n.m('MULTIPLY', mask, on), n.m('ADD', n.m('MULTIPLY', k, e), n.m('MULTIPLY', tete, 9.))))
def enamel():
    """émail bleu nuit translucide sur métal guilloché (les rayons sont dans la géométrie), cloisons d'or ; guv : (or, bande, veine)"""
    m, n = newmat('email'); ob = n('TexCoord').outputs['Object']; g = masks(n); so = n('SeparateXYZ', ob); no = n('TexNoise', ob, None, 5., 5., .6).outputs[0]; c = n.mix(n.rampf(no, .35, .7), (.004, .035, .24), (.010, .135, .52)); c = n.mix(g[1], c, (.010, .016, .040)); c = n.mix(g[0], c, n.mix(no, (1., .66, .24), (.90, .50, .14)))
    s = bsdf(n, c, n.mix(n.m('MAXIMUM', g[0], g[1]), (.24, .24, .24), (.30, .30, .30)), Metallic=.92, Coat_Roughness=.03); n.set(s, 'Coat Weight', n.m('SUBTRACT', 1., n.m('MAXIMUM', g[1], g[0]))); veins(n, s, g[2], so, 1.8); out(n, s, False); return m
def castgold(name='or coule', col=(.98, .60, .19)):
    """l'or de l'épée, mais qui coule le long de sa courbe : guv.x = position ; « coule » : jusqu'où il est arrivé ; le front est encore en fusion"""
    m = SW.gold(name, col); n = N(m.node_tree); o = [q for q in m.node_tree.nodes if q.type == 'OUTPUT_MATERIAL'][0]; b = [q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'][0]; u = masks(n)[0]; f = SW.val(n, 'coule', 9.); hot = n.m('MULTIPLY', n.rampf(u, n.m('SUBTRACT', f, .20), f), n.m('LESS_THAN', f, 1.25)); n.set(b, 'Emission Color', (1., .26, .03)); n.set(b, 'Emission Strength', n.m('MULTIPLY', n.m('MULTIPLY', hot, hot), 16.))
    n.set(o, 0, n('MixShader', n.m('GREATER_THAN', u, f), b, n('BsdfTransparent'))); return m
def silver(name='argent', col=(.66, .68, .72), rough=.24):
    """acier clair poli, creux noircis, reflets froids"""
    m = SW.gold(name, col, rough, .62); [setattr(q.inputs[7], 'default_value', (.014, .016, .024, 1)) for q in m.node_tree.nodes if q.type == 'MIX' and tuple(round(v, 3) for v in q.inputs[7].default_value[:3]) == (.10, .042, .012)]; return m
def runem(e=2.4):
    """les lettres : guv.x = rang ; « lettre » = nombre de lettres allumées"""
    m, n = newmat('runes'); u = masks(n)[0]; k = SW.val(n, 'lettre', 99.); f = SW.val(n, 'force', 1.); on = n.m('SUBTRACT', 1., n.rampf(u, n.m('SUBTRACT', k, .35), k)); neuf = n.m('MULTIPLY', on, n.rampf(u, n.m('SUBTRACT', k, 2.2), k)); s = bsdf(n, (.02, .05, .08), .25, Metallic=.6); n.set(s, 'Emission Color', n.mix(neuf, (.0, .30, 1.), (.12, .60, 1.))); n.set(s, 'Emission Strength', n.m('MULTIPLY', n.m('MULTIPLY', on, f), n.m('ADD', e, n.m('MULTIPLY', neuf, 12.)))); out(n, s, False); return m

def auram():
    """le feu bleu de l'épée, en couronne autour de la jante ; guv.x = distance au bord (0 à 1)"""
    m, n = newmat('aura'); t, st = SW.val(n, 'temps', 0.), SW.val(n, 'force', .6); u, k, _ = masks(n); so = n('SeparateXYZ', n('TexCoord').outputs['Object']).outputs; no = n('TexNoise', n('CombineXYZ', n.m('MULTIPLY', so[0], 6.), n.m('SUBTRACT', n.m('MULTIPLY', so[2], 2.6), n.m('MULTIPLY', t, 2.4)), n.m('ADD', k, n.m('MULTIPLY', t, .6))), None, 1.5, 5., .6); no.inputs['Distortion'].default_value = .9
    f = n.rampf(n.m('SUBTRACT', n.m('MULTIPLY', n.m('SUBTRACT', no.outputs[0], .30), 2.3), n.m('MULTIPLY', u, 1.25)), .0, .9); f = n.m('MULTIPLY', f, n.rampf(u, 1., .7)); n('OutputMaterial', n('AddShader', n('BsdfTransparent'), n('Emission', n.mix(n.rampf(f, .1, .8), (.0, .10, 1.), (.06, .50, 1.)), n.m('MULTIPLY', f, st)))); return m
def crystal():
    """éclats de saphir : translucides, facettés, une braise bleue au cœur"""
    m, n = newmat('cristal'); lw = n('LayerWeight', .4).outputs['Facing']; so = n('SeparateXYZ', n('TexCoord').outputs['Object']).outputs; r = n.m('SQRT', n.m('ADD', n.m('POWER', so[0], 2.), n.m('POWER', n.m('SUBTRACT', so[2], .03), 2.))); s = bsdf(n, (.010, .110, .55), .05, Transmission_Weight=.35, IOR=1.7, Specular_IOR_Level=.9, Coat_Weight=1., Coat_Roughness=.02); n.set(s, 'Emission Color', (.0, .30, 1.)); n.set(s, 'Emission Strength', n.m('MULTIPLY', n.m('ADD', .10, n.m('MULTIPLY', n.rampf(r, .34, .16), 1.3)), SW.val(n, 'force', 1.))); out(n, s, False); return m

# ── la plaque ── une surface très fine : chaque gravure est un vrai creux
def sheet(H, masksv, cols=None, step=1):
    x, z = S.grid(); H = H[::step, ::step]; x, z = x[::step], z[::step]; ok = S.sd()[::step, ::step] < -.010; X, Z = np.meshgrid(x, z); idx = -np.ones(ok.shape, np.int64); idx[ok] = np.arange(ok.sum()); a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]; k = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0); F = np.stack([a[k], b[k], c[k], d[k]], 1); V = place(np.c_[X[ok], Z[ok]], H[ok]); uv = np.stack([q[::step, ::step][ok] if not np.isscalar(q) else np.full(ok.sum(), q) for q in masksv], 1); return V, F, uv, None if cols is None else cols[::step, ::step][ok]
def band(d, a, b, s=.0018): return sst(-d, a - s, a + s) * (1 - sst(-d, b - s, b + s))
PL = [-.60, -.415, -.262, -.092, .092, .262, .415, .60]  # les planches de la version 2
def relief2():
    def go():
        x, z = S.grid(); X, Z = np.meshgrid(x, z); d = S.sd(); j = np.min([np.abs(X - e) for e in PL[1:-1]], 0); i = np.clip(np.searchsorted(PL, X) - 1, 0, 7); crown = -.0022 * (1 - sst(j, 0, .030)) - .0055 * (1 - sst(j, .0012, .0045)); H = crown + np.array([.0, .0014, -.0006, .0010, -.0006, .0014, .0, 0])[i] + .0022 * (S.noise((.02, .5), 3) - .5)
        zig = []; c0, c1 = contour(76), contour(122); L = S.length(c0); n = 2 * round(L / .052); u = (np.arange(n) / n * len(c0)).astype(int); q = np.where((np.arange(n) % 2 == 0)[:, None], c0[u], contour(155)[np.array([np.argmin(np.sum((contour(155) - c0[k]) ** 2, 1)) for k in u])] * .55 + c1[np.array([np.argmin(np.sum((c1 - c0[k]) ** 2, 1)) for k in u])] * .45); q = np.vstack([q, q[:1]]); zig.append((np.vstack([np.linspace(q[k], q[k + 1], 12) for k in range(n)]), np.ones(12 * n)))
        a = np.linspace(0, TAU, 300); ring = [(np.c_[.268 * np.cos(a), .02 + .315 * np.sin(a)], np.ones(300)), (np.c_[.288 * np.cos(a), .02 + .335 * np.sin(a)], np.ones(300))]; ln = [(np.vstack([contour(o), contour(o)[:1]]), np.ones(2401)) for o in (68, 155, 170)]
        E = np.maximum(S.raster(zig, .0024, 1.2, False), S.raster(ring + ln, .0016, 1.1, False)); return dict(H=H.astype(np.float16), E=E.astype(np.float16), J=(1 - sst(j, .0010, .0034)).astype(np.float16), i=i.astype(np.uint8))
    return S.cached('relief2', go)
def relief3():
    """le champ : bande en relief, rinceaux ; sert aux versions 3, 4 et 5"""
    def go():
        d = S.sd(); sc_ = S.scrolls(); body = S.raster(sc_, .0046, 1.25); core = S.raster([(c, w * .66 if len(c) > 2 else w * .70) for c, w in sc_], .0040, .9); run = S.raster([(c, np.ones(len(c))) for _, cs, _ in S.runes() for c in cs], .0046, 1.1, False)
        # fines hachures du fond de la bande et petit semis entre les volutes
        x, z = S.grid(); X, Z = np.meshgrid(x, z); r = np.random.default_rng(4); import cv2; dots = np.zeros_like(d, dtype=np.float32); ys, xs = np.nonzero((-d > .172) & (cv2.dilate(body, np.ones((13, 13))) < .05)); keep = []
        for k in r.permutation(len(ys))[:60000]:
            if all((ys[k] - a) ** 2 + (xs[k] - b) ** 2 > 81 for a, b in keep[-900:]): keep.append((ys[k], xs[k]))
            if len(keep) > 1800: break
        for a, b in keep: cv2.circle(dots, (int(b), int(a)), 1, 1., -1)
        return dict(body=body.astype(np.float16), core=core.astype(np.float16), run=run.astype(np.float16), dots=cv2.GaussianBlur(dots, (0, 0), .8).astype(np.float16))
    return S.cached('relief3', go)

# ── la version 1 ── planches grossières, tête à facettes
def lowhead():
    Pt = dict(A=(0, .060, .175), B=(0, .090, .070), C=(0, .175, -.030), D=(0, .165, -.078), E=(0, .095, -.150), F=(0, -.01, -.250), G=(.058, .050, .180), H=(.165, .020, .345), I=(.170, -.01, .100), J=(.238, -.01, -.030), K=(.135, -.01, -.190), L=(.088, .062, .058), M=(.052, .130, -.030), N=(.058, .120, -.088), O=(.145, .052, -.050), a=(0, -.01, .200), g=(.050, -.01, .215), h=(.158, -.01, .352)); T_ = 'AGL ALB GHL HIL LIO IJO BLM BMC LOM CMN CND MON OJK OKN NKE DNE EKF AaG aGg GgH gHh'.split(); V, F = [], []
    for sg in (1, -1):
        for t in T_: F.append([len(V) + k for k in range(3)]); V += [(sg * Pt[c][0], Pt[c][2], Pt[c][1]) for c in t]
    V = np.array(V, float); return place(V[:, :2] * [.95, .95] + [0, .02], V[:, 2]), np.array(F)
def planks():
    q = S.core(); o = contour(0); ix = [np.argmin(np.sum((o - p) ** 2, 1)) for p in [(0, .47), (.20, .49), (.36, .60), (.452, .72), (.50, .62), (.55, .42), (.565, .22), (.548, .0), (.49, -.21), (.38, -.43), (.22, -.63), (.0, -.797)]]; R = o[ix]; poly = np.vstack([R, (R * [-1, 1])[1:-1][::-1]]); E = [-.60, -.375, -.185, .0, .185, .375, .60]; r = np.random.default_rng(5); V, F, C = [], [], []
    def clip(pg, a, sg):
        o = []
        for k in range(len(pg)):
            p, q = pg[k], pg[(k + 1) % len(pg)]; ip, iq = (p[0] - a) * sg >= 0, (q[0] - a) * sg >= 0
            if ip: o.append(p)
            if ip != iq: u = (a - p[0]) / (q[0] - p[0]); o.append(p + (q - p) * u)
        return np.array(o)
    for k in range(6):
        pg = clip(clip(poly, E[k] + .006, 1), E[k + 1] - .006, -1); pg = pg + r.uniform(-.006, .006, pg.shape) * [.4, 1]; xm = (max(E[k], -.565) + min(E[k + 1], .565)) / 2; sl = float(S.normal(np.float64(xm), np.float64(0))[0]); y = S.surf(xm, 0.) + (pg[:, 0] - xm) * sl * 1.02 + r.uniform(-.006, .006); T = [t for t in tessellate_polygon([[Vector((a, b, 0)) for a, b in pg]])]; m = len(pg); n0 = len(V); col = np.array((.165, .125, .092)) * r.uniform(.78, 1.18)
        fr = [(a, b, c) for (a, c), b in zip(pg, y)]; bk = [(a, b + .034, c) for a, b, c in fr]; cc = np.mean(pg, 0); inn = [(a + (cc[0] - a) * .045, b - .007, c + np.sign(cc[1] - c) * .008) for a, b, c in fr]
        V += fr + bk + inn; F += [(n0 + 2 * m + a, n0 + 2 * m + b, n0 + 2 * m + c) for a, b, c in T]; F += sum([[(n0 + a, n0 + (a + 1) % m, n0 + m + (a + 1) % m), (n0 + a, n0 + m + (a + 1) % m, n0 + m + a), (n0 + a, n0 + (a + 1) % m, n0 + 2 * m + (a + 1) % m), (n0 + a, n0 + 2 * m + (a + 1) % m, n0 + 2 * m + a)] for a in range(m)], []); C += [col] * (3 * m)
    return np.array(V), np.array(F), np.array(C)

# ── pièces de métal ──
def rivet(p, r=.0105, h=.0): V, F = lathe([(.0005, r * .72), (r * .45, r * .66), (r * .82, r * .42), (r, r * .08), (r * 1.18, 0), (r * 1.18, -.003)], 18); return onto(V[:, [0, 2, 1]] * [1, -1, 1], p[0], p[1], h), F
def bezel(p, R, el=(1, 1), h=0., a=0., perles=26, k=1.):
    V = [(onto(*(q[0],), p[0], p[1], h, k, a), q[1]) for q in [SW.torus(R * 1.10, R * .15, 56, 10, 'y', (0, 0, 0), el), SW.torus(R * 1.36, R * .075, 56, 8, 'y', (0, .002, 0), el)]]
    for t in np.arange(perles) / perles * TAU: V.append((onto(ball((R * 1.24 * el[0] * math.cos(t), -.002, R * 1.24 * el[1] * math.sin(t)), R * .072, 8)[0], p[0], p[1], h, k, a), ball((0, 0, 0), 1, 8)[1]))
    return V
def crochet(p, R, el, h, a=0., n=4): return [(onto(ball((R * 1.0 * el[0] * math.cos(t), -R * .16, R * 1.0 * el[1] * math.sin(t)), (R * .17, R * .22, R * .17), 10)[0], p[0], p[1], h, 1, a), ball((0, 0, 0), 1, 10)[1]) for t in (np.arange(n) + .5) / n * TAU]
def lock(root, a, L, W, T, bend=-.35, h=.0, lift=.03, ns=70, nv=15, barbs=22):
    """une mèche de la collerette, ou une plume : même dessin que les ailes de l'épée ; elle décolle vers sa racine"""
    V, F = SW.feather(root, a, a + bend, L, W, T, ns, nv, barbs); r0 = np.array(root); return drape(V, F, h, lambda x, z: lift * np.clip(1 - np.hypot(x - r0[0], z - r0[1]) / L, 0, 1) ** 1.3)
HZ, HS = .035, .92  # hauteur et échelle de la tête
def headM(h=.0): return tr(0, S.surf(0., HZ) + .012 - h, HZ) @ sc(HS)
def on(V, M): return np.asarray(V) @ M[:3, :3].T + M[:3, 3]
MANE = [(math.radians(d), l) for d, l in ((38, .72), (18, .86), (-2, .95), (-22, 1.), (-42, 1.), (-61, 1.02), (-78, 1.06))]
def mane(L0, W, T, k0, h, lift, R=(.128, .122), z0=-.012, half=False):
    """une rangée de mèches autour des joues, de la tempe au poitrail ; [(côté, rang, racine, maillage)]"""
    o = []
    for k, (a, l) in enumerate(MANE):
        if half and k < len(MANE) - 1: a = (a + MANE[k + 1][0]) / 2; l = (l + MANE[k + 1][1]) / 2
        elif half: a = -math.pi / 2; l = 1.08
        rt = (R[0] * math.cos(a) * 1.05, HZ + z0 + R[1] * math.sin(a) * 1.15); b = -.38 * math.cos(a) - .05; V, F = lock(rt, a + .18 * math.cos(a), L0 * l, W, T, b, h - .0012 * (k % 2), lift)
        if abs(a + math.pi / 2) < 1e-6: V, F = lock((0, rt[1]), a, L0 * l, W, T, 0., h + .004, lift); o.append((0, k, (0, rt[1]), (V, F))); continue
        o.append((1, k, rt, (V, F))); o.append((-1, k, (-rt[0], rt[1]), mir(V, F)))
    return o

class Shield:
    def __init__(s, L):
        s.L = L; s.root = obj('bouclier', None); s.parts = {}; s.piv = {}; s.back(); getattr(s, f'v{L}')(); s.mats = {m.name: m for m in bpy.data.materials}
    def put(s, name, qs, m, smooth=True, piv=None, uv=None, col=None):
        V, F = merge(qs) if isinstance(qs, list) else (np.asarray(qs[0]), np.asarray(qs[1])); F = F[:, :3] if F.shape[1] == 4 and (F[:, 2] == F[:, 3]).all() else F; me = mkmesh(name, V, F, m, smooth, col); o = obj(name, me); o.parent = s.root; s.parts[name] = o
        if uv is not None: SW.attr3(me, 'guv', uv)
        if piv is not None: s.piv[name] = place(np.array(piv, float), 0.) if len(piv) == 2 else np.array(piv, float)
        return o
    def move(s, name, k=1., d=(0, 0, 0), R=None):
        """échelle et déplacement d'une pièce autour de sa racine"""
        p = s.piv[name]; k = max(k, 1e-3); s.parts[name].matrix_basis = Matrix((tr(*(p + np.array(d))) @ (np.eye(4) if R is None else R) @ sc(k) @ tr(*-p)).tolist())
    def set(s, M): setm(s.root, M)
    def back(s):
        """le dos, sombre et lisse : on ne le voit que sur la tranche"""
        x, z = np.linspace(-.6, .6, 61), np.linspace(-.83, .76, 81); o = contour(22 if s.L > 1 else 45); c = np.array([0, -.05]); r = np.linspace(0, 1, 14)[:, None, None]; g = c + (o[::12][None] - c) * r; V = place(g.reshape(-1, 2), -.030); m = len(o[::12]); i, j = np.meshgrid(np.arange(13), np.arange(m), indexing='ij'); s.put('dos', (V, np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m], -1).reshape(-1, 4)), mat('dos', (.03, .02, .015), .8, False))
    # — 1 —
    def v1(s):
        m = crude(); V, F, C = planks(); s.put('planches', (V, F), m, False, col=C); t = []; cl = []
        for z, w in ((.335, .475), (-.205, .435)):
            xs = np.linspace(-w, w, 5); a = [(x, S.surf(x, z) - .012, z + dz) for x in xs for dz in (-.034, .034)]; b = [(x, S.surf(x, z) - .036, z + dz * .85) for x in xs for dz in (-.034, .034)]; V = np.array(a + b); q = []
            for k in range(4): i = 2 * k; q += [(10 + i, 12 + i, 13 + i, 11 + i), (i, 10 + i, 12 + i, 2 + i)[::-1], (1 + i, 11 + i, 13 + i, 3 + i)]
            q += [(0, 1, 11, 10), (8, 9, 19, 18)[::-1]]; t.append((V, np.array(q)))
            for x in (-w * .86, -w * .33, w * .33, w * .86): V, F = lathe([(.001, .010), (.010, .007), (.013, 0)], 6); cl.append((onto(V[:, [0, 2, 1]] * [1, -1, 1], x, z + .004 * math.sin(x * 40), .036), F))
        s.put('traverses', t, m, False, col=np.tile((.105, .078, .057), (40, 1))); V, F = lowhead(); s.put('tete', (V, F), m, False, col=np.tile((.230, .175, .125), (len(V), 1)))
        for sg in (-1, 1): V, F = lathe([(.001, .010), (.013, .007), (.016, 0)], 6); cl.append((onto(V[:, [0, 2, 1]] * [1, -1, 1], sg * .083, .083, .076), F))
        s.put('clous', cl, mat('fer terne', (.10, .10, .105), .7, False, Metallic=.6), False)
    # — 2 —
    def v2(s):
        q = relief2(); E = q['E'].astype(float); H = q['H'].astype(float); seed = np.random.default_rng(2).uniform(-9, 9, (8, 3))[q['i']]; m = oak(); V, F, uv, C = sheet(H, (E, q['J'].astype(float), 0.), seed); o = s.put('plaque', (V, F), m, uv=uv, col=C); V2 = sheet(H - .0042 * E, (0., 0., 0.))[0]; o.shape_key_add(name='lisse'); k = o.shape_key_add(name='gravure'); k.data.foreach_set('co', V2.astype(np.float32).ravel()); k.value = 1.; s.key = k
        fe = FO.iron('fer forge', (.070, .068, .072), (.52, .52, .54)); c = contour(22); N_ = 8; s.rim = []
        for i in range(N_): p = S.part(c, i / N_, (i + 1) / N_, 320); mid = p[160]; s.put(f'jante{i}', [ribbon(p, rnd(.050, -.034, .014, 6, 4.), False), ribbon(p, [(a + .0, b) for a, b in rnd(.010, .010, .0185, 4)], False)], fe, piv=tuple(mid)); s.rim.append(f'jante{i}')
        s.riv = []; n = 30; clou = SW.gold('laiton', (.80, .52, .22), .30); u = np.arange(n) / n + .5 / n; cc = contour(30)
        for i in range(n): p = cc[int(u[i] * len(cc))]; s.put(f'rivet{i}', [rivet(p, .0125, .012)], clou, piv=tuple(p)); s.riv.append(f'rivet{i}')
        V, F = S.head_mesh(0); s.put('tete', (on(V, headM()), F), FO.iron('fer tete', (.085, .083, .088), (.60, .60, .62))); st = []
        for a, b in (((.150, .028), (.546, .078)), ((.120, .255), (.392, .557)), ((.050, -.090), (.262, -.578))):  # les pattes de fer qui tiennent la tête
            p = S.resample(np.array([a, b]), 60, False); w = 1 + .5 * np.linspace(1, 0, 60) ** 2; r = ribbon(p, rnd(.034, .0, .010, 5, 4.), False, w); st += [r, mir(*r)]
        s.put('pattes', st, fe); s.put('clous pattes', [rivet((sg * x, z), .009, .009) for sg in (-1, 1) for x, z in ((.300, .047), (.405, .060), (.505, .073), (.205, .349), (.275, .427), (.345, .505), (.146, -.311), (.190, -.412), (.233, -.511))], clou)
        s.put('yeux', [(on(on(lathe([(.001, .013), (.009, .0115), (.0155, .007), (.018, 0)], 18)[0][:, [0, 2, 1]] * [1, -1, 1], tr(sg * .084, -.098, .053) @ rot('z', sg * .42)), headM()), lathe([(.001, .013), (.009, .0115), (.0155, .007), (.018, 0)], 18)[1]) for sg in (-1, 1)], clou)  # deux clous de laiton pour les yeux
    # — 3 et 4 : même charpente, matières et détails en plus —
    def frame3(s, L, field):
        g = SW.gold(); s.au = castgold(); st = silver('acier jante', (.40, .42, .46), .20); c = contour(22); tt = np.arange(2400) / 2400
        s.put('jante', [ribbon(c, rnd(.034, -.034, .017, 7, 2.4))], st); uu = np.minimum(tt, 1 - tt) * 2  # l'or part du haut et rejoint la pointe
        def ring(o, h, r, k=10): V, F = wire(contour(o), h, r, k, True); return V, F, np.repeat(uu, k)
        L_ = S.length(contour(45)); b = tt * TAU * round(L_ / .034); ropes = []
        for ph in (0, math.pi): p = contour(45) + S.nrm2(contour(45)) * (.0042 * np.cos(b + ph))[:, None]; V, F = wire(p, .010 + .0042 * np.sin(b + ph), .0046, 8, True); ropes.append((V, F, np.repeat(uu, 8)))
        fil = [ring(0, .0, .0075), ring(60, .007, .0032), ring(90, .006, .0030), ring(155, .006, .0042), ring(170, .004, .0024)]
        # la tresse à trois brins, entre la corde et la bande des lettres
        n = 7200; cb = S.resample(np.vstack([contour(76), contour(76)[:1]]), n + 1, False)[:-1]; t2 = np.arange(n) / n; u2 = np.minimum(t2, 1 - t2) * 2; bb = t2 * TAU * round(S.length(contour(76)) / .046); tr3 = []
        for ph in (0, TAU / 3, 2 * TAU / 3): p = cb + S.nrm2(cb) * (.0092 * np.sin(bb + ph))[:, None]; V, F = wire(p, .0062 + .0026 * np.sin(2 * (bb + ph)), .0027, 6, True); tr3.append((V, F, np.repeat(u2, 6)))
        for nm, qs in (('filets', ropes + fil), ('tresse', tr3)): V, F = merge([q[:2] for q in qs]); u = np.concatenate([q[2] for q in qs]); s.put(nm, (V, F), s.au, uv=np.stack([u, u * 0, u * 0], 1))
        s.face(L, g); return g
    def face(s, L, g):
        ar = silver('argent', *(((.70, .72, .76), .22) if L < 5 else ((.90, .91, .93), .25))); V, F = S.head_mesh(1); s.put('tete', (on(V, headM()), F), ar); M = headM(); V, F = ball((0, -.258, -.046), (.031, .022, .021), 28); s.put('truffe', (on(V, M), F), mat('truffe', (.012, .012, .016), .16, False, Coat_Weight=1.))
        ey = []
        for sg in (-1, 1): V, F = ball((0, 0, 0), (.030, .016, .0165), 24); Q = tr(sg * .084, -.094, .053) @ rot('z', -sg * -.42) @ rot('y', -sg * .42); ey.append((on(on(V, Q), M), F))
        s.eye = FO.glowm('yeux bouclier', (.02, .42, 1.), 0., False) if L >= 4 else mat('yeux noirs', (.02, .022, .03), .08, False, Coat_Weight=1.); s.put('yeux', ey, s.eye)
    def feathers(s, rows, g, pre='meche'):
        s.locks = getattr(s, 'locks', [])
        for r, (kw, h) in enumerate(rows):
            for sg, k, rt, q in mane(h=h, **kw): nm = f'{pre}{r}_{k}_{sg}'; s.put(nm, [q], g, piv=rt); s.locks.append((nm, k + .4 * r))
    def v3(s, glow=False):
        q = relief3(); d = S.sd(); body = q['body'].astype(float); bd = band(d, .090, .155); fld = sst(-d, .168, .174); H = .0030 * bd - .0035 * fld + .0052 * body * fld + (0. if glow else .0012) * q['dots'].astype(float) * fld - .0010 * band(d, .094, .097) - .0010 * band(d, .148, .151); core = q['core'].astype(float) * fld
        if glow: H = H - .0048 * core
        run = q['run'].astype(float); H = H - (.0030 * run if glow else 0.); gold_ = np.clip(body * 1.5 - .25, 0, 1) * fld; gold_ = np.maximum(gold_, (0. if glow else .6) * np.clip(q['dots'].astype(float) * 1.6 - .5, 0, 1) * fld); s.mat = damask(1. if glow else 0., glow); V, F, uv, _ = sheet(H, (gold_ * (1 - (np.clip(core * 1.6 - .2, 0, 1) if glow else 0.)), bd, np.clip(core * 1.6 - .2, 0, 1) if glow else 0.)); s.put('plaque', (V, F), s.mat, uv=uv); g = s.frame3(4 if glow else 3, None)
        if not glow:  # la bande porte des losanges d'or en attendant les lettres
            c = contour(122); n = 34; ls = []
            for k in range(n): p = c[int((k + .5) / n * 2400)]; t = c[(int((k + .5) / n * 2400) + 3) % 2400] - p; a = math.atan2(t[1], t[0]); V = np.array([(-.022, 0, 0), (0, 0, -.013), (.022, 0, 0), (0, 0, .013), (0, -.0065, 0)], float); ls.append((onto(V, p[0], p[1], .0032, 1, a), np.array([(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]))); e = c[int((k + 1) / n * 2400) % 2400]; b = ball((0, -.001, 0), .0058, 12); ls.append((onto(b[0], e[0], e[1], .0032), b[1]))
            s.put('losanges', ls, g, False)
        s.feathers([(dict(L0=.150, W=.0235, T=.0085, k0=0, lift=.030), .012), (dict(L0=.105, W=.0215, T=.0085, k0=0, lift=.036, R=(.118, .112), half=True), .024)], g); s.crest3(g); return g
    def crest3(s, g, bas=True):
        """au milieu du haut : une palmette ; à la pointe : une feuille"""
        q = [lock((0, .318), math.pi / 2 + a, .115 * (1 - .22 * abs(a)), .017, .006, -.5 * a, .010, .008, 50, 13, 12) for a in (-1.15, -.75, -.36, 0, .36, .75, 1.15)]; s.put('palmette', q, g, piv=(0, .318))
        if not bas: return
        q = [lock((0, -.545), -math.pi / 2 + a, .110 * (1 - .25 * abs(a)), .015, .006, -.4 * a, .008, .006, 50, 13, 12) for a in (-.8, -.4, 0, .4, .8)]; s.put('pointe', q, g, piv=(0, -.545))
    GEMS = [((0, .205), .0235, (1, 1.25), .098), ((0, -.655), .034, (1, 1.2), .006), ((.425, .545), .027, (.85, 1.35), .004), ((-.425, .545), .027, (.85, 1.35), .004), ((.522, .330), .0135, (1, 1), .012), ((-.522, .330), .0135, (1, 1), .012)]
    def gems(s, g, extra=(), glow=.22, sauf=()):
        gm = SW.gemmat(glow=glow); s.gem = []
        for i, (p, R, el, h) in enumerate([q for k, q in enumerate(s.GEMS) if k not in sauf] + list(extra)):
            a = -.32 * np.sign(p[0]) if R == .027 else 0.; s.put(f'chaton{i}', bezel(p, R, el, h, a) + crochet(p, R, el, h + .002, a), g, piv=p); V, F = SW.brilliant(R, el, .55); s.put(f'gemme{i}', (onto(V, p[0], p[1], h + .002, 1, a), F), gm, False, piv=p); s.gem.append((f'gemme{i}', f'chaton{i}'))
    def letters(s, h=.0005, r=.0030):
        q, u = [], []
        for k, (ch, cs, p) in enumerate(S.runes()):
            for c in cs: c = S.resample(c, 24, False); V, F = wire(c, h, r, 6); q.append((V, F)); u.append(np.full(len(V), k + .5))
        s.run = runem(); u = np.concatenate(u); s.put('runes', q, s.run, uv=np.stack([u, 0 * u, 0 * u], 1))
    # — 4 —
    def spikes(s, L0, W, h, R=(.150, .142)):
        """une rangée d'éclats de saphir entre les mèches d'or, plus longs qu'elles"""
        m = crystal(); s.shards = []
        for sg, k, rt, _ in mane(L0, W, .009, 0, h, .012, R=R, half=True):
            a = MANE[k][0]; a = (a + MANE[k + 1][0]) / 2 if k < len(MANE) - 1 else -math.pi / 2; L = L0 * (1.08 if k < len(MANE) - 1 else 1.12); c = np.array(rt); d = np.array([sg * math.cos(a) if sg else 0., math.sin(a)]); q = np.array([-d[1], d[0]]); T = .020
            ring = [(0, 0), (.30, 1), (.62, .78), (1, 0)]; P2 = [c, c + d * L * .32 + q * W, c + d * L * .32 - q * W, c + d * L, c + d * L * .32, c + d * L * .80]; Hh = np.array([h, h - .002, h - .002, h - .002, h + T, h + T * .45]); V = place(np.array(P2), Hh); F = [(0, 4, 1), (0, 2, 4), (1, 4, 5), (4, 2, 5), (1, 5, 3), (5, 2, 3)]; nm = f'eclat_{k}_{sg}'; s.put(nm, (V, np.array(F)), m, False, piv=tuple(rt)); s.shards.append((nm, k))
    def cristaux(s, spots):
        """des cristaux percent la jante : [(point visé, longueur, rang d'apparition)], trois éclats à chaque endroit, le plus long au milieu"""
        m = bpy.data.materials['cristal']; c = contour(22); nn = S.nrm2(c)
        for j, ((x, z), L0, k) in enumerate(spots):
            for sg in ((1, -1) if x else (1,)):
                i = int(np.argmin(np.sum((c - [sg * x, z]) ** 2, 1))); n = nn[(i + np.arange(-60, 61)) % len(c)].mean(0); n /= np.linalg.norm(n); t = np.array([n[1], -n[0]]); q = []
                for a, l, w, h in ((-.50, .68, .013, -.012), (.50, .68, .013, -.012), (0, 1., .018, -.004)):
                    d = n * math.cos(a) + t * math.sin(a); e = np.array([d[1], -d[0]]); L = L0 * l; o = c[i] - n * .020 + t * math.sin(a) * .030; P3, Hh = [], []
                    for u, r in ((0, .75), (.62, 1.)):
                        for b in range(6): f = TAU * (b + .5) / 6; P3.append(o + d * L * u + e * w * r * math.cos(f)); Hh.append(h + w * r * math.sin(f))
                    P3.append(o + d * L); Hh.append(h); F = [(b, (b + 1) % 6, 6 + (b + 1) % 6) for b in range(6)] + [(b, 6 + (b + 1) % 6, 6 + b) for b in range(6)] + [(6 + b, 6 + (b + 1) % 6, 12) for b in range(6)]; q.append((c[i] + (np.array(P3) - c[i]), np.array(Hh), np.array(F)))
                nm = f'cristal{j}_{sg}'; s.put(nm, [(np.array([S.place(p0, h0) for p0, h0 in zip(p, h)]), F) for p, h, F in q], m, False, piv=tuple(c[i])); s.shards.append((nm, k))
    POUSSE = [((0, -.797), .165, 0), ((.38, -.43), .120, 2), ((.49, -.21), .130, 4), ((.552, .06), .120, 6), ((.452, .72), .200, 9)]
    def v4(s): g = s.v3(True); s.gems(g, [((sg * a, b), .0125, (1, 1), .012) for sg in (1, -1) for a, b in ((.505, .060), (.410, -.290), (.215, -.565))]); s.letters(); s.spikes(.265, .020, .004); s.cristaux(s.POUSSE)
    # — 5 —
    def v5(s):
        q = relief3(); d = S.sd(); x, z = S.grid(); X, Z = np.meshgrid(x, z); r = np.hypot(X, Z - HZ); th = np.arctan2(Z - HZ, X); body = q['body'].astype(float); core = np.clip(q['core'].astype(float) * 1.6 - .2, 0, 1); bd = band(d, .090, .155); fld = sst(-d, .168, .174); gu = np.cos(th * 108 + 1.5 * np.sin(r * 46)); H = .0045 * bd - .0050 * fld + (.0075 * body - .0050 * core) * fld + .0010 * gu * fld * (1 - np.clip(body * 2, 0, 1)); run = q['run'].astype(float); H = H - .0030 * run
        go_ = np.maximum(np.clip(body * 1.5 - .25, 0, 1) * (1 - core), .0) * fld; s.mat = enamel(); V, F, uv, _ = sheet(H, (go_, bd, core * fld)); s.put('plaque', (V, F), s.mat, uv=uv); g = s.frame3(5, None)
        s.leaf = []; n = 66
        for k in range(n):  # une couronne de laurier couchée sur la jante, qui monte de la pointe vers les oreilles puis se rejoint en haut
            u = (k + .5) / n; c = contour(22); i = int(u * 2400); p = c[i]; t = c[(i + 6) % 2400] - c[i - 6]; sg = -1 if u < .5 else 1; a = math.atan2(t[1] * sg, t[0] * sg)
            for row, (da, dp) in enumerate(((.34, .010), (-.34, -.006))):
                q = p + dp * np.array([t[1], -t[0]]) / np.linalg.norm(t) * -1; V, F = lock(tuple(q), a + sg * da, .062, .0115, .0075, -sg * da * .9, .015, .005, 30, 11, 6); s.put(f'feuille{k}_{row}', [(V, F)], g, piv=tuple(q)); s.leaf.append((f'feuille{k}_{row}', 1 - abs(2 * u - 1)))
        s.feathers([(dict(L0=.185, W=.0255, T=.0090, k0=0, lift=.030), .010), (dict(L0=.150, W=.0245, T=.0090, k0=0, lift=.040, half=True), .022), (dict(L0=.105, W=.0220, T=.0090, k0=0, lift=.044, R=(.116, .110)), .034)], g)
        # les grandes ailes, derrière la tête
        s.wing = []
        for row, (n, L0, L1, W, h, a0, a1, rt) in enumerate(((8, .55, .275, .034, .020, 74, 2, (.090, .100)), (7, .36, .20, .032, .034, 70, 6, (.095, .095)), (5, .21, .14, .029, .047, 64, 12, (.100, .090)))):
            for k in range(n):
                v = k / (n - 1); a = math.radians(a0 + (a1 - a0) * v); V, F = lock((rt[0] + .035 * v, rt[1] - .055 * v), a - .10, L0 + (L1 - L0) * v ** .62, W * (1 - .15 * v), .0085, .34, h - .0016 * k + .010, .014, 90, 17, int(60 * (L0 + (L1 - L0) * v) / .5) + 8)
                for sg in (1, -1): nm = f'aile{row}_{k}_{sg}'; s.put(nm, [(V, F) if sg > 0 else mir(V, F)], g, piv=(sg * (rt[0] + .035 * v), rt[1] - .055 * v)); s.wing.append((nm, sg, row, v))
        ex = [((.0, .395), .020, (1.1, 1), .010)] + [((sg * a, b), .0095, (1, 1), .004) for sg in (1, -1) for a, b in ((.402, -.330), (.300, -.480))]; s.gems(g, ex, .30, (1,)); s.letters()
        s.spikes(.300, .021, .003, (.150, .142)); s.cristaux(s.POUSSE); am = auram(); c = contour(0)[::6]; c = S.blur(c, 6); nn = S.nrm2(c); r_ = np.linspace(-.04, .20, 9); V = place(c[:, None] + nn[:, None] * r_[None, :, None], -.045).reshape(-1, 2 + 1); k = len(c); i, j = np.meshgrid(np.arange(k), np.arange(8), indexing='ij'); F = np.stack([i * 9 + j, i * 9 + j + 1, (i + 1) % k * 9 + j + 1, (i + 1) % k * 9 + j], -1).reshape(-1, 4); o = s.put('halo', (V, F), am, uv=np.stack([np.tile(np.clip(r_, 0, 1) / .20, k), 0 * V[:, 0], 0 * V[:, 0]], 1)); o.visible_shadow = o.visible_glossy = o.visible_diffuse = False
        W = SW.Sword(12); s.sword = W; W.root.parent = s.root; s.crest3(g, False)
    def swordM(s, up=0.):
        """la place de l'épée, dans le repère du bouclier : la garde sous le menton, la lame vers la pointe"""
        return tr(0, S.surf(0., -.30) - .052, -.245 + up) @ rot('x', -.150) @ rot('y', math.pi) @ sc(.405)
