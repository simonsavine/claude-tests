# Packs a shaped person and his pictures into one script for the game. Usage: python bake.py <masked.npz> <walk.npz> <Textures folder> <out.js>
# Needs: pip install numpy pillow opencv-python-headless. The pictures are repainted: police lettering removed, black cloth lifted so it can be read in the dark.
import sys, io, json, base64, numpy as np, cv2
from PIL import Image
import rig
src, walk, tex, out = sys.argv[1:]
d = np.load(src); names = [str(x) for x in d['names']]; bones = [str(x) for x in d['bones']]; at = dict(zip(bones, d['heads'])); mats = [str(x) for x in d['mats']]
B64 = rig.B64

P = d['pos']; B, _, top, tw8 = rig.weights(d)

# ---- pictures: one sheet for the clothes, one for the head, kit and helmet
def load(k, kind): return np.array(Image.open(f'{tex}/m158_{k}_{kind}.tga').convert('RGB'))
def clean(c): # paint over the lettering, leaving the empty patch
    x = c.astype(int); y = (x[..., 0] > 60) & (x[..., 0] - x[..., 2] > 45) & (x[..., 1] - x[..., 2] > 35); y[:480] = y[1000:] = False; y[:, :700] = y[:, 1250:] = False
    m = cv2.morphologyEx(y.astype('u1'), cv2.MORPH_CLOSE, np.ones((41, 41), 'u1')); m = cv2.dilate(m, np.ones((9, 9), 'u1')); n, lab, st, _ = cv2.connectedComponentsWithStats(m); r = np.random.default_rng(1); o = c.copy()
    for i in range(1, n):
        a, b, ww, hh, _s = st[i]
        if ww < 60: continue
        g = lab == i; ring = cv2.dilate(g.astype('u1'), np.ones((7, 7), 'u1')).astype(bool) & ~g; o[g] = np.clip(np.median(c[ring], 0) + r.normal(0, 3, (g.sum(), 1)), 0, 255); print('lettering painted over at', a, b, ww, hh)
    return o
def lift(c, k): # black cloth reads as a hole in the dark; bring it up to charcoal and keep every crease. Skin stays as it is
    f = c.astype('f4') / 255; hi, lo = f.max(2), f.min(2); skin = np.clip(((hi - lo) / (hi + .02) - .22) / .15, 0, 1) * np.clip((f[..., 0] - .2) / .15, 0, 1); skin = cv2.GaussianBlur(skin, (0, 0), 2)[..., None]; return (np.clip(f * skin + (1 - skin) * (1 - (1 - f) ** k), 0, 1) * 255).astype('u1')
def bump(n, s): # x and y of the bump, and how rough the surface is
    o = n.copy(); g = s.astype('f4').mean(2) / 255; o[..., 2] = np.clip(.94 - g ** .7 * .95, .2, .95) * 255; return o
size = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
bodyC = lift(clean(load('body', 'color')), 2.3); bodyN = bump(load('body', 'normal'), load('body', 'specular'))
kitC = np.zeros((1024, 2048, 3), 'u1'); kitN = np.full((1024, 2048, 3), (128, 128, 230), 'u1'); PUT = {'head': (0, 0, 1024, 512, .5, 2.0), 'equipment': (0, 512, 1024, 512, .625, 2.3), 'helmet': (1024, 0, 1024, 1024, 1, 2.3)}
for k, (x, y, ww, hh, part, up) in PUT.items():
    c, n, s = (load(k, q) for q in ('color', 'normal', 'specular')); h = int(c.shape[0] * part); c = lift(c, up); n = bump(n, s)
    if k == 'head': e = 0; f = load(k, 'color').astype('f4'); hi, lo = f.max(2), f.min(2); far = np.hypot(np.arange(f.shape[1])[None] - 1025, np.arange(f.shape[0])[:, None] - 125) > 170; dull = (far & (hi - lo < 40) & (hi > 62))[..., None]; c = np.where(dull, lift((f * 62 / np.maximum(hi, 1)[..., None]).astype('u1'), up)[:, :], c) # white stitching would shine in the dark
    if k == 'head': e = np.hypot((np.arange(c.shape[1])[None] - 1025) / 130, (np.arange(c.shape[0])[:, None] - 125) / 130) < 1; n[e] = (128, 128, 40) # wet eyes
    kitC[y:y+hh, x:x+ww] = size(c[:h], ww, hh); kitN[y:y+hh, x:x+ww] = size(n[:h], ww, hh)
def pack(a, q): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); print('picture', a.shape[1], 'x', a.shape[0], len(b.getvalue()) // 1024, 'KB'); return 'data:image/webp;base64,' + B64(b.getvalue())
pics = {'body': [pack(bodyC, 80), pack(size(bodyN, 1024, 1024), 88)], 'kit': [pack(kitC, 82), pack(size(kitN, 1024, 512), 88)]}

# ---- the shape, in three pieces
U = d['uv'].copy(); U[:, 1] = 1 - U[:, 1]; T = d['tri']; tm = d['tm']
for k, (x, y, ww, hh, part, _u) in PUT.items(): v = np.unique(T[tm == mats.index(k)]); U[v, 0] = (x + U[v, 0] * ww) / 2048; U[v, 1] = (y + U[v, 1] / part * hh) / 1024
lo, hi = P.min(0), P.max(0); parts = {}
for k, use in {'body': ['body'], 'kit': ['head', 'equipment'], 'helmet': ['helmet']}.items():
    parts[k] = rig.piece(d, T[np.isin(tm, [mats.index(u) for u in use])], U, lo, hi, top, tw8); print(k, *parts[k][:2])

# ---- a recorded walk, one full cycle: how far forward the right foot is, its height, where the toe points, and what the hips and shoulders do
def gait(f, n=32):
    g = np.load(f); nm = [str(x) for x in g['names']]; p = g['p']; N = len(p) - 1; q = lambda k: p[:N, nm.index(k)]; pel = q('Pelvis').copy(); L = -(p[-1, nm.index('Pelvis'), 2] - pel[0, 2]); a, t = q('R Foot'), q('R Toe0'); half = N / 2
    rows = [-(a[:, 2] - pel[:, 2]), a[:, 1], t[:, 1] - a[:, 1], -(t[:, 2] - a[:, 2]), pel[:, 1], q('R Thigh')[:, 1] - q('L Thigh')[:, 1], q('L Thigh')[:, 2] - q('R Thigh')[:, 2], q('L UpperArm')[:, 2] - q('R UpperArm')[:, 2], a[:, 0] - pel[:, 0]]
    s = np.arange(n) / n * N; return {'len': round(float(L), 3), 'k': [[round(float(x), 3) for x in np.interp(s, np.arange(N + 1), np.append(r, r[0]))] for r in rows]}
rest = rig.resting(at)
js = {'bones': B, 'rest': rest, 'lo': [float(x) for x in lo], 'hi': [float(x) for x in hi], 'parts': parts, 'pics': pics, 'walk': gait(walk)}
s = '// The gunman\'s body, clothes and walk, made by tools/people from Microsoft\'s Rocketbox people. MIT licence, Copyright (c) 2020 Microsoft: see vendor/rocketbox-LICENSE.txt\nconst MAN = ' + json.dumps(js, separators=(',', ':')) + ';\n'
open(out, 'w').write(s); print(out, len(s) // 1024, 'KB')
cv2.imwrite('/tmp/sheet.jpg', np.hstack([size(bodyC, 900, 900), size(kitC, 1800, 900)])[..., ::-1])
