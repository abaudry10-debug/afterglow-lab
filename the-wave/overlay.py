"""Everything laid over the 3D picture: titles, and the real Blender node cut out of the screen captures (tools_ui/node.py)."""
import os, functools
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 1080, 1920
@functools.lru_cache(None)
def font(size, w='Black'): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf', size)
@functools.lru_cache(256)
def label(s, size, w='Black', col=(255, 255, 255), shadow=.55):
    """one line of text with a soft shadow, as a float picture (premultiplied RGB, alpha)"""
    f = font(size, w); m = int(size * .8); tw = int(f.getlength(s)); im = Image.new('RGBA', (tw + 2 * m, int(size * 1.35) + 2 * m)); sh = Image.new('L', im.size, 0); ImageDraw.Draw(sh).text((m, m), s, font=f, fill=255); a = np.asarray(sh, np.float32) / 255; soft = cv2.GaussianBlur(a, (0, 0), size * .16); near = cv2.GaussianBlur(a, (0, 0), size * .04); sa = np.clip(soft * 1.0 + near * .5, 0, 1) * shadow; alpha = a + sa * (1 - a); rgb = a[..., None] * np.array(col, np.float32) / 255 + (sa * (1 - a))[..., None] * np.array([.02, .07, .12]); return np.dstack([rgb, alpha]).astype(np.float32), m
def paste(img, rgba, x, y, op=1.):
    """rgba premultiplied, top left at x, y (sub-pixel positions allowed); img: float RGB 0..1, changed in place"""
    h, w = rgba.shape[:2]; ix, iy = int(np.floor(x)), int(np.floor(y)); fx, fy = x - ix, y - iy
    if fx or fy: rgba = cv2.warpAffine(np.pad(rgba, ((0, 1), (0, 1), (0, 0))), np.float32([[1, 0, fx], [0, 1, fy]]), (w + 1, h + 1)); h, w = h + 1, w + 1
    x0, y0, x1, y1 = max(ix, 0), max(iy, 0), min(ix + w, img.shape[1]), min(iy + h, img.shape[0])
    if x1 <= x0 or y1 <= y0: return img
    q = rgba[y0 - iy:y1 - iy, x0 - ix:x1 - ix] * op; img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - q[..., 3:]) + q[..., :3]; return img
def title(img, lines, y, size=92, op=1., x=None, w='Black', gap=1.12, col=(255, 255, 255)):
    for i, s in enumerate(lines): q, m = label(s, size, w, col); paste(img, q, (img.shape[1] - q.shape[1]) / 2 if x is None else x - m, y + i * size * gap - m, op)
    return img
BOX = {'sun': (636, 1422, 272, 812)}  # where the node stands in the captures; the others: (836, 1222, 272, 812)
def cut(folder, name):
    """two captures of the same node, on black and on white, give its colour and its transparency; box: top, bottom, left, right in the capture"""
    box = BOX.get(name, (836, 1222, 272, 812)); out = os.path.join(HERE, 'captures', name + '.npz'); names = sorted({f[:4] for f in os.listdir(folder)}); R = []
    for n in names:
        a, b = (cv2.imread(f'{folder}/{n}_{k}.png')[..., ::-1].astype(np.float32) / 255 for k in (0, 1)); al = 1 - np.clip((b - a).mean(-1), 0, 1); q = np.dstack([a, al])
        R.append((q[box[0]:box[1], box[2]:box[3]] * 255).round().astype(np.uint8))
    R = np.stack(R); os.makedirs(os.path.dirname(out), exist_ok=True); np.savez_compressed(out, node=R); return R
@functools.lru_cache(None)
def nodes(name='wave'): return np.load(os.path.join(HERE, 'captures', name + '.npz'))['node']
def node(img, value, x, y, scale=1., op=1., name='wave', keep=None):
    """the real node at the value that computed this picture; x, y = centre. keep: only the top rows of a tall node, the last 80 fade out"""
    q = nodes(name)[int(round(np.clip(value, 0, 1) * (len(nodes(name)) - 1)))].astype(np.float32) / 255; q = q[:keep] * np.clip((keep - np.arange(keep)) / 80, 0, 1)[:, None, None].astype(np.float32) if keep else q; q = cv2.resize(q, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC) if scale != 1 else q; return paste(img, q, x - q.shape[1] / 2, y - q.shape[0] / 2, op)
