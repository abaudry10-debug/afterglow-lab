"""Films one real node in Blender's node editor: a setting is changed, the screen is captured. Same trees as the renders; two captures (black and white background) give a clean cut-out.
KIND=wave SHOW=Wave UI=5 DISPLAY=:91 blender --factory-startup --window-geometry 0 0 1080 1920 -P tools_ui/node.py -- OUTPUT n100   (n100 = 101 values from 0 to 1)
KIND: wave (SHOW = Wave, Chop or Foam), rock (SHOW = Relief), sky (sun height, values in degrees: -4:22:.25)"""
import bpy, sys, os, traceback, subprocess, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import numpy as np
bpy.context.preferences.view.show_splash = False
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; VALS = [i / int(A[1][1:]) for i in range(int(A[1][1:]) + 1)] if A[1][0] == 'n' else (lambda a, b, c: np.arange(a, b + c / 2, c).tolist())(*map(float, A[1].split(':'))) if ':' in A[1] else [float(v) for v in A[1].split(',')]; KIND = os.environ.get('KIND', 'wave'); os.makedirs(OUT, exist_ok=True); SHOW = os.environ.get('SHOW', 'Wave,Height,Foam').split(',')
import wave as WV
P = json.load(open(os.path.join(os.path.dirname(HERE), 'params', 'base.json'))); S = {'i': -1, 'wait': 0}; JOBS = [(v, b) for v in VALS for b in (0., 1.)]
def build():
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
    if KIND == 'sky':
        bpy.context.scene.render.engine = 'CYCLES'; w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); n = t.nodes.new('ShaderNodeTexSky'); n.sky_type = 'NISHITA'; n.sun_disc = False; n.sun_elevation = math.radians(VALS[0]); n.sun_rotation = math.radians(-74); n.dust_density = .7; n.width = 170; b = t.nodes.new('ShaderNodeBackground'); b.location = (3000, 0); t.links.new(n.outputs[0], b.inputs[0]); return t, n
    W = P['wave']; im = lambda n: WV.image(n, np.zeros((8, 8, 3), np.float32)); ob = WV.sheet(np.linspace(0, 25, 40), np.linspace(-40, 100, 30)); g = WV.build(W, WV.control_points(), im('sea displacement'), im('sea folds'), 48., im('floor'), (-90., 110., -60., 160.), bpy.data.materials.new('Water'), (0, 0, 1.))
    if KIND == 'rock': import coast; g = coast.rock_tree(json.load(open(os.path.join(os.path.dirname(HERE), 'params', 'base.json')))['coast'])
    t = bpy.data.node_groups.new('Sea', 'GeometryNodeTree'); t.is_modifier = True; [t.interface.new_socket('Geometry', in_out=k, socket_type='NodeSocketGeometry') for k in ('INPUT', 'OUTPUT')]; a = t.nodes.new('NodeGroupInput'); b = t.nodes.new('NodeGroupOutput'); n = t.nodes.new('GeometryNodeGroup'); n.node_tree = g.t; n.width = 170; a.location = (-3000, 0); b.location = (3000, 0); t.links.new(a.outputs[0], n.inputs[0]); t.links.new(n.outputs[0], b.inputs[0])
    for s in n.inputs: s.hide = s.name not in SHOW and s.name != 'Geometry'
    ob.modifiers.new('Sea', 'NODES').node_group = t; bpy.context.view_layer.objects.active = ob; n.select = False; return t, n
def win(): return bpy.context.window_manager.windows[0]
def setup():
    w = win(); scr = w.screen; keep = max(scr.areas, key=lambda a: a.width * a.height)
    for _ in range(8):
        o = next((a for a in scr.areas if a != keep), None)
        if not o: break
        with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
        keep = max(scr.areas, key=lambda a: a.width * a.height)
    bpy.context.preferences.view.ui_scale = float(os.environ.get('UI', 2.4)); S['t'], S['n'] = build(); keep.type = 'NODE_EDITOR'; keep.ui_type = 'ShaderNodeTree' if KIND == 'sky' else 'GeometryNodeTree'; sp = keep.spaces[0]; S['a'] = keep
    if KIND == 'sky': sp.shader_type = 'WORLD'
def theme(b): c = bpy.context.preferences.themes[0].node_editor; c.space.back = (b, b, b); c.grid = (b, b, b, 0.) if len(c.grid) == 4 else (b, b, b); c.grid_levels = 0
def ov(): a = S['a']; w = win(); return bpy.context.temp_override(window=w, screen=w.screen, area=a, region=next(r for r in a.regions if r.type == 'WINDOW'))
def step():
    try:
        i = S['i']
        if i < 0:
            if i == -1: setup(); S['i'] = -4; return .5
            if i == -4: S['a'].spaces[0].show_region_ui = False; S['i'] = -2; return .5  # the side panel only closes once the editor has been drawn
            if i == -2:
                [setattr(q, 'select', q == S['n']) for q in S['t'].nodes]
                with ov(): bpy.ops.node.view_selected()
                S['i'] = -3; return 1.
            S['n'].select = False; S['i'] = 0; return .3
        v, b = JOBS[i]; theme(b)
        if KIND == 'sky': S['n'].sun_elevation = math.radians(v)
        else: S['n'].inputs[SHOW[0]].default_value = v
        with ov(): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=2)
        subprocess.run(['import', '-window', 'root', '-depth', '8', '-quality', '10', f'{OUT}/{JOBS.index((v, b)) // 2:04d}_{int(b)}.png'], check=True); S['i'] += 1
        if S['i'] >= len(JOBS): bpy.ops.wm.quit_blender(); return None
        return .01
    except Exception: traceback.print_exc(); os._exit(1)
bpy.app.timers.register(step, first_interval=1.5)
