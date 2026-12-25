"""Finish of a picture: glow around the lights, contrast, slight vignette, fine grain. python grade.py in.png out.png"""
import sys
import numpy as np, cv2
def punch(a, k):
    """k 0..1: deeper water and sky in full daylight, where foam and spray lighten the whole picture"""
    y = np.clip(a, 0, 1) ** (1 + .38 * k); return y * (1 - .78 * k) + .78 * k * y * y * (3 - 2 * y)
def grade(a, glow=.07, sat=1.10, con=.10, grain=.010, seed=0):
    """a: picture 0..1, BGR"""
    h, w = a.shape[:2]; lin = a.astype(np.float32) ** 2.2; hi = np.maximum(lin - .62, 0) * 2.2; s = cv2.resize(hi, (w // 4, h // 4), interpolation=cv2.INTER_AREA); b = sum(cv2.GaussianBlur(s, (0, 0), w / 4 * k) * g for k, g in ((.006, .45), (.02, .33), (.07, .22))); lin = lin + cv2.resize(b, (w, h)) * glow * 3
    x = np.clip(lin, 0, None) ** (1 / 2.2); x = x / (1 + np.maximum(x - .92, 0) * .8); x = x + con * (x - .45) * (1 - np.abs(2 * x - 1)).clip(0); g = x @ np.array([.114, .587, .299], np.float32); x = g[..., None] + (x - g[..., None]) * sat
    X, Y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, h)); x = x * (1 - .08 * np.clip(X ** 2 * .6 + Y ** 2 * .7 - .35, 0, 1))[..., None]; x = x + np.random.default_rng(seed).normal(0, grain, (h, w, 1)); return np.clip(x, 0, 1).astype(np.float32)
if __name__ == '__main__': cv2.imwrite(sys.argv[2], (grade(cv2.imread(sys.argv[1]).astype(np.float32) / 255) * 255).round().astype(np.uint8))
