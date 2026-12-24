# Le vol : un seul mouvement (KEYS), parcouru deux fois : `finale` (de l'île entière au canal) puis `hook` (du canal au sommet de la flèche).
# La dernière image de `finale` et la première de `hook` ont la même caméra et la même île nue : la fin de la vidéo entre dans son début.
# Images exactes du clip : flight.py hook@clip|finale@clip SORTIE [% taille] [échantillons] [pas] [décalage]
# Rendu : flight.py hook|reveal|finale|wave|scale|fly|assemble SORTIE T0 T1 IPS [% taille] [échantillons] [pas] [décalage]      (blender -b -P flight.py -- …  ou  python3 flight.py …) ; reprend où il s'est arrêté
import math, sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, world
from mathutils import Vector, Matrix
KEYS = [ # T, œil, visée, focale, inclinaison°
    (20.0, (15.5, -37, 12.5), (0, 2, 3.0), 25, 0),
    (21.6, (10.5, -28, 5.0), (0, 0, 2.0), 25, -2),
    (23.0, (5.4, -20.5, -4.6), (0, -4, -.4), 23, -5),
    (24.2, (1.5, -17.4, -3.8), (0, -7, .4), 21, -4),
    (25.2, (.15, -14.4, .9), (0, -2.0, 3.0), 20, 0),
    (26.0, (0, -11.6, 1.75), (0, 0, 3.5), 20, 0),
    (27.0, (0, -8.1, .70), (0, 0, 3.9), 20, 0),
    (28.0, (.25, -4.9, .95), (0, .3, 5.2), 20, 3),
    (28.7, (1.62, -2.05, 3.1), (-.15, .6, 7.4), 20, 9),
    (29.4, (2.65, -.75, 7.0), (-1.6, 6, 8.8), 20, 6),
    (30.2, (2.7, -.3, 10.2), (-6.0, 26, 10.6), 20, 0)]
def herm(T, f):
    K = KEYS; T = max(K[0][0], min(K[-1][0], T)); i = max(q for q in range(len(K) - 1) if T >= K[q][0]); a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = (T - a[0]) / h
    m = lambda q: (f(K[min(len(K) - 1, q + 1)]) - f(K[max(0, q - 1)])) / (K[min(len(K) - 1, q + 1)][0] - K[max(0, q - 1)][0])
    return (2*u**3 - 3*u*u + 1) * f(a) + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * f(b) + (u**3 - u*u) * h * m(i + 1)
DODGE = (27.75, 28.36, 29.15, (-.75, .10))   # entre ces instants, l'œil s'écarte vers l'axe du canal : sans cela il traverse une tour
def cam(T):
    if T < 10: T += 27
    a, m, b, d = DODGE; u = sm((T - a) / (m - a) if T < m else (b - T) / (b - m))
    return [herm(T, lambda k, j=j: k[1][j]) + (d[j] * u if j < 2 else 0) for j in range(3)], [herm(T, lambda k, j=j: k[2][j]) for j in range(3)], herm(T, lambda k: k[3]), math.radians(herm(T, lambda k: k[4]))
# deux navettes accompagnent le vol : (T, position)
SHIPS = [[(25.0, (-1.8, -17, 2.4)), (26.0, (-.52, -9.9, 1.80)), (27.0, (-.30, -6.5, 1.02)), (27.8, (-.34, -3.9, 1.75)), (28.5, (-1.75, -2.2, 3.7)), (29.3, (-2.6, 1.2, 6.9)), (30.4, (-1.2, 6.5, 10.4))],
         [(26.0, (.62, -14.5, 2.5)), (26.9, (.38, -7.3, 1.2)), (27.6, (.30, -4.0, 1.5)), (28.2, (1.75, -2.0, 4.4)), (28.8, (2.7, .4, 7.4)), (29.6, (1.0, 5.6, 10.0)), (30.6, (-3, 14, 12))],
         [(19.5, (26, -31, 7.5)), (21.0, (13.5, -29.6, 8.2)), (22.5, (2.0, -24, 6.6)), (24.0, (-9, -15, 4.5))]]
def path(K, T):
    T = max(K[0][0], min(K[-1][0], T)); i = max(q for q in range(len(K) - 1) if T >= K[q][0]); a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = (T - a[0]) / h; o = []
    for j in range(3):
        m = lambda q: (K[min(len(K) - 1, q + 1)][1][j] - K[max(0, q - 1)][1][j]) / (K[min(len(K) - 1, q + 1)][0] - K[max(0, q - 1)][0]); o.append((2*u**3 - 3*u*u + 1) * a[1][j] + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * b[1][j] + (u**3 - u*u) * h * m(i + 1))
    return Vector(o)
def ships(T):
    M = bpy.data.materials
    for k, K in enumerate(SHIPS):
        n = f'Shuttle {k + 1}'; o = bpy.data.objects.get(n)
        if not o: o = world.mesh_obj(n, lambda b: world.hull_pod(b, Matrix(), .13 if k < 2 else .30, 20), [M['Shuttle hull'], M['Neon'], M['Shuttle canopy']], bpy.context.scene.collection)
        t = T + 27 if 0 <= T < 10 else T; ok = K[0][0] <= t <= K[-1][0]; o.hide_render = not ok
        if ok: p = path(K, t); v = path(K, t + .05) - path(K, t - .05); w = path(K, t + .2) - path(K, t); o.location = p; e = v.to_track_quat('Y', 'Z').to_matrix(); side = v.cross(w); o.rotation_euler = (e @ Matrix.Rotation(max(-.9, min(.9, -side.z * 6 / max(.02, v.length * w.length) * .25)), 3, 'Y')).to_euler()
def grow(k):  # 0 : île nue ; 1 : ville debout (vrais réglages des nœuds et de la flèche)
    bpy.data.node_groups['City'].nodes['Grow'].inputs['Progress'].default_value = k; bpy.data.objects['Spire'].scale = (1, 1, max(.001, min(1, k * 1.25)))
sm = lambda x: (lambda q: q * q * (3 - 2 * q))(max(0., min(1., x)))
def ease(T, K):  # temps du clip -> temps du vol, vitesse continue
    k = [((t,), (v,)) for t, v in K]; return path([(t, (v, v, v)) for t, v in K], T).x
HOOK = [(0, 26.0), (.8, 26.10), (1.7, 26.42), (2.3, 27.0), (3.0, 28.15), (3.6, 29.1), (4.2, 29.75), (5.0, 30.2)]
WIDE = [(0, (1.7, -6.2, 10.6), (-.2, 0, 9.0)), (.9, (4.6, -13.5, 9.6), (0, 0, 7.2)), (1.9, (10.5, -29, 9.6), (0, 1, 4.2)), (3.0, (15.5, -41, 12.0), (0, 3, 3.4)), (3.6, (17.0, -45, 13.0), (0, 3, 3.2))]
JOIN = 1.0   # la révélation rejoint `finale` à cet instant : même position, même vitesse
def reveal(T):   # du sommet de la flèche au grand large, puis la caméra bascule et plonge vers l'île (T de 0 à 2)
    def at(d): return cam(ease(JOIN + d, END))
    e = at(0); v = [(at(.05)[i][j] - at(-.05)[i][j]) / .1 for i in (0, 1) for j in range(3)]
    K = [(0, (1.55, -5.4, 10.9), (-.25, .4, 9.3), 21), (.75, (4.6, -14.5, 10.3), (0, .2, 7.6), 21), (1.4, (10.0, -28.0, 9.0), (0, .4, 4.2), 23)]
    P = [(t, a) for t, a, b, c in K] + [(2.0, e[0])]; Q = [(t, b) for t, a, b, c in K] + [(2.0, e[1])]; L = [(t, (c,) * 3) for t, a, b, c in K] + [(2.0, (e[2],) * 3)]
    def hermv(K, vend):   # comme path(), mais la vitesse d'arrivée est imposée
        i = max(q for q in range(len(K) - 1) if T >= K[q][0] or q == 0); a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = max(0, min(1, (T - a[0]) / h)); o = []
        for j in range(3):
            m = lambda q: vend[j] if q == len(K) - 1 else 0 if q == 0 else (K[q + 1][1][j] - K[q - 1][1][j]) / (K[q + 1][0] - K[q - 1][0]); o.append((2*u**3 - 3*u*u + 1) * a[1][j] + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * b[1][j] + (u**3 - u*u) * h * m(i + 1))
        return o
    return hermv(P, v[:3]), hermv(Q, v[3:]), hermv(L, (0, 0, 0))[0], e[3] * sm((T - 1.2) / .8)
END = [(0, 20.7), (1.5, 21.75), (3.0, 23.1), (4.2, 24.35), (5.2, 25.3), (6.0, 25.75), (7.0, 26.0)]
def shot(name, T):
    if name == 'hook':   # accroche retenue (C enchaînée à A) : l'île est nue, la ville sort du sol, s'allume, puis la caméra remonte le canal et la flèche
        q = ease(T, HOOK); world.look(*cam(q)); grow(sm((T - .12) / 1.6)); world.set_power(1.15 * sm((T - .85) / 1.25)); world.set_time(T); ships(q if T > 1.5 else -99)
    if name == 'finale': # le vol final : de l'île entière à la flèche ; sa dernière image a la caméra de la première image de l'accroche, puis la ville se replie en .45 s
        q = ease(T, END); world.look(*cam(q)); k = sm((T - 6.62) / .38); grow(1 - k); world.set_power(1.15 * (1 - sm((T - 6.52) / .3))); world.set_time(T - 7); ships(q)
    if name == 'fly': world.look(*cam(T)); world.set_time(T); ships(T)
    if name == 'assemble':  # accroche C : la ville sort du sol puis s'allume (T de 0 à 3)
        world.look((.0, -11.6 + 1.1 * T, 1.9 - .1 * T), (0, 0, 3.3), 20); grow(sm(T / 1.9) * 1.0); world.set_power(1.15 * sm((T - 1.1) / 1.5)); world.set_time(T + 5); ships(-99)
    if name == 'reveal': world.look(*reveal(T)); world.set_time(T - 2.0 + JOIN - 7); ships(ease(JOIN + T - 2, END) if T > 1 else -99)
    if name == 'scale':  # accroche B : du sommet de la flèche au grand large (T de 0 à 3)
        world.look(path([(k[0], k[1]) for k in WIDE], T), path([(k[0], k[2]) for k in WIDE], T), 22); world.set_time(T); ships(-99)
    if name == 'wave':  # l'allumage, vu du ciel (T de 0 à 2,6)
        grow(1); a = math.radians(-72 - 8 * T); d = 27 - 3.0 * T; world.look((d * math.cos(a), d * math.sin(a), 10.6 - 1.1 * T), (0, 0, 3.0), 25); world.set_power(.05 + .27 * min(1, T / .45) + .22 * max(0, min(1, (T - .45) / 1.15)) + .58 * sm((T - 1.55) / .6)); world.set_time(T + 12); ships(-99)
def camera_at(name, T):
    if name == 'hook': return cam(ease(T, HOOK))
    if name == 'finale': return cam(ease(T, END))
    if name == 'fly': return cam(T)
    if name == 'reveal': return reveal(T)
    if name == 'scale': return path([(k[0], k[1]) for k in WIDE], T), path([(k[0], k[2]) for k in WIDE], T), 22
def blur(name, T, fps=30, shutter=.30):  # flou de mouvement de la caméra : trois clés autour de l'image
    c = bpy.data.objects['Camera']; sc = bpy.context.scene; sc.frame_set(1); c.animation_data_clear()
    if not camera_at(name, T): sc.render.use_motion_blur = False; return
    sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = shutter
    for k in (0, 2, 1):
        r = c.rotation_euler.copy(); world.look(*camera_at(name, T + (k - 1) / fps)); c.rotation_euler.make_compatible(r); c.keyframe_insert('location', frame=k); c.keyframe_insert('rotation_euler', frame=k)
    sc.frame_set(1)
def setup(pc, spp):
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; c.samples = spp; c.max_bounces = 4; c.transparent_max_bounces = 16; c.use_denoising = True; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 30; r.resolution_percentage = pc; r.use_persistent_data = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '8'
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for k in ('METAL', 'OPTIX', 'CUDA'):
            try: p.compute_device_type = k
            except TypeError: continue
            p.get_devices(); g = [d for d in p.devices if d.type == k]
            if g: [setattr(d, 'use', d.type == k) for d in p.devices]; c.device = 'GPU'; print('GPU', [d.name for d in g]); break
    except Exception as e: print('CPU', e)
if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; NAME = A.pop(0); out = os.path.abspath(A.pop(0)); os.makedirs(out, exist_ok=True)
    if NAME.endswith('@clip'):   # hook@clip ou finale@clip : exactement les images du clip, dans son rythme (timeline.py) ; temps.json garde l'instant de chaque image
        NAME = NAME[:-5]; import json, timeline; TS = timeline.clip_times(NAME); json.dump(TS, open(os.path.join(out, 'temps.json'), 'w')); I = list(range(len(TS))); rate = lambda k: 1 / max(1 / 60, (TS[min(k + 1, len(TS) - 1)] - TS[max(0, k - 1)]) / max(1, min(k + 1, len(TS) - 1) - max(0, k - 1)))
        pc, spp, step, off = [int(A[i]) if len(A) > i else d for i, d in enumerate((100, 28, 1, 0))]; I = I[off::step]
    else:
        T0, T1, fps = map(float, A[:3]); pc, spp, step, off = [int(A[i]) if len(A) > i else d for i, d in ((3, 25), (4, 12), (5, 1), (6, 0))]; I = range(off, round((T1 - T0) * fps), step); TS = {k: T0 + k / fps for k in I}; rate = lambda k: 30
    world.build(); setup(pc, spp)
    for k in I:
        p = os.path.join(out, f'{k:04d}.png')
        if os.path.exists(p): continue
        T = TS[k]; t = time.time(); shot(NAME, T); blur(NAME, T, rate(k)); bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); print(f'>> {k} {time.time() - t:.1f} s', flush=True)
