"""Le ciel : atmosphère de Blender cuite une fois, puis nuages en volume, cirrus, étoiles et lune calculés par-dessus.
sky(nom) fabrique deux choses : le panorama qui éclaire la scène (cache/ciel-*.npy) et le fond vu par la caméra (cache/fond-*.npy)."""
import math, os, sys
import numpy as np
from numba import njit, prange
import plan as P
from sim import tile, noise_tile
F4 = np.float32; HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, 'cache'); os.makedirs(CACHE, exist_ok=True)
# hauteur et azimut du soleil (0 = devant nous, positif = à droite), nuages (couverture, échelle), lumière du soleil au sol
SKIES = {
    'jour': dict(el=48, az=128, cover=.50, seed=1, sun=(1., .95, .86), e=4.2, k=.105, cir=.25),
    'apresmidi': dict(el=30, az=112, cover=.47, seed=2, sun=(1., .90, .74), e=4.4, k=.115, cir=.35),
    'or': dict(el=13, az=74, cover=.42, seed=3, sun=(1., .70, .40), e=4.6, k=.15, cir=.6),
    'couchant': dict(el=2.7, az=30, cover=.385, seed=52, sun=(1., .42, .17), e=4.0, k=.22, cir=1.0),
    'soir': dict(el=1.0, az=22, cover=.385, seed=21, sun=(1., .30, .12), e=2.0, k=.36, cir=1.4),
    'nuit': dict(el=-5.0, az=12, cover=.29, seed=8, sun=(1., .4, .3), e=0.0, k=2.6, cir=.5, stars=1.3),
    'finale': dict(el=-3.0, az=-14, cover=.32, seed=64, sun=(1., .4, .3), e=0.0, k=1.9, cir=1.3, stars=.9),
}


def bake():
    """l'atmosphère seule, par Blender (diffusion multiple), en panorama 1024×512"""
    import bpy
    for nm, q in SKIES.items():
        f = f'{CACHE}/atmo-{nm}.npy'
        if os.path.exists(f): continue
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear()
        s = t.nodes.new('ShaderNodeTexSky'); ty = [e.identifier for e in s.bl_rna.properties['sky_type'].enum_items]; s.sky_type = 'MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in ty else ty[0]; s.sun_disc = False
        s.sun_elevation = math.radians(q['el']); s.sun_rotation = math.radians(q['az']); s.altitude = 900; s.air_density = 1.0; 
        for a, v in (('dust_density', 1.6), ('aerosol_density', 1.6), ('ozone_density', 1.6)):
            if hasattr(s, a): setattr(s, a, v)
        b = t.nodes.new('ShaderNodeBackground'); o = t.nodes.new('ShaderNodeOutputWorld'); t.links.new(s.outputs[0], b.inputs[0]); t.links.new(b.outputs[0], o.inputs[0])
        c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, 0); c.type = 'PANO'
        try: c.panorama_type = 'EQUIRECTANGULAR'
        except Exception: c.cycles.panorama_type = 'EQUIRECTANGULAR'
        sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 1024, 512; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'Raw'
        sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.filepath = f'{CACHE}/tmp.exr'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f'{CACHE}/tmp.exr'); im.colorspace_settings.name = 'Non-Color'; a = np.empty(1024 * 512 * 4, F4); im.pixels.foreach_get(a); np.save(f, a.reshape(512, 1024, 4)[::-1, :, :3] * q['k']); print(nm, a.reshape(512, 1024, 4)[300, 512, :3] * q['k'], a.reshape(512, 1024, 4)[480, 512, :3] * q['k'])


@njit(fastmath=True, inline='always')
def dens(N, x, y, z, cover, h0, h1):
    h = (z - h0) / (h1 - h0)
    if h <= 0 or h >= 1: return 0.0
    s = 1 / 2300.
    c = tile(N, x * s * 6 + 3, y * s * 6, z * s * 5, 0) * .55 + tile(N, x * s * 1.7, y * s * 1.7 + 9, 5.3, 1) * .62
    b = (c * .30 + cover) - (.50 + .42 * h * h) + .10 * min(h * 6, 1.0) - (1 - min(h * 9, 1.0)) * .35
    if b < -.18: return 0.0
    b += .085 * tile(N, x * s * 22, y * s * 22, z * s * 22, 2) + .048 * tile(N, x * s * 61, y * s * 61, z * s * 61, 0) + .026 * tile(N, x * s * 160, y * s * 160, z * s * 160, 1)
    return min(max(b, 0.0) * 5.5, 1.0)


@njit(parallel=True, fastmath=True)
def clouds(D, base, N, cover, L, csun, amb, out, ox, oy, h0, h1, ns, g):
    H, W, _ = D.shape
    for j in prange(H):
        for i in range(W):
            dx, dy, dz = D[j, i, 0], D[j, i, 1], D[j, i, 2]; r = base[j, i, 0]; gg = base[j, i, 1]; b = base[j, i, 2]
            if dz > .012:
                t0 = h0 / dz; t1 = min(h1 / dz, t0 + 9000.); st = (t1 - t0) / ns; tr = 1.0; ar = 0.0; ag = 0.0; ab = 0.0; mu = dx * L[0] + dy * L[1] + dz * L[2]
                ph = .55 * (1 - g * g) / (1 + g * g - 2 * g * mu) ** 1.5 + .45 * (1 - .06) / (1 + .06 + .5 * mu) ** 1.5; jt = .5 + .5 * (((i * 73 + j * 151) % 97) / 97. - .5) * (1 if ns < 100 else .5); t = t0 + st * jt
                for k in range(ns):
                    x = dx * t + ox; y = dy * t + oy; z = dz * t; d = dens(N, x, y, z, cover, h0, h1)
                    if d > 0.002:
                        su = 0.0; q = 45.0
                        for m in range(7): su += dens(N, x + L[0] * q, y + L[1] * q, z + L[2] * q, cover, h0, h1) * q * .55; q *= 1.55
                        su *= .022; a = 1 - math.exp(-d * st * .016); e = ph * math.exp(-su) + .34 * math.exp(-su * .28) + .13 * math.exp(-su * .08); hh = (z - h0) / (h1 - h0); am = .55 + .55 * hh; w = tr * a
                        ar += w * (csun[0] * e + amb[0] * am); ag += w * (csun[1] * e + amb[1] * am); ab += w * (csun[2] * e + amb[2] * am); tr *= 1 - a
                        if tr < .01: tr = 0.0; break
                    t += st
                f = math.exp(-t0 / 26000.) * min(max((dz - .012) / .05, 0.0), 1.0)   # les nuages lointains se fondent dans l'air
                r = r * (1 - f) + f * (ar + tr * r); gg = gg * (1 - f) + f * (ag + tr * gg); b = b * (1 - f) + f * (ab + tr * b)
            out[j, i, 0] = r; out[j, i, 1] = gg; out[j, i, 2] = b


def sample(E, D):
    h, w = E.shape[:2]; u = (.5 + np.arctan2(D[..., 0], D[..., 1]) / (2 * math.pi)) * w - .5; v = (.5 - np.arcsin(np.clip(D[..., 2], -1, 1)) / math.pi) * h - .5
    i = np.floor(u).astype(int); j = np.clip(np.floor(v).astype(int), 0, h - 2); f = (u - i)[..., None].astype(F4); g = np.clip(v - j, 0, 1)[..., None].astype(F4); a, b = i % w, (i + 1) % w
    return (E[j, a] * (1 - f) + E[j, b] * f) * (1 - g) + (E[j + 1, a] * (1 - f) + E[j + 1, b] * f) * g


def make(nm, D, ns=70):
    q = SKIES[nm]; E = np.load(f'{CACHE}/atmo-{nm}.npy').astype(F4) * (np.array([.95, 1.12, .74], F4) if q['e'] == 0 else F4(1)); base = sample(E, D); el, az = math.radians(max(q['el'], 1.0)), math.radians(q['az']); L = np.array([math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)])
    N = noise_tile(); z = np.maximum(D[..., 2], 1e-3)
    if q.get('stars'):
        r = np.random.default_rng(3); n = 5200; a = r.uniform(-math.pi, math.pi, n); s = r.uniform(.02, 1, n); mag = q['stars'] * .9 * r.random(n) ** 7 + .035; S = np.zeros(D.shape[:2] + (3,), F4)
        dv = np.stack([np.sin(a) * np.sqrt(1 - s * s), np.cos(a) * np.sqrt(1 - s * s), s], 1); tint = np.stack([1 + .25 * r.normal(0, 1, n), np.ones(n), 1 + .3 * r.normal(0, 1, n)], 1).clip(.5, 1.6)
        if D.shape[1] == P.W:                 # seulement dans le fond vu par la caméra
            c = P.CAMF if nm == 'finale' else P.CAM; k = dv[:, 1] > .1; x = c['cx'] + dv[k, 0] / dv[k, 1] * c['f']; y = c['cy'] - dv[k, 2] / dv[k, 1] * c['f']
            for X, Y, m, t in zip(x, y, mag[k], tint[k]):
                i, j = int(X), int(Y)
                if 2 < i < P.W - 3 and 2 < j < P.H - 3: yy, xx = np.mgrid[j - 2:j + 3, i - 2:i + 3]; S[j - 2:j + 3, i - 2:i + 3] += (m * np.exp(-((xx + .5 - X) ** 2 + (yy + .5 - Y) ** 2) / (.55 + .9 * m)))[..., None] * t
        base = base + S * np.clip(z[..., None] * 6 - .4, 0, 1)
    sunc = np.array(q['sun'], float) * (q['e'] if q['e'] else 1) * .62; hor = E[205:250].mean((0, 1)); toward = sample(E, L[None, None] * np.array([1, 1, 0]) + np.array([0, 0, .05]))[0, 0]
    if q['e'] == 0: sunc = np.array([1.35, .62, .55]) * toward.mean() * 1.6                                              # soleil couché : les nuages prennent la couleur de l'horizon
    zen = E[:150].mean((0, 1)); amb = zen * .75 + hor * .35
    # cirrus : une couche fine, étirée par le vent
    X, Y = D[..., 0] / z * 7.5, D[..., 1] / z * 7.5; from decor_geo import fb
    k = D[..., 2] > .02; c = np.zeros(z.shape, F4); c[k] = np.clip(fb(X[k] * .20 + q['seed'], Y[k] * .55, 2., 6, .58) * .9 + .15 * fb(X[k] * .06, Y[k] * .06, 5., 2) - .10, 0, 1.2) * np.clip((z[k] - .02) / .10, 0, 1); a = (1 - np.exp(-c * q['cir'] * 1.1))[..., None]
    base = base * (1 - a * .75) + a * (sunc * .62 + amb * .6); out = np.empty(base.shape, F4)
    clouds(D.astype(F4), base.astype(F4), N, q['cover'], L, sunc, amb, out, q['seed'] * 2310., q['seed'] * 1170., 1400., 2700., ns, .62)
    return out


def dirs_cam(c):
    x = (np.arange(P.W) + .5 - c['cx']) / c['f']; y = (c['cy'] - np.arange(P.H) - .5) / c['f']; X, Y = np.meshgrid(x, y); D = np.stack([X, np.ones_like(X), Y], -1); return (D / np.linalg.norm(D, axis=-1, keepdims=True)).astype(F4)
def dirs_pano(w=1536):
    h = w // 2; u = ((np.arange(w) + .5) / w - .5) * 2 * math.pi; v = (.5 - (np.arange(h) + .5) / h) * math.pi; U, V = np.meshgrid(u, v); return np.stack([np.sin(U) * np.cos(V), np.cos(U) * np.cos(V), np.sin(V)], -1).astype(F4)


if __name__ == '__main__':
    bake(); import volume as V, cv2
    net = 'net' in sys.argv; want = [a for a in sys.argv[1:] if a != 'net'] or list(SKIES); t = []     # net : seulement les fonds vus par la caméra, quatre fois plus fins
    for nm in want:
        c = P.CAMF if nm == 'finale' else P.CAM; f = make(nm, dirs_cam(c), 300 if net else 70); np.save(f'{CACHE}/fond-{nm}.npy', f.astype(np.float16)); e = np.zeros((400, 1, 3)) if net else make(nm, dirs_pano(), 40); net or np.save(f'{CACHE}/ciel-{nm}.npy', e.astype(np.float16)); t.append(cv2.resize((V.film(f) * 255).astype('u1'), (270, 480), interpolation=cv2.INTER_AREA)); print(nm, 'zénith', e[60].mean(0), 'horizon', e[370].mean(0), flush=True)
    cv2.imwrite('/tmp/look/sky.jpg', np.hstack(t)[..., ::-1], [1, 90])
