# Dresses each man from MakeHuman's system assets (CC0), thins him to a phone's budget, and saves arrays for cast.py.
# Usage: Blender --background --python dress.py -- <asset pack folder> <out folder> [name ...]
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import men, joints
from joints import turn
WEAR = { # plain leather shoes only: the pack's trainers carry a real maker's mark
  # suit, shoes, hair, and how many triangles each may keep
  'young': ('male_casualsuit02', 'shoes03', 'short02'), 'heavy': ('male_casualsuit05', 'shoes03', None), 'tall': ('male_casualsuit01', 'shoes01', None),
  'slim': ('male_casualsuit03', 'shoes04', 'short01'), 'old': ('male_elegantsuit01', 'shoes04', 'short04') }
KEEP = {'suit': 5200, 'shoes': 1100, 'hair': 1500, 'head': 3600, 'hands': 2000, 'eyes': 400}
def thin(o, most):
    o.data.calc_loop_triangles(); n = len(o.data.loop_triangles)
    if n > most: m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = most / n; m.use_collapse_triangulate = True
def flat(o): # the finished mesh, with only thinning applied (no skeleton, no mask)
    for m in list(o.modifiers):
        if m.type != 'DECIMATE': o.modifiers.remove(m)
    bpy.context.view_layer.update(); return bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
def cut(o, keep, name): # a copy of the body holding only some of its faces
    import bmesh; c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.collection.objects.link(c); b = bmesh.new(); b.from_mesh(c.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[v for v in b.verts if not keep[v.index]], context='VERTS'); b.to_mesh(c.data); b.free(); return c
def arrays(o, names, own):
    ix = {n: i for i, n in enumerate(names)}; gr = {g.index: ix[joints.rename(g.name)] for g in o.vertex_groups if g.name in own}; W = o.matrix_world; N = W.to_3x3().inverted().transposed(); m = flat(o); m.calc_loop_triangles(); uv = m.uv_layers.active.data; nor = [c.vector for c in m.corner_normals]; V, rows, tris = {}, [], []
    for t in m.loop_triangles:
        q = []
        for l in t.loops:
            v = m.loops[l].vertex_index; n = (N @ nor[l]).normalized(); u = uv[l].uv; k = (v, round(u[0], 5), round(u[1], 5), round(n[0], 1), round(n[1], 1), round(n[2], 1))
            if k not in V: V[k] = len(rows); rows.append((v, *turn(n), u[0], u[1]))
            q.append(V[k])
        tris.append(q)
    w = np.zeros((len(m.vertices), len(names)), 'f4')
    for v in m.vertices:
        for g in v.groups:
            if g.group in gr: w[v.index, gr[g.group]] += g.weight
    R = np.array(rows); vi = R[:, 0].astype(int); return dict(pos=np.array([turn(W @ v.co) for v in m.vertices])[vi], nor=R[:, 1:4], uv=R[:, 4:6], w=w[vi], tri=np.array(tris))
if __name__ == '__main__':
    pack, out, *who = sys.argv[sys.argv.index('--') + 1:]
    for n in who or men.MEN:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        suit, shoes, hair = WEAR[n]; o = men.shape(n); men.T.bake_targets(o); arm, at = joints.skeleton(o); names = list(at); own = {b.name for b in arm.data.bones}
        add = lambda path, kind: men.H.add_mhclo_asset(f'{pack}/{path}', o, asset_type=kind, subdiv_levels=0); P = {'suit': add(f'clothes/{suit}/{suit}.mhclo', 'Clothes'), 'shoes': add(f'clothes/{shoes}/{shoes}.mhclo', 'Clothes'), 'eyes': add('eyes/low-poly/low-poly.mhclo', 'Eyes')}
        if hair: P['hair'] = add(f'hair/{hair}/{hair}.mhclo', 'Hair')
        G = {g.index: g.name for g in o.vertex_groups}; body = np.zeros(len(o.data.vertices), bool); gone = body.copy()
        for v in o.data.vertices:
            for g in v.groups:
                if g.weight > .5 and G[g.group] == 'body': body[v.index] = True
                if g.weight > .5 and G[g.group].startswith('Delete.'): gone[v.index] = True
        X = np.array([turn(v.co) for v in o.data.vertices]); w = joints.points(o, names); hand = sum(w[:, i] for i, k in enumerate(names) if 'Hand' in k or 'Finger' in k or 'Forearm' in k) > .5; up = X[:, 1] > at['Spine2'][1] - .02; see = body & ~gone
        P['head'] = cut(o, see & up & ~hand, 'head'); P['hands'] = cut(o, see & hand, 'hands'); print('DRESS', n, 'left uncovered elsewhere', int((see & ~up & ~hand).sum()))
        data = {}
        for k, q in P.items(): thin(q, KEEP[k]); a = arrays(q, names, own); lost = int((a['w'].sum(1) < .5).sum()); print('DRESS', n, k, len(a['pos']), 'points', len(a['tri']), 'triangles', 'unattached', lost, 'height', a['pos'][:, 1].min().round(2), a['pos'][:, 1].max().round(2)); data |= {f'{k}_{f}': v for f, v in a.items()}
        np.savez(f'{out}/{n}.npz', bones=names, heads=np.array(list(at.values())), names=names, parts=list(P), wear=[suit, shoes, hair or ''], **data)
