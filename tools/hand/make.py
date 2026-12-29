"""Turns the left hand of the WebXR input profiles (MIT licence) into blackout/js/hand-shape.js.
npm pack @webxr-input-profiles/assets, unpack it, then: python3 make.py package/dist/profiles/generic-hand/left.glb ../../blackout/js/hand-shape.js"""
import base64, json, struct, sys
import numpy as np

raw = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); data = raw[28 + n:]
def read(i):
    a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5121: 'u1', 5123: '<u2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    return np.frombuffer(data, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
prim = doc['meshes'][0]['primitives'][0]; A = prim['attributes']; P, J, W, I = read(A['POSITION']).astype(float), read(A['JOINTS_0']), read(A['WEIGHTS_0']).astype(float), read(prim['indices']).reshape(-1, 3).astype(int)
nodes = {q['name']: q for q in doc['nodes']}; skin = [doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']]
wrist = np.array(nodes['wrist']['translation']); turn = lambda v: np.stack([-v[..., 2], -v[..., 0], v[..., 1]], -1)  # to the game's axes: fingers along -z, back of the hand up, thumb toward +x
P = turn(P - wrist)
def back(name):  # the joint's own +y, which points out of the back of the finger
    x, y, z, w = nodes[name]['rotation']; return turn(np.array([2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)]))
where = lambda name: turn(np.array(nodes[name]['translation']) - wrist)
names, joints, bone = ['palm', 'arm'], [], {'wrist': 0}
for f, finger in enumerate(['index', 'middle', 'ring', 'pinky', 'thumb']):
    parts = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'] if f < 4 else ['metacarpal', 'phalanx-proximal', 'phalanx-distal']; pre = finger + ('-finger-' if f < 4 else '-')
    if f < 4: bone[pre + 'metacarpal'] = 0
    for j, part in enumerate(parts):
        bone[pre + part] = len(names); names.append((f'f{f}' if f < 4 else 't') + str(j)); joints.append([where(pre + part), back(pre + part)])
    bone[pre + 'tip'] = len(names) - 1; joints.append([where(pre + 'tip'), back(pre + 'tip')])
# weld the points that were split for the texture map, and drop the disc that closes the wrist
key, first, inv = np.unique(np.round(P, 6), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); P = P[first]
full = np.zeros((len(P), len(names)))
for v, o in enumerate(first):
    for k in range(4): full[v, bone[skin[J[o, k]]]] += W[o, k]
T = inv[I]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
end = P[:, 2].max(); nrm = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
T = T[~((nrm[:, 2] > .93) & (P[T].mean(1)[:, 2] > end - .012))]
edges = {}
for t in T:
    for a, b in ((0, 1), (1, 2), (2, 0)): edges[(t[a], t[b])] = 1
rim = {a: b for (a, b) in edges if (b, a) not in edges}; loop = [next(iter(rim))]
while rim[loop[-1]] != loop[0]: loop.append(rim[loop[-1]])
assert len(loop) == len(rim), (len(loop), len(rim))
prev = loop
for z in (.045, .075):  # carry the forearm on into the sleeve
    new = list(range(len(P), len(P) + len(loop))); c = P[loop].mean(0); q = P[loop].copy(); q[:, :2] = c[:2] + (q[:, :2] - c[:2]) * (1.0 if z < .05 else 1.03); q[:, 2] = z; P = np.vstack([P, q]); full = np.vstack([full, full[loop]])
    for i in range(len(loop)): a, b, d, e = prev[i], prev[(i + 1) % len(loop)], new[(i + 1) % len(loop)], new[i]; T = np.vstack([T, [b, a, e], [b, e, d]])
    prev = new
s = np.clip((P[:, 2] + .03) / .06, 0, 1); s = s * s * (3 - 2 * s); full[:, 1] = full[:, 0] * s; full[:, 0] *= 1 - s
used = np.unique(T); m = np.zeros(len(P), int); m[used] = range(len(used)); P, full, T = P[used], full[used], m[T]
order = np.argsort(-full, 1)[:, :4]; w = np.take_along_axis(full, order, 1); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int)
b64 = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()
out = {'names': names, 'joints': [[[round(float(x), 5) for x in v] for v in j] for j in joints], 'p': b64(np.round(P * 1e5), '<i2'), 'b': b64(order, 'u1'), 'w': b64(w, 'u1'), 't': b64(T, '<u2')}
open(sys.argv[2], 'w').write("// The shape of a hand: points, triangles and how each follows the bones. Made by tools/hand/make.py from the generic hand in the WebXR input profiles\n// (github.com/immersive-web/webxr-input-profiles). MIT License, Copyright (c) 2019 Amazon. The licence text is in tools/hand/LICENSE.\nconst HAND_SHAPE = " + json.dumps(out) + ';\n')
print(len(P), 'points', len(T), 'triangles; wrist end at', round(end, 4)); [print(i, np.round(j[0], 3), np.round(j[1], 2)) for i, j in enumerate(joints)]
