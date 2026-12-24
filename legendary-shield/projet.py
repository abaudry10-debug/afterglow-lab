"""Enregistre les fichiers Blender : les cinq modèles, chacun dans son fichier, et le projet complet, animé, qu'on ouvre et qu'on lit sans aucun script.
  python projet.py modele VERSION SORTIE.blend     le bouclier seul, éclairé par les lampes de studio du clip
  python projet.py version VERSION SORTIE.blend    (étape) le bouclier et son animation en images clés
  python projet.py projet DOSSIER SORTIE.blend     la salle, la caméra, le marteau, Pixel et les cinq boucliers sur la ligne de temps (DOSSIER contient 1.blend à 4.blend)
Les ondes, les étincelles, les textes et la comparaison sont ajoutés après, par compose.py : ils ne sont pas dans ces fichiers."""
import sys, os, math, types
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import numpy as np
import plan as P, kit as K, decor, render as R
from kit import bpy, G
from bpy_extras import anim_utils
N = round(P.DUR * P.FPS)
SHOW = {1: [(0, P.UP[0]), (P.CUT3, P.DUR)], 2: [(P.UP[0], P.UP[1])], 3: [(P.UP[1], P.UP[2])], 4: [(P.UP[2], P.UP[3])], 5: [(P.UP[3], P.CUT3)]}  # dans le projet, chaque version laisse la place à la suivante au moment du coup
shown = lambda L, t: any(a - 1e-6 <= t < b - 1e-6 for a, b in SHOW[L])
END = {1: .9, 2: 4.4, 3: 8.4, 4: 12.9, 5: 17.}
def scene(L):
    bpy.ops.wm.read_factory_settings(use_empty=True); expo = decor.build(L); s = R.RE.settings(1080, 24, expo); s.render.fps = P.FPS; s.frame_start, s.frame_end = 0, N - 1
    cam = K.obj('camera', bpy.data.cameras.new('camera')); s.camera = cam; cam.data.clip_end = 9000; cam.data.clip_start = .02; cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = 4.; cam.data.dof.focus_distance = float(np.linalg.norm(P.AIM - P.CAM)) - .20
    s.render.use_motion_blur = True; s.render.motion_blur_shutter = .5; s.render.motion_blur_position = 'CENTER'; s.render.filepath = '//images/'; return s, cam
def pose(t, cam):
    p, g, rl = P.camera(t); K.campose(cam, p, g, P.FOV, rl); K.setm(G.dome, K.tr(*P.CAM)); [f(t) for f in G.tick]; [f(t) for f in G.move]
def family(o): return [o] + [q for c in o.children for q in family(c)]
def collect(o, name):
    """range le bouclier et toutes ses pièces dans une collection à son nom"""
    c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    for q in family(o): [k.objects.unlink(q) for k in list(q.users_collection)]; c.objects.link(q)
    return c
def curve(idb, path, idx, fr, v, step=False):
    """une courbe d'animation ; les clés qui n'apportent rien sont retirées"""
    fr, v = np.asarray(fr, float), np.asarray(v, float)
    if len(v) > 2: d = np.abs(np.diff(v)) > 1e-7; keep = np.r_[True, d[:-1] | d[1:], True]; fr, v = fr[keep], v[keep]
    ad = idb.animation_data or idb.animation_data_create()
    if ad.action is None: ad.action = bpy.data.actions.new(idb.name); ad.action_slot = ad.action.slots.new(idb.id_type, idb.name)
    fc = anim_utils.action_ensure_channelbag_for_slot(ad.action, ad.action_slot).fcurves.new(path, index=idx); fc.keyframe_points.add(len(v)); fc.keyframe_points.foreach_set('co', np.stack([fr, v], 1).astype(np.float32).ravel()); fc.keyframe_points.foreach_set('interpolation', np.full(len(v), 0 if step else 1, np.int32)); fc.update()
def values():
    """tout ce que les scripts font varier en dehors des positions : matières, lampes, gravure, ciel"""
    o = {}
    for m in bpy.data.materials:
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'VALUE': o[m.node_tree, f'nodes["{n.name}"].outputs[0].default_value'] = n.outputs[0].default_value
                elif n.name.startswith('attenue'): o[m.node_tree, f'nodes["{n.name}"].inputs[1].default_value'] = n.inputs[1].default_value
    for l in bpy.data.lights: o[l, 'energy'] = l.energy
    for k in bpy.data.shape_keys: o.update({(k, f'key_blocks["{b.name}"].value'): b.value for b in k.key_blocks[1:]})
    w = bpy.context.scene.world; b = G.wbg.inputs[1]; o[w.node_tree, f'nodes["{G.wbg.name}"].inputs[1].default_value'] = b.default_value; return o
def bake(cam, frames, before=lambda t: None, after=lambda t: None):
    """joue le clip image par image et écrit tout ce qui change en images clés"""
    ob = list(bpy.data.objects); [setattr(o, 'rotation_mode', 'QUATERNION') for o in ob]; Ms, Vs = [], []
    for i in frames: t = i / P.FPS; before(t); pose(P.warp(t), cam); after(t); a = np.empty(16 * len(ob), np.float32); bpy.data.objects.foreach_get('matrix_basis', a); Ms.append(a); Vs.append(values())
    Ms = np.stack(Ms).reshape(len(frames), len(ob), 16); mv = np.nonzero((np.abs(Ms - Ms[:1]) > 1e-6).any((0, 2)))[0]
    for k in mv:
        o = ob[k]; q0 = None; rows = []
        for M in Ms[:, k]: loc, q, sc = K.Matrix(M.reshape(4, 4).T.tolist()).decompose(); q = -q if q0 is not None and q.dot(q0) < 0 else q; q0 = q; rows.append([*loc, *q, *sc])
        rows = np.array(rows); [curve(o, p, j, frames, rows[:, c + j]) for p, c, n in (('location', 0, 3), ('rotation_quaternion', 3, 4), ('scale', 7, 3)) for j in range(n)]
    ks = [k for k in Vs[0] if np.ptp([v.get(k, Vs[0][k]) for v in Vs]) > 1e-6]; [curve(k[0], k[1], 0, frames, [v.get(k, Vs[0][k]) for v in Vs]) for k in ks]; print('images clés :', len(mv), 'objets,', len(ks), 'valeurs', flush=True)
def purge(keep):
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o)
    bpy.data.orphans_purge(do_recursive=True)
def save(p): p = os.path.abspath(p); bpy.ops.wm.save_as_mainfile(filepath=p, compress=True); print('écrit', p, round(os.path.getsize(p) / 1e6, 1), 'Mo', flush=True)
def look(cam):
    """à l'ouverture : vue par la caméra du clip, matières affichées"""
    sc = bpy.context.scene; sc.camera = cam
if __name__ == '__main__':
    mode, a, out = ARG[:3]
    if mode == 'modele':
        L = int(a); s, cam = scene(L); pose(END[L], cam); K.setm(G.shield.root, K.tr(0, 0, P.CZ)); fam = family(G.shield.root); G.shield.root.name = f'bouclier {L} {P.NAMES[L - 1].lower()}'; collect(G.shield.root, f'{L} {P.NAMES[L - 1]}'); purge(set(fam + G.studio + [cam])); G.wbg = None; s.render.use_motion_blur = False; s.frame_set(0); save(out)
        me = [o.data for o in fam if o.data and hasattr(o.data, 'polygons')]; print('MODELE', L, len(me), 'pièces,', sum(len(m.vertices) for m in me), 'sommets,', sum(len(m.polygons) for m in me), 'faces,', len({m.name for o in fam for m in (o.data.materials if o.data else []) if m}), 'matières', flush=True)
    if mode == 'version':
        L = int(a); s, cam = scene(L); pose(P.UP[L - 1] - .5 if L > 1 else 0, cam); bake(cam, [i for i in range(N) if shown(L, i / P.FPS)]); fam = family(G.shield.root); G.shield.root.name = f'bouclier {L}'; collect(G.shield.root, f'{L} {P.NAMES[L - 1]}'); purge(set(fam)); save(out)
    if mode == 'projet':
        s, cam = scene(5); pose(13.5, cam); B0 = P.BURST; A4 = types.SimpleNamespace(s=types.SimpleNamespace(L=4))
        def before(t): P.BURST = B0 if shown(5, t) else -99.  # la salle ne s'éteint que juste avant la forme légendaire
        def after(t):
            if not shown(5, t): G.lueur.data.energy = decor.Anim.light(A4, P.warp(t)) if shown(4, t) else 0.
        bake(cam, list(range(N)), before, after); P.BURST = B0; G.shield.root.name = 'bouclier 5'; cs = {5: collect(G.shield.root, '5 LEGENDARY')}
        for L in (1, 2, 3, 4):
            with bpy.data.libraries.load(os.path.join(a, f'{L}.blend'), link=False) as (src, dst): dst.collections = [c for c in src.collections if c.startswith(str(L))]
            cs[L] = dst.collections[0]; s.collection.children.link(cs[L])
        def hide(o, Ls):
            fr = [0] + [round(x * P.FPS) for x in P.UP + [P.CUT3]]; v = [0. if any(shown(L, f / P.FPS) for L in Ls) else 1. for f in fr]; [curve(o, p, 0, fr, v, True) for p in ('hide_render', 'hide_viewport')]
        [hide(o, [L]) for L, c in cs.items() for o in c.objects]; hide(G.braises[1], [4, 5])
        for L, t in enumerate([0] + P.UP, 1): s.timeline_markers.new(f'{L} {P.NAMES[L - 1]}', frame=round(t * P.FPS))
        s.timeline_markers.new('SWORD', frame=round(P.SWORD * P.FPS)); s.frame_set(round(16 * P.FPS)); save(out)
