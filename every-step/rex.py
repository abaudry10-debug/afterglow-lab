# Charge le T-Rex dans Blender : la peau, les accessoires, les os, les matières.
import bpy, os, sys, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from squelette import *
def maillage(nom, v, f, lisse=True):
    m = bpy.data.meshes.new(nom); m.vertices.add(len(v)); m.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * f.shape[1]); m.update(calc_edges=True)
    m.shade_smooth() if lisse else m.shade_flat(); o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o); return o
def attr(o, nom, d, ty='FLOAT'):
    a = o.data.attributes.new(nom, ty, 'POINT'); a.data.foreach_set('value' if ty == 'FLOAT' else 'vector', np.asarray(d, np.float32).ravel()); return a
def simple(nom, c, r=.5, **k):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m
def dents_griffes_yeux(sc):
    D = np.load(f'{ICI}/sortie/rex/acc.npz'); o = maillage('acc', D['v'], D['f']); attr(o, 'a', D['a'])
    for m in [simple('dent', (.75, .68, .52), .25), simple('griffe', (.05, .04, .035), .3), simple('oeil', (.02, .02, .02), .05), simple('langue', (.45, .12, .12), .3), simple('crete', (.10, .09, .07), .5)]: o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index', D['m'].astype(np.int32)); return o

# ── les os : à plat, sans parents ; chacun suit la matrice calculée par marche.py ──
def armature(noms, pivots):
    a = bpy.data.armatures.new('os'); o = bpy.data.objects.new('os', a); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for n, p in zip(noms, pivots): b = a.edit_bones.new(n); b.head = p; b.tail = (p[0], p[1] + .2, p[2]); b.roll = 0
    bpy.ops.object.mode_set(mode='OBJECT'); return o
def lier(o, arm, W, noms):
    import mathutils
    for j, n in enumerate(noms):
        g = o.vertex_groups.new(name=n); w = W[:, j]; ix = np.nonzero(w > .002)[0]
        if not len(ix): continue
        q = np.round(w[ix] * 200).astype(int)
        for k in np.unique(q):
            if k: g.add(ix[q == k].tolist(), k / 200, 'REPLACE')
    m = o.modifiers.new('os', 'ARMATURE'); m.object = arm; m.use_deform_preserve_volume = True; return m
def quat(R):
    """matrices (…,3,3) → quaternions (w, x, y, z)"""
    m = R; q = np.empty(m.shape[:-2] + (4,)); q[..., 0] = np.sqrt(np.maximum(0, 1 + m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2])) / 2; q[..., 1] = np.copysign(np.sqrt(np.maximum(0, 1 + m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2])) / 2, m[..., 2, 1] - m[..., 1, 2]); q[..., 2] = np.copysign(np.sqrt(np.maximum(0, 1 - m[..., 0, 0] + m[..., 1, 1] - m[..., 2, 2])) / 2, m[..., 0, 2] - m[..., 2, 0]); q[..., 3] = np.copysign(np.sqrt(np.maximum(0, 1 - m[..., 0, 0] - m[..., 1, 1] + m[..., 2, 2])) / 2, m[..., 1, 0] - m[..., 0, 1]); return q
def cles(ob, chemin, dim, frames, val, act):
    """pose des clés d'un coup : val (images, dim)"""
    for k in range(dim):
        fc = act.fcurve_ensure_for_datablock(ob, chemin, index=k); n = len(frames); fc.keyframe_points.add(n); co = np.empty(2 * n, np.float32); co[0::2] = frames; co[1::2] = val[:, k]; fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', np.full(n, 1, np.int32)); fc.update()
def animer(arm, noms, pivots, frames, Ms):
    """Ms : (images, os, 4, 4)"""
    act = bpy.data.actions.new('marche'); arm.animation_data_create(); arm.animation_data.action = act; P = np.asarray(pivots)
    for j, n in enumerate(noms):
        R, p = Ms[:, j, :3, :3], Ms[:, j, :3, 3]; q = quat(R); s = np.sign((q[1:] * q[:-1]).sum(1)); s = np.r_[1, np.cumprod(np.where(s == 0, 1, s))]; q = q * s[:, None]; loc = R @ P[j] + p - P[j]; pb = arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; cles(arm, f'pose.bones["{n}"].location', 3, frames, loc, act); cles(arm, f'pose.bones["{n}"].rotation_quaternion', 4, frames, q, act)

def charger(nom='rex', mats=None):
    """le T-Rex complet, sans animation : renvoie (peau, accessoires, os)"""
    import marche as MA
    D = np.load(f'{ICI}/sortie/rex/{nom}.npz'); o = maillage('rex', D['v'], D['f']); attr(o, 'rest', D['v'], 'FLOAT_VECTOR')
    for k in ('u', 'dors', 'mouth', 'tete', 'patte', 'rouille', 'gorge', 'cerne'): attr(o, k, D[k])
    A2 = np.load(f'{ICI}/sortie/rex/acc.npz'); a = maillage('acc', A2['v'], A2['f']); attr(a, 'rest', A2['v'], 'FLOAT_VECTOR'); attr(a, 'a', A2['a']); a.data.polygons.foreach_set('material_index', A2['m'].astype(np.int32))
    piv = np.zeros((len(MA.ALL), 3)); arm = armature(MA.ALL, piv); lier(o, arm, D['w'], MA.ALL); lier(a, arm, A2['w'], MA.ALL)
    for x, L in ((o, mats[0]), (a, mats[1])):
        for q in L: x.data.materials.append(q)
    return o, a, arm
