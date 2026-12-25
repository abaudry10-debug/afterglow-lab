#!/usr/bin/env python3
"""Retire le grain du lancer de rayons (3 rayons par pixel) dans les images du film.

    pip install oidn numpy        # bibliothèque Open Image Denoise 1.4.3 d'Intel, processeur seul
    python3 every-wave/clip/denoise.py [première] [dernière+1]   # par défaut tout le film

Lit film/every-wave/images/f####.ppm, écrit film/every-wave/propre/f####.ppm, reprend là où il s'est arrêté.
Les versions en pixels (1 à 5) n'ont pas de grain : elles sont copiées telles quelles.
GARDE = part de l'image d'origine conservée, pour que l'eau garde un peu de matière.
"""
import ctypes, importlib.util, os, shutil, sys
import numpy as np

W, H, GARDE, PIXELS = 1080, 1920, 0.10, 5 * 30
SRC, DST = 'film/every-wave/images', 'film/every-wave/propre'
FIN_FINAL = 812    # au-delà : nuage blanc uni, puis les carrés gris de la boucle


def library():
    base = importlib.util.find_spec('oidn').submodule_search_locations[0]
    lib = ctypes.CDLL(os.path.join(base, 'lib.linux.x64/libOpenImageDenoise.so.1.4.3'))
    P, Z, S, N = ctypes.c_void_p, ctypes.c_size_t, ctypes.c_char_p, None
    for name, args, res in [('oidnNewDevice', [ctypes.c_int], P), ('oidnCommitDevice', [P], N), ('oidnNewFilter', [P, S], P),
                            ('oidnSetSharedFilterImage', [P, S, P, ctypes.c_int, Z, Z, Z, Z, Z], N), ('oidnCommitFilter', [P], N),
                            ('oidnExecuteFilter', [P], N), ('oidnGetDeviceError', [P, ctypes.POINTER(S)], ctypes.c_int)]:
        f = getattr(lib, name); f.argtypes, f.restype = args, res
    return lib


def main():
    a = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    b = int(sys.argv[2]) if len(sys.argv) > 2 else 840
    os.makedirs(DST, exist_ok=True)
    lib = library()
    src, dst = np.zeros((H, W, 3), np.float32), np.zeros((H, W, 3), np.float32)
    dev = lib.oidnNewDevice(0); lib.oidnCommitDevice(dev)
    flt = lib.oidnNewFilter(dev, b'RT')
    for name, arr in ((b'color', src), (b'output', dst)):
        lib.oidnSetSharedFilterImage(flt, name, arr.ctypes.data, 3, W, H, 0, 0, 0)  # 3 = trois flottants par pixel
    lib.oidnCommitFilter(flt)
    for i in range(a, b):
        name = f'f{i:04d}.ppm'; out = f'{DST}/{name}'
        if os.path.exists(out): continue
        if i < PIXELS or i >= FIN_FINAL:
            shutil.copyfile(f'{SRC}/{name}', out); continue
        with open(f'{SRC}/{name}', 'rb') as f: raw = f.read()
        head = raw[:-W * H * 3]
        img = np.frombuffer(raw, np.uint8, offset=len(head)).reshape(H, W, 3)
        np.multiply(img, 1 / 255, out=src, dtype=np.float32, casting='unsafe')
        lib.oidnExecuteFilter(flt)
        msg = ctypes.c_char_p()
        if lib.oidnGetDeviceError(dev, ctypes.byref(msg)): sys.exit(f'débruitage : {msg.value.decode()}')
        res = np.clip((dst * (1 - GARDE) + src * GARDE) * 255 + 0.5, 0, 255).astype(np.uint8)
        with open(out + '.part', 'wb') as f: f.write(head); f.write(res.tobytes())
        os.replace(out + '.part', out)
        if i % 30 == 0: print(name, flush=True)


main()
