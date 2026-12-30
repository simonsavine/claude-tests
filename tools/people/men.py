# Shapes the different gunmen with MPFB (a free Blender add-on). Usage: Blender --background --python men.py -- <out folder> [clay]
# Each man is a set of numbers: age, build, height, origin, then changes to his face. "clay" also draws them, plain grey, to compare.
import bpy, sys, os, math, importlib
out, *flags = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
import addon_utils; bpy.context.preferences.use_preferences_save = False; addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True) # on for this run only: your own Blender settings stay as they are
S = importlib.import_module('bl_ext.blender_org.mpfb.services'); H, T = S.HumanService, S.TargetService
both = lambda k, v: {f'{q}-{k}': v for q in 'lr'}
MEN = {
  'young': dict(age=.52, muscle=.6, weight=.45, height=.57, race=(.0, .0, 1), face={'head-oval': .6, 'chin-width-decr': .4, 'nose-scale-vert-incr': .3, 'mouth-scale-horiz-decr': .3, **both('ear-wing-incr', .6), **both('cheek-volume-decr', .4)}),
  'heavy': dict(age=.66, muscle=.7, weight=.8, height=.57, race=(.0, .0, 1), face={'neck-scale-vert-incr': .5, 'neck-double-decr': .6, 'head-square': .45, 'head-fat-incr': .3, 'chin-width-incr': .7, 'nose-scale-horiz-incr': .7, 'eyebrows-trans-down': .5, **both('eye-bag-incr', .5), **both('eye-scale-decr', .3)}),
  'tall': dict(age=.5, muscle=.85, weight=.5, height=.57, race=(1, .0, .0), face={'head-rectangular': .5, 'chin-prominent-incr': .4, 'chin-height-incr': .3, **both('cheek-bones-incr', .6)}),
  'slim': dict(age=.64, muscle=.68, weight=.5, height=.55, race=(.0, 1, .0), face={'head-diamond': .5, 'chin-triangle': .3, **both('cheek-bones-incr', .4), 'eyebrows-angle-up': .5}),
  'old': dict(age=.86, muscle=.6, weight=.4, height=.53, race=(.0, .0, 1), face={'head-invertedtriangular': .4, 'nose-hump-incr': .7, 'nose-scale-vert-incr': .5, 'chin-cleft-incr': .5, 'eyebrows-trans-down': .6, **both('cheek-volume-decr', .8), **both('eye-bag-incr', .8)}),
}
def shape(name, at=0):
    m = MEN[name]; d = T.get_default_macro_info_dict(); d.update(gender=1.0, age=m['age'], muscle=m['muscle'], weight=m['weight'], height=m['height'], proportions=.6); d['race'] = dict(zip(('african', 'asian', 'caucasian'), m['race']))
    o = H.create_human(macro_detail_dict=d); o.name = name
    for k, v in m['face'].items(): T.load_target(o, T.target_full_path(k), weight=v, name=k)
    o.location.x = at; return o
if __name__ == '__main__':
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    men = [shape(n, i * 1.35) for i, n in enumerate(MEN)]
    for o in men: bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); print('MAN', o.name, 'height', round(max((o.matrix_world @ v.co).z for v in e.data.vertices), 3), 'points', len(e.data.vertices))
    if 'clay' in flags:
        s = bpy.context.scene; clay = bpy.data.materials.new('clay'); clay.use_nodes = True; clay.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.45, .38, .34, 1)
        for o in men:
            o.data.materials.clear(); o.data.materials.append(clay)
            for f in o.data.polygons: f.use_smooth = True
        for p, e, z in (((-3, -4, 4), 500, 5), ((9, -4, 3), 300, 4)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = 2; q = bpy.data.objects.new('l', l); q.location = p; s.collection.objects.link(q); q.rotation_euler = (__import__('mathutils').Vector((2.7, 0, 1.2)) - q.location).to_track_quat('-Z', 'Y').to_euler()
        c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); s.collection.objects.link(cam); s.camera = cam; s.render.engine = 'BLENDER_EEVEE'; c.type = 'ORTHO'; cam.rotation_euler = (math.pi / 2, 0, 0)
        s.render.resolution_x, s.render.resolution_y = 1500, 520; cam.location = (2.7, -8, .95); c.ortho_scale = 7; s.render.filepath = f'{out}/clay-bodies.png'; bpy.ops.render.render(write_still=True)
        s.render.resolution_x = s.render.resolution_y = 420; c.ortho_scale = .36
        for o in men: top = max((o.matrix_world @ v.co).z for v in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices); cam.location = (o.location.x, -8, top - .15); s.render.filepath = f'{out}/clay-{o.name}.png'; bpy.ops.render.render(write_still=True)
