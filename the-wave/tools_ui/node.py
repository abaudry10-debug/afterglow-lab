"""Films the real "The Wave" node in Blender's node editor: its Wave slider is set, the screen is captured. Same tree as the renders; two captures (black and white background) give a clean cut-out.
DISPLAY=:91 blender --factory-startup --window-geometry 0 0 1080 1920 -P tools_ui/node.py -- OUTPUT n100   (n100 = 101 values from 0 to 1)"""
import bpy, sys, os, traceback, subprocess, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import numpy as np
bpy.context.preferences.view.show_splash = False
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; VALS = [i / int(A[1][1:]) for i in range(int(A[1][1:]) + 1)] if A[1][0] == 'n' else [float(v) for v in A[1].split(',')]; os.makedirs(OUT, exist_ok=True); SHOW = os.environ.get('SHOW', 'Wave,Height,Foam').split(',')
import wave as WV
P = json.load(open(os.path.join(os.path.dirname(HERE), 'params', 'base.json'))); S = {'i': -1, 'wait': 0}; JOBS = [(v, b) for v in VALS for b in (0., 1.)]
def build():
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; W = P['wave']; im = lambda n: WV.image(n, np.zeros((8, 8, 3), np.float32)); ob = WV.sheet(np.linspace(0, 25, 40), np.linspace(-40, 100, 30)); g = WV.build(W, WV.control_points(), im('sea displacement'), im('sea folds'), 48., im('floor'), (-90., 110., -60., 160.), bpy.data.materials.new('Water'), (0, 0, 1.))
    t = bpy.data.node_groups.new('Sea', 'GeometryNodeTree'); t.is_modifier = True; [t.interface.new_socket('Geometry', in_out=k, socket_type='NodeSocketGeometry') for k in ('INPUT', 'OUTPUT')]; a = t.nodes.new('NodeGroupInput'); b = t.nodes.new('NodeGroupOutput'); n = t.nodes.new('GeometryNodeGroup'); n.node_tree = g.t; n.width = 220; a.location = (-3000, 0); b.location = (3000, 0); t.links.new(a.outputs[0], n.inputs[0]); t.links.new(n.outputs[0], b.inputs[0])
    for s in n.inputs: s.hide = s.name not in SHOW and s.name != 'Geometry'
    n.inputs['Height'].default_value = W['height']; n.inputs['Foam'].default_value = W['foam']; ob.modifiers.new('Sea', 'NODES').node_group = t; bpy.context.view_layer.objects.active = ob; n.select = False; return t, n
def win(): return bpy.context.window_manager.windows[0]
def setup():
    w = win(); scr = w.screen; keep = max(scr.areas, key=lambda a: a.width * a.height)
    for _ in range(8):
        o = next((a for a in scr.areas if a != keep), None)
        if not o: break
        with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
        keep = max(scr.areas, key=lambda a: a.width * a.height)
    bpy.context.preferences.view.ui_scale = float(os.environ.get('UI', 2.4)); S['t'], S['n'] = build(); keep.type = 'NODE_EDITOR'; keep.ui_type = 'GeometryNodeTree'; sp = keep.spaces[0]; sp.pin = True; sp.node_tree = S['t']; sp.show_region_ui = False; sp.show_region_toolbar = False; sp.show_region_header = False; sp.overlay.show_overlays = False; S['a'] = keep
def theme(b): c = bpy.context.preferences.themes[0].node_editor; c.space.back = (b, b, b); c.grid = (b, b, b, 0.) if len(c.grid) == 4 else (b, b, b); c.grid_levels = 0
def ov(): a = S['a']; w = win(); return bpy.context.temp_override(window=w, screen=w.screen, area=a, region=next(r for r in a.regions if r.type == 'WINDOW'))
def step():
    try:
        i = S['i']
        if i < 0:
            if i == -1: setup(); S['i'] = -2; return .5
            if i == -2:
                [setattr(q, 'select', q == S['n']) for q in S['t'].nodes]
                with ov(): bpy.ops.node.view_selected()
                S['i'] = -3; return 1.
            S['n'].select = False; S['i'] = 0; return .3
        v, b = JOBS[i]; S['n'].inputs['Wave'].default_value = v; theme(b)
        with ov(): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=2)
        subprocess.run(['import', '-window', 'root', '-depth', '8', '-quality', '10', f'{OUT}/{round(v * 1000):04d}_{int(b)}.png'], check=True); S['i'] += 1
        if S['i'] >= len(JOBS): bpy.ops.wm.quit_blender(); return None
        return .01
    except Exception: traceback.print_exc(); os._exit(1)
bpy.app.timers.register(step, first_interval=1.5)
