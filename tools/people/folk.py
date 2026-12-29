# Packs the people you rescue into one script for the game. Usage: python folk.py <out.js> <person.npz> <Textures folder> [<person.npz> <Textures folder> ...]
# Each gets one sheet (clothes on the left, head on the right), its bumps at half size, and loose hair on a sheet of its own.
import sys, io, json, glob, numpy as np, cv2
from PIL import Image
import rig
def pack(a, q, **k): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6, **k); print('  picture', a.shape[1], 'x', a.shape[0], len(b.getvalue()) // 1024, 'KB'); return 'data:image/webp;base64,' + rig.B64(b.getvalue())
size = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
def person(src, tex):
    d = np.load(src); mats = [str(x) for x in d['mats']]; B, at, top, tw8 = rig.weights(d, True); print(src)
    pic = lambda k, kind, mode='RGB': np.array(Image.open(glob.glob(f'{glob.escape(tex)}/*_{k}_{kind}.tga')[0]).convert(mode))
    def bump(k): # x and y of the bump, and how rough the surface is
        o = pic(k, 'normal'); g = pic(k, 'specular').astype('f4').mean(2) / 255; o[..., 2] = np.clip(.94 - g ** .7 * .8, .3, .95) * 255
        if k == 'head': e = np.hypot((np.arange(o.shape[1])[None] / o.shape[1] - .264) / .06, (np.arange(o.shape[0])[:, None] / o.shape[0] - .932) / .06) < 1; o[e] = (128, 128, 45) # wet eyes
        return o
    pics = [pack(np.hstack([size(pic(k, 'color'), 1024, 1024) for k in ('body', 'head')]), 80), pack(np.hstack([size(bump(k), 512, 512) for k in ('body', 'head')]), 84)]
    U = d['uv'].copy(); U[:, 1] = 1 - U[:, 1]; T, tm = d['tri'], d['tm']; lo, hi = d['pos'].min(0), d['pos'].max(0)
    for i, k in enumerate(('body', 'head')): v = np.unique(T[tm == mats.index(k)]); U[v, 0] = (U[v, 0] + i) / 2
    parts = {'body': rig.piece(d, T[np.isin(tm, [mats.index('body'), mats.index('head')])], U, lo, hi, top, tw8)}; out = {'pics': {'body': pics}}
    if 'opacity' in mats: parts['hair'] = rig.piece(d, T[tm == mats.index('opacity')], U, lo, hi, top, tw8); out['pics']['hair'] = [pack(size(pic('opacity', 'color', 'RGBA'), 512, 512), 80, exact=True)]
    print('  triangles', [p[1] for p in parts.values()]); return {'bones': B, 'rest': rig.resting(at), 'lo': [float(x) for x in lo], 'hi': [float(x) for x in hi], 'parts': parts, **out}
out, *a = sys.argv[1:]; js = [person(*a[i:i + 2]) for i in range(0, len(a), 2)]
s = '// The neighbours and witnesses, made by tools/people from Microsoft\'s Rocketbox people. MIT licence, Copyright (c) 2020 Microsoft: see vendor/rocketbox-LICENSE.txt\nconst FOLK = ' + json.dumps(js, separators=(',', ':')) + ';\n'
open(out, 'w').write(s); print(out, len(s) // 1024, 'KB')
