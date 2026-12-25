"""La rose, en Geometry Nodes. Tout ce qui se règle à l'écran est une vraie entrée de nœud :
PETAL (forme d'un pétale plat) → VEINS (nervures, chemins les plus courts) → SPIRAL (copies, angle d'or, courbure, floraison) → DUST (poussières)."""
import bpy, math
from dsl import *
NP = 34      # pétales
PHI = 137.508
def bend_group():
    """pose un point du pétale plat (across, along) sur le pétale i de la fleur"""
    g = T('BEND', ins=[('Across', 'Float'), ('Along', 'Float'), ('Index', 'Float'), ('Petals', 'Float'), ('Angle', 'Float'), ('Bloom', 'Float'), ('Curl', 'Float'), ('Cup', 'Float'), ('Ruffle', 'Float')], outs=[('Position', 'Vector'), ('Normal', 'Vector')])
    a, l, i, N, ang, B, curl, cup, ruf = [g.inp(k) for k in ('Across', 'Along', 'Index', 'Petals', 'Angle', 'Bloom', 'Curl', 'Cup', 'Ruffle')]
    o = clamp(1. - i / (NP - 1.)); r1 = fract(sin(i * 12.99 + 4.1) * 43758.5); r2 = fract(sin(i * 78.23 + 1.7) * 24634.6); r3 = fract(sin(i * 37.7 + 9.2) * 9341.3)
    grow = clamp((N - i) / mn(N, 5.)); L = mix(.80, 1.10, o ** .8) * sm(grow, 0., 1., .0, 1.) * mix(.94, 1.06, r1)
    b = sm(B * 1.55 - (1. - o) * .55, 0., 1.)
    phi = mix(.02 + .24 * o, .14 + 1.16 * o ** 1.2 + (r2 - .5) * .16, b); r0 = mix(.015, .075, o); W = mix(.62, 1.04, o ** .6)
    bulge = l * l * (l * 1.12 - 1.) ** 2. * 4.6; lipx = mx(l - .60, 0.); open_ = mix(.35, 1., o) * mix(.12, 1., b); lip = lipx * lipx * 2.6 * curl * open_
    y = bulge * cup * mix(mix(.42, 1., o ** .7), .80, b) + lip; lp = l - lip * .35; R = r0 + L * (lp * sin(phi) + y * cos(phi)); Z = L * (lp * cos(phi) - y * sin(phi)) - .16 * o
    at = a * W * L; s = clamp(absf(a) / .52); e = sm(s, .42, 1.) * sm(l, .30, .85); roll = e * e * curl * open_
    k = mx(cup, .002) / mx(mix(R * 1.04 + .015, mx(R, mix(.55, .95, o)), b * o ** .5), .03); q = at * k + 1e-5
    lat = sin(q) / k * (1. - .16 * roll); dn = -((1. - cos(q)) / k) + roll * .30 * L + at * .13 * (1. - b * .6) * cup
    nz = g.n('ShaderNodeTexNoise', g.vec(a * 1.7 + i * 3.1, l * 1.9, i * 7.7), noise_dimensions='3D', in_Scale=1.3, in_Detail=1.) - .5
    rim = mx(s ** 3., l ** 5.); dn = dn + (nz * .22 + sin(a * 12. + r3 * 40. + l * 4.) * .020 * rim * o) * ruf * L * sm(l, .1, .6)
    c, sn = cos(phi), sin(phi); rad = R + dn * c; z = Z - dn * sn; th = i * ang * (math.pi / 180.) + math.pi / 2 + (r1 - .5) * .06 * b
    ct, st = cos(th), sin(th); g.out('Position', g.vec(rad * ct - lat * st, rad * st + lat * ct, z)); g.out('Normal', g.vec(c * ct, c * st, -sn)); g.layout(); return g.t
def flat(g, s, x, w):
    """contour du pétale : s en travers (-1…1), x le long (0…1), w la demi-largeur lue sur la courbe → coordonnées à plat (les rangées sont un peu cintrées)"""
    return s * w, x + .10 * (1. - s * s) * x * (1. - x) + .045 * x ** 8. * (1. - sm(absf(s * w), 0., .22))
def mesh_group(nx, ny):
    """le pétale de départ : un tube aplati, donc une forme fermée avec un dessus, un dessous et un bord arrondi"""
    g = T('PETAL MESH', outs=[('Mesh', 'Geometry'), ('Along', 'Float')])
    me = g.n('GeometryNodeMeshCylinder', nx, ny, in_Radius=1., in_Depth=2., fill_type='NONE'); x, y, z = g.xyz(g.n('GeometryNodeInputPosition')); cs = cos(atan2(y, x)); t = (z + 1.) * .5
    geo = g.store(me, 'side', y); geo = g.store(geo, 's', cs * (1.5 - .5 * cs * cs)); geo = g.store(geo, 'x', 1. - (1. - t) ** 1.9); g.out('Mesh', geo); g.out('Along', g.attr('x')); g.layout(); return g.t
def petal_group():
    g = T('PETAL', ins=[('Mesh', 'Geometry'), ('Width', 'Float', .5), ('Curl', 'Float', .5, 0., 1., 'FACTOR'), ('Cup', 'Float', .8, 0., 1., 'FACTOR'), ('Thickness', 'Float', .026, 0., .12, 'DISTANCE')], outs=[('Petal', 'Geometry')])
    s, x = g.attr('s'), g.attr('x'); a, l = flat(g, s, x, g.inp('Width')); geo = g.store(g.inp('Mesh'), 'a', a); geo = g.store(geo, 'l', l); geo = g.store(geo, 'rim', absf(s) ** 5.)
    for k in ('Curl', 'Cup', 'Thickness'): geo = g.store(geo, 'p_' + k.lower(), g.inp(k))
    g.out('Petal', g.n('GeometryNodeSetPosition', geo, None, g.vec(g.attr('a'), 0., g.attr('l')))); g.layout(); return g.t
def rnd(g, lo, hi, seed, ty='FLOAT'):
    q = g.t.nodes.new('FunctionNodeRandomValue'); q.data_type = ty; g.link(lo, q.inputs['Min']); g.link(hi, q.inputs['Max']); g.link(seed, q.inputs['Seed']); return E(g, q.outputs[0])
def veins_group():
    """nervures : des chemins partent du bord et rejoignent la base par la route la moins chère (Shortest Edge Paths) ; ils se rejoignent en route, comme sur un vrai pétale"""
    g = T('VEINS', ins=[('Petal', 'Geometry'), ('Width', 'Float', .5), ('Grow', 'Float', 1., 0., 1., 'FACTOR'), ('Thickness', 'Float', .010, 0., .03, 'DISTANCE'), ('Branches', 'Int', 22, 3, 60), ('Seed', 'Int', 4)], outs=[('Petal', 'Geometry')])
    grid = g.n('GeometryNodeTriangulate', g.n('GeometryNodeMeshGrid', 2., 1., 31, 44)); p = g.xyz(g.n('GeometryNodeInputPosition')); seed, grow, w = g.inp('Seed'), g.inp('Grow'), g.inp('Width')
    jx, jy, _ = g.xyz(rnd(g, (-1, -1, -1), (1, 1, 1), seed, 'FLOAT_VECTOR')); geo = g.store(grid, 's', p[0] + jx * .022 * (absf(p[0]) < .999)); geo = g.store(geo, 'x', 1. - (1. - clamp(p[1] + .5 + jy * .008 * (absf(p[1]) < .499))) ** 1.5); s, x = g.attr('s'), g.attr('x')
    a, l = flat(g, s, x, w); geo = g.store(geo, 'a', a); geo = g.store(geo, 'l', l); flatpos = g.vec(g.attr('a'), 0., g.attr('l')); geo = g.n('GeometryNodeSetPosition', geo, None, flatpos)
    ev = g.n('GeometryNodeInputMeshEdgeVertices', out=None); cost = vm('DISTANCE', E(g, ev.outputs[2]), E(g, ev.outputs[3])) * rnd(g, .55, 1.75, seed)
    root = (x + absf(s) * .01) < .0025; sp = g.n('GeometryNodeInputShortestEdgePaths', root, cost, out=None); nxt, tot = E(g, sp.outputs[0]), E(g, sp.outputs[1]); geo = g.store(geo, 'c', tot / 1.5)
    rim = (absf(s) > .985) * (x > .22); idx = g.n('GeometryNodeInputIndex'); pick = fract(sin(idx * 7.13 + seed * 1.) * 917.3) < g.inp('Branches') / 60.; start = mx(rim * pick, (absf(s) < .02) * (x > .9995))
    cur = g.n('GeometryNodeEdgePathsToCurves', geo, start, nxt); rs = g.n('GeometryNodeResampleCurve', cur, out=None); rs.inputs['Count'].default_value = 44; cur = E(g, rs.outputs[0])
    f = E(g, g.n('GeometryNodeSplineParameter', out=None).outputs['Factor'])
    for k in ('a', 'l'):
        q = g.t.nodes.new('GeometryNodeBlurAttribute'); q.data_type = 'FLOAT'; g.link(g.attr(k), q.inputs['Value']); q.inputs['Iterations'].default_value = 3; g.link(clamp(f * (1. - f) * 400.), q.inputs['Weight']); cur = g.store(cur, k, E(g, q.outputs[0]))   # poids nul aux deux bouts : la nervure rejoint exactement le fil du bord
    c = g.attr('c'); reach = sm(grow * 1.12 - c, 0., .10); cur = g.store(cur, 'r', g.inp('Thickness') * (.62 + 1.1 * (1. - clamp(c)) ** 2.2) * reach); veins = g.n('GeometryNodeSetPosition', cur, None, flatpos)
    # le bord : un fil fermé qui suit le contour
    u = g.n('GeometryNodeInputIndex') / 159. * 2. - 1.; ln = g.n('GeometryNodeMeshLine', 160); ln = g.store(g.n('GeometryNodeMeshToCurve', ln), 's', (u > 0.) * 2. - 1.); ln = g.store(ln, 'x', 1. - absf(u) ** 1.9); ln = g.store(ln, 'a', a); ln = g.store(ln, 'l', l)
    ln = g.store(ln, 'r', g.inp('Thickness') * .85 * sm(grow * 1.12 - x * .9, 0., .12)); ln = g.n('GeometryNodeSetPosition', ln, None, flatpos)
    j = g.t.nodes.new('GeometryNodeJoinGeometry'); [g.t.links.new(z.s, j.inputs[0]) for z in (ln, veins)]; wires = E(g, j.outputs[0]); wires = g.store(wires, 'wire', 1.); pick0 = lambda k: (lambda q: E(g, q.outputs[0]))(g.n('GeometryNodeSampleIndex', g.inp('Petal'), g.attr(k), out=None)); wires = [wires := g.store(wires, k, pick0(k)) for k in ('p_curl', 'p_cup')][-1]
    pr = g.t.nodes.new('GeometryNodeProximity'); pr.target_element = 'EDGES'; g.link(g.n('GeometryNodeCurveToMesh', veins), pr.inputs[0]); dist = E(g, pr.outputs['Distance']); petal = g.store(g.inp('Petal'), 'vd', dist * mx(grow, .001)); petal = g.store(petal, 'grow', grow)
    j = g.t.nodes.new('GeometryNodeJoinGeometry'); [g.t.links.new(z.s, j.inputs[0]) for z in (wires, petal)]; g.out('Petal', E(g, j.outputs[0])); g.layout(); return g.t
def spiral_group(bend):
    g = T('SPIRAL', ins=[('Petal', 'Geometry'), ('Petals', 'Int', NP, 1, NP), ('Angle', 'Float', 137.508, 90., 180.), ('Bloom', 'Float', 1., 0., 1., 'FACTOR'), ('Ruffle', 'Float', 1., 0., 2.)], outs=[('Crystal', 'Geometry'), ('Metal', 'Geometry')])
    pts = g.n('GeometryNodePoints', g.inp('Petals')); pts = g.store(pts, 'i', g.n('GeometryNodeInputIndex')); ins = g.n('GeometryNodeInstanceOnPoints', pts, None, g.inp('Petal')); geo = g.n('GeometryNodeRealizeInstances', ins)
    q = g.group(bend, g.attr('a'), g.attr('l'), g.attr('i'), g.inp('Petals'), g.inp('Angle'), g.inp('Bloom'), g.attr('p_curl'), g.attr('p_cup'), g.inp('Ruffle'), out=None)
    geo = g.store(geo, 'nn', E(g, q.outputs[1]), ty='FLOAT_VECTOR'); geo = g.n('GeometryNodeSetPosition', geo, None, E(g, q.outputs[0])); sc = g.n('GeometryNodeSeparateComponents', geo, out=None); mesh, cur = E(g, sc.outputs['Mesh']), E(g, sc.outputs['Curve'])
    s, x = g.attr('s'), g.attr('x'); T_ = g.attr('p_thickness'); lens = sqrt(mx(1. - absf(s) ** 6., 0.)) * sm(1. - x, 0., .12, .35, 1.); pil = 1. - g.attr('grow') * .88 * (1. - sm(g.attr('vd'), .004, .040))
    mesh = g.n('GeometryNodeSetPosition', mesh, None, None, vm('SCALE', g.n('GeometryNodeInputNormal'), scale=T_ * .5 * lens * pil * mix(1.35, .8, x))); g.out('Crystal', mesh)
    pc = g.n('GeometryNodeCurvePrimitiveCircle', 8, in_Radius=1.); cm = g.n('GeometryNodeCurveToMesh', cur, pc, out=None); g.link(g.attr('r'), cm.inputs['Scale']); g.out('Metal', E(g, cm.outputs[0])); g.layout(); return g.t
from rose_const import *
def curve_points(node, pts):
    c = node.mapping.curves[0]
    while len(c.points) < len(pts): c.points.new(.5, .5)
    for p, (x, y) in zip(c.points, pts): p.location = (x, y); p.handle_type = 'AUTO'
    node.mapping.update()
def build(nx=96, ny=60, mats=None):
    bend = bend_group(); g = T('CRYSTAL ROSE', outs=[('Geometry', 'Geometry')]); M = g.group(mesh_group(nx, ny), out=None); fc = g.t.nodes.new('ShaderNodeFloatCurve'); fc.name = fc.label = 'Petal outline'; curve_points(fc, OUTLINE); g.link(E(g, M.outputs['Along']), fc.inputs['Value']); w = E(g, fc.outputs[0])
    P = g.group(petal_group(), E(g, M.outputs[0]), w); V = g.group(veins_group(), P, w); S = g.group(spiral_group(bend), V, out=None); nodes = dict(mesh=M, outline=fc, petal=P.s.node, veins=V.s.node, spiral=S); S.name = 'SPIRAL'; P.s.node.name = 'PETAL'; V.s.node.name = 'VEINS'
    cr, me = E(g, S.outputs[0]), E(g, S.outputs[1]); mats = mats or (None, None); cr = g.n('GeometryNodeSetMaterial', g.n('GeometryNodeSetShadeSmooth', cr), None, mats[0]); me = g.n('GeometryNodeSetMaterial', g.n('GeometryNodeSetShadeSmooth', me), None, mats[1]); j = g.t.nodes.new('GeometryNodeJoinGeometry'); [g.t.links.new(z.s, j.inputs[0]) for z in (me, cr)]; g.out('Geometry', E(g, j.outputs[0])); g.layout()
    for k, x, y, wd in ((M, -1960, 40, 180), (fc, -1720, 120, 300), (P.s.node, -1340, 120, 250), (V.s.node, -1010, 120, 250), (S, -680, 120, 250)): k.location = (x, y); k.width = wd
    for k in g.t.nodes:
        if k.location.x > -600: k.location.x += 320
    M.label = 'PETAL MESH'; [setattr(k, 'use_custom_color', True) or setattr(k, 'color', c) for k, c in ((M, (.16, .17, .22)), (P.s.node, (.16, .17, .22)), (V.s.node, (.16, .17, .22)), (S, (.16, .17, .22)))]
    o = bpy.data.objects.new('Rose', bpy.data.meshes.new('Rose')); bpy.context.scene.collection.objects.link(o); o.modifiers.new('Crystal Rose', 'NODES').node_group = g.t; return o, nodes
