# Version 2 de ../studio.py, pour le monde final (world.py). Prépare la vraie fenêtre de Blender (portrait : vue 3D en haut, éditeur en bas) et l'ouvre au pilotage image par image.
# réglages d'interface une fois pour toutes : blender -b --python-expr (voir README) ; puis blender --window-geometry 0 0 1080 1920 -P studio.py   (film.py lui parle par un port local)
import bpy, sys, os, socket, traceback, json, io, contextlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import city, world
G = {'bpy': bpy, 'city': city}
CUT = os.environ.get('CUT', '')   # build, nodes ou life : voir shots2.py

def win(): return bpy.context.window_manager.windows[0]
def region(a, k='WINDOW'): return next(r for r in a.regions if r.type == k)
def setup():
    w = win(); scr = w.screen
    keep = max(scr.areas, key=lambda a: a.width * a.height)
    for _ in range(8):  # ferme les autres panneaux
        o = next((a for a in scr.areas if a != keep), None)
        if not o: break
        with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
        keep = max(scr.areas, key=lambda a: a.width * a.height)
    with bpy.context.temp_override(window=w, screen=scr, area=keep, region=region(keep)): bpy.ops.screen.area_split(direction='HORIZONTAL', factor=.25 if CUT == 'build' else .43)
    A = sorted(scr.areas, key=lambda a: a.y); G['low'], G['top'] = A[0], A[-1]
    G['top'].type = 'VIEW_3D'; G['low'].type = 'NODE_EDITOR'; G['low'].ui_type = 'GeometryNodeTree'
    if CUT == 'build': G['low'].ui_type = 'TEXT_EDITOR'
    import stages; G['S'] = stages; stages.G = G; stages.init()
    if CUT: import shots2; G['C'] = shots2; shots2.start(CUT)
    print([(a.type, a.x, a.y, a.width, a.height) for a in scr.areas], flush=True)

def redraw():
    w = win()
    with bpy.context.temp_override(window=w, screen=w.screen, area=G['top'], region=region(G['top'])): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=1)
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
world.build()
bpy.app.timers.register(first, first_interval=1.5)
