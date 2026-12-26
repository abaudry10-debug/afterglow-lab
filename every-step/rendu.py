# Calcule les images d'une version : blender -b --factory-startup -P rendu.py -- v=14 de=420 a=460 pas=1 l=1080 spp=96 dir=r
# Reprend là où il s'était arrêté : une image déjà présente n'est pas refaite. Images en .exr (lumière brute), développées ensuite par developpe.py.
import bpy, sys, os, time, math, numpy as np
from mathutils import Vector
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI); K = dict(x.split('=') for x in sys.argv[sys.argv.index('--') + 1:]); v = int(K['v']); W = int(K.get('l', 1080)); H = round(W * 16 / 9); spp = int(K.get('spp', 96)); W, H, spp = (270, 480, 1) if v == 5 else (W, H, spp); dos = f"{ICI}/sortie/{K.get('dir', 'r')}"; os.makedirs(dos, exist_ok=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import rex, marche as MA, plan as PL, peau, monde, effets, simple; from noeuds import Mat
if 'i' in K: IM = [int(x) for x in K['i'].split(',')]
else: IM = [i for i in range(int(K.get('de', 0)), int(K.get('a', 839)) + 1, int(K.get('pas', 1))) if v in PL.need(i) and i / PL.FPS < PL.BLACK]
IM = [i for i in IM if not os.path.exists(f'{dos}/{v:02d}_{i:04d}.exr') or 'refaire' in K]
if not IM: print('rien à faire', v); sys.exit()
T0 = time.time(); sc = bpy.context.scene; r = sc.render; c = sc.cycles; r.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
c.device = 'GPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .015; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.max_bounces = 7; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 5; c.transparent_max_bounces = 12; c.volume_bounces = 0; c.sample_clamp_indirect = 6; c.sample_clamp_direct = 60; c.caustics_reflective = c.caustics_refractive = False; r.use_persistent_data = True
if v == 5: c.pixel_filter_type = 'BOX'; c.filter_width = .01; c.use_denoising = False
r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; f = r.image_settings; f.file_format = 'OPEN_EXR'; f.color_depth = '16'; f.color_mode = 'RGB'; f.exr_codec = 'ZIP'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.sensor_fit = 'VERTICAL'; cam.data.clip_start = .03; cam.data.clip_end = 600
r.use_motion_blur = v >= 10 and 'net' not in K; r.motion_blur_shutter = .42; r.motion_blur_position = 'CENTER'
hum = {16: .35, 17: .8, 18: 1., 19: 1., 20: 1.}.get(v, 0.); mats = [peau.dents(), peau.griffes(), peau.oeil(), peau.langue(), peau.crete()]; pluie = eclats = plumes = sol = herbes = None; lum = {}
# ── la lumière ──
def soleil(dirv, col, f, ang=.009): d = Vector(dirv).normalized(); o = bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN')); o.data.energy = f; o.data.color = col; o.data.angle = ang; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(o); return o
def ciel(fz, fh, fs, sun=None, sc_=(1, .6, .3), sg=0., nu=0., nc=(1, 1, 1), nk=(.4, .45, .5), seed=0.):
    """dégradé du zénith à l'horizon, halo du soleil, nuages"""
    m = Mat('ciel', True); d = m.coord('Generated'); x, y, z = m.xyz(d); h = m.sat(z); c = m.mix(m.math('POWER', h, .42), fh, fz)
    if sun is not None: s = Vector(sun).normalized(); a = m.max(m.vm('DOT_PRODUCT', d, tuple(s)), 0.); c = m.mix(1., c, m.mix(1., (0, 0, 0), m.vm('SCALE', sc_, sc=m.math('POWER', a, 7.) * sg * .35 + m.math('POWER', a, 90.) * sg)), 'ADD')
    if nu:
        q = m.vm('DIVIDE', d, m.vec(z + .16, z + .16, z + .16)); q = m.vm('MULTIPLY', q, (1, 1, 0)); n = m.noise(q, 1.05, 8, .56, .35, w=seed); n2 = m.noise(m.vm('ADD', q, tuple(Vector(sun or (0, 0, 1)).normalized() * .10)), 1.05, 5, .56, .35, w=seed); k = m.ss(.62 - nu * .32, .82 - nu * .30, n); li = m.sat((n - n2) * 5. + .55); c = m.mix(k * m.ss(-.02, .14, z), c, m.mix(li, nk, nc))
    b = m.n('Background'); m.set(b.inputs[0], c); m.set(b.inputs[1], fs); m.t.links.new(b.outputs[0], m.out.inputs[0]); sc.world = m.d; return b
def brume(dens, col=(1, 1, 1), g=.55, haut=16., x=(-70, 90), y=(-50, 70)):
    m = Mat('brume'); s = m.n('VolumeScatter'); m.set(s.inputs['Color'], col); m.set(s.inputs['Density'], dens); m.set(s.inputs['Anisotropy'], g); m.t.links.new(s.outputs[0], m.out.inputs[1]); b = rex.maillage('brume', np.array([(X, Y, Z) for X in x for Y in y for Z in (-.6, haut)], float), np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])); b.data.materials.append(m.d); return b
def aire(p, cible, col, w, taille): o = bpy.data.objects.new('aire', bpy.data.lights.new('aire', 'AREA')); o.data.energy = w; o.data.color = col; o.data.size = taille; o.location = p; o.rotation_euler = (Vector(p) - Vector(cible)).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(o); return o
def contre(dirv, col, f, ang=.05):
    """projecteur de cinéma réservé au dinosaure : lui seul le reçoit, et le décor ne lui fait pas d'ombre"""
    o = soleil(dirv, col, f, ang); k = bpy.data.collections.get('dino')
    if not k: k = bpy.data.collections.new('dino'); [k.objects.link(x) for x in (ob, ac)]
    o.light_linking.receiver_collection = k; o.data.use_shadow = False; return o
XF = MA.X(30); DOSSIER = None
if v <= 9: ob, ac, arm, sol = simple.monter(v, mats, soleil, ciel)
else:
    if v < 14: S = (-.18, -.74, .70); soleil(S, (1, .92, .80), 5.0); ciel((.10, .24, .56), (.55, .70, .86), 1.0, S, (1, .9, .7), .5, .55, (1.0, 1.0, 1.0), (.42, .47, .55), 3.)
    elif v == 14: S = (-.80, .52, .20); soleil(S, (1, .50, .20), 7.5, .012); ciel((.10, .13, .30), (.95, .42, .17), .85, S, (1, .55, .2), 5., .60, (1.5, .55, .26), (.20, .13, .20), 5.); brume(.0055, (1, .86, .72), .62); soleil((.45, -.80, .55), (.80, .80, 1.), .95, 1.2)
    elif v == 15: S = (-.72, .56, .42); soleil(S, (1, .66, .36), 11., .010); ciel((.12, .16, .30), (.80, .50, .28), .55, S, (1, .6, .3), 3., .5, (1.2, .62, .36), (.2, .16, .2), 5.); brume(.0070, (1, .92, .82), .60, 24.); soleil((.45, -.80, .55), (.95, .86, .80), .95, 1.2)
    else:
        S = (-.55, .68, .60); lune = {16: 3.2, 17: 2.2, 18: 2.6, 19: 2.0, 20: 1.9}[v]; lum['lune'] = soleil(S, (.50, .68, 1.), lune, .03); lum['ciel'] = ciel((.010, .018, .040), (.045, .070, .115), .55, S, (.55, .72, 1.), .7, .9, (.09, .12, .18), (.012, .017, .030), 9.); lum['c0'] = .55; brume({16: .0085}.get(v, .0060), (.86, .93, 1.), .55, 24.)
        lum['cle'] = aire((XF - 1, -11, 7.5), (XF + 2, 0, 3.0), (.55, .72, 1.), 0, 5.) if v == 20 else None
    if v == 14 or v == 15: pass
    if v >= 19:
        me = Mat('eclair'); em = me.n('Emission'); em.inputs[0].default_value = (.70, .82, 1, 1); me.t.links.new(em.outputs[0], me.out.inputs[0]); lum['em'] = em; lum['bolts'] = [(effets.eclair(5, (XF - 62, 44, 60), (XF - 54, 38, 9), me.d, .16), (18.5, 19.0)), (effets.eclair(8, (XF - 44, 44, 60), (XF - 38, 38, 9), me.d, .13), (18.98, 19.4)), (effets.eclair(11, (XF - 60, 40, 60), (XF - 52, 30, 12), me.d, .13), (PL.ROAR, PL.FL2)), (effets.eclair(14, (XF - 52, 44, 60), (XF - 62, 40, 12), me.d, .13), (PL.FL2, 24.2)), (effets.eclair(17, (XF - 66, 30, 60), (XF - 58, 26, 12), me.d, .14), (PL.FL3, 27.))]
        lum['fl'] = soleil((-.80, .30, .55), (.72, .84, 1.), 0, .02); lum['fl2'] = soleil((.35, -.80, .60), (.66, .80, 1.), 0, .05)
    if v >= 17: pluie = effets.Pluie(24000 if v < 20 else 17000)
    sol, herbes = monde.jungle(hum, v >= 15, v >= 11, v >= 11, None if v < 11 else -.060 if v < 17 else -.030, pluie.img if pluie else None)
    if v >= 11: eclats = effets.Eclats(420 if v < 17 else 520, v >= 17)
    ob, ac, arm = rex.charger('rex', ([peau.peau('peau', hum, {10: 0., 11: .45}.get(v, .55))], mats)); arm.location.z = -.03 if v < 11 else -.075
    if v == 14: contre((-.66, .60, .42), (1, .42, .13), 9.); contre((.30, -.85, .45), (.85, .85, 1.), .45, .8)
    if v == 15: contre((-.55, .60, .70), (1, .66, .33), 5.); contre((.35, -.85, .45), (1, .90, .80), .7, .8)
    if v >= 16: lum['contre'] = contre((-.50, .72, .62), (.56, .74, 1.), {16: 2.2}.get(v, 1.9)); lum['contre'].data.use_shadow = v == 20; lum['face'] = contre((.40, -.85, .50), (.50, .68, 1.), {16: .42, 17: .42, 18: .50, 19: .45, 20: .45}[v], .7)
    if v == 12: plumes = effets.Plumes()
    if pluie: pluie.dosse(ob)
# ── l'animation, autour des images demandées ──
R0 = sorted({j for i in IM for j in (i - 1, i, i + 1)}); up = MA.upright(v); Ms = np.array([MA.pose(j / PL.FPS, up) for j in R0]); rex.animer(arm, MA.ALL, np.zeros((len(MA.ALL), 3)), np.array(R0) + 10., Ms); idx = {j: k for k, j in enumerate(R0)}
act = bpy.data.actions.new('cam'); cam.animation_data_create(); cam.animation_data.action = act; cam.rotation_mode = 'QUATERNION'; L = []; q0 = None
for j in R0:
    P, T, fv = MA.cam(j / PL.FPS); q = (Vector(T) - Vector(P)).to_track_quat('-Z', 'Y'); q = -q if q0 is not None and q0.dot(q) < 0 else q; q0 = q; L.append([*P, *q, fv])
L = np.array(L); rex.cles(cam, 'location', 3, np.array(R0) + 10., L[:, :3], act); rex.cles(cam, 'rotation_quaternion', 4, np.array(R0) + 10., L[:, 3:7], act)
print(f'v{v} : {len(IM)} images, prêt en {time.time() - T0:.1f} s', flush=True); T1 = time.time()
for n, i in enumerate(IM):
    t = i / PL.FPS; M = Ms[idx[i]]; sc.frame_set(i + 10); cam.data.angle_y = L[idx[i], 7]; c.seed = i * 7 + v
    if v >= 14: P, Tg, _ = MA.cam(t); hd = MA.ap(M[MA.IX['head']], MA.HO); cam.data.dof.use_dof = True; cam.data.dof.focus_distance = max(.6, float(np.linalg.norm(hd - P)) - 1.0); cam.data.dof.aperture_fstop = 1.6 if v < 20 else 1.2
    if hasattr(sol, 'pas'): sol.pas(t)
    if eclats: eclats.maj(t)
    if pluie: pluie.maj(t, M + (np.array([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, arm.location.z], [0, 0, 0, 0]])[None]))
    if plumes: plumes.maj(t, M); plumes.o.location.z = arm.location.z
    if v <= 9: simple.maj(v, t)
    if v >= 19:
        e = effets.eclat(t); noir = PL.lerp(1, .42, PL.sm((t - PL.DARK) / .3)) if v == 20 else 1; lum['fl'].data.energy = 7.5 * e; lum['fl2'].data.energy = 1.1 * e; lum['ciel'].inputs[1].default_value = lum['c0'] * noir + 3.6 * e; lum['contre'].data.energy = 2.2 * noir + 5 * e; lum['face'].data.energy = .45 * noir; lum['lune'].data.energy = lune * noir * (1 + .9 * PL.sm((t - 20.4) / 1.2)); lum['em'].inputs[1].default_value = 40 * min(1.2, e); pluie.em.inputs[1].default_value = .10 * noir + .34 * e
        for o, (a, b) in lum['bolts']: o.hide_render = not (a - 1e-4 <= t < min(b, a + .5) and e > .12)
        if v == 20: lum['cle'].data.energy = 420 * PL.sm((t - 20.7) / 1.4) + 900 * PL.sm((t - PL.ROAR) / .15)
    r.filepath = f'{dos}/{v:02d}_{i:04d}.exr'; bpy.ops.render.render(write_still=True)
    if n < 2 or n % 10 == 0: print(f'v{v} image {i} ({n + 1}/{len(IM)}) {(time.time() - T1) / (n + 1):.2f} s par image', flush=True)
print(f'FIN v{v} : {len(IM)} images en {(time.time() - T1) / 60:.1f} min', flush=True)
