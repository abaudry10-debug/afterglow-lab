"""Rend le décor de chaque version dans Cycles : une image par lumière (ciel + soleil, puis trois lueurs d'explosion à hauteurs différentes).
Le montage dose ensuite chaque lumière selon le feu de la simulation. Usage :
    python plates.py fonds 9 1.0 64          décor de la version 9, pleine taille, 64 échantillons
    python plates.py fonds-avant 16 1.0 64   la dernière scène, avec le dépôt encore debout
    python plates.py perso 9 1.0 24          Pixel sur son bouton, image par image (petit cadre), et le baril
Fichiers : film/plates/v09-*.npy (demi-précision, lumière linéaire)"""
import math, os, sys, time
import numpy as np
import bpy
import scene as S, plan as P
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('PLATES', os.path.join(HERE, '..', 'film', 'every-boom', 'plates')); os.makedirs(OUT, exist_ok=True)
SKY = {6: None, 7: None, 8: None, 9: 'jour', 10: 'apresmidi', 11: 'apresmidi', 12: 'or', 13: 'couchant', 14: 'soir', 15: 'nuit', 16: 'finale'}
FIRE = [((.25, -.2, 1.1), 1.0), ((.25, 0, 3.4), 1.5), ((.25, .3, 6.5), 1.8)]          # position, rayon ; 1 000 W chacune, dosées au montage
FIREF = [((0, 0, 3.5), 3.2), ((0, 0, 10.), 4.6), ((0, 0, 19.), 5.5)]
CROP = (30, 780, 450, 1560)                    # le cadre de Pixel (pixels de l'image finale)
CROPB = (440, 1085, 710, 1330)                 # le cadre du baril posé


def setup(lv, k, spp, border=None, denoise=True):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = spp > 40; c.adaptive_threshold = .015; c.use_denoising = denoise and lv >= 7
    try: c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE' if border is None else 'FAST'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    except Exception: pass
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 2; c.transparent_max_bounces = 8; c.sample_clamp_indirect = 6; c.sample_clamp_direct = 0; c.caustics_reflective = False; c.caustics_refractive = False; c.use_light_tree = True
    r = sc.render; r.resolution_x, r.resolution_y = P.W, P.H; r.resolution_percentage = int(round(k * 100)); r.film_transparent = True; r.use_persistent_data = True; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', 4)); sc.view_settings.view_transform = 'Raw'
    r.use_border = bool(border); r.use_crop_to_border = bool(border)
    if border: r.border_min_x, r.border_max_x = border[0] / P.W, border[2] / P.W; r.border_min_y, r.border_max_y = 1 - border[3] / P.H, 1 - border[1] / P.H
    r.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(r.image_settings, 'media_type') else r.image_settings.media_type
    r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '32'; r.image_settings.exr_codec = 'NONE' if False else 'ZIP'
    if lv == 6: c.pixel_filter_type = 'BOX'; c.filter_width = .01; c.samples = 1; c.use_denoising = False
    vl = sc.view_layers[0]; vl.use_pass_position = True; vl.use_pass_z = False


def shoot(tag):
    import OpenEXR
    f = f'{OUT}/_{tag}_{os.getpid()}.exr'; bpy.context.scene.render.filepath = f; bpy.ops.render.render(write_still=True); ex = OpenEXR.File(f, separate_channels=True); ch = {}
    for p in ex.parts: ch.update({(p.name() + '/' + k if len(ex.parts) > 1 else k): v.pixels for k, v in p.channels.items()})
    def get(end):
        for k, v in ch.items():
            if k.endswith(end): return np.asarray(v)
        raise KeyError(end + ' ' + ' '.join(ch))
    rgba = np.dstack([get('Combined.' + c) for c in 'RGBA']); pos = np.dstack([get('Position.' + c) for c in 'XYZ']); os.remove(f); return rgba, pos


def lights(lv, fin=False):
    """renvoie une fonction qui n'allume qu'un groupe : 'ciel', 0, 1 ou 2"""
    import sky; q = SKY[lv]; sc = bpy.context.scene; su = None
    if lv in (7, 8): w = S.world_flat((.35, .62, 1.05), (.85, .95, 1.05), .85); K = sky.SKIES['jour']
    elif q: w = S.world_image(f'{HERE}/cache/ciel-{q}.npy'); K = sky.SKIES[q]
    else: w = S.world_flat((1, 1, 1), (1, 1, 1)); K = dict(e=0)
    if K['e']: el, az = math.radians(K['el']), math.radians(K['az']); su = S.sun((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)), K['e'], K['sun'], .06 if lv < 9 else .0093)
    black = bpy.data.worlds.new('noir'); black.use_nodes = True; black.node_tree.nodes.clear(); n = S.N(black.node_tree); n('OutputWorld', n('Background', (0, 0, 0), 0.))
    fl = [S.firelight(p, r) for p, r in (FIREF if fin else FIRE)]
    def on(g):
        sc.world = w if g == 'ciel' else black
        if su: su.hide_render = g != 'ciel'
        for i, o in enumerate(fl): o.hide_render = g != i and g != 'feu'
    return on


def save(f, a): np.save(f'{OUT}/{f}.npy', a.astype(np.float16))


if __name__ == '__main__':
    what, lv, k, spp = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); t0 = time.time(); fin = lv == 16; cam = P.CAMF if fin else P.CAM
    A = S.build(lv, cam, unlit=lv == 6, fin=fin, light=what.startswith('perso'), depot='avant' in what); on = lights(lv, fin); pre = f'v{lv:02d}' + ('a' if 'avant' in what else ''); print('scène', round(time.time() - t0, 1), flush=True)
    if what.startswith('fonds'):
        for o in ('barrel', 'glass'):
            if o in A: A[o].hide_render = True
        if 'dog' in A: [setattr(o, 'hide_render', True) for o in ([A['dog'].o] if hasattr(A['dog'], 'o') else [q[0] for q in A['dog'].q])]; A['dome'].hide_render = True
        setup(lv, k, spp)
        for g in (['ciel'] if lv == 6 else ['ciel', 0, 1, 2]):
            if os.environ.get('ONLY') and str(g) not in os.environ['ONLY'].split(','): continue
            t = time.time(); on(g); bpy.context.scene.cycles.samples = spp if g == 'ciel' else max(1, int(spp * .5)); im, pos = shoot(pre); save(f'{pre}-{g}', im)
            if g == 'ciel': np.save(f'{OUT}/{pre}-pos.npy', pos.astype(np.float32))
            print(pre, g, im.shape, round(time.time() - t, 1), 's', flush=True)

    def mv(t):                                # place Pixel et le bouton à l'instant t
        h = P.hop(t); A['dome'].matrix_world = S.Matrix(S.tr(*P.BTN[:2], -.10 * h['press']).tolist()); A['dog'].pose(h, (P.BTN[0], P.BTN[1], P.BTN_H - .03 - .10 * h['press'] * (h['air'] == 0)), yaw=.42)
    if what == 'perso-final':                 # la dernière scène, image par image : cadre serré autour de Pixel, reprise possible
        d = f'{OUT}/v16-chien'; os.makedirs(d, exist_ok=True); hid = [q[0] for q in A['dog'].q] + [A['dome'], A['glass']]; B_ = (0, 860, 860, P.H); r = f'{d}/fond.npz'; seen = lambda v: [setattr(o, 'hide_render', not v) for o in hid]
        if not os.path.exists(r):
            seen(False); setup(lv, k, spp * 2, B_); q = {}
            for g in ('ciel', 'feu'): on(g); q[g], pos = shoot(pre)
            np.savez(r, box=B_, pos=pos.astype(np.float32), **{g: a.astype(np.float16) for g, a in q.items()}); seen(True)
        ref = np.load(r)['pos']
        for f in (eval(f'({sys.argv[5]},)') if len(sys.argv) > 5 else range(P.HERO[0], P.HERO[1] + 1)):
            fn = f'{d}/{f:04d}.npz'
            if os.path.exists(fn): continue
            t = time.time(); D = P.dogf(f / P.FPS + 1e-4); A['dome'].matrix_world = S.Matrix(S.tr(*P.BTNF[:2], -.10 * D['h']['press']).tolist()); on_b = D['h']['air'] == 0 and D['z'] > .3; A['dog'].pose(D['h'], (D['x'], D['y'], D['z'] - .03 - .10 * D['h']['press'] * on_b), yaw=D['yaw'], walk=D['walk']); g = D['glass']; A['glass'].hide_render = g is None
            if g is not None: A['glass'].matrix_world = S.Matrix((A['dog'].head @ S.tr(0, 0, g * 1.6)).tolist())
            C = np.array([(D['x'] + a, D['y'] + b, c) for a in (-.62, .62) for b in (-.62, .62) for c in (-.02, 1.25 + D['z'] + D['h']['z'])] + [(P.BTNF[0] + a, P.BTNF[1] + b, c) for a in (-.62, .62) for b in (-.62, .62) for c in (0, .4)] * (f / P.FPS < 24)); d_ = np.maximum(C[:, 1] - cam['pos'][1], .5); X = cam['cx'] + (C[:, 0] - cam['pos'][0]) / d_ * cam['f']; Y = cam['cy'] - (C[:, 2] - cam['pos'][2]) / d_ * cam['f']; m = 26 + int(os.environ.get('MARGE', 0))
            if g is not None and g > .05: Y = np.append(Y, Y.min() - g * 1.4 * cam['f'] / 5)
            b = (max(B_[0], int(X.min()) - m), max(B_[1], int(Y.min()) - m), min(B_[2], int(X.max()) + m), min(B_[3], int(Y.max()) + m)); q = {}; setup(lv, k, spp, b)
            for g in ('ciel', 'feu'): on(g); q[g], ps = shoot(pre); q['pos'] = q.get('pos', ps)
            h, w = q['ciel'].shape[:2]; y0, x0 = b[1] - B_[1], b[0] - B_[0]; z = lambda a: a if k == 1 else a
            if k == 1: q['mask'] = np.linalg.norm(q['pos'] - ref[y0:y0 + h, x0:x0 + w], axis=-1) > .004
            del q['pos']; np.savez(fn + '.tmp.npz', box=b, **{g: a.astype(np.float16) if a.dtype != bool else a for g, a in q.items()}); os.replace(fn + '.tmp.npz', fn); print(f, b, round(time.time() - t, 1), 's', flush=True)
    if what == 'perso':                       # numérotés par rapport à l'explosion : -19..-1 le saut, 0..14 l'atterrissage, 15 immobile
        A['barrel'].hide_render = True; b = P.B[lv - 1]; T = [(f, b + f / 30 + 1e-4) for f in range(16)] + [(f - 19, P.B[lv] + (f - 19) / 30 + 1e-4) for f in range(19)]
        if lv == 15: T = T[:16]
        hid = [A['dog'].o] if hasattr(A['dog'], 'o') else [q[0] for q in A['dog'].q]; setup(lv, k, spp, CROP); GR = ['ciel'] if lv == 6 else ['ciel', 'feu']; R = {g: [] for g in GR}; Ps = []
        for g in GR:
            on(g)
            for o in hid + [A['dome']]: o.hide_render = True
            im, pos = shoot(pre); R[g].append(im); 
            if g == 'ciel': Ps.append(pos)
            for o in hid + [A['dome']]: o.hide_render = False
            for f, t in T:
                mv(t); im, pos = shoot(pre); R[g].append(im)
                if g == 'ciel': Ps.append(pos)
            print(pre, g, len(T), round(time.time() - t0, 1), 's', flush=True)
        m = [np.linalg.norm(p - Ps[0], axis=-1) > .004 for p in Ps]
        np.savez(f'{OUT}/{pre}-perso.npz', frames=np.array([f for f, _ in T]), mask=np.array(m), dist=np.array([p[..., 1] for p in Ps], np.float16), **{g: np.array(R[g], np.float16) for g in GR})
        # le baril posé
        for o in hid + [A['dome']]: o.hide_render = True
        setup(lv, k, spp, CROPB); q = {}
        for hide in (True, False):
            A['barrel'].hide_render = hide
            for g in GR: on(g); im, pos = shoot(pre); q[f'{g}{int(not hide)}'] = im.astype(np.float16); q[f'pos{int(not hide)}'] = pos
        np.savez(f'{OUT}/{pre}-baril.npz', mask=np.linalg.norm(q['pos1'] - q['pos0'], axis=-1) > .004, **{a: b for a, b in q.items() if 'pos' not in a}); print(pre, 'baril', round(time.time() - t0, 1), flush=True)
