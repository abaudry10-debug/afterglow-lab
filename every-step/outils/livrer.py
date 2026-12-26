# Prépare les fichiers à livrer dans export/ : vidéo, morceaux de moins de 20 Mio, code, fiches, empreintes.   python outils/livrer.py
import hashlib, os, shutil, zipfile
N, T = 'extra-80-A-every-step', 18 * 1024 * 1024
os.makedirs('export/morceaux', exist_ok=True)
sha = lambda b: hashlib.sha256(b).hexdigest()
L = []
b = open(f'sortie/{N}.mp4', 'rb').read(); open(f'export/{N}.mp4', 'wb').write(b); L.append(f'{sha(b)}  {N}.mp4  ({len(b)} octets, à réassembler dans l\'ordre)')
n = -(-len(b) // T); R = b''
for k in range(n):
    m = b[k * T:(k + 1) * T]; p = f'export/morceaux/{N}.mp4.{k + 1}-sur-{n}'; open(p, 'wb').write(m); R += open(p, 'rb').read(); L.append(f'{sha(m)}  {os.path.basename(p)}  ({len(m)} octets)')
assert sha(R) == sha(b), 'les morceaux ne redonnent pas la vidéo'
t = open(f'sortie/{N}-telephone.mp4', 'rb').read(); assert len(t) < 20 * 1024 * 1024, 'version téléphone trop lourde'; open(f'export/{N}-telephone.mp4', 'wb').write(t); L.append(f'{sha(t)}  {N}-telephone.mp4  ({len(t)} octets)')
z = f'export/{N}-code.zip'
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
    for d in ('.', 'essais', 'outils'):
        for x in sorted(os.listdir(d)):
            p = os.path.join(d, x)
            if os.path.isfile(p) and x.rsplit('.', 1)[-1] in ('py', 'js', 'mjs', 'html', 'sh', 'md'): f.write(p, 'every-step/' + (x if d == '.' else f'{d}/{x}'))
    c = len(f.namelist())
L.append(f'{sha(open(z, "rb").read())}  {os.path.basename(z)}  ({c} fichiers)')
shutil.copy('README.md', f'export/{N}-README.md'); shutil.copy('PUBLICATION.md', f'export/{N}-PUBLICATION.md')
open(f'export/{N}-empreintes-sha256.txt', 'w', encoding='utf-8').write('\n'.join(L) + '\n'); print('\n'.join(L))
