# The tools every gun is made with: shapes, cuts and joins. Run by shotgun.py and rifle.py. The cuts are made with Bool Tool (extensions.blender.org/add-ons/bool-tool).
# Millimetres. Each side view is drawn as (forward, up): forward is the game's -z, up its y. In Blender forward is +Y, up is +Z, and +X is the gun's right side.
import bpy, bmesh, sys, os, math, json, base64, addon_utils
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
OUT, MODE = sys.argv[sys.argv.index('--') + 1:][:2]; HERE = os.path.dirname(os.path.abspath(__file__)); BT = 'bl_ext.blender_org.bool_tool'
assert addon_utils.enable(BT, default_set=True), 'Bool Tool is not installed'
bpy.ops.wm.read_homefile(use_empty=True); bpy.context.preferences.addons[BT].preferences.solver = 'EXACT'
PARTS = {}  # moving part -> its objects

# ---- shapes
def obj(name, verts, faces, mat='steel', part='body'):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free(); o['mat'] = mat
    if part: PARTS.setdefault(part, []).append(o)
    return o
def prism(name, pts, w, x=0, **k):  # a side view, given a width
    n = len(pts); return obj(name, [(x + s * w / 2, f, u) for s in (-1, 1) for f, u in pts], [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], **k)
def along(name, pts, f0, f1, **k):  # a front view (x, up), run from f0 to f1
    n = len(pts); return obj(name, [(x, f, u) for f in (f0, f1) for x, u in pts], [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], **k)
def box(name, x0, x1, f0, f1, u0, u1, **k): return along(name, [(x0, u0), (x1, u0), (x1, u1), (x0, u1)], f0, f1, **k)
def round_rect(x0, x1, y0, y1, rs, seg=5):  # rs: corner radii, from (x0, y0) round by (x1, y0)
    out = []
    for (cx, cy, a), r in zip([(x0, y0, 180), (x1, y0, 270), (x1, y1, 0), (x0, y1, 90)], rs):
        ox, oy = cx + (r if cx == x0 else -r), cy + (r if cy == y0 else -r)
        out += [(cx, cy)] if not r else [(ox + r * math.cos(math.radians(a + 90 * i / seg)), oy + r * math.sin(math.radians(a + 90 * i / seg))) for i in range(seg + 1)]
    return out
def lathe(name, prof, up=0, x=0, seg=32, axis='f', at=0, closed=False, **k):  # prof: (forward, radius). axis 'x' turns it to lie across the gun, with `at` as its place forward
    V, F, ring = [], [], []
    for f, r in prof:
        if r < 1e-6: ring.append([len(V)]); V.append((x, f, up) if axis == 'f' else (x + f, at, up)); continue
        ring.append(list(range(len(V), len(V) + seg)))
        for i in range(seg): a = 2 * math.pi * (i + .5) / seg; V.append((x + r * math.cos(a), f, up + r * math.sin(a)) if axis == 'f' else (x + f, at + r * math.cos(a), up + r * math.sin(a)))
    for a, b in list(zip(ring, ring[1:])) + ([(ring[-1], ring[0])] if closed else []):
        for i in range(seg):
            j = (i + 1) % seg; q = [a[0]] if len(a) == 1 else [a[i], a[j]]; q += [b[0]] if len(b) == 1 else [b[j], b[i]]
            if len(q) > 2: F.append(q)
    if not closed: F += [r for r in (ring[0], ring[-1]) if len(r) > 1]
    return obj(name, V, F, **k)
def rod(name, r, f0, f1, up, x=0, c=0, **k): return lathe(name, [(f0, r - c), (f0 + c, r), (f1 - c, r), (f1, r - c)] if c else [(f0, r), (f1, r)], up, x, **k)
def smooth_line(P, step, loop=False):  # a rounded line through the points (Catmull-Rom), evenly spaced
    P = [np.array(p, float) for p in P]; n = len(P); out = []
    for i in range(n if loop else n - 1):
        p0, p1, p2, p3 = [P[j % n] if loop else P[max(0, min(n - 1, j))] for j in (i - 1, i, i + 1, i + 2)]
        for t in np.linspace(0, 1, 24, endpoint=False): out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(P[0] if loop else P[-1]); out = np.array(out); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]; k = max(3, round(d[-1] / step)); at = np.linspace(0, d[-1], k + 1)[:k if loop else None]
    return np.stack([np.interp(at, d, out[:, a]) for a in (0, 1)], 1)
def strap(name, P, thick, w, step=3, **k):  # a bent strip: thick may differ along it
    L = smooth_line(P, step); T = np.gradient(L, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1); h = np.interp(np.linspace(0, 1, len(L)), np.linspace(0, 1, len(thick)), thick)[:, None] / 2
    return prism(name, [tuple(p) for p in np.r_[L + N * h, (L - N * h)[::-1]]], w, **k)

# ---- cutting and joining, with Bool Tool
def tool(op, a, bs):
    bpy.ops.object.select_all(action='DESELECT'); names = [b.name for b in bs]
    for b in bs:
        for L in PARTS.values():
            if b in L: L.remove(b)
        b.select_set(True)
    a.select_set(True); bpy.context.view_layer.objects.active = a; r = getattr(bpy.ops.object, 'boolean_auto_' + op)(); assert r == {'FINISHED'} and len(a.data.polygons), (op, a.name, names); assert not [n for n in names if n in bpy.data.objects]; return a
cut = lambda a, *b: tool('difference', a, b)
join = lambda a, *b: tool('union', a, b)
both = lambda a, *b: tool('intersect', a, b)
def edge(o, w, seg=2, angle=32):  # break the sharp edges
    m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle); m.use_clamp_overlap = True; m.harden_normals = False; m.miter_outer = 'MITER_ARC'; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='b'); return o
C = dict(part=None)  # a cutter belongs to no part
def mark(name, text, size, at, right=False, up=None):
    t = bpy.data.curves.new(name, 'FONT'); t.body = text; t.size = size; t.resolution_u = 1; t.extrude = .04; t.space_character = 1.12; o = bpy.data.objects.new(name, t); bpy.context.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, math.pi / 2 if right else -math.pi / 2); o.location = at; bpy.context.view_layer.update()
    m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.transform(o.matrix_world); bpy.data.objects.remove(o); q = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(q); q['mat'] = 'etched'; PARTS['body'].append(q)
def pillow(name, W, most, wide, grid, mat, lim=.8, **k_):  # a side view with softly rounded edges. most: how round it may be at each point; wide(forward, up): half its width there; grid: (f0, f1, step, u0, u1, step) for points inside the flats
    n = len(W); a, b = np.roll(W, 1, 0), np.roll(W, -1, 0); t = b - a; t /= np.linalg.norm(t, axis=1)[:, None]; area = np.sum(W[:, 0] * b[:, 1] - b[:, 0] * W[:, 1]); N = np.stack([-t[:, 1], t[:, 0]], 1) * np.sign(area)  # inwards
    u, v = W - a, b - W; turn = (u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) * np.sign(area) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1)); rad = 5 / np.maximum(1e-3, turn); r = np.where(turn > .03, np.minimum(most, rad * .8), most)
    for _ in range(6): r = np.minimum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2 + lim)
    S, seq = 5, []  # rings from the flat of one side, over the rounded edge, to the flat of the other
    for j in range(S + 1): c = math.pi / 2 * j / S; Q_ = W + N * (r * (1 - math.sin(c)))[:, None]; seq.append((np.array([wide(*p) for p in Q_]) - r + r * math.cos(c), Q_))
    V = [(-h[i], *P[i]) for h, P in seq for i in range(n)] + [(h[i], *P[i]) for h, P in seq[::-1] for i in range(n)]; K = 2 * (S + 1)
    F = [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for k in range(K - 1) for i in range(n)]
    P = seq[0][1]; dist = lambda q: min(np.linalg.norm(P - q, axis=1)); inner = lambda q: sum((P[i][1] > q[1]) != (P[i - 1][1] > q[1]) and q[0] < (P[i - 1][0] - P[i][0]) * (q[1] - P[i][1]) / (P[i - 1][1] - P[i][1]) + P[i][0] for i in range(n)) % 2  # the flats bulge and narrow gently, so they need points of their own
    more = [q for q in (np.array((f, u)) for f in np.arange(*grid[:3]) for u in np.arange(*grid[3:])) if inner(q) and dist(q) > 5]; v2, _, f2, *_ = delaunay_2d_cdt([Vector(p) for p in [*P, *more]], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-4)
    for s in (-1, 1): k0 = len(V); V += [(s * wide(*q), *q) for q in v2]; F += [[k0 + i for i in t] for t in f2]
    b = bmesh.new(); o = obj(name, V, F, mat, **k_); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.02); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary]); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
def half(o, keep_rear, at):  # cut straight across at `at`
    b = bmesh.new(); b.from_mesh(o.data); r = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, at, 0), plane_no=(0, 1, 0), clear_outer=keep_rear, clear_inner=not keep_rear); ed = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]; bmesh.ops.contextual_create(b, geom=ed); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
def copy(o, name, part, mat=None):
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.collection.objects.link(c); PARTS.setdefault(part, []).append(c); c['mat'] = mat or o['mat']; return c
