# Poses the gunmen's falls, flinches, run and lean on a Rigify body and writes where every joint goes, 30 times a second.
# Usage: /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/moves/moves.py -- <blackout/js/moves.js> [save.blend]
# Lengths are metres for a man whose hips are .895 high. x: his right, y: up, z: behind him. Angles are degrees: lean forward, turn left, tip to his right.
import bpy, sys, json, base64, math
import numpy as np
from mathutils import Matrix, Vector
args = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.preferences.addon_enable(module='rigify') # for this run only
bpy.ops.object.armature_human_metarig_add(); meta = bpy.context.object; K = .895 / 1.072; meta.scale = (K,) * 3; bpy.ops.object.transform_apply(scale=True)
bpy.ops.pose.rigify_generate(); rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE' and o != meta); PB = rig.pose.bones; view = bpy.context.view_layer
for q in 'LR':
    for l in ('upper_arm_parent.', 'thigh_parent.'): PB[l + q]['IK_Stretch'] = 0.; PB[l + q]['IK_FK'] = 0.
    PB['upper_arm_parent.' + q]['IK_parent'] = PB['thigh_parent.' + q]['IK_parent'] = 0
PB['torso']['neck_follow'] = PB['torso']['head_follow'] = 0.
B = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0))); I = B.transposed() # game to Blender, and back
to_b = lambda v: B @ Vector(v)
rest = {b.name: b.bone.matrix_local.copy() for b in PB}; HIP = (rest['ORG-thigh.R'].translation + rest['ORG-thigh.L'].translation) / 2
def rot(a): # lean forward, turn left, tip right, in the game's axes
    f, y, r = (math.radians(x) for x in a); g = Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(-r, 3, 'Z') @ Matrix.Rotation(-f, 3, 'X'); return (B @ g @ I).to_4x4()
at = lambda v: Matrix.Translation(v)
CTRL = ['torso', 'chest', 'head', 'hand_ik.R', 'hand_ik.L', 'foot_ik.R', 'foot_ik.L']
last = {}
def key(f, p, pr=(0, 0, 0), cr=(0, 0, 0), hr=(0, 0, 0), R=None, L=None, fR=(.115, .1, .05), fL=(-.115, .1, -.05), aR=(0, 0, 0), aL=(0, 0, 0)):
    for n in CTRL: PB[n].matrix_basis = Matrix()
    view.update(); T = at(to_b(p)) @ rot(pr); PB['torso'].matrix = T @ at(-HIP) @ rest['torso']; view.update()
    for n, a in (('chest', cr), ('head', hr)):
        m = PB[n].matrix.copy(); h = m.translation.copy(); W = rot(pr); spin = W @ rot(a) @ W.inverted(); PB[n].matrix = at(h) @ spin @ at(-h) @ m; view.update()
    for q, h in (('R', R), ('L', L)): # hands are given from the middle of the hips, in the world's directions; left out, they hang
        s = 1 if q == 'R' else -1; h = h or (s * .3, -.02, -.05); PB['hand_ik.' + q].matrix = at(to_b([p[i] + h[i] for i in range(3)])) @ rot(pr) @ rest['hand_ik.' + q].to_3x3().to_4x4()
    for q, h, a in (('R', fR, aR), ('L', fL, aL)): PB['foot_ik.' + q].matrix = at(to_b(h)) @ rot(a) @ rest['foot_ik.' + q].to_3x3().to_4x4()
    view.update()
    for n in CTRL:
        b = PB[n]
        if b.rotation_mode == 'QUATERNION':
            if n in last and last[n].dot(b.rotation_quaternion) < 0: b.rotation_quaternion.negate()
            last[n] = b.rotation_quaternion.copy(); b.keyframe_insert('rotation_quaternion', frame=f)
        else: b.keyframe_insert('rotation_euler', frame=f)
        b.keyframe_insert('location', frame=f)

UP = dict(p=(0, .885, 0)); FLIP = lambda k: k
CLIPS = {
 # ---- falls. Seconds: pose. The body goes slack as each one ends, so where it comes to rest is up to the room
 'back': [(0, UP), (.1, dict(p=(0, .87, .05), pr=(-7, 0, 0), cr=(-14, 0, 0), hr=(20, 0, 0), R=(.34, .2, -.3), L=(-.3, .22, -.32))),
  (.3, dict(p=(.01, .8, .21), pr=(-11, 0, 0), cr=(-4, 6, 0), hr=(10, 0, 0), fR=(.15, .12, .38), aR=(20, 0, 0), R=(.42, .3, -.2), L=(-.42, .33, -.24))),
  (.52, dict(p=(.02, .52, .42), pr=(-16, -4, 0), cr=(12, 6, 0), hr=(14, 0, 0), fR=(.17, .1, .34), R=(.45, .3, .02), L=(-.44, .36, -.08))),
  (.74, dict(p=(.02, .17, .6), pr=(-34, -5, 0), cr=(12, 4, 0), hr=(18, 0, 0), fR=(.18, .09, .2), fL=(-.15, .1, -.02), R=(.46, .02, .24), L=(-.45, .22, .1))),
  (.95, dict(p=(.02, .12, .66), pr=(-74, -6, 0), cr=(-4, 0, 0), hr=(8, 0, 0), fR=(.2, .12, .16), fL=(-.17, .12, -.06), aL=(-15, 0, 0), R=(.55, .0, .3), L=(-.52, .06, .35))),
  (1.2, dict(p=(.02, .115, .68), pr=(-88, -6, 0), cr=(-2, 0, 0), hr=(0, 22, 0), fR=(.24, .09, .02), fL=(-.2, .09, -.16), aL=(-40, 0, 0), R=(.6, -.05, .28), L=(-.52, -.05, .42)))],
 'front': [(0, UP), (.1, dict(p=(0, .87, -.07), pr=(-3, 0, 0), cr=(-20, 0, 0), hr=(-18, 0, 0), R=(.42, .25, .1), L=(-.42, .28, .08))),
  (.32, dict(p=(0, .75, -.24), pr=(9, 0, 0), cr=(-4, 0, 0), hr=(-10, 0, 0), fL=(-.12, .11, -.36), fR=(.12, .13, .1), aR=(30, 0, 0), R=(.4, .3, -.16), L=(-.38, .34, -.2))),
  (.56, dict(p=(0, .44, -.38), pr=(16, 0, 0), cr=(8, 0, 0), hr=(6, 0, 0), fL=(-.13, .1, .02), aL=(50, 0, 0), fR=(.13, .1, .06), aR=(65, 0, 0), R=(.36, .14, -.3), L=(-.34, .16, -.34))),
  (.8, dict(p=(0, .33, -.5), pr=(52, 0, 0), cr=(8, 0, 0), hr=(-14, 0, 0), fL=(-.13, .09, .08), aL=(80, 0, 0), fR=(.13, .09, .1), aR=(80, 0, 0), R=(.3, -.14, -.52), L=(-.3, -.12, -.55))),
  (1.02, dict(p=(0, .14, -.58), pr=(86, 0, 0), cr=(-3, 0, 0), hr=(-8, 45, 0), fL=(-.15, .09, .26), aL=(88, 0, 0), fR=(.15, .09, .26), aR=(88, 0, 0), R=(.36, -.08, -.62), L=(-.4, -.08, -.5))),
  (1.2, dict(p=(0, .115, -.6), pr=(90, 0, 0), cr=(0, 0, 0), hr=(0, 60, 0), fL=(-.17, .08, .28), aL=(90, 0, 0), fR=(.17, .08, .28), aR=(90, 0, 0), R=(.4, -.07, -.6), L=(-.44, -.07, -.44)))],
 'knees': [(0, UP), (.14, dict(p=(0, .82, .07), pr=(16, 0, 0), cr=(24, 0, 0), hr=(10, 0, 0), R=(.1, .16, -.24), L=(-.08, .18, -.25))),
  (.5, dict(p=(0, .45, -.04), pr=(8, 0, 0), cr=(20, 0, 0), hr=(20, 0, 0), fR=(.12, .09, .36), aR=(70, 0, 0), fL=(-.12, .09, .33), aL=(70, 0, 0), R=(.08, .14, -.24), L=(-.08, .16, -.24))),
  (.9, dict(p=(.01, .42, -.03), pr=(4, 0, 3), cr=(28, 0, 3), hr=(28, 0, 0), fR=(.12, .08, .38), aR=(82, 0, 0), fL=(-.12, .08, .35), aL=(82, 0, 0), R=(.09, .12, -.23), L=(-.07, .14, -.23))),
  (1.2, dict(p=(.13, .33, -.04), pr=(8, 0, 38), cr=(20, 0, 8), hr=(20, 0, 8), fR=(.13, .08, .36), aR=(85, 0, 0), fL=(-.08, .09, .34), aL=(85, 0, 0), R=(.26, .02, -.28), L=(.02, .16, -.24))),
  (1.5, dict(p=(.3, .16, -.06), pr=(8, 0, 86), cr=(14, 0, 2), hr=(14, 0, 4), fR=(.16, .08, .3), aR=(85, 0, 40), fL=(.05, .16, .32), aL=(85, 0, 40), R=(.34, -.1, -.34), L=(.24, .0, -.34)))],
 'spin': [(0, UP), (.1, dict(p=(.0, .87, .04), pr=(-3, -8, 0), cr=(-6, -30, 0), hr=(6, 22, 0), R=(.46, .22, .14), L=(-.24, .2, -.36))),
  (.34, dict(p=(.04, .8, .16), pr=(0, -48, 4), cr=(4, -26, 4), hr=(6, 14, 0), fL=(-.03, .12, -.02), aL=(10, -45, 0), fR=(.17, .1, .14), aR=(0, -20, 0), R=(.3, .1, .36), L=(-.02, .34, -.44))),
  (.6, dict(p=(.12, .53, .3), pr=(14, -88, 10), cr=(14, -10, 6), hr=(10, 0, 0), fL=(.02, .1, .02), aL=(30, -80, 0), fR=(.2, .1, .2), aR=(30, -60, 0), R=(.22, .06, .42), L=(.3, .2, -.32))),
  (.86, dict(p=(.26, .22, .36), pr=(36, -104, 34), cr=(8, -6, 6), hr=(6, 0, 0), fL=(-.02, .09, .1), aL=(60, -100, 0), fR=(.04, .09, .34), aR=(60, -90, 0), R=(.42, -.06, .34), L=(.5, .02, -.12))),
  (1.12, dict(p=(.34, .14, .38), pr=(66, -108, 52), cr=(2, 0, 0), hr=(4, 20, 0), fL=(-.38, .09, .16), aL=(80, -105, 20), fR=(-.36, .09, .42), aR=(80, -100, 20), R=(.5, -.08, .3), L=(.56, -.08, -.06)))],
 'drop': [(0, UP), (.07, dict(p=(0, .875, .02), pr=(0, 0, 0), cr=(-8, 0, 0), hr=(-28, 6, 0), R=(.32, .04, -.16), L=(-.32, .06, -.16))),
  (.26, dict(p=(.02, .66, .04), pr=(-2, 0, 0), cr=(4, 0, 2), hr=(8, 0, 6), R=(.34, .12, -.1), L=(-.33, .14, -.1), aR=(12, 0, 0), aL=(12, 0, 0))),
  (.44, dict(p=(.05, .36, .13), pr=(-4, 4, 6), cr=(18, 0, 6), hr=(26, 0, 6), fR=(.13, .09, .12), aR=(30, 0, 0), fL=(-.12, .09, .04), aL=(26, 0, 0), R=(.36, .16, -.02), L=(-.34, .16, -.04))),
  (.64, dict(p=(.12, .16, .24), pr=(-10, 8, 34), cr=(14, 0, 14), hr=(20, 0, 14), fR=(.14, .08, .0), aR=(10, 0, 10), fL=(-.1, .1, -.08), aL=(10, 0, 10), R=(.4, .06, .02), L=(-.1, .22, -.14))),
  (.9, dict(p=(.16, .14, .28), pr=(-14, 10, 82), cr=(6, 0, 4), hr=(10, 0, 0), fR=(.12, .07, -.2), aR=(0, 0, 60), fL=(.02, .13, -.3), aL=(0, 0, 60), R=(.5, -.08, -.04), L=(.3, -.02, -.24)))],
 'leg': [(0, UP), (.1, dict(p=(.03, .82, .0), pr=(8, 0, 10), cr=(8, 0, -8), hr=(8, 0, -4), fR=(.13, .17, .22), aR=(35, 0, 0), R=(.4, .2, -.16), L=(-.4, .3, -.1))),
  (.36, dict(p=(.1, .52, -.02), pr=(12, -4, 16), cr=(12, 0, -4), hr=(8, 0, -6), fR=(.13, .1, .38), aR=(70, 0, 0), R=(.42, .04, -.24), L=(-.36, .36, -.16))),
  (.64, dict(p=(.18, .36, -.1), pr=(34, -8, 30), cr=(10, 0, 0), hr=(0, 0, -4), fR=(.13, .09, .34), aR=(80, 0, 0), fL=(-.13, .1, -.02), aL=(20, 0, 0), R=(.34, -.26, -.3), L=(-.12, .2, -.42))),
  (.96, dict(p=(.3, .16, -.18), pr=(46, -10, 70), cr=(4, 0, 0), hr=(6, 0, 0), fR=(.1, .08, .34), aR=(85, 0, 30), fL=(-.08, .12, .16), aL=(70, 0, 30), R=(.52, -.1, -.3), L=(.3, -.04, -.46)))],
 # ---- flinches. They start and end standing, and only the difference is used, so both hands stay on the weapon
 'chest': [(0, UP), (.07, dict(p=(0, .872, .035), pr=(-3, 0, 0), cr=(-13, 0, 0), hr=(16, 0, 0))), (.2, dict(p=(.01, .85, .07), pr=(4, 0, 0), cr=(12, 0, 0), hr=(12, 0, 0), fR=(.13, .115, .14))), (.42, dict(p=(.008, .868, .045), pr=(3, 0, 0), cr=(6, 0, 0), hr=(3, 0, 0), fR=(.125, .1, .14))), (.72, UP)],
 'behind': [(0, UP), (.07, dict(p=(0, .872, -.045), pr=(2, 0, 0), cr=(-15, 0, 0), hr=(-14, 0, 0))), (.22, dict(p=(0, .845, -.1), pr=(9, 0, 0), cr=(3, 0, 0), hr=(-4, 0, 0), fL=(-.115, .12, -.15))), (.44, dict(p=(0, .865, -.05), pr=(5, 0, 0), cr=(2, 0, 0), fL=(-.115, .1, -.14))), (.74, UP)],
 'arm': [(0, UP), (.07, dict(p=(0, .875, .025), pr=(-1, -8, 0), cr=(-4, -26, 3), hr=(5, 20, 0))), (.22, dict(p=(.02, .858, .04), pr=(2, -9, 2), cr=(8, -18, 7), hr=(8, 16, 4), fR=(.13, .11, .1))), (.44, dict(p=(.01, .87, .02), pr=(2, -4, 1), cr=(5, -7, 3), hr=(3, 5, 0))), (.7, UP)],
 'head': [(0, UP), (.06, dict(p=(0, .88, .02), pr=(-2, 0, 0), cr=(-7, -4, 0), hr=(-32, -12, 0))), (.2, dict(p=(0, .855, .05), pr=(2, 0, 0), cr=(6, -4, 3), hr=(14, -6, 5))), (.45, dict(p=(0, .87, .03), pr=(2, 0, 0), cr=(4, 0, 1), hr=(8, 0, 2))), (.78, UP)],
 'knee': [(0, UP), (.09, dict(p=(.025, .82, -.01), pr=(8, 0, 9), cr=(8, 0, -9), hr=(6, 0, -3), fR=(.12, .13, .13), aR=(20, 0, 0))), (.28, dict(p=(.02, .755, -.02), pr=(13, 0, 8), cr=(11, 0, -8), hr=(4, 0, -2), fR=(.125, .11, .16), aR=(24, 0, 0))), (.55, dict(p=(.005, .84, -.005), pr=(6, 0, 3), cr=(5, 0, -3), fR=(.12, .11, .08), aR=(6, 0, 0))), (.88, UP)],
 # ---- leaning out past the edge of a wall, to his right, and held
 'lean': [(0, UP), (.4, dict(p=(.13, .84, 0), pr=(3, 0, 7), cr=(2, 0, 11), hr=(0, 0, -10), fR=(.27, .1, .03), fL=(-.09, .11, -.03), aL=(8, 0, 0)))],
 # ---- one full stride of a run: his right foot lands at the start. The feet stay under him and the game carries him along
 'run': [],
}
W = .72; D = dict(p=0) # the run, eight poses, then the same again for the other foot
def leg(u): # where a foot is through a stride: lands, pushes off behind, folds up, swings through
    P = [(0, .1, -.34, -14), (.1, .1, -.12, 0), (.2, .1, .14, 4), (.32, .17, .42, 48), (.46, .43, .42, 88), (.6, .4, .1, 62), (.76, .25, -.28, 14), (.9, .17, -.45, -14), (1, .1, -.34, -14)]
    u %= 1; i = next(i for i in range(8) if P[i][0] <= u <= P[i + 1][0]); a, b = P[i], P[i + 1]; k = (u - a[0]) / (b[0] - a[0]); k = k * k * (3 - 2 * k); return [a[j] + (b[j] - a[j]) * k for j in (1, 2, 3)]
for i in range(17):
    u = i / 16; r, l = leg(u), leg(u + .5); s = math.sin(u * 2 * math.pi + .3); bob = -.035 * math.cos((u - .1) * 4 * math.pi)
    CLIPS['run'].append((u * W, dict(p=(.012 * math.cos((u - .1) * 2 * math.pi), .845 + bob, 0), pr=(9, 9 * math.cos(u * 2 * math.pi), 0), cr=(7, -17 * math.cos(u * 2 * math.pi), 0), hr=(-10, 8 * math.cos(u * 2 * math.pi), 0), fR=(.075, r[0], r[1]), aR=(r[2], 0, 0), fL=(-.075, l[0], l[1]), aL=(l[2], 0, 0))))

JOINTS = ['pelvis', 'neck', 'head', 'face'] + [a + q for q in 'RL' for a in ('sh', 'el', 'wr', 'ha', 'hip', 'kn', 'an', 'to')]
def joints(): # the game's own joints, read off the finished body
    g = lambda n: I @ PB['ORG-' + n].matrix.translation; J = {}
    for q in 'RL':
        for a, b in (('sh', 'upper_arm'), ('el', 'forearm'), ('wr', 'hand'), ('hip', 'thigh'), ('kn', 'shin'), ('an', 'foot'), ('to', 'toe')): J[a + q] = g(b + '.' + q)
        J['ha' + q] = I @ PB['ORG-hand.' + q].tail
    way = lambda n, v: I @ (PB[n].matrix.to_3x3() @ rest[n].to_3x3().inverted() @ (B @ Vector(v))); up = way('ORG-spine.003', (0, 1, 0)); hu = way('ORG-spine.006', (0, 1, -.1)).normalized()
    J['pelvis'] = (J['hipR'] + J['hipL']) / 2 + way('ORG-spine', (0, .02, 0)); J['neck'] = (J['shR'] + J['shL']) / 2 + up * .06; J['head'] = J['neck'] + hu * .16; J['face'] = way('ORG-spine.006', (0, 0, -1)); return [c for k in JOINTS for c in J[k]]
out = {}; blend = args[1] if len(args) > 1 else None; scene = bpy.context.scene; scene.render.fps = 30
for name, keys in CLIPS.items():
    rig.animation_data_clear(); last.clear(); rig.animation_data_create(); rig.animation_data.action = act = bpy.data.actions.new(name); act.use_fake_user = True
    for t, k in keys: key(1 + t * 30, **k)
    n = round(keys[-1][0] * 30); F = []
    for f in range(n + 1): scene.frame_set(1 + f); view.update(); F.append(joints())
    F = np.round(np.array(F) * 1000).astype('<i2'); assert abs(F).max() < 32000; out[name] = [n + 1, base64.b64encode(F.tobytes()).decode()]; print(name, n + 1, 'frames; lowest joint', F.reshape(n + 1, -1, 3)[:, 4:, 1].min())
s = '// The gunmen\'s falls, flinches, run and lean, posed on a Rigify body by tools/moves/moves.py. Do not edit by hand.\n// Each: how many pictures, 30 a second, then every joint in turn in millimetres.\nconst MOVES = ' + json.dumps({'joints': JOINTS, 'fps': 30, 'clips': out}, separators=(',', ':')) + ';\n'
open(args[0], 'w').write(s); print(len(s), 'bytes')
if blend: bpy.ops.wm.save_as_mainfile(filepath=blend)
