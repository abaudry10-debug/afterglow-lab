# Mesure une machine avec la vraie scène, sans toucher aux préférences (lancer avec --factory-startup).
#   rendu :     blender --factory-startup -b -P bench.py -- rendu DOSSIER [échantillons]
#   interface : blender --factory-startup -P bench.py -- interface DOSSIER      (ouvre une fenêtre, la mesure, puis se ferme)
import bpy, sys, os, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import city
a = sys.argv[sys.argv.index('--') + 1:]; mode, out = a[0], os.path.abspath(a[1]); os.makedirs(out, exist_ok=True)
sc = bpy.context.scene; t = time.time(); city.build(); city.look(*city.fly(0.4)); R = dict(blender=bpy.app.version_string, construction_s=round(time.time() - t, 2))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'city.blend'), copy=True)
def done(): json.dump(R, open(os.path.join(out, mode + '.json'), 'w'), indent=1); print('RESULTAT', json.dumps(R), flush=True)
if mode == 'rendu':
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = int(a[2]) if len(a) > 2 else 48; c.max_bounces = 4; c.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for k in ('METAL', 'OPTIX', 'CUDA', 'HIP'):
            try: p.compute_device_type = k
            except TypeError: continue
            p.get_devices(); g = [d for d in p.devices if d.type == k]
            if g:
                for d in p.devices: d.use = d.type == k
                c.device = 'GPU'; R['carte'] = [d.name for d in g]; break
    except Exception as e: R['carte'] = f'aucune ({e})'
    for n in (1, 2) if R.get('carte') else (1,):  # la 1re image compile les programmes de la carte graphique : seule la 2e compte
        sc.render.filepath = os.path.join(out, f'rendu-{n}.png'); t = time.time(); bpy.ops.render.render(write_still=True); R[f'image_{n}_s'] = round(time.time() - t, 1)
    R['echantillons'] = c.samples; done()
else:
    def go():
        w = bpy.context.window_manager.windows[0]; ar = max((x for x in w.screen.areas if x.type == 'VIEW_3D'), key=lambda x: x.width * x.height); r = next(x for x in ar.regions if x.type == 'WINDOW'); v = ar.spaces[0]
        v.region_3d.view_perspective = 'CAMERA'; R['vue'] = [r.width, r.height]
        for kind in ('SOLID', 'RENDERED'):
            if kind == 'RENDERED':
                for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
                    try: sc.render.engine = e; break
                    except TypeError: pass
            v.shading.type = kind
            with bpy.context.temp_override(window=w, screen=w.screen, area=ar, region=r):
                for _ in range(20): bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=1); time.sleep(.5 if kind == 'RENDERED' else 0)
                t = time.time()
                for k in range(20): city.look(*city.fly(0.4 + k * .02)); bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=1)
                R[kind.lower() + '_images_par_s'] = round(20 / (time.time() - t), 1)
                bpy.ops.screen.screenshot(filepath=os.path.join(out, f'interface-{kind.lower()}.png'))
        done(); bpy.ops.wm.quit_blender()
    bpy.app.timers.register(go, first_interval=3)
