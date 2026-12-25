"""Les neuf niveaux côte à côte, chacun avec son décor, puis le bouclier final à côté de l'épée.
  python planche.py IMAGES SORTIE.jpg [IMAGE_EPEE SORTIE_COMPARAISON.jpg]     IMAGES : un dossier de PNG 0L_IIII.png pour les niveaux 5 à 9 (la dernière de chaque niveau est retenue) ; les quatre premiers sont dessinés ici"""
import sys, glob
from PIL import Image, ImageDraw, ImageFont
import plan as P, pixels as PIX
F = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-Black.otf', s)
RAR = ['#c8ccd6', '#ff9a76', '#ffd873', '#8fe388', '#5fe0d0', '#4fa8ff', '#9a8cff', '#d97dff', '#ffd23f']; INK = (13, 11, 20)
def full(p): return Image.open(p).convert('RGB').resize((1080, 1920), Image.LANCZOS)
src, out = sys.argv[1:3]; im = [Image.fromarray(PIX.draw(L, t)) for L, t in ((1, P.START), (2, -1.4), (3, -.4), (4, .8))] + [full(sorted(glob.glob(f'{src}/{L:02d}_????.png'))[-1]) for L in range(P.FLAT + 1, P.N + 1)]
w, h, g, b = 700, 1244, 24, 130; S = Image.new('RGB', (3 * w + 4 * g, 3 * (h + b) + g), INK); d = ImageDraw.Draw(S)
for k, i in enumerate(im):
    x, y = g + k % 3 * (w + g), k // 3 * (h + b); a, n = f'{k + 1}', P.NAMES[k]; wa = F(92).getlength(a + ' '); W = wa + F(62).getlength(n); X = x + (w - W) / 2; d.text((X, y + b / 2 + 4), a, 'white', F(92), 'lm'); d.text((X + wa, y + b / 2 + 8), n, RAR[k], F(62), 'lm'); S.paste(i.resize((w, h), Image.LANCZOS), (x, y + b))
S.save(out, quality=92)
if len(sys.argv) > 3:
    g = 14; S = Image.new('RGB', (2 * 1080 + 3 * g, 1920 + 170), INK); d = ImageDraw.Draw(S)
    for k, (i, t) in enumerate(((full(sys.argv[3]), 'THE SWORD'), (im[-1], 'THE SHIELD'))): x = g + k * (1080 + g); S.paste(i, (x, 156)); d.text((x + 540, 80), t, '#ffd23f', F(76), 'mm')
    S.resize((S.width * 3 // 4, S.height * 3 // 4), Image.LANCZOS).save(sys.argv[4], quality=92)
