"""Where things are on the screen, for the overlays: the live profile of the wave at one place of the crest, its control points, and the top of the wave. Read from the same nodes as the render.
python track.py B  ->  captures/track-film.json"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, bpy
import scene as SC, ribs, profiles as PR, importlib
PL = importlib.import_module(os.environ.get('PLAN', 'film'))
Y = 7.0  # metres along the crest
def project(P, at, to, fov, w=1080, h=1920):
    at, to = np.array(at), np.array(to); f = to - at; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); d = np.asarray(P) - at; z = d @ f; k = h / 2 / np.tan(np.radians(fov) / 2); return np.stack([w / 2 + d @ r / z * k, h / 2 - d @ u / z * k], -1)
def main():
    p = SC.params(sys.argv[1] if len(sys.argv) > 1 else 'B'); p['coast']['grass_on'] = 0; S = SC.Scene(p, 5., 'B'); W = p['wave']; R = ribs.Ribs(S.tree, [Y - .1, Y, Y + .1], us=np.linspace(3, 23, 260)); R.ob.hide_render = True; u = np.linspace(3, 23, 260); out = []
    for f in range(PL.N):
        t = f / PL.FPS; V = R.points(Wave=PL.wave(t), Chop=0., Foam=0., Height=W['height'], Position=W['position'], Time=getattr(PL, 'tau', float)(t), Peel=PL.peel(t), Flow=PL.flow(t))[:, 1]; me = R.src.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; st = np.empty(len(me.vertices), np.float32); me.attributes['stage'].data.foreach_get('value', st); st = float(st.reshape(R.nu, 3)[0, 1])
        C = PR.curve(u, st); k = (u > 5) & (u < 11.5); b, a = np.polyfit(C[k, 0], V[k, 0], 1); m = C[:, 1] > .02; c = float((V[m, 2] / C[m, 1]).mean()) if m.any() else W['height']; s = int(min(st, 4.999)); q = PR.cr(np.array(st - s)); K = sum(q[i] * PR.P[np.clip(s + i - 1, 0, 5)] for i in range(4)); K3 = np.c_[a + b * K[:, 0], np.full(len(K), Y), c * K[:, 1]]; cam = PL.camera(t); top = V[np.argmax(V[:, 2])]
        out.append({'stage': round(st, 3), 'line': project(V[::4], *cam).round(1).tolist(), 'points': project(K3[4:23], *cam).round(1).tolist(), 'top': project(top[None], *cam)[0].round(1).tolist(), 'height': round(float(V[:, 2].max()), 2)})
    json.dump({'y': Y, 'frames': out}, open(f'{HERE}/captures/track-{PL.__name__}.json', 'w')); print('hauteur à', Y, 'm :', [q['height'] for q in out][::30])
if __name__ == '__main__': main()
