"""The skeleton of the wave: the same Geometry Nodes tree applied to a few lines instead of a full sheet, drawn as thin glowing tubes."""
import numpy as np, bpy
import wave as WV
from gn import Shader
class Ribs:
    def __init__(s, tree, ys, us=np.linspace(4.6, 20.7, 420), radius=.02, color=(1., .56, .16), light=1.2):
        s.tree, s.nu, s.nv = tree, len(us), len(ys); s.src = WV.sheet(us, np.asarray(ys, float), 'Rib lines'); s.src.hide_render = True; s.mod = tree.modifier(s.src); sh = Shader('Curves'); lp = sh.o(sh.node('ShaderNodeLightPath'), 'Is Camera Ray'); sh.out(sh.o(sh.node('ShaderNodeEmission', tuple(color), light)), fog=False); s.cu = bpy.data.curves.new('Ribs', 'CURVE'); s.cu.dimensions = '3D'; s.cu.bevel_depth = radius; s.cu.bevel_resolution = 1; s.cu.materials.append(sh.mat); s.ob = bpy.data.objects.new('Ribs', s.cu); bpy.context.scene.collection.objects.link(s.ob)
    def points(s, **vals):
        s.tree.apply(s.mod, **vals); s.src.update_tag(); d = bpy.context.evaluated_depsgraph_get(); me = s.src.evaluated_get(d).data; V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); return V.reshape(s.nu, s.nv, 3)
    def draw(s, V, show=None, lift=.04, grow=None):
        """show: how much of each line is drawn (0..1); grow: thickness factor per line"""
        s.cu.splines.clear()
        for j in range(s.nv):
            n = s.nu if show is None else int(s.nu * np.clip(show[j], 0, 1))
            if n < 3: continue
            sp = s.cu.splines.new('POLY'); sp.points.add(n - 1); P = np.c_[V[:n, j] + [0, 0, lift], np.ones(n)]; sp.points.foreach_set('co', P.astype(np.float32).ravel()); r = np.linalg.norm(V[:n, j] - s.eye, axis=1) if hasattr(s, 'eye') else np.full(n, 25.); sp.points.foreach_set('radius', (np.clip(r / 25., .25, 4.) * (1 if grow is None else grow[j])).astype(np.float32))
