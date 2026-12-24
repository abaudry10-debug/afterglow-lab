# Monte l'aperçu du montage n° 1 (27 s, 30 i/s). python3 cut1_edit.py SORTIE.mp4 [SON.wav]   ou   python3 cut1_edit.py --still T1 T2 … SORTIE.jpg
import sys, os, subprocess, functools
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(H, '..', 'film', 'prompt-city'); W, HH, FPS, DUR = 1080, 1920, 30, 27
clamp = lambda x: max(0., min(1., x))
def sm(x): x = clamp(x); return x * x * (3 - 2 * x)
font = functools.lru_cache(None)(lambda n, s: ImageFont.truetype(n, s))
INTER = '/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'; MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
PROMPT = 'Build a futuristic city floating above the ocean. Use Blender, Python and Geometry Nodes.'
CODE = open(os.path.join(H, 'city.py')).read().split('\n')
@functools.lru_cache(4)
def load(p): return Image.open(p).convert('RGB')
def crop(im, s, cx, cy):   # zoom s, centré sur (cx, cy) en pixels de la capture
    w, h = W / s, HH / s; x = max(0, min(W - w, cx - w / 2)); y = max(0, min(HH - h, cy - h / 2)); return im if s == 1 else im.resize((W, HH), Image.BICUBIC, box=(x, y, x + w, y + h))
def moves(T, K):
    K = [K[0]] + list(K) + [K[-1]]
    for a, b in zip(K, K[1:]):
        if a[0] <= T <= b[0] and b[0] > a[0]: k = sm((T - a[0]) / (b[0] - a[0])); return [p + (q - p) * k for p, q in zip(a[1:], b[1:])]
    return K[0][1:] if T < K[0][0] else K[-1][1:]
def fly(i): return load(f'{F}/cut1/fly30/{min(i, len(os.listdir(f'{F}/cut1/fly30')) - 1) + 1:04d}.jpg')
def slate(T):   # EMPLACEMENT : la vraie capture de Claude Code viendra ici. Volontairement neutre, sans imiter son interface.
    im = Image.new('RGB', (W, HH), (9, 12, 24)); d = ImageDraw.Draw(im)
    d.rectangle((0, 250, W, 330), fill=(255, 170, 60)); d.text((W / 2, 290), 'PLACEHOLDER · REAL CLAUDE CODE CAPTURE GOES HERE', font=font(INTER, 36), fill=(20, 16, 8), anchor='mm')
    t = T - 2; f = font(INTER, 64); s = PROMPT[:round(len(PROMPT) * clamp(t / 1.15))]; line, y = '', 760
    d.text((80, 680), 'THE PROMPT', font=font(INTER, 34), fill=(90, 215, 255))
    words, L = PROMPT.split(' '), ['']
    for w in words:
        if d.textlength(L[-1] + ' ' + w, font=f) > 920: L.append(w)
        else: L[-1] = (L[-1] + ' ' + w).strip()
    n = len(s)
    for l in L: d.text((80, y), l[:max(0, n)], font=f, fill=(238, 242, 255)); n -= len(l) + 1; y += 84
    if t > 1.35:   # le vrai fichier city.py qui défile
        k = sm((t - 1.35) / .3); y0 = 1190 + (1 - k) * 90; d.text((80, y0 - 60), 'THE REAL SCRIPT · city.py', font=font(INTER, 34), fill=(255, 176, 84))
        i0 = (t - 1.35) * 34; j = int(i0)
        for q in range(16):
            yy = y0 + (q - (i0 - j)) * 40
            if y0 - 2 <= yy < 1800: d.text((80, yy), CODE[j + q + 205][:46], font=font(MONO, 34), fill=(150, 168, 215))
    return im
def shot(T):
    if T < 2: return fly(round((T + 6) * 30))
    if T < 5: return slate(T)
    if T < 10: return crop(load(f'{F}/cut1/build/{min(149, round((T - 5) * 30)):04d}.jpg'), *moves(T, [(5, 1.18, 540, 830), (6.3, 1.06, 540, 900), (8, 1.1, 540, 1000), (10, 1.0, 540, 960)]))
    if T < 17:
        f = round((T - 5) * 30) if T < 15.5 else round((T - 3.5) * 30); s = moves(T, [(10, 1.12, 540, 1080), (10.5, 1.32, 540, 1090), (11.9, 1.32, 540, 1090), (12.4, 1.24, 620, 1100), (13.4, 1.24, 620, 1100), (13.9, 1.24, 480, 1080), (15.4, 1.18, 500, 1000), (15.5, 1.2, 540, 1000), (17, 1.0, 540, 960)])
        return crop(load(f'{F}/ui/{min(f, 404):04d}.jpg'), *s)
    if T < 21:
        f = min(118, round((T - 17) * 15) * 2); return crop(load(f'{F}/cut1/life/{f:04d}.jpg'), *moves(T, [(17, 1.0, 540, 960), (18.2, 1.12, 500, 1000), (20.4, 1.12, 540, 960), (21, 1.75, 540, 600)]))
    return fly(round((T - 21) * 30))
C = (92, 220, 255); O = (255, 178, 92); WH = (255, 255, 255)
CAPS = [(0, 2, 330, 96, [('A PROMPT', C, 0), ('BUILT THIS?', WH, 0)]), (2.05, 5, 500, 84, [('ONE PROMPT. ONE WORLD.', WH, 0)]), (5.15, 9.7, 1330, 84, [('BLENDER', O, 0), ('STARTS BUILDING.', WH, 0)]),
        (10.2, 16.8, 850, 78, [('ONE SYSTEM.', WH, 0), ('THOUSANDS OF BUILDINGS.', C, 1.6)]), (17.15, 20.7, 1010, 92, [('NOW GIVE IT LIFE.', WH, 0)]), (21.3, 22.5, 300, 92, [('AND THIS', WH, 0), ('IS THE RESULT.', C, 0)])]
def caption(im, T):
    for a, b, y, size, lines in CAPS:
        if not a <= T < b: continue
        lay = Image.new('RGBA', (W, 340), 0); d = ImageDraw.Draw(lay); y0 = 170 - (len(lines) - 1) * size * .56
        fade = clamp((b - T) / .15) if b != 2 else clamp((b - T) / .1)
        for i, (t, c, dl) in enumerate(lines):
            k = 1 if a == 0 else clamp((T - a - dl) / .18)
            f = font(INTER, size)
            while f.getlength(t) > 980: f = font(INTER, f.size - 2)
            if k > 0: d.text((W / 2, y0 + i * size * 1.12 + (1 - sm(k)) * 26), t, font=f, fill=(*c, round(255 * k * fade)), anchor='mm')
        A = lay.getchannel('A'); sh = A.resize((W // 4, 85)).filter(ImageFilter.GaussianBlur(5)).resize((W, 340)).point(lambda v: min(255, int(v * 1.5)))
        im = im.copy(); im.paste((3, 5, 14), (0, y - 170), sh.point(lambda v: int(v * .85))); im.paste(lay, (0, y - 170), lay)
    return im
CUTS = (2, 5, 10, 15.5, 17, 21)
def frame(T):
    im = shot(T)
    for c in CUTS:
        if 0 <= T - c < .2: im = Image.blend(im, shot(c - .034), (1 - (T - c) / .2) * .8)   # fondu de 6 images à chaque coupe
    return caption(im, T)
if __name__ == '__main__':
    if sys.argv[1] == '--still':
        T = list(map(float, sys.argv[2:-1])); s = Image.new('RGB', (364 * len(T), 640))
        for i, t in enumerate(T): s.paste(frame(t).resize((360, 640)), (364 * i, 0))
        s.save(sys.argv[-1]); sys.exit()
    snd = ['-i', sys.argv[2], '-c:a', 'aac', '-b:a', '192k'] if len(sys.argv) > 2 else []
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{HH}', '-r', str(FPS), '-i', '-', *snd, '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', '-t', str(DUR), sys.argv[1]], stdin=subprocess.PIPE)
    for i in range(DUR * FPS): p.stdin.write(frame(i / FPS).tobytes())
    p.stdin.close(); p.wait()
