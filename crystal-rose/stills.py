"""Les trois directions artistiques en images fixes : même rose, même caméra, mêmes réglages ; seuls la matière, le métal, les lumières et le fond changent.
python stills.py SORTIE LARGEUR ÉCHANTILLONS [style[:vue,vue] …]   ou   Blender -b --factory-startup -P stills.py -- SORTIE …"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
import bpy, scene, flow
out, w, spp = ARG[0], int(ARG[1]), int(ARG[2]); os.makedirs(out, exist_ok=True)
VIEW = dict(face=(dict(bloom=1.), dict(tgt=(0, 0, -.32), el=30, az=-88, dist=6.9, up=.05, fstop=2.2, focus=6.5)), macro=(dict(bloom=1.), dict(tgt=(.05, -.10, .26), el=38, az=-80, dist=2.3, up=0., fstop=2.8, focus=2.05)), pied=(dict(bloom=.9), dict(tgt=(0, 0, -1.25), el=9, az=-80, dist=9.8, up=.02, fstop=2.8, focus=9.5)))
for q in ARG[3:] or ['ruby', 'opal', 'aurora']:
    st, _, v = q.partition(':'); S = scene.build(st, 160, 84); s = scene.settings(w, spp); s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('THREADS', 4)); scene.gpu(s)
    for k in (v.split(',') if v else ['face']): S.set(**VIEW[k][0]); scene.camera(S, lens=42, **VIEW[k][1]); s.render.filepath = f'{out}/{st}_{k}.png'; bpy.ops.render.render(write_still=True); print('IMG', st, k, flush=True)
