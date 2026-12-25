# Boîte à outils de modélisation : formes balayées, tours, rochers taillés, occlusion par sommet, export glTF.
# Couleur de sommet : R = occlusion, G = masque lumineux, B = souplesse (vent, éclosion), A = hasard par pièce.
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion, bvhtree
TAU = 2 * math.pi

class Geo:
    """Un maillage en construction : sommets, faces, uv, attributs par sommet, matière par face."""
    def __init__(s): s.v, s.f, s.uv, s.uv2, s.g, s.b, s.a, s.m, s.smooth = [], [], [], [], [], [], [], [], []
    def vert(s, p, uv=(0, 0), g=0., b=0., a=0., uv2=(0, 0)):
        s.v.append(tuple(p)); s.uv.append(uv); s.uv2.append(uv2); s.g.append(g); s.b.append(b); s.a.append(a); return len(s.v) - 1
    def face(s, idx, m=0, smooth=True): s.f.append(tuple(idx)); s.m.append(m); s.smooth.append(smooth)
    def add(s, o, M=Matrix(), a=None, b=None):
        n = len(s.v); s.v += [tuple(M @ Vector(p)) for p in o.v]; s.uv += o.uv; s.uv2 += o.uv2; s.g += o.g; s.b += o.b if b is None else [b] * len(o.v); s.a += o.a if a is None else [a] * len(o.v)
        flip = M.determinant() < 0
        s.f += [tuple(i + n for i in (reversed(f) if flip else f)) for f in o.f]; s.m += o.m; s.smooth += o.smooth; return s

def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def R(ax, ang): return Matrix.Rotation(ang, 4, ax)
def S(x, y=None, z=None): return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))

def tube(path, rad, sides=8, g=0., b=None, a=0., cap=True, m=0, v0=0., v1=1., squash=1.):
    """Tuyau le long d'un chemin ; b suit la longueur si None ; g peut être une fonction de t."""
    G = Geo(); P = [Vector(p) for p in path]; n = len(P); up = Vector((.13, .21, 1)).normalized(); rows = []; N = None
    for i, p in enumerate(P):
        d = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized()
        if N is None: N = d.cross(up if abs(d.dot(up)) < .95 else Vector((1, 0, 0))).normalized()
        else: N = (N - d * N.dot(d)).normalized()
        B = d.cross(N); t = i / (n - 1); r = rad(t) if callable(rad) else rad; gg = g(t) if callable(g) else g; bb = t if b is None else b(t) if callable(b) else b
        rows.append([G.vert(p + (N * math.cos(TAU * k / sides) + B * math.sin(TAU * k / sides) * squash) * r, (k / sides, v0 + (v1 - v0) * t), gg, bb, a) for k in range(sides)])
    for i in range(n - 1):
        for k in range(sides): q = (k + 1) % sides; G.face((rows[i][k], rows[i][q], rows[i + 1][q], rows[i + 1][k]), m)
    if cap: G.face(tuple(reversed(rows[0])), m); G.face(tuple(rows[-1]), m)
    return G

def lathe(prof, sides=24, g=None, b=0., a=0., m=0, lobes=0, lobe_amp=0., closed=False, smooth=True, arc=(0, TAU), wob=None):
    """Forme de révolution autour de z ; prof = [(rayon, z)], g = masque par point du profil."""
    G = Geo(); rows = []; full = abs(arc[1] - arc[0] - TAU) < 1e-6; ns = sides if full else sides + 1
    for i, (r, z) in enumerate(prof):
        row = []
        for k in range(ns):
            q = arc[0] + (arc[1] - arc[0]) * k / sides; e = 1 + lobe_amp * math.cos(lobes * q) if lobes else 1
            if wob: dr, dz = wob(q, i / max(1, len(prof) - 1))
            else: dr, dz = 0, 0
            row.append(G.vert(((r * e + dr) * math.cos(q), (r * e + dr) * math.sin(q), z + dz), (k / sides, i / max(1, len(prof) - 1)), g[i] if g else 0., b[i] if isinstance(b, (list, tuple)) else b, a))
        rows.append(row)
    L = len(prof); area = sum((prof[i][0] + prof[i + 1][0]) / 2 * (prof[i + 1][1] - prof[i][1]) for i in range(L - 1)); flip = area < -1e-9 or (abs(area) < 1e-9 and prof[-1][0] > prof[0][0])   # faces toujours tournées vers l'extérieur (ou le haut)
    for i in range(L if closed else L - 1):
        A, B = rows[i], rows[(i + 1) % L]
        for k in range(sides if full else ns - 1): q = (k + 1) % ns; G.face((B[k], B[q], A[q], A[k]) if flip else (A[k], A[q], B[q], B[k]), m, smooth)
    return G

def end_caps(G, rows, cols, a0, a1, m=0):
    """Ferme les deux bouts d'une forme de révolution partielle."""
    for col, q, s in ((0, a0, 1), (cols - 1, a1, -1)):
        I = [i * cols + col for i in range(rows)]; P = [Vector(G.v[i]) for i in I]; n = sum(((P[k] - P[0]).cross(P[k + 1] - P[0]) for k in range(1, rows - 1)), Vector()); want = Vector((math.sin(q), -math.cos(q), 0)) * s; J = [G.vert(G.v[i], (0, 0), 0, 0, G.a[i]) for i in I]; G.face(J if n.dot(want) > 0 else J[::-1], m, False)

def sweep_arc(prof, R0, a0, a1, segs, a=0., mats=None, gm=None, caps=True):
    """Profil fermé [(radial, travers)] balayé sur un arc de cercle vertical (plan xz). gm = masque par arête du profil."""
    G = Geo(); n = len(prof); P = []
    for j in range(segs + 1):
        q = a0 + (a1 - a0) * j / segs; d = Vector((math.cos(q), 0, math.sin(q))); P.append([(R0 + r) * d + Vector((0, y, 0)) for r, y in prof])
    for e in range(n):   # arêtes vives : sommets dédoublés par arête du profil
        f = (e + 1) % n; g = gm[e] if gm else 0.; row = [(G.vert(P[j][e], (0, j / segs), g, 0, a), G.vert(P[j][f], (1, j / segs), g, 0, a)) for j in range(segs + 1)]
        for j in range(segs): G.face((row[j][0], row[j][1], row[j + 1][1], row[j + 1][0]), mats[e] if mats else 0)
    if caps:
        for j, rev in ((0, True), (segs, False)):
            I = [G.vert(p, (0, 0), 0, 0, a) for p in P[j]]; G.face(tuple(reversed(I)) if rev else tuple(I), 0, False)
    return G

def notch(w, d, gw, gd, ch=.06):
    """Section de pierre chanfreinée avec une gorge lumineuse sur les deux faces (±travers). Renvoie (profil, masque par arête)."""
    h, k, u = d / 2, w / 2, gw / 2
    p = [(-h + ch, -k), (-u - gd * .3, -k), (-u, -k + gd), (u, -k + gd), (u + gd * .3, -k), (h - ch, -k), (h, -k + ch), (h, k - ch), (h - ch, k), (u + gd * .3, k), (u, k - gd), (-u, k - gd), (-u - gd * .3, k), (-h + ch, k), (-h, k - ch), (-h, -k + ch)]
    m = [0, .35, 1, .35, 0, 0, 0, 0, 0, .35, 1, .35, 0, 0, 0, 0]; return p, m

def hull(rng, sx, sy, sz, n=26, flat=.0, power=1.):
    import bmesh
    bm = bmesh.new()
    for _ in range(n):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized(); r = rng.uniform(.82, 1.); d = Vector([math.copysign(abs(c) ** power, c) for c in d]); bm.verts.new((d.x * sx * r, d.y * sy * r, d.z * sz * r))
    res = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[e for e in res['geom_interior'] if isinstance(e, bmesh.types.BMVert)], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(14), verts=bm.verts, edges=bm.edges); w = min(sx, sy, sz)
    bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=w * .085, segments=2, affect='EDGES', profile=.6, clamp_overlap=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.verts.index_update()
    G = Geo()
    for v in bm.verts: G.vert(v.co)
    for f in bm.faces: G.face([v.index for v in f.verts])
    bm.free(); return G

def crystal(rng, h, r, sides=6, g0=.25, a=0.):
    """Prisme taillé, facettes franches, pointe décentrée ; le masque augmente vers la pointe."""
    G = Geo(); an = [TAU * (k + rng.uniform(-.16, .16)) / sides for k in range(sides)]; rr = [r * rng.uniform(.82, 1.1) for _ in an]; tz = h * rng.uniform(.66, .78); tip = Vector((rng.uniform(-.25, .25) * r, rng.uniform(-.25, .25) * r, h))
    lo = [Vector((math.cos(q) * x * .72, math.sin(q) * x * .72, -.12 * h)) for q, x in zip(an, rr)]; mid = [Vector((math.cos(q) * x, math.sin(q) * x, h * .30)) for q, x in zip(an, rr)]; hi = [Vector((math.cos(q) * x * .86, math.sin(q) * x * .86, tz * rng.uniform(.9, 1.08))) for q, x in zip(an, rr)]
    def F(ps, zs): I = [G.vert(p, (i / max(1, len(ps) - 1), z), g0 + (1 - g0) * z, max(0, p.z / h), a) for i, (p, z) in enumerate(zip(ps, zs))]; G.face(I, 0, False)
    for k in range(sides): q = (k + 1) % sides; F((lo[k], lo[q], mid[q], mid[k]), (0, 0, .3, .3)); F((mid[k], mid[q], hi[q], hi[k]), (.3, .3, .8, .8)); F((hi[k], hi[q], tip), (.8, .8, 1))
    return G

def superell(sx, sy, sz, e1=.6, e2=.6, nu=24, nv=16, m=0, a=0., g=0.):
    G = Geo(); f = lambda c, e: math.copysign(abs(c) ** e, c); rows = []
    for i in range(nv + 1):
        v = -math.pi / 2 + math.pi * i / nv; row = []
        for k in range(nu): u = TAU * k / nu; row.append(G.vert((sx * f(math.cos(v), e1) * f(math.cos(u), e2), sy * f(math.cos(v), e1) * f(math.sin(u), e2), sz * f(math.sin(v), e1)), (k / nu, i / nv), g, 0, a))
        rows.append(row)
    for i in range(nv):
        for k in range(nu): q = (k + 1) % nu; G.face((rows[i][k], rows[i][q], rows[i + 1][q], rows[i + 1][k]), m)
    return G

def curve(p0, p1, p2, p3, n):
    a, b, c, d = map(Vector, (p0, p1, p2, p3)); o = []
    for i in range(n): t = i / (n - 1); u = 1 - t; o.append(a * u**3 + b * 3*u*u*t + c * 3*u*t*t + d * t**3)
    return o

def make(name, G, mats, ao=40, ao_dist=1.5, ground=False, weld=False, angle=None, coll=None):
    """Geo -> objet Blender avec attributs ; occlusion par lancer de rayons."""
    me = bpy.data.meshes.new(name); me.from_pydata(G.v, [], G.f); ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob)
    for m in mats: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    me.polygons.foreach_set('material_index', G.m); me.polygons.foreach_set('use_smooth', G.smooth); me.update()
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    for nm, src in (('UVMap', G.uv), ('UV2', G.uv2)):
        l = me.uv_layers.new(name=nm); l.data.foreach_set('uv', np.asarray(src, np.float32)[li].ravel())
    R_ = np.ones(len(G.v), np.float32)
    if ao:
        bv = bvhtree.BVHTree.FromPolygons(G.v, G.f); rng = random.Random(5); D = []
        for i in range(ao): z = (i + .5) / ao; q = i * 2.39996; s = math.sqrt(1 - z * z); D.append(Vector((s * math.cos(q), s * math.sin(q), z)))
        N = [v.normal.copy() for v in me.vertices]
        for i, p in enumerate(G.v):
            p = Vector(p); n = N[i]; q = Vector((0, 0, 1)).rotation_difference(n) if n.length > .1 else Quaternion(); hit = 0; o = p + n * ao_dist * .012
            for d in D:
                w = q @ d; h = bv.ray_cast(o, w, ao_dist)
                if h[0] is not None: hit += 1 - .5 * h[3] / ao_dist
                elif ground and w.z < 0 and -o.z / w.z < ao_dist: hit += 1 - .5 * (-o.z / w.z) / ao_dist if o.z > 0 else 1
            R_[i] = max(0., 1 - hit / ao) ** 1.15
    C = np.stack([R_, np.clip(G.g, 0, 1), np.clip(G.b, 0, 1), np.clip(G.a, 0, 1)], 1).astype(np.float32); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); at.data.foreach_set('color', C[li].ravel())
    if angle: me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(angle)
    if weld:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(me); bm.free()
    return ob

def export(path, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=True, export_normals=True, export_tangents=False, export_colors=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print('EXPORT', path, {o.name: len(o.data.polygons) for o in obs if o.data}, flush=True)
