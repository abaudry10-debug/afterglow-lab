# THE LAST SPARK : tous les modèles du jeu, écrits en code.   blender -b -P assets.py -- ../game/models [famille…]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; ONLY = A[1:]; os.makedirs(OUT, exist_ok=True)
FAM = {}
def fam(f): FAM[f.__name__] = f; return f
def V(*a): return Vector(a)

# ── végétation ── matières : bark, leaf, gill, bead
FL = ['bark', 'leaf', 'gill', 'bead']
def blade(G, rng, x, y, h, w, lean, q, a, m=1, segs=4, g1=1., curl=1.):
    d = V(math.cos(q), math.sin(q), 0); s = V(-d.y, d.x, 0); L = []
    for i in range(segs + 1):
        t = i / segs; p = V(x, y, 0) + d * lean * h * t ** (1 + curl) + V(0, 0, h * (t - .22 * lean * t * t)); ww = w * (1 - t) ** .7 * (.55 + 1.2 * t if t < .4 else 1.03)
        L.append((G.vert(p - s * ww, (0, t), g1 * t ** 1.6, t, a), G.vert(p + d * ww * .35, (.5, t), g1 * t ** 1.3, t, a), G.vert(p + s * ww, (1, t), g1 * t ** 1.6, t, a)))
    for i in range(segs): A_, B_ = L[i], L[i + 1]; G.face((A_[0], A_[1], B_[1], B_[0]), m); G.face((A_[1], A_[2], B_[2], B_[1]), m)
def strand(rng, L, n=7, r=.012, beads=3, drift=.12, m=1):
    """Liane tombante ; b = 0 en haut, 1 en bas."""
    G = Geo(); dx, dy = rng.uniform(-drift, drift), rng.uniform(-drift, drift); P = [V(dx * math.sin(t * 2.2), dy * math.sin(t * 1.7), -L * t) for t in [i / (n - 1) for i in range(n)]]; a = rng.random()
    G.add(tube(P, lambda t: r * (1 - .5 * t), 3, lambda t: .25 + .55 * t, None, a, False, m))
    for k in range(beads):
        t = 1 - k * rng.uniform(.10, .2) - (0 if k == 0 else .05); 
        if t < .2: break
        p = P[0].lerp(P[-1], t); p.x = dx * math.sin(t * 2.2); p.y = dy * math.sin(t * 1.7); s = rng.uniform(.030, .055) * (1.5 if k == 0 else 1)
        G.add(lathe([(0, -s * 1.7), (s * .8, -s * .8), (s, 0), (s * .55, s), (0, s * 1.6)], 6, [1] * 5, t, a, 3), T(*p))
    return G
def cap(rng, R_, H, sides=32, lobes=5, under=True, a=0., drop=.18):
    """Chapeau de champignon : dessus lisse tacheté, dessous à lamelles."""
    ph = rng.uniform(0, 6); wob = lambda q, t: (R_ * .07 * math.sin(lobes * q + ph) * t, -R_ * drop * .35 * (1 + math.sin(lobes * q + ph)) * t * t)
    n = 9; top = [(R_ * math.sin(t * math.pi / 2) ** .92, H * math.cos(t * math.pi / 2) ** 1.25 - R_ * drop * t ** 6) for t in [i / (n - 1) for i in range(n)]]; G = lathe(top, sides, [.05 + .95 * (i / (n - 1)) ** 7 for i in range(n)], .7, a, 1, wob=wob)
    if under:
        e = top[-1]; und = [e, (e[0] * .93, e[1] + H * .06), (R_ * .6, H * .28), (R_ * .3, H * .42), (R_ * .06, H * .40)]; w2 = lambda q, t: wob(q, 1 - t); G.add(lathe(und, sides, [1, .9, .75, .55, .4], .7, a, 2, wob=w2))
    return G
TR = ['bark', 'canopy', 'canopy_gill', 'canopy_bead']
def tree(rng, H, Rc, lean, n_str, second=True):
    G = Geo(); top = V(lean, lean * .3, H); P = curve((0, 0, -.4), (-lean * .5, .3, H * .35), (lean * .2, -.4, H * .7), top, 16); r0 = H * .055
    G.add(tube(P, lambda t: r0 * (.42 + .58 * (1 - t) ** 1.6 + .75 * math.exp(-t * 14)), 12, 0, 0., rng.random(), False, 0))
    for k in range(3):   # torons enroulés autour du tronc : silhouette organique
        ph = TAU * k / 3; Q = [p + V(math.cos(ph + i * .42), math.sin(ph + i * .42), 0) * r0 * (1.0 * (1 - i / 15) + .42) for i, p in enumerate(P)]; G.add(tube(Q, lambda t: r0 * (.34 - .18 * t), 7, lambda t: .0, 0., rng.random(), False, 0)); G.add(tube([q + V(math.cos(ph + i * .42), math.sin(ph + i * .42), 0) * r0 * (.30 - .16 * i / 15) for i, q in enumerate(Q)], lambda t: r0 * .055, 5, 1., 0., rng.random(), False, 3))
    for k in range(7):
        q = TAU * (k + rng.uniform(-.25, .25)) / 7; L = r0 * rng.uniform(3.4, 5.6); d = V(math.cos(q), math.sin(q), 0); s = V(-d.y, d.x, 0) * rng.uniform(-.8, .8); G.add(tube(curve(V(0, 0, r0 * 2.2) + d * r0 * .5, d * L * .35 + V(0, 0, r0 * 1.0), d * L * .7 + s + V(0, 0, r0 * .25), d * L + s * 1.6 + V(0, 0, -.35), 9), lambda t: r0 * (.52 - .38 * t), 7, 0, 0., rng.random(), False, 0))
    caps = [(top, Rc, Rc * .55)]
    if second:
        for t0, q, k in [(.62, rng.uniform(0, 6), .55), (.45, rng.uniform(0, 6), .36)][:2 if second is True else second]:
            p = P[int(t0 * 15)]; d = V(math.cos(q), math.sin(q), 0); e = p + d * Rc * (.55 + k * .5) + V(0, 0, H * .13); G.add(tube(curve(p, p + d * Rc * .4, e - V(0, 0, H * .06), e, 8), lambda t: r0 * (.34 - .14 * t), 8, 0, 0., 0, False, 0)); caps.append((e, Rc * k, Rc * k * .55))
    for i, (p, r, h) in enumerate(caps):
        n0 = len(G.v); tilt = R('X', rng.uniform(-.16, .16)) @ R('Y', rng.uniform(-.16, .16)); G.add(cap(rng, r, h, 40 if i == 0 else 28, rng.choice((5, 6, 7)), a=rng.random()), T(*(p - V(0, 0, h * .42))) @ tilt, b=0.)
        for k in range(int(n_str * (r / Rc) ** 1.2)):
            q = rng.uniform(0, TAU); f = math.sqrt(rng.uniform(.18, .92)); L = rng.uniform(.10, .36) * H * (.55 + .6 * f) * (.6 + .4 * r / Rc); G.add(strand(rng, L, beads=rng.choice((2, 3, 4)), r=.016), T(*(p + V(math.cos(q) * r * f, math.sin(q) * r * f, h * (-.42 + .30 * (1 - f)) - r * .10 * f))))
        G.uv2[n0:] = [(p.x / 16 + .5, p.y / 16 + .5)] * (len(G.v) - n0)   # axe du chapeau : le shader le referme comme un parapluie
    return G
def fern(rng, n, L, w):
    G = Geo()
    for k in range(n):
        q = TAU * (k + rng.uniform(-.3, .3)) / n; l = L * rng.uniform(.75, 1.1); d = V(math.cos(q), math.sin(q), 0); s = V(-d.y, d.x, 0); up = rng.uniform(.75, 1.15); a = rng.random(); P = curve((0, 0, 0), d * l * .15 + V(0, 0, l * .62 * up), d * l * .62 + V(0, 0, l * .82 * up), d * l * .98 + V(0, 0, l * .30 * up), 13)
        G.add(tube(P, lambda t: .016 * l * (1.1 - t), 4, .15, None, a, False, 1))
        for i in range(2, 13):
            t = i / 12; p = P[i]; dr = (P[min(12, i + 1)] - P[i - 1]).normalized(); lw = w * l * math.sin(math.pi * min(1, t * .92 + .08)) ** .7 * (1.05 - .55 * t)
            for sg in (-1, 1):
                e = p + (s * sg * .92 + dr * .45).normalized() * lw + V(0, 0, -lw * .28); c = (p + e) / 2 + V(0, 0, lw * .12); ww = dr * lw * .17
                I = [G.vert(p, (.5, 0), .10, t, a), G.vert(c - ww, (0, .5), .30, t, a), G.vert(e, (.5, 1), 1., t, a), G.vert(c + ww, (1, .5), .30, t, a)]; G.face(I if sg > 0 else I[::-1], 1)
    return G
def flower(rng, n, r, layers=2, h=.25):
    """Pétales modelés ouverts ; uv2 = direction du pétale, b = distance à la base : le shader les referme."""
    G = tube([(0, 0, -.05), (.01, 0, h * .5), (0, 0, h)], .022, 5, .1, 0., 0, False, 1)
    for ly in range(layers):
        for k in range(n):
            q = TAU * (k + ly * .5) / n; d = V(math.cos(q), math.sin(q), 0); s = V(-d.y, d.x, 0); rr = r * (1 - .28 * ly); a = rng.random(); rows = []; sl = .28 + .55 * ly
            for i in range(6):
                t = i / 5; ww = rr * .30 * math.sin(math.pi * (t * .86 + .10)) ** .8; c = d * rr * t + V(0, 0, h + rr * (sl * t - .38 * t * t * (1 - .5 * ly))); u2 = (math.cos(q) * .5 + .5, math.sin(q) * .5 + .5)
                rows.append([G.vert(c - s * ww + V(0, 0, ww * .35), (0, t), .25 + .75 * t ** 2, t, a, u2), G.vert(c, (.5, t), .55 * (1 - t) + .15, t, a, u2), G.vert(c + s * ww + V(0, 0, ww * .35), (1, t), .25 + .75 * t ** 2, t, a, u2)])
            for i in range(5): A_, B_ = rows[i], rows[i + 1]; G.face((A_[0], A_[1], B_[1], B_[0]), 1); G.face((A_[1], A_[2], B_[2], B_[1]), 1)
    G.add(lathe([(0, .07), (.05, .05), (.06, 0), (0, -.03)], 8, [1] * 4, 0., .5, 3), T(0, 0, h + .05)); return G
@fam
def flora():
    O = []; mk = lambda n, G, mats=FL, **k: O.append(make(n, G, mats, **k))
    for i in range(3):
        rng = random.Random(10 + i); G = Geo()
        for k in range(13): q = rng.uniform(0, TAU); d = rng.uniform(0, .20); blade(G, rng, d * math.cos(q), d * math.sin(q), rng.uniform(.22, .62) * (1.35 if i == 2 else 1), rng.uniform(.010, .018), rng.uniform(.25, .9), q + rng.uniform(-.8, .8), rng.random(), segs=3)
        mk(f'grass_{"abc"[i]}', G, ao=0)
    for i, (n, L, w) in enumerate([(9, 1.05, .30), (7, 1.5, .24)]): mk(f'fern_{"ab"[i]}', fern(random.Random(20 + i), n, L, w), ao=16, ao_dist=.5, ground=True)
    for i in range(2):   # tiges à clochettes
        rng = random.Random(30 + i); G = Geo()
        for s in range(3 if i == 0 else 4):
            q = rng.uniform(0, TAU); H = rng.uniform(1.3, 2.5); d = V(math.cos(q), math.sin(q), 0); o = d * .12 * s; P = curve(o, o + V(0, 0, H * .7), o + d * H * .22 + V(0, 0, H * 1.12), o + d * H * .62 + V(0, 0, H * .78), 16); a = rng.random(); G.add(tube(P, lambda t: .024 * (1.25 - t), 5, .08, None, a, False, 1))
            for k in range(5):
                j = 7 + 2 * k; p = P[min(15, j)]; z = .10 + .05 * rng.random(); sz = .13 * (1.05 - .1 * k) * H / 2; G.add(tube([p, p - V(0, 0, z)], .006, 3, .2, .8, a, False, 1)); G.add(lathe([(.012, 0), (sz * .55, -sz * .25), (sz * .72, -sz * .85), (sz * 1.0, -sz * 1.45), (sz * .82, -sz * 1.38), (sz * .5, -sz * .7), (0, -sz * .4)], 10, [.2, .35, .6, 1, 1, .9, .8], .85, a, 1, 5, .06), T(*(p - V(0, 0, z)))); G.add(lathe([(0, -sz * 1.5), (sz * .20, -sz * 1.3), (0, -sz * .9)], 6, [1] * 3, .85, a, 3), T(*(p - V(0, 0, z))))
        mk(f'bells_{"ab"[i]}', G, ao=12, ao_dist=.4)
    for i in range(3):   # petits champignons en bouquet
        rng = random.Random(40 + i); G = Geo()
        for s in range(5 if i < 2 else 1):
            q = rng.uniform(0, TAU); d = 0 if s == 0 else rng.uniform(.22, .5); H = (rng.uniform(.25, .75) if s else .95) * (1 if i < 2 else 2.6); e = V(d * 1.5 * math.cos(q), d * 1.5 * math.sin(q), H); r = H * rng.uniform(.30, .42); a = rng.random()
            G.add(tube(curve((d * math.cos(q), d * math.sin(q), -.05), (d * math.cos(q), d * math.sin(q), H * .4), e - V(0, 0, H * .3), e, 8), lambda t: H * (.075 - .035 * t), 8, lambda t: .05 + .25 * t, lambda t: t * .7, a, False, 1)); G.add(cap(rng, r, r * .75, 22, 5, a=a), T(*(e - V(0, 0, r * .3))) @ R('X', rng.uniform(-.2, .2)))
        mk(f'shroom_{"abc"[i]}', G, ao=24, ao_dist=.5, ground=True)
    for i, (n, r, h) in enumerate([(7, .34, .30), (9, .62, .5)]): mk(f'flower_{"ab"[i]}', flower(random.Random(50 + i), n, r, 2 + i, h), ao=0)
    rng = random.Random(60); G = Geo()   # nénuphar
    G.add(lathe([(0, .02), (.30, .018), (.52, .03), (.60, .09), (.585, .055), (.3, -.01)], 26, [.15, .12, .3, 1, .8, 0], .2, .3, 1, arc=(.22, TAU - .22))); G.add(flower(rng, 7, .26, 2, .10), T(.12, .06, 0)); mk('lily', G, ao=0)
    G = Geo(); rng = random.Random(61)   # corail tubulaire
    for k in range(9): q = rng.uniform(0, TAU); d = rng.uniform(.02, .32); H = rng.uniform(.35, 1.15) * (1.15 - d); r = rng.uniform(.05, .10); a = rng.random(); e = V(math.cos(q) * d * 1.7, math.sin(q) * d * 1.7, H); G.add(tube(curve((d * math.cos(q), d * math.sin(q), -.05), (d * math.cos(q), d * math.sin(q), H * .5), e - V(0, 0, H * .3), e, 7), lambda t: r * (.8 + .5 * t ** 3), 9, lambda t: .04 + .4 * t ** 4, lambda t: t * .3, a, False, 1)); G.add(lathe([(r * 1.3, 0), (r * 1.05, .02), (r * .8, -.10), (0, -.16)], 9, [1, 1, 1, .9], .3, a, 3), T(*e))
    mk('coral', G, ao=24, ao_dist=.5, ground=True)
    G = Geo(); rng = random.Random(62)   # rideau de lianes pour les arches
    for k in range(26): G.add(strand(rng, rng.uniform(.6, 3.2), beads=3, r=.013), T(rng.uniform(-1.5, 1.5), rng.uniform(-.25, .25), 0))
    mk('vines', G, ao=0)
    mk('tree_a', tree(random.Random(70), 9.5, 4.2, 1.4, 120), ao=20, ao_dist=2.5, ground=True, mats=TR); mk('tree_b', tree(random.Random(71), 13., 5.4, -1.8, 150), ao=20, ao_dist=3, ground=True, mats=TR); mk('tree_c', tree(random.Random(77), 6.2, 2.7, .7, 70, 1), ao=20, ao_dist=2, ground=True, mats=TR)
    return O

# ── roche et cristal ──
def block(rng, sx, sy, sz, j=.05, bev=.07):
    import bmesh
    bm = bmesh.new()
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1): bm.verts.new((x * sx / 2 + rng.uniform(-j, j), y * sy / 2 + rng.uniform(-j, j), z * sz / 2 + rng.uniform(-j, j)))
    if rng.random() < .6: v = rng.choice(list(bm.verts)); v.co *= rng.uniform(.72, .9)   # un coin ébréché
    bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=.12, verts=bm.verts, edges=bm.edges); bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bev, segments=2, affect='EDGES', profile=.6, clamp_overlap=True); bm.verts.index_update(); a = rng.random(); G = Geo()
    for v in bm.verts: G.vert(v.co, a=a)
    for f in bm.faces: G.face([v.index for v in f.verts])
    bm.free(); return G
@fam
def rocks():
    O = []
    for i in range(5): rng = random.Random(100 + i); s = [(1, .8, .7), (1.3, .9, .5), (.8, .8, 1.2), (1.5, 1.1, .9), (.7, .6, .45)][i]; G = hull(rng, *s, n=22 + 3 * i, power=.8); O.append(make(f'rock_{"abcde"[i]}', G, ['rock'], ao=20, ao_dist=1.5, ground=True, angle=40))
    for i in range(3):   # falaises : grands pans verticaux serrés, gradins au pied
        rng = random.Random(120 + i); G = Geo(); H = (9, 13, 17)[i]
        for k in range(8):
            q = TAU * k / 7 + rng.uniform(-.3, .3); d = 0 if k == 7 else rng.uniform(1.7, 2.7); h = H * (1. if k == 7 else rng.uniform(.38, .9)); w = rng.uniform(1.5, 2.3) * (1.35 if k == 7 else 1); G.add(hull(rng, w, w * rng.uniform(.75, 1), h * .60, 22, power=.55), T(math.cos(q) * d * 1.35, math.sin(q) * d, h * .42) @ R('Z', rng.uniform(0, 3)) @ R('X', rng.uniform(-.09, .09)) @ R('Y', rng.uniform(-.09, .09)), a=rng.random())
        for k in range(7): q = TAU * k / 7 + rng.uniform(-.4, .4); s = rng.uniform(.8, 1.7); G.add(hull(rng, s * 1.2, s, s * .9, 18, power=.7), T(math.cos(q) * rng.uniform(4, 5.4), math.sin(q) * rng.uniform(3, 4.2), s * .25) @ R('Z', rng.uniform(0, 3)), a=rng.random())
        O.append(make(f'cliff_{"abc"[i]}', G, ['rock'], ao=24, ao_dist=4, ground=True, angle=40))
    return O
@fam
def crystals():
    O = []
    def cluster(rng, n, H, spread):
        G = Geo()
        for k in range(n): t = 0 if k == 0 else rng.uniform(.35, 1); q = TAU * k / max(1, n - 1) + rng.uniform(-.4, .4); h = H * (1 - .62 * t) * rng.uniform(.8, 1.1); G.add(crystal(rng, h, h * rng.uniform(.12, .17), rng.choice((5, 6, 6)), .15, rng.random()), T(math.cos(q) * spread * t, math.sin(q) * spread * t, 0) @ R('Z', q) @ R('Y', t * rng.uniform(.45, .95)))
        return G
    for i, (n, H, s) in enumerate([(7, 1.3, .28), (10, 2.3, .5), (5, .7, .16), (13, 3.8, .85)]): O.append(make(f'crystal_{"abcd"[i]}', cluster(random.Random(200 + i), n, H, s), ['crystal'], ao=0))
    G = Geo(); rng = random.Random(210); up = crystal(rng, 1.75, .52, 6, .5, .2); G.add(up); dn = crystal(rng, 1.05, .52, 6, .5, .6)   # le grand éclat : deux pointes, éclats en orbite
    G = Geo(); an = [TAU * k / 7 for k in range(7)]; tp, bt = V(.05, .02, 1.75), V(-.03, 0, -1.15); r1 = [rng.uniform(.46, .58) for _ in an]; r2 = [rng.uniform(.36, .50) for _ in an]
    p1 = [V(math.cos(q) * r, math.sin(q) * r, .28 + rng.uniform(-.1, .1)) for q, r in zip(an, r1)]; p2 = [V(math.cos(q + .2) * r, math.sin(q + .2) * r, -.30 + rng.uniform(-.1, .1)) for q, r in zip(an, r2)]
    def F(ps, g): I = [G.vert(p, (i / 3, abs(p.z) / 1.75), g + .4 * (abs(p.z) > 1), 0, .3) for i, p in enumerate(ps)]; G.face(I, 0, False)
    for k in range(7): q = (k + 1) % 7; F((p1[k], p1[q], tp), .55); F((p2[k], p2[q], p1[q]), .5); F((p2[k], p1[q], p1[k]), .5); F((p2[q], p2[k], bt), .55)
    O.append(make('shard', G, ['crystal'], ao=0)); G = Geo()
    for k in range(6): q = TAU * k / 6; h = rng.uniform(.35, .7); G.add(crystal(rng, h, h * .17, 5, .5, rng.random()), T(math.cos(q) * 1.05, math.sin(q) * 1.05, rng.uniform(-.4, .5)) @ R('Z', q) @ R('Y', rng.uniform(-.5, .5)) @ T(0, 0, -h / 2))
    O.append(make('shard_bits', G, ['crystal'], ao=0)); return O

# ── les galets : de petits êtres qui dorment comme des cailloux ── matières : pebble, leaf, bead, eyelid
@fam
def pebble():
    O = []; G = superell(.50, .44, .40, .82, .86, 28, 18, 0, .35)   # le corps : un galet
    for i, p in enumerate(G.v): x, y, z = p; G.v[i] = (x * (1 + .10 * (z < 0)), y, z * (1 if z > 0 else .72) + .02 * math.sin(5 * x + 3 * y)); G.g[i] = .8 * max(0, 1 - ((abs(x) - .27) ** 2 + (z + .02) ** 2) / .0045) if y < 0 else 0   # deux joues qui s'allument
    O.append(make('pebble_body', G, ['pebble'], ao=24, ao_dist=.5, ground=False)); G = Geo()
    G.add(tube(curve((0, 0, .36), (.01, .02, .48), (-.05, .02, .58), (-.02, 0, .68), 8), .014, 6, .2, None, .3, False, 0))   # une pousse sur la tête
    for sx, L in ((-1, .20), (1, .26)):
        rows = []
        for i in range(6): t = i / 5; w = .055 * math.sin(math.pi * (t * .9 + .08)); c = V(-.02 + sx * L * t, 0, .67 + .10 * math.sin(t * 2.4) - .02 * t); rows.append((G.vert(c + V(0, -w, .015), (0, t), .2 + .6 * t, .5 + .5 * t, .3), G.vert(c, (.5, t), .15, .5 + .5 * t, .3), G.vert(c + V(0, w, .015), (1, t), .2 + .6 * t, .5 + .5 * t, .3)))
        for i in range(5): a, b = rows[i], rows[i + 1]; G.face((a[0], a[1], b[1], b[0]), 0); G.face((a[1], a[2], b[2], b[1]), 0)
    G.add(lathe([(0, -.035), (.030, -.012), (.032, .012), (0, .038)], 10, [1] * 4, .6, .5, 1), T(-.02, 0, .72)); O.append(make('pebble_sprout', G, ['leaf', 'bead'], ao=0))
    O.append(make('pebble_eye', superell(.052, .030, .078, 1, 1, 16, 12), ['visor'], ao=0)); O.append(make('pebble_glint', superell(.017, .010, .022, 1, 1, 10, 8), ['glint'], ao=0))
    G = Geo(); [G.add(superell(.13, .15, .075, .9, .9, 14, 8, 0, .35), T(sx * .20, -.05, -.25)) for sx in (-1, 1)]; O.append(make('pebble_feet', G, ['pebble'], ao=0)); return O

# ── ruines ── une seule langue : l'anneau et la gorge de lumière. matières : stone, metal
def ring_blocks(rng, R0, w, d, a0, a1, n, gap=.012, jit=.03, gw=.16, segs=4, drop=0.):
    G = Geo(); P, M = notch(w, d, gw, min(.10, d * .16), min(.07, w * .1))
    for k in range(n):
        if rng.random() < drop: continue
        b0, b1 = a0 + (a1 - a0) * k / n + gap, a0 + (a1 - a0) * (k + 1) / n - gap; s = rng.uniform(-jit, jit); G.add(sweep_arc(P, R0 + s, b0, b1, segs, rng.random(), gm=M), T(0, rng.uniform(-jit, jit), 0))
    return G
def drum(r, h, a, flutes=12, g=.0):
    c = .05 * r / .5; return lathe([(0, 0), (r - c, 0), (r, c), (r, h - c), (r - c, h), (0, h)], flutes * 4, [0, 0, g, g, 0, 0], 0., a, 0, flutes, .025)
def pillar(rng, H, r, broken=False):
    G = Geo(); G.add(block(rng, r * 3, r * 3, .35, .02, .05), T(0, 0, .12)); G.add(lathe([(r * 1.35, .28), (r * 1.42, .36), (r * 1.35, .46), (r * 1.1, .5)], 32, None, 0., rng.random())); z = .5
    while z < H: h = rng.uniform(.7, 1.05); G.add(drum(r * (1 - .12 * z / H), h, rng.random()), T(rng.uniform(-.02, .02), rng.uniform(-.02, .02), z)); z += h; G.add(lathe([(r * .80, z - .01), (r * .80, z + .09)], 24, [1, 1], 0., rng.random())); z += .08
    if broken: G.add(hull(rng, r * .9, r * .9, .5, 18), T(0, 0, z - .1)); return G
    G.add(lathe([(r * .9, z), (r * 1.35, z + .22), (r * 1.4, z + .34), (0, z + .34)], 32, None, 0., .3)); G.add(block(rng, r * 3, r * 3, .3, .02, .05), T(0, 0, z + .48)); return G
@fam
def ruins():
    O = []; mk = lambda n, G, **k: O.append(make(n, G, ['stone'], **{**dict(ao=24, ao_dist=1.6, ground=True, angle=38), **k}))
    rng = random.Random(300); G = ring_blocks(rng, 3.6, .95, .9, -.42, math.pi + .42, 15); base = Geo()
    for sx in (-1, 1): base.add(block(rng, 1.9, 1.7, .9, .05, .08), T(sx * 3.35, 0, .35)); base.add(block(rng, 1.4, 1.3, .7, .04, .07), T(sx * 3.4, .05, 1.05))
    mk('arch', Geo().add(G, T(0, 0, 2.7)).add(base)); rng = random.Random(301); G = ring_blocks(rng, 3.6, .95, .9, -.42, 1.95, 10, jit=.06)
    B = Geo().add(G, T(0, 0, 2.7)).add(base); [B.add(ring_blocks(rng, 3.6, .95, .9, 0, .24, 1), T(-5.6 + 1.1 * k, 1.2 + 1.5 * k, .15) @ R('X', 1.45) @ R('Z', k * 1.3) @ T(-3.6, 0, 0)) for k in range(2)]; mk('arch_broken', B)
    mk('pillar', pillar(random.Random(310), 5.2, .55)); mk('pillar_tall', pillar(random.Random(312), 8.4, .7)); mk('pillar_broken', pillar(random.Random(311), 2.2, .55, True))
    rng = random.Random(320); G = Geo()   # obélisque à deux lames et gorge centrale
    for sx in (-1, 1):
        n = 5
        for k in range(n): z0, z1 = .5 + k * 1.05, .5 + (k + 1) * 1.05 - .03; w = .52 - .055 * k; G.add(block(rng, w, .85 - .07 * k, z1 - z0, .015, .05), T(sx * (.10 + w / 2), 0, (z0 + z1) / 2))
    G.add(tube([(0, 0, .4), (0, 0, 5.6)], .09, 4, 1., 0., .5, True)); G.add(block(rng, 2.0, 1.6, .55, .03, .07), T(0, 0, .2)); G.add(ring_blocks(rng, .62, .22, .24, 0, TAU, 8, .03, .0, .06, 3), T(0, 0, 6.35)); mk('obelisk', G)
    rng = random.Random(330); G = Geo()   # dallage rond : trois couronnes de pierres et deux gorges
    for r0, r1, n in ((0.15, .85, 5), (1.0, 1.9, 11), (2.05, 3.1, 17)):
        for k in range(n):
            if r1 > 3 and rng.random() < .22: continue
            a0, a1 = TAU * k / n + .02 / r1, TAU * (k + 1) / n - .02 / r1; h = .16 + rng.uniform(-.035, .035); c = .035; L = [(r0, 0), (r0, h - c), (r0 + c, h), (r1 - c, h), (r1, h - c), (r1, 0)]; g = lathe(L, 4, None, 0., rng.random(), arc=(a0, a1), smooth=False)
            end_caps(g, 6, 5, a0, a1)
            G.add(g)
    G.add(lathe([(0, .075), (3.0, .07), (3.04, -.1)], 40, None, 0., .1))
    for r in (.925, 1.975): G.add(lathe([(r - .06, .09), (r + .06, .09)], 48, [1, 1], 0., .5))
    mk('plaza', G, ao=16, ao_dist=.4)
    for i in range(3): rng = random.Random(340 + i); mk(f'stone_{"abc"[i]}', block(rng, (1.1, .8, 1.5)[i], (.8, .7, .9)[i], (.55, .7, .4)[i], .06, .07), ao=12)
    rng = random.Random(350); G = Geo(); Rg = 2.3; cz = 2.75; z = 0   # mur à porte de lune
    while z < 6.2:
        h = rng.uniform(.62, .85); x = -5.2 + rng.uniform(-.4, .2)
        while x < 5.2:
            w = rng.uniform(.9, 1.7); cx = x + w / 2; top = 6.2 - .9 * abs(math.sin(cx * .8)) - (.35 * max(0, cx) if cx > 2 else 0)
            if math.hypot(max(0, abs(cx) - w * .42), z + h / 2 - cz) > Rg + .55 and z + h < top: G.add(block(rng, w - .03, .85 + rng.uniform(-.08, .08), h - .03, .02, .06), T(cx, rng.uniform(-.04, .04), z + h / 2))
            x += w
        z += h
    G.add(ring_blocks(rng, Rg + .25, .62, 1.15, -.98, math.pi + .98, 17, .012, .02, .13), T(0, 0, cz)); mk('moongate', G)
    rng = random.Random(360); G = ring_blocks(rng, 9., 1.7, 1.5, .2, 2.5, 15, .008, .05, .26, 4); mk('ring_giant', Geo().add(G, T(0, 0, -1.2)), ao_dist=2.5)
    G = Geo(); rng = random.Random(370); [G.add(block(rng, 3.6 - .1 * k, .75, .34, .03, .05), T(0, k * .62, .02 + k * .24)) for k in range(6)]; mk('stairs', G)
    return O
@fam
def sources():
    O = []; mk = lambda n, G, **k: O.append(make(n, G, ['stone'], **{**dict(ao=24, ao_dist=1.0, ground=True, angle=38), **k}))
    def claw(rng, n, r0, h, r1, w, lean=0.):   # griffes de pierre recourbées
        G = Geo()
        for k in range(n):
            q = TAU * (k + .5) / n; P = curve((r0, 0, 0), (r0 * 1.55, 0, h * .45), (r0 * 1.35, 0, h * .85), (r1, 0, h), 10); g = tube(P, lambda t: w * (1.05 - .8 * t ** 1.5), 6, 0, 0., rng.random(), True, 0, squash=.7); g.add(tube([p + V(w * .82 * (1 - .75 * i / 9), 0, w * .15) for i, p in enumerate(P)][1:9], lambda t: w * .13, 4, 1., 0., .5, False)); G.add(g, R('Z', q))
        return G
    rng = random.Random(400); G = Geo().add(lathe([(0, .55), (.75, .5), (.85, .42), (.88, .3), (1.25, .26), (1.35, .16), (1.38, -.2)], 40, [1, 1, 0, 0, 0, 0, 0], 0., .4)); G.add(claw(rng, 5, .95, 1.35, .72, .20), T(0, 0, .15)); mk('socket_shard', G)
    rng = random.Random(410); G = lathe([(0, .62), (1.0, .66), (1.3, .86), (1.42, .98), (1.62, .98), (1.66, .86), (1.45, .55), (.95, .28), (1.05, .12), (1.35, .06), (1.4, -.3)], 44, [1, .8, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0., .4, 0, 11, .012); mk('socket_well', G)
    for i, (r, w) in enumerate([(1.62, .26), (1.22, .20)]): mk(f'well_ring_{"ab"[i]}', ring_blocks(random.Random(411 + i), r, w, w * 1.15, 0, TAU, 12, .02, .0, .07, 4), ground=False)
    rng = random.Random(420); G = Geo().add(lathe([(0, .42), (1.2, .40), (1.3, .30), (1.7, .28), (1.8, .18), (1.82, -.3)], 8, [0] * 6, 0., .4, smooth=False))
    for sx in (-1, 1): P = curve((sx * 1.05, 0, .3), (sx * 2.1, 0, 1.2), (sx * 2.15, 0, 2.7), (sx * 1.0, 0, 3.9), 14); G.add(tube(P, lambda t: .30 * (1.05 - .8 * t ** 1.6), 6, 0, 0., rng.random(), True)); G.add(tube([p + V(0, -.27 * (1 - .75 * (j / 13) ** 1.6), 0) for j, p in enumerate(P)][1:12], .035, 4, 1., 0., .5, False)); G.add(tube([p + V(0, .27 * (1 - .75 * (j / 13) ** 1.6), 0) for j, p in enumerate(P)][1:12], .035, 4, 1., 0., .5, False))
    mk('socket_sun', G); G = Geo(); G.add(ring_blocks(rng, .98, .24, .26, 0, TAU, 12, .025, 0, .07, 3))
    for k in range(12): G.add(sweep_arc([(-.62, -.05), (0, -.09), (0, .09), (-.62, .05)], .80, TAU * k / 12 + .05, TAU * (k + 1) / 12 - .05, 3, rng.random(), gm=[1, 1, 1, 1]))
    mk('sun_disc', G, ground=False); mk('sun_core', lathe([(0, -.13), (.15, -.10), (.17, 0), (.15, .10), (0, .13)], 20, [1] * 5, 0., .5), ao=0); return O
@fam
def heart():
    O = []; mk = lambda n, G, **k: O.append(make(n, G, ['stone'], **{**dict(ao=24, ao_dist=2.2, ground=True, angle=38), **k})); rng = random.Random(500)
    G = Geo()   # socle en gradins octogonaux, gorges rayonnantes
    for r0, r1, z, h, n in ((0, 3.2, 1.75, .5, 8), (3.2, 4.9, 1.2, .5, 16), (4.9, 6.7, .65, .5, 24), (6.7, 8.6, .1, .5, 24)):
        for k in range(n):
            a0, a1 = TAU * k / n + .025 / max(1, r1), TAU * (k + 1) / n - .025 / max(1, r1); c = .07; hh = h + rng.uniform(-.03, .03); L = [(max(r0 - .5, .01), z), (max(r0 - .5, .01), z + hh), (r1 - c, z + hh), (r1, z + hh - c), (r1, z - .9)]; g = lathe(L, 3, None, 0., rng.random(), arc=(a0, a1), smooth=False)
            end_caps(g, 5, 4, a0, a1)
            G.add(g)
        G.add(lathe([(r1 - .42, z + h + .012), (r1 - .30, z + h + .012)], 72, [1, 1], 0., .5))
    for k in range(8): q = TAU * k / 8; G.add(tube([(math.cos(q) * r, math.sin(q) * r, z) for r, z in ((1.0, 2.26), (3.15, 2.26), (3.22, 1.71), (4.85, 1.71), (4.92, 1.16), (6.65, 1.16), (6.72, .61), (8.55, .61))], .06, 4, 1., 0., .5, False))
    mk('base', G)
    G = Geo()   # une corne ; quatre exemplaires dans la scène
    P = curve((8.0, 0, -.5), (13.2, 0, 5.), (12.6, 0, 14.5), (5.2, 0, 21.0), 30); n = 15
    for k in range(n):
        seg = P[2 * k:2 * k + 3]; t0 = k / n; f = lambda t: 1.35 * (1 - .84 * ((k + t) / n) ** 1.3); g = tube([seg[0].lerp(seg[1], .04), seg[1], seg[2].lerp(seg[1], .03)] if len(seg) == 3 else [seg[0], seg[1]], f, 8, 0, 0., rng.random(), True, squash=.72); [g.smooth.__setitem__(i, False) for i in range(len(g.smooth))]; G.add(g)
    I_ = [p + (V(5, 0, 9) - p).normalized() * 1.35 * (1 - .84 * (i / 29) ** 1.3) * 1.0 for i, p in enumerate(P)]; G.add(tube(I_[2:29], lambda t: .13 - .07 * t, 5, 1., 0., .5, False)); mk('horn', G)
    for nm, r, w, d, n, gw in (('ring_a', 7.4, 1.05, 1.15, 24, .20), ('ring_b', 5.7, .80, .9, 20, .16), ('ring_c', 4.3, .60, .7, 16, .12)): g = ring_blocks(rng, r, w, d, 0, TAU, n, .012, 0, gw, 4); [g.add(block(rng, .5 * w, d * 1.25, w * 1.5, .0, .05), R('Y', TAU * k / 8) @ T(r, 0, 0)) for k in range(8)]; mk(nm, g, ground=False)
    G = Geo(); rows = []   # un pétale de métal ; huit exemplaires. pivot à la base
    for i in range(13):
        t = i / 12; w = 1.42 * math.sin(math.pi * min(1, .10 + t * .90) ** 1.25) ** .62; z = 3.7 * t; x = 1.25 * math.sin(math.pi * t * .86) ** .9 + .25 * (1 - t); rows.append([(x - .42 * (u * u) * w, w * u, z) for u in (-1, -.55, -.08, .08, .55, 1)])
    for side, off in ((1, 0.), (-1, -.09)):
        I = [[G.vert(V(*p) + V(off, 0, 0), (j / 5, i / 12), (1. if j in (2, 3) else 0.) + (.0 if 0 < j < 5 else .55), i / 12, .5) for j, p in enumerate(r)] for i, r in enumerate(rows)]
        for i in range(12):
            for j in range(5): q = (I[i][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j]); G.face(q if side > 0 else q[::-1])
    mk('petal', G, ground=False, ao=12); O[-1].data.materials[0] = bpy.data.materials.get('petal') or bpy.data.materials.new('petal')
    return O

# ── le robot : EMBER ── matières : shell, accent, dark, visor, eye, spark, glass
@fam
def robot():
    RB = ['shell', 'accent', 'dark', 'visor', 'eye', 'spark', 'glass']; O = []
    def mk(n, G, loc=(0, 0, 0), **k): o = make(n, G, RB, **{**dict(ao=24, ao_dist=.25, angle=50), **k}); o.location = loc; O.append(o)
    # avant = -y dans Blender. origines aux articulations
    G = Geo().add(superell(.225, .205, .225, .85, .9, 28, 18, 0)); G.add(lathe([(.226, -.03), (.236, -.025), (.236, .015), (.226, .02)], 32, None, 0., 0, 1), T(0, 0, -.045) @ S(1, .91, 1)); G.add(lathe([(.12, 0), (.15, .03), (.12, .07), (.09, .09)], 20, None, 0, 0, 2), T(0, 0, .185)); G.add(lathe([(.075, 0), (.075, .02), (.055, .03), (0, .03)], 20, [0, 0, 1, 1], 0, 0, 1), T(0, -.185, .06) @ R('X', math.pi / 2 - .15)); G.add(lathe([(.045, .031), (0, .034)], 16, [1, 1], 0, 0, 5), T(0, -.185, .06) @ R('X', math.pi / 2 - .15)); G.add(superell(.17, .15, .08, .8, .9, 20, 8, 2), T(0, 0, -.19)); mk('body', G, (0, 0, .47))
    G = Geo().add(superell(.33, .275, .245, .62, .72, 40, 26, 0), T(0, 0, .24))   # grosse tête arrondie : la silhouette
    G.add(superell(.262, .10, .160, .5, .55, 32, 16, 3), T(0, -.205, .235)); rim = [(0, 0)]; G.add(superell(.283, .085, .182, .5, .55, 32, 16, 2), T(0, -.198, .235))
    for sx in (-1, 1): G.add(lathe([(.115, -.02), (.125, .02), (.118, .055), (.085, .075), (.05, .06), (0, .06)], 24, None, 0, 0, 1), T(sx * .315, .01, .235) @ R('Y', sx * math.pi / 2)); G.add(lathe([(.045, .078), (0, .082)], 16, [1, 1], 0, 0, 5), T(sx * .315, .01, .235) @ R('Y', sx * math.pi / 2)); G.add(tube([(sx * .20, .05, .43), (sx * .25, .08, .58), (sx * .33, .10, .74)], lambda t: .026 - .013 * t, 8, 0, 0, 0, True, 2)); G.add(superell(.040, .040, .060, .9, .9, 12, 8, 1), T(sx * .336, .104, .765) @ R('Y', sx * .45))
    G.add(superell(.07, .20, .035, .7, .7, 20, 8, 1), T(0, .03, .475))
    G.add(superell(.062, .285, .256, .5, .72, 28, 26, 1), T(0, .004, .24))   # bande orange jusqu'à la nuque : vu de dos, on lit un dos et pas un visage
    for z in (.33, .27, .21): G.add(superell(.036, .012, .013, .5, .5, 12, 6, 2), T(0, .283 - .5 * abs(z - .25) ** 1.5, z))
    mk('head', G, (0, 0, .70))
    G = Geo().add(superell(.046, .022, .072, .8, .9, 16, 10, 4)); mk('eye', G, (0, -.302, .245), ao=0)
    G = Geo()   # la lanterne : dôme de verre, cage, socle
    G.add(lathe([(.0, -.17), (.11, -.165), (.135, -.13), (.13, -.095), (.105, -.085)], 24, None, 0, 0, 1)); G.add(lathe([(.105, .115), (.125, .125), (.12, .16), (.06, .19), (0, .195)], 24, None, 0, 0, 1)); G.add(lathe([(.03, .19), (.045, .215), (.03, .24), (0, .245)], 12, None, 0, 0, 2))
    for k in range(6): q = TAU * (k + .5) / 6; G.add(tube([(math.cos(q) * r, math.sin(q) * r, z) for r, z in ((.108, -.09), (.132, -.03), (.134, .05), (.112, .12))], .0085, 6, 0, 0, 0, False, 2))
    G.add(block(random.Random(1), .13, .10, .16, 0, .02), T(0, -.12, -.02)); [G.m.__setitem__(i, 2) for i in range(len(G.m) - 0) if i >= len(G.m) - 1]; mk('lantern', G, (0, .315, .56)); mk('lantern_glass', lathe([(.10, -.09), (.122, -.03), (.124, .05), (.104, .12)], 24, None, 0, 0, 6), (0, .315, .56), ao=0); mk('spark', superell(.052, .052, .068, 1, 1, 14, 10, 5), (0, .315, .575), ao=0)
    for sx, s in ((-1, 'l'), (1, 'r')):
        G = Geo().add(superell(.068, .068, .068, 1, 1, 14, 10, 1)); G.add(tube([(0, 0, 0), (sx * .012, 0, -.10), (sx * .01, 0, -.17)], .033, 10, 0, 0, 0, False, 2)); G.add(superell(.058, .062, .075, .85, .9, 16, 10, 0), T(sx * .012, 0, -.215)); G.add(superell(.026, .04, .03, .8, .8, 8, 6, 2), T(sx * -.03, -.02, -.285)); G.add(superell(.026, .04, .03, .8, .8, 8, 6, 2), T(sx * .045, -.01, -.285)); mk(f'arm_{s}', G, (sx * .262, 0, .555))
        G = Geo().add(superell(.055, .055, .055, 1, 1, 12, 8, 2)); G.add(tube([(0, 0, 0), (0, 0, -.16)], .040, 10, 0, 0, 0, False, 2)); G.add(superell(.088, .125, .066, .7, .75, 20, 10, 0), T(0, -.025, -.205)); G.add(superell(.092, .130, .024, .6, .75, 20, 6, 1), T(0, -.025, -.245)); mk(f'leg_{s}', G, (sx * .115, 0, .27))
    return O

for n, f in FAM.items():
    if ONLY and n not in ONLY: continue
    bpy.ops.wm.read_factory_settings(use_empty=True); obs = f(); export(f'{OUT}/{n}.glb', obs)
    x = 0   # le fichier source garde les modèles côte à côte
    if n != 'robot':
        for o in obs: w = max(o.dimensions.x, .5); o.location.x = x + w / 2; x += w + .5
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sources'), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sources', f'{n}.blend'), compress=True)
