"""Écrire des nœuds Blender comme des formules : `a * sin(b)` crée les vrais nœuds Math, reliés entre eux. Range ensuite les nœuds en colonnes, pour qu'on puisse ouvrir l'arbre et le modifier."""
import bpy
class T:  # un arbre en construction
    def __init__(s, name, kind='GeometryNodeTree', ins=(), outs=()):
        s.t = bpy.data.node_groups.new(name, kind); s.i = s.o = None; s.memo = {}
        for (inout, lst) in (('INPUT', ins), ('OUTPUT', outs)):
            for q in lst:
                nm, ty, *r = q; k = s.t.interface.new_socket(nm, in_out=inout, socket_type='NodeSocket' + ty)
                if r: k.default_value = r[0]
                if len(r) > 1: k.min_value, k.max_value = r[1], r[2]
                if len(r) > 3: k.subtype = r[3]
        s.i = s.t.nodes.new('NodeGroupInput'); s.o = s.t.nodes.new('NodeGroupOutput')
    def inp(s, name): return E(s, s.i.outputs[name])
    def out(s, name, v): s.link(v, s.o.inputs[name])
    def link(s, v, sock):
        if isinstance(v, E): s.t.links.new(v.s, sock)
        elif v is not None: sock.default_value = v
    def n(s, kind, *inputs, out=0, **kw):
        """crée un nœud ; inputs : par position ; kw : réglages du nœud (attributs) ou entrées par nom (in_Nom=…)"""
        q = s.t.nodes.new(kind)
        for k, v in kw.items():
            if not k.startswith('in_'): setattr(q, k, v)
        for k, v in enumerate(inputs): s.link(v, q.inputs[k])
        for k, v in kw.items():
            if k.startswith('in_'): s.link(v, next(x for x in q.inputs if x.name == k[3:].replace('_', ' ') and x.enabled))
        return q if out is None else E(s, q.outputs[out])
    def attr(s, name, ty='FLOAT'):
        if name not in s.memo: s.memo[name] = s.n('GeometryNodeInputNamedAttribute', name, data_type=ty)
        return s.memo[name]
    def store(s, geo, name, v, domain='POINT', ty='FLOAT', sel=None): return s.n('GeometryNodeStoreNamedAttribute', geo, sel, name, v, data_type=ty, domain=domain) if ty != 'FLOAT_VECTOR' else s.n('GeometryNodeStoreNamedAttribute', geo, sel, name, v, data_type=ty, domain=domain)
    def vec(s, x=0., y=0., z=0.): return s.n('ShaderNodeCombineXYZ', x, y, z)
    def xyz(s, v): q = s.n('ShaderNodeSeparateXYZ', v, out=None); return [E(s, k) for k in q.outputs]
    def group(s, tree, *inputs, out=0, **kw): return s.n('GeometryNodeGroup', *inputs, out=out, node_tree=tree, **kw)
    def layout(s, dx=190, dy=46):
        """colonnes selon la profondeur, de droite à gauche"""
        N_ = list(s.t.nodes); depth = {}; users = {}
        for l in s.t.links: users.setdefault(l.from_node, set()).add(l.to_node)
        def d(n, seen=()):
            if n in depth: return depth[n]
            r = 1 + max((d(u) for u in users.get(n, ())), default=-1); depth[n] = r; return r
        import sys; sys.setrecursionlimit(9000); [d(n) for n in N_]; cols = {}
        for n in N_: cols.setdefault(depth[n], []).append(n)
        for k, c in cols.items():
            H = [60 + 24 * len([i for i in n.inputs if i.enabled]) + 22 * len([o for o in n.outputs if o.enabled]) for n in c]; y = sum(H) / 2
            for n, h in zip(c, H): n.location = (-k * dx, y); y -= h + dy
        for n in N_: n.select = False
class E:  # une valeur (sortie de nœud) avec laquelle on calcule
    def __init__(s, t, sock): s.t, s.s = t, sock
    def m(s, op, *a, **k): return s.t.n('ShaderNodeMath', *a, operation=op, **k)
    def __add__(a, b): return a if isinstance(b, (int, float)) and b == 0 else a.m('ADD', a, b)
    __radd__ = __add__
    def __sub__(a, b): return a.m('SUBTRACT', a, b)
    def __rsub__(a, b): return a.m('SUBTRACT', b, a)
    def __mul__(a, b): return a if isinstance(b, (int, float)) and b == 1 else a.m('MULTIPLY', a, b)
    __rmul__ = __mul__
    def __truediv__(a, b): return a.m('DIVIDE', a, b)
    def __rtruediv__(a, b): return a.m('DIVIDE', b, a)
    def __pow__(a, b): return a.m('POWER', a, b)
    def __neg__(a): return a.m('MULTIPLY', a, -1.)
    def __gt__(a, b): return a.m('GREATER_THAN', a, b)
    def __lt__(a, b): return a.m('LESS_THAN', a, b)
def _f(op):
    def g(*a): e = next(x for x in a if isinstance(x, E)); return e.m(op, *a)
    return g
sin, cos, sqrt, absf, mx, mn, floor, fract, atan2, expf = map(_f, ('SINE', 'COSINE', 'SQRT', 'ABSOLUTE', 'MAXIMUM', 'MINIMUM', 'FLOOR', 'FRACT', 'ARCTAN2', 'EXPONENT'))
def _t(*a): return next(x for x in a if isinstance(x, E)).t
def sm(x, a, b, lo=0., hi=1.): return _t(x, a, b, lo, hi).n('ShaderNodeMapRange', x, a, b, lo, hi, interpolation_type='SMOOTHSTEP')
def lin(x, a, b, lo=0., hi=1.): return _t(x, a, b, lo, hi).n('ShaderNodeMapRange', x, a, b, lo, hi)
def mix(a, b, k): return a + (b - a) * k if isinstance(a, E) or isinstance(b, E) or not isinstance(k, E) else k * (b - a) + a
def clamp(x, a=0., b=1.): return mn(mx(x, a), b)
def vm(op, a, b=None, c=None, out=0, scale=None):
    t = _t(a, b, c, scale); q = t.n('ShaderNodeVectorMath', a, b, c, operation=op, out=None)
    if scale is not None: t.link(scale, q.inputs[3])
    return E(t, q.outputs[1 if op in ('LENGTH', 'DISTANCE', 'DOT_PRODUCT') else out])
