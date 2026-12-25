"""The cove: cliffs in layers, sea stacks, reefs, sea floor, grass, lighthouse. Outlines come from the parameters; the rock relief is a Geometry Nodes tree (cells in three sizes)."""
import numpy as np, bpy, math
from gn import Geo, Shader
from seafloor import Plan, spline, fbm, vnoise
def mesh(name, V, Q, mat=None, smooth=False, attrs=None):
    V = np.asarray(V, np.float32); Q = np.asarray(Q, np.int32); k = Q.shape[1]; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(0, Q.size, k, dtype=np.int32))
    for a, v in (attrs or {}).items(): v = np.asarray(v, np.float32); q = me.attributes.new(a, 'FLOAT' if v.ndim == 1 else 'FLOAT_VECTOR', 'POINT'); q.data.foreach_set('value' if v.ndim == 1 else 'vector', v.ravel())
    if mat: me.materials.append(mat)
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(Q), smooth)); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def quads(nu, nv, wrap=False): i = (np.arange(nu if wrap else nu - 1)[:, None] * nv + np.arange(nv - 1)).ravel(); n = nu * nv; return np.stack([i, (i + nv) % n, (i + nv + 1) % n, i + 1], -1)
def lathe(prof, n=48, at=(0, 0, 0)): prof = np.asarray(prof, float); a = np.arange(n) * 2 * np.pi / n; V = np.stack([prof[None, :, 0] * np.cos(a)[:, None], prof[None, :, 0] * np.sin(a)[:, None], np.broadcast_to(prof[None, :, 1], (n, len(prof)))], -1).reshape(-1, 3) + at; return V, quads(n, len(prof), True)
def box(c, s, yaw=0.): v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * np.array(s) / 2; R = np.array([[math.cos(yaw), -math.sin(yaw), 0], [math.sin(yaw), math.cos(yaw), 0], [0, 0, 1]]); return v @ R.T + c, np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])
def join(parts): V, Q, o = [], [], 0; [(V.append(v), Q.append(q + k)) for (v, q), k in zip(parts, np.cumsum([0] + [len(v) for v, _ in parts[:-1]]))]; return np.concatenate(V), np.concatenate(Q)
def rock_tree(p):
    """relief of the rock: three sizes of blocks, flattened into layers, plus cracks"""
    g = Geo('Rock layers', [('Relief', 'Float', 1., 0., 1., 'FACTOR'), ('Layers', 'Float', 1., .2, 3.)]); P = g.pos(); R, L = g.inp('Relief'), g.inp('Layers'); n = g.o(g.node('GeometryNodeInputNormal')); a = g.named('amp'); out = g.named('out', 'FLOAT_VECTOR'); x, y, z = g.sep(P); warp = g.vscale(g.vec('SUBTRACT', g.noise(P, .09, 3., out=1), (.5, .5, .5)), 7.); q = g.vec('ADD', P, warp); tot = None
    for sc, st, k, seed in p['blocks']:
        qx, qy, qz = g.sep(q); v = g.xyz(qx * sc + seed, qy * sc, qz * sc * st * L); c = g.voro(v, 1., out='Color', rand=.92); r = g.sep(c)[0] - .5; tilt = g.sep(c)[1]; pv = g.voro(v, 1., out='Position', rand=.92); lean = g.dot(g.vec('SUBTRACT', v, pv), g.vec('SUBTRACT', c, (.5, .5, .5))) * .55; t = (r + lean) * k * g.sat(g.named('rad') * sc) ** 1.5; tot = t if tot is None else tot + t
    gully = (g.abs(g.noise(g.xyz(x, y, z * .10), .075, 4., .6) - .5) * 2. - .32) * p['gully'] * g.sat(g.named('rad') * .05); strata = (g.noise(g.xyz(0., 0., z * .55 * L + g.noise(P, .05, 2.) * 3.), 1., 3., .7) - .5) * p['strata']; fine = (g.noise(P, 1.7, 5., .6) - .5) * .28; geo = g.setpos(g.geo, None, g.vscale(g.vec('ADD', g.vscale(out, .8), g.vscale(n, .2)), (tot + gully + strata * g.sat(g.named('rad') * .22) + fine) * R * a)); g.end(geo); return g
def wall(name, path, top, tree, mat, p, closed=False, depth=9., inland=46., step=.13, dome=0., relief=1., lean=.10):
    """a cliff along an outline: foot under water, face, edge, plateau. top: height (number or per point)"""
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(np.r_[path, path[:1]] if closed else path, axis=0).T))]; n = max(24, int(L[-1] / step)); s = np.linspace(0, L[-1], n, endpoint=not closed); pp = np.r_[path, path[:1]] if closed else path; X = np.stack([np.interp(s, L, pp[:, k]) for k in (0, 1)], -1); T = np.roll(X, -2, 0) - np.roll(X, 2, 0) if closed else np.gradient(X, axis=0)
    if closed: w = 9; T = sum(np.roll(T, k, 0) for k in range(-w, w + 1))
    else: w = 41; T = np.stack([np.convolve(np.pad(T[:, k], w // 2, 'edge'), np.ones(w) / w, 'valid') for k in (0, 1)], -1)
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; O = np.stack([T[:, 1], -T[:, 0]], -1); c = X.mean(0)
    if (np.sum(O * (X - c), 1).mean() < 0) if closed else (np.sum(O * np.array([-1., 0.]), 1).mean() < 0): O = -O
    H = np.interp(s, L, np.r_[top, top[:1]] if closed else top) if np.ndim(top) else np.full(n, float(top)); H = H + (vnoise(s * .11, 0 * s + 3.3, 8) - .5) * .22 * H; zf = np.linspace(-depth, 1, max(8, int((np.mean(H) + depth) / step))); face = np.clip((zf + depth) / (1 + depth), 0, 1); rows = []
    for f in face: z = -depth + f * (H + depth); rows.append((O * (-(z * lean) - 1.4 * np.maximum(f - .93, 0) / .07 * .5)[:, None], z))
    R = np.max(np.linalg.norm(X - c, axis=1)); m = max(6, int((R if closed else inland) / (step * 3)))
    for k in range(1, m + 1): q = k / m; back = (R * .98 if closed else inland) * q ** 1.4; hz = H + dome * np.sin(q * np.pi / 2) * (1 if closed else 1) + (.05 * back if not closed else 0); rows.append((((c - X) * q ** 1.0 + O * (-(H * lean))[:, None] * (1 - q)) if closed else O * (-back - H * lean)[:, None], hz))
    V = np.stack([np.c_[X + o, z] for o, z in rows], 1).reshape(-1, 3); nv = len(rows); amp = np.concatenate([np.ones(len(face)), np.linspace(.8, .12, m)]) * relief; out = np.repeat(np.c_[O, 0 * s][:, None], nv, 1).reshape(-1, 3).copy(); f = np.r_[np.zeros(len(face)), np.linspace(.4, 1, m)]; out = out * (1 - np.tile(f, n))[:, None] + np.tile(f, n)[:, None] * [0, 0, 1]
    ob = mesh(name, V, quads(n, nv, closed), mat, False, {'amp': np.tile(amp, n), 'out': out, 'rad': np.full(n * nv, 99. if not closed else R)}); tree.modifier(ob, Relief=p['relief'], Layers=p['layers']); return ob
def boulder(name, x, y, r, h, tree, mat, p, step, rng):
    """a rock standing in the water: a squashed ball, then the same layered relief as the cliff"""
    n = max(40, int(6.3 * r / step)); m = n // 2; a = np.arange(n) * 2 * np.pi / n; b = np.linspace(0, np.pi, m); d = np.stack([np.sin(b)[None] * np.cos(a)[:, None], np.sin(b)[None] * np.sin(a)[:, None], np.broadcast_to(np.cos(b), (n, m))], -1).reshape(-1, 3); k = rng.normal(size=(9, 3)); k /= np.linalg.norm(k, axis=1)[:, None]; cut = np.min(np.where(d @ k.T > 1e-3, rng.uniform(.72, 1., 9) / np.maximum(d @ k.T, 1e-3), 9.), 1); q = d * np.minimum(cut, 1.12)[:, None]; e = 1 + rng.uniform(-.25, .35); V = q * [r * e, r / e, h + r * .5] + [x, y, -r * .5]
    ob = mesh(name, V, quads(n, m, True), mat, False, {'amp': np.ones(len(V)), 'out': d, 'rad': np.full(len(V), r * 1.)}); tree.modifier(ob, Relief=p['relief'], Layers=p['layers']); return ob
def columns(name, x, y, r, h, mat, rng, w=.44):
    """a bundle of hexagonal basalt columns, highest in the middle"""
    parts = []; n = int(r / w) + 1; a = np.arange(6) * np.pi / 3 + .26
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            cx, cy = (i + j * .5) * w * 1.74, j * w * 1.5; d = math.hypot(cx, cy) / r
            if d > 1.05 + rng.normal() * .12: continue
            z = h * (1 - .85 * d ** 1.6) * rng.uniform(.72, 1.12); t = rng.normal(0, .02, 2); ring = lambda k, zz: np.c_[x + cx + np.cos(a) * w * k * 1.0 + t[0] * zz, y + cy + np.sin(a) * w * k + t[1] * zz, np.full(6, zz)]; V = np.r_[ring(.97, -4.), ring(.97, z - .06), ring(.88, z)]; q = [[k + b, (k + 1) % 6 + b, (k + 1) % 6 + b + 6, k + b + 6] for b in (0, 6) for k in range(6)] + [[12, 13, 14, 15], [12, 15, 16, 17]]; parts.append((V, np.array(q)))
    return mesh(name, *join(parts), mat, False)
def rock_mat(p):
    s = Shader('Rock'); P = s.pos(); x, y, z = s.sep(P); nz = s.sep(s.nrm())[2]; w = s.noise(P, .06, 4.); band = s.noise(s.xyz(x * .02, y * .02, z * p['band_freq'] + w * p['band_warp']), 1., 5., .62) + (s.noise(P, 1.3, 6., .7) - .5) * .12; c = s.ramp(band, p['rock_ramp']); blot = s.noise(P, .55, 6., .65); c = s.mix(s.sm(blot, .3, .75), c, s.mix(1., c, p['rock_tint'], 'MULTIPLY'))
    cr = s.voro(s.vec('ADD', s.vec('MULTIPLY', P, (1., 1., 2.1)), s.vscale(s.noise(P, .8, 3., out=1), .9)), .85, 'DISTANCE_TO_EDGE'); crack = s.sm(cr, .0, .045); c = s.mix(1. - crack, c, s.mix(1., c, (.28, .26, .27), 'MULTIPLY')); pt = s.o(s.node('ShaderNodeNewGeometry'), 'Pointiness'); c = s.mix(s.sm(pt, .5, .56) * .5, c, p['rock_edge'])
    lich = s.sm(s.noise(P, 1.1, 6., .7), .58, .7) * s.sm(z, 4., 11.) * .5; c = s.mix(lich, c, p['lichen']); wet = s.sm(z + s.noise(P, .35, 4.) * 3.4, 5.6, 2.2); alg = s.sm(z + s.noise(P, .7, 4.) * 1.6, 2.3, .8); c = s.mix(wet * .72, c, s.mix(1., c, (.30, .33, .36), 'MULTIPLY')); c = s.mix(alg * .6, c, p['algae']); grass = s.sm(nz + (s.noise(P, .5, 5.) - .5) * .5, .62, .8) * s.sm(z, 7., 11.) * p['grass_on']; gc = s.mix(s.sm(s.noise(P, .22, 4.), .35, .65), p['grass1'], p['grass2']); c = s.mix(grass, c, gc)
    rough = s.sat(.88 - wet * .62 + grass * .2); fine = s.noise(P, 5., 8., .68) + crack * .5; nb = s.bump(fine, .55, .12); caus = s.voro(s.vec('ADD', s.xyz(x, y, 0.), s.vscale(s.noise(P, .7, 2., out=1), 1.2)), .8, 'SMOOTH_F1', smooth=.3); under = s.sm(z, .05, -.5); cl = s.vscale(s.xyz(1., .92, .7), (s.sat(caus) ** 5.) * 2.4 * under * p['caustics']); c = s.mix(under, c, s.mix(1., c, s.vec('ADD', cl, (1.2, 1.2, 1.2)), 'MULTIPLY'))
    return s.out(s.bsdf('Principled', Base_Color=c, Roughness=rough, Normal=nb))
def sand_mat(p):
    s = Shader('Sea floor'); P = s.pos(); x, y, z = s.sep(P); c = s.mix(s.sm(s.noise(P, .14, 5.), .42, .58), p['sand'], p['weed']); c = s.mix(s.sm(s.noise(P, .9, 5.), .4, .7) * .5, c, (.1, .1, .09)); caus = s.voro(s.vec('ADD', s.xyz(x, y, 0.), s.vscale(s.noise(P, .7, 2., out=1), 1.2)), .8, 'SMOOTH_F1', smooth=.3); c = s.mix(1., c, s.vec('ADD', s.vscale(s.xyz(1., .95, .75), (s.sat(caus) ** 5.) * 3. * p['caustics']), (1., 1., 1.)), 'MULTIPLY'); return s.out(s.bsdf('Principled', Base_Color=c, Roughness=.9))
def plain(name, col, rough=.7, emit=0., noise=.25, scale=3.):
    s = Shader(name); c = tuple(col); P = s.pos()
    if noise: c = s.mix(s.noise(P, scale, 6., .65), tuple(np.array(col) * (1 - noise)), tuple(np.minimum(np.array(col) * (1 + noise), 1)))
    b = s.bsdf('Principled', Base_Color=c, Roughness=rough)
    if emit: b = s.o(s.node('ShaderNodeEmission', tuple(col), emit))
    return s.out(b)
def lighthouse(at, k=1., yaw=0., red=(.55, .07, .04)):
    x, y, z = at; W = plain('Lime wash', (.80, .77, .70), .75, noise=.10); R = plain('Red paint', red, .55, noise=.2); D = plain('Iron', (.05, .055, .06), .45); GL = plain('Lamp', (1., .72, .32), emit=26., noise=0); S = plain('Slate', (.11, .12, .14), .6, noise=.35); r = lambda h: 2.1 - .075 * h; put = lambda parts, m, nm, sm=False: mesh(nm, join(parts)[0] * k + at, join(parts)[1], m, sm)
    rows = [0, 2.6, 5.2, 7.8, 10.4]
    for i, (a, b) in enumerate(zip(rows[:-1], rows[1:])): put([lathe([(r(a), a), (r(b), b)], 40)], [W, R][i % 2], f'Tower {i}', True)
    put([lathe([(2.6, -1.5), (2.6, .25), (2.2, .35)], 40)], S, 'Tower base'); put([lathe([(1.3, 10.2), (2.05, 10.4), (2.05, 10.65), (1.2, 10.65)], 40), lathe([(1.25, 12.9), (1.35, 12.95), (.9, 13.6), (.18, 14.1), (.12, 14.9), (0, 15)], 32), lathe([(1.12, 10.6), (1.12, 11.1), (1.05, 11.1)], 32)], D, 'Gallery')
    a = np.arange(16) * np.pi / 8; put([box((1.98 * math.cos(t), 1.98 * math.sin(t), 11.15), (.05, .05, 1.0)) for t in a] + [box((1.08 * math.cos(t), 1.08 * math.sin(t), 12.), (.06, .06, 1.9), t) for t in a[::2]] + [lathe([(1.98, 11.62), (2.02, 11.66), (1.98, 11.7)], 40), lathe([(1.98, 11.2), (2.0, 11.22), (1.98, 11.24)], 40)], D, 'Railing'); put([lathe([(0, 11.2), (.5, 11.3), (.62, 12.), (.5, 12.6), (0, 12.7)], 24)], GL, 'Lamp', True)
    win = [box((r(h) * math.cos(t), r(h) * math.sin(t), h), (.24, .5, .8), t) for h, t in ((3.2, -1.9), (6.4, -1.9), (9., -1.9))] ; put(win, plain('Window', (1., .62, .25), emit=3.5, noise=0), 'Tower windows')
    c, s_ = math.cos(yaw), math.sin(yaw); rotp = lambda q: (np.asarray(q) @ np.array([[c, s_, 0], [-s_, c, 0], [0, 0, 1]])); ox = np.array([5.6, 1.5, 0]); house = [box(np.array((0, 0, 1.3)) + ox, (5.2, 3.4, 3.4))]; put([(rotp(v), q) for v, q in house], W, 'Cottage')
    roof = np.array([[-2.9, -2.1, 2.9], [2.9, -2.1, 2.9], [2.9, 0, 4.7], [-2.9, 0, 4.7], [-2.9, 2.1, 2.9], [2.9, 2.1, 2.9]]) + ox; put([(rotp(roof), np.array([[0, 1, 2, 3], [3, 2, 5, 4]])), (rotp(box(np.array((1.6, .3, 4.7)) + ox, (.6, .6, 1.5))[0]), box((0, 0, 0), (1, 1, 1))[1])], S, 'Roof'); gab = np.array([[-2.6, -1.7, 3.], [-2.6, 1.7, 3.], [-2.6, 0, 4.5], [-2.6, 0, 4.5], [2.6, -1.7, 3.], [2.6, 1.7, 3.], [2.6, 0, 4.5], [2.6, 0, 4.5]]) + ox; put([(rotp(gab), np.array([[0, 1, 2, 3], [4, 6, 5, 7]]))], W, 'Gables')
    put([(rotp(box(np.array((dx, -1.72, 1.9)) + ox, (.7, .1, .9))[0]), box((0, 0, 0), (1, 1, 1))[1]) for dx in (-1.6, 0, 1.6)], bpy.data.materials['Window'], 'Cottage windows')
def grass(p, spots, seed=4):
    """tufts of grass on the plateau: one blade cluster, copied by Geometry Nodes on given spots"""
    r = np.random.default_rng(seed); parts = []
    for _ in range(16): a = r.random() * 6.28; b = r.random() * .22; h = .5 + r.random() * .6; w = .035; o = np.array([math.cos(a) * b, math.sin(a) * b, 0]); l = np.array([math.cos(a + .6), math.sin(a + .6), 0]) * h * .45 + np.array([.35 * h, .1, 0]); q = np.array([-math.sin(a), math.cos(a), 0]) * w; parts.append((np.array([o - q, o + q, o + l * .45 + [0, 0, h * .65] + q * .7, o + l * .45 + [0, 0, h * .65] - q * .7, o + l + [0, 0, h], o + l + [0, 0, h]]), np.array([[0, 1, 2, 3], [3, 2, 4, 5]])))
    s = Shader('Grass'); rnd = s.o(s.node('ShaderNodeObjectInfo'), 'Random'); c = s.mix(rnd, p['grass1'], p['grass2']); s.out(s.mixs(.45, s.bsdf('Principled', Base_Color=c, Roughness=.6), s.bsdf('Translucent', Color=c))); V, Q = join(parts); tuft = mesh('Tuft', V, Q, s.mat); tuft.hide_render = True; tuft.location = (0, 0, -500); pts = bpy.data.meshes.new('Grass spots'); pts.from_pydata(np.asarray(spots).tolist(), [], []); ob = bpy.data.objects.new('Grass', pts); bpy.context.scene.collection.objects.link(ob); g = Geo('Grass'); oi = g.node('GeometryNodeObjectInfo', tuft); oi.inputs['As Instance'].default_value = True; rv = g.node('FunctionNodeRandomValue', data_type='FLOAT'); rv.inputs['Min'].default_value = .4; rv.inputs['Max'].default_value = 1.05; rz = g.node('FunctionNodeRandomValue', data_type='FLOAT'); rz.inputs['Min'].default_value = -.5; rz.inputs['Max'].default_value = .5; g.set(rz, 'Seed', 5); n = g.node('GeometryNodeInstanceOnPoints'); g.set(n, 'Points', g.geo); g.set(n, 'Instance', g.o(oi, 'Geometry')); g.set(n, 'Rotation', g.xyz(0., 0., g.o(rz))); g.set(n, 'Scale', g.o(rv)); g.end(g.o(n)); g.modifier(ob); return ob
def eval_verts(ob):
    d = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(d); me = e.to_mesh(); V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); N = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', N); e.to_mesh_clear(); return V.reshape(-1, 3), N.reshape(-1, 3)
def build(p, q=1.):
    """q: quality (1 = final, 2 = twice as coarse). Returns the plan of the cove"""
    pl = Plan(p); tree = rock_tree(p); m = rock_mat(p); obs = []; T = np.interp(np.linspace(0, 1, len(pl.coast)), np.linspace(0, 1, len(p['coast_top'])), p['coast_top']); obs.append(wall('Cliff', pl.coast, T, tree, m, p, step=.15 * q)); r = np.random.default_rng(11)
    for i, (x, y, rad, h) in enumerate(p['rocks']):
        if h < 9 and p.get('columns'): obs.append(columns(f'Columns {i}', x, y, rad * p['columns'], h * p['columns'] * 1.25, m, r)); continue
        if h < 9: obs.append(boulder(f'Rock {i}', x, y, rad, h, tree, m, p, (.05 if y < 15 else .10) * q, r)); continue
        a = np.arange(28) * 2 * np.pi / 28; k = 1 + (vnoise(np.cos(a) * 1.3 + 9 * i, np.sin(a) * 1.3 + 5, 21) - .5) * .9; el = 1 + .35 * np.cos(a * 2 + r.random() * 6); obs.append(wall(f'Stack {i}', np.c_[x + rad * k * el * np.cos(a), y + rad * k * el * np.sin(a)], h, tree, m, p, True, depth=5., step=.14 * q, dome=h * .12, lean=.07))
    n = int(420 / q); F = pl.floor(900); x = np.linspace(-90, 110, n); y = np.linspace(-60, 160, n); I, J = np.meshgrid(np.linspace(0, 899, n).astype(int), np.linspace(0, 899, n).astype(int), indexing='ij'); X, Y = np.meshgrid(x, y, indexing='ij'); mesh('Sea floor', np.stack([X, Y, F[I, J]], -1).reshape(-1, 3), quads(n, n), sand_mat(p), True); pl.F = F
    if p['grass_on'] > 0:
        S = []
        for ob in obs:
            V, N_ = eval_verts(ob); k = np.flatnonzero((N_[:, 2] > .72) & (V[:, 2] > 9)); S.append(V[r.choice(k, min(len(k), int(p['tufts'] * (1 if ob.name == 'Cliff' else .04))), replace=False)]) if len(k) else None
        if S: grass(p, np.concatenate(S))
    if p.get('lighthouse'): lighthouse(p['lighthouse'], p.get('lighthouse_scale', 1.), p.get('house_yaw', 0.))
    return pl
