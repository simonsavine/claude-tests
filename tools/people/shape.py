# Turns one Rocketbox person (FBX) into arrays the game can load. Usage: python shape.py <person.fbx> <out.npz>
# Needs: pip install bpy numpy. The game's axes: x is the person's right, y is up, he faces -z.
import bpy, sys, numpy as np
src, out = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=src)
turn = lambda v: (-v[0], v[2], v[1])
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = next(o for o in bpy.data.objects if o.type == 'MESH')
head = {b.name.replace('Bip01 ', ''): turn(arm.matrix_world @ b.head_local) for b in arm.data.bones}; tail = {b.name.replace('Bip01 ', ''): turn(arm.matrix_world @ b.tail_local) for b in arm.data.bones}
m = ob.data; m.calc_loop_triangles(); W = ob.matrix_world; N = W.to_3x3().inverted().transposed(); uv = m.uv_layers.active.data
names = [g.name.replace('Bip01 ', '') for g in ob.vertex_groups]; mats = [x.name.split('_', 1)[1] for x in m.materials]; V = {}; rows = []; tris = []; tm = []
co = [turn(W @ v.co) for v in m.vertices]; nor = [c.vector for c in m.corner_normals]
for t in m.loop_triangles:
    q = []
    for l in t.loops:
        v = m.loops[l].vertex_index; n = (N @ nor[l]).normalized(); u = uv[l].uv; k = (v, t.material_index, round(u[0], 5), round(u[1], 5), round(n[0], 2), round(n[1], 2), round(n[2], 2))
        if k not in V: V[k] = len(rows); rows.append((v, *turn(n), u[0], u[1]))
        q.append(V[k])
    tris.append(q); tm.append(t.material_index)
w = np.zeros((len(m.vertices), len(names)), 'f4')
for v in m.vertices:
    for g in v.groups: w[v.index, g.group] = g.weight
R = np.array(rows); vi = R[:, 0].astype(int)
np.savez(out, pos=np.array(co)[vi], nor=R[:, 1:4], uv=R[:, 4:6], w=w[vi], tri=np.array(tris), tm=np.array(tm), names=names, mats=mats, bones=list(head), heads=np.array(list(head.values())), tails=np.array(list(tail.values())))
print(len(rows), 'points', len(tris), 'triangles', mats)
