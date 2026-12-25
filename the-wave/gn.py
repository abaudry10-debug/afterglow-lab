"""Small helper to write Geometry Nodes and shaders as formulas: a wrapped socket understands + - * / and a few functions."""
import bpy
def unwrap(v): return v.s if isinstance(v, F) else v
def pick(socks, i):
    """a socket by number or name. Blender 4 keeps one hidden socket per data type under the same name: take the one in use"""
    q = socks[i]; return q if q.enabled else next((k for k in socks if k.name == q.name and k.enabled), q)
class F:
    """a socket you can do maths with"""
    def __init__(s, g, sock): s.g, s.s = g, sock
    def _m(s, op, *a, cl=False): return s.g.math(op, *a, cl=cl)
    def __add__(s, o): return s._m('ADD', s, o)
    __radd__ = __add__
    def __mul__(s, o): return s._m('MULTIPLY', s, o)
    __rmul__ = __mul__
    def __sub__(s, o): return s._m('SUBTRACT', s, o)
    def __rsub__(s, o): return s._m('SUBTRACT', o, s)
    def __truediv__(s, o): return s._m('DIVIDE', s, o)
    def __rtruediv__(s, o): return s._m('DIVIDE', o, s)
    def __neg__(s): return s._m('MULTIPLY', s, -1.)
    def __pow__(s, o): return s._m('POWER', s, o)
    def __gt__(s, o): return s._m('GREATER_THAN', s, o)
    def __lt__(s, o): return s._m('LESS_THAN', s, o)
class Tree:
    def __init__(s, tree): s.t = tree
    def node(s, kind, *inp, **kw):
        n = s.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        for i, v in enumerate(inp): s.set(n, i, v)
        return n
    def set(s, n, i, v):
        if v is None: return
        v = unwrap(v); sock = pick(n.inputs, i)
        if hasattr(v, 'is_output'): s.t.links.new(v, sock)
        elif sock.type == 'RGBA' and hasattr(v, '__len__') and len(v) == 3: sock.default_value = (*v, 1)
        else: sock.default_value = v
    def o(s, n, k=0): return F(s, pick(n.outputs, k))
    def math(s, op, *a, cl=False): return s.o(s.node('ShaderNodeMath', *a, operation=op, use_clamp=cl))
    def max(s, a, b): return s.math('MAXIMUM', a, b)
    def min(s, a, b): return s.math('MINIMUM', a, b)
    def exp(s, a): return s.math('EXPONENT', a)
    def abs(s, a): return s.math('ABSOLUTE', a)
    def floor(s, a): return s.math('FLOOR', a)
    def sin(s, a): return s.math('SINE', a)
    def cos(s, a): return s.math('COSINE', a)
    def sat(s, a): return s.math('ADD', a, 0., cl=True)
    def sm(s, x, a, b, lo=0., hi=1.): return s.o(s.node('ShaderNodeMapRange', x, a, b, lo, hi, interpolation_type='SMOOTHSTEP'))
    def lin(s, x, a, b, lo=0., hi=1.): return s.o(s.node('ShaderNodeMapRange', x, a, b, lo, hi))
    def bell(s, x, c, w): return s.exp(-(((x - c) / w) ** 2.))
    def xyz(s, x, y, z): return s.o(s.node('ShaderNodeCombineXYZ', x, y, z))
    def sep(s, v): n = s.node('ShaderNodeSeparateXYZ', v); return s.o(n, 0), s.o(n, 1), s.o(n, 2)
    def vec(s, op, *a, out=0): return s.o(s.node('ShaderNodeVectorMath', *a, operation=op), out)
    def vscale(s, v, k): n = s.node('ShaderNodeVectorMath', v, operation='SCALE'); s.set(n, 'Scale', k); return s.o(n)
    def dot(s, a, b): return s.vec('DOT_PRODUCT', a, b, out='Value')
    def noise(s, v, scale, detail=4., rough=.55, dist=0., out=0, **kw):
        n = s.node('ShaderNodeTexNoise', **kw); s.set(n, 'Vector', v); s.set(n, 'Scale', scale); s.set(n, 'Detail', detail); s.set(n, 'Roughness', rough); s.set(n, 'Distortion', dist); return s.o(n, out)
    def voro(s, v, scale, feature='F1', out='Distance', rand=1., smooth=None, metric='EUCLIDEAN'):
        n = s.node('ShaderNodeTexVoronoi', feature=feature)
        if feature not in ('DISTANCE_TO_EDGE', 'N_SPHERE_RADIUS'): n.distance = metric
        s.set(n, 'Vector', v); s.set(n, 'Scale', scale); s.set(n, 'Randomness', rand)
        if smooth is not None: s.set(n, 'Smoothness', smooth)
        return s.o(n, out)
    def mix(s, f, a, b, blend='MIX'): n = s.node('ShaderNodeMix', data_type='RGBA', blend_type=blend); s.set(n, 0, f); s.set(n, 6, a); s.set(n, 7, b); return s.o(n, 2)
    def mixf(s, f, a, b): return a + (b - a) * f
    def ramp(s, f, stops, interp='LINEAR'):
        n = s.node('ShaderNodeValToRGB', f); r = n.color_ramp; r.interpolation = interp
        while len(r.elements) < len(stops): r.elements.new(.5)
        for e, (p, c) in zip(r.elements, stops): e.position = p; e.color = (*c, 1)
        return s.o(n)
class Shader(Tree):
    def __init__(s, name):
        s.mat = bpy.data.materials.new(name); s.mat.use_nodes = True; s.mat.node_tree.nodes.clear(); super().__init__(s.mat.node_tree)
    def attr(s, name, out='Fac'): return s.o(s.node('ShaderNodeAttribute', attribute_name=name), out)
    def pos(s): return s.o(s.node('ShaderNodeNewGeometry'), 'Position')
    def nrm(s): return s.o(s.node('ShaderNodeNewGeometry'), 'Normal')
    def bump(s, h, strength=.5, dist=.05, normal=None): n = s.node('ShaderNodeBump'); s.set(n, 'Strength', strength); s.set(n, 'Distance', dist); s.set(n, 'Height', h); s.set(n, 'Normal', normal); return s.o(n)
    def bsdf(s, kind, **kw):
        n = s.node('ShaderNodeBsdf' + kind)
        for k, v in kw.items(): s.set(n, k.replace('_', ' '), v)
        return s.o(n)
    def mixs(s, f, a, b): return s.o(s.node('ShaderNodeMixShader', f, a, b))
    def adds(s, a, b): return s.o(s.node('ShaderNodeAddShader', a, b))
    fog_mix = []  # colour nodes of the haze, dimmed at dawn by scene.Scene.daylight
    fog = None  # {'col', 'glow', 'dir', 'dens', 'start', 'low'} : sea haze, thicker with distance and near the water, tinted towards the sun
    def out(s, sh, fog=True):
        f = Shader.fog
        if f and fog:
            geo = s.node('ShaderNodeNewGeometry'); d = s.max(s.o(s.node('ShaderNodeCameraData'), 'View Distance') - f['start'], 0.); z = s.sep(s.o(geo, 'Position'))[2]; a = 1. - s.exp(-(d * f['dens'] * (1. + s.exp(-(s.max(z, 0.) / f['low_height'])) * f['low'])))
            t = s.max(-s.dot(s.o(geo, 'Incoming'), tuple(f['dir'])), 0.) ** f['pow']; cam = s.o(s.node('ShaderNodeLightPath'), 'Is Camera Ray'); hz = s.mix(t, f['col'], f['glow']); Shader.fog_mix.append(hz.s.node); sh = s.mixs(a * f['max'] * cam, sh, s.o(s.node('ShaderNodeEmission', hz, 1.)))
        s.node('ShaderNodeOutputMaterial', sh); return s.mat
class Geo(Tree):
    """a Geometry Nodes group with named, typed controls"""
    def __init__(s, name, controls=()):
        t = bpy.data.node_groups.new(name, 'GeometryNodeTree'); super().__init__(t); t.is_modifier = True
        t.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); t.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); s.ids = {}
        for c in controls:
            k = t.interface.new_socket(c[0], in_out='INPUT', socket_type='NodeSocket' + c[1]); s.ids[c[0]] = k.identifier
            if len(c) > 5: k.subtype = c[5]
            if len(c) > 2 and c[2] is not None: k.default_value = c[2]
            if len(c) > 3: k.min_value, k.max_value = c[3], c[4]
        s.i = t.nodes.new('NodeGroupInput'); s.outn = t.nodes.new('NodeGroupOutput'); s.geo = s.o(s.i, 0)
    def inp(s, name): return s.o(s.i, name)
    def pos(s): return s.o(s.node('GeometryNodeInputPosition'))
    def store(s, geo, name, val, kind='FLOAT', dom='POINT'):
        n = s.node('GeometryNodeStoreNamedAttribute', data_type=kind, domain=dom); s.set(n, 'Geometry', geo); s.set(n, 'Name', name); s.set(n, 'Value', val); return s.o(n)
    def named(s, name, kind='FLOAT'): n = s.node('GeometryNodeInputNamedAttribute', data_type=kind); s.set(n, 'Name', name); return s.o(n)
    def setpos(s, geo, pos=None, off=None): n = s.node('GeometryNodeSetPosition'); s.set(n, 'Geometry', geo); s.set(n, 'Position', pos); s.set(n, 'Offset', off); return s.o(n)
    def setmat(s, geo, m): n = s.node('GeometryNodeSetMaterial'); s.set(n, 'Geometry', geo); s.set(n, 'Material', m); return s.o(n)
    def end(s, geo): s.set(s.outn, 0, geo); return s
    def modifier(s, ob, **vals):
        m = ob.modifiers.new(s.t.name, 'NODES'); m.node_group = s.t; s.apply(m, **vals); return m
    def apply(s, m, **vals):
        for k, v in vals.items(): setv(m, s.ids[k.replace('_', ' ')], v)
def setv(m, ident, v):
    try: m[ident] = v
    except Exception: getattr(m.properties.inputs, ident).value = v
