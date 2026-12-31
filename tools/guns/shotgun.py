# Models the pump shotgun in Blender, paints it and packs it for the game (pack.sh).
# Usage: Blender -b --python tools/guns/shotgun.py -- <work folder> [look|bake]     look: only draws it; bake: also paints and packs it
import os
exec(open(os.path.dirname(os.path.abspath(__file__)) + '/shapes.py').read()); GUN = 'shotgun'

# ---- the receiver: a milled block with a rounded top, bored out for the bolt, open on the right for the empty shells and underneath for the fresh ones
side = [(120, -24), (120, 44), (-42, 44), (-50, 43.3), (-57, 41.2), (-62.5, 37.6), (-66.3, 32.4), (-67.5, 26), (-66.5, 17), (-60, -6), (-53, -20), (-49, -24)]
R = prism('receiver', side, 60); both(R, along('front', round_rect(-18, 18, -24, 44, (2.5, 2.5, 11, 11)), -200, 200, **C))
cut(R, rod('tunnel', 12.8, -48, 112, 29.5, seg=28, **C))
cut(R, prism('ejection', round_rect(10, 80, 14.5, 36, (4, 4, 4, 4), 4), 20, 20, **C))
cut(R, prism('bevel', [(80, 14.5), (92, 17), (92, 33.5), (80, 36)], 3, 18.6, **C))  # the relief in front of the ejection port
cut(R, along('loading', round_rect(-10.6, 10.6, -40, 22, (0, 0, 3, 3), 3), 27, 109, **C))
for s in (-1, 1):
    cut(R, box('seam', s * 17.5 - .8 if s > 0 else -18.4, 18.4 if s > 0 else -16.7, -62, 22, -17.6, -16.7, **C))  # where the trigger plate meets the receiver
    for f, u in ((13, -10.5), (-37, -10.5)): cut(R, lathe('pinhole', [(-3, 3.1), (3, 3.1)], u, s * 18, 16, 'x', f, **C))
    cut(R, box('barslot', s * 13.5 - 2, s * 13.5 + 2, 100, 130, -2.8, 4.8, **C))
for i in range(-2, 3): cut(R, box('matte', i * 2.3 - .55, i * 2.3 + .55, -34, 112, 43.45, 50, **C))  # fine grooves on top, so it doesn't shine into the eye
edge(R, .55)
for s in (-1, 1):
    for f, u in ((13, -10.5), (-37, -10.5)): lathe('pin', [(-1.2, 2.6), (.6, 2.6), (.95, 2.1), (.95, 1.1), (.5, .8), (.5, 0)] if s > 0 else [(1.2, 2.6), (-.6, 2.6), (-.95, 2.1), (-.95, 1.1), (-.5, .8), (-.5, 0)], u, s * 16.9, 16, 'x', f, mat='worn')
# ---- small engraved marks, as every maker's gun has (none of these is a real maker's)
mark('gauge', '12 GA   2-3/4 IN', 5.2, (-18.05, 84, 8)); mark('serial', 'NO. B0-04127', 4.2, (-18.05, 60, -3.5))
# ---- trigger group
edge(box('plate', -10.5, 10.5, -47, 25, -27, -20, mat='alloy'), .8)
edge(strap('guard', [(18.5, -24), (18.2, -36), (10.5, -46.3), (-2, -49.4), (-13.5, -46.5), (-20.5, -37), (-24.5, -25)], [4.4, 3, 2.7, 2.7, 2.9, 3.6, 5.5], 11, mat='alloy'), .9)
edge(strap('trigger', [(-1.5, -22), (-4, -31), (-1.5, -39), (1.8, -43.5)], [5.5, 4.6, 3.4, 2.4], 6.6, 2, mat='steel'), .8)
lathe('safety', [(-13.2, 0), (-13.2, 2.6), (-12.6, 3.2), (12.2, 3.2), (12.8, 2.7), (12.8, 2.2), (12, 1.8), (12, 0)], -23.3, 0, 16, 'x', -27, mat='worn')
edge(box('release', -8.5, -4, 17, 27, -29.5, -24, mat='steel'), .7)
# ---- barrel, magazine tube, and the ring that joins them
B = lathe('barrel', [(114, 9.4), (114, 13.6), (121, 13.6), (122, 14.6), (131, 14.6), (133, 13), (150, 12.3), (300, 11.6), (560, 11.2), (577.5, 11.2), (579.2, 10.6), (579.8, 9.9), (578.6, 9.3), (520, 9.2), (520, 0)], 30, seg=36)
lathe('tube', [(112, 11.8), (476, 11.8)], 1, seg=30); cap = lathe('cap', [(472, 11), (472, 13.2), (490, 13.2), (494, 11.8), (497, 8.5), (497, 4), (495.6, 3.4), (495.6, 0)], 1, seg=36)
cut(cap, *[rod('flute', 1.5, 474.5, 487.5, 1 + 14.1 * math.sin(a), 14.1 * math.cos(a), seg=8, **C) for a in [2 * math.pi * i / 16 for i in range(16)]]); edge(cap, .3, 1)
K = rod('clamp', 14.6, 441, 461, 1, seg=36); join(K, rod('clamp2', 13.9, 441, 461, 30, seg=36, **C), box('waist', -7, 7, 441, 461, 4, 27, **C)); cut(K, box('split', -1, 1, 430, 470, 13.4, 17.3, **C)); edge(K, .8)
for s in (-1, 1): lathe('screw', [(0, 4.1), (s * 2.6, 4.1), (s * 3.2, 3.5), (s * 3.2, 1.9), (s * 1.4, 1.7), (s * 1.4, 0)], 15.5, s * 6.8, 18, 'x', 451, mat='worn')
edge(strap('swivel', [(486, -10), (486, -18), (482, -22.5), (474, -22.5), (470, -18), (470, -10)], [3, 3], 3.4, 2.5), .8)
# ---- sights: a ring at the back, a post on a ramp in front (the game adds its orange bead)
rear = prism('rear', [(-32, 41.5), (-34, 48), (-40, 50), (-41, 56.5), (-49, 56.5), (-51, 50), (-57, 48), (-59, 41.5)], 15.5); edge(rear, 1.1)
lathe('ring', [(-47.6, 9), (-47.6, 11.3), (-46.9, 12), (-43.1, 12), (-42.4, 11.3), (-42.4, 9), (-43.4, 8), (-46.6, 8)], 65.5, seg=40, closed=True)
lathe('knob', [(0, 2.2), (2.5, 2.2), (2.5, 4.6), (3, 5), (6.6, 5), (7.2, 4.4), (7.2, 0)], 48, 6.5, 20, 'x', -45, mat='worn')
edge(prism('ramp', [(524, 39.5), (538, 45.5), (571, 45.5), (574, 39.5)], 8.4), 1); edge(prism('post', [(536, 44), (571, 44), (566, 64.4), (559, 64.4)], 3.6), .5)
# ---- the torch, clamped to the tube
lathe('torch', [(378, 0), (378, 6), (379, 7), (385, 7), (385.5, 9.6), (387, 10.4), (414, 10.4), (419, 12.6), (436, 12.6), (440, 12.6), (441.5, 11.9), (441.5, 10.4), (440.2, 10), (440.2, 0)], 2, 34, 32, mat='polymer')
T = rod('mount', 14.6, 397, 411, 1, seg=32, mat='polymer'); join(T, rod('mount2', 13, 397, 411, 2, 34, seg=32, **C), box('arm', 10, 26, 397, 411, -5, 8, **C)); edge(T, .8)
for f in (401, 407): lathe('mountscrew', [(-1, 0), (-1, 1.9), (0, 1.9), (0, 0)], 0, 0, 10, 'x', f, mat='worn').location = (18, 0, 8.4)
# ---- the wood: a stock with a pistol grip, its edges rounded more where there is room. The rear half is a part of its own, because the game hides it while you aim
W = smooth_line([(-52, 36), (-70, 35.5), (-100, 31), (-150, 29.5), (-240, 27), (-325, 24.5), (-334, 22), (-335.5, 10), (-334, -45), (-335.5, -88), (-333, -99), (-322, -99), (-260, -72), (-200, -48), (-150, -31.5), (-115, -23.5), (-91, -22.5), (-75, -25.5), (-65, -32.5), (-61, -43), (-63.5, -60), (-71, -83), (-81, -109), (-89.5, -131), (-90.5, -138), (-86.5, -144.3), (-78, -147.5), (-62, -147.5), (-52.5, -144.6), (-47, -138), (-44.8, -130), (-38.5, -112), (-31, -93), (-24.5, -74), (-18, -55), (-15.5, -40), (-18, -26), (-30, -19), (-44, -8), (-50, 12)], 5, True)
grip = np.clip((-30 - W[:, 1]) / 25, 0, 1) * np.clip((W[:, 0] + 125) / 20, 0, 1)
def wide(f, up): g = np.clip((-24 - up) / 30, 0, 1) * np.clip((f + 125) / 30, 0, 1); return np.interp(f, [-335, -240, -140, -100, -72, -50], [20.5, 19.3, 15.8, 15.6, 17.4, 17.4]) * (1 - g) + np.interp(up, [-147, -132, -95, -60, -30], [14.4, 13.7, 14.7, 13.9, 14.2]) * g  # half its width, slimmer at the wrist and the grip
G = pillow('wood', W, 12 + 1.4 * grip, wide, (-330, -20, 13., -140, 40, 11.), 'wood')
WHOLE, CUTS = copy(G, 'whole', 'none'), (-100, -316); PARTS.pop('none'); butt = copy(G, 'butt', 'stock'); pad = copy(G, 'pad', 'stock', 'rubber'); half(G, False, -100); half(butt, True, -100); half(butt, False, -316); half(pad, True, -317.2)
sp = copy(butt, 'spacer', 'stock', 'dark'); half(sp, True, -314); [setattr(v, 'co', Vector((v.co.x * .97, v.co.y - 1.8, v.co.z * .985 - .6))) for v in sp.data.vertices]
# ---- the pump: a ribbed wooden grip on a steel sleeve, and the two bars that work the bolt
ribs = [(196, 12.4), (196, 18.5), (198, 21), (202, 22.4)]
for i in range(9): f = 206 + i * 10.6; ribs += [(f, 22.4), (f + 1.2, 20.9), (f + 3.2, 20.9), (f + 4.4, 22.4), (f + 7.4, 22.9)]
lathe('forend', ribs + [(304, 22.6), (309, 21), (313, 18), (314.5, 15.5), (314.5, 12.4)], 1, seg=30, closed=True, part='pump', mat='wood')
lathe('nut', [(313, 12.2), (313, 15), (318, 15), (319, 14), (319, 12.2)], 1, seg=30, closed=True, part='pump'); lathe('sleeve', [(186, 12.1), (186, 13.7), (197, 13.7), (197, 12.1)], 1, seg=30, closed=True, part='pump')
for s in (-1, 1): edge(box('bar', s * 13.6 - 1.3, s * 13.6 + 1.3, 66, 192, -2, 4, part='pump', mat='worn'), .4, 1)
# ---- the bolt, with its extractor
Q = rod('bolt', 12, 8, 88, 29.5, c=1, seg=30, part='bolt', mat='bright'); cut(Q, box('slot', 8.6, 14, 42, 95, 27.4, 32.6, **C)); edge(Q, .3, 1); edge(box('extractor', 7, 10.9, 45, 87, 28.1, 31.9, part='bolt', mat='worn'), .5, 1)
# ---- the lifter: the plate that closes the loading port and gives way to the shell. It turns about its rear end
L = strap('gate', [(31, -20), (60, -21.8), (90, -21.6), (105, -19.6)], [2.4, 1.6, 1.6, 1.4], 18.6, 6, part='gate', mat='bright'); cut(L, along('tongue', [(-5, -30), (5, -30), (5, 0), (-5, 0)], 88, 112, **C)); edge(L, .4, 1)
# ---- the shell you load
S_ = [(30, 0), (29, 4), (28.3, 5.5), (29.4, 7.6), (28.6, 9.3), (26.5, 9.8), (-13.9, 9.8), (-13.9, 10.15), (-27.8, 10.15), (-28, 11), (-29.6, 11), (-30, 10.6), (-30, 3.2), (-29.5, 3), (-29.5, 0)]; lathe('hull', S_[:7] + [(-14, 0)], 0, seg=28, part='shell', mat='plastic'); lathe('brass', [(-13.9, 0)] + S_[7:], 0, seg=28, part='shell', mat='brass')

exec(open(HERE + '/finish.py').read())
