# images d'essai : python3 still.py SORTIE % échantillons  ex,ey,ez,ax,ay,az,lens[,temps] …
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, world
out, pc, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); t = time.time(); world.build(); print('scène', round(time.time() - t, 1)); sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; c.samples = spp; c.max_bounces = 4; c.transparent_max_bounces = 12; c.use_denoising = True; c.sample_clamp_indirect = 4; r.resolution_percentage = pc; r.use_persistent_data = True
for i, a in enumerate(sys.argv[4:]):
    v = list(map(float, a.split(','))); t = time.time(); world.look(v[:3], v[3:6], v[6]); world.set_time(v[7] if len(v) > 7 else 3); r.filepath = f'{out}/{i}.png'; bpy.ops.render.render(write_still=True); print('>>', i, round(time.time() - t, 1), flush=True)
