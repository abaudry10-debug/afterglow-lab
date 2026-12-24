"""Mondes 5 à 11, construits en code dans Blender. Chaque fonction bâtit un décor entre la porte k et la porte k+1 et au-delà."""
from kit import *
R = np.random.default_rng
def tree_mesh(seed, pal, mat_, H=4.2, leaves=5200, trunk='#4a3a2c'):
    r = R(seed); parts = []; tk = lin(trunk); pts = [np.zeros(3)]; lean = r.normal(0, .10, 2)
    for i in range(1, 6): pts.append(np.array([lean[0] * i * .55 + r.normal(0, .05), lean[1] * i * .55 + r.normal(0, .05), H * .1 * i]))
    for i in range(5): parts.append((*tube(pts[i], pts[i + 1], .20 * (1 - i * .13) + (.09 if i == 0 else 0), .20 * (1 - (i + 1) * .13), 10, False), tk * r.uniform(.8, 1.1)))
    bl = []
    for i in range(13): a = i * 2.4 + r.uniform(-.3, .3); q = H * .32 * math.sqrt((i + .4) / 13) * 1.15; z = H * (.62 + .26 * (1 - (q / (H * .4)) ** 2) + r.uniform(-.09, .09)); c = np.array([pts[-1][0] + q * math.cos(a), pts[-1][1] + q * math.sin(a), z]); R_ = H * r.uniform(.11, .175); bl.append((c, R_)); parts.append((*tube(pts[3 + i % 3], c, .055, .02, 6, False), tk))
    pal = np.array([lin(c) for c in pal]); cs = np.array([b[0] for b in bl]); rs = np.array([b[1] for b in bl]); k = r.choice(len(bl), leaves, p=rs ** 2 / (rs ** 2).sum()); n = r.normal(size=(leaves, 3)); n /= np.linalg.norm(n, axis=1)[:, None]; p = cs[k] + n * rs[k, None] * r.uniform(.6, 1.1, (leaves, 1)) * np.array([1.08, 1.08, .82])
    d = r.normal(size=(leaves, 3)) + n * .8; d /= np.linalg.norm(d, axis=1)[:, None]; s = np.cross(d, n + r.normal(0, .5, (leaves, 3))); s /= np.linalg.norm(s, axis=1)[:, None]; sz = (.085 * r.uniform(.7, 1.35, leaves))[:, None] * (H / 4.2) ** .5; q = np.stack([p - d * sz * .5, p + s * sz * .5, p + d * sz * .8, p - s * sz * .5], 1).reshape(-1, 3); parts.append((q, np.arange(leaves * 4).reshape(-1, 4), np.repeat(pal[r.integers(0, len(pal), leaves)] * r.uniform(.75, 1.15, (leaves, 1)), 4, 0)))
    V, F, C, _ = join(parts); return mkmesh('tree', V, F, mat_, True, C)
def fernmesh(seed, mat_, L=.9, n=11, c=('#1f5a2a', '#5fa03c')):
    r = R(seed); V, F, C = [], [], []
    for i in range(n):
        a = i / n * TAU + r.uniform(-.2, .2); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); l = L * r.uniform(.7, 1.1); hh = r.uniform(.5, .9)
        for j in range(12):
            u = (j + .7) / 12; p = d * l * u * .9 + np.array([0, 0, l * (hh * u * 1.5 - 1.05 * u * u)]); w = .30 * l * math.sin(math.pi * min(1, u * .9 + .08)) ** .8
            for sd in (1, -1): e = p + s * sd * w + d * w * .5 - [0, 0, w * .25]; b0 = len(V); V += [p, p + d * l * .055, e]; cc = lin(c[0]) * (1 - u) + lin(c[1]) * u; C += [cc * .6, cc * .6, cc * r.uniform(.9, 1.2)]; F.append([b0, b0 + 1, b0 + 2])
    return mkmesh('fern', V, F, mat_, True, np.array(C))
def grass_mesh(seed, n, rad, hgt, mat_, tip='#b9d94a', root='#2f6b22'):
    r = R(seed); V, F, C = [], [], []
    for k in range(n):
        a, q = r.uniform(0, TAU), rad * math.sqrt(r.random()); x, y = q * math.cos(a), q * math.sin(a); b = r.uniform(0, TAU); h = hgt * r.uniform(.55, 1.15); w = .0085 * (hgt / .2) ** .5; lean = h * r.uniform(.15, .75); d = np.array([math.cos(b), math.sin(b), 0]); s = np.array([-d[1], d[0], 0]); b0 = len(V)
        for u, ww in ((0, 1), (.4, .92), (.75, .6), (1, .06)): p = np.array([x, y, 0]) + d * lean * u * u + np.array([0, 0, h * u * (1 - .18 * u * lean / h)]); V += [p - s * w * ww, p + s * w * ww]; c = lin(root) * (1 - u) + lin(tip) * u; C += [c, c]
        F += [[b0 + 2 * i, b0 + 2 * i + 1, b0 + 2 * i + 3, b0 + 2 * i + 2] for i in range(3)]
    return mkmesh('grass', V, F, mat_, True, np.array(C))
def conifer(seed, mat_, H=6.5, snow=.0, tiers=17, dens=1.):
    r = R(seed); parts = [(*tube([0, 0, 0], [0, 0, H * .95], .15, .03, 8, False), lin('#4a3226'))]; Q, C = [], []
    for l in range(tiers):
        u = l / tiers; z = H * (.10 + .87 * u); R_ = H * .24 * (1 - u) ** .85 + .10; m = int(34 * dens * (1 - u * .6))
        for i in range(m):
            a = i / m * TAU + r.uniform(-.1, .1) + l; d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); L_ = R_ * r.uniform(.75, 1.12); w = L_ * .17 / dens; dz = -L_ * .42; p = np.array([0, 0, z])
            for lay, (oz, cc) in enumerate(((0, lin('#1f4a38') * r.uniform(.7, 1.3)), (.045, np.array([.86, .90, 1.])))):
                if lay and r.random() > snow: continue
                k = .86 if lay else 1; o = np.array([0, 0, oz]); Q += [p + o, p + d * L_ * .6 * k + s * w * k + [0, 0, dz * .55] + o, p + d * L_ * k + [0, 0, dz] + o * .6, p + d * L_ * .6 * k - s * w * k + [0, 0, dz * .55] + o]; C += [cc * .8, cc, cc, cc]
    Q = np.array(Q); parts.append((Q, np.arange(len(Q)).reshape(-1, 4), np.array(C))); V, F, C, _ = join(parts); return mkmesh('con', V, F, mat_, True, C)
def rock(seed, r_=(1, 1, .8), n=26, jag=.35):
    V, F = ball((0, 0, 0), 1, n); q = R(seed).uniform(0, 50, 3); d = fbm(V[:, 0] * 1.6 + q[0], V[:, 1] * 1.6 + V[:, 2] * 1.3 + q[1], 4) + .5 * np.abs(np.sin(V[:, 2] * 3 + q[2] + V[:, 0] * 2)); return V * (1 + jag * (d - .7))[:, None] * r_, F

# ───────────────────────── 5 : le temple sous la pluie ─────────────────────────
def w5():
    X = P.X[5]; r = R(5); fogsetup((.10, .155, .17), .030, 4, height=(0, 22)); sky(lambda n, v, z: n.mix(n.m('MULTIPLY', clouds(n, v, z, .9, .42, .72, -.2, .1), .8), n.mix(n.rampf(z, 0., .6), (.13, .20, .22), (.035, .065, .085)), (.20, .27, .29)), st=1.3)
    G.flash = [(9.0, .9), (9.12, .5), (10.0, .55)]
    def tick(t): f = sum(a * math.exp(-(t - q) * 13) for q, a in G.flash if t >= q); G.wbg.inputs[1].default_value = 1.3 + 5 * f
    G.tick.append(tick)
    st = stone('dalles', lin('#4c5550'), lin('#8a8c7c'), 1.3, (.25, .6), wet=1., brick=((1.25, .95, 1.), .022), moss=lin('#3f5a22') * .6, bump=.8); st2 = stone('murs', lin('#4a5450'), lin('#90907e'), 1.1, (.35, .75), brick=((1.0, 1.0, 2.0), .03), moss=lin('#4a6a24') * .8, bump=1.); st3 = stone('taille', lin('#4a5450'), lin('#8f8c7a'), 1.6, (.3, .7), moss=lin('#4a6a24') * .8, bump=1.)
    # chaussée : dalles irrégulières au-dessus de l'eau
    p = []
    for i, x in enumerate(np.arange(X - 1, X + 34, 1.2)):
        for y in (-1.35, -.45, .45, 1.35): p.append(bev((x + r.uniform(-.02, .02), y, -.16 + r.uniform(-.018, .012)), (.585, .435, .16), .04, r.normal(0, .008)))
    add('chaussee', p, st); V, F = cube((X + 16, 0, -.22), (18, 1.7, .10)); add('lit', [(V, F)], st3, False)
    m, n = newmat('eau'); pos = n('NewGeometry').outputs['Position']; b = n('Bump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .05; tx = n('TexNoise', pos, None, 7., 3., .6); n.set(b, 'Height', tx); s = bsdf(n, (.012, .035, .030), .04, Specular_IOR_Level=.8); n.set(s, 'Normal', b); out(n, s); add('eau', [(np.array([[X - 2, -60, -.42], [X + 140, -60, -.42], [X + 140, 60, -.42], [X - 2, 60, -.42]], float), np.array([[0, 1, 2, 3]]))], m)
    # colonnes, dont certaines brisées, et linteaux
    p = []; tops = []
    for i, x in enumerate(np.arange(X + 1.4, X + 40, 3.9)):
        for sd in (-1, 1):
            h = 5.4 if r.random() < .68 else r.uniform(1.4, 3.6); y = sd * 2.75; p.append(bev((x, y, -.05), (.62, .62, .28), .05)); nz = int(h / .55)
            for k in range(nz): V, F = lathe([(.001, 0), (.42, 0), (.445, .05), (.445, .47), (.42, .52), (.001, .52)], 14, (0, 0, 0)); p.append((V @ rot('z', r.uniform(0, 6))[:3, :3].T + [x + r.normal(0, .012), y + r.normal(0, .012), .2 + k * .53], F))
            if h > 5: p.append(bev((x, y, .2 + nz * .53 + .16), (.66, .66, .17), .05)); tops.append((x, y))
    add('colonnes', p, st3); p = [bev((x + 1.95, y, 5.62), (1.9, .5, .30), .06) for x, y in tops if any(abs(a - x - 3.9) < .1 and b == y for a, b in tops)]; p and add('linteaux', p, st2)
    # deux gardiens de pierre : des chiens assis géants
    for sd in (-1, 1):
        q = [((0, 0, .55), (1.5, 1.2, .55), .12), ((.15, 0, 1.9), (.95, .72, 1.0), .5), ((-.25, 0, 2.9), (.72, .62, .75), .4), ((-.35, 0, 4.05), (.78, .74, .62), .28), ((-1.15, 0, 3.82), (.42, .34, .27), .14), ((-.25, .46, 4.85), (.16, .20, .42), .1), ((-.25, -.46, 4.85), (.16, .20, .42), .1), ((-.85, .40, 1.55), (.24, .22, .62), .14), ((-.85, -.40, 1.55), (.24, .22, .62), .14), ((-1.0, .40, 1.18), (.38, .25, .14), .1), ((-1.0, -.40, 1.18), (.38, .25, .14), .1)]
        add('gardien', [rbox(c, h, r_, 5) for c, h, r_ in q], st3, True, tr(X + 15.8, sd * 4.6, -.3) @ rot('z', sd * .35) @ sc(1.25))
    # pyramide à degrés au fond, entrée éclairée
    p = []
    for k in range(11): s_ = 17 - 1.35 * k; p.append(bev((X + 66 + k * .1, 0, k * 2.1 + .8), (s_, s_ * 1.02, 1.05), .1)); p.append(bev((X + 66 - s_ - .2, 0, k * 2.1 + .3), (1.1, 2.4, 1.05), .08))
    p += [bev((X + 64, 0, 25.4), (3.2, 3.4, 2.0), .1), bev((X + 64, 0, 28.0), (3.8, 4.0, .45), .1), bev((X + 64, 0, 29.4), (2.2, 2.4, 1.0), .1)]; add('pyramide', p, st2); add('feu haut', [cube((X + 60.75, 0, 25.2), (.05, 1.1, 1.5))], mat('fh', (1., .42, .08), emit=14.), False)
    # jungle
    lf = mat('feuille', None, .35, attr=True, trans=.3); tm = [tree_mesh(20 + i, ['#1c4a26', '#2c6a30', '#3f8038', '#16382a'], lf, 9, 7000) for i in range(3)]; ps = [(X + r.uniform(1, 75), r.choice([-1, 1]) * r.uniform(7.5, 34), -.6) for _ in range(120)]; ps = [q for q in ps if abs(q[1]) > 6.8 + .16 * max(0, q[0] - X - 20)]; scatter('jungle', tm, ps, r.integers(0, 3, len(ps)), r.uniform(0, 6, len(ps)), r.uniform(.8, 1.7, len(ps)))
    ps = [(X + r.uniform(0, 30), r.choice([-1, 1]) * r.uniform(1.9, 6.5), -.35) for _ in range(190)]; scatter('fougeres', [fernmesh(i, lf) for i in range(4)], ps, r.integers(0, 4, len(ps)), r.uniform(0, 6, len(ps)), r.uniform(.6, 1.5, len(ps)))
    add('berges', [(*map(lambda a: a, (rock(i, (r.uniform(.5, 1.6), r.uniform(.5, 1.4), r.uniform(.3, .7)), 18)[0] + [X + r.uniform(0, 34), r.choice([-1, 1]) * r.uniform(2.4, 8), -.4], rock(i, n=18)[1])),) for i in range(70)], st3)
    # lianes
    p = []
    for x, y in tops:
        for _ in range(5): a = x + r.uniform(-1.8, 1.8); l = r.uniform(.8, 3.2); q = y - np.sign(y) * r.uniform(.3, .55); p += [(*tube((a, q, 5.4), (a + r.normal(0, .06), q, 5.4 - l), .016, .012, 5, False), lin('#2c4a1c'))] + [(np.array([[a, q, z], [a + .10, q + r.normal(0, .06), z - .05], [a + .02, q, z - .16], [a - .09, q + r.normal(0, .06), z - .06]]), np.array([[0, 1, 2, 3]]), lin('#4a8030') * r.uniform(.6, 1.2)) for z in np.arange(5.3, 5.4 - l, -.13)]
    p and add('lianes', p, lf)
    # torches
    fl = mat('flamme', (1., .36, .06), emit=26., fog=False); ir = mat('fer', (.03, .03, .03), .5, Metallic=.8); fs = []
    for x in (X + 3.4, X + 7.6, X + 11.2, X + 17.2, X + 21):
        for sd in (-1, 1): y = sd * 1.92; add('torche', [tube((x, y, -.2), (x, y, 1.35), .035, .045, 8), (lathe([(.001, 1.3), (.09, 1.33), (.17, 1.52), (.15, 1.54), (.001, 1.45)], 14, (0, 0, 0))[0] + [x, y, 0], lathe([(0, 0)] * 5, 14)[1])], ir); o = obj('flamme', mkmesh('f', *lathe([(.001, 0), (.09, .06), (.11, .15), (.06, .32), (.001, .52)], 12), fl)); L = lamp((x, y, 1.85), 60, (1., .45, .13), .12); fs.append((o, L, x, y, r.uniform(0, 9)))
    def tick2(t):
        for o, L, x, y, ph in fs: k = 1 + .18 * math.sin(t * 23 + ph) + .12 * math.sin(t * 37 + ph * 2); setm(o, tr(x, y, 1.48) @ rot('x', .10 * math.sin(t * 11 + ph)) @ rot('y', .14 * math.sin(t * 9 + ph * 3)) @ sc(1, 1, k)); L.data.energy = 60 * k
    G.tick.append(tick2); sun((-.3, .5, 1), .5, (.6, .8, .9), .5); add_toy(X); add_door(6, stone('porte5', lin('#59564a'), lin('#9c9478'), 2.5, moss=lin('#4a6a24') * .7), mat('bois5', lin('#5a3a20'), .45, bump=(14., .7, 6.)), mat('or5', lin('#d89a3a'), .3, Metallic=1.), (.75, .82, 1.), 4.); return .9
# ───────────────────────── 6 : la montagne enneigée ─────────────────────────
def w6():
    X = P.X[6]; r = R(6); S = np.array([.38, .70, .62]); fogsetup((.40, .52, .82), .0036, 14, (1.15, .70, .50), S, 4.); 
    def sk(n, v, z): d = dotp(n, v, S); c = n.mix(n.rampf(z, .16, .75), n.mix(n.rampf(z, -.02, .20), (1.10, .62, .42), (.60, .50, .72)), (.075, .19, .52)); c = n.mix(n.m('MULTIPLY', n.m('POWER', d, 6.), .8), c, (1.7, .92, .46)); c = n.mix(n.m('MULTIPLY', clouds(n, v, z, 1.5, .50, .70, .03, .2), .8), c, n.mix(n.m('POWER', d, 3.), (.95, .62, .66), (2.2, 1.35, .8))); return addc(n, c, scol(n, (1., .72, .40), n.m('MULTIPLY', n.rampf(d, .9984, .9992), 25.)))
    sky(sk, st=1.); sun(S, 6.5, (1., .70, .44), .012)
    def hgt(x, y):
        xl = x - X; ay = np.abs(y - .5 * np.sin(xl * .25)); side = sm((ay - 1.7) / 1.0) * .34 + .10 * sm((ay - 2) / 3) * (fbm(x * .8, y * .8, 3) - .5) * 4; hill = np.where(y > 0, sm((y - 4) / 26) * (7 * fbm(x * .06 + 3, y * .06, 4) + 2.5), -sm((-y - 5) / 9) * 9 + sm((-y - 60) / 40) * 6); d = np.hypot(xl, y); rid = 1 - np.abs(2 * fbm(x * .0072 + 31.3, y * .0072 + 7, 7) - .98); return side + hill + sm((d - 70) / 210) * (150 * rid ** 1.9 - 8)
    m, n = newmat('neige'); geo = n('NewGeometry'); pos = geo.outputs['Position']; nz = n('SeparateXYZ', geo.outputs['Normal']).outputs[2]; hz = n('SeparateXYZ', pos).outputs[2]; no = n('TexNoise', pos, None, .16, 9., .62); rk = n.m('MULTIPLY', n.m('SUBTRACT', 1., n.rampf(n.m('ADD', nz, n.m('MULTIPLY', n.m('SUBTRACT', no.outputs[0], .5), .5)), .60, .74)), n.rampf(hz, 3., 9.)); c = n.mix(rk, (.84, .88, .96), n.mix(no.outputs[0], (.055, .05, .07), (.20, .17, .18))); b = n('Bump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .03; hh = n.m('ADD', n('TexNoise', pos, None, 5., 6., .6).outputs[0], n.m('MULTIPLY', n('TexNoise', pos, None, 60., 2., .6).outputs[0], .25)); n.set(b, 'Height', hh)
    s = bsdf(n, c, n.mix(rk, (.55, .55, .55), (.9, .9, .9)), Subsurface_Weight=0.); n.set(s, 'Normal', b); sp = n('TexNoise', pos, None, 190., 0., .5); gl = n('Emission', (1., .85, .7), n.m('MULTIPLY', n.rampf(sp.outputs[0], .76, .80), n.m('MULTIPLY', n.m('SUBTRACT', 1., rk), 1.2))); out(n, n('AddShader', s, gl))
    xs = np.concatenate([np.arange(X - 2, X + 34, .12)]); ys = np.concatenate([-np.geomspace(3, 26, 90)[::-1], np.linspace(-2.95, 2.95, 74), np.geomspace(3, 34, 100)]); A, B = np.meshgrid(xs, ys, indexing='ij'); Z = hgt(A, B); q = np.random.default_rng(1)
    for i in range(60):  # traces de pas
        x0 = X - 1 + i * .42; y0 = .16 * math.sin(i) * .3 + (.12 if i % 2 else -.12); Z -= .055 * np.exp(-(((A - x0) / .07) ** 2 + ((B - y0) / .055) ** 2) ** 2)
    add('sol', [gridm(A, B, Z)], m); an, rr = np.meshgrid(np.linspace(-1.5, 1.5, 460), np.geomspace(27, 900, 330), indexing='ij'); A, B = X + 4 + rr * np.cos(an), rr * np.sin(an); add('loin', [gridm(A, B, hgt(A, B) - 2.2 * (1 - sm((rr - 30) / 14)))], m).visible_shadow = False
    lf = mat('sapin', None, .6, attr=True, trans=.15); cm = [conifer(30 + i, lf, 6.5, .92) for i in range(4)] + [conifer(40 + i, lf, 6.5, .92, 9, .4) for i in range(3)]; ps, ids, scs = [], [], []
    for _ in range(5200):
        far = r.random() < .85; x = X + (r.uniform(2, 36) if not far else r.uniform(10, 260)); y = r.uniform(-9, 26) if not far else r.uniform(-190, 190)
        if abs(y) < 3.4 + .05 * (x - X) or 0 < y < 13 + .1 * (x - X) and x < X + 40 and r.random() < .86 or fbm(np.array(x * .03), np.array(y * .03), 3) < .42 and far: continue
        if not far and any((x - a) ** 2 + (y - b) ** 2 < 3.2 for a, b, _ in ps[-200:]): continue
        z = float(hgt(np.array(x), np.array(y)))
        if z > 40: continue
        ps.append((x, y, z - .12)); ids.append(r.integers(0, 4) if x - X < 45 else 4 + r.integers(0, 3)); scs.append(r.uniform(.45, 1.15) if not far else r.uniform(.8, 1.6))
    scatter('sapins', cm, ps, ids, r.uniform(0, 6, len(ps)), scs); st = stone('roc', lin('#4a4450'), lin('#8a7f88'), 1.5, bump=1., moss=np.array([.84, .88, .96]))
    add('rochers', [(rock(i, tuple(r.uniform(.4, 1.3, 3) * [1, 1, .8]), 20)[0] + [(a := X + r.uniform(1, 34)), (b_ := r.choice([-1, 1]) * r.uniform(2.6, 6.5)), float(hgt(np.array(a), np.array(b_))) + .05], rock(i, n=20)[1]) for i in range(34)], st)
    # chalet allumé, cairns, fanions
    wd = mat('rondins', lin('#5a3420'), .7, bump=(9., .8, 6.)); sn = mat('neige2', (.84, .88, .96), .6, bump=(4., .5, 4.)); w_ = mat('vitre', (1., .52, .16), emit=9.); cx, cy = X + 19, 9.; cz = float(hgt(np.array(cx), np.array(cy))) - .1; p = [(tube((-2.3, -1.8, .15 + i * .26), (2.3, -1.8, .15 + i * .26), .14, .14, 8)) for i in range(9)] + [(tube((-2.0, -2.1, .28 + i * .26), (-2.0, 2.1, .28 + i * .26), .14, .14, 8)) for i in range(9)] + [cube((0, 0, 1.2), (1.95, 1.75, 1.2))]
    V = np.array([[-2.0, -1.8, 2.4], [-2.0, 1.8, 2.4], [-2.0, 0, 4.1], [2., -1.8, 2.4], [2., 1.8, 2.4], [2., 0, 4.1]]); p.append((V, np.array([[0, 1, 2, 2], [3, 5, 4, 4]]))); M = tr(cx, cy, cz) @ rot('z', -.35); add('chalet', p, wd, True, M); rf = []
    for sd in (-1, 1): V, F = bev((0, 0, 0), (2.6, 1.42, .16), .12); V = V @ rot('x', -sd * .755)[:3, :3].T + [0, sd * 1.05, 3.36]; rf.append((V, F))
    add('toit', rf, sn, True, M); add('fenetres', [cube((-2.16, .6, 1.4), (.02, .34, .36)), cube((-2.16, -.8, 1.4), (.02, .34, .36)), cube((-.8, -1.97, 1.4), (.36, .02, .36)), cube((.8, -1.97, 1.4), (.36, .02, .36))], w_, False, M); lamp((M @ [-2.8, 0, 1.4, 1])[:3], 70, (1., .5, .18), .3)
    p = []; fc = ['#e8413a', '#ffd23a', '#3a9be8', '#ffffff', '#3ab86a']
    for i in range(3):
        a, b_ = np.array([X + 4.8 + i * 9, 2.7, 2.6]), np.array([X + 8.3 + i * 9, -2.7, 2.7]); [p.append((*tube((*q[:2], -.2), q + [0, 0, .08], .04, .03, 7), lin('#4a3020'))) for q in (a, b_)]
        for j in range(17): u, v = j / 17, (j + 1) / 17; q = lambda u: a * (1 - u) + b_ * u - [0, 0, 1.5 * u * (1 - u)]; p.append((*tube(q(u), q(v), .008, .008, 4, False), (.1, .1, .1))); c0, c1 = q(u + .008), q(v - .008); w = r.normal(0, .06, 3); p.append((np.array([c0, c1, c1 + w - [0, 0, .24], c0 + w - [0, 0, .24]]), np.array([[0, 1, 2, 3]]), lin(fc[j % 5])))
    add('fanions', p, mat('tissu', None, .8, attr=True, trans=.4)); add_dog(0, clip=X); add_door(7, mat('bois6', lin('#6a3e22'), .55, bump=(10., .8, 6.)), mat('rouge6', lin('#b8322a'), .45, bump=(16., .35, 6.)), mat('or6', lin('#f0b84a'), .25, Metallic=1.), (.62, .30, 1.), 1.6); return .35
# ───────────────────────── 7 : la cité de nuit ─────────────────────────
def w7():
    X = P.X[7]; r = R(7); fogsetup((.085, .035, .16), .016, 6, height=(0, 60)); sky(lambda n, v, z: n.mix(n.rampf(z, -.05, .5), (.16, .055, .26), (.008, .010, .035)), st=1.)
    m, n = newmat('bitume'); pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, .55, 4., .55); pd = n.rampf(no.outputs[0], .40, .56); gr = n('TexNoise', pos, None, 34., 4., .7); b = n('Bump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .012; n.set(b, 'Height', n.mix(pd, gr.outputs[0], (.5, .5, .5))); s = bsdf(n, n.mix(pd, (.028, .028, .034), (.008, .008, .012)), n.mix(pd, (.34, .34, .34), (.035, .035, .035)), Specular_IOR_Level=.7); n.set(s, 'Normal', b); out(n, s); add('rue', [(np.array([[X - 2, -4.2, 0], [X + 160, -4.2, 0], [X + 160, 4.2, 0], [X - 2, 4.2, 0]], float), np.array([[0, 1, 2, 3]]))], m)
    pv = stone('trottoir', (.045, .045, .055), (.10, .095, .11), 2., (.12, .4), brick=((1.6, 1.6, 1.), .02), wet=.6, bump=.4); add('trottoirs', [bev((X + 60, sd * 5.7, .0), (64, 1.5, .15), .03) for sd in (-1, 1)], pv); add('lignes', [cube((X + 1 + i * 3, sd * 2.2, .003), (.8, .05, .003)) for i in range(40) for sd in (-1, 1)], mat('ligne', (.7, .72, .75), .3), False)
    # façades : fenêtres allumées par bruit cellulaire
    def fac(name, c, wc, dens, sx, sz): m, n = newmat(name); uv = n('Attribute', attribute_name='col').outputs['Color']; q = n('SeparateXYZ', uv); u, v = n.m('MULTIPLY', q.outputs[0], sx), n.m('MULTIPLY', q.outputs[1], sz); wn_ = n('TexWhiteNoise', n('CombineXYZ', n.m('FLOOR', u), n.m('FLOOR', v), q.outputs[2])); fu, fv = n.m('FRACT', u), n.m('FRACT', v); w = n.m('MULTIPLY', n.m('MULTIPLY', n.m('GREATER_THAN', fu, .14), n.m('LESS_THAN', fu, .86)), n.m('MULTIPLY', n.m('GREATER_THAN', fv, .22), n.m('LESS_THAN', fv, .84))); on = n.m('MULTIPLY', w, n.m('LESS_THAN', wn_.outputs[0], dens)); cc = n.mix(n('SeparateXYZ', wn_.outputs[1]).outputs[1], wc[0], wc[1]); s = bsdf(n, n.mix(w, c, (.01, .012, .02)), n.mix(w, (.5, .5, .5), (.06, .06, .06))); out(n, n('AddShader', s, n('Emission', cc, n.m('MULTIPLY', on, n.m('ADD', .5, n.m('MULTIPLY', n('SeparateXYZ', wn_.outputs[1]).outputs[2], 2.2)))))); return m
    fm = [fac('f1', (.05, .05, .07), ((1., .55, .22), (1., .8, .5)), .34, 1 / 1.3, 1 / 1.6), fac('f2', (.03, .035, .06), ((.25, .65, 1.), (.6, .9, 1.)), .30, 1 / .9, 1 / 1.5), fac('f3', (.07, .04, .07), ((1., .25, .7), (1., .7, .45)), .26, 1 / 1.7, 1 / 1.7)]; B = [[], [], []]
    def bld(x, y, dx, dy, h, k, z=0.):
        sd = r.random(); c = np.array([x, y]); C = [(-dx, -dy), (dx, -dy), (dx, dy), (-dx, dy)]
        for i in range(4): a, b_ = C[i], C[(i + 1) % 4]; L_ = math.dist(a, b_); V = np.array([[*(c + a), z], [*(c + b_), z], [*(c + b_), z + h], [*(c + a), z + h]]); B[k].append((V, np.array([[0, 1, 2, 3]]), np.array([[0, 0, sd + i * .1], [L_, 0, sd + i * .1], [L_, h, sd + i * .1], [0, h, sd + i * .1]])))
        B[k].append((np.array([[*(c + q), z + h] for q in C]), np.array([[0, 1, 2, 3]]), np.tile([0, 0, sd], (4, 1))))
    fronts = []
    for sd in (-1, 1):
        x = X - 3
        while x < X + 120: d = r.uniform(3.6, 6.5); h = r.uniform(11, 30) if x < X + 45 else r.uniform(18, 48); y = sd * (7.3 + 5); k = int(r.integers(0, 3)); bld(x + d / 2, y, d / 2 - .1, 5, h, k); r.random() < .5 and bld(x + d / 2, y + sd * 1, d / 2 - .9, 3.4, r.uniform(4, 12), k, h); fronts.append((x, d, h, sd)); x += d
    for i in range(46): a = r.uniform(-.7, .7); q = r.uniform(125, 300); bld(X + q * math.cos(a), q * math.sin(a), r.uniform(5, 11), r.uniform(5, 11), r.uniform(45, 150), int(r.integers(0, 3)))
    [add(f'im{k}', B[k], fm[k], False) for k in range(3)]
    # enseignes au néon
    NC = [(1., .015, .30), (.0, .55, 1.), (1., .18, .01), (.10, 1., .12), (.42, .03, 1.), (1., .60, .04)]; nm = [mat(f'neon{i}', c, emit=3.4) for i, c in enumerate(NC)]; dk = mat('caisson', (.012, .012, .018), .25); words = ['PIXEL', 'ARCADE', 'OPEN', 'BONES', 'LEVEL 7', 'GOOD BOY', 'HOTEL', 'RAMEN', '24H', 'PLAY', 'WOOF', 'CAFE']; hx = 0
    def label(s, M, k, size):
        cu = bpy.data.curves.new('txt', 'FONT'); cu.body = s; cu.size = size; cu.align_x, cu.align_y = 'CENTER', 'CENTER'; cu.extrude = .015; cu.bevel_depth = .008; cu.materials.append(nm[k]); o = obj('txt', cu); setm(o, M)
    face = np.array([[0, 0, -1, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])  # texte lu depuis la caméra (regard vers +x)
    for i, (x, d, h, sd) in enumerate(fronts):
        if x > X + 62: continue
        for q in range(2):
            k = int(r.integers(0, 6)); z = r.uniform(3.6, 5.2) + q * 3.4; w = words[hx % len(words)]; hx += 1; y = sd * r.uniform(5.7, 6.2); xx = x + r.uniform(.4, d - .4)
            if r.random() < .55: L_ = .30 * len(w) + .3; add('panneau', [bev((xx, y, z), (.09, L_ / 2 + .1, .42), .05)], dk); label(w, tr(xx - .13, y, z) @ face, k, .62); add('tube', [tube((xx - .11, y - L_ / 2, z + s_ * .36), (xx - .11, y + L_ / 2, z + s_ * .36), .018, .018, 6) for s_ in (-1, 1)], nm[(k + 1) % 6])
            else: n_ = len(w); H_ = .52 * n_; add('panneau', [bev((xx, y, z + .6), (.09, .36, H_ / 2 + .12), .05)], dk); [label(ch, tr(xx - .13, y, z + .6 + H_ / 2 - .52 * (j + .5)) @ face, k, .6) for j, ch in enumerate(w)]
        if r.random() < .8: add('vitrine', [cube((x + d / 2, sd * 7.26, 1.6), (d / 2 - .5, .03, 1.1))], mat('v', NC[int(r.integers(0, 6))], emit=.55), False)
        add('liseres', [tube((x + .2, sd * 7.2, 3.1), (x + d - .2, sd * 7.2, 3.1), .03, .03, 6)], nm[int(r.integers(0, 6))])
    # os géant en hologramme, écran géant, câbles, voitures volantes
    hl, n = newmat('holo'); z = n('SeparateXYZ', n('NewGeometry').outputs['Position']).outputs[2]; f = n('LayerWeight', .35); s = n('MixShader', n.m('ADD', .15, n.m('MULTIPLY', n.m('MULTIPLY', f.outputs['Facing'], .8), n.m('ADD', .6, n.m('MULTIPLY', n.m('SINE', n.m('MULTIPLY', z, 34.)), .4)))), n('BsdfTransparent'), n('Emission', (.02, .60, 1.), 1.6)); n('OutputMaterial', s); bone = [tube((-1.6, 0, 0), (1.6, 0, 0), .45, .45, 20)] + [ball((sx * 1.8, 0, sz * .45), .62, 24) for sx in (-1, 1) for sz in (-1, 1)]; hb = add('os', bone, hl); hr = add('anneau', [tube((3.4 * math.cos(a), 3.4 * math.sin(a), 0), (3.4 * math.cos(a + .1), 3.4 * math.sin(a + .1), 0), .03, .03, 6, False) for a in np.arange(0, 6.28, .1)], nm[0])
    cars = []; cb = mat('carlingue', (.02, .025, .04), .2, Metallic=.6)
    for i in range(12): sd = i % 2 * 2 - 1; c = [add('auto', [rbox((0, 0, 0), (1.5, .7, .22), .2, 4), rbox((-.1, 0, .28), (.8, .56, .24), .2, 4)], cb), add('phares', [cube((sd * 1.5, .45, 0), (.03, .14, .05)), cube((sd * 1.5, -.45, 0), (.03, .14, .05))], mat('ph', (1., .95, .8) if sd < 0 else (1., .04, .03), emit=9.), False), add('sous', [cube((0, y_, -.23), (1.2, .035, .015)) for y_ in (-.5, .5)], mat('dessous', NC[1 + i % 4], emit=4.), False)]; cars.append((c, sd, r.uniform(0, 80), sd * r.uniform(1.0, 3.8), r.uniform(6.5, 19), r.uniform(9, 17)))
    def tick(t):
        setm(hb, tr(X + 27, 0, 10.5) @ rot('z', 1.57 + t * 1.6) @ rot('y', .35)); setm(hr, tr(X + 27, 0, 10.5) @ rot('x', .3) @ rot('z', t))
        for c, sd, x0, y, z, v in cars: x = X + 4 + (x0 - sd * -v * (t - 12)) % 80; [setm(q, tr(x, y, z + .15 * math.sin(t * 2 + x0))) for q in c]
    G.tick.append(tick); add('cables', [tube((x + j * .8, -7 + 14 * u, 8.8 - 5.6 * u * (1 - u) * .5), (x + j * .8, -7 + 14 * (u + .1), 8.8 - 5.6 * (u + .1) * (.9 - u) * .5), .014, .014, 5, False) for x in np.arange(X + 2, X + 50, 7.) for j in range(2) for u in np.arange(0, 1, .1)], dk)
    for i in range(7): x = X + 2 + i * 5.2; k = i % 6; [lamp((x + sd, sd * 4.9, 4.4), 190, NC[(k + (sd > 0) * 1) % 6], .4) for sd in (-1, 1)]
    add_dog(26000, clip=X); key((1., .70, .50), 42); key((.9, .1, .6), 30, (.6, -1.4, 1.4), .3); add_door(8, mat('metal7', (.03, .032, .045), .25, Metallic=.9), mat('laque7', (.05, .02, .09), .15, Coat_Weight=1.), mat('or7', (.9, .8, 1.), .2, Metallic=1.), (.05, .55, .75), 3., 'modern'); o = P.DW / 2 + .15; x = P.X[8] - .17; add('neon porte', [tube((x, -o, 0), (x, -o, P.DH + .15), .03, .03, 8), tube((x, o, 0), (x, o, P.DH + .15), .03, .03, 8), tube((x, -o, P.DH + .15), (x, o, P.DH + .15), .03, .03, 8)], nm[1]); return .5
# ───────────────────────── 8 : le fond de la mer ─────────────────────────
def jelly(r, mb, mt, big=1.):
    n_, m_ = 28, 14; a = np.arange(n_) / n_ * TAU; u = np.linspace(0, 1, m_); A, U = np.meshgrid(a, u, indexing='ij'); rr = np.sin(U * 1.95) ** .8 * (1 + .05 * np.cos(A * 8) * U ** 3); z = np.cos(U * 1.9) * .85; V = np.stack([rr * np.cos(A), rr * np.sin(A), z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(n_), np.arange(m_ - 1), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (i + 1) % n_; F = np.stack([i * m_ + j, k * m_ + j, k * m_ + j + 1, i * m_ + j + 1], 1); T_ = []
    for q in range(22):
        b = r.uniform(0, TAU); rad = r.uniform(.55, .95) if q > 6 else r.uniform(.05, .3); L = r.uniform(1.6, 4.4) if q > 6 else r.uniform(1.6, 2.6); w = .02 if q > 6 else .11; ph = r.uniform(0, 6); p = [np.array([rad * math.cos(b) + .13 * math.sin(v * 5 + ph) * v, rad * math.sin(b) + .13 * math.cos(v * 4 + ph) * v, -.25 - L * v]) for v in np.linspace(0, 1, 16)]
        for v in range(15): s = np.array([math.cos(b + v * .3), math.sin(b + v * .3), 0]) * w * (1 - .6 * v / 15); T_.append((np.array([p[v] - s, p[v] + s, p[v + 1] + s, p[v + 1] - s]), np.array([[0, 1, 2, 3]])))
    q = [(V, F, (1, 1, 1), 0)] + [(*x, (1, 1, 1), 1) for x in T_]; V, F, C, I = join(q); return mkmesh('meduse', V * big, F, None, True, C, [mb, mt], I)
def w8():
    X = P.X[8]; r = R(8); S = np.array([.35, -.25, 1.]); fogsetup((.003, .070, .165), .050, 3, (.015, .30, .42), (.5, -.1, .85), 4.); sky(lambda n, v, z: n.mix(n.rampf(z, .0, .95), (.003, .070, .165), (.03, .55, .70)), st=.55); sun(S, 3.0, (.45, .92, 1.), .05)
    # caustiques : lumière dansante, animée
    phase = []
    def caust(n, pos): w = n('Value'); phase.append(w); o = None
    m, n = newmat('sable'); pos = n('NewGeometry').outputs['Position']; w = n('Value'); phase.append(w.outputs[0]); wp = n('TexNoise', pos, None, 1.1, 2., .5); pp = n('VectorMath', pos, n('VectorMath', wp.outputs[1], (.9, .9, .9), operation='MULTIPLY'), operation='ADD'); cc = None
    for sc_, sp_ in ((1.25, 1.), (1.9, -.8)): v = n('TexVoronoi', n('VectorMath', pp, n('CombineXYZ', n.m('MULTIPLY', w, .22 * sp_), n.m('MULTIPLY', w, .16), n.m('MULTIPLY', w, .55 * sp_)), operation='ADD'), None, sc_, feature='SMOOTH_F1'); q = n.m('POWER', v.outputs[0], 4.5); cc = q if cc is None else n.m('ADD', cc, q)
    s = n('SeparateXYZ', pos); rp = n.m('SINE', n.m('ADD', n.m('MULTIPLY', s.outputs[0], 17.), n.m('MULTIPLY', wp.outputs[0], 14.))); no = n('TexNoise', pos, None, 2., 6., .6); b = n('Bump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = .035; n.set(b, 'Height', n.m('ADD', n.m('MULTIPLY', rp, .5), n.m('MULTIPLY', no.outputs[0], 1.5))); c = n.mix(no.outputs[0], (.24, .19, .12), (.55, .47, .30)); bs = bsdf(n, c, .8); n.set(bs, 'Normal', b); out(n, n('AddShader', bs, n('Emission', (.45, 1., .92), n.m('MULTIPLY', cc, .95))))
    gh = lambda x, y: sm((np.abs(y) - 2) / 9) * (4.5 * fbm(x * .12 + 3, y * .12 + 9, 4) - .4) + .10 * fbm(x * .7, y * .7, 3); A, B = np.meshgrid(np.arange(X - 2, X + 70, .3), np.concatenate([-np.geomspace(2.2, 40, 60)[::-1], np.linspace(-2, 2, 21), np.geomspace(2.2, 40, 60)]), indexing='ij'); add('fond', [gridm(A, B, gh(A, B) - .06)], m)
    lf = mat('corail', None, .55, attr=True, trans=.12, bump=(60., .6, 3.)); cols = ['#ff4d6a', '#ff8a3c', '#ffc23c', '#c04dff', '#ff6ac8', '#48e0c0', '#ff3a3a', '#7a6aff']
    def branch(seed, c):
        q = R(seed); P_ = []
        def go(a, d, l, rad, dep):
            b_ = a + d * l; P_.append((*tube(a, b_, rad, rad * .8, 7), lin(c) * (1 + .25 * (4 - dep)) + (.12 if dep == 0 else 0)))
            if dep: [go(b_, (e := d + q.normal(0, .55, 3) + [0, 0, .25]) / np.linalg.norm(e), l * q.uniform(.7, .92), rad * .78, dep - 1) for _ in range(3 if dep > 2 else 2)]
        for _ in range(4): d = q.normal(0, .5, 3) + [0, 0, 1]; go(np.zeros(3), d / np.linalg.norm(d), .26, .055, 4)
        V, F, C, _ = join(P_); return mkmesh('corail', V, F, lf, True, C)
    def fan(seed, c):
        q = R(seed); P_ = []
        for i in range(30): a = q.uniform(-1.1, 1.1); L = q.uniform(.7, 1.3); p = [np.array([.04 * math.sin(u * 5 + i), math.sin(a * u ** .7) * L * u, math.cos(a * u) * L * u]) for u in np.linspace(0, 1, 9)]; P_ += [(*tube(p[j], p[j + 1], .018 * (1 - j / 11), .018 * (1 - (j + 1) / 11), 5, False), lin(c) * (.7 + .5 * j / 9)) for j in range(8)]
        for h in np.linspace(.25, 1.15, 16): P_ += [(*tube((.02, math.sin(a) * h, math.cos(a) * h), (.02, math.sin(a + .09) * h, math.cos(a + .09) * h), .007, .007, 4, False), lin(c) * .9) for a in np.arange(-1, 1, .09)]
        V, F, C, _ = join(P_); return mkmesh('gorgone', V, F, lf, True, C)
    def brain(seed, c): V, F = rock(seed, (.6, .6, .45), 48, .15); return mkmesh('cerveau', V, F, lf, True, lin(c) * (.7 + .5 * (np.sin(V[:, 0] * 38 + 5 * np.sin(V[:, 1] * 17)) > 0)[:, None]))
    def tubes(seed, c): q = R(seed); V, F, C, _ = join([(lathe([(.05, 0), (.08, h), (.105, h + .03), (.07, h + .02), (.05, h * .4)], 12, (0, 0, 0))[0] + [*q.normal(0, .17, 2), 0], lathe([(0, 0)] * 5, 12)[1], lin(c) * q.uniform(.7, 1.2)) for h in q.uniform(.3, 1.1, 11)]); return mkmesh('eponge', V, F, lf, True, C)
    pr = [branch(i, cols[i]) for i in range(5)] + [fan(i + 9, cols[(i * 3 + 1) % 8]) for i in range(4)] + [brain(i + 20, cols[(i * 2 + 5) % 8]) for i in range(3)] + [tubes(i + 30, cols[(i * 3 + 2) % 8]) for i in range(3)]; ps = []
    for _ in range(2600):
        x, y = X + r.uniform(-.5, 42), r.choice([-1, 1]) * (1.75 + 12 * r.random() ** 1.5)
        if len(ps) < 420 and all((x - a) ** 2 + (y - b_) ** 2 > .30 for a, b_, _ in ps): ps.append((x, y, float(gh(np.array(x), np.array(y))) - .08))
    scatter('coraux', pr, ps, r.integers(0, len(pr), len(ps)), r.uniform(0, 6, len(ps)), [r.uniform(.6, 1.15) * (1 + .10 * max(0, abs(p[1]) - 2)) for p in ps])
    st = stone('recif', lin('#2a4a50'), lin('#6a7a68'), 1.2, bump=1., moss=lin('#8a4a7a')); add('recif', [(lambda V, F, x, y, s_: (V * s_ + [x, y, gh(np.array(x), np.array(y)) - .3], F))(*rock(i + 50, (1, .9, 1.3), 30, .6), X + r.uniform(1, 45), r.choice([-1, 1]) * r.uniform(5, 13), r.uniform(1, 3.2)) for i in range(26)], st)
    # laminaires
    def kelp(seed):
        q = R(seed); P_ = []; H = 9
        for i in range(3):
            o = q.normal(0, .3, 2); f = lambda z: np.array([o[0] + .5 * math.sin(z * .55 + i), o[1] + .4 * math.cos(z * .45 + i * 2), z]); P_ += [(*tube(f(z), f(z + .3), .025, .025, 5, False), lin('#4a6a1c')) for z in np.arange(0, H, .3)]
            for z in np.arange(.4, H, .16): a = q.uniform(0, 6.28); d = np.array([math.cos(a), math.sin(a), .5]); s_ = np.array([-d[1], d[0], .2]); p = f(z); L = q.uniform(.6, 1.0); P_.append((np.array([p, p + d * L * .3 + s_ * .09, p + d * L * .7 + s_ * .07, p + d * L - [0, 0, .12], p + d * L * .7 - s_ * .07, p + d * L * .3 - s_ * .09]), np.array([[0, 1, 5, 5], [1, 2, 4, 5], [2, 3, 4, 4]]), lin('#7a9a24') * q.uniform(.6, 1.3)))
        V, F, C, _ = join(P_); return mkmesh('laminaire', V, F, lf, True, C)
    ps = [(X + r.uniform(1, 50), r.choice([-1, 1]) * r.uniform(4.2, 16), .3) for _ in range(75)]; scatter('laminaires', [kelp(i) for i in range(3)], ps, r.integers(0, 3, len(ps)), r.uniform(0, 6, len(ps)), r.uniform(.7, 1.4, len(ps)))
    # méduses lumineuses
    def jm(c, e): m, n = newmat('cloche'); f = n('LayerWeight', .30).outputs['Facing']; n('OutputMaterial', n('MixShader', n.m('ADD', .16, n.m('MULTIPLY', n.m('POWER', f, 1.6), .84), cl=True), n('BsdfTransparent'), n('Emission', n.mix(f, tuple(np.array(c) * .6), tuple(np.array(c) * 1.0 + .10)), e))); return m
    jc = [(1., .16, .55), (.15, .55, 1.), (1., .45, .12), (.55, .20, 1.), (.12, .95, .80)]; JM = [jelly(r, jm(tuple(np.array(c) ** 1.5), 2.0), jm(tuple(np.array(c) ** 1.5), 1.2)) for c in jc]; js = []
    for i in range(64):
        x, y, z = X + r.uniform(4, 44), r.uniform(-9, 9), r.uniform(2.2, 13)
        if abs(y) < 2.0 and z < 5.2: z += 3.8
        js.append((obj('m', JM[i % 5]), x, y, z, r.uniform(.25, .85) * (1 + .03 * (x - X)), r.uniform(0, 6)))
    js.append((obj('m', JM[0]), X + 15.5, -3.1, 6.6, 1.55, 1.)); js.append((obj('m', JM[1]), X + 9.8, 2.7, 4.7, .75, 3.)); [lamp((x, y, z), 60 * s_, jc[k % 5], .4) for k, (o, x, y, z, s_, _) in enumerate(js) if x < X + 22]
    # tortue géante
    sh, n = newmat('ecaille'); at = n('TexCoord').outputs['Object']; v = n('TexVoronoi', at, None, 2.1, feature='DISTANCE_TO_EDGE'); c = n.mix(n.rampf(v.outputs[0], .02, .10), (.35, .24, .09), n.mix(n('TexNoise', at, None, 6., 5., .7).outputs[0], (.05, .09, .035), (.22, .17, .05))); s = bsdf(n, c, .45); b = n('Bump'); b.inputs['Strength'].default_value = 1.; n.set(b, 'Height', n.rampf(v.outputs[0], .0, .12)); n.set(s, 'Normal', b); out(n, s); V, F = ball((0, 0, 0), (1.5, 1.2, .55), 40); V[:, 2] = np.where(V[:, 2] < 0, V[:, 2] * .45, V[:, 2]); tb = add('carapace', [(V, F)], sh); sk_ = mat('peau', lin('#5a6a40'), .6, bump=(14., .9, 2.)); th = add('tete', [ball((1.75, 0, .02), (.42, .27, .25), 20), tube((1.2, 0, 0), (1.7, 0, 0), .22, .2, 12)], sk_); fl = []; tl = [lamp((0, 0, 0), 130, (.8, 1., .75), .5) for _ in range(2)]
    for sd in (-1, 1): fl += [(add('nageoire', [ball((0, sd * .95, 0), (.34, 1.05, .07), 20)], sk_), sd, (.95, sd * .75, 0), -.55), (add('nageoire', [ball((0, sd * .42, 0), (.24, .5, .06), 16)], sk_), sd, (-1.15, sd * .7, 0), -.9)]
    # poissons
    fm = mat('poisson', None, .3, attr=True); V, F = ball((0, 0, 0), (.17, .035, .07), 14); fish = []
    for c in ('#ffb31f', '#3ac0ff', '#ff5a4a'): p = [(V, F, lin(c)), (np.array([[-.15, 0, 0], [-.27, 0, .08], [-.23, 0, 0], [-.27, 0, -.08]]), np.array([[0, 1, 2, 3]]), lin(c) * .8)]; a, b_, c_, _ = join(p); fish.append(mkmesh('poisson', a, b_, fm, True, c_))
    sch = []
    for i in range(110): g_ = i % 4; sch.append((obj('p', fish[g_ % 3]), g_, r.normal(0, .8, 3) * [1.5, .8, .5], r.uniform(.8, 1.5), r.uniform(0, 6)))
    GC = [(X + 7, -2.6, 2.0, 1.1), (X + 12, 3.2, 3.5, -1.2), (X + 10, 0.4, 5.1, 1.3), (X + 17, -4, 2.2, -.9)]
    # rayons venus de la surface
    m, n = newmat('rayon'); uv = n('SeparateXYZ', n('Attribute', attribute_name='col').outputs['Color']); e = n.m('MULTIPLY', n.m('MULTIPLY', n.m('SINE', n.m('MULTIPLY', uv.outputs[0], 3.1416)), n.m('POWER', uv.outputs[1], 1.4)), .11); n('OutputMaterial', n('AddShader', n('BsdfTransparent'), n('Emission', (.25, .95, 1.), e))); Q = []
    for i in range(34): x, y = X + r.uniform(4, 40), r.uniform(-10, 10); w_ = r.uniform(.25, 1.1); t0, b0 = np.array([x + 5, y - 3.4, 15]), np.array([x, y, 0]); s_ = np.array([.2, 1, 0]) * w_; Q.append((np.array([b0 - s_ * 1.5, b0 + s_ * 1.5, t0 + s_, t0 - s_]), np.array([[0, 1, 2, 3]]), np.array([[0, .02, 0], [1, .02, 0], [1, 1, 0], [0, 1, 0]])))
    o = add('rayons', Q, m, False); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    def tick(t):
        for w in phase: w.default_value = t * 1.5
        for o, x, y, z, s_, ph in js: k = math.sin(t * 3 + ph); setm(o, tr(x + .15 * math.sin(t + ph), y, z + .16 * math.sin(t * 3 + ph - .9) + .25 * (t - 13)) @ rot('x', .16 * math.sin(ph * 3)) @ rot('y', .2 * math.sin(ph)) @ sc(s_ * (1 + .09 * k), s_ * (1 + .09 * k), s_ * (1 - .10 * k)))
        M = tr(X + 13.5 - 1.1 * (t - 13), 2.6 - 1.1 * (t - 13.2), 5.0 + .12 * math.sin(t * 2)) @ rot('z', math.pi + .85) @ rot('x', -.32) @ sc(1.05); setm(tb, M); setm(th, M); x_ = M[:3, 3]; setm(tl[0], tr(x_[0] - 2.6, x_[1] - .6, x_[2] + .2)); setm(tl[1], tr(x_[0] - 1.2, x_[1] + 1.8, x_[2] - 1.5))
        for o, sd, p, a in fl: setm(o, M @ tr(*p) @ rot('z', sd * a) @ rot('x', sd * (.10 + .55 * math.sin(t * 3.0 + (0 if p[0] > 0 else 1.5)))))
        for o, g_, d, s_, ph in sch: gx, gy, gz, vv = GC[g_]; setm(o, tr(gx + d[0], gy + d[1] + vv * 1.2 * (t - 13.8), gz + d[2] + .08 * math.sin(t * 3 + ph)) @ rot('z', math.copysign(1.57, vv) + .25 * math.sin(t * 13 + ph)) @ sc(s_))
    G.tick.append(tick); add_dog(70000, clip=X); add_door(9, stone('porte8', lin('#4a6a66'), lin('#a8a890'), 2.2, moss=lin('#a04a7a')), mat('bois8', lin('#2a6a72'), .5, bump=(12., .9, 6.)), mat('or8', lin('#e0a84a'), .35, Metallic=1.), (1., .62, .24), 5.); key((1., .74, .52), 150, (-1.9, .9, 1.9)); return .45
# ───────────────────────── 9 : la cathédrale de lumière ─────────────────────────
def w9():
    X = P.X[9]; r = R(9); S = np.array([.16, .80, .62]); fogsetup((.30, .16, .085), .012, 6); sky(lambda n, v, z: n.mix(n.rampf(z, 0, 1), (.62, .42, .30), (.42, .38, .46)), st=.16); sun(S, 24., (1., .86, .66), .006); YW = 5.2; BAY_ = 3.6
    st = stone('calcaire', lin('#b89a74'), lin('#e6d2ae'), 1.6, (.45, .8), brick=((1.1, 1.1, 1.9), .012), bump=.35); st0 = stone('nervure', lin('#c2a47c'), lin('#ead8b4'), 2.2, (.45, .8), bump=.3)
    # sol : damier de marbre poli sous un film d'eau
    m, n = newmat('marbre'); pos = n('NewGeometry').outputs['Position']; ck = n('TexChecker', n('VectorMath', pos, (.005, .005, .3), operation='ADD'), None, None, 1. / .9); no = n('TexNoise', pos, None, 1.5, 9., .66); no.inputs['Distortion'].default_value = 1.6; ve = n.m('POWER', n.m('SUBTRACT', 1., n.m('ABSOLUTE', n.m('SUBTRACT', n.m('MULTIPLY', no.outputs[0], 2.), 1.))), 9.); c = n.mix(ck.outputs[1], n.mix(ve, (.62, .55, .45), (.32, .25, .2)), n.mix(ve, (.045, .03, .03), (.35, .25, .16))); b = n('Bump'); b.inputs['Strength'].default_value = .05; b.inputs['Distance'].default_value = .02; n.set(b, 'Height', n('TexNoise', pos, None, 2.5, 2., .5)); s = bsdf(n, c, .055, Specular_IOR_Level=.85); n.set(s, 'Normal', b); out(n, s); add('sol', [(np.array([[X - 2, -9, 0], [X + 60, -9, 0], [X + 60, 9, 0], [X - 2, 9, 0]], float), np.array([[0, 1, 2, 3]]))], m)
    # piliers fasciculés, arcs brisés, nervures
    p = []; arc = lambda y0, z0, H, k=12: [np.array([y0 * (1 - u) ** 1.0 if False else y0 * math.cos(u * math.pi / 2) ** .8, z0 + H * math.sin(u * math.pi / 2) ** .9]) for u in np.linspace(0, 1, k + 1)]; xs = np.arange(X - 1.0, X + 44, BAY_)
    for x in xs:
        for sd in (-1, 1):
            y = sd * 3.55; p += [tube((x, y, 0), (x, y, 7.6), .30, .30, 20, False)] + [tube((x + .33 * math.cos(a), y + .33 * math.sin(a), 0), (x + .33 * math.cos(a), y + .33 * math.sin(a), 7.6), .085, .085, 9, False) for a in np.arange(0, 6.28, TAU / 8)] + [(lathe([(.001, 0), (.62, 0), (.62, .22), (.50, .30), (.52, .42), (.42, .52)], 24)[0] + [x, y, 0], lathe([(0, 0)] * 6, 24)[1]), (lathe([(.40, 7.3), (.46, 7.36), (.42, 7.44), (.60, 7.72), (.62, 7.86), (.001, 7.86)], 24)[0] + [x, y, 0], lathe([(0, 0)] * 6, 24)[1])]
            q = arc(1, 0, 1); 
            for a, b_ in zip(q[:-1], q[1:]): p += [tube((x, y * a[0], 7.8 + 5.2 * a[1]), (x, y * b_[0], 7.8 + 5.2 * b_[1]), .15, .15, 8, False)] + [tube((x + dx * (1 - a[0]) * BAY_ / 2, y * a[0], 7.8 + 5.1 * a[1]), (x + dx * (1 - b_[0]) * BAY_ / 2, y * b_[0], 7.8 + 5.1 * b_[1]), .085, .085, 7, False) for dx in (-1, 1)]
            q = arc(1, 0, 1, 10); [p.append(tube((x + BAY_ / 2 + dx * BAY_ / 2 * a[0], y, 6.2 + 2.6 * a[1]), (x + BAY_ / 2 + dx * BAY_ / 2 * b_[0], y, 6.2 + 2.6 * b_[1]), .12, .12, 8, False)) for dx in (-1, 1) for a, b_ in zip(q[:-1], q[1:])]
    add('nef', p, st0)
    U = np.linspace(-1, 1, 41); A, B = np.meshgrid(np.arange(X - 2, X + 48, BAY_ / 8), U, indexing='ij'); Zv = 7.95 + 5.2 * np.sin(np.arccos(np.clip(np.abs(B) ** 1.25, 0, 1))) ** .9 + .55 * np.abs(np.sin((A - X + 1) / BAY_ * math.pi)) * np.abs(B) ** .6; add('voute', [gridm(A, B * 3.6, Zv)], st0).visible_shadow = False
    # murs percés de vitraux
    def wall(sd):
        P_ = [cube((X + 20, sd * (YW + .2), .55), (24, .2, .55)), cube((X + 20, sd * (YW + .2), 11.4), (24, .2, 1.2)), (np.array([[X - 3, sd * 3.4, 10.3], [X + 45, sd * 3.4, 10.3], [X + 45, sd * (YW + .3), 10.4], [X - 3, sd * (YW + .3), 10.4]], float), np.array([[0, 1, 2, 3]]))]
        for x in xs: P_.append(cube((x, sd * (YW + .2), 5.8), (.50, .22, 5.8))); c_ = x + BAY_ / 2; hw = BAY_ / 2 - .5
        for x in xs:
            c_, hw = x + BAY_ / 2, BAY_ / 2 - .5
            for s_ in (-1, 1):
                pts = [(c_ + s_ * hw * math.cos(u * math.pi / 2) ** .75, 7.4 + 2.4 * math.sin(u * math.pi / 2)) for u in np.linspace(0, 1, 11)]
                for (a, z0), (b_, z1) in zip(pts[:-1], pts[1:]): P_.append((np.array([[a, sd * YW, z0], [b_, sd * YW, z1], [b_, sd * YW, 10.4], [a, sd * YW, 10.4]]), np.array([[0, 1, 2, 3]])))
        add('mur', P_, st, False)
    wall(1); wall(-1)
    def glass(n, pos, axis):  # motif des vitraux, en (long, haut)
        s = n('SeparateXYZ', pos); u, v = s.outputs[axis], s.outputs[2]; q = n('CombineXYZ', u, n.m('MULTIPLY', v, .62), 3.7); vo = n('TexVoronoi', q, None, 2.3); ed = n('TexVoronoi', q, None, 2.3, feature='DISTANCE_TO_EDGE'); h = n('SeparateXYZ', vo.outputs[1]).outputs[0]; cr = n('ValToRGB', n.m('FRACT', n.m('ADD', h, n.m('MULTIPLY', v, .035)))); e = cr.color_ramp; e.interpolation = 'CONSTANT'; cs = [(.02, .10, .85), (.0, .45, .75), (.85, .02, .04), (1., .42, .01), (1., .75, .08), (.05, .55, .15), (.50, .03, .65), (.95, .10, .30)]
        while len(e.elements) < 8: e.elements.new(.5)
        for i, c in enumerate(cs): e.elements[i].position = i / 8; e.elements[i].color = (*c, 1)
        return cr.outputs[0], n.m('GREATER_THAN', ed.outputs[0], .030)
    m, n = newmat('vitrail'); c, l = glass(n, n('NewGeometry').outputs['Position'], 0); lp = n('LightPath').outputs['Is Shadow Ray']; s = n('MixShader', lp, n('Emission', n.mix(l, (.004, .004, .004), c), 1.9), n('BsdfTransparent', n.mix(l, (.0, .0, .0), c))); n('OutputMaterial', s)
    add('vitraux', [(np.array([[X - 3, sd * (YW + .1), 1], [X + 45, sd * (YW + .1), 1], [X + 45, sd * (YW + .1), 10.4], [X - 3, sd * (YW + .1), 10.4]], float), np.array([[0, 1, 2, 3]])) for sd in (-1, 1)], m, False)
    # rayons colorés : chaque point remonte le soleil jusqu'au vitrail et prend sa couleur
    m, n = newmat('faisceau'); pos = n('NewGeometry').outputs['Position']; sp = n('SeparateXYZ', pos); k = n.m('DIVIDE', n.m('SUBTRACT', YW, sp.outputs[1]), float(S[1])); q = n('VectorMath', tuple(S), None, operation='SCALE'); n.set(q, 3, k); c, l = glass(n, n('VectorMath', pos, q.outputs[0], operation='ADD').outputs[0], 0); du = n('TexNoise', pos, None, 1.7, 3., .6); f = n.m('MULTIPLY', n.m('MULTIPLY', n.m('ADD', l, .1), n.rampf(du.outputs[0], .25, .75)), .050); n('OutputMaterial', n('AddShader', n('BsdfTransparent'), n('Emission', n.mix(.22, c, (1., .8, .5)), f))); Q = []
    for x in xs:
        for j in (-.7, 0., .7): a = x + BAY_ / 2 + j * (BAY_ / 2 - .5); top = 7.4 + 2.4 * math.sin(math.acos(min(1, abs(j)))); w0, w1 = np.array([a, YW, 1.1]), np.array([a, YW, top]); g_ = lambda w: w - S * (w[2] / S[2]); Q.append((np.array([w0, w1, g_(w1), g_(w0)]), np.array([[0, 1, 2, 3]])))
    o = add('faisceaux', Q, m, False); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    # chevet : grande rosace au-dessus de la porte
    xe = X + 30; rm, n = newmat('rosace'); s = n('SeparateXYZ', n('NewGeometry').outputs['Position']); y_, z_ = s.outputs[1], n.m('SUBTRACT', s.outputs[2], 7.6); rad = n.m('SQRT', n.m('ADD', n.m('MULTIPLY', y_, y_), n.m('MULTIPLY', z_, z_))); an = n.m('DIVIDE', n.m('ARCTAN2', y_, z_), TAU); sec = n.m('FRACT', n.m('MULTIPLY', an, 16.)); rg = n.m('MULTIPLY', rad, 1.35); h = n('TexWhiteNoise', n('CombineXYZ', n.m('FLOOR', rg), n.m('MODULO', n.m('ADD', n.m('FLOOR', n.m('MULTIPLY', an, 16.)), 32.), 4.), 5.)).outputs[0]; cr = n('ValToRGB', h); e = cr.color_ramp; e.interpolation = 'CONSTANT'; cs = [(.03, .16, 1.), (1., .05, .08), (1., .62, .06), (.0, .55, .85), (.65, .06, .9), (1., .30, .02)]
    while len(e.elements) < 6: e.elements.new(.5)
    for i, c in enumerate(cs): e.elements[i].position = i / 6; e.elements[i].color = (*c, 1)
    ld = n.m('MULTIPLY', n.m('GREATER_THAN', n.m('MULTIPLY', n.m('SUBTRACT', .5, n.m('ABSOLUTE', n.m('SUBTRACT', sec, .5))), rad), .10), n.m('GREATER_THAN', n.m('SUBTRACT', .5, n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', rg), .5))), .06)); n('OutputMaterial', n('Emission', n.mix(ld, (.01, .008, .006), cr.outputs[0]), 3.4)); a = np.arange(48) / 48 * TAU; V = np.concatenate([[[xe, 0, 7.6]], np.stack([a * 0 + xe, 3.0 * np.cos(a), 7.6 + 3.0 * np.sin(a)], 1)]); add('rosace', [(V, np.array([[0, i + 1, (i + 1) % 48 + 1] for i in range(48)]))], rm, False); add('chevet', [cube((xe + .4, 0, 7), (.2, 6, 8))], st, False); add('anneaux', [tube((xe - .06, R_ * math.cos(b), 7.6 + R_ * math.sin(b)), (xe - .06, R_ * math.cos(b + .131), 7.6 + R_ * math.sin(b + .131)), .12, .12, 8, False) for R_ in (3.05, 1.5) for b in np.arange(0, 6.28, .131)], st0)
    # cierges
    cw, fl = mat('cire', (.9, .82, .66), .5, Subsurface_Weight=.0), mat('fl', (1., .50, .12), emit=22., fog=False); go_ = mat('laiton', lin('#c8902c'), .28, Metallic=1.); P1, P2, P3 = [], [], []
    for x in xs[1:9]:
        for sd in (-1, 1):
            for j in range(5): a = x + (j - 2) * .19; h = .9 + .22 * (2 - abs(j - 2)); y = sd * 2.55; P1.append(tube((a, y, h), (a, y, h + .24), .026, .026, 10)); P2.append(ball((a, y, h + .295), (.014, .014, .042), 10)); P3 += [tube((a, y, .75), (a, y, h), .009, .009, 6), (lathe([(.001, 0), (.05, .01), (.055, .03), (.001, .015)], 12)[0] + [a, y, h - .02], lathe([(0, 0)] * 4, 12)[1])]
            P3 += [tube((x - .42, sd * 2.55, .76), (x + .42, sd * 2.55, .76), .016, .016, 8), tube((x, sd * 2.55, 0), (x, sd * 2.55, .8), .022, .022, 8), ball((x, sd * 2.55, .02), (.2, .2, .04), 16)]; x < X + 20 and lamp((x, sd * 2.5, 1.7), 16, (1., .55, .2), .2)
    add('cierges', P1, cw); add('mèches', P2, fl); add('chandeliers', P3, go_)
    # pétales qui tombent
    pt = [mkmesh('petale', np.array([[-.03, 0, 0], [0, -.022, .008], [.035, 0, 0], [0, .022, .008]]), [[0, 1, 2, 3]], mat('pet', c, .5, trans=.4)) for c in ((1., .75, .8), (1., .35, .3), (1., .88, .6))]; ps = [(obj('p', pt[i % 3]), X + r.uniform(1, 18), r.uniform(-2.4, 2.4), r.uniform(0, 5), r.uniform(0, 6, 3), r.uniform(.6, 1.3)) for i in range(150)]
    G.tick.append(lambda t: [setm(o, tr(x + .25 * math.sin(t * 1.3 + q[0]), y + .3 * math.sin(t * 1.7 + q[1]), (z - .8 * v * (t - 14)) % 5 + .02) @ rot('x', t * 2 * v + q[0]) @ rot('z', t * 1.5 + q[1]) @ sc(1.3 * min(1., max(1e-3, (abs(x - P.camx(t)) - 1.) / .8)))) for o, x, y, z, q, v in ps]); rg_ = [bev((X + 20, 0, .006), (22, .82, .006), .005)]; add('tapis', rg_, mat('tapis', lin('#6a1220'), .9, bump=(160., .5, 2.))); add('galon', [cube((X + 20, sd * .74, .0135), (22, .025, .001)) for sd in (-1, 1)], go_, False)
    add_dog(100000, clip=X); key((1., .84, .66), 60); add_door(10, st0, mat('bois9', lin('#6a3a1c'), .35, bump=(12., .6, 6.)), go_, (1., .72, .62), 4.); return -.05
# ───────────────────────── 10 : au-dessus des nuages, la porte géante ─────────────────────────
def w10():
    X = P.X[10]; XG = P.GIANT; r = R(10); S = np.array([-.10, .86, .30]); GD = np.array([.75, .62, .10]); fogsetup((.62, .33, .44), .0030, 26, (1.2, .62, .30), GD, 3., mx=.9)
    def sk(n, v, z): d = dotp(n, v, GD); c = n.mix(n.rampf(z, .10, .85), n.mix(n.rampf(z, -.05, .24), (1.0, .46, .27), (.62, .26, .46)), (.06, .11, .42)); c = n.mix(n.m('MULTIPLY', n.m('POWER', d, 5.), .85, cl=True), c, (1.9, 1.05, .50)); return n.mix(n.m('MULTIPLY', clouds(n, v, z, 1.1, .50, .72, .04, .22), .85), c, n.mix(n.m('POWER', d, 2.5), (1.1, .66, .66), (2.3, 1.45, .85)))
    sky(sk, st=.80); sun(S, 7.5, (1., .68, .38), .015); sun(GD + [0, 0, .25], 1.5, (1., .6, .35), .1)
    # mer de nuages : boules soudées en relief, bords translucides
    m, n = newmat('nuage'); f = n('LayerWeight', .22).outputs['Facing']; pos = n('NewGeometry').outputs['Position']; no = n('TexNoise', pos, None, .55, 7., .62); b = n('Bump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .5; n.set(b, 'Height', no); df = n('BsdfDiffuse', (.93, .90, .92)); n.set(df, 'Normal', b); s = n('MixShader', .35, df, n('BsdfTranslucent', (1., .82, .74))); s = n('AddShader', s, n('Emission', (.95, .52, .55), .16)); s = n('MixShader', n.rampf(n.m('ADD', f, n.m('MULTIPLY', no.outputs[0], .5)), .86, 1.24), s, n('BsdfTransparent')); out(n, s)
    def bil(x, y): return np.sqrt(np.clip(fbm(x, y, 2), 0, 1))
    an, rr = np.meshgrid(np.linspace(-1.75, 1.75, 900), np.geomspace(3, 1500, 620), indexing='ij'); A, B = X - 6 + rr * np.cos(an), rr * np.sin(an); q = rr / 60; h = 0
    for f_, a_ in ((.035, 13.), (.10, 5.5), (.27, 2.2), (.75, .75)): j = vn(A * f_ + 9, B * f_ + 33); h = h + a_ * (1 - np.abs(2 * j - 1)) ** 1.0 * 0 + a_ * np.abs(2 * j - 1) ** .85
    add('nuages', [gridm(A, B, -8.5 + h * (1 - .86 * np.exp(-((B / 13) ** 2))))], m)
    # le pont
    st = stone('pont', lin('#a88a78'), lin('#ead2ba'), 1.6, (.45, .8), brick=((1.05, 1.05, 2.), .018), bump=.5); st0 = stone('parapet', lin('#b89a84'), lin('#f0dcc4'), 2.2, (.45, .8), bump=.4); go_ = mat('or10', lin('#ffbf4a'), .22, Metallic=1., bump=(30., .15, 3.)); xe = XG + 8; p = [bev(((X + xe) / 2 - 1, 0, -.35), ((xe - X) / 2 + 1, 1.9, .35), .05)]
    add('tablier', p, st); p = []; g_ = []
    for x in np.arange(X - .5, XG - 1.0, 1.05): [p.append((lathe([(.09, .02), (.10, .08), (.05, .16), (.095, .34), (.05, .56), (.09, .62)], 12)[0] + [x, sd * 1.72, 0], lathe([(0, 0)] * 6, 12)[1])) for sd in (-1, 1)]
    for x in np.arange(X + .6, XG - .5, 5.25): [(p.append(bev((x, sd * 1.72, .5), (.22, .22, .5), .03)), g_.append(ball((x, sd * 1.72, 1.2), .19, 20))) for sd in (-1, 1)]
    p += [bev(((X + XG) / 2, sd * 1.72, .69), ((XG - X) / 2 + 1, .13, .06), .03) for sd in (-1, 1)]; add('balustrade', p, st0)
    for x in np.arange(X + 3, XG + 4, 8.): V, F = gridm(*np.meshgrid(np.array([0.]), np.array([0.]), indexing='ij'), np.zeros((1, 1))) if False else cube((x, 0, -13), (1.1, 1.8, 12.4)); add('pile', [(V, F)], st, False); a = np.linspace(0, math.pi, 17); [add('arche', [bev((x + 4 - 3.2 * math.cos(b), 0, -3.4 + 2.7 * math.sin(b)), (.36, 1.75, .36), .05) for b in a], st0)]
    # la porte géante : 17 m de haut
    HW, HH = 4.6, 15.5; p = []; dr = mat('bronze', lin('#7a4a2c'), .38, Metallic=.55, bump=(5., .5, 6.))
    for sd in (-1, 1):
        for q_, (dy, dx, hh) in enumerate(((.55, 0, 0), (1.45, .5, .6))): p += [(lathe([(.55, 0), (.62, .3), (.44, .55), (.42, HH - .8), (.58, HH - .4), (.62, HH)], 24)[0] + [XG + dx, sd * (HW + dy), 0], lathe([(0, 0)] * 6, 24)[1])]
        p += [bev((XG + 1.2, sd * (HW + 1.3), HH / 2), (.7, 1.5, HH / 2), .08), bev((XG + .2, sd * (HW + 1.0), .3), (1.3, 1.3, .3), .06)]; g_ += [(lathe([(.63, HH - .35), (.68, HH - .2), (.63, HH - .05)], 24)[0] + [XG + dx, sd * (HW + dy), 0], lathe([(0, 0)] * 3, 24)[1]) for dy, dx in ((.55, 0), (1.45, .5))]
    p += [bev((XG + .6, 0, HH + .6), (1.4, HW + 2.6, .6), .08), bev((XG + .6, 0, HH + 1.4), (1.7, HW + 3.0, .22), .06)]; V, F = lathe([(.001, 0), (8.6, 0), (8.6, .3), (.001, 4.0)], 4); V = V @ rot('z', math.pi / 4)[:3, :3].T * [.22, 1.22, 1.]; p.append((V + [XG + .6, 0, HH + 1.6], F)); p += [bev((XG - 1.4 - .42 * i, 0, .10 * (3 - i) - .06), (.5, 3.2 + .5 * i, .10), .03) for i in range(0)]; add('portique', p, st0); g_ += [tube((XG - .75, 1.15 * math.cos(a), HH + 3.0 + 1.15 * math.sin(a)), (XG - .75, 1.15 * math.cos(a + .2), HH + 3.0 + 1.15 * math.sin(a + .2)), .09, .09, 8, False) for a in np.arange(0, 6.28, .2)]
    paw = [((0, -.28), (.46, .36)), ((-.52, .22), (.16, .22)), ((-.18, .52), (.17, .24)), ((.18, .52), (.17, .24)), ((.52, .22), (.16, .22))]; g_ += [ball((XG - .78, y, HH + 3.0 + z), (.12, a, b_), 20) for (y, z), (a, b_) in paw]; L = []
    for sd in (-1, 1):
        q = [bev((.12, -sd * HW / 2, HH / 2), (.22, HW / 2 - .015, HH / 2), .03)]; e_ = []
        for i in range(5):
            z = 1.75 + i * 2.95; q += [bev((-.14, -sd * HW / 2, z), (.10, 1.85, 1.28), .05)]; e_ += [bev((-.25, -sd * HW / 2 + a, z + b_), (.05, h1, h2), .02) for a, b_, h1, h2 in ((0, 1.15, 1.72, .05), (0, -1.15, 1.72, .05), (1.67, 0, .05, 1.15), (-1.67, 0, .05, 1.15))]; e_ += [ball((-.24, -sd * HW / 2 + y * 1.15, z + z_ * 1.15), (.10, a * 1.15, b_ * 1.15), 16) for (y, z_), (a, b_) in paw] if i % 2 else [ball((-.24, -sd * HW / 2, z), (.12, .62, .62), 24)] + [tube((-.26, -sd * HW / 2 + .72 * math.cos(a), z + .72 * math.sin(a)), (-.26, -sd * HW / 2 + 1.05 * math.cos(a), z + 1.05 * math.sin(a)), .045, .01, 6) for a in np.arange(0, 6.28, TAU / 12)]
        e_ += [tube((-.42, -sd * (HW - .5) + .28 * math.cos(a), 2.1 + .28 * math.sin(a)), (-.42, -sd * (HW - .5) + .28 * math.cos(a + .3), 2.1 + .28 * math.sin(a + .3)), .04, .04, 8, False) for a in np.arange(0, 6.28, .3)]; L.append((sd, add('vantail', q, dr), add('ornements', e_, go_)))
    add('ors', g_, go_); lit = add('lumiere', [(np.array([[XG + .6, HW, 0], [XG + .6, -HW, 0], [XG + .6, -HW, HH], [XG + .6, HW, HH]], float), np.array([[0, 1, 2, 3]]))], mat('lum', (1., .90, .72), emit=26., fog=False), False); gl = lamp((XG - .5, 0, 1.6), 0, (1., .85, .6), .3)
    def tick(t):
        a = .012 * (t > P.PUSH) + .95 * float(sm((t - P.PUSH - .08) / 1.25)) ** 1.5
        for sd, u, v in L: M = tr(XG, sd * HW, 0) @ rot('z', sd * a); setm(u, M); setm(v, M)
        gl.data.energy = 9000 * a
    G.tick.append(tick)
    # portes flottantes et îles, au loin
    wd = [mat(f'pf{i}', lin(c), .5) for i, c in enumerate(('#b8322a', '#2a6ab8', '#3a9a6a', '#d89a2a', '#8a4ab8'))]; em = mat('lueur', (1., .60, .22), emit=1.1)
    for i in range(26):
        while True:
            x, y, z = X + r.uniform(16, 130), r.uniform(-62, 62), r.uniform(-5, 34)
            if abs(y) > 8.5 + .08 * (x - X): break
        s_ = r.uniform(1.4, 3.6); M = tr(x, y, z) @ rot('z', math.atan2(y, x - X) + r.uniform(-.5, .5)) @ rot('x', r.uniform(-.14, .14)) @ rot('y', r.uniform(-.1, .1)) @ sc(s_); f1 = [add('pfc', [bev((0, sd * .62, 1.05), (.10, .12, 1.05), .02) for sd in (-1, 1)] + [bev((0, 0, 2.16), (.12, .80, .12), .02), bev((0, 0, -.06), (.3, .85, .08), .02)], st0, True), add('pfl', [cube((.02, 0, 1.02), (.01, .5, 1.02))], em, False), add('pfb', [bev((-.32, .72, 1.02), (.42, .035, 1.0), .015, .5)], wd[i % 5])]; G.tick.append(lambda t, f1=f1, M=M, i=i: [setm(o, tr(0, 0, .4 * math.sin(t * .9 + i)) @ M) for o in f1])
    add_dog(120000, clip=X); key((1., .84, .70), 18); return .25
# ───────────────────────── 11 : la chambre ─────────────────────────
from sets_room import *
def roomcam(t, cam): q = roomq(t); f, _, u = P.basis(q); campose(cam, q['p'], f, u, FYR); d = cam.data.dof; d.use_dof = t < 23.3; d.aperture_fstop = 2.0; cam.data.lens_unit = 'FOV'; d.focus_distance = max(.3, rdog(t)['x'] - q['p'][0] - .05 + .25 * ramp(t, 21.5, 22.3))
def w11():
    r = R(11); G.fog = None; W0, W1, XB, HT = 1.95, -1.75, 4.95, 2.55; S = np.array([-.30, .80, .56]); sky(lambda n, v, z: n.mix(n.rampf(z, -.05, .5), (.95, .90, .82), (.50, .66, .95)), st=1.6); G.dome.hide_render = False; sun(S, 26., (1., .80, .56), .012)
    pl = lambda name, c1, c2, sc_: None
    # parquet
    m, n = newmat('parquet'); pos = n('NewGeometry').outputs['Position']; s = n('SeparateXYZ', pos); row = n.m('FLOOR', n.m('DIVIDE', s.outputs[1], .125)); off = n.m('MULTIPLY', n('TexWhiteNoise', n('CombineXYZ', row, 0., 0.)).outputs[0], 1.3); cl = n.m('FLOOR', n.m('DIVIDE', n.m('ADD', s.outputs[0], off), 1.25)); idn = n('TexWhiteNoise', n('CombineXYZ', row, cl, 1.)); fx = n.m('FRACT', n.m('DIVIDE', n.m('ADD', s.outputs[0], off), 1.25)); fy = n.m('FRACT', n.m('DIVIDE', s.outputs[1], .125)); jt = n.m('MULTIPLY', n.m('MULTIPLY', n.rampf(fy, .0, .035), n.m('SUBTRACT', 1., n.rampf(fy, .965, 1.))), n.m('MULTIPLY', n.rampf(fx, 0., .004), n.m('SUBTRACT', 1., n.rampf(fx, .996, 1.))))
    gp = n('CombineXYZ', n.m('ADD', n.m('MULTIPLY', s.outputs[0], 1.6), n.m('MULTIPLY', idn.outputs[0], 40.)), n.m('MULTIPLY', s.outputs[1], 26.), n.m('MULTIPLY', idn.outputs[0], 9.)); g1 = n('TexNoise', gp, None, 1.6, 7., .62); g1.inputs['Distortion'].default_value = .8; g2 = n('TexNoise', n('VectorMath', gp, (1., 5., 1.), operation='MULTIPLY'), None, 3., 4., .7); base = n.mix(n.rampf(g1.outputs[0], .32, .70), (.17, .078, .032), (.42, .235, .112)); base = n.mix(n.m('MULTIPLY', n.rampf(g2.outputs[0], .52, .75), .5), base, (.09, .042, .02)); tint = n.mix(idn.outputs[0], (.62, .60, .58), (1.12, 1.06, 1.0)); q = n.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; n.set(q, 0, 1.); n.set(q, 6, base); n.set(q, 7, tint); c = n.mix(jt, (.015, .008, .005), q.outputs[2]); sm_ = n('TexNoise', pos, None, 2.6, 6., .65); rg = n.m('ADD', .20, n.m('MULTIPLY', sm_.outputs[0], .26)); b = n('Bump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .004; n.set(b, 'Height', n.m('ADD', jt, n.m('MULTIPLY', g2.outputs[0], .22))); bs = bsdf(n, c, rg); n.set(bs, 'Normal', b); out(n, bs); add('parquet', [(np.array([[-1.6, W1, 0], [XB, W1, 0], [XB, W0, 0], [-1.6, W0, 0]], float), np.array([[0, 1, 2, 3]]))], m)
    wl = mat('mur', lin('#cfd4cf'), .88, bump=(55., .16, 4.)); wb = mat('mur bleu', lin('#4d6a78'), .85, bump=(55., .16, 4.)); wh = mat('boiserie', lin('#efece4'), .38, bump=(30., .05, 2.)); bois = lambda name, a, b_, sc_=(2., 18., 18.), rr=.38: woodm(name, a, b_, sc_, rr)
    def woodm(name, a, b_, sc_, rr): m, n = newmat(name); o = n('VectorMath', n('TexCoord').outputs['Object'], sc_, operation='MULTIPLY'); t_ = n('TexNoise', o, None, 1.4, 7., .62); t_.inputs['Distortion'].default_value = 1.; c = n.mix(n.rampf(t_.outputs[0], .3, .7), lin(a), lin(b_)); bs = bsdf(n, c, rr); b = n('Bump'); b.inputs['Strength'].default_value = .15; b.inputs['Distance'].default_value = .004; n.set(b, 'Height', t_); n.set(bs, 'Normal', b); out(n, bs); return m
    # murs, fenêtre à gauche (y = W0)
    wx0, wx1, wz0, wz1 = 1.75, 3.45, .85, 2.15; q = lambda x0, x1, z0, z1, y=W0: cube(((x0 + x1) / 2, y + .09, (z0 + z1) / 2), ((x1 - x0) / 2, .09, (z1 - z0) / 2)); add('mur g', [q(-1.6, wx0, 0, HT), q(wx1, XB, 0, HT), q(wx0, wx1, 0, wz0), q(wx0, wx1, wz1, HT)], wl, False); add('mur d', [cube((1.7, W1 - .05, HT / 2), (3.3, .05, HT / 2))], wl, False); add('mur f', [cube((XB + .05, .1, HT / 2), (.05, 2, HT / 2))], wb, False); add('plafond', [cube((1.7, .1, HT + .05), (3.4, 2.1, .05))], wl, False); add('mur a', [cube((-1.65, .1, HT / 2), (.05, 2, HT / 2))], wl, False)
    add('plinthes', [bev((1.7, W1 + .012, .06), (3.3, .012, .06), .006), bev((1.7, W0 - .012, .06), (3.3, .012, .06), .006), bev((XB - .012, .1, .06), (.012, 1.9, .06), .006)], wh)
    fr_ = [bev((x, W0 + .06, (wz0 + wz1) / 2), (w, .03, (wz1 - wz0) / 2), .008) for x, w in ((wx0 + .03, .03), (wx1 - .03, .03), ((wx0 + wx1) / 2, .035))] + [bev(((wx0 + wx1) / 2, W0 + .06, z), ((wx1 - wx0) / 2, .03, h), .008) for z, h in ((wz0 + .03, .03), (wz1 - .03, .03), (wz0 + .86, .018))] + [bev(((wx0 + wx1) / 2, W0 - .05, wz0 - .02), ((wx1 - wx0) / 2 + .08, .12, .02), .01)]; add('fenetre', fr_, wh)
    def drape(x0, x1, seed): X_, Z_ = np.meshgrid(np.linspace(x0, x1, 120), np.linspace(.12, 2.32, 40), indexing='ij'); q_ = R(seed).uniform(0, 6, 3); Y_ = W0 - .13 + .035 * np.sin((X_ - x0) * 62 + q_[0] + .5 * np.sin(Z_ * 2)) + .02 * np.sin((X_ - x0) * 27 + q_[1] + Z_ * .8); return gridm(X_, Y_, Z_)
    add('rideaux', [drape(1.32, 1.86, 1), drape(3.36, 3.92, 2)], mat('lin', lin('#e9dcc2'), .9, trans=.5, bump=(420., .3, 2.))); add('tringle', [tube((1.2, W0 - .13, 2.35), (4.05, W0 - .13, 2.35), .012, .012, 12)], mat('noir', (.02, .02, .02), .4, Metallic=.7))
    # meuble bas + téléviseur cathodique
    tw = bois('chene', '#7a4c28', '#b9824e', (18., 1.6, 18.)); add('meuble', [bev((4.52, 0, .385), (.40, .92, .018), .006), bev((4.52, 0, .10), (.40, .92, .016), .006), bev((4.53, .90, .235), (.38, .016, .15), .006), bev((4.53, -.90, .235), (.38, .016, .15), .006), bev((4.53, .36, .235), (.38, .012, .15), .006), bev((4.90, 0, .235), (.01, .9, .15), .004)] + [tube((x, y, 0), (x, y, .09), .016, .024, 12) for x in (4.2, 4.84) for y in (-.82, .82)], tw)
    ps_ = mat('plastique', lin('#1b1b1e'), .42, bump=(700., .10, 1.)); zt = .403; bz = []; o_ = .055  # cadre de l'écran
    bz += [bev((XS + .045, sy * (SW / 2 + o_ / 2 + .012), ZS), (.075, o_ / 2 + .012, SH / 2 + .066), .02, 0, 4) for sy in (-1, 1)] + [bev((XS + .045, 0, ZS + SH / 2 + .035), (.075, SW / 2 + .07, .035), .02, 0, 4), bev((XS + .045, 0, ZS - SH / 2 - .026), (.075, SW / 2 + .07, .026), .014, 0, 4)]; add('cadre tv', bz, ps_); V, F = rbox((0, 0, 0), (.24, SW / 2 + .055, SH / 2 + .055), .05, 5); V[:, 1:] *= (1 - .30 * sm((V[:, 0] + .05) / .29))[:, None]; add('tube tv', [(V + [XS + .33, 0, ZS + .01], F), bev((XS + .30, 0, .425), (.20, .22, .025), .01)], ps_); add('voyant', [ball((XS - .031, -.33, ZS - SH / 2 - .026), (.003, .006, .006), 10)], mat('led', (1., .05, .02), emit=12.)); add('boutons', [bev((XS - .032, -.18 + i * .045, ZS - SH / 2 - .026), (.004, .013, .006), .003) for i in range(4)], mat('gris', (.10, .10, .11), .4))
    m = holemat((.10, .55, .20), .55); obj('ecran', mkmesh('ecran', *(lambda q_: (np.array([[XS, SW / 2, ZS - SH / 2], [XS, -SW / 2, ZS - SH / 2], [XS, -SW / 2, ZS + SH / 2], [XS, SW / 2, ZS + SH / 2]]), np.array([[0, 1, 2, 3]])))(0), m)); G.scr = lamp((XS - .03, 0, ZS), 1.6, (.25, 1., .45), kind='AREA', size=(SH, SW), look=(-1, 0, 0))
    # console, manette, câble
    gc = mat('console', lin('#c9c6bd'), .45, bump=(500., .08, 1.)); add('console', [bev((4.40, .60, .432), (.13, .17, .028), .012), bev((4.42, .60, .468), (.07, .09, .012), .006)], gc); add('console rouge', [bev((4.275, .56, .432), (.004, .02, .008), .002)], mat('rg', lin('#c2242c'), .4)); add('manette', [bev((3.05, .52, .014), (.045, .085, .012), .010, .5)], gc); add('touches', [ball((3.05 + .025 * math.cos(a) - .035, .52 + .025 * math.sin(a) - .045, .027), (.008, .008, .004), 10) for a in np.arange(0, 6.2, 1.57)], mat('rg2', lin('#c2242c'), .35)); cp = lambda u: np.array([3.08 + 1.2 * u, .55 + .20 * math.sin(u * 5) + .05 * u, .006 + .40 * max(0, u - .86) / .14]); add('cable', [tube(cp(u), cp(u + .02), .0035, .0035, 6, False) for u in np.arange(0, 1, .02)], ps_)
    # tapis
    m, n = newmat('tapis'); o = n('TexCoord').outputs['Object']; sp = n('SeparateXYZ', o); dd = n.m('SQRT', n.m('ADD', n.m('POWER', n.m('SUBTRACT', sp.outputs[0], 2.75), 2.), n.m('POWER', n.m('ABSOLUTE', sp.outputs[1]), 2.))); ri = n.m('LESS_THAN', n.m('FRACT', n.m('MULTIPLY', dd, 4.2)), .22); c = n.mix(ri, lin('#d9cdb4'), lin('#3e6a78')); nn_ = n('TexNoise', o, None, 260., 2., .6); c = n.mix(n.m('MULTIPLY', nn_.outputs[0], .5), c, (.25, .2, .15)); bs = bsdf(n, c, .95); b = n('Bump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .006; n.set(b, 'Height', nn_); n.set(bs, 'Normal', b); out(n, bs); add('tapis', [(lathe([(.001, .011), (1.02, .011), (1.05, .006), (1.052, 0)], 72)[0] + [2.75, 0, 0], lathe([(0, 1), (0, 0)] + [(0, 0)] * 2, 72)[1])], m)
    # lit à droite, couette froissée
    lb = bois('lit', '#6a4124', '#9a6a3e'); add('cadre lit', [bev((2.55, -1.18, .20), (1.05, .52, .09), .02), bev((3.62, -1.18, .42), (.03, .54, .42), .015)] + [bev((x, y, .06), (.03, .03, .06), .008) for x in (1.55, 3.5) for y in (-1.6, -.74)], lb); add('matelas', [bev((2.55, -1.18, .38), (1.02, .50, .11), .05, 0, 5)], mat('drap', lin('#f2efe8'), .9, bump=(300., .2, 2.)))
    A, B = np.meshgrid(np.linspace(1.40, 3.0, 220), np.linspace(-1.72, -.52, 150), indexing='ij'); fo = np.abs(2 * fbm(A * 1.7 + 4, B * 1.7 + 8 + .6 * np.sin(A * 3), 4) - 1); Z = .545 + .085 * (1 - fo) ** 2 + .022 * fbm(A * 7, B * 7, 3); ed = sm((B + .74) / .11); Y2 = np.minimum(B, -.655 + .02 * np.sin(A * 21)); Z = Z - np.maximum(0, B + .70) * 1.85 - .02 * ed; ed2 = np.maximum(0, 1.55 - A); Z = Z - ed2 * 1.6; X2 = np.maximum(A, 1.49 + .015 * np.sin(B * 25)); add('couette', [gridm(X2, Y2, Z)], mat('couette', lin('#c65a34'), .92, bump=(380., .35, 2.), trans=.08)); V, F = rbox((0, 0, 0), (.20, .33, .085), .08, 7); V[:, 2] *= 1 + .5 * np.exp(-(V[:, 1] / .2) ** 2); add('oreiller', [(V @ rot('y', -.45)[:3, :3].T + [3.33, -1.2, .60], F)], mat('taie', lin('#eee8da'), .92, bump=(9., .5, 4.)))
    # panier du chien, gamelle, balle
    a = np.arange(40) / 40 * TAU; add('panier', [(lathe([(.001, .03), (.20, .03), (.24, .07), (.27, .13), (.33, .15), (.38, .10), (.385, .03), (.36, 0)], 40)[0] * [1, .85, 1] + [3.72, 1.32, 0], lathe([(0, 0)] * 8, 40)[1])], mat('panier', lin('#6d7f86'), .95, bump=(160., .8, 2.))); add('gamelle', [(lathe([(.001, .015), (.075, .02), (.092, .055), (.10, .055), (.125, 0)], 32)[0] + [1.62, 1.45, .011], lathe([(0, 0)] * 5, 32)[1])], mat('gam', lin('#2a78b8'), .25)); add('balle', [ball((2.12, .98, .034), .033, 24)], mat('balle', lin('#c8e03a'), .9, bump=(300., .9, 2.)))
    # affiches, étagère, livres, plante, guirlande
    def poster(y, z, w, h, k):
        im = bpy.data.images.new(f'aff{k}', 256, 384); u, v = np.meshgrid((np.arange(256) + .5) / 256, (np.arange(384) + .5) / 384); q_ = lambda c: np.array(lin(c)) ** (1 / 2.2)
        if k == 0: a_ = q_('#ffb35a') * (1 - v[..., None]) + q_('#3a2a6a') * v[..., None]; a_[np.hypot(u - .5, (v - .52) * 1.5) < .22] = q_('#ffe9a8'); a_[v < .30 + .10 * np.abs(np.sin(u * 7))] = q_('#2a1a3a'); a_[v < .18 + .07 * np.abs(np.sin(u * 11 + 1))] = q_('#140c20')
        elif k == 1: a_ = np.ones((384, 256, 3)) * q_('#1d3a4a'); [a_.__setitem__(np.hypot((u - cx_) / a1, (v - cy_) * 1.5 / b1) < 1, q_('#ff7a2a')) for cx_, cy_, a1, b1 in ((.5, .42, .20, .19), (.28, .62, .075, .11), (.42, .72, .075, .11), (.58, .72, .075, .11), (.72, .62, .075, .11))]
        else: a_ = np.ones((384, 256, 3)) * q_('#efe6d2'); [a_.__setitem__((np.abs(u - .5) < .30 - .06 * i) & (np.abs(v - .5) * 1.5 < .42 - .08 * i), q_(('#d8432f', '#efe6d2', '#2f6a8a', '#efe6d2', '#e8a92f')[i])) for i in range(5)]
        a_ = np.where(((u < .035) | (u > .965) | (v < .024) | (v > .976))[..., None], .92, a_); im.pixels.foreach_set(np.c_[a_.reshape(-1, 3), np.ones(256 * 384)].astype(np.float32).ravel()); im.update(); m, n = newmat(f'aff{k}'); tx = n.t.nodes.new('ShaderNodeTexImage'); tx.image = im; n.t.links.new(n('Attribute', attribute_name='col').outputs['Color'], tx.inputs[0]); out(n, bsdf(n, tx.outputs[0], .35)); add(f'aff{k}', [(np.array([[XB - .006, y + w, z - h], [XB - .006, y - w, z - h], [XB - .006, y - w, z + h], [XB - .006, y + w, z + h]]), np.array([[0, 1, 2, 3]]), np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], float))], m, False)
    poster(.62, 1.62, .25, .37, 0); poster(-.02, 1.66, .22, .33, 1); poster(-1.28, 1.42, .24, .36, 2); add('etagere', [bev((4.82, -.72, 1.32), (.12, .34, .012), .005), bev((4.82, -.72, 1.72), (.12, .34, .012), .005)], tw); P_ = []; y = -1.02
    while y < -.46: w = r.uniform(.010, .024); h = r.uniform(.085, .14); P_.append((*bev((4.80, y + w, 1.333 + h), (r.uniform(.07, .10), w - .001, h), .002), lin(['#b8402c', '#2f5a78', '#d9a13a', '#e6dcc6', '#4a6a48', '#2a2a30', '#8a4a6a'][r.integers(0, 7)]))); y += 2 * w
    add('livres', P_, mat('livres', None, .6, attr=True)); add('fig', [rbox((4.78, -.88, 1.79), (.05, .05, .055), .015, 3), rbox((4.76, -.88, 1.87), (.045, .055, .04), .02, 3), rbox((4.76, -.85, 1.92), (.01, .014, .025), .008, 2), rbox((4.76, -.91, 1.92), (.01, .014, .025), .008, 2)], mat('fig', lin('#f26a1b'), .3)); add('tasse', [(lathe([(.001, 1.735), (.035, 1.735), (.038, 1.82), (.034, 1.82), (.030, 1.745)], 24)[0] + [4.78, -.58, 0], lathe([(0, 0)] * 5, 24)[1])], wh)
    add('pot', [(lathe([(.001, 0), (.12, 0), (.155, .27), (.14, .27), (.13, .23), (.001, .23)], 32)[0] + [4.55, 1.42, 0], lathe([(0, 0)] * 6, 32)[1])], mat('terre', lin('#b8623c'), .8, bump=(40., .3, 3.))); P_ = []
    for i in range(15):
        a = i * 2.4; L = r.uniform(.7, 1.35); d = np.array([math.cos(a), math.sin(a), 0]); s_ = np.array([-d[1], d[0], 0]); sp_ = r.uniform(.12, .42); st_ = lambda u: np.array([4.55, 1.42, .22]) + d * sp_ * u ** 1.6 + np.array([0, 0, L * u]); P_ += [(*tube(st_(u), st_(u + .1), .006, .005, 6, False), lin('#4a7a34')) for u in np.arange(0, 1, .1)]; ti = st_(1); gx, gy = np.meshgrid(np.linspace(0, 1, 12), np.linspace(-1, 1, 7), indexing='ij'); ww = .115 * np.sin(np.pi * gx ** .75) ** .9; pt = ti + d * (gx * .30)[..., None] + s_ * (gy * ww)[..., None] + np.array([0, 0, 1.]) * (.05 * gx - .28 * gx ** 2 + .05 * np.abs(gy) * gx)[..., None]; P_.append((*gridm(pt[..., 0], pt[..., 1], pt[..., 2]), lin('#2f6a34') * r.uniform(.7, 1.3)))
    add('plante', P_, mat('feuille r', None, .32, attr=True, trans=.25)); gl_ = mat('ampoule', (1., .62, .24), emit=14.); q_ = lambda u: np.array([XB - .03, 1.85 - 3.5 * u, 2.36 - .22 * abs(math.sin(u * math.pi * 3))]); add('fil', [tube(q_(u), q_(u + .01), .002, .002, 5, False) for u in np.arange(0, .99, .01)], ps_); add('ampoules', [ball(q_(u) - [0, 0, .018], (.009, .009, .014), 10) for u in np.linspace(.02, .98, 26)], gl_)
    add('chaussures', [(rbox((0, 0, 0), (.13, .045, .035), .03, 4)[0] @ rot('z', a)[:3, :3].T + [x, y, .045], rbox((0, 0, 0), (.13, .045, .035), .03, 4)[1]) for x, y, a in ((1.02, -.92, .3), (1.10, -.78, .9))], mat('chaus', lin('#d8d4ca'), .8, bump=(120., .3, 2.)))
    # lumière : ciel par la fenêtre, poussière dans le rai de soleil
    lamp(((wx0 + wx1) / 2, W0 + .02, 1.5), 60, (.78, .88, 1.), kind='AREA', size=(1.55, 1.2), look=(0, -1, -.25)); lamp((.4, .1, 2.4), 17, (1., .86, .7), kind='AREA', size=(1.6, 1.6), look=(0, 0, -1))
    m, n = newmat('rai'); du = n('TexNoise', n('NewGeometry').outputs['Position'], None, 2.4, 4., .6); n('OutputMaterial', n('AddShader', n('BsdfTransparent'), n('Emission', (1., .78, .5), n.m('MULTIPLY', n.rampf(du.outputs[0], .3, .7), .03)))); g_ = lambda x, z: np.array([x, W0, z]) - S * ((z - .0) / S[2]); o = add('rai', [(np.array([[x, W0, wz0 + .06], [x, W0, wz1 - .06], g_(x, wz1 - .06), g_(x, wz0 + .06)]), np.array([[0, 1, 2, 3]])) for x in np.linspace(wx0 + .1, wx1 - .1, 5)], m, False); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    dm = mat('poussiere', (1., .85, .6), emit=2.6); ds = [(obj('d', mkmesh('d', *ball((0, 0, 0), 1, 6), dm)), r.uniform([1.2, -.7, .1], [3.4, 1.6, 1.8]), r.uniform(0, 6, 3), r.uniform(.0012, .0030)) for _ in range(110)]; G.tick.append(lambda t: [setm(o, tr(*(p + .06 * np.sin(t * .7 + ph) + [0, 0, .03 * (t - 21)])) @ sc(s_)) for o, p, ph, s_ in ds])
    add_dog(190000, rdog, DS, rlook, .62)
    def tick(t): G.scr.data.energy = 1.6 * (1 + .12 * math.sin(t * 31))
    G.tick.append(tick); return .55
SETS = {5: w5, 6: w6, 7: w7, 8: w8, 9: w9, 10: w10, 11: w11}
