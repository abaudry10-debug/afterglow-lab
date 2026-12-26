# colle des images côte à côte : python outils/planche.py sortie.jpg hauteur img1 img2 …
import sys; from PIL import Image
L = [Image.open(p).convert('RGB') for p in sys.argv[3:]]; h = int(sys.argv[2]); L = [i.resize((round(i.width * h / i.height), h), Image.LANCZOS) for i in L]; W = sum(i.width for i in L); s = Image.new('RGB', (W, h)); x = 0
for i in L: s.paste(i, (x, 0)); x += i.width
s.save(sys.argv[1], quality=90)
