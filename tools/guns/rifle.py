# Models the rifle in Blender, paints it and packs it for the game (pack.sh). It is nobody's real rifle: only the layout is a common one.
# Usage: Blender -b --python tools/guns/rifle.py -- <work folder> [look|bake]     look: only draws it; bake: also paints and packs it
import os
exec(open(os.path.dirname(os.path.abspath(__file__)) + '/shapes.py').read()); GUN, WHOLE = 'rifle', None
def button(name, x, s, prof, up, f, **k): return lathe(name, [(s * a, r) for a, r in prof], up, x, 18, 'x', f, **k)  # something round on side s, standing out from x

# ---- the upper receiver: a round-shouldered block, bored out for the bolt, open on the right for the empty cases and slotted on the left for the handle
U = prism('upper', [(-100, -14), (-100, 20), (-97, 24), (112, 24), (115, 21), (115, -13), (112, -16), (-94, -16)], 60); both(U, along('front', round_rect(-17, 17, -16, 24, (2.5, 2.5, 10, 10)), -200, 200, **C))
join(U, prism('deflector', [(-4, -3), (3.5, -3), (3.5, 15), (-1, 16), (-16, 5), (-16, -1)], 10, 17.2, **C), prism('lip', round_rect(1.5, 58.5, -4.5, 17.5, (3, 3, 3, 3), 3), 4, 16.4, **C))  # the bump that throws the cases clear, and the frame round the port
cut(U, rod('bore', 11, -70, 100, 9, seg=28, **C)); cut(U, prism('port', round_rect(5, 55, -.5, 14, (3, 3, 3, 3), 3), 20, 17, **C))
cut(U, prism('slot', round_rect(18.5, 97, 5.6, 12.4, (3.3, 3.3, 3.3, 3.3), 3), 16, -17, **C)); cut(U, prism('relief', round_rect(14, 101, 2, 16, (5, 5, 5, 5), 3), 2, -17.6, **C))
edge(U, .6)
button('assist', 14.5, 1, [(0, 6.2), (6.5, 6.2), (7.3, 5.5), (7.3, 0)], 7, -48); button('assistknob', 21, 1, [(0, 4.4), (3.6, 4.4), (4.3, 3.7), (4.3, 0)], 7, -48, mat='worn')
rod('hinge', 1.5, 3, 57, -6.6, 18.6, seg=10, mat='worn'); edge(prism('cover', round_rect(5, 55, -20.5, -6.5, (2, 2, .5, .5), 3), 1.5, 18.9, mat='steel'), .4, 1)  # the dust cover, hanging open
# ---- the lower receiver, with the well the magazine goes into
D = prism('lower', [(-97, -14.5), (70, -14.5), (73, -20), (73.5, -47), (70, -51.5), (12, -51.5), (8.5, -48), (3, -38), (-20, -35.5), (-60, -35), (-85, -31), (-99, -23)], 60, mat='alloy'); both(D, along('front', round_rect(-14, 14, -60, -14, (3, 3, 2, 2)), -200, 200, **C))
join(D, prism('well', [(-6, -20), (1, -30), (6.5, -48), (9, -51), (72, -51), (75, -48), (75.5, -30), (72, -20)], 29.6, **C), prism('flare', [(7.4, -46), (7, -50), (9.5, -53), (72.5, -53), (75.8, -50), (75.6, -46)], 32, **C))
cut(D, prism('hole', [(13.2, -60), (4.2, -5), (55.5, -5), (64.5, -60)], 24.6, **C)); cut(D, *[prism('flute', [(16, -27), (20, -41), (66, -41), (63, -27)], 1.6, s * 14.9, **C) for s in (-1, 1)])
edge(D, .7)
for s in (-1, 1):
    for f, u in ((-78, -20.5), (66, -18.5)): button('pin', s * 13.4, s, [(0, 3.4), (1.5, 3.4), (1.9, 3), (1.9, 1.4), (1.3, 1.1), (1.3, 0)], u, f, mat='worn')
    for f, u in ((-8, -27), (-33, -25)): button('pin', s * 13.6, s, [(0, 2), (.8, 2), (1, 1.7), (1, 0)], u, f, mat='worn')
    button('selector', s * 13.6, s, [(0, 5), (1.6, 5), (2, 4.6), (2, 0)], -23.5, -53, mat='steel'); edge(prism('lever', [(-55.5, -21), (-52, -20.5), (-36.5, -20.8), (-35, -22.5), (-36.5, -24.6), (-52, -26), (-55.5, -25.5)], 2.6, s * 16.4, mat='steel'), .7)
button('release', 14.6, 1, [(0, 4.2), (2.4, 4.2), (3, 3.6), (3, 0)], -25.5, 1, mat='steel'); edge(prism('catch', round_rect(-6, 5, -33, -11, (2, 2, 4, 4), 3), 2.4, -15, mat='steel'), .7)
mark('calibre', 'CAL 5.56 MM', 3.6, (-14.05, -14, -31.8)); mark('serial', 'NO. B0-20351', 3.2, (-17.05, 4, -8.5))
edge(strap('guard', [(17, -46), (16.6, -55), (10, -62.3), (-2, -64.6), (-13, -62), (-19.8, -54), (-22, -34)], [4.6, 3, 2.6, 2.6, 2.8, 3.4, 5], 10.5, mat='alloy'), .9)
edge(strap('trigger', [(-2, -34), (-6.5, -45), (-4.5, -53), (-1, -58.5)], [6, 4.6, 3.4, 2.4], 6.6, 2), .8)
# ---- the hand guard: a hollow eight-sided sleeve with slots right through it, and the barrel inside
H = prism('sleeve', [(116, -19.5), (358, -17), (365, -11), (365, 15), (360, 20.5), (116, 21.5)], 60, mat='polymer'); both(H, along('front', round_rect(-22.6, 22.6, -19.5, 21.5, (10, 10, 9, 9), 3), 0, 500, **C)); cut(H, rod('inside', 15.6, 100, 400, 1.5, seg=28, **C))
slot = lambda i, a, b: round_rect(138 + i * 36.5, 164 + i * 36.5, a, b, (3.9,) * 4, 4)
cut(H, *[prism('vent', slot(i, -3, 5), 80, **C) for i in range(6)]); edge(H, .7)  # the slots underneath come last: rounding their edges too makes a mess
cut(H, *[along('under', [(-3.4, -40), (3.4, -40), (3.4, -9), (-3.4, -9)], 141 + i * 36.5, 162 + i * 36.5, **C) for i in range(6)]); lathe('nut', [(108, 14), (108, 16.4), (118, 16.4), (118, 14)], 1.5, seg=32, closed=True)
for s in (-1, 1): button('guardscrew', s * 21.6, s, [(0, 3), (1.4, 3), (1.9, 2.5), (1.9, 1.5), (.9, 1.3), (.9, 0)], 1, 126, mat='worn')
# ---- one rail over both, its teeth cut across it
teeth = [(-96, 22.5)]
for i in range(43): f = -95.5 + i * 10.5; teeth += [(f, 27.2), (f + .4, 31), (f + 5.4, 31), (f + 5.8, 27.2)]
R = prism('rail', teeth + [(357, 27.2), (357, 21)], 40, mat='alloy'); both(R, along('front', [(-7.8, 20), (7.8, 20), (7.8, 24.6), (10.6, 27.3), (10.6, 28.6), (8.4, 31), (-8.4, 31), (-10.6, 28.6), (-10.6, 27.3), (-7.8, 24.6)], -200, 500, **C)); edge(R, .3, 1)
# ---- the barrel, the gas block and the muzzle brake
lathe('barrel', [(62, 5), (62, 10.5), (118, 10.5), (122, 9.6), (366, 8.6), (508, 8.4), (508, 3.2), (62, 3.2)], 1, seg=30, closed=True); edge(join(rod('block', 12, 371, 393, 1, seg=30), box('blocktop', -6, 6, 372.5, 391.5, 6, 18, **C)), .8); rod('gastube', 2.8, 330, 373, 14.5, seg=12, mat='worn')
M = lathe('brake', [(505, 9.4), (508, 12.2), (560, 12.2), (563.5, 10.4), (563.5, 6.2), (512, 5.6), (505, 5.6)], 1, seg=36, closed=True)
cut(M, *[prism('gap', round_rect(521 + i * 12.5, 527.5 + i * 12.5, -5.5, 7.5, (2, 2, 2, 2), 3), 60, **C) for i in range(3)]); edge(M, .4, 1); lathe('crush', [(500, 8), (500, 11), (504.6, 11), (504.6, 8)], 1, seg=30, closed=True, mat='worn'); lathe('dark', [(515, 0), (515, 6), (516, 6), (516, 0)], 1, seg=16, mat='dark')
# ---- sights: a red dot in a short tube (the game adds the glass and the dot), and iron ones folded flat before and behind it
lathe('liner', [(-73.7, 20.4), (-73.7, 21.4), (-16.3, 21.4), (-16.3, 20.4)], 65.5, seg=44, closed=True, mat='dark'); lathe('sight', [(-73.5, 20.9), (-73.5, 22.6), (-72.6, 23.4), (-66, 23.4), (-65.4, 22.6), (-24.6, 22.6), (-24, 23.4), (-17.4, 23.4), (-16.5, 22.6), (-16.5, 20.9)], 65.5, seg=44, closed=True, mat='polymer')
B = prism('mount', [(-67, 28.6), (-21, 28.6), (-21, 34), (-28, 44.6), (-60, 44.6), (-67, 34)], 24, mat='alloy'); cut(B, along('groove', [(-10.8, 20), (10.8, 20), (10.8, 28.8), (8.6, 31.1), (-8.6, 31.1), (-10.8, 28.8)], -100, 0, **C)); cut(B, box('waist', 8, 20, -56, -32, 34.5, 60, **C), box('waist2', -20, -8, -56, -32, 34.5, 60, **C)); edge(B, .9)
for f in (-60, -28): button('nut2', 11.6, 1, [(0, 4), (3.4, 4), (4, 3.4), (4, 1.6), (2.4, 1.4), (2.4, 0)], 31, f, mat='worn')
button('dial', 21.5, 1, [(0, 7), (1.4, 7), (1.4, 6.2), (2, 6.6), (7, 6.6), (7.8, 5.8), (7.8, 0)], 65.5, -45); K = lathe('elevation', [(0, 0), (0, 6), (4.4, 6), (5.2, 5.2), (5.2, 1.2)], 0, 0, 20); K.data.transform(__import__('mathutils').Matrix.Rotation(math.pi / 2, 4, 'X')); K.location = (0, -45, 87.3); bpy.context.view_layer.update()
for a, b, h in ((322, 352, 34.6), (-94, -78, 38.4)): o = prism('folded', [(a, 30.6), (b, 30.6), (b, h - 1.6), (b - 2, h), (a + 4, h - .8), (a, h - 2.6)], 19); cut(o, box('gap', -4.6, 4.6, a + 5, b + 9, h - 2, 50, **C)); edge(o, .8)
# ---- the torch, on a short arm from the hand guard
lathe('torch', [(291, 0), (291, 6.4), (292.5, 7.6), (299, 7.6), (299.6, 10), (301, 10.8), (330, 10.8), (335, 12.7), (351, 12.7), (355, 12.7), (356.4, 11.9), (356.4, 10), (355, 9.8), (355, 0)], 2, 36, 32, mat='polymer')
edge(box('arm', 19, 30, 308, 325, -5, 9, mat='alloy'), 1.2)
for f in (312.5, 320.5): button('armscrew', 0, 1, [(0, 0), (0, 2), (1.2, 2), (1.2, 0)], 0, f, mat='worn').location = (26.5, 0, 9.6)
# ---- the pistol grip
P_ = smooth_line([(-72, -31), (-60, -29), (-30, -29), (-15, -33), (-17.5, -45), (-23, -57), (-24.5, -68), (-28.5, -80), (-30.5, -93), (-36.5, -106), (-40.5, -119), (-46, -132), (-49.5, -140), (-55, -143.5), (-72, -143), (-84, -140.5), (-88, -135), (-85.5, -121), (-78, -100), (-70.5, -80), (-65, -64), (-62.5, -50), (-67, -40)], 4, True)
pillow('grip', P_, np.full(len(P_), 10.5), lambda f, u: np.interp(u, [-143, -125, -95, -60, -40, -29], [14.2, 13.8, 14.4, 12.8, 12.6, 13.4]), (-100, 0, 11., -140, -20, 11.), 'stipple')
# ---- the stock: it slides on a tube, and its foot is rubber. A part of its own, because the game hides it while you aim
Z = dict(part='stock'); lathe('tube', [(-172, 0), (-172, 13.6), (-104, 13.6), (-99, 12), (-99, 0)], 2, seg=32, **Z); N_ = lathe('castle', [(-114, 13), (-114, 16.6), (-101, 16.6), (-101, 13)], 2, seg=36, closed=True, **Z); cut(N_, *[rod('notch', 2, -116, -109, 2 + 17 * math.sin(a), 17 * math.cos(a), seg=8, **C) for a in [2 * math.pi * i / 8 for i in range(8)]])
Q_ = smooth_line([(-161, 19), (-166, 22), (-200, 23), (-290, 24), (-324, 24), (-327, 20), (-327, -30), (-327, -92), (-324, -98), (-308, -98.5), (-298, -94), (-276, -66), (-255, -42), (-238, -28), (-215, -23), (-168, -19.5), (-161, -15)], 5, True)
S_ = pillow('butt', Q_, np.full(len(Q_), 9.), lambda f, u: np.interp(u, [-98, -40, -12, 24], [13.5, 13, 17.4, 17]), (-320, -150, 13., -95, 24, 11.), 'polymer', **Z)
cut(S_, prism('window', smooth_line([(-312, -30), (-312, -72), (-306, -74), (-272, -32), (-276, -27), (-308, -26)], 5, True).tolist(), 80, **C)); cut(S_, prism('sling', round_rect(-318, -300, 5, 12, (3, 3, 3, 3), 3), 80, **C)); cut(S_, prism('side', round_rect(-290, -180, -6, 8, (3, 3, 3, 3), 3), 3, 17.6, **C), prism('side2', round_rect(-290, -180, -6, 8, (3, 3, 3, 3), 3), 3, -17.6, **C))
F_ = smooth_line([(-325, 24), (-336, 23.6), (-339.5, 18), (-339.5, -40), (-338.5, -94), (-335, -99.5), (-325, -99)], 5); F_ = np.r_[F_, [(-325, 24)]][:-1]; edge(prism('pad', F_.tolist(), 29, mat='rubber', **Z), 2.5, 3)
edge(strap('latch', [(-232, -26), (-216, -32), (-196, -31), (-186, -22)], [3, 3.6, 3.6, 3], 10, 4, **Z), .9)
# ---- the magazine: bent, ribbed, with the last rounds showing between its lips
back, front = [smooth_line(p, 4) for p in ([(6.2, -7), (12, -40), (17.5, -82), (25, -125), (35, -163), (45, -194)], [(54, -7), (60, -40), (64.5, -78), (70.5, -115), (80.5, -152), (93, -182)])]
def at(k, side): L = back if side == 0 else front; return np.array([np.interp(k * (len(L) - 1), np.arange(len(L)), L[:, a]) for a in (0, 1)])
def band(k0, k1, a=0., b=1., n=22): return [tuple(at(k, 0) * (1 - a) + at(k, 1) * a) for k in np.linspace(k0, k1, n)] + [tuple(at(k, 0) * (1 - b) + at(k, 1) * b) for k in np.linspace(k1, k0, n)]  # a stretch of its side view
X = dict(part='mag'); G_ = prism('box', band(0, 1), 22.6, mat='polymer', **X); cut(G_, prism('mouth', band(-.0, .05, .1, .93, 4)[:4] and [(9, 2), (12.5, -17), (54, -17), (51, 2)], 17, **C)); edge(G_, 3.4, 3, 50)
for s in (-1, 1):
    cut(G_, *[prism('panel', band(k, k + .062, .13, .87, 4), 1.6, s * 11.4, **C) for k in (.32, .42, .52, .62, .72, .82)])
W_ = [(43.5, -196), (92, -184), (95, -187.5), (95.5, -190.5), (47, -204), (43, -201)]; edge(prism('floor', W_, 25.6, mat='polymer', **X), 1.6, 3)
for s, u in ((-1, -5.6), (1, -12.5)):
    lathe('case', [(9.5, 0), (9.5, 4.4), (10.6, 4.7), (11.4, 4.1), (12.4, 4.6), (37, 4.4), (40.5, 3), (43.5, 2.9), (43.5, 0)], u, s * 3.4, 18, part='rounds', mat='brass'); lathe('bullet', [(43.5, 0), (43.5, 2.7), (47, 2.4), (50.5, 1.3), (52, 0)], u, s * 3.4, 14, part='rounds', mat='copper')
# ---- the handle you pull after the last round, and the bolt it moves
Y = dict(part='handle'); lathe('grip2', [(-48, 0), (-48, 3.7), (-47.2, 4.5)] + [p for i in range(6) for p in ((-46.4 + i * 2.8, 4.5 + i * .07), (-45.8 + i * 2.8, 4 + i * .07), (-45 + i * 2.8, 4 + i * .07), (-44.4 + i * 2.8, 4.5 + i * .07))] + [(-29, 5), (-28, 4.2), (-28, 0)], 9, 0, 20, 'x', 88, mat='bright', **Y); lathe('shaft', [(-29, 0), (-29, 3), (-8, 3), (-8, 0)], 9, 0, 16, 'x', 88, mat='worn', **Y)
O = rod('bolt', 9.6, 3, 60, 9, c=1, seg=28, mat='bright', **Y); cut(O, box('flat', 5, 12, 34, 70, 6, 12.4, **C)); edge(O, .3, 1); edge(box('link', -11, -7, 45, 93, 6.4, 11.6, mat='worn', **Y), .5, 1); edge(box('claw', 4, 8.6, 36, 59, 7, 11, mat='worn', **Y), .4, 1)

exec(open(HERE + '/finish.py').read())
