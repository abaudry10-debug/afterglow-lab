"""Pilote de la vraie fenêtre de Blender : lui parle par un port local, bouge la vraie souris (xdotool) et copie l'écran virtuel."""
import socket, json, os, subprocess, time, numpy as np
from PIL import Image
PORT = int(os.environ.get('PORT', 7788)); FB = os.environ.get('FB', '/tmp/fb0')
def bl(code):
    s = socket.create_connection(('127.0.0.1', PORT)); s.sendall(code.encode() + b'\0'); d = b''
    while x := s.recv(65536): d += x
    r = json.loads(d)
    if not r['ok']: raise RuntimeError(r['out'])
    return r['out'].strip()
def xdo(*a): subprocess.run(['xdotool', *map(str, a)], check=True)
def grab():
    raw = np.memmap(f'{FB}/Xvfb_screen0', np.uint8, 'r'); h = int.from_bytes(raw[:4].tobytes(), 'big'); f = lambda i: int.from_bytes(raw[4 * i:4 * i + 4].tobytes(), 'big'); w, H, bpl, nc = f(4), f(5), f(12), f(19)
    return np.asarray(raw[h + nc * 12:h + nc * 12 + bpl * H]).reshape(H, bpl)[:, :w * 4].reshape(H, w, 4)[..., 2::-1].copy()
def frame(cx, cy, w):
    for _ in range(14):
        e = float(bl(f'print(S.frame({cx}, {cy}, {w})); redraw()').split()[0])
        if e < 1.2: return
    print('cadrage imparfait', cx, cy, w, e, flush=True)
