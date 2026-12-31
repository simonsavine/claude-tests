# The second half of every gun: surfaces, a test picture, then painting onto one sheet and packing. Run by shotgun.py and rifle.py, which fill PARTS.
import colorsys
S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'
try: P_ = bpy.context.preferences.addons['cycles'].preferences; P_.compute_device_type = 'METAL'; P_.get_devices(); [setattr(d, 'use', True) for d in P_.devices]
except Exception as e: print('no GPU:', e); S.cycles.device = 'CPU'

# ---- surfaces, worked out from where each point is on the gun
def lin(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)
class N:  # a small way to write node trees
    def __init__(s, t): s.t = t; s.pos = s.new('ShaderNodeAttribute', attribute_name='rest').outputs['Vector']; s.xyz = s.new('ShaderNodeSeparateXYZ', s.pos).outputs
    def new(s, kind, *inp, **kw):
        n = s.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        for i, v in enumerate(inp): s.put(n.inputs[i], v)
        return n
    def put(s, i, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        elif v is not None: i.default_value = v
    def m(s, op, *a, clamp=False): return s.new('ShaderNodeMath', *a, operation=op, use_clamp=clamp).outputs[0]
    def noise(s, scale, detail=4, rough=.6, at=None):
        v = s.new('ShaderNodeVectorMath', at or s.pos, tuple(scale), operation='MULTIPLY').outputs[0]; n = s.new('ShaderNodeTexNoise'); s.put(n.inputs['Vector'], v); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n.outputs[0]
    def step(s, v, a, b, lo=0., hi=1.): n = s.new('ShaderNodeMapRange', v, a, b, lo, hi); n.interpolation_type = 'SMOOTHSTEP'; return n.outputs[0]
    def mix(s, k, a, b): n = s.new('ShaderNodeMix', data_type='RGBA'); s.put(n.inputs[0], k); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def worn(s, r):  # 1 on sharp outer edges
        g = s.new('ShaderNodeNewGeometry').outputs['Normal']; b = s.new('ShaderNodeBevel', samples=12); b.inputs['Radius'].default_value = r; d = s.new('ShaderNodeVectorMath', b.outputs[0], g, operation='DOT_PRODUCT').outputs['Value']; ao = s.new('ShaderNodeAmbientOcclusion', samples=12, inside=True); ao.inputs['Distance'].default_value = r * 2
        return s.m('MULTIPLY', s.step(d, .995, .88), s.step(ao.outputs['AO'], .15, .6))
def surface(name):
    mat = bpy.data.materials.new(name); mat.use_nodes = True; t = mat.node_tree; t.nodes.clear(); n = N(t); x, f, u = n.xyz; bump = None; metal = 0.
    if name in ('steel', 'alloy', 'worn', 'bright', 'brass', 'copper'):
        base, edge_, rough, metal = dict(steel=('#2a2c30', '#8f9195', .46, .75), alloy=('#232427', '#77797c', .56, .6), worn=('#4b4d50', '#a5a7aa', .4, .85), bright=('#a3a5a8', '#d2d3d5', .3, .92), brass=('#b98a3e', '#e2bd77', .3, .9), copper=('#9a5a38', '#c98a63', .34, .9))[name]
        grime = n.noise((.05, .035, .05), 6); fine = n.noise((1.6, 1.6, 1.6), 3); long_ = n.noise((1.1, .035, 1.1), 5, .75)
        w = n.m('MULTIPLY', n.worn(.9), n.step(n.m('ADD', n.m('MULTIPLY', n.noise((.16, .1, .16), 6, .7), .7), n.m('MULTIPLY', fine, .3)), .42, .62)); scratch = n.m('MULTIPLY', n.step(long_, .66, .74), n.step(grime, .45, .65)); k = n.m('MAXIMUM', n.m('MULTIPLY', w, .85), n.m('MULTIPLY', scratch, .22 if name != 'bright' else .5))
        dark = tuple(c * .72 for c in lin(base)[:3]) + (1,); col = n.mix(k, n.mix(n.step(grime, .35, .7), dark, lin(base)), lin(edge_)); r = n.m('ADD', n.m('SUBTRACT', rough, n.m('MULTIPLY', k, .14)), n.m('MULTIPLY', n.m('SUBTRACT', n.noise((.09, .05, .09), 7, .7), .5), .34), clamp=True)
        bump = (n.m('ADD', n.m('MULTIPLY', fine, .55), n.m('MULTIPLY', long_, .45)), .05 if name in ('steel', 'alloy') else .03)
    elif name == 'wood':
        warp = n.new('ShaderNodeVectorMath', n.pos, n.new('ShaderNodeVectorMath', n.new('ShaderNodeTexNoise', n.new('ShaderNodeVectorMath', n.pos, (.016, .007, .016), operation='MULTIPLY').outputs[0]).outputs[1], (26, 26, 26), operation='MULTIPLY').outputs[0], operation='ADD').outputs[0]
        rings = n.noise((.13, .006, .15), 7, .62, warp); pores = n.step(n.noise((1.5, .055, 1.5), 3, .7), .58, .72); broad = n.noise((.03, .008, .03), 2, .5)
        ramp = n.new('ShaderNodeValToRGB', rings); e = ramp.color_ramp.elements; e[0].position, e[0].color, e[1].position, e[1].color = .3, lin('#2a1710'), .72, lin('#875539'); q = e.new(.46); q.color = lin('#55321f'); q = e.new(.58); q.color = lin('#6e4329')
        col = n.mix(n.m('MULTIPLY', pores, .5), ramp.outputs[0], lin('#24130c')); col = n.mix(n.m('MULTIPLY', n.step(broad, .4, .65), .3), col, lin('#3e2417')); k = n.m('MULTIPLY', n.m('MULTIPLY', n.worn(1.6), n.step(n.m('ABSOLUTE', n.m('ADD', f, 100.)), 2.5, 5.)), n.step(n.noise((.11, .08, .11), 5), .45, .65)); col = n.mix(n.m('MULTIPLY', k, .35), col, lin('#a37a50'))
        # cut checkering on both sides of the grip, inside a plain border
        a, b = n.m('ADD', f, 40.), n.m('ADD', u, 48.); s_ = n.m('ADD', n.m('MULTIPLY', a, -.33), n.m('MULTIPLY', b, -.944)); t_ = n.m('ADD', n.m('MULTIPLY', a, .944), n.m('MULTIPLY', b, -.33))
        edge_ = n.m('MINIMUM', n.m('SUBTRACT', 13.5, n.m('ABSOLUTE', t_)), n.m('SUBTRACT', 36., n.m('ABSOLUTE', n.m('SUBTRACT', n.m('ADD', s_, n.m('MULTIPLY', n.m('ABSOLUTE', t_), .5)), 48.)))); inside = n.step(edge_, 0., .4); tri = lambda v: n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', n.m('MULTIPLY', v, 1 / 1.9)), .5))
        d1, d2 = [tri(n.m('ADD', n.m('MULTIPLY', s_, .5), n.m('MULTIPLY', t_, z * .866))) for z in (1, -1)]; cuts = n.m('MULTIPLY', n.m('MINIMUM', d1, d2), 2.); line = n.m('MULTIPLY', n.step(edge_, -1.1, -.6), n.step(edge_, 0., -.5))
        h = n.m('SUBTRACT', n.m('ADD', n.m('MULTIPLY', inside, n.m('SUBTRACT', cuts, 1.)), n.m('MULTIPLY', pores, -.05)), n.m('MULTIPLY', line, .8)); bump = (h, .55); col = n.mix(n.m('MULTIPLY', n.m('MAXIMUM', n.m('MULTIPLY', inside, n.step(cuts, .5, 0.)), line), .6), col, lin('#160b06'))
        r = n.m('ADD', .42, n.m('ADD', n.m('MULTIPLY', pores, .15), n.m('MULTIPLY', inside, .14)))
    else:
        c, e_, r0, b0 = dict(polymer=('#1b1c1e', '#3a3b3d', .62, .08), etched=('#85888c', '#85888c', .5, .0), rubber=('#141414', '#262626', .88, .16), stipple=('#1b1c1e', '#3a3b3d', .7, .35), dark=('#0c0c0c', '#1a1a1a', .8, .02), plastic=('#a3241b', '#c24a3d', .42, .04))[name]; g = n.noise((.9, .9, .9), 4); dust = n.noise((.06, .05, .06), 6)
        col = n.mix(n.m('MULTIPLY', n.worn(.9), .6), n.mix(n.step(dust, .4, .7), lin(c), tuple(v * 1.35 for v in lin(c)[:3]) + (1,)), lin(e_)); r = n.m('ADD', r0 - .06, n.m('MULTIPLY', dust, .14)); bump = (g, b0)
        if name == 'rubber': bump = (n.m('ADD', n.step(n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', n.m('MULTIPLY', u, 1 / 7.)), .5)), .38, .46), n.m('MULTIPLY', g, .1)), .6)
    B = n.new('ShaderNodeBump'); B.inputs['Strength'].default_value = 1; B.inputs['Distance'].default_value = bump[1]; n.put(B.inputs['Height'], bump[0])
    ao = n.new('ShaderNodeAmbientOcclusion', samples=24); ao.inputs['Distance'].default_value = 14; A = ao.outputs['AO']; col = n.mix(n.step(A, .55, .05), col, (.004, .004, .004, 1))  # dirt gathers in the corners
    p = n.new('ShaderNodeBsdfPrincipled'); n.put(p.inputs['Base Color'], col); n.put(p.inputs['Roughness'], r); n.put(p.inputs['Metallic'], metal); n.put(p.inputs['Normal'], B.outputs[0]); packed = n.new('ShaderNodeCombineColor', A, r, metal); out = n.new('ShaderNodeOutputMaterial', p.outputs[0]); em = n.new('ShaderNodeEmission')
    MAT[name] = dict(mat=mat, tree=t, out=out, lit=p.outputs[0], em=em, colour=col, packed=packed.outputs[0], n=n); return mat
MAT = {}
def show(name, what):
    q = MAT[name]
    if what == 'lit': q['tree'].links.new(q['lit'], q['out'].inputs[0])
    else: q['tree'].links.new(q[what], q['em'].inputs[0]); q['tree'].links.new(q['em'].outputs[0], q['out'].inputs[0])

# ---- shading: smooth across gentle bends, sharp across real edges
for name, L in PARTS.items():
    for o in L:
        if o.location.length: o.data.transform(o.matrix_world); o.matrix_world.identity()
        o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get(o['mat']) or surface(o['mat'])); [setattr(p, 'material_index', 0) for p in o.data.polygons]
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.004); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=.004); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); b.to_mesh(o.data); b.free()
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(36)); m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; bpy.ops.object.modifier_apply(modifier='w')
    tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons); print('PART', name, sum(map(tri, L)), {o.name: tri(o) for o in L})
# where the stock is cut in two, both halves keep the slope the wood had in one piece, so the join doesn't show
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
if WHOLE:
    r = WHOLE.data; bpy.ops.object.select_all(action='DESELECT'); WHOLE.select_set(True); bpy.context.view_layer.objects.active = WHOLE; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(60)); v_ = [v.co for v in r.vertices]; tree = BVHTree.FromPolygons(v_, [p.vertices[:] for p in r.polygons]); rn = [Vector(c.vector) for c in r.corner_normals]
    for o in [o for L in PARTS.values() for o in L if o.name in ('wood', 'butt')]:
        m = o.data; no = [Vector(c.vector) for c in m.corner_normals]
        for p in m.polygons:
            if abs(p.normal.y) > .99 and min(abs(p.center.y - c) for c in CUTS) < .05: continue
            for l in p.loop_indices: at, _, i, _ = tree.find_nearest(m.vertices[m.loops[l].vertex_index].co * .98 + p.center * .02); q = r.polygons[i]; w = poly_3d_calc([v_[k] for k in q.vertices], at); no[l] = sum((rn[k] * x for k, x in zip(q.loop_indices, w)), Vector()).normalized()
        m.normals_split_custom_set(no)
    bpy.data.objects.remove(WHOLE)
for L in PARTS.values():
    for o in L: q = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); q.data.foreach_set('vector', [c for v in o.data.vertices for c in v.co])
def holes(o): b = bmesh.new(); b.from_mesh(o.data); k = sum(not e.is_manifold for e in b.edges); v = b.calc_volume(signed=True); b.free(); return k, v
for L in PARTS.values():
    for o in L:
        k, v = holes(o)
        if (k or v <= 0): print('OPEN', o.name, k, round(v, 1))

if MODE == 'look':
    for o in PARTS.get('shell', []): o.location = (0, 60, -75)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.32, .34, .37, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
    def lamp(at, size, power): l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; o = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector((0, 100, 0)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    lamp((900, 300, 900), 500, 9e6); lamp((-900, -200, 700), 400, 7e6); lamp((200, 500, -900), 600, 3e6)
    c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(cam); S.camera = cam; c.clip_end = 9999; S.cycles.samples = 24; S.cycles.use_denoising = True; S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = .6
    VIEWS = dict(right=((1500, 120, 60), (0, 120, -25), 58, (1800, 640)), left=((-1500, 120, 60), (0, 120, -25), 58, (1800, 640)), port=((330, 190, 170), (0, 40, 5), 60, (1400, 900)), under=((-230, 190, -330), (0, 40, -10), 60, (1400, 900)), muzzle=((260, 830, 150), (8, 440, 15), 60, (1400, 900)), eye=((-90, -330, 190), (10, 180, 20), 32, (1400, 900)), grip=((-380, -260, -60), (0, -50, -70), 60, (1100, 900)), side=((-480, 60, 60), (0, 10, 0), 50, (1400, 800)))
    for name in os.environ.get('VIEWS', ','.join(VIEWS)).split(','):
        at, to, lens, size = VIEWS[name]; cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; S.render.resolution_x, S.render.resolution_y = size; S.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{GUN}.blend')

if MODE == 'bake':
    SIZE = 2048; order = list(PARTS); WEIGHT = dict(pad=.5, spacer=.4, butt=.75, sleeve=.6, swivel=.8, brass=1.2, hull=1.2, ring=1.3, rear=1.3, gauge=1.2, serial=1.2, sight=1.3, tube=.6, case=.8)
    for i, (part, L) in enumerate(PARTS.items()):
        for o in L:
            o.location = (400 * i, 0, 0)  # apart from each other, so that a moving part leaves no shadow painted on the next one
            for k, kind, v in (('part', 'INT', i), ('weight', 'FLOAT', WEIGHT.get(o.name, 1.))): q = o.data.attributes.new(k, kind, 'FACE'); q.data.foreach_set('value', [v] * len(o.data.polygons))
    all_ = [o for L in PARTS.values() for o in L]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in all_]; bpy.context.view_layer.objects.active = all_[0]; bpy.ops.object.join(); o = bpy.context.object; m = o.data; m.uv_layers.new(name='uv')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=.001); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    w = m.attributes['weight'].data; uv = m.uv_layers.active.data
    for p in m.polygons:
        for l in p.loop_indices: uv[l].uv *= w[p.index].value
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=3 / SIZE, margin_method='FRACTION', rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
    m.calc_loop_triangles(); co = np.zeros(len(m.loops) * 2); m.uv_layers.active.data.foreach_get('uv', co); co = co.reshape(-1, 2); q = co[np.array([t.loops[:] for t in m.loop_triangles])]; d1, d2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; print('sheet used', round(np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum() / 2, 2), 'from', co.min(0), 'to', co.max(0), flush=True)
    bk = S.render.bake; bk.margin = 6; bk.use_clear = True; pics = {}
    for what, samples in (('colour', 24), ('packed', 24), ('normal', 6)):
        im = pics[what] = bpy.data.images.new(what, SIZE, SIZE, alpha=False); im.colorspace_settings.name = 'sRGB' if what == 'colour' else 'Non-Color'; S.cycles.samples = samples
        for k, q in MAT.items(): show(k, 'lit' if what == 'normal' else what); t = q['tree'].nodes.new('ShaderNodeTexImage'); t.image = im; q['tree'].nodes.active = t
        bpy.ops.object.bake(type='NORMAL' if what == 'normal' else 'EMIT'); S.render.image_settings.file_format = 'PNG'; im.filepath_raw = f'{OUT}/{what}.png'; im.file_format = 'PNG'; im.save(); print('painted', what, flush=True)
    # ---- packed for the game: metres, forward along -z
    far = o.copy(); far.data = m.copy(); bpy.context.collection.objects.link(far); b = bmesh.new(); b.from_mesh(far.data); k = b.faces.layers.int['part']; gone = [order.index(x) for x in ('shell', 'gate', 'rounds') if x in order]; bmesh.ops.delete(b, geom=[f for f in b.faces if f[k] in gone], context='FACES'); b.to_mesh(far.data); b.free()
    d = far.modifiers.new('d', 'DECIMATE'); d.ratio = .22; bpy.ops.object.select_all(action='DESELECT'); far.select_set(True); bpy.context.view_layer.objects.active = far; bpy.ops.object.modifier_apply(modifier='d')  # the same gun, thinned out, for the men who carry one
    lo = hi = None; out = {}
    def pack(m, want, name):
        global lo, hi
        m.calc_loop_triangles(); rest = np.array([v.vector[:] for v in m.attributes['rest'].data]) / 1000; P = np.stack([rest[:, 0], rest[:, 2], -rest[:, 1]], 1); which = [v.value for v in m.attributes['part'].data]; no = m.corner_normals; uv = m.uv_layers.active.data; seen, rows, idx = {}, [], []
        if lo is None: lo, hi = P.min(0) - .001, P.max(0) + .001
        for t in m.loop_triangles:
            if want is not None and which[t.polygon_index] != want: continue
            for l in t.loops:
                v = m.loops[l].vertex_index; q = no[l].vector; row = (*np.round((P[v] - lo) / (hi - lo) * 65535).astype(int).tolist(), *(round(max(0, min(1, c)) * 65535) for c in uv[l].uv), *(round(c * 32767) for c in (q.x, q.z, -q.y)))
                if row not in seen: seen[row] = len(rows); rows.append(row)
                idx.append(seen[row])
        a = np.array(rows); assert a[:, :3].min() >= 0 and a[:, :3].max() < 65536 and len(rows) < 65536; raw = a[:, :3].astype('<u2').tobytes() + a[:, 3:5].astype('<u2').tobytes() + a[:, 5:].astype('<i2').tobytes() + np.array(idx).astype('<u2').tobytes(); out[name] = [len(rows), len(idx), base64.b64encode(raw).decode()]; print('packed', name, len(rows), 'points', len(idx) // 3, 'triangles')
    for i, part in enumerate(order): pack(m, i, part)
    pack(far.data, None, 'far')
    json.dump(dict(lo=[round(float(c), 6) for c in lo], hi=[round(float(c), 6) for c in hi], parts=out), open(OUT + '/shape.json', 'w'))
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{GUN}-painted.blend')
