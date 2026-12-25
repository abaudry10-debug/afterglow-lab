"""Films Blender's own 3D view (4.0.2 here), at the camera and values of film.py: solid shading, visible mesh. A light version of the scene, same nodes.
DISPLAY=:92 blender --factory-startup --window-geometry 0 0 1080 1920 -P tools_ui/view.py -- OUTPUT FBDIR frame,frame,… | first-last[:step]     (Xvfb started with -fbdir FBDIR)
OUTPUT/0123.npy = the whole window, 1920 x 1080 x 3"""
import bpy, sys, os, traceback, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import numpy as np
from mathutils import Vector
bpy.context.preferences.view.show_splash = False
A = sys.argv[sys.argv.index('--') + 1:]; OUT, FB = A[:2]; os.makedirs(OUT, exist_ok=True); F = []
for k in A[2].split(','):
    if '-' in k: a, b = k.split('-'); b, c = (b.split(':') + ['1'])[:2]; F += range(int(a), int(b) + 1, int(c))
    else: F.append(int(k))
F = [f for f in F if not os.path.exists(f'{OUT}/{f:04d}.npy')]
import scene as SC, film as PL, ribs
G = {'i': -3}; COL = {'Water': (.07, .64, .76), 'Rock': (.52, .33, .21), 'Curves': (1., .32, .03), 'Lime wash': (.8, .78, .72), 'Red paint': (.5, .04, .03), 'Iron': (.05, .05, .06), 'Slate': (.1, .11, .13), 'Lamp': (1., .7, .3), 'Window': (1., .7, .3), 'Grass': (.12, .26, .05), 'Sea floor': (.3, .26, .18)}
def win(): return bpy.context.window_manager.windows[0]
def layout():
    w = win(); scr = w.screen; keep = max(scr.areas, key=lambda a: a.width * a.height)
    for _ in range(8):
        o = next((a for a in scr.areas if a != keep), None)
        if not o: break
        with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
        keep = max(scr.areas, key=lambda a: a.width * a.height)
    keep.type = 'VIEW_3D'; G['a'] = keep; bpy.context.preferences.view.ui_scale = 2.2
def build():
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; p = G['p'] = SC.params('B'); p['coast']['tufts'] = 900; G['S'] = S = SC.Scene(p, 4., 'B', empty=False); bpy.data.objects['Sea floor'].hide_set(True); G['R'] = ribs.Ribs(S.tree, np.arange(-15.4, 64, 3.2), us=np.linspace(4.6, 20.7, 90), radius=.05); G['R'].src.hide_set(True); bpy.data.objects['Wave curves'].hide_set(True)
    for m in bpy.data.materials:
        if m.name in COL: m.diffuse_color = (*COL[m.name], 1)
    G['house'] = [o for o in bpy.data.objects if o.name.startswith(('Tower', 'Gallery', 'Railing', 'Lamp', 'Cottage', 'Roof', 'Gables'))]; G['rock'] = [o for o in bpy.data.objects if any(m.type == 'NODES' and m.node_group and m.node_group.name == 'Rock layers' for m in o.modifiers)]
    v = G['a'].spaces[0]; sh, ov = v.shading, v.overlay; sh.type = 'SOLID'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'WORLD'; ov.show_wireframes = True; ov.wireframe_threshold = 1.; ov.wireframe_opacity = .75; ov.show_floor = ov.show_axis_x = ov.show_axis_y = False; ov.show_text = False; ov.show_extras = False; ov.show_cursor = False; v.clip_start = .6; v.clip_end = 2500; v.show_region_toolbar = False; v.show_region_ui = False
def pose(at, to, fov):
    r3 = G['a'].spaces[0].region_3d; v = G['a'].spaces[0]; r3.view_perspective = 'PERSP'; at, to = Vector(at), Vector(to); d = to - at; reg = next(r for r in G['a'].regions if r.type == 'WINDOW')
    v.lens = 32. / np.tan(np.radians(fov) / 2) * reg.height / 1920 * 1920 / max(reg.width, reg.height) * 1.1920  # measured with check()
    r3.view_rotation = d.to_track_quat('-Z', 'Y'); r3.view_distance = d.length; r3.view_location = to
def shot(f):
    t = f / PL.FPS; S, p, R = G['S'], G['p'], G['R']; W = p['wave']; at, to, fov = PL.camera(t); T = PL.tau(t); same = dict(Height=W['height'], Position=W['position'], Time=T, Peel=PL.peel(t)); S.images(T * .9); r = PL.ring(t)
    S.tree.apply(S.mod, Wave=PL.wave(t), Chop=max(PL.chop(t), .03), Foam=0., Flow=PL.flow(t), Ring=r[0], Ring_age=r[1], **same); S.ob.update_tag(); R.eye = np.array(at); g = PL.ribs(t, R.nv); at_time = lambda T: R.points(Wave=1., Chop=0., Foam=0., **dict(same, Time=T)); u = float(PL.sm(t, 3.3, 5.3)); V = at_time(t + PL.END) * (1 - u) + at_time(t) * u if 0 < u < 1 else at_time(T)  # the film's clock jumps back here: the lines glide from one moment to the other
    R.draw(V, np.where(g > .02, PL.cut(R.nv), 0.), grow=g)
    rel = PL.relief(t); tree = next(m for m in G['rock'][0].modifiers if m.type == 'NODES').node_group
    if G.get('rel') != rel:
        G['rel'] = rel; k = next(i.identifier for i in tree.interface.items_tree if i.name == 'Relief')
        for o in G['rock']: next(m for m in o.modifiers if m.type == 'NODES')[k] = rel; o.update_tag()
    z = PL.house(t); z = z * (1 + .25 * np.sin(np.pi * z)); base = np.array(p['coast']['lighthouse'])
    for o in G['house']: o.hide_set(z < .02); o.scale = (1, 1, max(z, .01)); o.location = (0, 0, base[2] * (1 - max(z, .01)))
    bpy.data.objects['Grass'].hide_set(z < .3); pose(at, to, fov)
def check(f):
    """where Blender draws a few points of the world, against where the film's camera puts them: scale and offset, in pixels"""
    from bpy_extras import view3d_utils as U; from track import project
    r = next(r for r in G['a'].regions if r.type == 'WINDOW'); P = [(0, 20, 5), (15, 40, 12), (25, 57, 30), (-8, 30, 2), (10, 5, 0), (20, 60, 25)]; bpy.context.view_layer.update(); a = np.array([(lambda q: (r.x + q.x, win().height - (r.y + q.y)))(U.location_3d_to_region_2d(r, G['a'].spaces[0].region_3d, Vector(p))) for p in P]); b = project(np.array(P, float), *PL.camera(f / PL.FPS)); k = np.ptp(a, 0) / np.ptp(b, 0); print('calage', f, 'échelle', np.round(k, 4), 'décalage', np.round((a - b).mean(0), 1), 'région', r.x, r.y, r.width, r.height, flush=True)
def grab(): raw = np.fromfile(f'{FB}/Xvfb_screen0', np.uint8); hs = int.from_bytes(raw[:4].tobytes(), 'big'); nc = int.from_bytes(raw[76:80].tobytes(), 'big'); bl = int.from_bytes(raw[48:52].tobytes(), 'big'); o = hs + nc * 12; return raw[o:o + bl * 1920].reshape(1920, bl // 4, 4)[:, :1080, :3].copy()
def step():
    try:
        i = G['i']
        if i == -3: layout(); G['i'] = -2; return .5
        if i == -2: t = time.time(); build(); print('scène', round(time.time() - t, 1), flush=True); G['i'] = 0; return .5
        if i >= len(F): bpy.ops.wm.quit_blender(); return None
        t = time.time(); shot(F[i])
        with bpy.context.temp_override(window=win(), area=G['a']): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=2 if i else 4)
        np.save(f'{OUT}/{F[i]:04d}.npy', grab()); check(F[i]) if i < 4 else None; print('VUE', F[i], round(time.time() - t, 1), 's', flush=True); G['i'] += 1; return .01
    except Exception: traceback.print_exc(); os._exit(1)
bpy.app.timers.register(step, first_interval=1.5)
