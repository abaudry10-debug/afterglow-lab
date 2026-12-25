"""Trois accroches comparées sur leur première image.   python3 hooks.py IMAGES DOSSIER_STILLS SORTIE"""
import sys, cv2, numpy as np
import compose as C
from compose import WHITE, GOLD, W, H
d, st, out = sys.argv[1:4]
def big(p): im = cv2.imread(p)[..., ::-1]; return cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC).copy()
A = C.frame(d, 0)
B = big(f'{st}/ruby_face.png'); [C.title(B, [r], z, y) for r, z, y in (([('I BUILT A ROSE', WHITE)], 112, 232), ([('FROM CRYSTAL', GOLD)], 112, 346))]
K = big(f'{st}/ruby_face.png'); a, _ = C.ui('inside', 330); K[C.SEAM:] = a[C.SEAM:]; K[:C.SEAM] = big(f'{st}/ruby_face.png')[150:150 + C.SEAM]; [C.title(K, [r], z, y) for r, z, y in (([('THIS FLOWER', WHITE)], 108, 190), ([('IS MADE OF CODE', GOLD)], 108, 302))]
for n, im in zip('ABC', (A, B, K)): cv2.imwrite(f'{out}/accroche_{n}.jpg', im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 93])
s = 360; q = np.full((s * 16 // 9 + 40, 3 * s + 80, 3), 18, np.uint8)
for i, im in enumerate((A, B, K)): q[20:20 + s * 16 // 9, 20 + i * (s + 20):20 + i * (s + 20) + s] = cv2.resize(im, (s, s * 16 // 9), interpolation=cv2.INTER_AREA)
cv2.imwrite(f'{out}/accroches_taille_telephone.png', q[..., ::-1])
