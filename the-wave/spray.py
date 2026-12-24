"""Foam in the air: drops thrown by the lip, mist blown off the crest, white water where the wave lands, splashes on the rocks.
Every drop is a small ballistic path (start, speed, gravity, age), so any frame can be computed alone. Emitters are read on the wave itself."""
import numpy as np, bpy
from gn import Geo, Shader
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def drops_mat(p):
    s = Shader('Drops'); c = tuple(p['drop']); return s.out(s.adds(s.mixs(.5, s.bsdf('Diffuse', Color=c), s.bsdf('Translucent', Color=c)), s.o(s.node('ShaderNodeEmission', c, p['drop_glow']))))
def foam_mat(p):
    s = Shader('White water'); P = s.pos(); n = s.noise(P, 2.2, 8., .72); c = s.mix(s.sm(n, .3, .62), p['foam_dark'], p['foam']); b = s.bump(n, 1., .35); return s.out(s.mixs(.35, s.bsdf('Diffuse', Color=c, Normal=b), s.bsdf('Translucent', Color=c)))
class Reader:
    """positions on the finished wave: r.line(name) gives, for each step along the crest, a point of the profile"""
    def __init__(s, ob):
        d = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(d); me = e.data; n = len(me.vertices); V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V); get = lambda k: (lambda a: (me.attributes[k].data.foreach_get('value', a), a)[1])(np.empty(n, np.float32)); u = get('u'); s.nv = int(np.flatnonzero(np.diff(u) != 0)[0] + 1); s.V = V.reshape(-1, s.nv, 3); s.u = u.reshape(-1, s.nv)[:, 0]; s.stage = get('stage').reshape(-1, s.nv)[600]; s.y = s.V[0, :, 1]; s.dy = np.gradient(s.y)
        k = np.flatnonzero((s.u > 12) & (s.u < 15.8)); s.tip = s.V[k][np.argmax(s.V[k][..., 0], 0), np.arange(s.nv)]; k = np.flatnonzero((s.u > 9) & (s.u < 13.5)); s.top = s.V[k][np.argmax(s.V[k][..., 2], 0), np.arange(s.nv)]; k = int(np.searchsorted(s.u, 20.6)); s.land = s.V[k]
def cloud(name, P, R, mat, vel=None):
    pc = bpy.data.pointclouds.get(name) or bpy.data.pointclouds.new(name); pc.resize(len(P)); pc.attributes['position'].data.foreach_set('vector', P.astype(np.float32).ravel()); a = pc.attributes.get('radius') or pc.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', R.astype(np.float32))
    if vel is not None: a = pc.attributes.get('velocity') or pc.attributes.new('velocity', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', vel.astype(np.float32).ravel())
    if not len(pc.materials): pc.materials.append(mat)
    pc.update_tag(); ob = bpy.data.objects.get(name) or bpy.data.objects.new(name, pc)
    if ob.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(ob)
    return ob
def pick(r, w, n): c = np.cumsum(w); return np.clip(np.searchsorted(c, r.random(n) * c[-1]), 0, len(w) - 1) if c[-1] > 0 else np.zeros(0, int)
def jets(r, n, strands, life, t, rate):
    """drops come in strands: each strand has one speed, its drops only spread with age. returns strand number, age"""
    g = r.integers(0, strands, n); a = ((r.random(n) + r.random(strands)[g] * 7 + t * rate) % 1) * life; return g, a
def lip_drops(R, p, t, r):
    n = int(p['lip_count']); w = sm(R.stage, 3.5, 4.4) * R.dy; ns = max(60, n // 45); ys = pick(r, w, ns)
    if not len(ys): return np.zeros((0, 3)), np.zeros(0)
    g, a = jets(r, n, ns, p['lip_life'], t, 1 / p['lip_life']); v = np.c_[r.normal(1.6, 1.5, ns), r.normal(0, .9, ns), r.normal(.7, 1.5, ns)][g] + r.normal(0, .42, (n, 3)); k = np.clip(ys[g] + (r.normal(0, 2.2, n)).astype(int), 0, R.nv - 1); P = R.tip[k] + v * a[:, None] - np.c_[0 * a, 0 * a, .5 * p['gravity'] * a * a]; P[:, 0] -= .25; rad = np.exp(r.normal(np.log(.03), .55, n)) * (1 - .55 * a / p['lip_life']); return P, rad
def crest_mist(R, p, t, r):
    n = int(p['mist_count']); w = sm(R.stage, 2.8, 4.) * R.dy; ns = max(60, n // 260); ys = pick(r, w, ns)
    if not len(ys): return np.zeros((0, 3)), np.zeros(0)
    g, a = jets(r, n, ns, p['mist_life'], t, 1 / p['mist_life']); q = a / p['mist_life']; v = np.c_[r.normal(-5.2, 1.6, ns), r.normal(-.4, .8, ns), r.normal(3.0, 1.1, ns)][g] + r.normal(0, .55, (n, 3)); k = np.clip(ys[g] + r.normal(0, 3, n).astype(int), 0, R.nv - 1); P = R.top[k] + v * a[:, None] - np.c_[0 * a, 0 * a, .5 * p['gravity'] * .55 * a * a] + r.normal(0, .5, (n, 3)) * q[:, None]; return P, np.exp(r.normal(np.log(.017), .4, n)) * (1 - .5 * q)
def landing(R, p, t, r, extra=()):
    """explosions: where the lip lands (y > land_y), and on given rocks: (x, y, z, height, width, share)"""
    n = int(p['burst_count']); w = sm(R.y, *p['land_y']) * sm(R.stage, 3.7, 4.6) * R.dy; ns = max(60, n // 700); ys = pick(r, w, ns)
    if not len(ys): return np.zeros((0, 3)), np.zeros(0)
    base = np.c_[R.tip[ys, 0] * .7 + R.land[ys, 0] * .3, R.y[ys], 0 * ys + .3]; h = p['burst'] * (.35 + .65 * r.random(ns) ** 1.4); az = r.normal(0, .5, ns); v0 = np.sqrt(2 * p['gravity'] * h); v = np.c_[np.cos(az) * v0 * r.normal(.42, .28, ns), np.sin(az) * v0 * .5, v0]
    j = 0
    for x, y, z, H, W, share in extra:
        m = int(ns * share); base[j:j + m] = np.c_[r.normal(x, W * .3, m), r.normal(y, W * .3, m), np.full(m, z)]; v0 = np.sqrt(2 * p['gravity'] * H * (.25 + .75 * r.random(m) ** 1.3)); v[j:j + m] = np.c_[r.normal(-.12, .3, m) * v0, r.normal(0, .3, m) * v0, v0]; j += m
    g, a = jets(r, n, ns, 1., t, p['burst_rate']); life = 2 * v[g, 2] / p['gravity'] * .92; a = a * life; tight = .06 + .15 * (a / life); P = base[g] + v[g] * (1 + r.normal(0, 1, n) * .16)[:, None] * a[:, None] + r.normal(0, 1, (n, 3)) * tight[:, None] * v[g, 2][:, None] * .55 - np.c_[0 * a, 0 * a, .5 * p['gravity'] * a * a]; k = P[:, 2] > -.2; return P[k], (np.exp(r.normal(np.log(.034), .62, n)) * (1 - .4 * a / life))[k]
def white_water(R, p, r, t):
    """heaps of foam: blobs of blobs along the landing line"""
    n = int(p['heap_count']); w = sm(R.y, *p['heap_y']) * sm(R.stage, 3.6, 4.5) * R.dy; m = max(30, n // 34); ys = pick(r, w, m)
    if not len(ys): return np.zeros((0, 3)), np.zeros(0)
    q = r.random(m); c = np.c_[R.tip[ys, 0] * .75 + R.land[ys, 0] * .25 + r.normal(0, 1.5, m), R.y[ys], np.abs(r.normal(0, 1., m)) * p['heap'] * .42]; big = .45 + 1.1 * r.random(m) ** 2; g = r.integers(0, m, n); d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; P = c[g] + d * big[g][:, None] * r.random((n, 1)) ** .3; return P, big[g] * (.16 + .34 * r.random(n) ** 2)
def blob_tree(mat, voxel):
    g = Geo('White water', [('Voxel', 'Float', voxel)]); v = g.node('GeometryNodePointsToVolume'); g.set(v, 'Points', g.geo); v.inputs['Density'].default_value = 1.; g.set(v, 'Voxel Size', g.inp('Voxel')); g.set(v, 'Radius', g.named('radius'));
    try: v.inputs['Resolution Mode'].default_value = 'Size'
    except Exception: v.resolution_mode = 'VOXEL_SIZE'
    m = g.node('GeometryNodeVolumeToMesh'); g.set(m, 'Volume', g.o(v)); g.set(m, 'Threshold', .12); geo = g.o(m); P = g.pos(); n = g.o(g.node('GeometryNodeInputNormal')); geo = g.setpos(geo, None, g.vscale(n, (g.noise(P, 1.1, 6., .65) - .45) * .55)); s = g.node('GeometryNodeSetShadeSmooth'); g.set(s, 0, geo); g.end(g.setmat(g.o(s), mat)); return g
class Spray:
    def __init__(s, p, wp, voxel=.14): s.p, s.dm, s.fm = p, drops_mat(wp), foam_mat(wp); s.tree = blob_tree(s.fm, voxel); s.heap = None
    def update(s, ob, t, rocks=()):
        R = Reader(ob); p = s.p; r = np.random.default_rng(5); Q = [f(R, p, t, r) for f in (lip_drops, crest_mist)] + [landing(R, p, t, r, rocks)]; P = np.concatenate([q[0] for q in Q]); rad = np.concatenate([q[1] for q in Q]) * p['drop_size']; cloud('Drops', P, rad, s.dm); H, hr = white_water(R, p, np.random.default_rng(6), t); o = cloud('White water', H, hr, s.fm)
        if s.heap is None: s.heap = o; s.tree.modifier(o)
        return len(P)
