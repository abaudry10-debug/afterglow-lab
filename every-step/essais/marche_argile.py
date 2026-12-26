# planche de la marche en argile : blender … -P essais/marche_argile.py -- t0 t1 pas vue(cote|cam) sortie
import bpy, sys, os, numpy as np
from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R); a = sys.argv[sys.argv.index('--') + 1:]; t0, t1, pas = map(float, a[:3]); vue = a[3]; out = a[4]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import rex, marche as MA, plan as PL
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPTIX'; sc.render.use_persistent_data = True
D = np.load(f'{R}/sortie/rex/rex.npz'); ob = rex.maillage('rex', D['v'], D['f']); mt = rex.simple('argile', (.42, .40, .36)); ob.data.materials.append(mt); ac = rex.dents_griffes_yeux(sc); W2 = np.load(f'{R}/sortie/rex/acc.npz')['w']
piv = np.zeros((len(MA.ALL), 3)); arm = rex.armature(MA.ALL, piv); rex.lier(ob, arm, D['w'], MA.ALL); rex.lier(ac, arm, W2, MA.ALL)
ts = np.arange(t0, t1 - 1e-6, pas); fr = np.arange(len(ts)) + 1; rex.animer(arm, MA.ALL, piv, fr, np.array([MA.pose(t) for t in ts]))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .72, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.4; s.rotation_euler = (.75, .25, .6); sc.collection.objects.link(s)
g = rex.maillage('g', np.array([(-80, -80, 0), (120, -80, 0), (120, 80, 0), (-80, 80, 0)], float), np.array([(0, 1, 2, 3)]))
for k in range(-10, 70): b = rex.maillage('b', np.array([(k, 1.5, .01), (k + .04, 1.5, .01), (k + .04, 2.5, .01), (k, 2.5, .01)], float), np.array([(0, 1, 2, 3)]))
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.sensor_fit = 'VERTICAL'
for i, t in enumerate(ts):
    sc.frame_set(i + 1)
    if vue == 'cote': x = MA.X(t); P, T, f = (x - .3, -20, 2.4), (x - .3, 0, 2.35), .30; sc.render.resolution_x, sc.render.resolution_y = 620, 300
    else: P, T, f = MA.cam(t); sc.render.resolution_x, sc.render.resolution_y = 270, 480
    c.location = P; c.rotation_euler = (Vector(T) - Vector(P)).to_track_quat('-Z', 'Y').to_euler(); c.data.angle_y = f; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = f'{R}/sortie/essais/{out}_{i:03d}.jpg'; bpy.ops.render.render(write_still=True)
