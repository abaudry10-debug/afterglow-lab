# essai de matière : -- t vues sortie largeur spp mouille
import bpy, sys, os, numpy as np, math
from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R); a = sys.argv[sys.argv.index('--') + 1:]; t = float(a[0]); vues = a[1].split(','); out = a[2]; ech = float(a[3]); spp = int(a[4]); mou = float(a[5]) if len(a) > 5 else 0.
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import rex, marche as MA, plan as PL, peau
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.cycles.denoising_use_gpu = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
ob, ac, arm = rex.charger('rex', ([peau.peau(mouille=mou, boue=.35)], [peau.dents(), peau.griffes(), peau.oeil(), peau.langue(), peau.crete()])); fr = np.arange(3); rex.animer(arm, MA.ALL, np.zeros((len(MA.ALL), 3)), fr, np.array([MA.pose(t + (i - 1) / 30) for i in fr])); sc.frame_set(1)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; sk = nt.nodes.new('ShaderNodeTexSky'); sk.sun_elevation = .75; sk.sun_rotation = 2.4; sk.sun_disc = False; nt.links.new(sk.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = .10
s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.2; s.data.angle = .02; s.data.color = (1, .93, .82); s.rotation_euler = (.85, .15, .5); sc.collection.objects.link(s)
g = rex.maillage('g', np.array([(-80, -80, 0), (120, -80, 0), (120, 80, 0), (-80, 80, 0)], float), np.array([(0, 1, 2, 3)])); g.data.materials.append(rex.simple('sol', (.09, .065, .04), .8))
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.sensor_fit = 'VERTICAL'; Ms = MA.pose(t); hd = MA.ap(Ms[MA.IX['head']], MA.HO + MA.HS * MA.HR @ np.array([.7, 0, .05])); x = MA.X(t)
for k in vues:
    P, T, f, W, H = {'cam': (*MA.cam(t), 1080, 1920), 'tete': (hd + [1.6, -3.4, .1], hd, .62, 1400, 1000), 'corps': ((x + 6, -12, 2.2), (x + .6, 0, 2.6), .50, 1800, 1000), 'face': (hd + [3.6, -1.6, -.5], hd, .55, 1000, 1000)}[k]
    c.location = P; c.rotation_euler = (Vector(T) - Vector(P)).to_track_quat('-Z', 'Y').to_euler(); c.data.angle_y = f; sc.render.resolution_x, sc.render.resolution_y = int(W * ech), int(H * ech); sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 93; sc.render.filepath = f'{R}/sortie/essais/{out}_{k}.jpg'; bpy.ops.render.render(write_still=True)
