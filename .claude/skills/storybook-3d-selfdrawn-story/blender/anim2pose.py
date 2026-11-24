# anim2pose.py (v8.5, M6): turn humanoid animation clips (CC0 Quaternius UAL, UE-style bone names) into RIG-INDEPENDENT numbers that src/mocap.js
# maps onto our 2D sprite rig (2-bone IK arms/legs). Runs in Blender:  blender -b -P blender/anim2pose.py -- <clips.glb> <out.json> [clip names...]
# Per frame (30 fps): hand / elbow / foot positions, the hand's grip axis (b = blade direction for a hammer grip, e = edge direction; v8.6) as fractions of the source limb length, in the CHEST frame (hands) or the PELVIS-YAW frame (feet);
# lean / twist / side of the chest against the pelvis (degrees, same meaning as our put(): +lean = forward, +twist = forward turns to +x, +side = tilt to -x);
# hip height change and root motion as fractions of the leg; yaw change. Frame axes: x = the source's right side (our hR side), y = up, z = forward.
import bpy, sys, json, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT, WANT = a[0], a[1], set(a[2:])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); SRC_FPS = sc.render.fps / sc.render.fps_base
B = arm.pose.bones; W = arm.matrix_world
def P(n, tail=False): b = B[n]; return W @ (b.tail if tail else b.head)
def rest_len(*names):
    d = arm.data.bones; return sum((d[n].head_local - d[n].tail_local).length for n in names)
ARM_L = rest_len('upperarm_r', 'lowerarm_r'); LEG_L = (arm.data.bones['thigh_r'].head_local - arm.data.bones['foot_r'].head_local).length
UP = Vector((0, 0, 1))
def frame_axes(xv, yv, fwd_hint):
    x = xv.normalized(); y = (yv - x * yv.dot(x)).normalized(); z = x.cross(y)
    if z.dot(fwd_hint) < 0: z = -z
    return x, y, z
def loc(v, F): return [round(v.dot(F[0]), 4), round(v.dot(F[1]), 4), round(v.dot(F[2]), 4)]
def deg(r): return round(math.degrees(r), 2)
out = {'source': SRC.replace('\\', '/').split('/')[-1], 'fps': 30, 'arm_len': ARM_L, 'leg_len': LEG_L, 'clips': {}}
ad = arm.animation_data or arm.animation_data_create()
for act in bpy.data.actions:
    if WANT and act.name not in WANT: continue
    ad.action = act
    if hasattr(ad, 'action_slot') and getattr(act, 'slots', None) and len(act.slots): ad.action_slot = act.slots[0]     # Blender 4.4+ slotted actions
    f0, f1 = act.frame_range; dur = (f1 - f0) / SRC_FPS; n = max(2, int(round(dur * 30)) + 1)
    C = {k: [] for k in ('hR', 'hL', 'pR', 'pL', 'bR', 'bL', 'eR', 'eL', 'fR', 'fL', 'lean', 'twist', 'side', 'hipY', 'root', 'yaw')}
    base = None
    for i in range(n):
        f = f0 + (i / 30) * SRC_FPS; sc.frame_set(int(f), subframe=f - int(f))
        pel, thL, thR = P('pelvis'), P('thigh_l'), P('thigh_r')
        toes = (P('ball_l') + P('ball_r')) / 2 - (P('foot_l') + P('foot_r')) / 2; toes.z = 0
        xs = thR - thL; xs.z = 0                                                     # pelvis-yaw frame: horizontal, x towards the right thigh
        if base is None: fwd0 = toes.normalized() if toes.length > 1e-4 else Vector((0, -1, 0))
        PF = frame_axes(xs, UP, fwd0 if base is None else base['PF'][2])
        shL, shR = P('upperarm_l'), P('upperarm_r'); CF = frame_axes(shR - shL, P('neck_01') - P('spine_01'), PF[2])   # chest frame
        if base is None: base = {'pel': pel.copy(), 'PF': PF, 'h': pel.z}
        for s, sh in (('R', shR), ('L', shL)):
            hd = P('hand_' + s.lower()); el = P('lowerarm_' + s.lower())
            C['h' + s].append(loc((hd - sh) / ARM_L, CF))
            pole = el - (sh + hd) / 2; C['p' + s].append(loc(pole.normalized() if pole.length > 1e-5 else Vector((0, 0, -1)), CF))
            x_ = s.lower(); kn_i, kn_p, kn_m = P('index_01_' + x_), P('pinky_01_' + x_), P('middle_01_' + x_)   # v8.6: hammer grip = the blade leaves the fist across the knuckles (pinky -> index), edge leads along wrist -> knuckles
            bd = (kn_i - kn_p) if s == 'R' else (kn_i - kn_p); bd = bd.normalized(); ed = (kn_m - hd); ed = (ed - bd * ed.dot(bd)).normalized()
            C['b' + s].append(loc(bd, CF)); C['e' + s].append(loc(ed, CF))
            C['f' + s].append(loc((P('foot_' + s.lower()) - (thR if s == 'R' else thL)) / LEG_L, PF))
        u = CF[1]; fz = CF[2]; ul = [u.dot(PF[0]), u.dot(PF[1]), u.dot(PF[2])]; fl = [fz.dot(PF[0]), fz.dot(PF[1]), fz.dot(PF[2])]
        C['lean'].append(deg(math.atan2(ul[2], ul[1]))); C['side'].append(deg(math.atan2(-ul[0], ul[1]))); C['twist'].append(deg(math.atan2(fl[0], fl[2])))
        C['hipY'].append(round((pel.z - base['h']) / LEG_L, 4))
        d = pel - base['pel']; B0 = base['PF']; C['root'].append([round(d.dot(B0[0]) / LEG_L, 4), round(d.dot(B0[2]) / LEG_L, 4)])
        C['yaw'].append(deg(math.atan2(PF[2].dot(B0[0]), PF[2].dot(B0[2]))))
    # hip height relative to an upright stand: the first frame of the clip is not always upright, so store the rest pelvis height too
    C['n'] = n; C['dur'] = round(dur, 3); C['h0'] = round((base['h'] - (P('foot_r').z + P('foot_l').z) / 2) / LEG_L, 4)
    out['clips'][act.name] = C
json.dump(out, open(OUT, 'w'), separators=(',', ':')); print('MOCAP', OUT, len(out['clips']), 'clips  arm', round(ARM_L, 3), 'leg', round(LEG_L, 3))
