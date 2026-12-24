"""Le décor : enclume, marteau, grande salle des forges (colonnes, voûtes, gardiens de pierre, lave, rosace), accessoires."""
import math, os
import numpy as np
from kit import *
import sword as SW
AZ = .98  # hauteur du dessus de l'enclume
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def sdf(name, fn, lo, hi, step):
    """volume → maillage, gardé dans cache/ ; effacer le fichier après avoir changé la forme"""
    p = f'{SW.CACHE}/{name}.npz'
    if os.path.exists(p): q = np.load(p); return q['V'].astype(np.float64), q['F']
    from skimage.measure import marching_cubes
    ax = [np.arange(a, b + step, step, dtype=np.float32) for a, b in zip(lo, hi)]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); D = fn(X, Y, Z); V, F, _, _ = marching_cubes(D, 0., spacing=(step,) * 3); V, F = (V + np.array(lo)).astype(np.float32), F[:, ::-1].astype(np.int32); np.savez_compressed(p, V=V, F=F); return V.astype(np.float64), F
def dbox(X, Y, Z, c, h, r): q = [np.abs(a - b) - d + r for a, b, d in zip((X, Y, Z), c, h)]; return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def dcap(X, Y, Z, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = d @ d + 1e-9; u = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / L, 0, 1); return np.sqrt((X - a[0] - u * d[0]) ** 2 + (Y - a[1] - u * d[1]) ** 2 + (Z - a[2] - u * d[2]) ** 2) - (ra + (rb - ra) * u)

# ── l'enclume ──
def anvil_mesh(step=.007):
    def f(X, Y, Z):
        Z = Z - AZ; zc = -Z; w = .115 + .17 * np.clip((zc - .27) / .14, 0, 1) ** 1.7 + .10 * np.clip((.20 - zc) / .12, 0, 1) ** 1.5; wy = .070 + .10 * np.clip((zc - .27) / .14, 0, 1) ** 1.7 + .030 * np.clip((.20 - zc) / .1, 0, 1); q = np.maximum(np.abs(X) - w, np.abs(Y) - wy); waist = np.maximum(q, np.maximum(-zc + .10, zc - .43)) * .8
        d = smin(waist, dbox(X, Y, Z, (0, 0, -.455), (.31, .185, .035), .012), .03); d = smin(d, dbox(X, Y, Z, (.05, 0, -.075), (.36, .098, .075), .010), .02)
        u = np.clip((-X - .30) / .36, 0, 1); r = .092 * (1 - u ** 1.5) + .004; horn = np.sqrt((Y / 1.0) ** 2 + ((Z + .088 - .052 * u ** 1.6) / .86) ** 2) - r; horn = np.maximum(np.maximum(horn, X + .28), -X - .655) * .75; d = smin(d, horn, .025)
        d = np.maximum(d, -dbox(X, Y, Z, (.345, 0, -.0), (.015, .015, .05), .003)); return d
    return sdf('enclume', f, (-.70, -.22, AZ - .52), (.45, .22, AZ + .03), step)
def iron(name, dark=(.045, .043, .045), worn=(.55, .55, .56), wear=1., rune=0.):
    """fer forgé : piqûres, dessus poli par les coups, arêtes usées"""
    m, n = newmat(name); g = n('NewGeometry'); pos = n('TexCoord').outputs['Object']; nz = n('SeparateXYZ', g.outputs['Normal']).outputs[2]; no = n('TexNoise', pos, None, 9., 9., .68).outputs[0]; pit = n('TexVoronoi', pos, None, 85.).outputs[0]
    bv = n('Bevel', .010); bv.samples = 4; dt = n('VectorMath', bv.outputs[0], g.outputs['Normal'], operation='DOT_PRODUCT').outputs['Value']; e = n.m('MULTIPLY', n.m('SUBTRACT', 1., n.rampf(dt, .82, .995)), n.rampf(no, .30, .55)); top = n.m('MULTIPLY', n.rampf(nz, .93, .99), n.rampf(no, .32, .56)); f = n.m('MULTIPLY', n.m('MAXIMUM', e, n.m('MULTIPLY', top, .85)), wear)
    c = n.mix(f, n.mix(n.rampf(no, .35, .7), dark, tuple(np.array(dark) * 2.3 + (.02, .008, 0))), worn); r = n.mix(f, n.m('ADD', .42, n.m('MULTIPLY', no, .3)), (.20, .20, .20)); b = n('Bump'); b.inputs['Strength'].default_value = .7; b.inputs['Distance'].default_value = .004; n.set(b, 'Height', n.m('ADD', no, n.m('MULTIPLY', n.rampf(pit, .0, .35), .35))); s = bsdf(n, c, r, Metallic=.95); n.set(s, 'Normal', b); out(n, s, False); return m
# ── le marteau ── repère local : la face qui frappe est en z = 0, tournée vers -z ; le manche part vers +x
def add_hammer(level=12):
    root = obj('marteau', None); g = SW.gold(); st = iron('acier marteau', (.10, .105, .115), (.72, .74, .77)); q = []
    def f(X, Y, Z): a = np.maximum(np.maximum(np.abs(X), np.abs(Y)), (np.abs(X) + np.abs(Y)) * .76); z = Z - .15; r = .070 - .016 * np.clip(1 - np.abs(np.abs(z) - .055) / .05, 0, 1); return np.maximum(a - r, np.abs(z) - .15) * .8
    V, F = sdf('marteau', f, (-.10, -.10, -.02), (.10, .10, .32), .0045); o = obj('tete', mkmesh('t', V, F, st)); o.parent = root; p = []
    for z in (.036, .264): V, F = rbox((0, 0, z), (.0735, .0735, .012), .006, 4); p.append((V, F))
    for z in (.095, .205): V, F = rbox((0, 0, z), (.062, .062, .006), .003, 4); p.append((V, F))
    for sg in (-1, 1): p.append(SW.torus(.030, .005, 48, 10, 'y', (0, sg * .060, .15)))
    p.append(lathe([(.001, 0), (.026, 0), (.030, .010), (.030, .05), (.024, .06), (.001, .06)], 24)); V, F = p[-1]; p[-1] = (V[:, [2, 1, 0]] + [.05, 0, .15], F[:, ::-1]); V, F = lathe([(.001, 0), (.020, 0), (.028, .012), (.028, .04), (.014, .055), (.001, .058)], 24); p.append((V[:, [2, 1, 0]] + [.74, 0, .15], F[:, ::-1]))
    o = obj('bandes', join_('b', p, g)); o.parent = root; m = SW.gemmat(glow=.5); m.name = 'gemme marteau'
    for sg in (-1, 1): V, F = SW.brilliant(.027, (1, 1), .4); o = obj('gm', mkmesh('gm', V * [1, -sg, 1], F if sg < 0 else F[:, ::-1], m, False)); o.location = (0, sg * .060, .15); o.parent = root
    z = np.linspace(0, .66, 200); r = .0165 + .004 * np.sin(z * 9) + .0016 * (np.abs(((z / .03) % 1) - .5) * 2 < .8); V, F = lathe(np.c_[r, z], 28); o = obj('manche', mkmesh('m', V[:, [2, 1, 0]] + [.09, 0, .15], F[:, ::-1], SW.leather())); o.parent = root; me = o.data; SW.attr3(me, 'guv', np.zeros((len(V), 3))); return root
def join_(name, parts, m, smooth=True, col=None): V, F, C, _ = join([(p[0], np.c_[p[1], np.asarray(p[1])[:, 2]] if np.shape(p[1])[1] == 3 else p[1], p[2] if len(p) > 2 else (1, 1, 1)) for p in parts]); return mkmesh(name, V, F, m, smooth, C)

# ── les matières de la salle ──
def rock(name, c1, c2, scale=.5, brick=None, polish=0., gold_=None, rough=(.45, .85), bump=.8):
    m, n = newmat(name); pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, scale * 3, 9., .66).outputs[0]; big = n('TexNoise', pos, None, scale * .5, 4., .5).outputs[0]; c = n.mix(n.rampf(no, .3, .72), c1, c2); c = n.mix(n.m('MULTIPLY', n.rampf(big, .4, .7), .5), c, tuple(np.array(c1) * .45)); h = n.m('MULTIPLY', no, .6)
    if brick:
        sp = n('SeparateXYZ', pos); a = brick.get('axes', (0, 1)); br = n('TexBrick', n('CombineXYZ', sp.outputs[a[0]], sp.outputs[a[1]], 0.)); br.inputs['Scale'].default_value = 1.; br.inputs['Brick Width'].default_value, br.inputs['Row Height'].default_value = brick['s']; br.inputs['Mortar Size'].default_value = brick.get('m', .012); br.inputs['Mortar Smooth'].default_value = .3; br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.55, .55, .55, 1); br.inputs['Mortar'].default_value = (.10, .10, .10, 1)
        q = n.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; n.set(q, 0, 1.); n.set(q, 6, c); n.set(q, 7, br.outputs[0]); c = q.outputs[2]; h = n.m('ADD', h, n.m('MULTIPLY', n.m('SUBTRACT', 1., br.outputs[1]), 1.1))
    r = n('MapRange', no, .3, .7, rough[0], rough[1]).outputs[0]; b = n('Bump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .03; n.set(b, 'Height', h); s = bsdf(n, c, r, Coat_Weight=polish, Coat_Roughness=.12); n.set(s, 'Normal', b); out(n, s); return m
def carved():
    """pierre sculptée : grain, fissures, creux salis, coulures"""
    m, n = newmat('statue'); pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, 2.4, 10., .68).outputs[0]; fin = n('TexNoise', pos, None, 16., 6., .7).outputs[0]; w = n('TexNoise', pos, None, 1.3, 5., .6).outputs[1]; v = n('TexVoronoi', n.mix(.22, pos, w), None, .85, feature='DISTANCE_TO_EDGE').outputs[0]; cr = n.m('MULTIPLY', n.rampf(v, .016, .0), n.rampf(no, .44, .56)); ao = n('AmbientOcclusion', None, .55); ao.samples = 6; dt = n.m('SUBTRACT', 1., n.rampf(ao.outputs['AO'], .30, .92)); st = n('TexNoise', n('VectorMath', pos, (3.2, 3.2, .22), operation='MULTIPLY'), None, 1.5, 5., .6).outputs[0]
    c = n.mix(n.rampf(no, .3, .7), (.155, .145, .140), (.36, .325, .285)); c = n.mix(n.m('MULTIPLY', n.rampf(st, .50, .72), .55), c, (.075, .070, .068)); c = n.mix(n.m('MULTIPLY', dt, .85), c, (.028, .022, .020)); c = n.mix(cr, c, (.012, .010, .010)); b = n('Bump'); b.inputs['Strength'].default_value = .85; b.inputs['Distance'].default_value = .05; n.set(b, 'Height', n.m('SUBTRACT', n.m('ADD', n.m('MULTIPLY', no, .7), n.m('MULTIPLY', fin, .45)), n.m('MULTIPLY', cr, 1.2))); s = bsdf(n, c, n.m('ADD', .48, n.m('MULTIPLY', fin, .35))); n.set(s, 'Normal', b); out(n, s); return m
def lava(name, e=9., flow=(0, -.35, 0), sc_=1.4, streak=None):
    """lave : croûte sombre et veines blanches de chaleur, qui coule"""
    m, n = newmat(name); t = SW.val(n, 'temps', 0.); pos = n('NewGeometry').outputs['Position']; mv = n('VectorMath', flow, None, operation='SCALE'); n.set(mv, 3, t); p = n('VectorMath', pos, mv.outputs[0], operation='SUBTRACT').outputs[0]
    if streak: p = n('VectorMath', p, streak, operation='MULTIPLY').outputs[0]
    w = n('TexNoise', p, None, sc_, 7., .62); w.inputs['Distortion'].default_value = 1.4; v = n('TexVoronoi', n.mix(.25, p, w.outputs[1]), None, sc_ * 1.6, feature='DISTANCE_TO_EDGE').outputs[0]; k = n.m('ADD', n.m('MULTIPLY', n.rampf(v, .22, .0), .55), n.m('MULTIPLY', n.rampf(w.outputs[0], .40, .70), .8)); c = n.mix(n.rampf(k, .0, .45), (.10, .006, .0), (1., .13, .01)); c = n.mix(n.rampf(k, .45, 1.1), c, (1., .42, .07)); out(n, n('Emission', c, n.m('MULTIPLY', n.m('ADD', .12, k), e))); return m
def glowm(name, col, e, fog=True): m, n = newmat(name); v = SW.val(n, 'force', e); out(n, n('Emission', tuple(col), v), fog); return m
# ── les gardiens : deux chiens de pierre assis, les pattes sur le pommeau d'une épée ──
def guardian_mesh(step=.0145):
    def f(X, Y, Z):
        a = np.abs(X); d = dcap(a, Y, Z, (0, .16, .30), (0, .02, .98), .34, .27)  # dos, poitrail
        d = smin(d, dcap(a, Y, Z, (0, -.10, .92), (0, -.02, 1.22), .225, .20), .10); hd = dcap(a, Y, Z, (0, -.02, 1.44), (0, -.12, 1.42), .235, .20); hd = smin(hd, dcap(a, Y, Z, (0, -.24, 1.385), (0, -.42, 1.345), .125, .085), .07); hd = smin(hd, dcap(a, Y, Z, (.13, -.12, 1.36), (.15, -.06, 1.34), .10, .11), .06)
        ear = np.maximum(dcap(a, Y, Z, (.135, .0, 1.60), (.185, .0, 1.88), .098, .018), np.abs(Y - .0 + (Z - 1.6) * .10) - .045); hd = smin(hd, ear, .035); hd = np.maximum(hd, -dcap(a, Y, Z, (.145, -.055, 1.66), (.175, -.055, 1.80), .042, .012)); hd = smin(hd, -(-dcap(a, Y, Z, (.065, -.255, 1.515), (.135, -.20, 1.545), .030, .024)), .03); hd = np.maximum(hd, -dcap(a, Y, Z, (.082, -.268, 1.465), (.112, -.25, 1.475), .026, .018)); hd = smin(hd, dcap(a, Y, Z, (0, -.50, 1.375), (0, -.485, 1.375), .036, .036), .015); hd = np.maximum(hd, -(np.maximum(np.maximum(np.abs(Z - 1.313 - a * .22) - .008, -Y - .52), Y + .30))); d = smin(d, hd, .06)
        d = smin(d, dcap(a, Y, Z, (.30, .10, .30), (.36, -.30, .34), .25, .165), .07); d = smin(d, dcap(a, Y, Z, (.37, -.32, .30), (.34, -.30, .07), .135, .085), .05); d = smin(d, dcap(a, Y, Z, (.34, -.30, .065), (.33, -.52, .06), .085, .082), .04)
        d = smin(d, dcap(a, Y, Z, (.24, -.06, .98), (.30, -.27, .76), .150, .098), .06); d = smin(d, dcap(a, Y, Z, (.30, -.27, .76), (.085, -.50, .845), .095, .070), .04); d = smin(d, dcap(a, Y, Z, (.075, -.52, .85), (.06, -.565, .845), .078, .070), .03)
        ph = np.arctan2(X, -(Y - .02)) + .05 * np.sin(Z * 21)
        def tufts(k, h): v = -Z * h; r = np.floor(v); vv = v - r; uu = np.abs((ph * k + .5 * (r % 2)) % 1 - .5) * 2; return np.clip(1 - np.maximum(uu * .9 + vv ** 2 * .55, 0), 0, 1) * (.35 + .65 * vv)  # mèches en écailles, pointe en bas
        zone = np.clip((Z - .42) / .12, 0, 1) * np.clip((1.31 - Z) / .08, 0, 1) * np.clip((.16 - Y) / .1, 0, 1); d = d - .026 * tufts(3.5, 8.5) * zone
        cheek = np.clip((Z - 1.29) / .03, 0, 1) * np.clip((1.62 - Z) / .08, 0, 1) * np.clip((Y + .19) / .06, 0, 1); d = d - .011 * tufts(6.5, 15.) * cheek
        col = np.maximum(np.abs(np.sqrt(X ** 2 + (Y + .02) ** 2) - .235) - .028, np.abs(Z - 1.125) - .042); d = np.minimum(d, col); d = np.minimum(d, dcap(X, Y, Z, (0, -.285, 1.07), (0, -.30, 1.07), .055, .055))
        return d
    return sdf('gardien', f, (-.62, -.72, -.02), (.62, .55, 1.95), step)
GM = {}
def guardian(x, y, h, mats, eye):
    k = h / 1.95; V, F = GM.setdefault('g', None) or guardian_mesh(); GM['g'] = (V, F); M = tr(x, y, 1.6) @ sc(k); setm(obj('gardien', mkmesh('gardien', V, F, mats['statue'])), M); vs = []
    B, Fb = SW.blade_mesh(60, 16)[:2]; B = B[:, [0, 1, 2]] * [1.35, 1.6, .60]; B[:, 2] = .78 - B[:, 2]; vs.append((B + [0, -.60, 0], Fb[:, ::-1])); vs += [rbox((0, -.60, .775), (.21, .030, .024), .012, 3), (ball((0, -.60, .925), .042, 16))]; vs.append(tube((0, -.60, .78), (0, -.60, .92), .019, .019, 12)); setm(obj('epee de pierre', join_('e', vs, mats['gold'])), M)
    sp, tr_ = [], []
    for sg in (-1, 1):  # spallières : trois lames bordées d'or, médaillon au collier
        for j, r in enumerate((.170, .158, .146)):
            V, F = lathe([(r * math.sin(q), r * math.cos(q)) for q in np.linspace(.02, 1.18 - .05 * j, 14)] + [((r - .016) * math.sin(q), (r - .016) * math.cos(q)) for q in np.linspace(1.18 - .05 * j, .02, 14)], 40); Q = tr(sg * (.252 + .034 * j), -.095 - .016 * j, .995 - .060 * j) @ rot('y', sg * (.62 + .13 * j)); sp.append((V @ Q[:3, :3].T + Q[:3, 3], F)); e = 1.18 - .05 * j; V, F = SW.torus(r * math.sin(e), .010, 48, 8, 'z', (0, 0, r * math.cos(e))); tr_.append((V @ Q[:3, :3].T + Q[:3, 3], F))
    tr_ += [SW.torus(.262, .012, 64, 8, 'z', (0, -.02, z), (1, 1)) for z in (1.083, 1.167)] + [(V * [1, 1, 1] + [0, -.352, 1.045], F) for V, F in paw(.062, .22)] + [SW.torus(.072, .010, 48, 8, 'y', (0, -.345, 1.045))]
    setm(obj('spallieres', join_('sp', sp, mats['armor'])), M); setm(obj('filets gardien', join_('fg', tr_, mats['gold'])), M)
    for sg in (-1, 1): setm(obj('oeil', mkmesh('o', *ball((sg * .097, -.262, 1.470), (.024, .012, .015), 12), eye)), M)
    a = [bev((x, y - .05 * h, .45), (.40 * h, .42 * h, .45), .06), bev((x, y - .05 * h, 1.25), (.35 * h, .37 * h, .35), .05)]; add('socle', a, mats['wall']); add('socle or', [bev((x, y - .05 * h, .93), (.405 * h, .425 * h, .05), .02), bev((x, y - .05 * h, 1.57), (.355 * h, .375 * h, .035), .015)], mats['gold'])

def arch(x0, x1, y, z0, zt, w=.35, d=.5, n=26):
    """arc brisé dans le plan x-z : (section rectangulaire balayée)"""
    c, H = (x0 + x1) / 2, abs(x1 - x0) / 2; u = np.linspace(0, 1, n); k = 1.25; R = H * k; th = np.arccos((R - H) / R); a = u * th; X = H - R + R * np.cos(a); Z = np.sin(a) / np.sin(th) * (zt - z0) + z0; P1 = np.c_[X, Z]; pts = np.r_[P1, np.c_[-P1[::-1][1:, 0], P1[::-1][1:, 1]]]; t_ = np.gradient(pts, axis=0); t_ /= np.linalg.norm(t_, axis=1)[:, None]; nn = np.c_[t_[:, 1], -t_[:, 0]]; V = []
    for s, e in ((-1, -1), (1, -1), (1, 1), (-1, 1)): q = pts + nn * (s * w / 2); V.append(np.c_[q[:, 0] + c, np.full(len(q), y + e * d / 2), q[:, 1]])
    m = len(pts); V = np.stack(V, 1).reshape(-1, 3); i, j = np.meshgrid(np.arange(m - 1), np.arange(4), indexing='ij'); return V, np.stack([i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4], -1).reshape(-1, 4)
def column(x, y, H, r, S, Gd):
    def oct_(prof): V, F = lathe(prof, 8); q = rot('z', math.pi / 8)[:3, :3]; return V @ q.T + [x, y, 0], F
    S += [bev((x, y, .35), (r * 1.55, r * 1.55, .35), .06), bev((x, y, .85), (r * 1.35, r * 1.35, .16), .05), oct_([(r * 1.30, 1.0), (r * 1.30, 1.15), (r * 1.02, 1.45), (r, 1.5), (r * .94, H * .5), (r * .90, H - 1.8), (r * 1.0, H - 1.55), (r * 1.5, H - .7), (r * 1.62, H - .6), (r * 1.62, H)])]
    for k in range(8): a = k * TAU / 8; S.append(tube((x + r * .98 * math.cos(a), y + r * .98 * math.sin(a), 1.5), (x + r * .89 * math.cos(a), y + r * .89 * math.sin(a), H - 1.8), .085, .075, 8))
    Gd += [oct_([(r * 1.10, z), (r * 1.13, z + .05), (r * 1.13, z + .20), (r * 1.10, z + .25), (r * .8, z + .25)]) for z in (1.62, 4.6, H * .55, H - 2.15)]
W0, WZ, WR = 44., 16.6, 4.55  # la rosace : profondeur, hauteur, rayon
def hall(level=12):
    hot = level >= 11
    """la grande salle ; renvoie les matières animées"""
    M = dict(wall=rock('mur', (.115, .105, .100), (.215, .195, .175), .5, dict(s=(1.9, .85), m=.016, axes=(0, 2))), wally=rock('mur cote', (.115, .105, .100), (.215, .195, .175), .5, dict(s=(1.9, .85), m=.016, axes=(1, 2))), col=rock('colonne', (.13, .12, .115), (.26, .235, .21), .9, None, .1), floor=rock('dalles', (.060, .056, .058), (.125, .115, .112), .8, dict(s=(1.25, 1.25), m=.010), .55, rough=(.16, .42), bump=.35), statue=carved(), armor=iron('armure', (.11, .095, .085), (.62, .52, .40)), gold=goldfog())
    fl = []; X = np.array([-60, -3.0, -2.0, 2.0, 3.0, 60.])
    for a, b in ((-60, -3.05), (-1.95, 1.95), (3.05, 60)): fl.append((np.array([[a, -8, 0], [b, -8, 0], [b, W0, 0], [a, W0, 0]], float), np.array([[0, 1, 2, 3]])))
    add('sol', fl, M['floor'], False); void = X
    lv = lava('lave', 2.6 if hot else .12); add('canaux', [(np.array([[a, 2.6, -.16], [a + 1.1, 2.6, -.16], [a + 1.1, W0, -.16], [a, W0, -.16]], float), np.array([[0, 1, 2, 3]])) for a in (-3.05, 1.95)], lv)
    cur = [bev((s * e, 22.6, .03), (.10, 20.6, .11), .03) for s in (-1, 1) for e in (1.86, 3.14)] + [bev((s * 2.5, 2.45, .03), (.74, .12, .11), .03) for s in (-1, 1)]; add('margelles', cur, M['col']); add('filets', [bev((s * e, 22.6, .145), (.035, 20.6, .012), .006) for s in (-1, 1) for e in (1.86, 3.14)], M['gold'])
    S, Gd = [], []; H = 16.
    for y in (9., 14.5, 20., 36.): [column(s * 5.0, y, H, .72, S, Gd) for s in (-1, 1)]
    for y in (9., 14.5, 20., 28., 36.): S.append(arch(-5.2, 5.2, y, H, H + 8, .7, .9)); Gd.append(arch(-4.82, 4.82, y, H + .1, H + 7.45, .10, 1.0))
    add('colonnes', S, M['col'], False); add('bagues', Gd, M['gold'], False)
    # voûte et bas-côtés
    zz = np.linspace(-1, 1, 41); prof = np.c_[zz * 5.6, H + 8.3 * (1 - np.abs(zz) ** 1.55)]; add('voute', [gridm(*np.broadcast_arrays(prof[:, :1], np.array([[-6., W0]]), prof[:, 1:]))], M['col']); add('bas-cotes', [(np.array([[s * 8.6, -8, 0], [s * 8.6, W0, 0], [s * 8.6, W0, 26], [s * 8.6, -8, 26]], float), np.array([[0, 1, 2, 3]])) for s in (-1, 1)], M['wally'], False)
    # le mur du fond, percé d'une rosace
    a = np.linspace(0, TAU, 97); ring = np.c_[WR * np.cos(a), WR * np.sin(a) + WZ]; k_ = np.maximum(np.abs(np.cos(a)) / 11, np.abs(np.sin(a)) / 16.8); outr = np.c_[np.cos(a) / k_, np.sin(a) / k_ + WZ]; add('mur fond', [gridm(*np.moveaxis(np.stack([np.c_[ring[:, 0], np.full(97, W0), ring[:, 1]], np.c_[outr[:, 0], np.full(97, W0), outr[:, 1]]], 1), 2, 0))], M['wall'], False)
    tr_ = []; gd = []
    def ringxz(R, r, dy=0., k=(8, 96)): return SW.torus(R, r, k[1], k[0], 'y', (0, W0 - .1 + dy, WZ))
    tr_ += [ringxz(WR + .25, .42), ringxz(WR * .62, .15), ringxz(WR * .24, .15)]; gd += [ringxz(WR + .05, .13, -.38), ringxz(WR + .62, .10, -.30), ringxz(WR * .24, .07, -.16), ringxz(WR * .62, .06, -.16)]
    for q in range(12):
        b = q * TAU / 12 + TAU / 24; tr_.append(tube((WR * .24 * math.cos(b), W0 - .1, WZ + WR * .24 * math.sin(b)), (WR * math.cos(b), W0 - .1, WZ + WR * math.sin(b)), .12, .13, 8)); c = q * TAU / 12; tr_.append(SW.torus(WR * .165, .085, 40, 8, 'y', (WR * .81 * math.cos(c), W0 - .1, WZ + WR * .81 * math.sin(c)))); tr_.append(SW.torus(WR * .10, .06, 32, 8, 'y', (WR * .44 * math.cos(c), W0 - .1, WZ + WR * .44 * math.sin(c))))
    add('remplage', tr_, M['col']); add('remplage or', gd, M['gold'])
    # escalier et estrade du fond
    add('marches', [bev((0, 38 + k * .55, .12 + .24 * k), (6.2 - .25 * k, 6 - k * .55, .12), .03) for k in range(8)], M['col'], False)
    eye = glowm('yeux', (.05, .55, 1.), 40. if level >= 10 else 0.); [guardian(s * 3.35, 28., 8.3, M, eye) for s in (-1, 1)]
    # chutes de lave le long du mur
    fa = lava('chute', 3.2 if hot else .10, (0, 0, -2.6), 1.1, (1.6, 1., .20)); add('chutes', [(np.array([[s * 7.6 - .8, 41, 0], [s * 7.6 + .8, 41, 0], [s * 7.6 + .8, 41, 15], [s * 7.6 - .8, 41, 15]], float), np.array([[0, 1, 2, 3]])) for s in (-1, 1)], fa); add('gueules', [bev((s * 7.6, 41.3, 15.3), (1.3, 1.2, .5), .1) for s in (-1, 1)], M['gold'])
    M.update(lava=lv, fall=fa, eyes=eye); return M
def goldfog():
    m, n = newmat('or salle'); pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, 3., 7., .65).outputs[0]; b = n('Bump'); b.inputs['Strength'].default_value = .4; b.inputs['Distance'].default_value = .02; n.set(b, 'Height', no); s = bsdf(n, n.mix(no, (.62, .34, .10), (.98, .62, .22)), n.m('ADD', .16, n.m('MULTIPLY', no, .3)), Metallic=1.); n.set(s, 'Normal', b); out(n, s); return m
def rays(col, e):
    """rais de lumière de la rosace vers le sol : nappes additives très douces"""
    m, n = newmat('rais'); uv = n('Attribute', attribute_name='guv').outputs['Vector']; s = n('SeparateXYZ', uv); x, y = s.outputs[0], s.outputs[1]; fx = n.m('MULTIPLY', n.rampf(x, 0., .5), n.rampf(x, 1., .5)); f = n.m('MULTIPLY', n.m('MULTIPLY', fx, n.rampf(y, .97, .10)), n.rampf(y, 0., .04)); no = n('TexNoise', n('NewGeometry').outputs['Position'], None, .35, 4., .6).outputs[0]; v = SW.val(n, 'force', e)
    a = n('AddShader', n('BsdfTransparent'), n('Emission', tuple(col), n.m('MULTIPLY', n.m('MULTIPLY', f, v), n.m('ADD', .5, no)))); lp = n('LightPath').outputs['Is Camera Ray']; n('OutputMaterial', n('MixShader', lp, n('BsdfTransparent'), a)); V, F, U = [], [], []
    for k in range(12):
        b = k * TAU / 12 + .1; R = WR * (.80 if k % 2 else .44); p0 = np.array([R * math.cos(b), W0 - .5, WZ + R * math.sin(b)]); d = np.array([.0, -1, -.345]); L = 33; w0, w1 = .60, 1.05; sd = np.array([1, 0, 0]); q = np.array([p0 - sd * w0, p0 + sd * w0, p0 + d * L + sd * w1, p0 + d * L - sd * w1]); F.append(np.arange(4) + 4 * k); V.append(q); U += [(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)]
    me = mkmesh('rais', np.concatenate(V), np.array(F), m); SW.attr3(me, 'guv', np.array(U)); o = obj('rais', me); o.visible_shadow = o.visible_glossy = o.visible_diffuse = False; return m
def pedestal(m, g): add('billot', [bev((0, 0, .24), (.40, .27, .23), .02, 0, 4)], m); add('billot or', [bev((0, 0, .452), (.403, .273, .008), .004, 0, 3), bev((0, 0, .06), (.403, .273, .012), .004, 0, 3)], g)
def knot():
    """entrelacs d'or et cabochons sur la face du socle"""
    x = np.linspace(-.36, .36, 700); c = lambda ph, a: np.stack([x, np.full_like(x, -.2715) + .003 * np.cos(x * TAU / .12 + ph), .362 + a * np.sin(x * TAU / .24 + ph)], 1); return [SW.sweep(c(ph, .045), .0048, 8) for ph in (0, TAU / 3, 2 * TAU / 3)] + [ball((a, -.272, .362), (.011, .008, .011), 12) for a in np.arange(-.36, .37, .12)]
def dais(M, glow=0.):
    """l'estrade ronde sous l'enclume, son cercle de runes, le billot de pierre"""
    add('estrade', [lathe([(2.02, 0), (2.02, .10), (1.97, .13), (1.80, .13), (1.80, .22), (1.75, .25), (.001, .25)], 96)], M['floor']); add('estrade or', [lathe([(1.70, .249), (1.70, .256), (1.655, .256), (1.655, .249)], 96), lathe([(1.20, .249), (1.20, .256), (1.165, .256), (1.165, .249)], 96), lathe([(2.0, .130), (2.0, .137), (1.95, .137), (1.95, .13)], 96)], M['gold'])
    p = []; g = glowm('cercle', (.04, .42, 1.), glow, False)
    for k in range(20):
        a = k * TAU / 20; ch = 'GOODBOY'[k % 7]
        for pl in SW.LET[ch]:
            for (x0, y0), (x1, y1) in zip(pl[:-1], pl[1:]):
                def Q(x, y): r = 1.43 + (y - .65) * .20; b = a + (x - .5) * .20 / 1.43; return np.array([r * math.sin(b), -r * math.cos(b), .2525])
                A, B = Q(x0, 1.3 - y0), Q(x1, 1.3 - y1); d = B - A; d /= np.linalg.norm(d); w = np.array([-d[1], d[0], 0]) * .009; p.append((np.array([A - w - d * .009, B - w + d * .009, B + w + d * .009, A + w - d * .009]), np.array([[0, 1, 2, 3]])))
    if glow: add('cercle', p, g)
    add('billot', [bev((0, 0, .36), (.40, .27, .11), .02, 0, 4)], M['col']); add('billot or', [bev((0, 0, .452), (.403, .273, .008), .004, 0, 3), bev((0, 0, .275), (.403, .273, .010), .004, 0, 3)] + knot(), M['gold']); return g
PAW = [((0, -.30), (.40, .32)), ((-.47, .10), (.155, .21)), ((-.17, .38), (.165, .23)), ((.17, .38), (.165, .23)), ((.47, .10), (.155, .21))]  # la patte : coussinet et doigts
def paw(s, th=.12):
    """relief de patte dans le plan x-z, épaisseur vers -y"""
    return [(lambda V, F: (V * s, F))(*ball((cx, 0, cz), (rx, th, rz), 28)) for (cx, cz), (rx, rz) in PAW]
def add_anvil(level=12):
    o = obj('enclume', mkmesh('enclume', *anvil_mesh(), iron('fer enclume', (.060, .058, .062))))
    if level >= 9:
        g = SW.gold(); p = [(V + [.0, -.088, AZ - .245], F) for V, F in paw(.078, .16)] + [SW.torus(.074, .0042, 64, 10, 'y', (0, -.086, AZ - .243))]
        for z, w, d_ in ((-.020, .362, .1005), (-.134, .362, .1005), (-.432, .306, .187)): p += [rbox((.05 if z > -.3 else 0, 0, AZ + z), (w, d_, .0045), .003, 3)]
        x = np.linspace(-.29, .39, 900); c = lambda ph: np.stack([x, np.full_like(x, -.1015), AZ - .077 + .030 * np.sin(x * TAU / .115 + ph)], 1); p += [SW.sweep(c(0), .0040, 8), SW.sweep(c(math.pi), .0040, 8)] + [(ball((a, -.100, AZ - .077), (.0085, .005, .0085), 12)) for a in np.arange(-.26, .40, .0575)]
        obj('or enclume', join_('oe', p, g))
    return o
def banner(x, y, z1, w, h, side, m, g):
    """tenture qui pend, plis verticaux, bas en pointe, patte d'or"""
    u, v = np.meshgrid(np.linspace(-1, 1, 41), np.linspace(0, 1, 60), indexing='ij'); fold = .07 * np.sin(u * 7 + v * 1.5 + x) * (.25 + v) + .05 * np.sin(u * 3 - v * 3 + y); X = x + u * w / 2; Z = z1 - v * h * (1 - .10 * np.abs(u)); Y = y + fold; add('tenture', [gridm(X, Y, Z)], m); s = w * .36; q = []
    for V, F in paw(s, .02): V = V.copy(); uu = V[:, 0] / (w / 2); vv = np.full(len(V), .42); V[:, 1] += y - .03 + .07 * np.sin(uu * 7 + vv * 1.5 + x) * (.25 + vv) + .05 * np.sin(uu * 3 - vv * 3 + y); q.append((V + [x, 0, z1 - h * .42], F))
    for e in (-1, 1): uu = e * .90; vv = np.linspace(0, .985, 60); q.append(SW.sweep(np.stack([np.full(60, x + uu * w / 2), y - .02 + .07 * np.sin(uu * 7 + vv * 1.5 + x) * (.25 + vv) + .05 * np.sin(uu * 3 - vv * 3 + y), z1 - vv * h * (1 - .10 * .9)], 1), .035, 6))
    q += [tube((x - w * .60, y, z1 + .05), (x + w * .60, y, z1 + .05), .05, .05, 10)] + [ball((x + e * w * .62, y, z1 + .05), .10, 14) for e in (-1, 1)]; add('or tenture', q, g)
def flamem(name='flamme', e=6., cols=((1., .07, .004), (1., .24, .02), (1., .58, .16))):
    """flammes : volume simulé par des cartes, bruit qui monte ; guv = (travers, hauteur, graine)"""
    m, n = newmat(name); t = SW.val(n, 'temps', 0.); s = n('SeparateXYZ', n('Attribute', attribute_name='guv').outputs['Vector']); x, y, k = s.outputs; no = n('TexNoise', n('CombineXYZ', n.m('MULTIPLY', x, 1.6), n.m('SUBTRACT', n.m('MULTIPLY', y, 1.5), n.m('MULTIPLY', t, 1.9)), n.m('ADD', k, n.m('MULTIPLY', t, .5))), None, 1.6, 5., .55); no.inputs['Distortion'].default_value = .5
    w = n.m('MULTIPLY', n.m('POWER', n.m('SUBTRACT', 1., y, None, True), .75), .95); b = n.m('SUBTRACT', n.m('ADD', w, n.m('MULTIPLY', n.m('SUBTRACT', no.outputs[0], .5), 1.7)), n.m('ABSOLUTE', x)); f = n.m('MULTIPLY', n.rampf(b, .02, .62), n.rampf(y, .0, .22)); f = n.m('MULTIPLY', f, n.rampf(n.m('ABSOLUTE', x), 1., .7)); f = n.m('MULTIPLY', f, n.rampf(y, 1., .75)); c = n.mix(n.rampf(f, .05, .5), cols[0], cols[1]); c = n.mix(n.rampf(f, .5, 1.), c, cols[2]); n('OutputMaterial', n('AddShader', n('BsdfTransparent'), n('Emission', c, n.m('MULTIPLY', f, e)))); return m
def fire(name, p, w, h, m, k=3, seed=0):
    V, F, U = [], [], []
    for i in range(k): a = i * math.pi / k + .3 * seed; d = np.array([math.cos(a), math.sin(a), 0]) * w / 2; q = np.array(p, float); V.append(np.array([q - d, q + d, q + d + [0, 0, h], q - d + [0, 0, h]])); U += [(-1, 0, seed + i * 3.7), (1, 0, seed + i * 3.7), (1, 1, seed + i * 3.7), (-1, 1, seed + i * 3.7)]; F.append(np.arange(4) + 4 * i)
    me = mkmesh(name, np.concatenate(V), np.array(F), m); SW.attr3(me, 'guv', np.array(U)); o = obj(name, me); o.visible_shadow = False; return o
def brazier(p, s, mg, mi, mf, seed=0):
    """vasque sur trépied, braises et feu"""
    x, y, z = p; q = [lathe(np.array([(.001, .60), (.20, .62), (.33, .74), (.37, .86), (.40, .88), (.40, .92), (.36, .92), (.31, .80), (.001, .74)]) * s, 40, p)]; g = [SW.torus(.40 * s, .022 * s, 48, 8, 'z', (x, y, z + .90 * s)), SW.torus(.335 * s, .014 * s, 48, 8, 'z', (x, y, z + .755 * s))]
    for k in range(3): a = k * TAU / 3 + .5; c = np.array([(.34, .74), (.20, .52), (.17, .34), (.24, .14), (.38, .0)]); u = np.linspace(0, 4, 40); r = np.interp(u, range(5), c[:, 0]); h = np.interp(u, range(5), c[:, 1]); q.append(SW.sweep(np.stack([x + r * s * math.cos(a), y + r * s * math.sin(a), z + h * s], 1), .024 * s, 8)); g.append(ball((x + .38 * s * math.cos(a), y + .38 * s * math.sin(a), z + .03 * s), .045 * s, 12))
    add('vasque', q, mi); add('vasque or', g, mg); r_ = np.random.default_rng(int(seed * 10) + 50); co = []
    for _ in range(46): a, r = r_.random() * TAU, .33 * s * r_.random() ** .5; V, F = ball((0, 0, 0), (.055 * s, .045 * s, .04 * s), 6); co.append((V @ rot('z', r_.random() * 6)[:3, :3].T + [x + r * math.cos(a), y + r * math.sin(a), z + .84 * s + .05 * s * r_.random()], F))
    add('braises', co, G.coal, False); fire('feu', (x, y, z + .84 * s), .80 * s, 1.15 * s, mf, 3, seed)
def coal():
    m, n = newmat('charbon'); no = n('TexNoise', n('NewGeometry').outputs['Position'], None, 14., 4., .6).outputs[0]; k = n.rampf(no, .42, .62); s = bsdf(n, (.02, .015, .013), .8); n.set(s, 'Emission Color', n.mix(k, (1., .05, .0), (1., .42, .08))); n.set(s, 'Emission Strength', n.m('MULTIPLY', k, 5.)); out(n, s, False); return m
def embers(name, N_, lo, hi, col, e, seed, r=(.0025, .007)):
    """étincelles en suspension"""
    q = np.random.default_rng(seed); pos = q.random((N_, 3)) * (np.array(hi) - lo) + lo; me = mkmesh(name, *ball((0, 0, 0), 1., 10), glowm(name + ' m', col, e, False)); o = scatter(name, [me], pos, np.zeros(N_, int), np.zeros(N_), q.uniform(r[0], r[1], N_), False); return o, pos
def aura(m, w=.62, h=1.75, y=.03, z0=-.10):
    """le feu bleu qui enveloppe la lame : nappes devant et derrière, le bruit part du fil et monte"""
    V, F, U = [], [], []
    for i, (yy, k) in enumerate(((y, 0.), (y * 2.2, 5.3))): V.append(np.array([[-w / 2, yy, z0], [w / 2, yy, z0], [w / 2, yy, z0 + h], [-w / 2, yy, z0 + h]])); U += [(-w / 2, z0, k), (w / 2, z0, k), (w / 2, z0 + h, k), (-w / 2, z0 + h, k)]; F.append(np.arange(4) + 4 * i)
    me = mkmesh('aura', np.concatenate(V), np.array(F), m); SW.attr3(me, 'guv', np.array(U)); o = obj('aura', me); o.visible_shadow = False; return o
def auram(e=3.):
    m, n = newmat('feu bleu'); t = SW.val(n, 'temps', 0.); st = SW.val(n, 'force', e); s = n('SeparateXYZ', n('Attribute', attribute_name='guv').outputs['Vector']); x, z, k = s.outputs; ax = n.m('ABSOLUTE', x); hw = n.m('MULTIPLY', n.rampf(z, 1.30, .95), .078); d = n.m('SUBTRACT', ax, hw)  # distance au fil
    no = n('TexNoise', n('CombineXYZ', n.m('MULTIPLY', x, 7.), n.m('SUBTRACT', n.m('MULTIPLY', z, 2.6), n.m('MULTIPLY', t, 3.2)), n.m('ADD', k, n.m('MULTIPLY', t, .7))), None, 1.5, 5., .6); no.inputs['Distortion'].default_value = .9; L = n.m('MULTIPLY', n.m('ADD', .35, n.m('MULTIPLY', n.rampf(z, .0, 1.3), .65)), .20)
    q = n.m('SUBTRACT', n.m('MULTIPLY', n.m('SUBTRACT', no.outputs[0], .30), 2.4), n.m('DIVIDE', n.m('MAXIMUM', d, 0.), L)); f = n.m('MULTIPLY', n.rampf(q, .0, .9), n.m('MULTIPLY', n.rampf(z, -.02, .16), n.rampf(z, 1.62, 1.25))); f = n.m('MULTIPLY', f, n.rampf(d, -.055, .004)); c = n.mix(n.rampf(f, .1, .8), (.0, .12, 1.), (.10, .62, 1.)); n('OutputMaterial', n('AddShader', n('BsdfTransparent'), n('Emission', c, n.m('MULTIPLY', f, st)))); return m

# ── la petite forge (niveaux 5 à 8) ──
def room(level):
    toy = level == 5; q = lambda nm, hx, r=.6, **k: mat(nm, lin(hx), r, False, **k)
    if toy: wall, flr, wood, trim, met = q('mur', '#6b5fb0'), q('sol', '#4a4488'), q('bois', '#a8683c'), q('bord', '#8d80d0'), q('metal', '#8f9bb8')
    else: wall, flr, wood, trim, met = rock('brique', (.105, .055, .040), (.24, .115, .075), 1.4, dict(s=(.36, .13), m=.011, axes=(0, 2)), bump=1.), rock('dalle', (.060, .056, .055), (.15, .135, .125), 1.6, dict(s=(.62, .62), m=.010), .35, rough=(.28, .6)), woodm(), rock('pierre', (.12, .11, .10), (.27, .24, .21), 2.2), iron('fer outils')
    YW = 2.5; add('sol', [(np.array([[-6, -7, 0], [6, -7, 0], [6, YW, 0], [-6, YW, 0]], float), np.array([[0, 1, 2, 3]]))], flr, False)
    # le mur et l'âtre voûté
    hw, hz, z0 = .78, 1.18, .55; add('mur', [cube((s * (3.4 + hw / 2 * 1.0), YW + .2, 2.2), (3.4 - hw / 2, .2, 2.2)) for s in (-1, 1)] + [cube((0, YW + .2, z0 / 2), (hw, .2, z0 / 2)), cube((0, YW + .2, 3.3), (hw, .2, 4.4 - 3.3))], wall, False)
    a = np.linspace(0, math.pi, 25); arc = np.c_[hw * np.cos(a), hz + hw * np.sin(a)]; top = np.c_[np.interp(np.arange(25), (0, 6, 18, 24), (hw, hw, -hw, -hw)), np.interp(np.arange(25), (0, 6, 18, 24), (hz, 2.2, 2.2, hz))]; add('arc', [gridm(*np.moveaxis(np.stack([np.c_[arc[:, 0], np.full(25, YW), arc[:, 1]], np.c_[top[:, 0], np.full(25, YW), top[:, 1]]], 1), 2, 0))], wall, False)
    vs = []
    for k in range(13): b = (k + .5) / 13 * math.pi; V, F = bev((0, 0, 0), (.13, .12, .5 * (hw + .13) * math.pi / 13 - .008), .015); M = tr((hw + .10) * math.cos(b), YW - .04, hz + (hw + .10) * math.sin(b)) @ rot('y', -b); vs.append((V @ M[:3, :3].T + M[:3, 3], F))
    vs += [bev((s * (hw + .10), YW - .04, z0 + (hz - z0) * (j + .5) / 3), (.13, .12, (hz - z0) / 6 - .008), .015) for s in (-1, 1) for j in range(3)] + [bev((0, YW - .16, z0 - .06), (1.12, .26, .07), .02), bev((0, YW - .08, .24), (1.02, .18, .24), .02)]; add('voussoirs', vs, trim)
    add('fond atre', [(np.array([[-1.2, YW + .75, 0], [1.2, YW + .75, 0], [1.2, YW + .75, 2.4], [-1.2, YW + .75, 2.4]], float), np.array([[0, 1, 2, 3]]))], trim, False); add('poutres', [bev((0, y, 3.35), (4., .11, .13), .02) for y in (.3, 1.4, 2.4)] + [bev((s * 1.95, YW - .06, 1.7), (.10, .09, 1.7), .02) for s in (-1, 1)], wood)
    if toy:
        fl = mat('feu', lin('#ff8a1e'), .5, False, emit=1.6); add('flammes', [(lathe([(.001, 0), (.24 * k, .10), (.20 * k, .30 * k), (.001, .75 * k)], 6, (x, YW + .32, z0))) for x, k in ((-.30, .8), (.05, 1.15), (.36, .75))], fl, False); return
    G.coal = coal(); fm = flamem(e=2.0); r_ = np.random.default_rng(3); co = [(lambda V, F: (V + [r_.uniform(-.66, .66), YW + r_.uniform(.05, .6), z0 + r_.uniform(0, .10)], F))(*ball((0, 0, 0), (.075, .06, .055), 6)) for _ in range(90)]; add('braises', co, G.coal, False); [fire('feu', (x, YW + .33, z0 + .05), w, h, fm, 3, k) for k, (x, w, h) in enumerate(((-.34, .8, .95), (.08, 1.0, 1.25), (.42, .7, .85)))]
    if level >= 7:  # les outils
        t = []; wd = []
        for k, x in enumerate((-1.72, -1.52, -1.32, -1.12)): L = .55 + .1 * (k % 2); wd.append(tube((x, YW - .07, 2.35), (x, YW - .07, 2.35 - L), .014, .017, 10)); t.append([bev((x, YW - .08, 2.35 - L), (.085, .045, .045), .008), bev((x, YW - .08, 2.35 - L), (.035, .03, .10), .006), bev((x, YW - .08, 2.33 - L), (.10, .03, .035), .006), ball((x, YW - .08, 2.35 - L), .055, 14)][k])
        t.append(bev((-1.42, YW - .03, 2.42), (.46, .02, .02), .005))
        for k in range(16): t.append((lambda V, F: (V @ rot('z', k % 2 * math.pi / 2)[:3, :3].T + [1.35, 1.35, 3.2 - k * .052], F))(*SW.torus(.030, .0075, 20, 8, 'y', (0, 0, 0), (.62, 1))))
        add('outils', t, met); wd += [lathe([(.001, 0), (.24, .0), (.295, .36), (.24, .72), (.22, .72), (.22, .66), (.001, .66)], 28, (1.42, 1.75, 0)), bev((-1.62, 1.75, .30), (.34, .25, .30), .02)]; add('bois', wd, wood); add('cercles', [SW.torus(R, .013, 40, 8, 'z', (1.42, 1.75, z)) for R, z in ((.262, .12), (.292, .36), (.262, .60))] + [ball((-1.62 + dx, 1.75 + dy, .66), (.075, .16, .05), 10) for dx, dy in ((-.14, 0), (.02, .05), (.17, -.04))], met); eau = mat('eau', (.01, .02, .03), .03, False); add('eau', [lathe([(.001, .64), (.222, .64), (.222, .60)], 28, (1.42, 1.75, 0))], eau)
    if level >= 8:  # bougies, lanterne, épées au râtelier
        wx = mat('cire', (.85, .72, .50), .5, False, Subsurface_Weight=.4); fl = glowm('meche', (1., .50, .14), 22., False); c, f_ = [], []
        for x, y, z, h in ((-1.50, 1.62, .60, .16), (-1.36, 1.72, .60, .10), (-1.0, YW - .22, z0 + .01, .14), (-.93, YW - .30, z0 + .01, .09), (.98, YW - .24, z0 + .01, .12)): c.append(lathe([(.001, 0), (.030, 0), (.028, h), (.001, h - .01)], 16, (x, y, z))); f_.append((lambda V, F: (V, F))(*ball((x, y, z + h + .028), (.008, .008, .022), 10))); lamp((x, y, z + h + .05), 1.4, (1., .55, .2), .02)
        add('bougies', c, wx); add('meches', f_, fl); B, Fb = SW.blade_mesh(60, 16)[:2]; gg = SW.gold('or rat'); st = []; oo = []
        for k, x in enumerate((1.15, 1.42, 1.69)): V = B[:, [0, 1, 2]] * [.8, 1, .75]; V = V * [1, 1, -1] + [x, YW - .09, 2.35]; st.append((V, Fb[:, ::-1])); oo += [rbox((x, YW - .09, 2.36), (.12, .015, .014), .008, 3), tube((x, YW - .09, 2.36), (x, YW - .09, 2.56), .014, .012, 10), ball((x, YW - .09, 2.585), .026, 12)]
        add('epees', st, iron('acier rat', (.30, .31, .33), (.6, .6, .62), .4)); add('gardes', oo, gg)
def woodm():
    m, n = newmat('bois'); pos = n('NewGeometry').outputs['Position']; a = n('TexNoise', n('VectorMath', pos, (2.5, 2.5, 26.), operation='MULTIPLY'), None, 1.6, 7., .6).outputs[0]; c = n.mix(n.rampf(a, .3, .7), (.050, .022, .010), (.21, .105, .048)); b = n('Bump'); b.inputs['Strength'].default_value = .6; b.inputs['Distance'].default_value = .008; n.set(b, 'Height', a); s = bsdf(n, c, .62); n.set(s, 'Normal', b); out(n, s, False); return m
def toy_anvil(m, m2): add('enclume', [bev((0, 0, AZ - .44), (.30, .18, .06), .012), bev((0, 0, AZ - .27), (.14, .10, .14), .012), bev((.05, 0, AZ - .075), (.36, .11, .075), .012), (lambda V, F: (V[:, [2, 1, 0]] * [-1, 1, .9] + [-.30, 0, AZ - .075], F))(*lathe([(.001, 0), (.085, .0), (.05, .22), (.001, .36)], 8))], m, False); add('billot', [bev((0, 0, .24), (.40, .27, .24), .02)], m2)
def toy_hammer(m, m2):
    r = obj('marteau', None); a = obj('t', join_('t', [bev((0, 0, .15), (.085, .085, .15), .014)], m, False)); b = obj('m', join_('m', [bev((.42, 0, .15), (.36, .022, .022), .006)], m2, False)); a.parent = b.parent = r; return r
class ToySword:
    def __init__(s, steel_, gold_, wood_):
        s.root = obj('epee', None); w = .078; V = np.array([(-w, 0, 0), (0, -.020, 0), (w, 0, 0), (0, .020, 0), (-w, 0, 1.05), (0, -.020, 1.05), (w, 0, 1.05), (0, .020, 1.05), (0, 0, 1.24)], float); F = np.array([(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8, 8), (5, 6, 8, 8), (6, 7, 8, 8), (7, 4, 8, 8)])
        for nm, me in (('l', mkmesh('l', V, F, steel_, False)), ('g', join_('g', [bev((0, 0, 0), (.20, .035, .032), .008), bev((0, 0, -.325), (.040, .036, .036), .010)], gold_, False)), ('p', join_('p', [bev((0, 0, -.16), (.022, .020, .13), .006)], wood_, False))): o = obj(nm, me); o.parent = s.root
    def set(s, M): setm(s.root, M)
