# What every baked person shares: how the library's bones map onto the game's, and how a shape is packed. Used by bake.py (the gunman) and folk.py (everyone else).
import base64, numpy as np
B64 = lambda b: base64.b64encode(b).decode()
FING = [f'{q}{i}{j}' for q in 'RL' for i in range(5) for j in range(3)]
BONES = ['hips', 'chest', 'head', 'uaR', 'faR', 'hdR', 'uaL', 'faL', 'hdL', 'thR', 'snR', 'ftR', 'thL', 'snL', 'ftL', 'spine', 'neck', 'usR', 'usL', 'twR', 'twL', 'eyR', 'eyL', 'lid'] + FING # the game's fifteen, then the ones only a real body needs
FACE = {'MJaw': 1, 'MBottomLip': 1, 'MTongue': 1, 'LMouthBottom': 1, 'RMouthBottom': 1, 'LMouthCorner': .45, 'RMouthCorner': .45} # what the jaw takes along, and how much
BROW = {'RInnerEyebrow': 1, 'LInnerEyebrow': 1, 'MMiddleEyebrow': .8, 'ROuterEyebrow': .5, 'LOuterEyebrow': .5}

def weights(d, face=False): # which bones pull on each point: four at most, as numbers from 0 to 255
    names = [str(x) for x in d['names']]; at = dict(zip([str(x) for x in d['bones']], d['heads'])); B = BONES + (['jaw', 'brow'] if face else []); P = d['pos']; W = np.zeros((len(P), len(B))); w = d['w']; ix = {b: i for i, b in enumerate(B)}
    def along(a, b): a, b = np.array(at[a]), np.array(at[b]); u = b - a; return np.clip((P - a) @ u / (u @ u), 0, 1)
    for i, n in enumerate(names):
        v = w[:, i]
        if not v.any(): continue
        def put(k, f=1.): W[:, ix[k]] += v * f
        side = n[0] if n[:2] in ('R ', 'L ') else None; k = n[2:] if side else n
        if k == 'Pelvis': put('hips')
        elif k == 'Spine': put('hips', .5); put('spine', .5)
        elif k == 'Spine1': put('spine')
        elif k == 'Spine2' or k == 'Clavicle': put('chest')
        elif k == 'Neck': put('neck')
        elif k == 'UpperArm': t = along(side + ' UpperArm', side + ' Forearm'); t = np.clip(t * 1.25, 0, 1); put('us' + side, 1 - t); put('ua' + side, t) # the shoulder end does not roll
        elif k == 'Forearm': t = along(side + ' Forearm', side + ' Hand'); t = np.clip((t - .15) / .8, 0, 1); put('fa' + side, 1 - t); put('tw' + side, t) # the wrist end rolls with the hand
        elif k == 'Hand': put('hd' + side)
        elif k.startswith('Finger'): f = k[6:]; put(side + f[0] + (f[1] if len(f) > 1 else '0'))
        elif k == 'Thigh': put('th' + side)
        elif k == 'Calf': put('sn' + side)
        elif k in ('Foot', 'Toe0'): put('ft' + side)
        elif n == 'REye': put('eyR')
        elif n == 'LEye': put('eyL')
        elif n in ('REyeBlinkTop', 'LEyeBlinkTop'): put('lid')
        elif face and n in FACE: put('jaw', FACE[n]); put('head', 1 - FACE[n])
        elif face and n in BROW: put('brow', BROW[n]); put('head', 1 - BROW[n])
        else: put('head')
    top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True); tw8 = np.round(tw * 255).astype(int); tw8[:, 0] += 255 - tw8.sum(1)
    return B, at, top, tw8

def piece(d, tris, U, lo, hi, top, tw8): # one mesh: positions, picture coordinates, triangles, normals, bones, weights
    v, inv = np.unique(tris, return_inverse=True); t = inv.reshape(-1, 3)
    b = np.round((d['pos'][v] - lo) / (hi - lo) * 65535).astype('<u2').tobytes() + np.round(np.clip(U[v], 0, 1) * 65535).astype('<u2').tobytes() + t.astype('<u2').tobytes() + np.round(d['nor'][v] * 127).astype('i1').tobytes() + top[v].astype('u1').tobytes() + tw8[v].astype('u1').tobytes()
    return [len(v), len(t), B64(b)]

def resting(at): # where every joint is while he stands with his arms out
    rest = {k: [round(float(x), 4) for x in v] for k, v in at.items() if any(s in k for s in ('Arm', 'Forearm', 'Hand', 'Finger', 'Thigh', 'Calf', 'Foot', 'Toe', 'Spine', 'Neck', 'Pelvis')) or k in ('Head', 'REye', 'LEye', 'REyeBlinkTop', 'MJaw')}
    for q in 'RL':
        for i in range(5): rest[f'{q} End{i}'] = [round(float(x), 4) for x in np.array(at[f'{q} Finger{i}2']) + (np.array(at[f'{q} Finger{i}2']) - np.array(at[f'{q} Finger{i}1'])) * .9]
    return rest
