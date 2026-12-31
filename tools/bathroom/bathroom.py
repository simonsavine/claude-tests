# The toilet, basin, bath and radiator, modelled in Blender with Bool Tool, and written to blackout/js/bathroom.js.
# Usage: blender -b --python bathroom.py -- <work folder> <look|pack> [names]. Millimetres. The front faces -Y (the game's +z), up is Z, and the wall is behind.
import os, sys
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../guns/shapes.py')).read())
from mathutils.bvhtree import BVHTree
ONLY = sys.argv[-1].split(',') if len(sys.argv) - sys.argv.index('--') > 3 else None
TINT = dict(china='#f1efe8', seat='#e9e5d9', chrome='#dfe2e4', dark='#3a3c3e', water='#8fa3a6', cream='#ddd6c2', cloth='#b9c4be', brassy='#b59a5a')
GAME = dict(china='ceramic', seat='ceramic', chrome='metal', dark='metal', water='ceramic', cream='ceramic', cloth='cloth', brassy='metal')

def egg(hw, front, back, n=36, pf=2.1, pb=2.6, x=0):  # an outline: half its width, how far forward and back, and how square each end is
    out, mid = [], (front + back) / 2 if pf == pb else front + (back - front) * .55
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n; c, s = math.cos(a), math.sin(a); p = pb if s > 0 else pf
        out.append((x + hw * math.copysign(abs(c) ** (2 / p), c), mid + (back - mid if s > 0 else mid - front) * math.copysign(abs(s) ** (2 / p), s)))
    return out
def loft(name, rings, mat='china', part='body', close=True):  # rings: (up, outline)
    n = len(rings[0][1]); V = [(x, y, z) for z, r in rings for x, y in r]; F = [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for k in range(len(rings) - 1) for i in range(n)]
    if close: F += [list(range(n)), list(range(len(V) - n, len(V)))]
    return obj(name, V, F, mat, part)
def soft(rings, k=3):  # a smooth curve through a few outlines
    R = [np.array([(*p, z) for p in r]) for z, r in rings]; out = []
    for i in range(len(R) - 1):
        a, b, c, d = R[max(0, i - 1)], R[i], R[i + 1], R[min(len(R) - 1, i + 2)]
        for j in range(k): t = j / k; q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((float(q[0, 2]), [tuple(p[:2]) for p in q]))
    return out + [(rings[-1][0], rings[-1][1])]
def pipe(name, pts, r, mat='chrome', seg=10, step=9, part='body'):  # a round tube along a bent line
    P = [np.array(p, float) for p in pts]; L = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]; m = max(1, round(np.linalg.norm(c - b) / step)) if len(P) > 2 else 1
        for j in range(m): t = j / m; L.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L.append(P[-1]); u = None; V = []
    for i, p in enumerate(L):
        t = L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]; t /= np.linalg.norm(t)
        if u is None: u = np.cross(t, (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0))
        u = u - t * u.dot(t); u /= np.linalg.norm(u); v = np.cross(t, u); V += [tuple(p + r * (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg))) for k in range(seg)]
    n = len(L); return obj(name, V, [[i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k] for i in range(n - 1) for k in range(seg)] + [list(range(seg)), list(range((n - 1) * seg, n * seg))], mat, part)
def turned(name, prof, x, y, mat='chrome', seg=20, part='body'):  # a round piece standing up: (up, radius)
    V, F, R = [], [], []
    for z, r in prof: R.append(list(range(len(V), len(V) + seg))); V += [(x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z) for i in range(seg)]
    for a, b in zip(R, R[1:]): F += [[a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]] for i in range(seg)]
    return obj(name, V, F + [R[0], R[-1]], mat, part)
def slab(name, x0, x1, y0, y1, z0, z1, r, mat='china', part='body', seg=5): return loft(name, [(z0, round_rect(x0, x1, y0, y1, (r,) * 4, seg)), (z1, round_rect(x0, x1, y0, y1, (r,) * 4, seg))], mat, part)
def tap(name, x, y, z, spout=95, turn=0.):  # a pillar tap: a body, a cross handle with a cap, and a bent spout
    turned(name, [(z, 21), (z + 5, 21), (z + 9, 15), (z + 34, 12.5), (z + 42, 15), (z + 52, 15), (z + 57, 9), (z + 70, 8)], x, y); h = z + 74
    for k in range(4): a = turn + k * math.pi / 2; pipe(name + 'x', [(x, y, h), (x + 24 * math.cos(a), y + 24 * math.sin(a), h)], 4.6, seg=8); e = (x + 25 * math.cos(a), y + 25 * math.sin(a)); turned(name + 'b', [(h - 5, 3), (h - 3, 6), (h + 3, 6), (h + 5, 3)], *e, seg=8)
    turned(name + 'c', [(h - 8, 9), (h + 4, 10), (h + 9, 7), (h + 10, 2)], x, y, seg=14)
    if spout: pipe(name + 's', [(x, y, z + 40), (x, y - spout * .45, z + 46), (x, y - spout * .85, z + 38), (x, y - spout, z + 17)], 8.5, seg=12)

def toilet():
    pan = loft('pan', soft([(0, egg(108, -178, 215, pb=4)), (18, egg(106, -176, 213, pb=4)), (45, egg(94, -158, 206, pb=4)), (130, egg(84, -142, 196, pb=4)), (215, egg(104, -178, 190, pb=4)), (290, egg(146, -238, 178, pb=3.4)), (350, egg(177, -288, 160, pb=3)), (378, egg(185, -302, 150, pb=2.8)), (394, egg(184, -301, 149, pb=2.8)), (402, egg(178, -294, 143, pb=2.8))], 3))
    join(pan, edge(slab('back', -118, 118, 60, 306, 262, 396, 34), 8, 2))
    cut(pan, loft('bowl', soft([(410, egg(132, -240, 82)), (392, egg(131, -239, 81)), (352, egg(126, -226, 76)), (290, egg(98, -176, 62)), (235, egg(62, -112, 42)), (196, egg(36, -66, 20)), (180, egg(22, -46, 2))], 3), **C))
    cut(pan, loft('rim', [(385, egg(142, -250, 92)), (372, egg(142, -250, 92))], **C)); edge(pan, 3, 2, 40)  # the hollow under the rim that the water runs from
    loft('water', [(232, egg(60, -109, 41)), (233, egg(60, -109, 41))], 'water')
    seat = loft('seat', [(405, egg(184, -302, 118, pb=3.2)), (424, egg(186, -304, 118, pb=3.2))], 'seat'); cut(seat, loft('hole', [(390, egg(116, -226, 62)), (440, egg(112, -222, 58))], **C)); edge(seat, 6.5, 2, 40)
    lid = loft('lid', [(0, egg(186, -414, 0, pb=5)), (15, egg(186, -414, 0, pb=5))], 'seat'); cut(lid, loft('dish', [(-1, egg(166, -394, -34, pb=5)), (5, egg(162, -390, -38, pb=5))], **C)); edge(lid, 5, 2, 40)
    a = math.radians(-94); lid.data.transform(__import__('mathutils').Matrix.Translation((0, 104, 432)) @ __import__('mathutils').Matrix.Rotation(a, 4, 'X'))
    for s in (-1, 1): lathe('hinge', [(s * 78 - 17, 8), (s * 78 + 17, 8)], up=431, axis='x', at=103, seg=14, mat='chrome'); turned('boltcap', [(20, 11), (27, 11), (33, 7), (35, 2)], s * 96, 60, 'seat', 12)
    tank = loft('tank', [(z, round_rect(-w, w, y0, 306, (r, r, 12, 12), 6)) for z, w, y0, r in ((388, 166, 178, 30), (394, 172, 172, 34), (480, 182, 166, 36), (812, 192, 162, 38))]); edge(tank, 2.5, 2, 50)
    top = slab('top', -200, 200, 155, 308, 814, 846, 40); cut(top, turned('well', [(839, 31), (860, 31)], 0, 232, part=None, seg=28)); edge(top, 6, 3, 40)
    ring_ = turned('ring', [(837, 30), (847, 30)], 0, 232, seg=28); cut(ring_, turned('r2', [(830, 25), (860, 25)], 0, 232, part=None, seg=28))
    but = turned('button', [(836, 24), (845, 24), (847, 21)], 0, 232, seg=28); cut(but, box('slit', -30, 30, 232, 228.5, 841, 860, **C))
    pipe('feed', [(228, 300, 190), (228, 268, 190), (222, 250, 206), (212, 236, 250), (180, 232, 330), (150, 230, 392)], 5, seg=8, step=22); turned('valve', [(172, 9), (176, 12), (204, 12), (208, 8)], 228, 262, seg=12); lathe('knob', [(238, 5), (252, 5), (254, 13), (264, 13), (266, 10)], up=190, axis='x', at=262, seg=10, mat='dark'); 

def basin():
    top = loft('bowl', soft([(640, egg(92, -40, 200, pb=6)), (672, egg(128, -92, 206, pb=6)), (716, egg(206, -168, 214, pf=2.5, pb=8)), (762, egg(262, -208, 219, pf=2.9, pb=9)), (800, egg(278, -219, 220, pf=3.1, pb=10)), (832, egg(280, -220, 220, pf=3.1, pb=10)), (846, egg(279, -219, 220, pf=3.1, pb=10))], 3))
    cut(top, loft('rimstep', [(840, egg(262, -203, 203, pf=3, pb=9)), (860, egg(266, -207, 207, pf=3, pb=9))], **C))  # a low lip all the way round keeps the water in
    cut(top, loft('hollow', soft([(860, egg(210, -180, 84, pf=2.3, pb=2.7)), (836, egg(206, -177, 81, pf=2.3, pb=2.7)), (800, egg(194, -166, 73, pf=2.3, pb=2.6)), (752, egg(154, -132, 48)), (716, egg(92, -88, 12)), (700, egg(34, -52, -2))], 3), **C))
    for s in (-1, 1): cut(top, loft('soap', soft([(850, egg(44, 104, 172, 28, 2.4, 2.4, s * 206)), (836, egg(41, 107, 169, 28, 2.4, 2.4, s * 206)), (828, egg(30, 118, 158, 28, 2.4, 2.4, s * 206))], 2), **C))
    edge(top, 4, 3, 34)
    loft('leg', soft([(0, egg(112, -84, 172, 36, 2.8, 5)), (14, egg(112, -84, 172, 36, 2.8, 5)), (34, egg(98, -70, 164, 36, 2.8, 5)), (70, egg(84, -54, 156, 36, 2.8, 5)), (330, egg(72, -38, 150, 36, 2.8, 5)), (560, egg(82, -46, 158, 36, 2.8, 5)), (662, egg(106, -72, 176, 36, 2.8, 5))], 2))
    for s in (-1, 1): tap('tap', s * 98, 146, 840, 88, .5 * s)
    r = turned('drain', [(698, 27), (704, 27), (706, 24)], 0, -26, seg=24); cut(r, turned('d2', [(701, 19), (720, 19)], 0, -26, part=None, seg=24)); turned('plug', [(699, 18), (704, 17), (708, 8), (709, 3)], 0, -26, 'dark', 16)
    o = lathe('over', [(69, 13), (82, 13)], up=797, seg=18, mat='chrome'); cut(o, lathe('o2', [(60, 8.5), (74, 8.5)], up=797, seg=18, **C))

def rect(x0, x1, y, r, sq=6): return round_rect(x0, x1, -y, y, (r,) * 4, sq)
def bath():
    b = loft('skirt', [(0, rect(-972, 972, 350, 24)), (250, rect(-972, 972, 351, 24)), (515, rect(-972, 972, 352, 24))]); join(b, edge(loft('lip', [(506, rect(-1000, 1000, 380, 62)), (560, rect(-1000, 1000, 380, 62))]), 17, 4, 40))
    cut(b, loft('toe', [(-5, round_rect(-930, 930, -400, -312, (4,) * 4, 1)), (62, round_rect(-930, 930, -400, -312, (4,) * 4, 1))], **C))
    for x0, x1 in ((-912, -316), (-298, 298), (316, 912)): cut(b, along('panel', round_rect(x0, x1, 104, 462, (26,) * 4, 5), -400, -340, part=None))
    cut(b, loft('inside', soft([(575, rect(-893, 905, 304, 150)), (548, rect(-889, 900, 300, 148)), (500, rect(-880, 880, 291, 146)), (340, rect(-862, 800, 268, 140)), (205, rect(-840, 700, 240, 132)), (150, rect(-800, 610, 205, 120)), (132, rect(-740, 520, 150, 100)), (126, rect(-690, 440, 90, 70))], 3), **C)); edge(b, 7, 3, 34)
    r = turned('drain', [(126, 34), (133, 34), (135, 30)], -610, 0, seg=24); cut(r, turned('d2', [(130, 23), (150, 23)], -610, 0, part=None, seg=24)); turned('plug', [(127, 22), (133, 21), (137, 9), (138, 3)], -610, 0, 'dark', 16)
    o = lathe('over', [(-884, 30), (-868, 30), (-865, 26)], up=430, axis='x', at=0, seg=24, mat='chrome'); [cut(o, along('slot', [(-9 + k * 9 - 2.6 - 0, -12), (0, 0), (0, 12)], 0, 1, part=None)) for k in ()]
    # a mixer on the end of the bath: two legs, a bar, two cross handles, a spout and a hand shower on its cradle
    X = -948
    for s in (-1, 1): turned('leg', [(558, 24), (563, 24), (567, 14), (610, 12), (616, 16), (640, 16)], X, s * 75, seg=16); lathe('cap', [(s * 112, 11), (s * 122, 11)] if s > 0 else [(-122, 11), (-112, 11)], up=632, x=X, seg=14, mat='chrome')
    for s in (-1, 1):
        for k in range(4): a = .4 + k * math.pi / 2; pipe('cross', [(X, s * 128, 632), (X + 25 * math.cos(a), s * 128, 632 + 25 * math.sin(a))], 5, seg=8)
        lathe('hub', [(s * 128 - 9, 9), (s * 128 + 9, 9)], up=632, x=X, seg=12, mat='chrome')
    rod('bar', 15, -114, 114, 632, X, 3, seg=16, mat='chrome'); pipe('spout', [(X, 0, 632), (X + 45, 0, 637), (X + 88, 0, 628), (X + 102, 0, 600)], 12, seg=14)
    turned('post', [(640, 11), (700, 8), (712, 8)], X, 0, seg=14); pipe('cradle', [(X, -26, 726), (X, -14, 710), (X, 14, 710), (X, 26, 726)], 4.5, seg=8)
    pipe('handle', [(X, 118, 722), (X, 20, 726), (X, -50, 728)], 9.5, seg=12, step=60); lathe('rose', [(0, 14), (12, 33), (22, 35), (24, 31)], up=0, seg=22, mat='chrome'); q = bpy.data.objects['rose']; M = __import__('mathutils').Matrix; q.data.transform(M.Translation((X, -66, 738)) @ M.Rotation(math.radians(-62), 4, 'X'))
    pipe('hose', [(X, 118, 722), (X + 6, 150, 700), (X + 14, 168, 640), (X + 30, 150, 585), (X + 34, 90, 572), (X + 22, 30, 590), (X, 0, 618)], 5.5, seg=8, step=16)
    # the rail, its rings and a curtain pushed to one end
    Y = -428; lathe('rail', [(-1040, 11), (1040, 11)], up=2000, axis='x', at=Y, seg=12, mat='chrome'); [lathe('rose2', [(s * 1034 - 6, 26), (s * 1034 + 6, 26)], up=2000, axis='x', at=Y, seg=16, mat='chrome') for s in (-1, 1)]
    N_ = 10; W = 640; cols = N_ * 8; V, F = [], []
    for back in (0, 1):
        for j, (z, amp) in enumerate(((1962, 20), (1900, 26), (1400, 31), (800, 34), (300, 37))):
            for i in range(cols + 1): t = i / cols; a = t * N_ * 2 * math.pi; wob = math.sin(t * 9 + z * .002) * 9; V.append((330 + t * W + math.sin(a * 2) * 5 + wob, Y + math.cos(a) * amp * (.8 + .25 * math.sin(t * 17 + 1)) + back * 2.5, z + (8 * math.cos(a) if z == 1962 else 6 * math.sin(t * 13) if z == 300 else 0)))
    n = cols + 1; at = lambda b, j, i: (b * 5 + j) * n + i
    F = [[at(0, j, i), at(0, j, i + 1), at(0, j + 1, i + 1), at(0, j + 1, i)] for j in range(4) for i in range(cols)] + [[at(1, j, i), at(1, j + 1, i), at(1, j + 1, i + 1), at(1, j, i + 1)] for j in range(4) for i in range(cols)] + [[at(0, j, i), at(1, j, i), at(1, j, i + 1), at(0, j, i + 1)] for j in (0, 4) for i in range(cols)] + [[at(0, j, i), at(0, j + 1, i), at(1, j + 1, i), at(1, j, i)] for j in range(4) for i in (0, cols)]
    obj('curtain', V, F, 'cloth')
    for k in range(N_ + 1): x = 330 + k / N_ * W + math.sin(k / N_ * 9 + 3.9) * 9; pipe('ring', [(x, Y + 17 * math.cos(a), 1986 + 21 * math.sin(a)) for a in (i * math.pi / 4 for i in range(9))], 1.8, seg=5, step=40)

def radiator():  # an old cast-iron one: fourteen sections, each with two columns, on feet
    n, P_ = 14, 62
    for i in range(n):
        x = (i - (n - 1) / 2) * P_; e = i in (0, n - 1); s = along_x('sec', round_rect(-64, 64, 0 if e else 72, 640, (34 if not e else 8, 34 if not e else 8, 40, 40), 3), x - 24, x + 24)
        cut(s, along_x('gap', round_rect(-13, 13, 158, 560, (13,) * 4, 2), x - 40, x + 40, part=None))
        if e: cut(s, along_x('arch', round_rect(-38, 38, -40, 74, (30,) * 4, 3), x - 40, x + 40, part=None))
        edge(s, 15, 2, 50)
    for z in (116, 598): lathe('nipple', [(-(n - 1) / 2 * P_, 21), ((n - 1) / 2 * P_, 21)], up=z, axis='x', at=0, seg=12, mat='cream')
    X = (n - 1) / 2 * P_ + 22
    for s in (-1, 1): lathe('union', [(s * X, 15), (s * (X + 34), 15)] if s > 0 else [(-X - 34, 15), (-X, 15)], up=116, axis='x', at=0, seg=12, mat='brassy'); turned('elbow', [(96, 13), (100, 17), (132, 17), (136, 13)], s * (X + 42), 0, 'brassy', 12); pipe('drop', [(s * (X + 42), 0, 100), (s * (X + 42), 0, 0)], 9, 'cream', 10); turned('collar', [(0, 21), (5, 21), (8, 13)], s * (X + 42), 0, 'chrome', 14)
    turned('wheel', [(136, 7), (146, 7), (149, 21), (168, 23), (174, 19), (175, 6)], -(X + 42), 0, 'dark', 14); turned('lock', [(136, 12), (152, 12), (156, 8)], X + 42, 0, 'brassy', 12)
def along_x(name, pts, x0, x1, mat='cream', part='body'):
    n = len(pts); return obj(name, [(x, y, z) for x in (x0, x1) for y, z in pts], [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], mat, part)

out = {}
for name, make in dict(toilet=toilet, basin=basin, bath=bath, radiator=radiator).items():
    if ONLY and name not in ONLY: continue
    bpy.ops.wm.read_homefile(use_empty=True); PARTS.clear(); bpy.context.preferences.addons[BT].preferences.solver = 'EXACT'; make(); L = PARTS['body']
    for o in L:
        b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.05); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=.05); bmesh.ops.inset_individual(b, faces=[f for f in b.faces if len(f.verts) > 4 and f.calc_area() > 15000 and all(l.is_convex for l in f.loops)], thickness=16); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); bad = sum(not e.is_manifold for e in b.edges); vol = b.calc_volume(signed=True); b.to_mesh(o.data); b.free()
        if bad or vol <= 0: print('OPEN', name, o.name, bad, round(vol))
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(42)); m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; bpy.ops.object.modifier_apply(modifier='w')
    # how much light reaches each point, from the piece itself, the floor and the wall behind it
    V, F = [], []
    for o in L: k = len(V); V += [v.co[:] for v in o.data.vertices]; F += [[k + i for i in p.vertices] for p in o.data.polygons]
    back = max(v[1] for v in V) + 4; k = len(V); V += [(-3000, -3000, -1), (3000, -3000, -1), (3000, 3000, -1), (-3000, 3000, -1), (-3000, back, 0), (3000, back, 0), (3000, back, 3000), (-3000, back, 3000)]; F += [[k, k + 1, k + 2, k + 3], [k + 4, k + 5, k + 6, k + 7]]
    tree = BVHTree.FromPolygons(V, F); rnd = np.random.default_rng(3); D = rnd.normal(size=(96, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; cache = {}
    def light(p, q):
        key = (*(round(c, 1) for c in p), *(round(c, 1) for c in q))
        if key not in cache:
            near = 0.; tot = 0.; at = Vector(p) + Vector(q) * 1.2
            for d in D:
                d = Vector(d); c = d.dot(q)
                if c < 0: d, c = -d, -c
                hit = tree.ray_cast(at, d, 260)[3]; tot += c; near += c * (1 if hit is None else min(1, hit / 260) ** .7)
            cache[key] = near / tot
        return cache[key]
    groups = {}
    for o in L: groups.setdefault(o['mat'], []).append(o)
    P = np.array(V[:k]) / 1000; P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); lo, hi = P.min(0) - .0005, P.max(0) + .0005; parts = []; total = 0
    for mat, objs in groups.items():
        seen, rows, idx = {}, [], []
        for o in objs:
            me = o.data; me.calc_loop_triangles(); no = me.corner_normals
            for t in me.loop_triangles:
                for l in t.loops:
                    v = me.vertices[me.loops[l].vertex_index].co; q = no[l].vector; s = light(v, q); g = np.array((v.x, v.z, -v.y)) / 1000
                    row = (*np.round((g - lo) / (hi - lo) * 65535).astype(int).tolist(), *(round(c * 127) for c in (q.x, q.z, -q.y)), round(s * 127))
                    if row not in seen: seen[row] = len(rows); rows.append(row)
                    idx.append(seen[row])
        a = np.array(rows); raw = a[:, :3].astype('<u2').tobytes() + a[:, 3:].astype('i1').tobytes() + np.array(idx).astype('<u2').tobytes(); assert len(rows) < 65536; parts.append([GAME[mat], TINT[mat], len(rows), len(idx), base64.b64encode(raw).decode()]); total += len(idx) // 3
    out[name] = dict(lo=[round(float(c), 4) for c in lo], hi=[round(float(c), 4) for c in hi], parts=parts); print('MADE', name, total, 'triangles', {m: sum(len(p.vertices) - 2 for o in g for p in o.data.polygons) for m, g in groups.items()}, 'size', np.round(hi - lo, 3), flush=True)
    if MODE == 'look': bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{name}.blend')
if not ONLY:
    f = os.path.join(HERE, '../../blackout/js/bathroom.js'); open(f, 'w').write('// The toilet, basin, bath and radiator, modelled in Blender by tools/bathroom/bathroom.py.\n// Each part: material, tint, number of points, number of corners, then place (16-bit steps between lo and hi), slope, how much light reaches it, and corners.\nconst BATHROOM = ' + json.dumps(out, separators=(',', ':')) + ';\n'); print('js', os.path.getsize(f))
