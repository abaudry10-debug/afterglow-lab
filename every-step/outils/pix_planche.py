import sys, os; from PIL import Image
L = [x.split(':') for x in sys.argv[1:]]; s = Image.new('RGB', (540 * len(L), 960)); [s.paste(Image.open(f'sortie/pix/{int(v):02d}_{int(i):04d}.png').resize((540, 960), 0), (k * 540, 0)) for k, (v, i) in enumerate(L)]; s.save(os.environ['TEMP'] + '/p.jpg', quality=92)
