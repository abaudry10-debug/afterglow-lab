# Montage n° 1 (storyboard du 24/12) : la palette et le vol final. N'écrit rien dans city.py : s'applique par-dessus la ville construite.
# Rendu : python3 cut1.py SORTIE T0 T1 IPS [échelle %] [échantillons]     (bpy 5 ; reprend où il s'est arrêté)
import math, sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, city
from mathutils import Vector
D = bpy.data
FOG = (.20, .105, .27, 1)   # brume violette
SKY = {'Sunset': [(1.0, .40, .14), (.80, .20, .20), (.26, .10, .30), (.040, .050, .20), (.006, .016, .07)]}
def palette():  # bleu nuit, cyan, violet ; orange réservé au soleil et aux fenêtres
    n = D.worlds['Sky'].node_tree.nodes
    for e, c in zip(n['Sunset'].color_ramp.elements, SKY['Sunset']): e.color = (*c, 1)
    city.FOG = FOG
    for m in D.materials:
        f = m.use_nodes and m.node_tree and m.node_tree.nodes.get('Fog')
        if f: f.inputs['Color'].default_value = FOG

# vol : (T, angle°, distance, hauteur, hauteur visée). 21-27 = plan final, 27-29 = plan d'ouverture (0-2 s) : un seul mouvement, donc une boucle
KEYS = [(21.0, -122, 56, -9.3, 1.5), (22.5, -104, 22, -4.0, 1.5), (23.7, -82, 12.6, 4.2, 4.2), (24.9, -58, 13.0, 8.6, 5.0), (26.0, -62, 21, 11.5, 3.2), (27.0, -72, 30, 11.0, 1.6), (29.0, -88, 38, 9.0, 1.2)]
def herm(T, j):
    K = KEYS; T = max(K[0][0], min(K[-1][0], T)); i = max(q for q in range(len(K) - 1) if T >= K[q][0]); a, b = K[i], K[i + 1]; h = b[0] - a[0]; u = (T - a[0]) / h
    def m(q):
        p, r = K[max(0, q - 1)], K[min(len(K) - 1, q + 1)]; return (r[j] - p[j]) / (r[0] - p[0])
    return (2*u**3 - 3*u*u + 1) * a[j] + (u**3 - 2*u*u + u) * h * m(i) + (3*u*u - 2*u**3) * b[j] + (u**3 - u*u) * h * m(i + 1)
def fly(T):
    if T < 5: T += 27
    a, d, z, tz = [herm(T, j) for j in (1, 2, 3, 4)]; a = math.radians(a)
    return (d * math.cos(a), d * math.sin(a), z), (0, 0, tz), 27

if __name__ == '__main__':
    out, T0, T1, fps = sys.argv[1], *map(float, sys.argv[2:5]); pc = int(sys.argv[5]) if len(sys.argv) > 5 else 50; spp = int(sys.argv[6]) if len(sys.argv) > 6 else 10
    os.makedirs(out, exist_ok=True); city.build(); palette(); sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; c.samples = spp; c.max_bounces = 3; c.use_denoising = True
    r.resolution_percentage = pc; r.use_persistent_data = True; r.image_settings.file_format = 'PNG'
    for k in range(round((T1 - T0) * fps)):
        p = os.path.join(out, f'{k:04d}.png')
        if os.path.exists(p): continue
        T = T0 + k / fps; t = time.time(); city.look(*fly(T)); city.set_time(T); r.filepath = p; bpy.ops.render.render(write_still=True); print(f'>> {k} {time.time() - t:.1f} s', flush=True)
