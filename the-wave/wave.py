"""The wave in Blender: a sheet of water bent by six curves. All the shape is in this Geometry Nodes tree; its controls are real modifier fields."""
import numpy as np, bpy
import profiles as PR
from gn import Geo, F
from spectrum import Sea
def grid_axis(anchors):
    """uneven spacing: list of (start, end, count)"""
    return np.concatenate([np.linspace(a, b, n, endpoint=False) for a, b, n in anchors] + [[anchors[-1][1]]])
def sheet(us, ys, name='Sea'):
    nu, nv = len(us), len(ys); U, Y = np.meshgrid(us, ys, indexing='ij'); V = np.stack([U, Y, 0 * U], -1).reshape(-1, 3).astype(np.float32); i = (np.arange(nu - 1)[:, None] * nv + np.arange(nv - 1)).ravel(); Fq = np.stack([i, i + nv, i + nv + 1, i + 1], -1).astype(np.int32)
    me = bpy.data.meshes.new(name); me.from_pydata([], [], []); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(Fq.size); me.loops.foreach_set('vertex_index', Fq.ravel()); me.polygons.add(len(Fq)); me.polygons.foreach_set('loop_start', np.arange(0, Fq.size, 4, dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(Fq), bool))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def control_points():
    """the six curves, as one cloud of points: number = curve * N + point (read by the nodes)"""
    P = np.stack([PR.P[..., 0], 0 * PR.P[..., 0], PR.P[..., 1]], -1).reshape(-1, 3); me = bpy.data.meshes.new('Wave curves'); me.from_pydata(P.tolist(), [], []); ob = bpy.data.objects.new('Wave curves', me); bpy.context.scene.collection.objects.link(ob); ob.hide_render = True; return ob
def image(name, a):
    n, m = a.shape[:2]; im = bpy.data.images.get(name) or bpy.data.images.new(name, m, n, alpha=False, float_buffer=True, is_data=True); im.pixels.foreach_set(np.dstack([a, np.ones((n, m))]).astype(np.float32).ravel()); im.update(); return im
CONTROLS = [('Wave', 'Float', 1., 0., 1., 'FACTOR'), ('Height', 'Float', 11., 0., 40.), ('Position', 'Float', 0.), ('Time', 'Float', 0.), ('Chop', 'Float', 1., 0., 1., 'FACTOR'), ('Foam', 'Float', 1., 0., 1., 'FACTOR'), ('Ring', 'Float', 0.), ('Ring age', 'Float', 0.), ('Flow', 'Float', 0.), ('Peel', 'Float', 0.)]
def build(p, curves, sea_img, sea_foam_img, tile, floor_img, floor_box, mat, sun):
    """p: parameters (see params/*.json)"""
    g = Geo('The Wave', CONTROLS); W, H, X, T = (g.inp(k) for k in ('Wave', 'Height', 'Position', 'Time')); u, y, _ = g.sep(g.pos()); N = PR.N
    # 1. how far along its life each part of the crest is: it breaks first in the middle, the near shoulder stays open
    width = p['x_scale'] * (p['small'] + (1. - p['small']) * W ** p['widen']); along = g.sm(y - g.inp('Peel'), p['near_y0'], p['near_y1'], p['near_stage'], 1.) * g.sm(y, p['far_y0'], p['far_y1'], 1., p['far_stage']); wob = (g.noise(g.xyz(y * .045, 3.1, T * .05), 1., 2.) - .5) * p['stage_noise']
    st = g.min(g.max((W * along + wob * W) * 5., 0.), 4.999); s0 = g.floor(st); a = st - s0; k0 = g.floor(u); b = u - k0
    bs = [(1. - b) ** 3., 3. * b ** 3. - 6. * b ** 2. + 4., -3. * b ** 3. + 3. * b ** 2. + 3. * b + 1., b ** 3.]; cs = [-.5 * a + a * a - .5 * a ** 3., 1. - 2.5 * a * a + 1.5 * a ** 3., .5 * a + 2. * a * a - 1.5 * a ** 3., -.5 * a * a + .5 * a ** 3.]
    ob = g.node('GeometryNodeObjectInfo', curves); cp = g.o(ob, 'Geometry'); pos = g.pos(); prof = None
    for i in range(4):
        si = g.min(g.max(s0 + float(i - 1), 0.), float(len(PR.P) - 1))
        for j in range(4):
            idx = si * float(N) + g.min(g.max(k0 + float(j - 1), 0.), float(N - 1)); n = g.node('GeometryNodeSampleIndex', data_type='FLOAT_VECTOR'); g.set(n, 'Geometry', cp); g.set(n, 'Value', pos); g.set(n, 'Index', idx); v = g.vscale(g.o(n), cs[i] * bs[j] * (1 / 6)); prof = v if prof is None else g.vec('ADD', prof, v)
    px, _, pz = g.sep(prof); flat = None
    for j in range(4):
        n = g.node('GeometryNodeSampleIndex', data_type='FLOAT_VECTOR'); g.set(n, 'Geometry', cp); g.set(n, 'Value', pos); g.set(n, 'Index', g.min(g.max(k0 + float(j - 1), 0.), float(N - 1))); v = g.vscale(g.o(n), bs[j] * (1 / 6)); flat = v if flat is None else g.vec('ADD', flat, v)
    x0 = g.sep(flat)[0] * width  # where this drop of water lies on the flat sea
    # 2. the crest is not a ruler: it bends, and its height varies
    bend = (g.noise(g.xyz(y * .028, 7.7, T * .02), 1., 1.) - .5) * p['bend'] + (y - p['bow_y']) * (y - p['bow_y']) * p['bow'] ; hh = H * g.sm(y, p['far_y0'] - 20, p['far_y1'] + 30, 1., p['far_height']) * (1. + (g.noise(g.xyz(y * .06, 1.3, T * .06), 1., 2.) - .5) * p['height_noise']); live = g.sat(W * 3.)
    # 3. the lip tears into fingers
    lipk = g.bell(u, 14.0, 2.1) * g.sm(st, 3.3, 4.6); fing = (g.noise(g.xyz(y * 1.0, T * .35, 2.), .55, 5., .62) - .47); lx = lipk * fing * p['fingers'] * hh; lz = lipk * (g.noise(g.xyz(y * 1.0, T * .35, 9.), .8, 4., .6) - .5) * p['fingers'] * .55 * hh
    wx = X + bend * live + px * width + lx; wz = pz * hh + lz; base = g.xyz(wx, y, wz); mx = X + bend * live + x0 + g.inp('Flow')
    geo = g.store(g.geo, 'drop', g.xyz(mx, y, 0.), 'FLOAT_VECTOR'); geo = g.store(geo, 'u', u); geo = g.store(geo, 'stage', st); geo = g.setpos(geo, base)  # stored first: the formulas above read the flat sheet
    # 4. small waves: the displacement map, pushed along the surface
    drop = g.named('drop', 'FLOAT_VECTOR'); dx, dy, _ = g.sep(drop);
    fb = g.lin(g.sep(drop)[0], floor_box[0], floor_box[1]); fy = g.lin(dy, floor_box[2], floor_box[3]); q = g.sep(g.pos()); fxw = g.lin(q[0], floor_box[0], floor_box[1])
    fl = g.node('GeometryNodeImageTexture', floor_img, g.xyz(fxw, fy, 0.), extension='EXTEND'); floor = g.sep(g.o(fl))[0]
    im = lambda I, sc, off: g.o(g.node('GeometryNodeImageTexture', I, g.xyz(dx / sc + off, dy / sc + off * 1.7, 0.), extension='REPEAT', interpolation='Cubic')); d1 = g.vec('MULTIPLY', im(sea_img, tile, 0.), (1., 1., 1.)); d2 = g.vscale(im(sea_img, tile * .31, .37), .22); d = g.vec('ADD', d1, d2)
    nrm = g.o(g.node('GeometryNodeInputNormal')); ddx, ddy, ddz = g.sep(d); calm = g.sm(q[2] - floor, .2, 4., .25, 1.); lipquiet = 1. - g.bell(g.named('u'), 13.8, 1.6) * g.sm(g.named('stage'), 3., 4.2) * .6; amp = g.inp('Chop') * calm * lipquiet * p['chop']; facing = g.sep(nrm)[2]
    off = g.vec('ADD', g.vscale(nrm, ddz * amp), g.xyz(ddx * amp * g.max(facing, 0.) * .7, ddy * amp * .7, 0.))
    # ring: the first push on a flat sea
    rx, ry = p['ring']; rr = g.math('SQRT', (q[0] - rx) ** 2. + (q[1] - ry) ** 2. + .0001); age = g.inp('Ring age'); front = age * p['ring_speed']; pack = g.exp(-(((rr - front * .72) / (.5 + front * .30)) ** 2.)) * g.sin((rr - front) * p['ring_k']) / (1. + rr * .22); off = g.vec('ADD', off, g.xyz(0., 0., g.inp('Ring') * pack))
    geo = g.setpos(geo, None, off)
    # 5. what the water shader needs
    ray = g.node('GeometryNodeRaycast'); nn = g.o(g.node('GeometryNodeInputNormal')); g.set(ray, 'Target Geometry', geo); g.set(ray, 'Source Position', g.vec('ADD', g.pos(), g.vscale(nn, -.12))); g.set(ray, 'Ray Direction', tuple(sun)); g.set(ray, 'Ray Length', 60.); hit = g.o(ray, 'Is Hit'); thick = g.o(ray, 'Hit Distance') * hit + 60. * (1. - hit)
    up = g.sm(g.sep(g.o(g.node('GeometryNodeInputNormal')))[2], .45, .95); blur = g.node('GeometryNodeBlurAttribute', data_type='FLOAT'); g.set(blur, 'Value', g.mixf(up, g.min(thick, 40.), g.max(g.sep(g.pos())[2] - floor, 0.) * 1.6)); g.set(blur, 'Iterations', 14); geo = g.store(geo, 'thick', g.o(blur)); geo = g.store(geo, 'depth', g.sep(g.pos())[2] - floor)
    uu, ss = g.named('u'), g.named('stage'); jac = g.sep(im(sea_foam_img, tile, 0.))[0]; dep = g.named('depth')
    lip = g.bell(uu, 14.1, .85) * g.sm(ss, 3.2, 4.3) * p['foam_lip']; top = g.bell(uu, 11.6, 1.5) * g.sm(ss, 3.5, 5.) * p['foam_top']; face = g.bell(uu, 19., 1.9) * g.sm(ss, 2.6, 4.6) * p['foam_face']; trough = g.bell(uu, 21.6, 1.1) * g.sm(ss, 3.6, 4.9) * p['foam_trough']; back = g.bell(uu, 8., 2.4) * g.sm(ss, 3., 5.) * .32; shore = g.sm(dep, 1.5, .0) * p['foam_shore']; patch = g.sm(g.noise(g.xyz(dx * .6, dy, 0.), .05, 4., .6, 1.2), .44, .62) * p['foam_patch']; crest = g.sm(jac, p['whitecap'], p['whitecap'] + .5) * .45
    cover = g.math('ADD', (lip + top + face + trough + back + shore + patch * g.sat(W * 2. + .4) + crest) * g.inp('Foam'), 0., cl=True); geo = g.store(geo, 'foam', cover); fo = g.named('foam'); geo = g.setpos(geo, None, g.vscale(g.o(g.node('GeometryNodeInputNormal')), (g.noise(g.vec('ADD', g.named('drop', 'FLOAT_VECTOR'), g.xyz(0., 0., uu * .8)), .75, 6., .66) - .42) * fo * fo * g.sm(fo, .3, .9) * p['foam_relief']))
    g.end(g.setmat(geo, mat)); return g
