# Un petit langage pour écrire les matières de Blender en code : m = Mat('nom'); c = m.noise(p, 4) * .5 + .2 ; m.sortie(...)
import bpy
class V:
    def __init__(s, m, k): s.m, s.k = m, k
    def _b(s, o, op, r=False): a, b = (o, s) if r else (s, o); return s.m.math(op, a, b)
    def __add__(s, o): return s._b(o, 'ADD')
    __radd__ = __add__
    def __mul__(s, o): return s._b(o, 'MULTIPLY')
    __rmul__ = __mul__
    def __sub__(s, o): return s._b(o, 'SUBTRACT')
    def __rsub__(s, o): return s._b(o, 'SUBTRACT', True)
    def __truediv__(s, o): return s._b(o, 'DIVIDE')
    def __pow__(s, o): return s._b(o, 'POWER')
    def __neg__(s): return s * -1.
class Mat:
    def __init__(s, nom, monde=False):
        s.d = bpy.data.worlds.new(nom) if monde else bpy.data.materials.new(nom); s.d.use_nodes = True; s.t = s.d.node_tree; s.t.nodes.clear(); s.out = s.n('OutputWorld' if monde else 'OutputMaterial')
    def n(s, ty, **k):
        x = s.t.nodes.new('ShaderNode' + ty)
        for a, v in k.items(): setattr(x, a, v)
        return x
    def set(s, k, v):
        if isinstance(v, V): s.t.links.new(v.k, k)
        elif v is not None:
            if hasattr(v, '__len__') and k.type == 'RGBA' and len(v) == 3: v = (*v, 1)
            k.default_value = v
    def math(s, op, a, b=None, c=None, sat=False): x = s.n('Math', operation=op, use_clamp=sat); [s.set(x.inputs[i], v) for i, v in enumerate((a, b, c)) if v is not None]; return V(s, x.outputs[0])
    def sat(s, a): return s.math('ADD', a, 0., sat=True)
    def sin(s, a): return s.math('SINE', a)
    def abs(s, a): return s.math('ABSOLUTE', a)
    def max(s, a, b): return s.math('MAXIMUM', a, b)
    def min(s, a, b): return s.math('MINIMUM', a, b)
    def ss(s, a, b, x): r = s.n('MapRange', interpolation_type='SMOOTHSTEP'); [s.set(r.inputs[i], v) for i, v in enumerate((x, a, b, 0., 1.))]; return V(s, r.outputs[0])
    def attr(s, nom, vec=False): x = s.n('Attribute', attribute_name=nom); return V(s, x.outputs['Vector' if vec else 'Fac'])
    def couleur(s, nom): return V(s, s.n('Attribute', attribute_name=nom).outputs['Color'])
    def vec(s, x=0., y=0., z=0.): c = s.n('CombineXYZ'); [s.set(c.inputs[i], v) for i, v in enumerate((x, y, z))]; return V(s, c.outputs[0])
    def xyz(s, v): c = s.n('SeparateXYZ'); s.set(c.inputs[0], v); return [V(s, o) for o in c.outputs]
    def vm(s, op, a, b=None, sc=None):
        x = s.n('VectorMath', operation=op); s.set(x.inputs[0], a)
        if b is not None: s.set(x.inputs[1], b)
        if sc is not None: s.set(x.inputs['Scale'], sc)
        return V(s, x.outputs['Value' if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else 'Vector'])
    def noise(s, p, sc=5., det=4., rough=.5, dist=0., col=False, w=None):
        x = s.n('TexNoise', noise_dimensions='4D' if w is not None else '3D'); s.set(x.inputs['Vector'], p); s.set(x.inputs['Scale'], sc); s.set(x.inputs['Detail'], det); s.set(x.inputs['Roughness'], rough); s.set(x.inputs['Distortion'], dist)
        if w is not None: s.set(x.inputs['W'], w)
        return V(s, x.outputs['Color' if col else 0])
    def voro(s, p, sc=5., feat='F1', rnd=1., out='Distance'): x = s.n('TexVoronoi', feature=feat); s.set(x.inputs['Vector'], p); s.set(x.inputs['Scale'], sc); s.set(x.inputs['Randomness'], rnd); return V(s, x.outputs[out])
    def mix(s, f, a, b, mode='MIX'): x = s.n('Mix', data_type='RGBA', blend_type=mode, clamp_factor=True); s.set(x.inputs[0], f); s.set(x.inputs[6], a); s.set(x.inputs[7], b); return V(s, x.outputs[2])
    def ramp(s, f, stops):
        x = s.n('ValToRGB'); e = x.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if len(c) == 3 else c
        s.set(x.inputs[0], f); return V(s, x.outputs[0])
    def bump(s, h, dist=.01, force=1., nor=None):
        x = s.n('Bump'); s.set(x.inputs['Height'], h); s.set(x.inputs['Distance'], dist); s.set(x.inputs['Strength'], force)
        if nor is not None: s.set(x.inputs['Normal'], nor)
        return V(s, x.outputs[0])
    def geo(s, nom='Position'): return V(s, s.n('NewGeometry').outputs[nom])
    def coord(s, nom='Object'): return V(s, s.n('TexCoord').outputs[nom])
    def alea(s): return V(s, s.n('ObjectInfo').outputs['Random'])
    def pbr(s, **k):
        x = s.n('BsdfPrincipled')
        for a, v in k.items(): s.set(x.inputs[a.replace('_', ' ')], v)
        return V(s, x.outputs[0])
    def emit(s, c, f=1.): x = s.n('Emission'); s.set(x.inputs[0], c); s.set(x.inputs[1], f); return V(s, x.outputs[0])
    def bsdf(s, ty, **k):
        x = s.n('Bsdf' + ty)
        for a, v in k.items(): s.set(x.inputs[a.replace('_', ' ')], v)
        return V(s, x.outputs[0])
    def mixs(s, f, a, b): x = s.n('MixShader'); s.set(x.inputs[0], f); s.t.links.new(a.k, x.inputs[1]); s.t.links.new(b.k, x.inputs[2]); return V(s, x.outputs[0])
    def adds(s, a, b): x = s.n('AddShader'); s.t.links.new(a.k, x.inputs[0]); s.t.links.new(b.k, x.inputs[1]); return V(s, x.outputs[0])
    def sortie(s, sh, vol=None, dep=None):
        if sh is not None: s.t.links.new(sh.k, s.out.inputs[0])
        if vol is not None: s.t.links.new(vol.k, s.out.inputs[1])
        return s.d
