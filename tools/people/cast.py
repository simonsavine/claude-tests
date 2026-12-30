# Paints the dressed men and packs them into one script for the game. Usage: python cast.py <folder of .npz from dress.py> <asset pack folder> <out.js> [<sheets folder>]
# Clothes and shoes are recoloured dark and MakeHuman's marks are painted out. One sheet each: clothes on the left, head, hands, shoes and eyes on the right.
import sys, io, json, glob, numpy as np
from PIL import Image, ImageFilter
import rig
src, pack_, out, *sheets = sys.argv[1:]
LOOK = { # skin, eyes, hair colour, clothes colours, beard: how dark, and whether only round the mouth
  'young': dict(skin='young_caucasian_male', eye='grey', hair=(74, 56, 40), top=(82, 84, 92), legs=(62, 70, 90), beard=(.32, 0)),
  'heavy': dict(white=1.1, skin='middleage_caucasian_male', eye='brownlight', hair=(52, 40, 32), top=(98, 98, 72), under=(66, 62, 60), legs=(88, 78, 64), beard=(.8, 0)),
  'tall': dict(white=.5, skin='middleage_african_male', eye='brownlight', hair=(40, 36, 34), top=(86, 48, 44), legs=(76, 76, 82), beard=(.75, 1)),
  'slim': dict(white=1.1, skin='middleage_asian_male', eye='brownlight', hair=(44, 42, 44), top=(58, 78, 100), legs=(72, 72, 74), beard=(.3, 1)),
  'old': dict(skin='old_caucasian_male', eye='ice', hair=(150, 148, 144), top=(70, 72, 74), beard=(0, 0)) }
def pic(path, mode='RGB', n=None):
    i = Image.open(path, formats=['PNG']).convert(mode); return np.array(i.resize((n, n), Image.LANCZOS) if n else i).astype('f4')
one = lambda p: (glob.glob(f'{pack_}/{p}') + [None])[0]
lum = lambda c: c @ np.array([.3, .59, .11], 'f4')
def dye(c, m, to, soft=.75): # give the cloth under m a new colour, keeping its folds
    g = lum(c); mid = np.median(g[m & (g > 14)]); k = np.clip(g / max(mid, 1), .25, 2.2) ** soft; return np.where(m[..., None], np.clip(k[..., None] * np.array(to, 'f4'), 0, 235), c)
def clothes(suit, L):
    f = one(f'clothes/{suit}/*diffuse.png'); c = pic(f, n=1024); ao = one(f'clothes/{suit}/*_ao.png'); y, x = np.mgrid[:1024, :1024] / 1024; r, b = c[..., 0], c[..., 2]
    if suit == 'male_casualsuit02': # the same cloth from the back of the shirt goes over the mark on its chest
        a, e, h = int(.49 * 1024), int(.64 * 1024), int(.3875 * 1024); c[80:250, a:e] = c[80:250, a - h:e - h]; legs = (y > .412) & (x < .78); g = c[..., 1]; c = np.where(legs[..., None], c, np.repeat(np.minimum(g, 100)[..., None], 3, 2)); c = dye(c, ~legs, L['top']); c = dye(c, legs, L['legs'])
    elif suit == 'male_casualsuit05': legs = (y > .555) & (x < .6); red = (r > c[..., 1] * 1.2) & ~legs; red = np.array(Image.fromarray((red * 255).astype('u1')).filter(ImageFilter.MaxFilter(9))) > 0; top = ~legs & ~red; c = dye(c, top, L['top']); c = dye(c, legs, L['legs']); c[red] = np.array(L['under'], 'f4') * (.8 + .2 * np.clip(lum(c)[red] / 60, 0, 1.4))[:, None]
    elif suit == 'male_casualsuit03': legs = (y < .595) & (x > .05) & (x < .83) & (b > r * .9); c = np.where(legs[..., None], c, np.repeat((60 + .22 * lum(c))[..., None], 3, 2)); c = dye(c, ~legs, L['top']); c = dye(c, legs, L['legs'])
    elif suit == 'male_casualsuit01': shirt = (x < .345) | (x > .72); shoe = (r > b * 1.25) & (y < .27) & (x < .9); c = dye(c, shirt, L['top']); c = dye(c, ~shirt & ~shoe, L['legs']); c = np.where(shoe[..., None], c * .55, c)
    else: g = lum(c); dark = (g < 75) & (c.max(2) - c.min(2) < 25); c = dye(c, dark, L['top'], .9); c = np.where(((g > 170))[..., None], c * .78, c)
    c[:28, :230 if suit in ('male_casualsuit01', 'male_elegantsuit01') else 0] = c[600, 5]; c[:28, 790:] = c[5, 5] if suit == 'male_casualsuit05' else c[:28, 790:]; c[980:, 800:] = c[1000, 5] if suit != 'male_elegantsuit01' and suit != 'male_casualsuit01' else c[980:, 800:] # the maker's address, printed beside the clothes
    if ao: c *= (.35 + .65 * pic(ao, 'L', 1024) / 255)[..., None]
    n = one(f'clothes/{suit}/*_normal.png'); return c, bump(pic(n, n=1024) if n else None, 1024, .88)
def bump(n, size, rough): # x and y of the bump (their green points up, the game's points down), and how rough the surface is
    o = np.empty((size, size, 3), 'f4'); o[:] = (128, 128, 0)
    if n is not None: o[..., 0] = n[..., 0]; o[..., 1] = 255 - n[..., 1]
    o[..., 2] = rough * 255; return o
# where things go on the right-hand sheet: name: (part of the picture used: x0, y0, x1, y1), (place on the sheet: x, y, w, h)
FACE, NECK, HAND, SHOE, EYE, DARK = ((.63, .165, 1, .865), (0, 0, 512, 1024)), ((0, 0, .77, .33), (512, 0, 512, 212)), ((.35, .795, .77, 1), (512, 212, 512, 256)), ((0, 0, 1, 1), (512, 468, 512, 420)), ((0, 0, 1, 1), (512, 888, 136, 136)), (None, (700, 900, 100, 100))
def spread(tri, uv, val, w, h): # draw values given at the points over the sheet
    o = np.zeros((h, w, val.shape[1]), 'f4'); done = np.zeros((h, w), bool)
    for t in tri:
        p = uv[t] * (w, h); a, b = np.floor(p.min(0)).astype(int) - 1, np.ceil(p.max(0)).astype(int) + 2; a = np.maximum(a, 0); b = np.minimum(b, (w, h)); M = np.array([[*p[0], 1], [*p[1], 1], [*p[2], 1]]).T
        if abs(np.linalg.det(M)) < 1e-9 or (b <= a).any(): continue
        X, Y = np.meshgrid(np.arange(a[0], b[0]) + .5, np.arange(a[1], b[1]) + .5); q = np.linalg.inv(M) @ np.stack([X.ravel(), Y.ravel(), np.ones(X.size)]); ok = (q > -.06).all(0); i, j = Y.ravel()[ok].astype(int), X.ravel()[ok].astype(int); o[i, j] = (q[:, ok].T @ val[t]); done[i, j] = True
    return o, done
def beard(sheet, d, tri, uv, L): # hair on the jaw, placed by where each spot is on his real head
    k, small = L['beard']
    x, y, w, h = FACE[1]; at = dict(zip([str(q) for q in d['bones']], d['heads'])); e = at['REye']; loc = (uv * 1024 - (x, y)) / (w, h); P, on = spread(tri, loc, d['head_pos'], w, h); X, Y, Z = np.abs(P[..., 0]), P[..., 1] - e[1], P[..., 2] - e[2]; H = d['head_pos']; mid = np.abs(H[:, 0]) < .012; nose = H[mid & (np.abs(H[:, 1] - e[1] + .04) < .02)]; tip = nose[nose[:, 2].argmin()]; lip = H[mid & (H[:, 1] < tip[1] - .02) & (H[:, 1] > tip[1] - .05)]; mouth = tip[1] - .034 - e[1]; s = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)
    brow = s(.0052, .0022, np.abs(Y - .0215 - .004 * np.sin(np.clip((X - .012) / .042, 0, 1) * 2.6))) * s(.011, .017, X) * s(.056, .046, X) * s(.05, .03, Z) * on; top = mouth + .018 + np.clip((X - .035) / .03, 0, 1) * .028; m = s(0, -.008, Y - top) * s(-.115, -.095, Y) * s(.075, .055, Z) * on
    if small: m *= s(.046, .034, X)
    m *= s(.9, 1.35, np.hypot(X / .024, (Y - mouth) / .0085)); r = np.random.default_rng(4); n = np.array(Image.fromarray((r.random((h, w)) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(.7))).astype('f4') / 255; n = np.clip((n - .5) * 2 + .85, .55, 1); a = np.maximum(m * k * n, brow * .78 * n)[..., None]; q = sheet[y:y+h, x:x+w]; sheet[y:y+h, x:x+w] = q * (1 - a) + np.array(L['hair'], 'f4') * .55 * a
def save(a, q, **k): b = io.BytesIO(); Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(b, 'WEBP', quality=q, method=6, **k); print('  picture', a.shape[1], 'x', a.shape[0], len(b.getvalue()) // 1024, 'KB'); return 'data:image/webp;base64,' + rig.B64(b.getvalue())
def man(name, L):
    d = np.load(f'{src}/{name}.npz'); suit, shoes, hair = [str(x) for x in d['wear']]; print(name); left, leftN = clothes(suit, L); right = np.full((1024, 1024, 3), 90, 'f4'); rightN = bump(None, 1024, .5)
    def put(c, box, rough):
        (x0, y0, x1, y1), (x, y, w, h) = box; H, W = c.shape[:2]; q = Image.fromarray(np.clip(c[int(y0*H):int(y1*H), int(x0*W):int(x1*W)], 0, 255).astype('u1')).resize((w, h), Image.LANCZOS); right[y:y+h, x:x+w] = np.array(q); rightN[y:y+h, x:x+w, 2] = rough * 255
    skin = pic(one(f"skins/{L['skin']}/*.png")); skin[int(.74 * len(skin)):, int(.965 * len(skin)):] = skin[int(.7 * len(skin)), int(.98 * len(skin))]; [put(skin, b, r) for b, r in ((FACE, .58), (NECK, .62), (HAND, .6))]
    sh = pic(one(f'clothes/{shoes}/*diffuse.png')); sh = 26 + sh * (.45 if shoes == 'shoes01' else .5); sh[int(.84 * len(sh)):, int(.72 * len(sh)):] = np.where(shoes != 'shoes03', 58, sh[int(.84 * len(sh)):, int(.72 * len(sh)):]); put(sh, SHOE, .55)
    ey = pic(f"{pack_}/eyes/materials/{L['eye']}_eye.png", 'RGBA'); put(ey[..., :3] * L.get('white', .9), EYE, .16); x, y, w, h = DARK[1]; right[y:y+h, x:x+w] = (52, 20, 18)
    P, N, W, UV, T, base, faces = [], [], [], [], [], 0, None
    for k in [str(x) for x in d['parts'] if str(x) != 'hair']:
        u = d[k + '_uv'].copy(); u[:, 1] = 1 - u[:, 1]; t = d[k + '_tri']; idx = [d[f'{k}_{f}'] for f in ('pos', 'nor', 'w')]
        if k == 'eyes': a = ey[..., 3]; mid = u[t].mean(1); t = t[a[np.clip((mid[:, 1] * 1024).astype(int), 0, 1023), np.clip((mid[:, 0] * 1024).astype(int), 0, 1023)] > 100] # the clear front of the eye is left out
        if k == 'suit': U = u * (.5, 1)
        else: # each triangle goes with the piece of picture it lies on; the inside of the mouth is plain dark
            v = np.full(len(t), -1); boxes = {'head': [FACE, NECK], 'hands': [HAND, NECK], 'shoes': [SHOE], 'eyes': [EYE]}[k]
            for i, ((x0, y0, x1, y1), _) in enumerate(boxes): q = u[t]; v = np.where((v < 0) & ((q >= (x0 - 1e-6, y0 - 1e-6)) & (q <= (x1 + 1e-6, y1 + 1e-6))).all((1, 2)), i, v)
            new, tt, U = {}, [], []
            for tri, i in zip(t, v):
                q = []
                for p in tri:
                    if (p, i) not in new:
                        new[p, i] = len(new)
                        if i < 0: U.append((750 / 1024, 950 / 1024))
                        else: (x0, y0, x1, y1), (x, y, w, h) = boxes[i]; U.append(((x + (u[p, 0] - x0) / (x1 - x0) * w) / 1024, (y + (u[p, 1] - y0) / (y1 - y0) * h) / 1024))
                    q.append(new[p, i])
                tt.append(q)
            pick = [p for p, _ in new]; U = np.array(U); t = np.array(tt); print('  ', k, 'in dark', int((v < 0).sum())); idx = [q[pick] for q in idx]
            if k == 'head': face = t[v == 0]; beard(right, {'bones': d['bones'], 'heads': d['heads'], 'head_pos': idx[0]}, face, U, L)
            U = U * (.5, 1) + (.5, 0)
        P.append(idx[0]); N.append(idx[1]); W.append(idx[2]); UV.append(U); T.append(t + base); base += len(U)
    n0 = base
    if hair: u = d['hair_uv'].copy(); u[:, 1] = 1 - u[:, 1]; P.append(d['hair_pos']); N.append(d['hair_nor']); W.append(d['hair_w']); UV.append(u); hairT = d['hair_tri'] + base
    a = {'pos': np.concatenate(P), 'nor': np.concatenate(N), 'w': np.concatenate(W), 'names': d['names'], 'bones': d['bones'], 'heads': d['heads']}; U = np.concatenate(UV); T = np.concatenate(T); a['pos'][:, 1] -= a['pos'][:, 1].min(); B, at, top, tw8 = rig.weights(a, True); lo, hi = a['pos'].min(0), a['pos'].max(0); sheet = np.hstack([left, right]); sheetN = np.hstack([leftN, rightN])
    small = lambda c, w, h: np.array(Image.fromarray(np.clip(c, 0, 255).astype('u1')).resize((w, h), Image.LANCZOS)); pics = {'body': [save(sheet, 78), save(small(sheetN, 1024, 512), 80)]}; parts = {'body': rig.piece(a, T, U, lo, hi, top, tw8)}
    if hair: h = pic(one(f'hair/{hair}/*diffuse.png'), 'RGBA', 512); g = lum(h[..., :3]); ok = h[..., 3] > 128; k = np.clip(g / np.median(g[ok]), .3, 2.2)[..., None]; h[..., :3] = k * np.array(L['hair'], 'f4'); h[480:, 340:, 3] = 0; pics['hair'] = [save(h, 78, exact=True)]; parts['hair'] = rig.piece(a, hairT, U, lo, hi, top, tw8)
    if sheets: Image.fromarray(np.clip(sheet, 0, 255).astype('u1')).save(f'{sheets[0]}/{name}-sheet.jpg')
    print('  triangles', [p[1] for p in parts.values()], 'height', round(float(hi[1]), 3)); return {'name': name, 'bones': B, 'rest': rig.resting(at), 'lo': [float(x) for x in lo], 'hi': [float(x) for x in hi], 'parts': parts, 'pics': pics}
js = [man(n, L) for n, L in LOOK.items()]
s = '// Five different gunmen, made by tools/people with MPFB in Blender from MakeHuman\'s system assets, which are CC0 (free for any use): makehumancommunity.org\nconst CREW = ' + json.dumps(js, separators=(',', ':')) + ';\n'
open(out, 'w').write(s); print(out, len(s) // 1024, 'KB')
