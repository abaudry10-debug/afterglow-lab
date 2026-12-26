# aperçu « argile » de la sculpture : blender -b --factory-startup -P essais/argile.py -- nom vues(largeur)
import bpy, sys, os, numpy as np, math, time
from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R); a = sys.argv[sys.argv.index('--') + 1:]; nom = a[0]; vues = a[1].split(','); out = a[2] if len(a) > 2 else 'argile'
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPTIX'
D = np.load(f'{R}/sortie/rex/{nom}.npz'); v, f = D['v'], D['f']; m = bpy.data.meshes.new('rex'); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(len(f) * 3); m.loops.foreach_set('vertex_index', f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(len(f)) * 3); m.update(calc_edges=True); m.shade_smooth(); ob = bpy.data.objects.new('rex', m); sc.collection.objects.link(ob)
at = m.attributes.new('mouth', 'FLOAT', 'POINT'); at.data.foreach_set('value', D['mouth'])
mt = bpy.data.materials.new('argile'); mt.use_nodes = True; n = mt.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .55; at = n.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'mouth'; mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (.42, .40, .36, 1); mx.inputs[7].default_value = (.5, .12, .10, 1); n.links.new(at.outputs['Fac'], mx.inputs[0]); n.links.new(mx.outputs[2], b.inputs['Base Color']); m.materials.append(mt)
try:
    import rex; rex.dents_griffes_yeux(sc)
except Exception as e: print('sans dents', e)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .72, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.4; s.data.angle = .05; s.rotation_euler = (.75, .25, .6); sc.collection.objects.link(s)
g = bpy.data.meshes.new('g'); g.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', g); sc.collection.objects.link(go)
V = {'cote': ((-.8, -17, 2.6), (-.8, 0, 2.5), 45, 1500, 640), 'troisq': ((10.5, -6.5, 1.7), (1.6, 0, 2.55), 42, 760, 1000), 'face': ((13, 0, 2.2), (0, 0, 2.7), 50, 640, 800), 'dos': ((-9, -9, 5.5), (0, 0, 2.4), 45, 900, 700), 'tete': ((6.6, -2.6, 4.7), (4.45, 0, 4.35), 50, 1000, 760), 'tetecote': ((4.6, -4.2, 4.45), (4.6, 0, 4.35), 60, 1000, 760), 'teteface': ((8.0, -.5, 3.9), (4.6, 0, 4.3), 60, 760, 760), 'pied': ((2.4, -2.6, 1.0), (.3, -.45, .7), 45, 760, 760), 'torse': ((4.5, -5.0, 2.4), (1.6, 0, 3.0), 45, 1000, 800), 'dessous': ((7.5, -2.2, 1.2), (4.2, 0, 3.9), 50, 760, 900)}
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c
for k in vues:
    P, T, L, W, H = V[k]; c.location = P; c.rotation_euler = (Vector(T) - Vector(P)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = L; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = f'{R}/sortie/essais/{out}_{k}.jpg'; bpy.ops.render.render(write_still=True)
