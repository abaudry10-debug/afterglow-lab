"""Prépare la vraie fenêtre de Blender (portrait) et écoute le pilote (film.py) sur un port local.   blender --window-geometry 0 0 1080 1920 rose.blend -P studio.py"""
import bpy, sys, os, socket, traceback, json, io, contextlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); G = {'bpy': bpy}
def win(): return bpy.context.window_manager.windows[0]
def region(a, k='WINDOW'): return next(r for r in a.regions if r.type == k)
def setup():
    p = bpy.context.preferences; p.view.show_splash = False; p.view.ui_scale = float(os.environ.get('UI', 1.7)); p.inputs.use_mouse_continuous = False; p.view.smooth_view = 0; p.view.show_tooltips = False; p.view.show_developer_ui = False
    w = win(); scr = w.screen; keep = max(scr.areas, key=lambda a: a.width * a.height)
    for _ in range(9):
        o = next((a for a in scr.areas if a != keep), None)
        if not o: break
        with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
        keep = max(scr.areas, key=lambda a: a.width * a.height)
    with bpy.context.temp_override(window=w, screen=scr, area=keep, region=region(keep)): bpy.ops.screen.area_split(direction='HORIZONTAL', factor=float(os.environ.get('SPLIT', .47)))
    A = sorted(scr.areas, key=lambda a: a.y); G['low'], G['top'] = A[0], A[-1]; G['top'].type = 'VIEW_3D'; G['low'].type = 'NODE_EDITOR'; G['low'].ui_type = 'GeometryNodeTree'
    import shots; G['S'] = shots; shots.G = G; shots.init(); print([(a.type, a.x, a.y, a.width, a.height) for a in scr.areas], flush=True)
def redraw():
    w = win()
    with bpy.context.temp_override(window=w, screen=w.screen, area=G['low'], region=region(G['low'])): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=1)
G.update(win=win, region=region, redraw=redraw)
srv = socket.socket(); srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); srv.bind(('127.0.0.1', int(os.environ.get('PORT', 7788)))); srv.listen(4); srv.setblocking(False)
def poll():
    try: c, _ = srv.accept()
    except BlockingIOError: return .004
    c.setblocking(True); d = b''
    while not d.endswith(b'\0'):
        x = c.recv(65536)
        if not x: c.close(); return .004
        d += x
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out): exec(d[:-1].decode(), G)
        r = {'ok': 1, 'out': out.getvalue()}
    except Exception: r = {'ok': 0, 'out': out.getvalue() + traceback.format_exc()}
    c.sendall(json.dumps(r).encode()); c.close(); return .004
def first():
    try: setup()
    except Exception: traceback.print_exc()
    bpy.app.timers.register(poll, persistent=True)
bpy.app.timers.register(first, first_interval=1.5)
