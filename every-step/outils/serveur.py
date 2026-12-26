# Petit serveur local du clip : sert le dossier every-step, range ce que la page envoie dans sortie/, et retire le grain (Open Image Denoise, sur la carte).
#   <python de Blender> -I serveur.py [port=8773]     (écoute seulement sur ce PC : 127.0.0.1)
import http.server, os, re, sys, time, threading, ctypes as C, urllib.parse
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(ICI); SORTIE = os.path.join(RACINE, 'sortie'); os.makedirs(SORTIE, exist_ok=True)
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8773
TY = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wgsl': 'text/plain; charset=utf-8', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'}
BL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(sys.executable))))); POLICE = os.path.join(BL, '5.2', 'datafiles', 'fonts', 'Inter.woff2')

class Grain:
    def __init__(s):
        d = os.path.join(BL, 'blender.shared'); os.add_dll_directory(d); L = s.L = C.CDLL(os.path.join(d, 'OpenImageDenoise.dll')); P = C.c_void_p; Z = C.c_size_t
        for n, r, a in [('oidnNewDevice', P, [C.c_int]), ('oidnCommitDevice', None, [P]), ('oidnGetDeviceError', C.c_int, [P, C.POINTER(C.c_char_p)]), ('oidnNewBuffer', P, [P, Z]), ('oidnWriteBuffer', None, [P, Z, Z, P]), ('oidnReadBuffer', None, [P, Z, Z, P]), ('oidnReleaseBuffer', None, [P]),
                        ('oidnNewFilter', P, [P, C.c_char_p]), ('oidnReleaseFilter', None, [P]), ('oidnSetFilterImage', None, [P, C.c_char_p, P, C.c_int, Z, Z, Z, Z, Z]), ('oidnSetFilterBool', None, [P, C.c_char_p, C.c_bool]), ('oidnSetFilterInt', None, [P, C.c_char_p, C.c_int]), ('oidnCommitFilter', None, [P]), ('oidnExecuteFilter', None, [P])]:
            f = getattr(L, n); f.restype = r; f.argtypes = a
        s.dev = L.oidnNewDevice(3); L.oidnCommitDevice(s.dev); s.err('carte'); s.cur = None; s.lock = threading.Lock()
    def err(s, ou):
        m = C.c_char_p(); e = s.L.oidnGetDeviceError(s.dev, C.byref(m))
        if e: raise RuntimeError(f'OIDN {ou}: {m.value}')
    def prep(s, w, h, aux):
        if s.cur and s.cur[0] == (w, h, aux): return s.cur[1:]
        L = s.L; n = w * h * 8
        if s.cur: L.oidnReleaseFilter(s.cur[1]); [L.oidnReleaseBuffer(b) for b in s.cur[2:]]
        i = L.oidnNewBuffer(s.dev, n * (3 if aux else 1)); o = L.oidnNewBuffer(s.dev, n); f = L.oidnNewFilter(s.dev, b'RT')
        for k, nom in enumerate([b'color', b'albedo', b'normal'][:3 if aux else 1]): L.oidnSetFilterImage(f, nom, i, 259, w, h, n * k, 8, 0)
        L.oidnSetFilterImage(f, b'output', o, 259, w, h, 0, 8, 0); L.oidnSetFilterBool(f, b'hdr', True); L.oidnSetFilterInt(f, b'quality', 6); L.oidnCommitFilter(f); s.err('réglage'); s.cur = ((w, h, aux), f, i, o); return s.cur[1:]
    def go(s, w, h, aux, d):
        with s.lock:
            f, i, o = s.prep(w, h, aux); n = w * h * 8; s.L.oidnWriteBuffer(i, 0, len(d), C.cast(C.c_char_p(d), C.c_void_p)); s.L.oidnExecuteFilter(f); s.err('calcul'); r = C.create_string_buffer(n); s.L.oidnReadBuffer(o, 0, n, r); return r.raw
G = None; VERROU = threading.Lock()

class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def rep(self, code, d=b'', ty='application/octet-stream'):
        self.send_response(code); self.send_header('content-type', ty); self.send_header('content-length', str(len(d))); self.send_header('cache-control', 'no-store'); self.end_headers()
        if self.command != 'HEAD':
            try: self.wfile.write(d)
            except OSError: pass
    def do_GET(self):
        p = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path).lstrip('/'); f = os.path.realpath(os.path.join(RACINE, p))
        if p == 'liste': # les images déjà calculées d'un dossier de sortie/
            q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get('dir', [''])[0]; k = os.path.join(SORTIE, q); return self.rep(200, ('\n'.join(os.listdir(k) if re.fullmatch(r'[\w\-]+', q) and os.path.isdir(k) else []) + '\n').encode(), 'text/plain')
        if p == 'police.woff2': f = POLICE
        elif not f.startswith(os.path.realpath(RACINE) + os.sep) or not os.path.isfile(f): return self.rep(404)
        if self.command == 'HEAD': return self.rep(200)
        with open(f, 'rb') as h: self.rep(200, h.read(), TY.get(os.path.splitext(f)[1], 'application/octet-stream'))
    do_HEAD = do_GET
    def do_POST(self):
        global G
        u = urllib.parse.urlsplit(self.path); q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}; n = int(self.headers.get('content-length', 0)); d = self.rfile.read(n)
        try:
            if u.path == '/log':
                with open(os.path.join(SORTIE, 'journal.log'), 'a', encoding='utf-8') as j: j.write(time.strftime('%H:%M:%S ') + d.decode('utf-8', 'replace') + '\n')
                return self.rep(200)
            if u.path == '/save':
                nom = q['name']
                if not re.fullmatch(r'[\w\-]+(/[\w\-]+){0,2}\.(png|jpg|json|bin|txt|mp4|wav)', nom): return self.rep(400)
                f = os.path.join(SORTIE, *nom.split('/')); os.makedirs(os.path.dirname(f), exist_ok=True)
                with open(f + '.tmp', 'wb') as h: h.write(d)
                os.replace(f + '.tmp', f); return self.rep(200)
            if u.path == '/grain':
                w, h = int(q['w']), int(q['h']); aux = len(d) == w * h * 24
                if not aux and len(d) != w * h * 8: return self.rep(400)
                with VERROU:
                    if G is None: G = Grain()
                return self.rep(200, G.go(w, h, aux, d))
        except Exception as e:
            with open(os.path.join(SORTIE, 'journal.log'), 'a', encoding='utf-8') as j: j.write(time.strftime('%H:%M:%S ') + f'ERREUR serveur {e!r}\n')
            return self.rep(500, repr(e).encode())
        self.rep(404)

http.server.ThreadingHTTPServer.request_queue_size = 256; print('prêt', flush=True); http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
