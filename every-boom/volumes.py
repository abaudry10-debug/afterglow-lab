"""Rend les volumes image par image (feu, fumée, poussière, et leur reflet dans l'eau), pour que le montage n'ait plus qu'à les poser.
    python volumes.py 14            toutes les images de la version 14 → film/vol/v14/0000.npz …
    python volumes.py 16 10,40,90 .32 4    quelques images, simulation à 32 %, une image calculée sur 4 pixels
Reprend où il s'est arrêté. Chaque fichier : a (rgb linéaire + transmittance), r (reflet), box, E (lumière du feu par hauteur)."""
import os, sys, time
import numpy as np, cv2
import plan as P, volume as V, boom as Bm, sky, fx
from plates import SKY, FIRE, FIREF
F4 = np.float32; HERE = os.path.dirname(os.path.abspath(__file__)); FILM = os.path.join(HERE, '..', 'film', 'every-boom'); OUT = f'{FILM}/vol'; PL = f'{FILM}/plates'
WZ = {14: -.052, 15: -.052, 16: .012}          # hauteur de l'eau
SKYC = dict(jour=(.50, .65, .92), apresmidi=(.49, .63, .85), couchant=(.37, .29, .35), soir=(.35, .29, .39), nuit=(.19, .15, .22), finale=(.20, .16, .26)); SKYC['or'] = (.55, .61, .76)
GND = {9: (.35, .24, .16), 10: (.35, .24, .16), 11: (.33, .22, .14), 12: (.36, .20, .11), 13: (.20, .10, .06), 14: (.12, .06, .05), 15: (.03, .02, .03), 16: (.03, .02, .03)}


def look(lv):
    q = sky.SKIES[SKY[lv]]; el, az = np.radians(max(q['el'], 1.5)), np.radians(q['az']); L = dict(sun=(np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)), csun=tuple(np.array(q['sun']) * q['e'] * 1.05), csky=tuple(np.array(SKYC[SKY[lv]]) * 1.2), cgnd=GND[lv])
    if lv == 10: L.update(fx.BALL)
    if lv in (11, 12, 13): L.update(ext=5.0, kfire=4., efire=2.8, gs=1.1, detail=1.8)
    if lv in (14, 15): L.update(ext=4.6, kfire=4., efire=2.8, gs=1.2, detail=2.2, ext_dust=1.6)
    if lv == 15: L.update(csun=(.10, .07, .09), csky=(.42, .34, .52))
    if lv == 16: L.update(sun=(-.35, .9, .12), csun=(.35, .20, .16), csky=(.55, .60, .95), cgnd=(.10, .05, .03), ext=3.6, ext_dust=.8, kfire=2.0, gs=2.4, efire=1.5, glow=1.6, detail=3.2, tmod=.24, smod=.45)
    return V.Look(**L)
def nframes(lv): return len(Bm.times(lv)) if lv > 10 else round((P.B[lv] - P.B[lv - 1]) * 30) + 4
def fields(lv, i, res=1.):
    if lv == 10: return fx.ball((i + .5) / 30)
    S, T, D, o, dx = Bm.load(lv, i, res); return S, T, D, o + (np.array(P.EXP) if lv < 16 else 0), dx
def motion(lv):
    """mouvement d'ensemble du nuage : centre et taille au fil du temps (le grain du détail le suit)"""
    f = f'{OUT}/masse-{lv}.npy'
    if os.path.exists(f): return np.load(f)
    R = []; res = .32 if lv == 16 else 1.; T_ = Bm.times(lv)
    for i in range(2, len(T_), 3):
        S, T, D, o, dx = Bm.load(lv, i, res); m = S * (T > .02); M = m.sum() + 1e-6; mz, mx = m.sum((0, 1)), m.sum((1, 2)); z, x = (np.arange(len(mz)) + .5) * dx + o[2], (np.arange(len(mx)) + .5) * dx + o[0]; cx = (mx * x).sum() / M; R.append((T_[i], cx, np.sqrt((mx * (x - cx) ** 2).sum() / M), z[np.searchsorted(np.cumsum(mz) / M, .97)]))
    R = np.array(R); u = np.log(R[:, 0]); F = np.stack([np.polyval(np.polyfit(u, R[:, k], 3), u) for k in (1, 2, 3)], 1); R = np.concatenate([R[:, :1], F], 1); os.makedirs(OUT, exist_ok=True); np.save(f, R); return R
def follow(lk, lv, i):
    M = motion(lv); t = Bm.times(lv)[i]; cx, sx, top = (np.interp(t, M[:, 0], M[:, k]) for k in (1, 2, 3)); j = len(M) // 3; f = 7. if lv == 16 else 20.; e = np.array(P.EXP) if lv < 16 else np.zeros(3); lk.nc = (cx + e[0], e[1], 0.); lk.nk = (f * M[j, 2] / sx, f * M[j, 2] / sx, f * M[j, 3] / top)
    if lv in (13, 14, 15): k = P.sm((i - 12) / 28); lk.tscale = 1 + (lv - 12) * .16 * k; lk.ext *= 1 - .35 * k
    if lv == 16: k = P.sm((i - 78) / 95); lk.tscale = 1 + .55 * k; lk.ext = 3.6 - .9 * k      # au ralenti, le feu refroidit moins vite : la fin reste incandescente
    return lk
def bands(T, o, dx, lk, H):
    """lumière totale émise, rangée selon les trois hauteurs de lampe du décor"""
    t = V.down(np.clip(T, 0, 2), 4); e = V.fire_ramp()[(t / 2 * 1023).astype(int)] * np.clip((t - .12) * 3, 0, 1)[..., None]; z = o[2] + (np.arange(t.shape[2]) + .5) * dx * 4; Z = e.sum((0, 1)) * (dx * 4) ** 3 * lk.efire
    W = np.stack([np.interp(z, H, np.eye(3)[i]) for i in range(3)]); return W @ Z


def one(lv, i, res=1., sc=1.5, pos=None):
    lk = look(lv) if lv == 10 else follow(look(lv), lv, i); fin = lv == 16; c = P.CAMF if fin else P.CAM; S, T, D, o, dx = fields(lv, i, res); W, H = round(P.W / sc), round(P.H / sc); lit = V.light(S, T, D, dx, lk); cam = V.camera(c['pos'], c['f'], c['cy'], c['cx'])
    if pos is None: pos = np.load(f'{PL}/v{lv:02d}-pos.npy'); 
    al = np.load(f'{PL}/v{lv:02d}-ciel.npy', mmap_mode='r')[..., 3]; al = np.asarray(al).astype(F4); q = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_NEAREST); pz, d = q(pos[..., 2]), q(pos[..., 1]) - F4(c['pos'][1]); a = q(al); dep = np.where(a > .5, np.maximum(d, .5), 1e9).astype(F4)
    # le cadre utile : la boîte du volume projetée
    n = np.array(S.shape); C = np.array([[o[k] + (n[k] * dx if b >> k & 1 else 0) for k in range(3)] for b in range(8)]); C[:, 1] = np.maximum(C[:, 1], c['pos'][1] + 2.5); X = c['cx'] + (C[:, 0] - c['pos'][0]) / (C[:, 1] - c['pos'][1]) * c['f']; Y = c['cy'] - (C[:, 2] - c['pos'][2]) / (C[:, 1] - c['pos'][1]) * c['f']
    x0, x1 = max(0, int(X.min() / sc) - 1), min(W, int(X.max() / sc) + 2); y0, y1 = max(0, int(Y.min() / sc) - 1), min(H, int(Y.max() / sc) + 2); box = np.array([x0, y0, x1, y1])
    im, _ = V.render(S, T, D, o, dx, cam, lk, box=tuple(box * sc), sc=sc, depth=np.ascontiguousarray(dep[y0:y1, x0:x1]), lit=lit); E = bands(T * F4(lk.tscale), o, dx, lk, [f[0][2] for f in (FIREF if fin else FIRE)]); R = {'a': im.astype(np.float16), 'box': box * sc, 'E': E}
    if lv in WZ:                               # le reflet : la même scène vue par une caméra symétrique sous l'eau
        w = (np.abs(pz - WZ[lv]) < .006) & (a > .5); s2 = 2; w = cv2.dilate(w.astype(np.uint8), np.ones((5, 5)))[::s2, ::s2] > 0; ys, xs = np.flatnonzero(w.any(1)), np.flatnonzero(w.any(0))
        if len(ys):
            m = dict(cam, pos=np.array([c['pos'][0], c['pos'][1], 2 * WZ[lv] - c['pos'][2]]), R=cam['R'] * np.array([1, -1, 1])); rb = np.array([xs[0], ys[0], xs[-1] + 1, ys[-1] + 1]); k = sc * s2; de = np.where(w, 1e9, -1).astype(F4)[rb[1]:rb[3], rb[0]:rb[2]]; r, _ = V.render(S, T, D, o, dx, m, lk, box=tuple(rb * k), sc=k, depth=np.ascontiguousarray(de), lit=lit); R['r'] = r.astype(np.float16); R['rbox'] = rb * k
    return R


if __name__ == '__main__':
    lv = int(sys.argv[1]); fr = eval(f'({sys.argv[2]},)') if len(sys.argv) > 2 else range(nframes(lv)); res = float(sys.argv[3]) if len(sys.argv) > 3 else 1.; sc = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5; d = f"{OUT}/v{lv}" + ('' if res == 1 else '-essai'); os.makedirs(d, exist_ok=True); pos = np.load(f'{PL}/v{lv:02d}-pos.npy'); wait = 0
    for i in fr:
        f = f'{d}/{i:04d}.npz'
        if os.path.exists(f) and res == 1: continue
        src = f"{Bm.DIR}/v{lv}{'' if res == 1 else f'@{round(res * 100)}'}"; t = time.time()
        while lv > 10 and res == 1 and not (os.path.exists(f'{src}/{i + 1:04d}.npz') or i == nframes(lv) - 1 and os.path.exists(f'{src}/{i:04d}.npz') and time.time() - os.path.getmtime(f'{src}/{i:04d}.npz') > 5): time.sleep(5)   # suit la simulation en cours
        t = time.time(); R = one(lv, i, res, sc, pos); np.savez(f + '.tmp.npz', **R); os.replace(f + '.tmp.npz', f)
        if i % 10 == 0 or len(fr) < 9: print(lv, i, R['a'].shape, R['E'].sum(1).round(2) if 0 else R['E'][:, 0].round(2), round(time.time() - t, 1), 's', flush=True)
