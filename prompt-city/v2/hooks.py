# Les trois accroches comparées, 3 s chacune, même étalonnage, même question, même son.   python3 hooks.py RUSHES mix.wav SORTIE
#   A : vol le long de la flèche (immersion) ; B : grand recul (échelle) ; C : l'île nue d'où la ville sort (surprise), enchaînée au vol = accroche retenue
import sys, os, subprocess, numpy as np, cv2
from multiprocessing import Pool
import edit
from edit import W, H, FPS, ramp, words, grade
SRC = dict(A=('fly', 0), B=('scale', 0), C=('hook', None))
def shot(a):
    root, k, t = a; name, t0 = SRC[k]; raw = edit.frame(root, name, edit.src('hook', t) if t0 is None else t0 + t)
    if raw.shape[:2] != (H, W): raw = cv2.resize(raw, (W, H), interpolation=cv2.INTER_CUBIC)
    im = grade(raw); o = ramp(t, .3, .8) * (1 - ramp(t, 2.1, 2.45)); y = np.arange(1200, 1740, dtype=np.float32); im[1200:1740] *= (1 - .42 * o * np.exp(-((y - 1470) / 118) ** 2))[:, None, None]
    words(im, t, 'Can one sentence', 1416, .35, 2.2, s=90, tr=-1.6); words(im, t, 'build a city?', 1524, .62, 2.2, s=90, tr=-1.6)
    return cv2.imencode('.jpg', np.clip(im * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 97, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()
if __name__ == '__main__':
    root, son, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); names = dict(A='accroche-A-immersion', B='accroche-B-echelle', C='accroche-C-surprise-retenue'); done = []
    for k, n in names.items():
        if not os.path.isdir(f'{root}/{SRC[k][0]}'): print('absent :', k); continue
        f = f'{out}/{n}.mp4'; ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-', '-t', '3', '-i', son, '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-af', 'afade=t=out:st=2.8:d=0.2', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', f], stdin=subprocess.PIPE)
        with Pool(4) as p: [ff.stdin.write(b) for b in p.imap(shot, [(root, k, i / FPS) for i in range(90)], chunksize=2)]
        ff.stdin.close(); ff.wait(); done.append(f); print(f)
    if len(done) == 3:   # les trois côte à côte, à la taille d'un petit téléphone
        subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum([['-i', f] for f in done], []) + ['-filter_complex', ''.join(f'[{i}:v]scale=540:960,setsar=1[v{i}];' for i in range(3)) + '[v0][v1][v2]hstack=3[v]', '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'copy', f'{out}/accroches-A-B-C.mp4'], check=True)
