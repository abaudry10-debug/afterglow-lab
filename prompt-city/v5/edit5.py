# Montage de la version « cinéma ».   python3 edit5.py RUSHES SORTIE.mp4 [--son mix.wav] [--stills t,t] [--images DOSSIER] [--hook nom] [t0 t1]
# RUSHES : film/0000.png… (shots5.py, une image par image du clip) et ids/0000.png… (shots5.py --ids) ; --hook quartier|lumieres : essai d'accroche, images dans hq/ ou hl/ et ids_hq/ ou ids_hl/.
# Règles : deux chiffres seulement (2,506 BUILDINGS, 14 DESIGNS), toujours à la même place ; une couleur = un modèle ; aucun texte pendant les plans de détail, sauf une ligne.
import sys, os, json, math, subprocess
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H] + [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2')]
from multiprocessing import Pool
import numpy as np, cv2
import edit4 as Q, flow5 as F5
from edit4 import grade, stamp, T_, tint, lift, shade, ramp, sm, WHITE, GOLD, BLACK, BOLD, W, HH
FPS, DUR = 30, F5.DUR; COUNT = {int(k): v for k, v in json.load(open(f'{H}/compte5.json'))['debout'].items()}; HOOK = None
MODEL = F5.FIRST + 1   # le modèle montré en premier (1-14)
_d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def load(p):
    i = cv2.imread(p); return i if i is None or i.shape[0] == HH else cv2.resize(i, (W, HH), interpolation=cv2.INTER_CUBIC)
CUTS = [0] + [round(c * FPS) for c, _ in list(F5.SEG.values())[1:]] + [round(DUR * FPS)]
def raw(d, k):   # l'image k ; en prévisualisation une image sur trois est calculée, les autres sont reconstruites par le mouvement entre leurs voisines
    i = load(f'{d}/{k:04d}.png')
    if i is not None: return i
    lo, hi = next(((x, y) for x, y in zip(CUTS, CUTS[1:]) if x <= k < y), (0, 9999)); have = lambda j: os.path.exists(f'{d}/{j:04d}.png'); a = next((j for j in range(k - 1, max(lo, k - 4) - 1, -1) if have(j)), None); b = next((j for j in range(k + 1, min(hi, k + 5)) if have(j)), None)
    if a is None or b is None: return load(f'{d}/{(a if b is None else b):04d}.png')
    A, B = [cv2.imread(f'{d}/{j:04d}.png') for j in (a, b)]; f = (k - a) / (b - a); g = [cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) for x in (A, B)]; h, w = g[0].shape; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); u, v = _d.calc(*g, None), _d.calc(*g[::-1], None); f, r = np.float32(f), np.float32(1 - f)
    m = cv2.addWeighted(cv2.remap(A, X - f * u[..., 0], Y - f * u[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), float(r), cv2.remap(B, X - r * v[..., 0], Y - r * v[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), float(f), 0); return cv2.resize(m, (W, HH), interpolation=cv2.INTER_CUBIC)
def ids(d, k):
    p = next((q for q in (f'{d}/{j:04d}.png' for j in (k, k - 1, k + 1)) if os.path.exists(q)), None)
    if not p: return None
    i = ((cv2.imread(p, -1).astype(np.uint16) + 8) // 16).astype(np.uint8); return i if i.shape[0] == HH else cv2.resize(i, (W, HH), interpolation=cv2.INTER_NEAREST)
CASC = lambda j: 2.3 + .10 * j   # les 14 couleurs arrivent une à une
def weights(t):   # force de la couleur de chaque modèle
    w = np.zeros(15, np.float32)
    if t < 16:
        for k in range(1, 15): w[k] = .90 * ramp(t, CASC(k - 1), CASC(k - 1) + .35)
        w[MODEL] = max(w[MODEL], .90 * ramp(t, 1.3, 1.7))
        if t > 5.8: w[1:] = (.96 - .20 * ramp(t, 7.4, 7.9) * (1 - ramp(t, 9.3, 9.7))) * (1 - ramp(t, 14.0, 15.5))   # un peu moins de couleur quand les 14 modèles sont seuls : on voit leurs façades
    elif t < 18.5: w[1:] = .62 * ramp(t, 16.5, 17.0) * (1 - ramp(t, 17.7, 18.3))
    return w
def title(im, t, n, o1=1., o2=1., y=212):   # les deux chiffres du concept, toujours à la même place
    if n > 0 and o1 > 0: stamp(im, T_(f'{n:,} BUILDING' + 'S.' * (n > 1), BLACK, 108, -3.), 540, y, o1, WHITE, shadow=.75)
    if o2 > 0: stamp(im, T_('14 DESIGNS.', BLACK, 156, -4.), 540, y + 134, o2, GOLD, shadow=.75)
def film(root, t):
    k = round(t * FPS); im = grade(raw(f'{root}/film', k)); s = F5.seg(t); im = lift(im, *((1.22, 1.14) if s == 'take' else (1.10, 1.12) if s == 'roofs' else (1.22, 1.12)))
    im = tint(im, ids(f'{root}/ids', k), weights(t), .8, .34)
    if t < 5.75: n = COUNT.get(k, 2506); shade(im, 170, 450, .16); title(im, t, n, 1 - ramp(t, 5.55, 5.7))
    elif t < 9.75: title(im, t, 0)
    elif t < 15.3: o = 1 - ramp(t, 14.9, 15.3); title(im, t, COUNT.get(k, 2506), o * ramp(t, 9.75, 9.9), o)
    if 1.5 <= t < 5.0: stamp(im, T_('SAME COLOR = SAME DESIGN', BLACK, 62, -.5), 540, 466, ramp(t, 1.5, 1.8) * (1 - ramp(t, 4.8, 5.0)), WHITE, shadow=.7)
    if 16.5 <= t < 18.3: stamp(im, T_('STILL THE SAME 14.', BLACK, 84, -2.), 540, 300, ramp(t, 16.5, 16.8) * (1 - ramp(t, 17.9, 18.3)), WHITE, shadow=.7)
    return im
def hook(root, name, t):   # essais d'accroche : mêmes textes, mêmes durées, seule l'image change
    k = round(t * FPS); d = dict(quartier='hq', lumieres='hl')[name]; im = lift(grade(raw(f'{root}/{d}', k)), 1.22, 1.14); w = np.zeros(15, np.float32); idx = ids(f'{root}/ids_{d}', k)
    if name == 'quartier': w = weights(t)
    else:
        for j, m in enumerate([MODEL] + [q for q in range(1, 15) if q != MODEL]): w[m] = .95 * ramp(t, .25 + (.0 if j == 0 else .75 + .11 * j), .5 + (.0 if j == 0 else .75 + .11 * j)) * (1 - .75 * ramp(t, 3.0, 3.8))
    im = tint(im, idx, w, .8, .55 if name == 'lumieres' else .34); shade(im, 170, 450, .16); title(im, t, 2506); return im
def shot(root, t): return hook(root, HOOK, t) if HOOK else film(root, t)
def job(a): root, t, h = a; globals()['HOOK'] = h; return cv2.imencode('.jpg', np.clip(shot(root, t) * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k, d=None: A.pop(A.index(k) + 1) if k in A else d; son, stills, imgs, hk = opt('--son'), opt('--stills'), opt('--images'), opt('--hook'); A = [a for a in A if not a.startswith('--')]; root, out = A[:2]; t0, t1 = [float(x) for x in A[2:4]] if len(A) > 3 else (0, 4. if hk else DUR)
    if stills:
        os.makedirs(out, exist_ok=True)
        with Pool(4) as p:
            for t, b in zip(stills.split(','), p.imap(job, [(root, float(t), hk) for t in stills.split(',')])): open(f'{out}/{float(t):05.2f}.jpg', 'wb').write(b)
        sys.exit()
    N = range(round(t0 * FPS), round(t1 * FPS)); imgs = imgs or out + '.images'; os.makedirs(imgs, exist_ok=True); F_ = [k for k in N if not os.path.exists(f'{imgs}/{k:04d}.jpg')]
    with Pool(4) as p:
        for k, b in zip(F_, p.imap(job, [(root, k / FPS, hk) for k in F_], chunksize=2)): open(f'{imgs}/{k:04d}.jpg', 'wb').write(b)
    if out == '-': sys.exit()
    sys.exit(subprocess.call(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-start_number', str(N[0]), '-i', f'{imgs}/%04d.jpg'] + (['-ss', str(t0), '-t', str(t1 - t0), '-i', son] if son else []) + ['-frames:v', str(len(N)), '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '40M', '-bufsize', '60M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'] + (['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest'] if son else []) + ['-movflags', '+faststart', out]))
