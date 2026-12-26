# Développe les images brutes (.exr) : exposition, halo des lumières, courbe de film, grain, vignettage. python developpe.py dossier_entrée dossier_sortie [motif] [refaire]
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2, numpy as np, sys, glob; from concurrent.futures import ProcessPoolExecutor
cv2.setNumThreads(1); SRC, DST = 'sortie/' + sys.argv[1], 'sortie/' + sys.argv[2]; MOT = sys.argv[3] if len(sys.argv) > 3 else '*'; REFAIRE = 'refaire' in sys.argv
M1 = np.array([[.842479062253094, .0784335999999992, .0792237451477643], [.0423282422610123, .878468636469772, .0791661274605434], [.0423756549057051, .0784336, .879142973793104]]); M2 = np.array([[1.19687900512017, -.0980208811401368, -.0990297440797205], [-.0528968517574562, 1.15190312990417, -.0989611768448433], [-.0529716355144438, -.0980434501171241, 1.15107367264116]])
EXPO = {9: 1.4, 10: 2.1, 11: 2.1, 12: 2.1, 13: 2.1, 14: 1.6, 15: 2.0, 16: 2.9, 17: 3.0, 18: 3.0, 19: 2.7, 20: 2.9}
def film(x, sat, con):
    x = np.maximum(x, 0) @ M1.T; x = np.clip((np.log2(np.maximum(x, 1e-10)) + 12.47393) / 16.5, 0, 1); x2 = x * x; x4 = x2 * x2; y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232; y = np.maximum(y, 0) ** con; l = (y @ [.2126, .7152, .0722])[..., None]; return (l + (y - l) * sat) @ M2.T
def sombre(v, t):
    """le moment noir avant le rugissement, un peu relevé pour rester lisible sur un téléphone"""
    k = min(1, max(0, (t - 19.6) / .9)); return 1 + .55 * k * k * (3 - 2 * k) if v == 20 and t < 22.48 else 1.
def dev(p):
    v, i = [int(z) for z in os.path.basename(p)[:-4].split('_')]; q = f'{DST}/{v:02d}_{i:04d}.png'
    if not REFAIRE and os.path.exists(q) and os.path.getmtime(q) > os.path.getmtime(p): return
    x = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if x is None: return
    x = np.nan_to_num(x[..., 2::-1].astype(np.float32), posinf=100.) * EXPO.get(v, 1.0) * sombre(v, i / 30); h, w = x.shape[:2]
    if v >= 10:
        s = w / 1080; b = np.maximum(x - (1.1 if v < 16 else .75), 0); b = np.minimum(b, 14); d = cv2.resize(b, (w // 4, h // 4), interpolation=cv2.INTER_AREA); g = sum(k * cv2.GaussianBlur(d, (0, 0), r * s / 4) for k, r in ((.30, 7), (.22, 22), (.15, 70), (.08, 180))); x = x + cv2.resize(g, (w, h), interpolation=cv2.INTER_LINEAR) * (.35 if v < 16 else .5)
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r2 = ((xx / w - .5) / .62) ** 2 + ((yy / h - .5) / .72) ** 2; x = x * (1 - .34 * np.clip(r2, 0, 1.4))[..., None]
        y = film(x, 1.22 if v < 16 else 1.10, 1.32 if v < 16 else 1.22)
        rs = np.random.RandomState(i * 31 + v); n = cv2.GaussianBlur(rs.normal(0, 1, (h, w)).astype(np.float32), (0, 0), .7 * s) * 1.6; y = y + (n * .010 * (1 - .5 * np.clip(y.mean(-1), 0, 1)))[..., None]
    else:
        y = np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
        if v == 5: B = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47; y = np.round(np.clip(y, 0, 1) * 31 + np.tile(B, (h // 4 + 1, w // 4 + 1))[:h, :w, None]) / 31
    cv2.imwrite(q, (np.clip(y, 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])
if __name__ == '__main__':
    os.makedirs(DST, exist_ok=True); L = sorted(glob.glob(f'{SRC}/{MOT}.exr'))
    with ProcessPoolExecutor(min(9, max(1, len(L)))) as ex: list(ex.map(dev, L))
    print(len(L), 'images développées')
