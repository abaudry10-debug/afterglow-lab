"""Les cinq versions côte à côte, puis le bouclier final à côté de l'épée.
  python planche.py IMAGES SORTIE.jpg [IMAGE_EPEE SORTIE_COMPARAISON.jpg]     IMAGES : un dossier de PNG 0L_IIII.png (la dernière de chaque version est retenue)"""
import sys, glob
from PIL import Image, ImageDraw, ImageFont
import plan as P
F = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-Black.otf', s)
RAR = ['#c8ccd6', '#6fe06f', '#4fa8ff', '#c77dff', '#ffd23f']; INK = (13, 11, 20)
def full(p): return Image.open(p).convert('RGB').resize((1080, 1920), Image.LANCZOS)
def label(d, x, y, a, b, col, k=1.): d.text((x, y), a, 'white', F(int(44 * k)), 'mm'); d.text((x, y + 58 * k), b, col, F(int(56 * k)), 'mm')
src, out = sys.argv[1:3]; im = [full(sorted(glob.glob(f'{src}/{L:02d}_????.png'))[-1]) for L in range(1, 6)]
box = (150, 330, 930, 1400); w, h = box[2] - box[0], box[3] - box[1]; g = 14; S = Image.new('RGB', (5 * w + 6 * g, h + 200), INK); d = ImageDraw.Draw(S)
for k, i in enumerate(im): x = g + k * (w + g); S.paste(i.crop(box), (x, 180)); label(d, x + w / 2, 52, f'LEVEL {k + 1}', P.NAMES[k], RAR[k], 1.25)
S.resize((S.width * 2 // 3, S.height * 2 // 3), Image.LANCZOS).save(out, quality=93)
if len(sys.argv) > 3:
    S = Image.new('RGB', (2 * 1080 + 3 * g, 1920 + 170), INK); d = ImageDraw.Draw(S)
    for k, (i, t) in enumerate(((full(sys.argv[3]), 'THE SWORD'), (im[4], 'THE SHIELD'))): x = g + k * (1080 + g); S.paste(i, (x, 156)); d.text((x + 540, 80), t, '#ffd23f', F(76), 'mm')
    S.resize((S.width * 3 // 4, S.height * 3 // 4), Image.LANCZOS).save(sys.argv[4], quality=92)
