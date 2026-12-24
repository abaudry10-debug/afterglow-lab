# python3 cut1_film.py SORTIE T0 T1 PAS   (images à 30 i/s, une sur PAS)
import sys, os, time
from film import bl, xdo, grab, cursor, warm
out, T0, T1, step = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); os.makedirs(out, exist_ok=True); life = bl("print(C.ST['kind'])") == 'life'
xdo('mousemove', 1079, 1919)
if life: bl('S.dark()')
bl(f'C.at({T0})')
if life:
    for q in ((.5, 1.2, 3.0) if T0 < .1 else (T0,)):
        bl(f'C.at({q}); redraw()'); t = time.time()
        while time.time() - t < 150:
            time.sleep(1.5)
            if bl("print(bpy.app.is_job_running('SHADER_COMPILATION'))") == 'False': break
t = time.time(); lit = False
for f in range(round(T0 * 30), round(T1 * 30), step):
    T = f / 30
    bl(f'C.at({T})')
    if life and T >= 2.9 and not lit:   # le câble des fenêtres : Blender recompile la matière, on attend avant de filmer la suite
        lit = True; bl('S.light(); redraw()'); time.sleep(2)
        while bl("print(bpy.app.is_job_running('SHADER_COMPILATION'))") != 'False': time.sleep(1)
        bl('redraw()')
    bl('redraw()'); grab(f'{out}/{f:04d}.jpg')
print(f'{time.time() - t:.0f} s')
