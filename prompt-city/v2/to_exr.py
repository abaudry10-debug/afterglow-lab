# python3 to_exr.py ENTREE.npy SORTIE.exr      (pip install OpenEXR)
import OpenEXR, numpy as np, sys
a = np.load(sys.argv[1])[::-1].astype(np.float16); OpenEXR.File({'compression': OpenEXR.DWAA_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'RGBA' if a.shape[2] == 4 else 'RGB': np.ascontiguousarray(a)}).write(sys.argv[2])
