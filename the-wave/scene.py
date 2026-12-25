"""Puts everything together from a parameter file. python scene.py A out.png [width samples quality]"""
import sys, os, json, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, bpy
import wave as WV, coast, water, spectrum, sky, spray
# height of the sun in degrees -> strength of the sun, its colour, tint of the clouds, tint of the haze; 22 degrees = the values of the parameter files
DAWN = [(-6, 0, (1, .3, .1), (.016, .026, .050), (.030, .050, .090)), (-2, 0, (1, .3, .1), (.042, .045, .075), (.060, .070, .105)), (1, .10, (1, .30, .10), (.34, .17, .16), (.22, .14, .15)), (4, .38, (1, .42, .17), (.72, .42, .32), (.50, .34, .30)), (9, .78, (1, .68, .42), (.94, .76, .64), (.80, .68, .62)), (22, 1, None, (1, 1, 1), (1, 1, 1))]
from gn import Shader, setv
def merge(a, b):
    for k, v in b.items(): a[k] = merge(a.get(k, {}), v) if isinstance(v, dict) and isinstance(a.get(k), dict) else v
    return a
def params(look): p = json.load(open(f'{HERE}/params/base.json')); return merge(p, json.load(open(f'{HERE}/params/{look}.json'))) if look != 'base' else p
def direction(az, el): a, e = math.radians(az), math.radians(el); return np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])  # azimuth 0 = straight along the crest (+y), negative = out at sea
def look_at(cam, at, to, fov):
    from mathutils import Vector
    cam.location = at; cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y'); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(fov)
class Scene:
    def __init__(s, p, q=1., look='base', empty=True):
        bpy.ops.wm.read_factory_settings(use_empty=True) if empty else None; Shader.fog_mix = []; s.p = p; W, L = p['wave'], p['light']; sun = direction(L['sun_azimuth'], L['sun_height']); Shader.fog = dict(p['haze'], dir=sun.tolist()); s.sun = sun
        t0 = time.time(); s.plan = coast.build(p['coast'], q); print('coast', round(time.time() - t0, 1), flush=True)
        S = p['sea']; s.sea = spectrum.Sea(512, S['tile'], S['wind'], S['direction'], S['choppiness'], height=S['height']); s.tile = S['tile']; s.images(0.)
        F = s.plan.F; fl = WV.image('floor', np.repeat(F.T[..., None], 3, 2)); us = WV.grid_axis([(0, 4, 90), (4, 8, 130), (8, 11, 170), (11, 21, int(760 / q)), (21, 23, int(260 / q)), (23, 24.6, 180)]); ys = WV.grid_axis([(-42, -14, int(260 / q)), (-14, 30, int(560 / q)), (30, 70, int(300 / q)), (70, 150, 260)])
        # empty=False: a light mesh, for the window of Blender
        s.ob = WV.sheet(us, ys) if empty else WV.sheet(np.r_[np.linspace(0, 4, 8), np.linspace(4.2, 23, 190), np.linspace(23.1, 25, 34)], np.r_[np.linspace(-42, 70, 190), np.linspace(71.5, 150, 40)]); s.curves = WV.control_points(); s.tree = WV.build(W, s.curves, s.si, s.sf, s.tile, fl, s.plan.box, water.material(p['water']), sun); s.mod = s.tree.modifier(s.ob, Height=W['height'], Position=W['position'], Wave=W['amount'], Foam=W['foam'], Chop=W['chop'])
        if empty: s.spray = spray.Spray(p['spray'], p['water'], .12 * q); print('drops', s.spray.update(s.ob, 0., p['spray']['rocks']), flush=True)
        li = bpy.data.lights.new('Sun', 'SUN'); li.energy = L['sun']; li.color = L['sun_color']; li.angle = math.radians(L['sun_size']); o = bpy.data.objects.new('Sun', li); from mathutils import Vector; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(sun.tolist()).to_track_quat('Z', 'Y'); bpy.context.scene.collection.objects.link(o); s.lamp = o; s.skynode, s.clouds, s.back = sky.world(p, sun, look)
        cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); bpy.context.scene.collection.objects.link(cam); bpy.context.scene.camera = cam; cam.data.clip_end = 6000; C = p['camera']; look_at(cam, C['at'], C['look'], C['fov']); s.cam = cam
        if C['fstop']: cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = C['fstop']; cam.data.dof.focus_distance = C['focus']
        print('scene', round(time.time() - t0, 1), flush=True)
    def daylight(s, e):
        """moves the sun to a height of e degrees: sun lamp, sky, clouds and haze follow"""
        L, H = s.p['light'], s.p['haze']; E = [d[0] for d in DAWN]; mix = lambda k, last=None: np.array([np.interp(e, E, [(d[k] or last)[i] for d in DAWN]) for i in range(3)]); from mathutils import Vector
        s.lamp.rotation_quaternion = Vector(direction(L['sun_azimuth'], max(e, .5)).tolist()).to_track_quat('Z', 'Y'); s.lamp.data.energy = L['sun'] * float(np.interp(e, E, [d[1] for d in DAWN])); s.lamp.data.color = mix(2, L['sun_color']); s.skynode.sun_elevation = math.radians(e)
        if s.clouds: s.clouds.inputs[7].default_value = (*mix(3), 1)
        s.back.inputs[1].default_value = float(np.interp(e, [-6, -2, 2, 6], [2.6, 2.1, 1.25, 1.]))
        for n in Shader.fog_mix: n.inputs[6].default_value = (*(np.array(H['col']) * mix(4)), 1); n.inputs[7].default_value = (*(np.array(H['glow']) * mix(4)), 1)
    def images(s, t): D, J = s.sea.at(t); s.si = WV.image('sea displacement', D.transpose(1, 0, 2)); s.sf = WV.image('sea folds', np.repeat(J.T[..., None], 3, 2))
def settings(w, spp, expo=0., h=None):
    s = bpy.context.scene; r = s.render; c = s.cycles; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, h or w * 16 // 9; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 4; c.transparent_max_bounces = 24; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 20; r.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - High Contrast'; s.view_settings.exposure = expo; r.image_settings.file_format = 'PNG'
    pr = bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
    for k in {'darwin': ['METAL'], 'win32': ['OPTIX', 'CUDA']}.get(sys.platform, []) if pr else []:
        try: pr.compute_device_type = k; pr.refresh_devices(); [setattr(d, 'use', d.type == k) for d in pr.devices]
        except Exception as e: print('GPU', k, e, flush=True); continue
        if any(d.use for d in pr.devices): c.device = 'GPU'; print('GPU', k, flush=True); break
    return s
if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; p = params(A[0]); w, spp, q = (int(A[2]) if len(A) > 2 else 270), (int(A[3]) if len(A) > 3 else 6), (float(A[4]) if len(A) > 4 else 2.)
    for kv in A[5:]:
        k, v = kv.split('='); d = p; ks = k.split('.'); [d := d[x] for x in ks[:-1]]; d[ks[-1]] = json.loads(v)
    S = Scene(p, q, A[0]); sc = settings(w, spp, p['light']['exposure']); sc.render.filepath = os.path.abspath(A[1]); t = time.time(); bpy.ops.render.render(write_still=True); print('render', round(time.time() - t, 1), flush=True)
