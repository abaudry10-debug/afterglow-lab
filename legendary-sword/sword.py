"""L'épée légendaire, sculptée en code : lame, garde en ailes d'or, poignée de cuir, gemme, runes. Repère local : z vers la pointe, x la largeur, y l'épaisseur ; origine au centre de la garde."""
import math, os
import numpy as np
from kit import *
BL = 1.27  # longueur de la lame
FU = .40   # demi-largeur de la gouttière, en fraction de la demi-largeur de la lame
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache'); os.makedirs(CACHE, exist_ok=True)  # gravures et volumes sculptés, déjà calculés : effacer un fichier le fait recalculer (demande pillow et scikit-image)

# ── la lame ──
_z = [0, .035, .07, .10, .125, .15, .30, .50, .75, .92, 1.02, 1.10, 1.17, 1.225, 1.258, 1.27]
_w = [.040, .042, .050, .068, .086, .0745, .0665, .0655, .0725, .0745, .0700, .0585, .0415, .0220, .0070, .0004]
halfw_ = P.pchip(_z, _w)
def halfw(z): return halfw_(np.clip(z, 0, BL)) * 1.16
def blade_mesh(nz=700, nu=48):
    z = np.unique(np.r_[np.linspace(0, .2, nz // 4), np.linspace(.2, 1.0, nz // 3), np.linspace(1.0, BL, nz // 3)]); w = halfw(z)
    u = np.unique(np.r_[np.linspace(-1, -.93, 4), np.linspace(-.93, -FU - .07, nu // 3), np.linspace(-FU - .07, -FU + .05, 7), np.linspace(-FU + .05, FU - .05, nu // 3), np.linspace(FU - .05, FU + .07, 7), np.linspace(FU + .07, .93, nu // 3), np.linspace(.93, 1, 4)])
    tip = np.clip((1.06 - z) / .10, 0, 1); tip = tip * tip * (3 - 2 * tip); base = np.clip((z - .045) / .05, 0, 1)  # la gouttière commence après la garde et finit avant la pointe
    T = .0128 * (1 - .35 * z / BL) * np.minimum(1, w / .045) ** .5
    U, Z = np.meshgrid(u, z); a = np.abs(U); t_ = T[:, None]
    bev = np.where(a < FU + .05, 1., 1 - .80 * ((a - FU - .05) / (.93 - FU - .05))); bev = np.where(a > .93, .20 * (1 - (a - .93) / .07) + .012, bev)
    f = np.clip((FU + .02 - a) / .06, 0, 1); f = f * f * (3 - 2 * f); bev = bev - .34 * f * (tip * base)[:, None]
    arr = np.where(a < FU + .05, 0, 0); H = t_ * bev + arr
    nzv, nuv = U.shape; V, F, uv = [], [], []
    for s in (-1, 1):  # face avant (y < 0) puis arrière ; les runes se lisent des deux côtés
        V.append(np.stack([U * w[:, None], s * H, Z], -1).reshape(-1, 3)); uv.append(np.stack([Z / BL, .5 + .5 * U * (1 if s < 0 else -1) * w[:, None] / .1044, np.abs(U)], -1).reshape(-1, 3)); i, j = np.meshgrid(np.arange(nzv - 1), np.arange(nuv - 1), indexing='ij'); k = (i * nuv + j).ravel() + (0 if s < 0 else nzv * nuv); q = np.stack([k, k + 1, k + nuv + 1, k + nuv], 1); F.append(q if s < 0 else q[:, ::-1])
    n0 = nzv * nuv; k = np.arange(nzv - 1) * nuv; F.append(np.stack([k, k + nuv, k + nuv + n0, k + n0], 1)); k = k + nuv - 1; F.append(np.stack([k + nuv, k, k + n0, k + nuv + n0], 1))
    return np.concatenate(V), np.concatenate(F), np.concatenate(uv)

# les gravures : une texture dont l'axe horizontal suit la lame. Canal R : lettres et ornements lumineux ; canal V : filets et entrelacs creusés
LET = dict(G=[[(.95, 1.05), (.5, 1.3), (.05, .65), (.5, 0), (.95, .3), (.95, .65), (.55, .65)]], O=[[(.5, 1.3), (.95, .65), (.5, 0), (.05, .65), (.5, 1.3)], [(.5, .78), (.5, .52)]], D=[[(.15, 0), (.15, 1.3), (.92, .65), (.15, 0)]], B=[[(.18, 0), (.18, 1.3), (.85, 1.0), (.18, .68), (.9, .33), (.18, 0)]], Y=[[(.05, 1.3), (.5, .68), (.95, 1.3)], [(.5, .68), (.5, 0)]])
def engravings():
    p = f'{CACHE}/gravures.png'
    if os.path.exists(p): return p
    from PIL import Image, ImageDraw, ImageFilter
    W, H = 6000, 986; px = W / BL; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); g = Image.new('L', (W, H)); dg = ImageDraw.Draw(g); cy = H / 2
    def P_(z, x): return (z * px, cy - x * px)
    word, s, step, z0 = 'GOOD BOY', .036, .0745, .90
    for i, ch in enumerate(word):
        zc = z0 - i * step
        if ch == ' ':
            r = .013; d.polygon([P_(zc + .02 + a, b) for a, b in ((r, 0), (0, r * .7), (-r, 0), (0, -r * .7))], fill=255); continue
        for pl in LET[ch]: d.line([P_(zc + (y - .65) * s, (x - .5) * s) for x, y in pl], fill=255, width=int(.0050 * px), joint='curve'); [d.ellipse([P_(zc + (y - .65) * s, (x - .5) * s)[0] - .0025 * px, P_(zc + (y - .65) * s, (x - .5) * s)[1] - .0025 * px, P_(zc + (y - .65) * s, (x - .5) * s)[0] + .0025 * px, P_(zc + (y - .65) * s, (x - .5) * s)[1] + .0025 * px], fill=255) for x, y in pl]
    # flèche vers la pointe, filet lumineux de part et d'autre
    d.line([P_(.955, 0), P_(1.035, 0)], fill=255, width=int(.003 * px)); d.line([P_(.985, -.012), P_(1.01, 0), P_(.985, .012)], fill=255, width=int(.003 * px), joint='curve')
    # une rune en soleil à la base
    zc = .235
    for r in (.0185, .0125): d.ellipse([*P_(zc - r, r), *P_(zc + r, -r)], outline=255, width=int(.0022 * px))
    for k in range(8): a = k * math.pi / 4; d.line([P_(zc + .0125 * math.cos(a), .0125 * math.sin(a)), P_(zc + (.026 if k % 2 == 0 else .0185) * math.cos(a), (.026 if k % 2 == 0 else .0185) * math.sin(a))], fill=255, width=int(.0022 * px))
    # entrelacs le long des deux arêtes de la gouttière et rinceaux au talon
    zz = np.linspace(.17, 1.0, 5000)
    for sd in (-1, 1):
        x0 = sd * (FU + .20) * halfw(zz)
        for ph in (0, math.pi): dg.line([P_(a, b + .0042 * math.sin(a * TAU / .028 + ph)) for a, b in zip(zz, x0)], fill=255, width=int(.0013 * px), joint='curve')
        for off in (-.0075, .0075): dg.line([P_(a, b + off) for a, b in zip(zz, x0)], fill=200, width=int(.0009 * px), joint='curve')
    for sd in (-1, 1):
        for (zc, xc, r0, n_, dr) in ((.095, .030, .017, 2.1, 1), (.128, .052, .012, 1.9, -1), (.062, .018, .012, 1.8, -1), (.150, .022, .010, 1.7, 1)):
            th = np.linspace(0, TAU * n_, 160); r = r0 * (1 - th / th[-1] * .88); dg.line([P_(zc + a * math.cos(b * dr), sd * (xc + a * math.sin(b * dr))) for a, b in zip(r, th)], fill=255, width=int(.0016 * px), joint='curve')
    B = Image.merge('RGB', (im, g, im.filter(ImageFilter.GaussianBlur(.006 * px)))); B.save(p); return p

def attr3(me, name, A): me.attributes.new(name, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.asarray(A, np.float32).ravel())
def tex(n, path, vec, inter='Cubic'):
    t = n.t.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; t.interpolation = inter; t.extension = 'CLIP'; n.set(t, 0, vec); q = n('SeparateColor', t.outputs[0]); return q.outputs
def val(n, name, v): q = n('Value'); q.outputs[0].default_value = v; q.name = name; q.label = name; return q.outputs[0]
CYAN = (.10, .62, 1.0)
def steel(engraved=True, glow=0., hot=0., damas=1.):
    """acier : damas dans la gouttière, biseau meulé en travers, fil poli ; engraved : rinceaux ; glow : runes"""
    m, n = newmat('acier'); uv = n('Attribute', attribute_name='guv').outputs['Vector']; s = n('SeparateXYZ', uv); u, au = s.outputs[0], s.outputs[2]; ob = n('TexCoord').outputs['Object']; so = n('SeparateXYZ', ob); X, Z = so.outputs[0], so.outputs[2]
    ful = n.m('SUBTRACT', 1., n.rampf(au, FU - .02, FU + .04)); edge = n.rampf(au, .915, .94)
    w1 = n('TexNoise', n('VectorMath', ob, (9., 9., 5.), operation='MULTIPLY'), None, 1.6, 6., .6); wa = n.m('SINE', n.m('ADD', n.m('MULTIPLY', w1.outputs[0], 95.), n.m('MULTIPLY', n.m('ABSOLUTE', X), 260.))); da = n.m('MULTIPLY', n.rampf(wa, -.55, .55), ful)  # les veines du damas
    gr = n('TexNoise', n('CombineXYZ', n.m('MULTIPLY', X, 18.), 0., n.m('MULTIPLY', Z, 1500.)), None, 1., 3., .6).outputs[0]  # meulage en travers
    lo = n('TexNoise', n('CombineXYZ', n.m('MULTIPLY', X, 1400.), 0., n.m('MULTIPLY', Z, 9.)), None, 1., 3., .6).outputs[0]  # polissage en long, dans la gouttière
    sc_ = n('TexNoise', ob, None, 14., 9., .72).outputs[0]
    c = n.mix(n.m('MULTIPLY', da, .85 * damas), (.60, .615, .64), (.17, .185, .21)); c = n.mix(edge, c, (.86, .88, .90))
    r = n.m('ADD', n.m('ADD', .17, n.m('MULTIPLY', da, .16 * damas)), n.m('MULTIPLY', n.m('SUBTRACT', sc_, .5), .30)); r = n.m('ADD', r, n.m('MULTIPLY', n.m('SUBTRACT', gr, .5), .16)); r = n.m('MAXIMUM', n.mix(edge, r, (.10, .10, .10)), .06)
    h = n.m('ADD', n.m('MULTIPLY', n.m('MULTIPLY', gr, n.m('SUBTRACT', 1., ful)), .20), n.m('MULTIPLY', n.m('MULTIPLY', lo, ful), .16)); h = n.m('SUBTRACT', h, n.m('MULTIPLY', da, .10))
    em = None
    if engraved or glow:
        t = tex(n, engravings(), n('CombineXYZ', u, s.outputs[1], 0.)); rn, orn, halo = t[0], t[1], t[2]
        if engraved: h = n.m('SUBTRACT', h, n.m('MULTIPLY', orn, 2.2)); c = n.mix(n.m('MULTIPLY', orn, .92), c, (.95, .60, .20)); r = n.mix(orn, r, (.22, .22, .22))
        h = n.m('SUBTRACT', h, n.m('MULTIPLY', rn, 3.0))
        if glow:
            pr = val(n, 'rune', 9.); fr = n.m('SUBTRACT', 1., n.rampf(Z, n.m('SUBTRACT', pr, .03), pr)); lt = val(n, 'lettre', 99.); fr = n.m('MAXIMUM', fr, n.m('MULTIPLY', n.m('GREATER_THAN', Z, lt), n.m('LESS_THAN', Z, .94))); ed = n.m('MULTIPLY', fr, n.m('ADD', n.m('MULTIPLY', rn, glow), n.m('MULTIPLY', halo, glow * .035)))
            em = n.mix(rn, (.0, .16, 1.), (.0, .30, 1.)); c = n.mix(rn, c, (.02, .05, .08)); emi = ed
    b = n('Bump'); b.inputs['Strength'].default_value = .55; b.inputs['Distance'].default_value = .00055; n.set(b, 'Height', h)
    s_ = bsdf(n, c, r, Metallic=1., Anisotropic=.55); n.set(s_, 'Normal', b)
    if em is not None: n.set(s_, 'Emission Color', em); n.set(s_, 'Emission Strength', emi)
    out(n, s_, False); return m

# ── l'or, le cuir, la gemme ──
def gold(name='or', col=(.98, .60, .19), rough=.20, dirt=1.):
    m, n = newmat(name); ob = n('TexCoord').outputs['Object']; cav = n('AmbientOcclusion', None, .012); cav.samples = 4; no = n('TexNoise', ob, None, 60., 8., .65).outputs[0]
    d = n.m('MULTIPLY', n.m('SUBTRACT', 1., n.rampf(cav.outputs['AO'], .35, .95)), dirt, None, True); c = n.mix(d, n.mix(n.m('MULTIPLY', no, .35), col, tuple(np.array(col) * (.80, .66, .5))), (.10, .042, .012)); r = n.m('ADD', n.m('ADD', rough - .08, n.m('MULTIPLY', no, .18)), n.m('MULTIPLY', d, .35))
    b = n('Bump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .0006; n.set(b, 'Height', n('TexNoise', ob, None, 900., 4., .6).outputs[0]); s = bsdf(n, c, r, Metallic=1.); n.set(s, 'Normal', b); out(n, s, False); return m
def leather():
    m, n = newmat('cuir'); ob = n('TexCoord').outputs['Object']; v = n('TexVoronoi', ob, None, 900.); no = n('TexNoise', ob, None, 45., 7., .65).outputs[0]; uv = n('Attribute', attribute_name='guv').outputs['Vector']; e = n('SeparateXYZ', uv).outputs[0]
    c = n.mix(no, (.030, .010, .006), (.115, .038, .018)); c = n.mix(n.m('MULTIPLY', n.rampf(e, .55, 1.), .55), c, (.22, .085, .040)); b = n('Bump'); b.inputs['Strength'].default_value = .6; b.inputs['Distance'].default_value = .0009; n.set(b, 'Height', n.m('ADD', n.m('MULTIPLY', v.outputs[0], .7), no)); s = bsdf(n, c, n.m('ADD', .38, n.m('MULTIPLY', no, .25))); n.set(s, 'Normal', b); out(n, s, False); return m
def gemmat(col=(.0, .16, .80), glow=.0):
    m, n = newmat('gemme'); s = bsdf(n, col, .015, Transmission_Weight=.85, IOR=1.75, Specular_IOR_Level=.9, Coat_Weight=1., Coat_Roughness=.02); lw = n('LayerWeight', .35).outputs['Facing']; n.set(s, 'Emission Color', n.mix(lw, (.0, .40, 1.), (.0, .10, .9))); g = val(n, 'gem', glow); n.set(s, 'Emission Strength', g); out(n, s, False); return m

def feather(root, a0, a1, L, W, T, ns=110, nv=17, barbs=70):
    """une plume d'or : courbe plane (x, z), arête centrale, barbes ciselées ; symétrique avant / arrière"""
    s = np.linspace(0, 1, ns); ang = a0 + (a1 - a0) * s ** 1.3; dx, dz = np.cos(ang), np.sin(ang); x = root[0] + np.r_[0, np.cumsum((dx[1:] + dx[:-1]) / 2)] * L / (ns - 1); z = root[1] + np.r_[0, np.cumsum((dz[1:] + dz[:-1]) / 2)] * L / (ns - 1)
    w = W * (np.sin(np.pi * np.clip(s * .93 + .07, 0, 1) ** .72) ** .62) * (1 - .15 * s); w[-1] = .0004; v = np.linspace(-1, 1, nv); S, Vv = np.meshgrid(s, v, indexing='ij'); a = np.abs(Vv)
    ph = S * barbs - a * 3.2; bar = np.abs((ph % 1) - .5) * 2; notch = 1 - .10 * (np.clip((bar - .75) / .25, 0, 1)) * (a > .8)
    X = x[:, None] - dz[:, None] * w[:, None] * Vv * notch; Z = z[:, None] + dx[:, None] * w[:, None] * Vv * notch
    H = T * (1 - .55 * s[:, None]) * ((1 - a ** 2.2) * .72 + .06) + T * .55 * np.exp(-(a / .10) ** 2) * (1 - .8 * S) - T * .16 * np.clip((bar - .55) / .45, 0, 1) * np.clip(a * 5 - .6, 0, 1) * (a < .97)
    V, F = [], []; i, j = np.meshgrid(np.arange(ns - 1), np.arange(nv - 1), indexing='ij')
    for sg in (-1, 1): k = (i * nv + j).ravel() + (0 if sg < 0 else ns * nv); V.append(np.stack([X, sg * H, Z], -1).reshape(-1, 3)); q = np.stack([k, k + nv, k + nv + 1, k + 1], 1); F.append(q if sg < 0 else q[:, ::-1])
    n0 = ns * nv; k = np.arange(ns - 1) * nv; F.append(np.stack([k, k + n0, k + nv + n0, k + nv], 1)); k = k + nv - 1; F.append(np.stack([k, k + nv, k + nv + n0, k + n0], 1)); return np.concatenate(V), np.concatenate(F)
FE = [(-.30, .62, .335, .0265, .0100), (-.10, .86, .320, .0265, .0094), (.10, 1.08, .292, .0255, .0088), (.31, 1.28, .254, .0240, .0082), (.54, 1.46, .206, .0215, .0076)]
def wing():
    """les cinq grandes plumes et la rangée de petites, côté droit"""
    big = [feather((.022, -.012 + .006 * k), a, b, L, W, T, barbs=int(L * 260)) for k, (a, b, L, W, T) in enumerate(FE)]
    small = [feather((.016, -.012 + .008 * k), a - .02, b * .62, L * .50, W * .82, T * 1.55, ns=60, nv=15, barbs=int(L * 130)) for k, (a, b, L, W, T) in enumerate(FE[:4])] + [feather((.012, -.008 + .010 * k), a + .06, b * .5, L * .30, W * .66, T * 2.0, ns=50, nv=15, barbs=int(L * 80)) for k, (a, b, L, W, T) in enumerate(FE[:3])]
    return big, small
def mirror(V, F): return V * [-1, 1, 1], np.asarray(F)[:, ::-1]
def torus(R, r, n=64, k=12, ax='y', c=(0, 0, 0), el=(1, 1)):
    a = np.arange(n) / n * TAU; b = np.arange(k) / k * TAU; A, B = np.meshgrid(a, b, indexing='ij'); q = R + r * np.cos(B); V = np.stack([q * np.cos(A) * el[0], r * np.sin(B), q * np.sin(A) * el[1]], -1) if ax == 'y' else np.stack([q * np.cos(A) * el[0], q * np.sin(A) * el[1], r * np.sin(B)], -1); i, j = np.meshgrid(np.arange(n), np.arange(k), indexing='ij'); F = np.stack([i * k + j, (i + 1) % n * k + j, (i + 1) % n * k + (j + 1) % k, i * k + (j + 1) % k], -1).reshape(-1, 4); return V.reshape(-1, 3) + np.array(c), F if ax != 'y' else F[:, ::-1]
def brilliant(R, el=(1, 1), top=.55, n=8):
    """taille à facettes : table, couronne, ceinture ; bombée vers -y"""
    rings = [(.52, top), (.82, top * .72), (1., .10), (1., 0.)]; V = []; F = []
    for q, (r, h) in enumerate(rings): a = (np.arange(2 * n) + (.5 if q % 2 else 0)) / (2 * n) * TAU; V.append(np.stack([R * r * el[0] * np.cos(a), np.full(2 * n, -R * h), R * r * el[1] * np.sin(a)], 1))
    m = 2 * n
    for q in range(3):
        for i in range(m): a, b = q * m + i, q * m + (i + 1) % m; c, d = a + m, b + m; F += [(a, b, c), (b, d, c)] if q % 2 == 0 else [(a, b, d), (a, d, c)]
    V.append(np.array([[0, -R * top, 0], [0, R * .4, 0]])); c = 4 * m
    for i in range(m): F += [(c, (i + 1) % m, i), (c + 1, 3 * m + i, 3 * m + (i + 1) % m)]
    return np.concatenate(V), np.array(F)
def grip():
    """poignée : bande de cuir enroulée (bords relevés) et fil d'or torsadé dans le creux"""
    n, m = 72, 520; z = np.linspace(-.275, -.030, m); a = np.arange(n) / n * TAU; A, Z = np.meshgrid(a, z, indexing='ij'); s = (Z + .275) / .245; ph = (Z / .0235 + A / TAU) % 1; e = np.abs(ph - .5) * 2; r = (.0172 + .0030 * np.sin(np.pi * s) - .0012 * s) + .0021 * (1 - e ** 6) + .0006 * np.exp(-((e - .82) / .07) ** 2)
    V = np.stack([r * np.cos(A), r * np.sin(A) * .82, Z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(n), np.arange(m - 1), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (i + 1) % n; F = np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1); uv = np.stack([e, s, 0 * e], -1).reshape(-1, 3)
    tt = np.linspace(0, .245 / .0235, 1500); wires = []
    for sg in (0, 1): zz = -.275 + tt * .0235; aa = -tt * TAU; s = (zz + .275) / .245; R = .0172 + .0030 * np.sin(np.pi * s) - .0012 * s + .0007; tw = tt * TAU * 26 + sg * math.pi; c = np.stack([(R + .0006 * np.cos(tw)) * np.cos(aa), (R + .0006 * np.cos(tw)) * np.sin(aa) * .82, zz + .0006 * np.sin(tw)], 1); wires.append(sweep(c, .00075, 6))
    return (V, F, uv), wires
def sweep(c, r, k=8):
    d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; u = np.cross(d, [0, 0, 1.0]); u /= np.linalg.norm(u, axis=1)[:, None] + 1e-9; w = np.cross(d, u); b = np.arange(k) / k * TAU; r = np.broadcast_to(r, len(c)); V = c[:, None] + r[:, None, None] * (np.cos(b)[None, :, None] * u[:, None] + np.sin(b)[None, :, None] * w[:, None]); n = len(c); i, j = np.meshgrid(np.arange(n - 1), np.arange(k), indexing='ij'); F = np.stack([i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j], -1).reshape(-1, 4); return V.reshape(-1, 3), F
def boss():
    """le cœur de la garde : écu bombé, sertissure perlée, griffes ; et le pommeau en couronne"""
    q = [(*ball((0, 0, 0), (.040, .0205, .047), 48), 1), (*rboxz((0, 0, .026), (.050, .0165, .013), .006), 1), (*rboxz((0, 0, -.028), (.024, .0190, .009), .005), 1)]
    for sg in (-1, 1): q.append((*torus(.0285, .0036, 72, 12, 'y', (0, sg * .0185, 0), (1, 1.18)), 1)); q += [(*ball((.0355 * math.cos(a), sg * .0165, .0355 * 1.18 * math.sin(a)), .0021, 10), 1) for a in np.arange(30) / 30 * TAU]
    for z, r in ((-.036, .0205), (-.268, .0195), (-.281, .0225)): q.append((*torus(r, .0032, 56, 12, 'z', (0, 0, z), (1, .84)), 1)); q += [(*ball((r * 1.12 * math.cos(a), r * 1.12 * .84 * math.sin(a), z + .0052), .0013, 8), 1) for a in np.arange(26) / 26 * TAU]
    pr = [(.0005, -.392), (.007, -.389), (.010, -.381), (.0085, -.374), (.016, -.366), (.0205, -.360), (.0215, -.352), (.016, -.346), (.0150, -.300), (.0225, -.290), (.0215, -.282)]; V, F = lathe(pr[:8], 48); q.append((V * [1, .86, 1], F, 1)); V, F = lathe([(.0150, -.302), (.0235, -.292), (.0225, -.281), (.012, -.279)], 48); q.append((V * [1, .86, 1], F, 1))
    for k in range(6): a = k * TAU / 6; s = np.linspace(0, 1, 30); r = .0205 + .0125 * np.sin(np.pi * s); c = np.stack([r * math.cos(a), r * .9 * math.sin(a), -.356 + .064 * s], 1); q.append((*sweep(c, .0034 * (1 - .35 * np.sin(np.pi * s)), 10), 1))
    return q
def rboxz(c, h, r): return rbox(c, h, r, 5)

class Sword:
    """level : 6 acier seul, garde simple ; 7 ailes d'or ; 8 cuir et gemme ; 10 runes ; toutes les pièces sont attachées à root"""
    def __init__(s, level=12):
        s.root = obj('epee', None); s.parts = {}; L = level
        def put(name, me, smooth=True): o = obj(name, me); o.parent = s.root; s.parts[name] = o; return o
        V, F, uv = blade_mesh(); me = mkmesh('lame', V, F, steel(L >= 7, 3.4 if L >= 10 else 0.)); attr3(me, 'guv', uv); put('lame', me)
        g = gold() if L >= 7 else gold('fer', (.42, .40, .38), .34)
        def many(name, qs, m): V, F, C, _ = join([(a, np.c_[b, b[:, 2]] if np.shape(b)[1] == 3 else b, (1, 1, 1)) for a, b, *_ in qs]); return put(name, mkmesh(name, V, F, m))
        many('coeur', boss(), g)
        if L >= 7:
            big, small = wing()
            for k, f in enumerate(big): many(f'plumeD{k}', [f], g); many(f'plumeG{k}', [mirror(*f)], g)
            many('petitesD', small, g); many('petitesG', [mirror(*f) for f in small], g)
        else:
            for sd in (1, -1): V, F = rbox((sd * .10, 0, .004), (.085, .011, .012), .007, 5); V[:, 2] += .35 * (np.abs(V[:, 0]) ** 2); put(f'quillon{sd}', mkmesh('q', V, F, g))
        (V, F, uv), wires = grip(); me = mkmesh('poignee', V, F, leather() if L >= 8 else mat('poignee simple', (.12, .10, .09), .7, False)); attr3(me, 'guv', uv); put('poignee', me)
        if L >= 8: many('fil', wires, g)
        gm = gemmat(glow=.8 if L >= 10 else .12) if L >= 8 else mat('vide', (.02, .02, .025), .5, False)
        for sg in (1, -1): V, F = brilliant(.0268, (1, 1.18), .52); V = V * [1, sg, 1]; o = put(f'gemme{sg}', mkmesh('g', V, F if sg > 0 else F[:, ::-1], gm, False)); o.location = (0, -sg * .0185, 0)
        V, F = ball((0, 0, 0), (.0225, .0205, .0265), 12); o = put('gemmeP', mkmesh('gp', V, F, gm, False)); o.location = (0, 0, -.325)
        s.mats = {m.name: m for m in bpy.data.materials}
    def set(s, M): setm(s.root, M)
