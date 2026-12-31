# Breaks glass, chairs, plant pots, cups and bottles into pieces with Cell Fracture (extensions.blender.org/add-ons/cell-fracture) and writes blackout/js/shards.js.
# Usage: blender -b --python shards.py
import bpy, bmesh, os, sys, json, base64, math, addon_utils
import numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); JS = os.path.join(HERE, '../../blackout/js/'); rnd = np.random.default_rng(7); CF = 'bl_ext.blender_org.cell_fracture'
assert addon_utils.enable(CF), 'Cell Fracture is not installed'
def mesh(name, V, F): m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, v)) for v in V], [], F); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o
def fracture(o, seeds):  # Cell Fracture grows one piece round each seed point, and the seeds are the points of a child object
    c = mesh('seeds', seeds, []); c.parent = o; before = set(bpy.data.objects); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.context.view_layer.update()
    r = bpy.ops.object.add_fracture_cell_objects(source={'VERT_CHILD'}, source_limit=len(seeds), source_noise=0, cell_scale=(1, 1, 1), recursion=0, margin=0, use_smooth_faces=False, use_sharp_edges=False, use_sharp_edges_apply=False, use_data_match=True, use_island_split=False, material_index=1, use_interior_vgroup=False, use_recenter=False, use_remove_original=False)
    assert r == {'FINISHED'}, r; out = [q for q in bpy.data.objects if q not in before and q.type == 'MESH' and len(q.data.polygons)]; bpy.data.objects.remove(c); return out
OUT = {}

# ---- a sheet of glass, cracked outward from the middle, where the bullet goes through. Only the outline of each shard matters: the game cuts it to the frame and gives it thickness
def pane():
    pts, ways = [(0, 0, 0)], np.sort((np.arange(13) + rnd.uniform(-.32, .32, 13)) / 13 * 2 * math.pi)  # cracks run outward, so the seeds lie along lines from the hole, and each line is cut across in only a few places
    for k, r in enumerate((.03, .085, .2, .43, .85, 1.55)):
        for i, w in enumerate(ways):
            if k == 0 and i % 2: continue
            a = w + rnd.uniform(-.07, .07); q = r * rnd.uniform(.72, 1.3); pts.append((q * math.cos(a), q * math.sin(a), 0))
    s = 1.9; o = mesh('sheet', [(x, y, z) for z in (-.01, .01) for x, y in ((-s, -s), (s, -s), (s, s), (-s, s))], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); out = []
    corners = []; near = .002
    def weld(x, y):  # neighbours must share exactly the same corner, or a hairline gap opens between them
        k = min(corners, key=lambda k: math.hypot(k[0] - x, k[1] - y), default=None)
        if k and math.hypot(k[0] - x, k[1] - y) < near: return k
        corners.append((round(x, 4), round(y, 4))); return corners[-1]
    cells = []
    for q in fracture(o, pts):
        m = q.matrix_world; P = [(m @ v.co) for v in q.data.vertices]; P = [(p.x, p.y) for p in P if p.z > .005]; c = np.mean(P, 0); P.sort(key=lambda p: math.atan2(p[1] - c[1], p[0] - c[0])); cells.append(P)
    cells = [[weld(*p) for p in P] for P in cells]
    def along(a, b):  # every corner lying on the crack from a to b, in order, so that both sides of it have the same corners
        d = np.subtract(b, a); l = math.hypot(*d); on = []
        for k in corners:
            if k in (a, b): continue
            t = np.dot(np.subtract(k, a), d) / l / l; off = abs(d[0] * (k[1] - a[1]) - d[1] * (k[0] - a[0])) / l
            if 0 < t < 1 and off < near: on.append((t, k))
        return [k for _, k in sorted(on)]
    for P in cells:
        P = [p for i, p in enumerate(P) if p != P[i - 1]]
        while True:
            Q = [k for i, a in enumerate(P) for k in (a, *(k for k in along(a, P[(i + 1) % len(P)]) if k not in P))]
            if len(Q) == len(P): break
            P = Q
        out.append(P)
    def odd():  # cracks with a shard on one side only
        n = {}
        for P in out:
            for i, a in enumerate(P): e = frozenset((a, P[(i + 1) % len(P)])); n[e] = n.get(e, 0) + 1
        return {e for e, k in n.items() if k != 2 and not any(all(abs(abs(k[x]) - s) < .003 for k in e) for x in (0, 1))}
    def fill():  # what is left are slivers that belong to no shard: a neighbour takes each one in
        L = odd()
        for P in out:
            for i, a in enumerate(P):
                b = P[(i + 1) % len(P)]
                if frozenset((a, b)) not in L: continue
                k = [k for e in L if a in e for k in e if k not in P and math.hypot(k[0] - a[0], k[1] - a[1]) < .06]; k.sort(key=lambda k: (frozenset((k, b)) not in L, math.hypot(k[0] - b[0], k[1] - b[1])))
                if k: P.insert(i + 1, k[0]); return True
        return False
    for _ in range(400):
        if not odd() or not fill(): break
    assert not odd(), f'{len(odd())} cracks have a shard on one side only'; out = [[x for p in P for x in p] for P in out]
    area = sum(abs(sum(p[i] * p[(i + 3) % len(p)] - p[(i + 2) % len(p)] * p[i + 1] for i in range(0, len(p), 2))) / 2 for p in out); print('PANE', len(out), 'shards, area', round(area, 2), 'of', (2 * s) ** 2); return out

# ---- a solid piece, as the game reads it: place within the box, picture place, slope (and whether the face is a fresh break), corners
def pack(objs, lo, hi, inside_uv):
    rows, seen, idx = [], {}, []
    for o in objs:
        me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data if me.uv_layers else None; no = me.corner_normals; M = o.matrix_world
        for t in me.loop_triangles:
            raw = me.polygons[t.polygon_index].material_index == 1
            for l in t.loops:
                p = (np.array(M @ me.vertices[me.loops[l].vertex_index].co) - lo) / (hi - lo); q = me.polygons[t.polygon_index].normal if raw else no[l].vector; u = inside_uv if raw or not uv else uv[l].uv
                row = (*(int(round(min(1, max(0, c)) * 65535)) for c in p), *(int(round(min(1, max(0, c)) * 65535)) for c in u), *(int(round(c * 127)) for c in q), int(raw))
                if row not in seen: seen[row] = len(rows); rows.append(row)
                idx.append(seen[row])
    a = np.array(rows); return [len(rows), len(idx), base64.b64encode(a[:, :3].astype('<u2').tobytes() + a[:, 3:5].astype('<u2').tobytes() + a[:, 5:].astype('i1').tobytes() + np.array(idx).astype('<u2').tobytes()).decode()]
def smooth(o, deg=40): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg))

# ---- models the game already has, taken apart. Each loose part is closed first, so that it breaks like something solid
src = open(JS + 'furniture.js').read(); STUFF = json.loads(src[src.index('const STUFF = ') + 14:src.rindex(';')])['models']
def model(name, part='stuff'):
    m = STUFF[name]; n, c, t = m['parts'][part]; b = base64.b64decode(t); P = np.frombuffer(b, '<u2', n * 3).reshape(-1, 3) / 65535; U = np.frombuffer(b, '<u2', n * 2, n * 6).reshape(-1, 2) / 65535; I = np.frombuffer(b, '<u2', c, n * 14).reshape(-1, 3); return P, U, I
def islands(P, I):  # triangles that hang together
    key = {}; root = list(range(len(P)))
    def find(a):
        while root[a] != a: root[a] = root[root[a]]; a = root[a]
        return a
    for i, p in enumerate(P): j = key.setdefault(tuple(np.round(p, 3)), i); root[find(i)] = find(j)
    for a, b, c in I: root[find(a)] = find(b); root[find(b)] = find(c)
    G = {}; [G.setdefault(find(t[0]), []).append(t) for t in I]; return sorted(G.values(), key=len, reverse=True)
def solid(name, P, U, tris, scale):
    ids = {}; F = [[ids.setdefault(int(i), len(ids)) for i in t] for t in tris]; o = mesh(name, [P[i] * scale for i in ids], F); order = list(ids); L = o.data.uv_layers.new(name='uv')
    for l in o.data.loops: L.data[l.index].uv = U[order[l.vertex_index]]
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0008); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary]); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.recalc_face_normals(b, faces=b.faces); bad = sum(not e.is_manifold for e in b.edges); b.to_mesh(o.data); b.free(); o.data.materials.append(bpy.data.materials.new('skin')); o.data.materials.append(bpy.data.materials.new('raw')); return o, bad

def chair():
    P, U, I = model('chair'); size = np.array((.44, .95, .46)); out, whole = [], 0
    for k, tris in enumerate(islands(P, I)):
        o, bad = solid(f'part{k}', P, U, tris, size); lo, hi = np.array(o.bound_box).min(0), np.array(o.bound_box).max(0); d = hi - lo; long = int(np.argmax(d)); n = 1 if max(d) < .16 else 2 if max(d) < .5 else 3; flat = sorted(d)[1] > .25
        if flat: n = 5
        cells = []
        if n > 1 and not bad:
            S = np.tile((lo + hi) / 2, (n, 1)); S[:, long] = lo[long] + d[long] * ((np.arange(n) + .5) / n + rnd.uniform(-.12, .12, n))
            if flat: b = [i for i in range(3) if i != int(np.argmin(d))]; S[:, b[0]] = lo[b[0]] + d[b[0]] * rnd.uniform(.1, .9, n); S[:, b[1]] = lo[b[1]] + d[b[1]] * rnd.uniform(.1, .9, n)
            else: S += rnd.uniform(-.25, .25, S.shape) * d * .5
            cells = fracture(o, [tuple(s) for s in S])
        v = lambda q: sum((q.data.vertices[t.vertices[0]].co.cross(q.data.vertices[t.vertices[1]].co)).dot(q.data.vertices[t.vertices[2]].co) / 6 for t in (q.data.calc_loop_triangles() or q.data.loop_triangles))
        if cells and abs(sum(map(v, cells)) - v(o)) > .08 * abs(v(o)): print('  lost some of', k, sum(map(v, cells)), v(o)); cells = []
        whole += not cells; use = cells or [o]; [smooth(q) for q in use]; out += [[q] for q in use]; print('  part', k, len(tris), 'size', np.round(d, 2), 'open', bad, '->', len(use))
    uv = U[I[len(I) // 2][0]]; OUT['chair'] = [pack(q, np.zeros(3), size, uv) for q in out]; print('CHAIR', len(out), 'pieces,', whole, 'left whole,', sum(p[1] // 3 for p in OUT['chair']), 'triangles')

def revolve(prof, seg=22):  # (radius, up), from the middle of the bottom, round the outside, and back down the inside
    V, F, R = [], [], []
    for r, u in prof:
        if r < 1e-6: R.append([len(V)]); V.append((0, u, 0)); continue
        R.append(list(range(len(V), len(V) + seg))); V += [(r * math.cos(2 * math.pi * i / seg), u, r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
    for a, b in zip(R, R[1:]):
        for i in range(seg): j = (i + 1) % seg; q = ([a[0]] if len(a) == 1 else [a[i], a[j]]) + ([b[0]] if len(b) == 1 else [b[j], b[i]]); F.append(q) if len(q) > 2 else None
    o = mesh('v', V, F); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); [o.data.materials.append(bpy.data.materials.new(x)) for x in ('skin', 'raw')]; return o
def vessel(name, prof, n, seg=22):  # 1 wide and 1 high; the game stretches it
    o = revolve(prof, seg); S = []; top = max(u for _, u in prof)
    for i in range(n): a = 2 * math.pi * (i * .618 + rnd.uniform(0, .2)); r = .45; S.append((r * math.cos(a), top * (i + rnd.uniform(.1, .9)) / n, r * math.sin(a)))
    C = fracture(o, S); [smooth(q, 50) for q in C]; lo, hi = np.array((-.5, 0, -.5)), np.array((.5, 1, .5)); OUT[name] = [pack([q], lo, hi, (.5, .5)) for q in C]; print(name.upper(), len(C), 'pieces', sum(p[1] // 3 for p in OUT[name]), 'triangles')

def plant():
    P, U, I = model('plant'); size = np.array((.62, 1.35, .66)); L = islands(P, I)
    pot = L[0]; q = P[np.unique(pot)] * size; lo, hi = q.min(0), q.max(0); c = (lo + hi) / 2; index = {tuple(int(x) for x in t): i for i, t in enumerate(I)}  # the pot is the biggest part
    OUT['pot'] = dict(at=[round(float(c[0] - size[0] / 2), 4), round(float(c[2] - size[2] / 2), 4)], w=round(float(max(hi[0] - lo[0], hi[2] - lo[2])), 4), h=round(float(hi[1]), 4), tris=sorted(index[tuple(int(x) for x in t)] for t in pot)); print('POT', OUT['pot']['at'], OUT['pot']['w'], OUT['pot']['h'], len(pot), 'of', len(I), 'triangles')

OUT['pane'] = [pane(), pane()]
chair()
vessel('cup', [(0, 0), (.36, 0), (.42, .06), (.5, 1), (.44, 1), (.36, .12), (0, .12)], 8)
vessel('bottle', [(0, 0), (.46, 0), (.5, .03), (.5, .58), (.46, .66), (.2, .8), (.19, 1), (.13, 1), (.13, .8), (.4, .62), (.43, .55), (.43, .06), (0, .06)], 12)
vessel('jar', [(0, 0), (.35, 0), (.37, .02), (.485, .84), (.5, .85), (.5, 1), (.455, 1), (.44, .85), (.33, .09), (0, .09)], 11, 26)
plant()
f = JS + 'shards.js'; open(f, 'w').write('// Broken pieces, made in Blender with Cell Fracture by tools/shards/shards.py.\n// pane: outlines of shards round a bullet hole, in metres. The others are lists of solid pieces: number of points, number of corners, then place, picture place, slope (the fourth number is 1 on a fresh break) and corners.\nconst SHARDS = ' + json.dumps(OUT, separators=(',', ':')) + ';\n'); print('js', os.path.getsize(f))
