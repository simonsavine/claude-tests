# Reads one recorded walk (FBX) and prints where the joints are through the clip. Usage: python gait.py <clip.fbx> <out.npz>
import bpy, sys, numpy as np
src, out = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=src)
turn = lambda v: (-v[0], v[2], v[1]); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); a = arm.animation_data.action; s = bpy.context.scene
f0, f1 = map(int, a.frame_range); names = [b.name.replace('Bip01 ', '').replace('Bip01', 'root') for b in arm.pose.bones]; P = []
for f in range(f0, f1 + 1): s.frame_set(f); P.append([turn(arm.matrix_world @ b.head) for b in arm.pose.bones])
np.savez(out, p=np.array(P), names=names, fps=s.render.fps); print(src.split('/')[-1], f1 - f0 + 1, 'frames at', s.render.fps)
