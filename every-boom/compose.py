"""Assemble chaque image du clip : décor éclairé par le feu, explosion, débris, onde de choc, Pixel, textes.
    python compose.py film 0 3          une image sur trois à partir de la 0 → film/images/00000.jpg …
    python compose.py vues 12,45,600 planche.jpg [.25]     une planche de contrôle"""
import functools, math, os, sys, time
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import plan as P, volume as V, fx, flat, sky
from plates import SKY, CROP, CROPB
cv2.setNumThreads(1); F4 = np.float32; HERE = os.path.dirname(os.path.abspath(__file__)); FILM = os.path.join(HERE, '..', 'film', 'every-boom'); PL, VO = f'{FILM}/plates', f'{FILM}/vol'
W, H = P.W, P.H; C0 = (573., 1105.); CF = (540., 1050.)
KF = {7: 5., 8: 5., 9: 7., 10: 7., 11: 8., 12: 8., 13: 7., 14: 6., 15: 4.6, 16: 125.}                          # force de la lueur sur le décor
TINT = {7: (1.32, 1.10, .98), 8: (1.12, 1.05, 1.)}                 # petits étalonnages du décor
EXPO = {7: .80, 8: .82, 9: 1.16, 10: 1.08, 11: 1., 12: 1.02, 13: 1.05, 14: 1.12, 15: 1.15, 16: 1.12}
SHAKE = [3, 4, 5, 6, 7, 8, 8, 9, 9, 10, 11, 12, 14, 15, 17, 20]
up = lambda a, w=W, h=H, m=cv2.INTER_LINEAR: cv2.resize(a, (w, h), interpolation=m)
yy, xx = np.mgrid[0:H, 0:W].astype(F4) + F4(.5)


# ── ce qui est chargé une fois ──
@functools.lru_cache(4)
def plate(lv, avant=False):
    n = f"{PL}/v{lv:02d}{'a' if avant else ''}"; a = np.load(n + '-ciel.npy').astype(F4)
    if a.shape[0] != H and lv > 6: a = up(a)
    al = np.clip(a[..., 3:], 0, 1); x = a[..., :3] * np.array(TINT.get(lv, (1, 1, 1)), F4) + backdrop(lv) * (1 - al) if lv > 6 else a; L = None if avant or lv == 6 else [(up(q) if q.shape[0] != H else q).astype(np.float16) for q in ((np.load(f'{n}-{i}.npy').astype(F4)[..., :3] if os.path.exists(f'{n}-{i}.npy') else a[..., :3] * 0) for i in range(3))]; pos = np.load(n + '-pos.npy'); pos = up(pos, m=cv2.INTER_NEAREST) if pos.shape[0] != H and lv > 6 else pos
    return x, L, al[..., 0], pos
@functools.lru_cache(4)
def backdrop(lv):
    """le ciel : dégradé et nuages en polygones (7), petite image étirée comme en 2004 (8), vrai ciel (9 et plus)"""
    if lv > 8: return np.load(f'{HERE}/cache/fond-{SKY[lv]}.npy').astype(F4)
    if lv == 8: a = np.load(f'{HERE}/cache/fond-jour.npy').astype(F4); a = cv2.resize(a, (120, 213), interpolation=cv2.INTER_AREA); a = np.round(np.sqrt(np.clip(a, 0, 2)) * 26) / 26; return up((a * a).astype(F4))
    k = np.clip(yy / 1130, 0, 1)[..., None]; a = np.array([.07, .32, 1.0], F4) * (1 - k) + np.array([.80, 1.15, 1.45], F4) * k; im, al = clouds(1.25); return a * (1 - al) + im
@functools.lru_cache(2)
def clouds(gain, flat_=False):
    V_, F_ = fx.ico(1); r = np.random.default_rng(4); L = []; sd = np.array([.5, -.45, .74])
    for cx, cy, s in ((230, 520, 1.25), (800, 650, .95), (420, 860, .62), (930, 330, .8)):
        for i in range(6):
            u = (i - 2.5) / 2.5; c = np.array([cx + u * 150 * s, 0, cy + abs(u) * 26 * s + r.uniform(-8, 8)]); R = (92 - 46 * abs(u)) * s * r.uniform(.85, 1.1); Q = V_ @ fx.rotm(i, i * 2, i * 3).T * R * [1.15, 1, .72]; q = np.stack([c[0] + Q[:, 0], c[2] - np.maximum(Q[:, 2], -.28 * R)], 1)
            for f in F_:
                n = np.cross(Q[f[1]] - Q[f[0]], Q[f[2]] - Q[f[0]]); n = n / np.linalg.norm(n)
                if n[1] < 0: L.append((Q[f, 1].mean(), q[f], np.array([.95, .98, 1.02]) * (gain * (.52 + .42 * max(0, n @ sd) + .12 * n[2]) if not flat_ else 1. if n @ sd > .25 else .86)))
    im, al = fx.paint(L, W * 2, H * 2, 2.); im, al = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA), cv2.resize(al, (W, H), interpolation=cv2.INTER_AREA)[..., None]; return im, al
@functools.lru_cache(3)
def dog(lv): z = np.load(f'{PL}/v{lv:02d}-perso.npz'); d = {k: z[k] for k in z.files}; d['ix'] = {int(f): i + 1 for i, f in enumerate(d['frames'])}; return d
@functools.lru_cache(3)
def can(lv): z = np.load(f'{PL}/v{lv:02d}-baril.npz'); return {k: z[k] for k in z.files}
@functools.lru_cache(20)
def energy(lv):
    """lumière du feu, image par image et par hauteur, ramenée à un maximum de 1"""
    if lv < 10: s = (np.arange(60) + .5) / 30; e = np.exp(-s / (.30 if lv == 9 else .34)) * np.minimum(1, s / .05); return np.stack([e * np.exp(-s * 1.5), e * .8 * np.minimum(1, s / .2), e * .3 * np.minimum(1, s / .5)], 1)
    d = f'{VO}/v{lv}'; f = sorted(q for q in os.listdir(d) if q[:4].isdigit() and 'tmp' not in q); E = np.array([np.load(f'{d}/{q}')['E'][:, 0] for q in f]); E = E / E.sum(1).max(); return (E.sum(1, keepdims=True) + 1e-6) ** (-.5 if lv == 16 else -.3) * E
def vol(lv, i):
    d = f'{VO}/v{lv}'
    for k in range(i, -1, -1):                 # (aperçus : dernière image déjà calculée)
        if os.path.exists(f'{d}/{k:04d}.npz'): z = np.load(f'{d}/{k:04d}.npz'); return {q: z[q] for q in z.files}
def paste(z, a='a', box='box'):
    b = np.round(z[box]).astype(int); q = z[a].astype(F4); y0, x0, y1, x1 = max(b[1], 0), max(b[0], 0), min(b[3], H), min(b[2], W); return cv2.resize(q, (b[2] - b[0], b[3] - b[1]), interpolation=cv2.INTER_CUBIC)[y0 - b[1]:y1 - b[1], x0 - b[0]:x1 - b[0]], np.s_[y0:y1, x0:x1]
def bump(x): return np.exp(-x * x)


# ── lumière d'optique ──
def bloom(x, k=1.):
    q = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA); q = np.minimum(q, 24); o = np.zeros_like(q); s = 0
    for sg, w in ((1.6, .05), (6, .035), (18, .028), (60, .022)):
        w *= k; s += w; f = max(1, int(sg / 3)); m = cv2.resize(q, (W // 4 // f, H // 4 // f), interpolation=cv2.INTER_AREA); o += w * cv2.resize(cv2.GaussianBlur(m, (0, 0), sg / f, borderType=cv2.BORDER_REPLICATE), (W // 4, H // 4), interpolation=cv2.INTER_CUBIC)
    return x * F4(1 - s) + up(o)
def flare(x, e, c):
    """le reflet d'objectif des jeux de 2004 : halo, étoile, pastilles alignées sur le centre"""
    if e < .03: return
    d = np.hypot(xx[::2, ::2] - c[0], yy[::2, ::2] - c[1]); a = np.arctan2(yy[::2, ::2] - c[1], xx[::2, ::2] - c[0]); g = np.exp(-d / 85) * 1.5 + .75 * np.exp(-d / 230) * np.abs(np.cos(a * 3 + .3)) ** 26 + .30 * bump((d - 300) / 13); o = g[..., None] * np.array([1., .75, .42], F4)
    for k, r, q in ((.45, 46, (.35, .30, .10)), (.75, 26, (.15, .32, .22)), (1.25, 78, (.12, .20, .34)), (1.6, 38, (.36, .18, .10)), (1.95, 130, (.13, .10, .24))):
        X, Y = c[0] + (540 - c[0]) * 2 * k + 120 * k, c[1] + (760 - c[1]) * k; m = np.clip((r - np.hypot(xx[::2, ::2] - X, yy[::2, ::2] - Y)) / 3, 0, 1); o += (m * (.55 + .45 * np.clip(np.hypot(xx[::2, ::2] - X, yy[::2, ::2] - Y) / r, 0, 1) ** 3))[..., None] * np.array(q, F4)
    x += up(o.astype(F4)) * F4(e)


def game(x, ex): x = np.maximum(x * ex, 0); return (x / (1 + x ** 4) ** F4(.25)) ** F4(1 / 2.2)     # pas de courbe de film avant la version 9 : couleurs franches des jeux


# ── une version à un instant ──
def v6(n):
    lv, i = 6, n - round(P.B[5] * 30); x, _, _, _ = plate(6); s = (i + .5) / 30; h, w = x.shape[:2]; y = (np.arange(h) + .5) / h * P.H; k = np.clip(y / 1130, 0, 1)[:, None, None]; g = np.array([.16, .42, .92]) * (1 - k) + np.array([.62, .84, .98]) * k; al = x[..., 3:] > .5; ci, ca = clouds(1., True); g = np.where(ca[2::4, 2::4] > .5, ci[2::4, 2::4], g); im = np.where(al, np.clip(x[..., :3], 0, 1) ** (1 / 2.2), g).astype(F4)
    if 0 <= s < 1.2: d = np.hypot((np.arange(w) + .5) * 4 - C0[0], ((np.arange(h) + .5) * 4 - 1250)[:, None] * 1.6); im += np.where(al, 1, .25) * (np.exp(-d / 330) * .55 * math.exp(-s * 3.2))[..., None] * np.array([1., .62, .22], F4); q, a = fx.paint(fx.shards(s), w, h, .25); im = np.where(a[..., None] > 0, q, im)
    im = actors(im, lv, n, np.zeros(3), .25); b = np.tile(flat.BAY, (h // 4 + 1, w // 4 + 1))[:h, :w, None]; im = np.floor(np.clip(im, 0, 1) * 23 + b) / 23; return np.repeat(np.repeat(im, 4, 0), 4, 1).astype(F4)[:H, :W]


def actors(x, lv, n, w, k=1.):
    """le baril qui tombe, puis Pixel sur son bouton (image linéaire ; déjà en couleurs d'écran pour la version 6)"""
    t = n / 30; nb = P.B[lv]; T = (lambda a: np.clip(a, 0, 1) ** (1 / 2.2)) if lv == 6 else lambda a: a; ww = F4(w.sum() / 3); z = P.barrel(t) if t < nb - 1e-6 and lv < 15 else None; lit = lambda q, m: (q['ciel'][m] if 'ciel' in q else 0).astype(F4)[..., :3] + (q['feu'][m].astype(F4)[..., :3] * ww if 'feu' in q else 0)
    if z is not None:
        q = can(lv); m = q['mask']; c1 = q['ciel1'].astype(F4)[..., :3] + (q['feu1'].astype(F4)[..., :3] * ww if 'feu1' in q else 0); c0 = q['ciel0'].astype(F4)[..., :3] + (q['feu0'].astype(F4)[..., :3] * ww if 'feu0' in q else 0); x0, y0 = round(CROPB[0] * k), round(CROPB[1] * k); h, wd = m.shape; dy = int(round(z * 1484 / 10.1 * k)); sh = max(0, 1 - z / 1.6)
        if sh > 0: S = np.s_[y0:y0 + h, x0:x0 + wd]; r = np.clip((c1 + .002) / (c0 + .002), .2, 1.2); r = cv2.GaussianBlur(np.where(m[..., None], 1, r).astype(F4), (0, 0), 3 * k + .4); x[S] *= 1 + (r - 1) * F4(sh)
        a, c = soft(m, c1, k); vel = 0 if z < .2 else 9.5 * 2 * math.sqrt(max(0, 1 - z / 9.5)) / .4 / 30 * 147 * k * .5
        if vel > 3 and lv > 8: f = np.ones((int(vel) | 1, 1), F4); f /= f.sum(); p = int(vel); a = np.pad(a, ((p, p), (0, 0), (0, 0))); c = np.pad(c, ((p, p), (0, 0), (0, 0)), 'edge'); c = cv2.filter2D(c * a, -1, f); a = cv2.filter2D(a, -1, f)[..., None]; c = c / np.maximum(a, 1e-3); dy += p; h += 2 * p
        a0 = y0 - dy; j0, j1 = max(0, -a0), min(h, x.shape[0] - a0)
        if j1 > j0: S = np.s_[a0 + j0:a0 + j1, x0:x0 + wd]; x[S] = x[S] * (1 - a[j0:j1]) + T(c[j0:j1]) * a[j0:j1]
    d = dog(lv); i, j = n - round(P.B[lv - 1] * 30), n - round(nb * 30); f = d['ix'].get(j if -19 <= j < 0 and lv < 15 else min(j, 14) if j >= 0 and lv < 15 else min(max(i, 0), 15), d['ix'][15]); m = d['mask'][f]; c, c0 = lit(d, f), lit(d, 0); h, wd = m.shape; x0, y0 = round(CROP[0] * k), round(CROP[1] * k); S = np.s_[y0:y0 + h, x0:x0 + wd]
    r = np.where(cv2.dilate(m.astype(np.uint8), np.ones((3, 3)))[..., None] > 0, 1, np.clip((c + .004) / (c0 + .004), .15, 1.3)).astype(F4); r = cv2.GaussianBlur(r, (0, 0), 3.5 * k + .3); x[S] *= r; a, c = soft(m, c, k); x[S] = x[S] * (1 - a) + T(c) * a; return x
def soft(m, c, k=1.):
    """bord lissé d'un objet découpé : les couleurs du bord sont prises vers l'intérieur"""
    if k < 1: return m[..., None].astype(F4), c
    f = m.astype(F4); e = cv2.erode(f, np.ones((3, 3))); a = cv2.GaussianBlur(f, (0, 0), .8); w = cv2.GaussianBlur(e, (0, 0), 1.6); q = cv2.GaussianBlur(c * e[..., None], (0, 0), 1.6) / np.maximum(w, 1e-3)[..., None]; e = e[..., None]; a = np.clip(a * 1.9 - .72, 0, 1)[..., None]; return a, c * e + np.where(w[..., None] > 1e-3, q, c) * (1 - e)


def scene(lv, n):
    """la version lv à l'image n, en couleurs d'écran 0-1"""
    t = n / 30
    if lv < 5: return flat.frame(lv, t).astype(F4) / 255
    if lv == 5:                                   # l'explosion simulée réduite à un petit dessin animé : gros pixels, peu de détails, dissipée en tramé
        i = n - round(P.B[4] * 30); z = vol(11, round(12 * (1 - math.exp(-i / 6)))) if i >= 0 else None
        if z is None: return flat.frame(5, t).astype(F4) / 255
        q = np.zeros((H, W, 4), F4); q[..., 3] = 1; a, S = paste(z); q[S] = a; q = cv2.GaussianBlur(cv2.resize(q, (270, 480), interpolation=cv2.INTER_AREA), (0, 0), 1.5); k = .8 + .05 * P.sm(i / 25); q = cv2.warpAffine(q, np.float32([[k, 0, C0[0] / 4 * (1 - k)], [0, k, 298 * (1 - k) - 1.1 * max(0, i - 8)]]), (270, 480), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 1))
        q = cv2.resize(cv2.resize(q, (135, 240), interpolation=cv2.INTER_AREA), (270, 480), interpolation=cv2.INTER_NEAREST); al = 1 - q[..., 3]; hot = 1 - .55 * P.sm((i - 6) / 16); return flat.frame(5, t, (V.film(q[..., :3] * F4(hot) / np.maximum(al, .05)[..., None], 1.1), al * F4(1 - P.sm((i - 13) / 21)))).astype(F4) / 255
    if lv == 6: return v6(n)
    fin = lv == 16; i = n - round(P.B[lv - 1] * 30); s = (i + .5) / 30; cam = P.CAMF if fin else P.CAM; ce = CF if fin else C0; sr = P.simt(s) if fin and s > 0 else s; on = i >= 0; x, L, al, pos = plate(lv, fin and not on); x = x.copy(); w = np.zeros(3); wz = -.052 if lv < 16 else .012
    if on: E = energy(lv); w = E[min(i, len(E) - 1)] * KF[lv]; fl = math.exp(-s / .055) * .9; w = w + np.array([1., .7, .3]) * fl * KF[lv]; x += sum(q * F4(a) for q, a in zip(L, w))
    if on and lv >= 11:                           # le ventre des nuages et la brume prennent la couleur du feu
        q = np.hypot(xx[::4, ::4] - ce[0], (yy[::4, ::4] - ce[1]) * .8) / (900 if fin else 760); e = min(1.3, float(E[min(i, len(E) - 1)].sum()) + fl * .5); g = up(np.exp(-q * 2.2).astype(F4))[..., None] * F4(e * {11: .25, 12: .35, 13: .5, 14: .8, 15: 1., 16: 1.}[lv]); sk = (1 - al)[..., None]; lum = x.mean(-1, keepdims=True)
        x += g * (sk * lum * np.array([1.9, .62, .12], F4) + np.array([.105, .036, .008], F4) * (sk * .8 + .2 + .8 * np.clip((pos[..., 1:2] - 25) / 120, 0, 1) * (1 - sk)))
    z = vol(lv, i) if lv >= 10 and on else None; wat = None
    if lv >= 14: wat = ((np.abs(pos[..., 2] - wz) < .006) & (al > .5)).astype(F4)
    ring = None
    if lv >= 13 and on: v = 62. if fin else 30.; r = v * sr ** .92; ring = (r / (34. if fin else 11.) * cam['f'], r, math.exp(-sr * (2.2 if fin else 5.)))
    if wat is not None:                        # l'eau : l'explosion s'y reflète, et l'onde de choc la fait frissonner
        d = np.maximum(pos[..., 1] - cam['pos'][1], 1.); dist = np.hypot(pos[..., 0], pos[..., 1]); rp = np.sin(pos[..., 1] * 9 + np.sin(pos[..., 0] * 5.1 + t * 2) * 1.6 + t * 3.1) * .35
        if ring: rp = rp + 3.2 * np.sin((dist - ring[1]) * 3.4) * np.where(dist < ring[1], np.exp(-(ring[1] - dist) / 9), 0) * math.exp(-sr * .9)
        off = (rp * wat * (26 if fin else 14) / d).astype(F4); x = cv2.remap(x, xx - F4(.5), yy - F4(.5) + off * 1.6, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        M = mirror(n, w, pos, al, wz, off) if fin else None
        if z is not None and 'r' in z:
            q = np.zeros((H, W, 4), F4); q[..., 3] = 1; a, S = paste(z, 'r', 'rbox'); q[S] = a; q = cv2.GaussianBlur(q, (0, 0), sigmaX=1.2, sigmaY=3.0); q = cv2.remap(q, xx - F4(.5) + off * .7, yy - F4(.5) + off * 3.2, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            fr = fresnel(d, cam['pos'][2] - wz, wat)
            if M is not None: q[..., 3:] = 1 - (1 - q[..., 3:]) * (1 - M[0]); q[..., :3] *= 1 - M[0]
            x = x * (1 - fr * (1 - q[..., 3:])) + q[..., :3] * fr
        if M is not None: x = x * (1 - M[0] * wat[..., None] * F4(.75)) + M[1] * fresnel(d, cam['pos'][2] - wz, wat)
    if lv == 7 and on and s < 1.45: q, a = fx.paint(fx.lowpoly(s), W * 2, H * 2, 2.); q, a = cv2.resize(q, (W, H), interpolation=cv2.INTER_AREA), cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)[..., None]; x = x * (1 - a) + q
    if lv in (8, 9) and on and s < 1.6: q, tr = fx.particles(s, lv); x = x * tr[..., None] + q
    if z is not None: a, S = paste(z); x[S] = x[S] * np.clip(a[..., 3:], 0, 1) + np.maximum(a[..., :3], 0)
    if on:                                     # étincelles, tôles, poussières brûlantes
        if fin:
            R = P.rate(s); fx.sparks(x, sr, 1500, 160, cam, (0, 0, 3.), (12, 52), 2.0, .028, 1.1, R, 1.); q, a = fx.debris(sr, 190, 161, cam, (0, -.5, 2.6), (10, 36), 2.2, R, .36, .28); x = x * (1 - a[..., None]) + q
            for k, tp in enumerate(P.POPS):
                if s > tp: fx.sparks(x, sr - P.simt(tp), 420, 170 + k, cam, (((-3.9, -1, 1.2), (4.4, -.4, 1.3), (-1.6, -1.6, 1.2), (2.3, -1.3, 1.3))[k]), (9, 36), 1.8, .028, 1.1, R, 1.)
        elif lv >= 8: fx.sparks(x, s, {8: 60, 9: 90, 10: 110, 11: 160, 12: 460, 13: 520, 14: 640, 15: 900}[lv], lv, cam, (.25, -.1, .8), (5, 17), 1., .024, 1. if lv > 11 else .7)
        if 12 <= lv < 16: q, a = fx.debris(s, {12: 60, 13: 60, 14: 70, 15: 80}[lv], lv, cam); x = x * (1 - a[..., None]) + q
    if ring and ring[2] > .02:                 # l'onde de choc courbe la lumière derrière elle
        d = np.hypot(xx - ce[0], (yy - (cam['cy'] + 10)) * 1.0); wd = 26 + ring[0] * .035; u = (d - ring[0]) / wd; k = (u * np.exp(-u * u)).astype(F4) * F4((34 if fin else 30) * ring[2] ** .5) / np.maximum(d, 1); sky_ = np.clip((cam['cy'] + 40 - yy) / 60, 0, 1); k *= sky_; x = cv2.remap(x, xx - F4(.5) + k * (xx - ce[0]), yy - F4(.5) + k * (yy - cam['cy']), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); x = x * (1 + (bump(u * 1.3) * sky_ * .30 * ring[2] ** .6)[..., None]) + (bump((u + .5) * 1.1) * sky_ * .045 * ring[2])[..., None]
    if not fin: x = actors(x, lv, n, w)
    else: x = hero(x, n, w)
    if lv >= 15 and on: fx.embers(x, sr if fin else s, 85 if fin else 60, 5, cam, ((-3.2, -31.2, 0), (3.2, -20, 6.)) if fin else ((-2.4, -9.8, 0), (2.4, -4, 4.4)), P.sm((s - .35) / 1.1) * (.9 if fin else .7), (.006, .018) if fin else (.004, .012), .9, .5)
    e = float(w.sum()) / KF[lv] if on else 0
    if on: g = math.exp(-s / .045) * (1.6 if lv > 8 else 1.0); d = np.hypot(xx - ce[0], (yy - (cam['cy'] - (60 if fin else -40)))); x += (g * np.exp(-d / (210 if fin else 170)))[..., None].astype(F4) * np.array([5., 3.6, 2.0], F4)
    if lv == 8: flare(x, min(e, 1.1), (C0[0], 1000 - 120 * min(1, max(0, s))))
    x = bloom(x, {7: .3, 8: 1.3}.get(lv, 1.))
    if lv >= 14 and on: q = cv2.resize(x[..., :3], (W // 8, H // 8), interpolation=cv2.INTER_AREA); q = np.maximum(q - 3.2, 0); q = cv2.GaussianBlur(cv2.blur(cv2.blur(q, (95, 1)), (61, 1)), (0, 0), sigmaX=1, sigmaY=5); x += up(q) * np.array([.10, .055, .05], F4) * (1.4 if fin else 1)
    ex = EXPO[lv] * (1 + (.55 * math.exp(-s / .05) if on else 0)); 
    if fin: ex *= 1 - .10 * P.sm(s / 1.2) if on else .35 + .65 * P.sm((t - P.CUT) / .35)
    y = game(x, F4(ex)) if lv < 9 else V.film(x, F4(ex), 1.45 if lv < 13 else 1.5, 1.42)
    if lv >= 11: r2 = ((xx - 540) / 960) ** 2 + ((yy - 1000) / 1500) ** 2; y *= (1 - .22 * np.clip(r2, 0, 1) ** 1.2)[..., None]
    return y


def fresnel(d, h, wat):
    """part de lumière que l'eau renvoie, selon l'angle du regard"""
    ct = h / np.sqrt(d * d + h * h); return np.minimum((.02 + .98 * (1 - np.clip(ct, 0, 1)) ** 5) * wat * 1.25, 1)[..., None].astype(F4)
def mirror(n, w, pos, al, wz, off):
    """dernière scène : Pixel et son bouton, retournés dans l'eau (masque et couleurs)"""
    f = f'{PL}/v16-chien/{min(max(n, P.HERO[0]), P.HERO[1]):04d}.npz'
    if not os.path.exists(f): return None
    cam = P.CAMF; z = np.load(f); b = z['box']; m = z['mask']; h, wd = m.shape; ww = F4(w.sum() / 3 * .85); c = z['ciel'].astype(F4)[..., :3] + z['feu'].astype(F4)[..., :3] * ww; c = shade(c, n); a, c = soft(m, c); q = np.zeros((H, W, 4), F4); q[b[1]:b[1] + h, b[0]:b[0] + wd] = np.concatenate([c * a, a], 2)
    def flip(q, y): g = cam['cy'] + (cam['pos'][2] - wz) / (y - cam['pos'][1]) * cam['f']; return cv2.remap(q, xx - F4(.5) + off * .7, (2 * g - yy - F4(.5) - off * 3.2).astype(F4), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    r = flip(q, P.dogf(n / P.FPS + 1e-4)['y'] - .1); k = ((np.abs(pos[..., 0] - P.BTNF[0]) < .75) & (np.abs(pos[..., 1] - P.BTNF[1]) < .75) & (pos[..., 2] > .03) & (al > .5)).astype(F4); k = flip(k, P.BTNF[1] - .55)
    r = cv2.GaussianBlur(r, (0, 0), sigmaX=1.2, sigmaY=2.4); k = cv2.GaussianBlur(k, (0, 0), 1.6); return np.maximum(r[..., 3], k)[..., None], r[..., :3]
def shade(c, n):
    """les lunettes posées cachent la lueur des yeux qui dépassait d'un pixel en dessous"""
    g = P.dogf(n / P.FPS + 1e-4)['glass']; k = 0. if g is None else 1 - P.sm(g / .12)
    if k <= 0: return c
    q = np.clip((c[..., 1] / (c[..., 0] + .003) - 1.12) / .25, 0, 1).astype(F4); q = cv2.dilate(q, np.ones((3, 3)))[..., None] * F4(k); return c * (1 - q) + np.array([.010, .011, .014], F4) * q
def hero(x, n, w):
    """dernière scène : Pixel devant l'explosion"""
    f = f'{PL}/v16-chien/{min(max(n, P.HERO[0]), P.HERO[1]):04d}.npz'; r = f'{PL}/v16-chien/fond.npz'
    if not os.path.exists(f): return x
    z = np.load(f); b = z['box']; m = z['mask']; ww = F4(w.sum() / 3 * .85); R = refs(); B = R['box']; h, wd = m.shape; c = z['ciel'].astype(F4)[..., :3] + z['feu'].astype(F4)[..., :3] * ww; c = np.where(m[..., None], shade(c, n), c); c0 = R['c'][b[1] - B[1]:b[1] - B[1] + h, b[0] - B[0]:b[0] - B[0] + wd] + R['f'][b[1] - B[1]:b[1] - B[1] + h, b[0] - B[0]:b[0] - B[0] + wd] * ww; S = np.s_[b[1]:b[1] + h, b[0]:b[0] + wd]
    q = np.where(cv2.dilate(m.astype(np.uint8), np.ones((3, 3)))[..., None] > 0, 1, np.clip((c + .004) / (c0 + .004), .12, 1.5)).astype(F4); q = cv2.GaussianBlur(q, (0, 0), 2.2); e = np.ones((h, wd), F4); e[:8] = np.linspace(0, 1, 8)[:, None]; e[:, -8:] *= np.linspace(1, 0, 8)[None]; e[-8:] *= np.linspace(1, 0, 8)[:, None] if b[1] + h < H else 1; x[S] *= 1 + (q - 1) * e[..., None]; a, c = soft(m, c); x[S] = x[S] * (1 - a) + c * a; return x
@functools.lru_cache(1)
def refs(): z = np.load(f'{PL}/v16-chien/fond.npz'); return dict(box=z['box'], c=z['ciel'].astype(F4)[..., :3], f=z['feu'].astype(F4)[..., :3])


# ── textes ──
FN = '/usr/share/fonts/opentype/inter/InterDisplay-Black.otf'; FB = '/usr/share/fonts/opentype/inter/InterDisplay-ExtraBold.otf'; GOLD = (255, 210, 63)
@functools.lru_cache(400)
def label(s, size, col, bold=False, ls=0):
    f = ImageFont.truetype(FB if bold else FN, size); st = max(3, round(size * .066)); m = st + 34; wd = sum(f.getlength(c) + ls for c in s) if ls else f.getlength(s); I = Image.new('L', (int(wd) + 2 * m, int(size * 1.35) + 2 * m), 0); J = Image.new('L', I.size, 0); base = m + size
    for im, k in ((I, 0), (J, st)):
        d = ImageDraw.Draw(im)
        if ls:
            X = m
            for c in s: d.text((X, base), c, 255, f, anchor='ls', stroke_width=k); X += f.getlength(c) + ls
        else: d.text((m, base), s, 255, f, anchor='ls', stroke_width=k)
    a, b = np.asarray(I, F4) / 255, np.asarray(J, F4) / 255; sh = cv2.GaussianBlur(np.roll(b, 4, 0), (0, 0), 11) * .7; o = np.maximum(b * .94, sh)[..., None]; rgb = np.array([16, 14, 30], F4) / 255 * (1 - a[..., None]) + np.array(col, F4) / 255 * a[..., None]; al = np.maximum(o, a[..., None]); return np.concatenate([rgb * al, al], 2), m, base, wd
def text(im, s, x, y, size, col=(255, 255, 255), a=1., k=1., align='c', bold=False, ls=0):
    if a <= .003: return
    q, m, base, wd = label(s, max(8, int(round(size * k))), col, bold, ls); X = int(round(x - (m + wd / 2 if align == 'c' else m + wd if align == 'r' else m))); Y = int(round(y - base)); h, w = q.shape[:2]; j0, j1, i0, i1 = max(0, -Y), min(h, H - Y), max(0, -X), min(w, W - X); q = q[j0:j1, i0:i1]; S = np.s_[Y + j0:Y + j1, X + i0:X + i1]; im[S] = im[S] * (1 - q[..., 3:] * F4(a)) + q[..., :3] * F4(a)
pop = lambda u: 0 if u < 0 else 1 + .28 * math.exp(-u * 11) * math.cos(u * 26)
LINE1, LINE2 = 22.5, 23.5
def titles(im, t):
    a = 1 - P.sm((t - 4.3) / .35)
    text(im, 'Every boom, Opus 5.6', 540, 262, 92, a=a); text(im, 'makes this look more real.', 540, 366, 78, GOLD, a)
    if t >= P.B[0] - 1e-6:
        k, s = P.ver(t); X = 660; f16 = k == 16
        if t >= P.CUT: X = 700
        c = 1. if t < P.CUT else P.sm((t - P.CUT - .1) / .1) if not f16 else 1 - P.sm((t - LINE1 + .35) / .2); wait = t >= P.CUT and not f16; s = t - P.CUT - .1 if wait else s; num = '16' if wait else str(k); wd = 100 if len(num) > 1 else 62
        if c > 0: text(im, 'VERSION', X - wd, 1436, 38, a=c, align='r', bold=True, ls=6); text(im, num, X, 1510, 148, GOLD if f16 else (255, 255, 255), c, pop(s) or 1); text(im, '/ 16', X + wd, 1436, 38, a=c, align='l', bold=True, ls=2); text(im, '???' if wait else P.NAMES[k - 1], X, 1592, 60, GOLD, c * P.sm(s / .08), pop(s - .04) or 1)
    out = 1 - P.sm((t - 25.45) / .12)
    if t > LINE1: text(im, '16 versions. All code.', 540, 262, 88, a=P.sm((t - LINE1) / .15) * out, k=pop(t - LINE1) or 1)
    if t > LINE2: text(im, 'By Claude Opus 5.6.', 540, 366, 84, GOLD, P.sm((t - LINE2) / .15) * out, pop(t - LINE2) or 1)


# ── le montage ──
CELL = {1: 40, 2: 40, 3: 20, 4: 8, 5: 4, 6: 4}
def shaken(im, lv, s, n):
    A = SHAKE[lv - 1] * math.exp(-s * (4.2 if lv == 16 else 6.5)) if s >= 0 else 0
    if A < .4: return im
    r = np.random.default_rng(n * 7 + 1); dx, dy = r.uniform(-1, 1) * A * .8, (1 if n % 2 else -1) * A * r.uniform(.6, 1.); c = CELL.get(lv)
    if c: dx, dy = round(dx / c) * c, round(dy / c) * c or (c if s < .07 and c < 30 else 0)
    k = 1 if c else 1 + 2.2 * A / W; return cv2.warpAffine(im, np.array([[k, 0, 540 * (1 - k) + dx], [0, k, 960 * (1 - k) + dy]], F4), (W, H), flags=cv2.INTER_NEAREST if c else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def frame(n):
    t = n / 30; k, s = P.ver(t); lv = 1 if t < P.B[0] - 1e-6 else k; j = n - round(P.B[k - 1] * 30)
    if P.CUT - 1e-6 <= t < P.B[-1] - 1e-6: lv = 16; s = -1.
    im = scene(lv, n)
    if lv > 1 and lv < 16 and 0 <= j < 5:      # l'onde de la nouvelle explosion révèle la nouvelle version
        c = CELL.get(lv); R = (250, 560, 860, 1130, 1400)[j]; X, Y = (xx, yy) if not c else ((np.floor(xx / c) + .5) * c, (np.floor(yy / c) + .5) * c); d = np.hypot(X - C0[0], Y - 1180); 
        if d.max() > R:
            old = scene(lv - 1, n); m = np.clip(R - d + .5, 0, 1)[..., None] if not c else (d < R)[..., None].astype(F4); im = im * m + old * (1 - m)
        if c: e = ((d < R) & (d > R - max(c * 1.5, 34)))[..., None]; im = np.where(e, np.array([1, 1, 1] if lv > 1 else [.95] * 3, F4), im)
        else: u = d - R; g = np.exp(-np.abs(u) / 9) * .95 + np.exp(-np.abs(u) / 60) * .35; im = im + (1 - im) * np.clip(g, 0, 1)[..., None] * np.array([1., .93, .78], F4)
        im = im.astype(F4)
    if lv == 16:                               # lent rapprochement, départ dans le noir
        z = 1 + .055 * P.sm((t - P.CUT) / (P.DUR - P.CUT)); im = cv2.warpAffine(im, np.array([[z, 0, 540 * (1 - z)], [0, z, 1175 * (1 - z)]], F4), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    if t >= P.B[0]: im = shaken(im, lv, s, n)
    if t > 25.5 - 1e-6:                        # la boucle : l'image redevient de gros pixels, puis la version 1
        q = n - round(25.5 * 30); c = (8, 8, 20, 20, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40)[q]; a = cv2.resize(im, (-(-W // c), -(-H // c)), interpolation=cv2.INTER_AREA); m = (q - 5) / 9
        if c == 40: b = flat.frame(1, 0.)[20::40, 20::40].astype(F4) / 255; r = np.random.default_rng(5).random(a.shape[:2]); g = a.mean(-1, keepdims=True); a = a + (g - a) * F4(P.sm((q - 3) / 6)); a = np.where((r < m)[..., None], b[:a.shape[0], :a.shape[1]], a)
        im = np.repeat(np.repeat(a, c, 0), c, 1)[:H, :W].astype(F4)
    im = np.ascontiguousarray(im, F4)
    if lv >= 14 and t < 25.5: im += (np.random.default_rng(n).standard_normal((H, W), F4) * .009)[..., None]
    titles(im, t); return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)


if __name__ == '__main__':
    if sys.argv[1] == 'vues':
        k = float(sys.argv[4]) if len(sys.argv) > 4 else .25; T = []
        for n in eval(f'({sys.argv[2]},)'): t = time.time(); f = frame(n); T.append(cv2.resize(f, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)); print(n, round(time.time() - t, 1), 's', flush=True)
        c = min(len(T), 8 if k <= .25 else 4); T += [T[0] * 0] * (-len(T) % c); cv2.imwrite(sys.argv[3], np.vstack([np.hstack(T[i:i + c]) for i in range(0, len(T), c)])[..., ::-1], [1, 92])
    else:
        a, b = int(sys.argv[2]), int(sys.argv[3]); O = f'{FILM}/images'; os.makedirs(O, exist_ok=True); R = eval(f'({sys.argv[4]},)') if len(sys.argv) > 4 else range(a, P.NF, b)
        for n in R:
            f = f'{O}/{n:05d}.png'
            if not os.path.exists(f): cv2.imwrite(f + '.tmp.png', frame(n)[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1]); os.replace(f + '.tmp.png', f)
            if n % 30 == a: print(n, flush=True)
