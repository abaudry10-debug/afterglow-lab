# Les versions 1 à 4, dessinées point par point : gros pixels, couleurs, pixel art, jungle en pixels. python pixel.py [images…]
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2, numpy as np, sys, math; from PIL import Image, ImageDraw
import marche as MA, plan as PL
A = np.array; BL = {1: 60, 2: 40, 3: 12, 4: 8}; PAS = {1: 5, 2: 4, 3: 3, 4: 2}; os.makedirs('sortie/pix', exist_ok=True)
tt = lambda i: (i if i < 822 else i - 840) / 30
def sol(t, b, x=None, y=0., z=0.):
    """où tombe le point (x, y, z) du monde, en gros pixels"""
    P, T, fv = MA.cam(t if t >= 0 else t); f = T - P; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); d = A([MA.X(t) if x is None else x, y, z]) - P; k = 1920 / 2 / math.tan(fv / 2) / (d @ f); return (540 + d @ r * k) / b, (960 - d @ u * k) / b, k / b
def sprite(i, b):
    x = cv2.imread(f'sortie/passes/{i:04d}.exr', -1)[..., [2, 1, 0, 3]]; s = b // 2; h, w = 960 // s, 540 // s; g = x[:h * s, :w * s].reshape(h, s, w, s, 4).transpose(0, 2, 1, 3, 4).reshape(h, w, s * s, 4); al = g[..., 3] > .5; z = np.round(g[..., 0] * 10).astype(int) * al; c = np.stack([(z == k).sum(-1) for k in range(10)], -1); n = al.sum(-1); cov = n / (s * s); sh = (g[..., 1] * al).sum(-1) / np.maximum(n, 1); loin = (g[..., 2] * al).sum(-1) / np.maximum(n, 1); return cov, c, sh, loin, s * s
BAY = A([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
def tuile(h, w): return np.tile(BAY, (h // 4 + 1, w // 4 + 1))[:h, :w]
def rampe(v, pal, d): v = np.clip(v * (len(pal) - 1), 0, len(pal) - 1.001); k = v.astype(int); return A(pal)[k + ((v - k) > d)]
def bords(m): q = np.zeros_like(m); q[1:] |= m[:-1]; q[:-1] |= m[1:]; q[:, 1:] |= m[:, :-1]; q[:, :-1] |= m[:, 1:]; return q & ~m
def eclats(im, t, b, cols, n, v):
    """les mottes qui sautent quand le pied tombe"""
    H, W = im.shape[:2]
    for k, (tc, sd) in enumerate(MA.CONT):
        if tc > t + 1e-6 or t - tc > .45 or (v == 1 and tc < 0): continue
        rs = np.random.RandomState(40 + k); u = math.floor((t - tc) * 15 + .01) / 15 + .03; f = MA.footpos(tc, sd)
        for j in range(n): a = rs.uniform(-1, 1); vx, vz = a * 4.2, 2.2 + 3.5 * rs.rand() * (1.2 - abs(a)); z = .1 + vz * u - 5.5 * u * u; X, Y, _ = sol(t, b, f[0] + .3 + a * .9 + vx * u, 0, z); X, Y = int(X), int(Y); im[Y, X] = cols[j % len(cols)] if 0 <= X < W and 0 <= Y < H and z > 0 else im[min(max(Y, 0), H - 1), min(max(X, 0), W - 1)]
# ── les décors en pixels ──
def bande(L, H): i = Image.new('RGBA', (L, H), (0, 0, 0, 0)); return i, ImageDraw.Draw(i)
def coller(im, i, x0, y0=0):
    a = np.asarray(i); H, W = im.shape[:2]; x0 = int(round(x0)) % a.shape[1]; a = np.concatenate([a, a], 1)[:, x0:x0 + W]; y0 = int(y0); a = a[max(0, -y0):]; y0 = max(0, y0); h = min(H - y0, a.shape[0]); m = a[:h, :, 3] > 0; im[y0:y0 + h][m] = a[:h][m][:, :3]
def palmier(d, x, y, h, rs, tronc, feuil, penche=0., l=13):
    for k in range(int(h)): q = k / h; xx = x + penche * q * q * h; r = 1.6 - .8 * q; d.line([(xx - r, y - k), (xx + r, y - k)], fill=tronc[(k // 2) % 2])
    tx, ty = x + penche * h, y - h
    for j in range(9):
        a = math.pi * (j / 8) ; L = l * (.8 + .4 * rs.rand()); pts = [(tx + math.cos(a) * L * s, ty - math.sin(a) * L * .55 * s + 9 * s * s * (L / 13)) for s in np.linspace(0, 1, 9)]
        for (xa, ya), (xb, yb), s in zip(pts[:-1], pts[1:], np.linspace(.2, 1, 8)): d.line([(xa, ya), (xb, yb)], fill=feuil[j % len(feuil)], width=2); r = 3.6 * (1 - s) + 1; d.line([(xb, yb), (xb - 1, yb + r)], fill=feuil[(j + 1) % len(feuil)])
def fond3():
    rs = np.random.RandomState(4); L = 400; H = 160; loin, d = bande(L, H)
    for x, r in ((20, 26), (95, 34), (170, 24), (240, 36), (330, 30)): d.ellipse([x - r, 104 - r * .9, x + r, 104 + r], fill=(96, 200, 120), outline=(40, 136, 88)); [d.point((x - r * .4 + q * 7, 104 - r * .5 + (q % 2) * 5), fill=(40, 136, 88)) for q in range(5)]
    nu, d = bande(L, H)
    for x, y, s in ((10, 40, 1), (80, 58, .8), (150, 32, 1.2), (230, 52, .9), (310, 36, 1.1)): [d.ellipse([x + a * s - r * s, y - r * s, x + a * s + r * s, y + r * .8 * s], fill=(200, 232, 255)) for a, r in ((0, 6), (9, 8), (18, 6))]; [d.ellipse([x + a * s - r * s, y - r * s - 2, x + a * s + r * s, y + r * .8 * s - 3], fill=(255, 255, 255)) for a, r in ((0, 6), (9, 8), (18, 6))]
    pr, d = bande(L, H)
    for x in (30, 118, 205, 290, 360): palmier(d, x, 121, 26 + 10 * rs.rand(), rs, ((176, 112, 56), (136, 80, 40)), ((24, 144, 56), (56, 184, 64), (16, 112, 56)), .1 * rs.normal(), 13)
    for x in (70, 160, 250, 330): [d.ellipse([x + a - r, 120 - r, x + a + r, 120 + r], fill=(40, 168, 72), outline=(16, 104, 56)) for a, r in ((0, 5), (8, 7), (16, 5))]
    return nu, loin, pr
def fond4():
    rs = np.random.RandomState(9); L = 620; H = 240; vol, d = bande(135, H); a = np.zeros((H, 135, 4), np.uint8); cx = 88
    for y in range(66, 165):
        w = 9 + (y - 66) ** 1.18 * .42; x = np.arange(135); m = np.abs(x - cx - 1.5 * math.sin(y * .2)) < w; q = np.clip((x - cx + w) / (2 * w), 0, 1) + .12 * np.sin(x * .9 + y * .35); c = rampe(1 - q, [(44, 40, 78), (66, 54, 96), (98, 70, 108), (140, 92, 112)], tuile(H, 135)[y]); a[y, m, :3] = c[m]; a[y, m, 3] = 255
    for k, (dx, l) in enumerate(((-3, 26), (2, 44), (6, 18))):
        for j in range(l): x = int(cx + dx + dx * j * .12 + 2 * math.sin(j * .35 + k)); a[66 + j, x:x + 2, :3] = (255, 210, 90) if j < l * .4 else (240, 96, 40); a[66 + j, x:x + 2, 3] = 255
    a[65:67, cx - 8:cx + 9, :3] = (255, 226, 120); a[65:67, cx - 8:cx + 9, 3] = 255; vol = Image.fromarray(a)
    def rang(y0, c, n, hm, seed):
        i, d = bande(L, H); r2 = np.random.RandomState(seed); h = [y0 - 7 * abs(math.sin(x * .07 + seed)) - 5 * abs(math.sin(x * .19 + 2 * seed)) - 2 * r2.rand() for x in range(L)]; [d.line([(x, h[x]), (x, H)], fill=c[0]) for x in range(L)]
        for k in range(n): x = (k + r2.rand() * .7) * L / n; palmier(d, x, y0 + 4, hm * (.7 + .6 * r2.rand()), r2, (c[1], c[0]), (c[0], c[2] if len(c) > 2 else c[0]), .25 * r2.normal(), 11 + hm * .1)
        return i
    r1 = rang(142, ((58, 92, 118), (50, 78, 104)), 17, 26, 1); r2 = rang(154, ((34, 86, 84), (30, 66, 70), (46, 106, 92)), 14, 40, 2); r3 = rang(168, ((20, 66, 50), (62, 44, 40), (36, 104, 62), (20, 66, 50)), 9, 66, 3)
    dv, d = bande(L * 2, H)
    for k in range(46):
        x = (k + rs.rand()) * L * 2 / 46; y = 243; c = ((8, 30, 34), (12, 44, 40), (18, 58, 44))[k % 3]
        for j in range(7): a_ = math.pi * (.15 + .7 * j / 6); R = 15 + 12 * rs.rand(); pts = [(x + math.cos(a_) * R * s, y - math.sin(a_) * R * s + 8 * s * s) for s in np.linspace(0, 1, 8)]; [(d.line([p, q], fill=c, width=2), d.line([q, (q[0] - 2, q[1] + 3)], fill=c), d.line([q, (q[0] + 2, q[1] + 3)], fill=c)) for p, q in zip(pts[:-1], pts[1:])]
    return vol, r1, r2, r3, dv
F3, F4 = fond3(), fond4()
def image(v, i):
    b = BL[v]; W, H = 1080 // b, 1920 // b; j = (i // PAS[v]) * PAS[v]; j = max(j, 822) if i >= 822 else j; t = tt(j); cov, c, sh, loin, N = sprite(j, b); gx, gy, k = sol(t, b); gy = int(round(gy)); X = MA.X(t); im = np.zeros((H, W, 3), np.uint8); org = gx - X * k
    z = np.argmax(np.where(np.arange(10) == 0, 0, c), -1); fr = lambda q: c[..., q] / N
    if v == 1:
        im[:] = (0, 0, 0); im[gy] = (122, 122, 122); m = (cov > .30); im[m & (np.arange(H)[:, None] < gy)] = (70, 224, 84); e = np.unravel_index(np.argmax(c[..., 5]), cov.shape); im[e] = (0, 0, 0) if c[e][5] else im[e]; eclats(im, t, b, [(122, 122, 122)], 3, 1); return im
    if v == 2:
        im[:] = (96, 172, 255); im[13:17, W - 7:W - 3] = (255, 224, 64); q = int(round(-org * .25)) % 40
        for x0, y0, l in ((4, 9, 5), (22, 13, 4), (34, 7, 5)): x = np.arange(x0 - q - 40, x0 - q - 40 + l); [im.__setitem__((y0, p + s * 40), (255, 255, 255)) or (im.__setitem__((y0 - 1, p + s * 40), (255, 255, 255)) if 0 < n < l - 1 else 0) for s in range(3) for n, p in enumerate(x) if 0 <= p + s * 40 < W]
        im[gy:gy + 2] = (56, 176, 56); im[gy + 2:] = (152, 92, 44); o2 = int(round(-org)); X_, Y_ = np.meshgrid(np.arange(W) + o2, np.arange(H)); im[(Y_ >= gy + 2) & ((X_ * 7 + Y_ * 5) % 11 == 0)] = (120, 68, 32); im[(Y_ == gy + 1) & (X_ % 5 == 0)] = (36, 140, 48)
        m = (cov > .40) & (Y_ < gy); im[m] = (28, 128, 40); im[m & (z == 3)] = (244, 220, 130); im[m & (loin > .5)] = (16, 84, 40); im[m & (z == 2)] = (12, 88, 32); im[m & (fr(6) + fr(4) > .16)] = (255, 255, 255); e = np.unravel_index(np.argmax(c[..., 5]), cov.shape); im[e] = (255, 255, 255) if c[e][5] else im[e]; eclats(im, t, b, [(152, 92, 44), (56, 176, 56)], 7, 2); return im
    D = tuile(H, W); m = cov > .42; X_, Y_ = np.meshgrid(np.arange(W) + int(round(-org)), np.arange(H))
    if v == 3:
        im[:] = (112, 184, 248); im[56:92] = (136, 204, 252); im[92:] = (168, 224, 255); yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot(xx - 73, yy - 50); im[r < 9.5] = (255, 232, 96); im[r < 7] = (255, 248, 176); coller(im, F3[0], -org * .12 + t * 1.5); coller(im, F3[1], -org * .3, gy - 104 + 2); coller(im, F3[2], -org * .62, gy - 121 + 2)
        im[gy:] = (176, 112, 56); im[(Y_ >= gy) & ((X_ // 6 + Y_ // 5) % 5 == 0) & ((X_ * 3 + Y_ * 7) % 8 < 3)] = (144, 84, 40); im[(Y_ >= gy) & ((X_ * 5 + Y_ * 3) % 37 == 0)] = (216, 160, 96); fg = gy + 4 + (np.abs(X_ % 8 - 4) // 1.4).astype(int); im[(Y_ >= gy) & (Y_ < fg)] = (72, 184, 56); im[(Y_ >= gy) & (Y_ < gy + 2)] = (136, 224, 88); im[(Y_ == fg)] = (32, 112, 48)
        corps, ray, ven, out = [(32, 104, 56), (72, 168, 56), (72, 168, 56), (144, 216, 88)], [(16, 72, 48), (32, 112, 56), (32, 112, 56), (72, 160, 72)], [(184, 144, 88), (232, 200, 128), (232, 200, 128), (255, 240, 184)], (16, 32, 40)
    else:
        q = Y_ / 165.; im[:] = rampe(q, [(40, 60, 110), (62, 96, 140), (110, 140, 156), (196, 168, 140), (250, 196, 130), (255, 222, 150)], D); yy, xx = np.mgrid[0:H, 0:W]; coller(im, F4[0], -org * .02 - 0)
        for n in range(9): u = n / 9 + (t * .13) % (1 / 9); r = 3 + 13 * u; px, py = 88 + 34 * u ** 1.4 + 3 * math.sin(n * 2.), 63 - 52 * u; e = np.hypot(xx - px, (yy - py) * 1.2); mm = e < r; im[mm] = rampe(np.clip(.9 - (yy - py + xx * 0 + r) / (2.2 * r), 0, 1), [(70, 62, 92), (112, 96, 118), (168, 140, 140), (214, 176, 158)], D)[mm]
        coller(im, F4[1], -org * .15, gy - 165 + 0); coller(im, F4[2], -org * .35, gy - 165); coller(im, F4[3], -org * .62, gy - 168 + 3)
        im[Y_ >= gy] = (0, 0, 0); g = Y_ >= gy; dd = (Y_ - gy) / 60.; so = rampe(np.clip(.75 - dd * .8 + .25 * np.sin(X_ * .13 + Y_ * .3) * np.sin(X_ * .05 + 1) + .1 * ((X_ * 13 + Y_ * 29) % 7 == 0), 0, 1), [(34, 26, 40), (58, 40, 46), (92, 60, 52), (128, 84, 60), (164, 112, 72)], D); im[g] = so[g]; he = ((X_ * 37) % 11 % 7) * .8 + 2 * np.sin(X_ * .21); im[(Y_ < gy + 5 + he * .5) & (Y_ >= gy - 1 - np.clip(he - 1, 0, 9) * .8) & ((X_ * 7) % 3 > 0)] = (40, 112, 56); im[(Y_ < gy + 3) & (Y_ >= gy) & ((X_ * 5) % 4 == 0)] = (96, 168, 72)
        corps, ray, ven, out = [(18, 48, 56), (26, 78, 62), (48, 118, 62), (92, 158, 66), (156, 200, 88), (214, 228, 128)], [(14, 34, 48), (18, 54, 54), (28, 82, 58), (54, 114, 62), (96, 148, 72), (140, 176, 88)], [(96, 64, 72), (140, 96, 84), (184, 136, 100), (220, 180, 124), (244, 214, 152), (255, 238, 188)], (10, 18, 32)
    s2 = np.clip((sh - .12) / .80, 0, 1); s2 = s2 ** 1.15; col = rampe(s2, corps, D); col = np.where((z == 2)[..., None], rampe(s2, ray, D), col); col = np.where((z == 3)[..., None], rampe(np.clip(s2 + .25, 0, 1), ven, D), col); col = np.where((loin > .5)[..., None], (col * .52 + A(out) * .35).astype(int), col); col = np.where((z == 9)[..., None], A(ray[1]), col); col = np.where((z == 7)[..., None], A((232, 224, 200)), col); col = np.where((fr(4) + fr(8) > .22)[..., None], A((184, 40, 56)), col); col = np.where((fr(6) > .20)[..., None], A((255, 248, 224)), col); im[bords(m)] = out; im[m] = col[m]
    e = np.unravel_index(np.argmax(c[..., 5]), cov.shape)
    if c[e][5]: y, x = e; im[y - 1:y + 2, x - 1:x + 2] = out if v == 4 else (255, 255, 255); im[y, x] = (255, 176, 32) if v == 4 else (16, 16, 32); im[y - 1, x] = (255, 216, 96) if v == 4 else (16, 16, 32); im[y, x - 1] = im[y, x + 1] = (255, 176, 32) if v == 4 else (255, 255, 255)
    eclats(im, t, b, [(144, 84, 40), (216, 160, 96), (72, 184, 56)] if v == 3 else [(92, 60, 52), (164, 112, 72), (58, 40, 46)], 22 if v == 3 else 40, v)
    if v == 4: coller(im, F4[4], -org * 1.7)
    return im
if __name__ == '__main__':
    L = [(v, int(a)) for a in sys.argv[1:] for v in PL.need(int(a)) if v <= 4] or [(v, i) for i in list(range(0, 150)) + list(range(822, 840)) for v in PL.need(i) if v <= 4]
    for v, i in L: Image.fromarray(image(v, i)).save(f'sortie/pix/{v:02d}_{i:04d}.png')
    print(len(L), 'images en pixels')
