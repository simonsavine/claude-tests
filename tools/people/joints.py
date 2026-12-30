# Hangs an MPFB man on MPFB's own skeleton, then renames it to the library bones that rig.py already understands, so the game moves him like everyone else.
# Usage: Blender --background --python joints.py -- <out folder>. Writes one <name>.npz per man, laid out as shape.py does.
import bpy, sys, os, re, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import men
turn = lambda v: (-v[0], v[2], v[1]) # x is the person's right, y is up, he faces -z
CORE = {'root': 'Pelvis', 'pelvis': 'Pelvis', 'spine05': 'Spine', 'spine04': 'Spine', 'spine03': 'Spine1', 'spine02': 'Spine2', 'spine01': 'Spine2', 'breast': 'Spine2', 'neck01': 'Neck', 'neck02': 'Neck', 'neck03': 'Neck', 'jaw': 'MJaw', 'special04': 'MJaw', 'oris01': 'MJaw', 'oris02': 'MJaw', 'oris06': 'MJaw', 'oris07': 'MJaw'}
LIMB = {'clavicle': 'Clavicle', 'shoulder01': 'Clavicle', 'upperarm01': 'UpperArm', 'upperarm02': 'UpperArm', 'lowerarm01': 'Forearm', 'lowerarm02': 'Forearm', 'wrist': 'Hand', 'upperleg01': 'Thigh', 'upperleg02': 'Thigh', 'lowerleg01': 'Calf', 'lowerleg02': 'Calf', 'foot': 'Foot'}
def rename(b):
    n, _, q = b.partition('.')
    if n in CORE and not (n == 'oris06' and not q): return CORE[n]
    if n in LIMB: return f'{q} {LIMB[n]}'
    if n.startswith('metacarpal'): return f'{q} Hand'
    if n.startswith('toe'): return f'{q} Toe0'
    if m := re.match(r'finger(\d)-(\d)', n): return f"{q} Finger{int(m[1]) - 1}{['', 1, 2][int(m[2]) - 1]}"
    if n == 'eye': return q + 'Eye'
    if n == 'orbicularis03': return q + 'EyeBlinkTop'
    return 'MJaw' if n.startswith('tongue') else 'Head'
def skeleton(o): # MPFB's bones, and where each of ours starts
    arm = men.H.add_builtin_rig(o, 'default'); bpy.context.view_layer.update(); at = {b.name: np.array(turn(arm.matrix_world @ b.head_local)) for b in arm.data.bones}; P = {}
    first = {'Pelvis': 'root', 'Spine': 'spine05', 'Spine1': 'spine03', 'Spine2': 'spine02', 'Neck': 'neck01', 'Head': 'head', 'MJaw': 'jaw'}
    for q in 'LR':
        first |= {f'{q} Clavicle': f'clavicle.{q}', f'{q} UpperArm': f'upperarm01.{q}', f'{q} Forearm': f'lowerarm01.{q}', f'{q} Hand': f'wrist.{q}', f'{q} Thigh': f'upperleg01.{q}', f'{q} Calf': f'lowerleg01.{q}', f'{q} Foot': f'foot.{q}', f'{q} Toe0': f'toe2-1.{q}', f'{q}Eye': f'eye.{q}', f'{q}EyeBlinkTop': f'orbicularis03.{q}'}
        first |= {f"{q} Finger{i}{['', 1, 2][j]}": f'finger{i + 1}-{j + 1}.{q}' for i in range(5) for j in range(3)}
    return arm, {k: at[b] for k, b in first.items()}
def points(o, names): # his weights, gathered onto our bones
    ix = {n: i for i, n in enumerate(names)}; own = {b.name: ix[rename(b.name)] for b in o.find_armature().data.bones}; gr = {g.index: own[g.name] for g in o.vertex_groups if g.name in own}; w = np.zeros((len(o.data.vertices), len(names)), 'f4')
    for v in o.data.vertices:
        for g in v.groups:
            if g.group in gr: w[v.index, gr[g.group]] += g.weight
    return w
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--') + 1]
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for n in men.MEN:
        o = men.shape(n); arm, at = skeleton(o); names = list(at); men.T.bake_targets(o); w = points(o, names); body = {g.name: g.index for g in o.vertex_groups}['body']
        keep = np.array([any(g.group == body and g.weight > .5 for g in v.groups) for v in o.data.vertices]); P = np.array([turn(o.matrix_world @ v.co) for v in o.data.vertices]); s = w[keep].sum(1); r = {k: np.linalg.norm(at[a] - at[b]) for k, a, b in (('upper arm', 'R UpperArm', 'R Forearm'), ('forearm', 'R Forearm', 'R Hand'), ('thigh', 'R Thigh', 'R Calf'), ('shin', 'R Calf', 'R Foot'))}
        np.savez(f'{out}/{n}-joints.npz', bones=names, heads=np.array(list(at.values())), pos=P[keep], w=w[keep], names=names)
        print('JOINTS', n, 'points', keep.sum(), 'weightless', int((s < .5).sum()), 'hips', round(float(at['R Thigh'][1]), 3), {k: round(float(v), 3) for k, v in r.items()}, 'right side is +x', bool(at['R Hand'][0] > 0), 'faces -z', bool(at['REye'][2] < at['Head'][2]), 'lids', int((w[keep][:, names.index('REyeBlinkTop')] > .1).sum()), 'jaw', int((w[keep][:, names.index('MJaw')] > .1).sum()))
        for x in (o, arm): bpy.data.objects.remove(x)
