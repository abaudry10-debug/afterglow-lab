# une grille d'images : python outils/grille.py sortie.jpg colonnes largeur img…
import sys, glob; from PIL import Image
L = sum([sorted(glob.glob(p)) for p in sys.argv[4:]], []); n, w = int(sys.argv[2]), int(sys.argv[3]); I = [Image.open(p).convert('RGB') for p in L]; h = round(I[0].height * w / I[0].width); s = Image.new('RGB', (w * min(n, len(I)), h * -(-len(I) // n)))
for k, i in enumerate(I): s.paste(i.resize((w, h), Image.LANCZOS), (k % n * w, k // n * h))
s.save(sys.argv[1], quality=88)
