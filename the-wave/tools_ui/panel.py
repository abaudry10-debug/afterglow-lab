"""Films Blender's real modifier panel: the window is open, the field is set, the screen is captured. Same Geometry Nodes tree as the renders.
xvfb-run -s "-screen 0 1080x1920x24" blender --window-geometry 0 0 1080 1920 -P tools_ui/panel.py -- OUTPUT v1,v2,…"""
import bpy, sys, os, traceback, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import numpy as np
bpy.context.preferences.view.show_splash = False
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; VALS = [i / int(A[1][1:]) for i in range(int(A[1][1:]) + 1)] if A[1][0] == 'n' else [float(v) for v in A[1].split(',')]; os.makedirs(OUT, exist_ok=True)
import wave as WV, json
P = json.load(open(os.path.join(os.path.dirname(HERE), 'params', 'base.json')))
def build():
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; W = P['wave']; im = lambda n: WV.image(n, np.zeros((8, 8, 3), np.float32)); ob = WV.sheet(np.linspace(0, 25, 40), np.linspace(-40, 100, 30)); cu = WV.control_points(); t = WV.build(W, cu, im('sea displacement'), im('sea folds'), 48., im('floor'), (-90., 110., -60., 160.), bpy.data.materials.new('Water'), (0, 0, 1.)); m = t.modifier(ob, Wave=0., Height=W['height'], Foam=W['foam'], Chop=W['chop']); bpy.context.view_layer.objects.active = ob; ob.select_set(True); return ob, t, m
state = {'i': -1}
def setup():
    w = bpy.context.window_manager.windows[0]; scr = w.screen; keep = max(scr.areas, key=lambda a: a.width * a.height)
    for _ in range(8):
        o = next((a for a in scr.areas if a != keep), None)
        if not o: break
        with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
        keep = max(scr.areas, key=lambda a: a.width * a.height)
    pr = bpy.context.preferences.view; pr.ui_scale = float(os.environ.get('UI', 2.6)); pr.show_splash = False; state['ob'], state['t'], state['m'] = build(); keep.type = 'PROPERTIES'; state['a'] = keep
def step():
    try:
        i = state['i']; w = bpy.context.window_manager.windows[0]
        if i == -1: setup(); state['i'] = 0; state['wait'] = 3; return .5
        if state['wait'] == 3 and i == 0: state['a'].spaces[0].context = 'MODIFIER'
        if state['wait'] > 0:
            if i < len(VALS): state['m'][state['t'].ids['Wave']] = VALS[i]; state['ob'].update_tag()
            state['a'].tag_redraw(); state['wait'] -= 1; return .06
        with bpy.context.temp_override(window=w, screen=w.screen, area=state['a'], region=state['a'].regions[-1]): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=1)
        subprocess.run(['import', '-window', 'root', '-depth', '8', f'{OUT}/wave_{round(VALS[i] * 1000):04d}.png'], check=True)
        state['i'] += 1; state['wait'] = 2
        if state['i'] >= len(VALS): bpy.ops.wm.quit_blender(); return None
        return .05
    except Exception: traceback.print_exc(); os._exit(1)
bpy.app.timers.register(step, first_interval=1.5)
