# La vraie fenêtre de Blender pour la version « outils ».   VUE=1 : une grande vue 3D, réglée sur la caméra du film (fil de fer) ; sinon l'éditeur de nœuds en grand (../v3/studio3.py). Pilotée par film6.py.
import bpy, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] + [os.path.join(HERE, '..', q) for q in ('v3', 'v2', '')]
import studio3 as S3, vue6
G = S3.G; G['V'] = vue6; vue6.G = G
if os.environ.get('VUE'):
    def setup():
        w = S3.win(); scr = w.screen; keep = max(scr.areas, key=lambda a: a.width * a.height)
        for _ in range(8):
            o = next((a for a in scr.areas if a != keep), None)
            if not o: break
            with bpy.context.temp_override(window=w, screen=scr, area=o, region=o.regions[0]): bpy.ops.screen.area_close()
            keep = max(scr.areas, key=lambda a: a.width * a.height)
        G['top'] = G['low'] = keep; keep.type = 'VIEW_3D'
        import stages; G['S'] = stages; stages.G = G; stages.init(); vue6.start(); print([(a.type, a.width, a.height) for a in scr.areas], flush=True)
    S3.setup = setup
