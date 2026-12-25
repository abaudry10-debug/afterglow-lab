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
def along(R, ys, arr): return np.stack([np.interp(ys, R.y, arr[:, k]) for k in range(3)], -1)  # a point of the crest line at any y
def jets(r, n, strands, life, t):
    """drops come in strands: each strand has its place and speed, its drops only spread with age. Returns strand number, age"""
    g = r.integers(0, strands, n); a = ((r.random(n) + r.random(strands)[g] * 7 + t / life) % 1) * life; return g, a
def born(R, r, ys, a, life, s0, s1): return np.interp(ys, R.y, sm(R.stage, s0, s1)) > .02 + r.random(len(ys)) * .75 + .23 * a / life  # as the wave grows, young drops appear first, close to the lip
def fall(v, a, g): return v * a[:, None] - np.c_[0 * a, 0 * a, .5 * g * a * a], v - np.c_[0 * a, 0 * a, g * a]
def lip_drops(R, p, t, r):
    n = int(p['lip_count']); ns = n // 45; life = p['lip_life']; y0, y1 = p['span']; Y = r.uniform(y0, y1, ns); g, a = jets(r, n, ns, life, t); v = np.c_[r.normal(1.6, 1.5, ns), r.normal(0, .9, ns), r.normal(.7, 1.5, ns)][g] + r.normal(0, .42, (n, 3)); ys = Y[g] + r.normal(0, .12, n); d, w = fall(v, a, p['gravity']); P = along(R, ys, R.tip) + d - [.25, 0, 0]; k = born(R, r, ys, a, life, 3.45, 4.35); return P[k], (np.exp(r.normal(np.log(.026), .5, n)) * (1 - .55 * a / life))[k], w[k]
def crest_mist(R, p, t, r):
    n = int(p['mist_count']); ns = n // 260; life = p['mist_life']; y0, y1 = p['span']; Y = r.uniform(y0, y1, ns); g, a = jets(r, n, ns, life, t); q = a / life; v = np.c_[r.normal(-5.2, 1.6, ns), r.normal(-.4, .8, ns), r.normal(3.0, 1.1, ns)][g] + r.normal(0, .55, (n, 3)); ys = Y[g] + r.normal(0, .2, n); d, w = fall(v, a, p['gravity'] * .55); P = along(R, ys, R.top) + d + r.normal(0, .5, (n, 3)) * q[:, None]; k = born(R, r, ys, a, life, 2.8, 4.); return P[k], (np.exp(r.normal(np.log(.015), .4, n)) * (1 - .5 * q))[k], w[k]
def landing(R, p, t, r, extra=(), force=1.):
    """explosions: where the lip lands (y in land), and on given rocks: (x, y, z, height, width, share). force 0..1: how hard the rocks are hit"""
    n = int(p['burst_count']); ns = n // 700; Y = r.uniform(*p['land'], ns); on = np.interp(Y, R.y, sm(R.stage, 3.8, 4.6)) * sm(Y, p['land'][0], p['land'][0] + 16); T, L = along(R, Y, R.tip), along(R, Y, R.land); base = np.c_[T[:, 0] * .7 + L[:, 0] * .3, Y, 0 * Y + .3]; G = p['gravity']; h = p['burst'] * (.35 + .65 * r.random(ns) ** 1.4); az = r.normal(0, .5, ns); v0 = np.sqrt(2 * G * h); v = np.c_[np.cos(az) * v0 * r.normal(.42, .28, ns), np.sin(az) * v0 * .5, v0]; j = 0
    for x, y, z, H, W, share in extra:
        m = int(ns * share); base[j:j + m] = np.c_[r.normal(x, W * .3, m), r.normal(y, W * .3, m), np.full(m, z)]; v0 = np.sqrt(2 * G * max(force, 1e-3) * H * (.25 + .75 * r.random(m) ** 1.3)); v[j:j + m] = np.c_[r.normal(-.12, .3, m) * v0, r.normal(0, .3, m) * v0, v0]; on[j:j + m] = force; j += m
    g, a = jets(r, n, ns, 1., t * p['burst_rate']); life = 2 * v[g, 2] / G * .92 + 1e-3; q = a.copy(); a = a * life; tight = .06 + .15 * q; vv = v[g] * (1 + r.normal(0, 1, n) * .16)[:, None]; d, w = fall(vv, a, G); P = base[g] + d + r.normal(0, 1, (n, 3)) * tight[:, None] * v[g, 2][:, None] * .55; k = (P[:, 2] > -.2) & (on[g] > .02 + r.random(n) * .6 + .38 * q); return P[k], (np.exp(r.normal(np.log(.030), .6, n)) * (1 - .4 * q))[k], w[k]
def impact(e, t, r, G):
    """one hit on the cliff: strands of water thrown up as a fan at time e['at'], then falling. Drops of a strand leave one after the other, so it stays a jet"""
    n = int(e['count']); m = n // 1800; T = (t - e['at']) * e.get('speed', 1.45); x, y, z = e['where']; H, W = e['height'], e['width']; k = r.random(m) ** 1.25; v0 = np.sqrt(2 * G * H * (.10 + .90 * k)); fan = r.normal(0, .30, m) * (1.25 - .7 * k); base = np.c_[x + r.normal(0, W * .22, m), y + r.normal(0, W * .3, m), np.full(m, z)]; v = np.c_[fan * v0 + r.normal(-.09, .06, m) * v0, r.normal(-.10, .16, m) * v0, v0]
    late = .75 * r.random(m) ** 1.6 * (1.3 - k); g = r.integers(0, m, n); u = r.random(n) ** 1.3; a = T - late[g] - .62 * u; mist = r.random(n) < .38; drag = np.where(mist, .75, .08); b = (1 - np.exp(-drag * np.maximum(a, 0))) / drag; vv = v[g] * (1 - .30 * u)[:, None]; fallen = np.where(mist, .55, 1.) * G; P = base[g] + vv * b[:, None] - np.c_[0 * a, 0 * a, .5 * fallen * np.maximum(a, 0) ** 2]
    size = np.exp(r.normal(np.log(.034), .55, n)) * np.where(mist, .62, 1.) * np.clip(1.15 - .13 * a, .3, 1); P += r.normal(0, 1, (n, 3)) * (.10 + np.where(mist, .52, .20) * np.maximum(a, 0))[:, None]; w = vv * np.exp(-drag * np.maximum(a, 0))[:, None] - np.c_[0 * a, 0 * a, fallen * a]; ok = (a > 0) & (P[:, 2] > -.2) & (r.random(n) > sm(a, 3.2, 6.))
    return P[ok], size[ok], w[ok] * e.get('speed', 1.45)
def surge(e, t, r):
    """the white mass at the foot of a hit: blobs that swell up and sink back"""
    T = (t - e['at']) * e.get('speed', 1.45); n = int(e.get('foot', 0)); up = float(sm(T, 0, .9) * (1 - .8 * sm(T, 1.6, 4.6)))
    if up < .02 or not n: return np.zeros((0, 3)), np.zeros(0)
    x, y, z = e['where']; W, H = e['width'], e['height']; k = r.random(n) ** 1.7; P = np.c_[x + r.normal(0, W * .34, n) * (1 + .5 * k), y + r.normal(0, W * .42, n), z + k * H * .15 * up + r.normal(0, .3, n)]; return P, (.13 + .26 * r.random(n) ** 2) * up * (1.1 - .6 * k)
def white_water(R, p, r, t):
    """heaps of foam: blobs of blobs along the landing line, rolling slowly"""
    n = int(p['heap_count']); m = n // 34; Y = r.uniform(*p['land'], m); on = np.interp(Y, R.y, sm(R.stage, 3.7, 4.5)) * sm(Y, p['land'][0] + 2, p['land'][0] + 20); T, L = along(R, Y, R.tip), along(R, Y, R.land); ph = r.random(m) * 6.28; c = np.c_[T[:, 0] * .75 + L[:, 0] * .25 + r.normal(0, 1.5, m) + .35 * np.sin(t * 1.7 + ph), Y, (np.abs(r.normal(0, 1., m)) * p['heap'] * .42 + .3 * np.sin(t * 2.3 + ph)) * on]; big = (.45 + 1.1 * r.random(m) ** 2) * on; g = r.integers(0, m, n); d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; P = c[g] + d * big[g][:, None] * r.random((n, 1)) ** .3; k = on[g] > .05; return P[k], (big[g] * (.16 + .34 * r.random(n) ** 2))[k]
def blob_tree(mat, voxel):
    g = Geo('White water', [('Voxel', 'Float', voxel)]); v = g.node('GeometryNodePointsToVolume'); g.set(v, 'Points', g.geo); v.inputs['Density'].default_value = 1.; g.set(v, 'Voxel Size', g.inp('Voxel')); g.set(v, 'Radius', g.named('radius'));
    try: v.inputs['Resolution Mode'].default_value = 'Size'
    except Exception: v.resolution_mode = 'VOXEL_SIZE'
    m = g.node('GeometryNodeVolumeToMesh'); g.set(m, 'Volume', g.o(v)); g.set(m, 'Threshold', .12); geo = g.o(m); P = g.pos(); n = g.o(g.node('GeometryNodeInputNormal')); geo = g.setpos(geo, None, g.vscale(n, (g.noise(P, 1.1, 6., .65) - .45) * .55)); s = g.node('GeometryNodeSetShadeSmooth'); g.set(s, 0, geo); g.end(g.setmat(g.o(s), mat)); return g
class Spray:
    def __init__(s, p, wp, voxel=.14): s.p, s.dm, s.fm = p, drops_mat(wp), foam_mat(wp); s.tree = blob_tree(s.fm, voxel); s.heap = None
    def update(s, ob, t, rocks=(), force=1., amount=1.):
        R = Reader(ob); p = s.p; Q = [f(R, p, t, np.random.default_rng(i)) for i, f in enumerate((lip_drops, crest_mist))] + [landing(R, p, t, np.random.default_rng(2), rocks, force)] + [impact(e, t, np.random.default_rng(20 + i), p['gravity']) for i, e in enumerate(p.get('impacts', []))]; P, rad, V = (np.concatenate([q[k] for q in Q]) for k in range(3)); H, hr = white_water(R, p, np.random.default_rng(6), t); S = [surge(e, t, np.random.default_rng(40 + i)) for i, e in enumerate(p.get('impacts', []))]; H, hr = np.concatenate([H] + [q[0] for q in S]), np.concatenate([hr] + [q[1] for q in S]); far = np.array([[0., 0., -900.]])
        if amount < 1: k = np.random.default_rng(9).random(len(P)) < amount ** 1.5; P, rad, V = P[k], rad[k], V[k]; hr = hr * min(1., amount * 1.4); H, hr = H[hr > .04], hr[hr > .04]  # fewer drops, smaller heaps
        if not len(P): P, rad, V = far, np.array([.01]), 0 * far
        if not len(H): H, hr = far, np.array([.3])
        cloud('Drops', P, rad * p['drop_size'], s.dm, V); o = cloud('White water', H, hr, s.fm)
        if s.heap is None: s.heap = o; s.tree.modifier(o)
        return len(P)
