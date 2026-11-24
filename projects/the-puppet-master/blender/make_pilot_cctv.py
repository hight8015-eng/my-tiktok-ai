# make_pilot_cctv.py: pilot for EP7's CCTV control room. Writes TWO recipes with the same room, screens and lights:
#   A = what the studio did until v8.3 (boxes and procedural textures only)
#   B = dressed from the asset library (Poly Haven CC0 props, ambientCG PBR floor/wall, rig "cctv_room")
# python make_pilot_cctv.py   ->  pilot_cctv_A.json, pilot_cctv_B.json (next to this file); bake with build_set.py --gpu
import json, os, random, sys
sys.path.insert(0, 'E:/Claude Animate/.claude/skills/storybook-3d-selfdrawn-story/blender'); from dress import Dresser, screen_wall
SG = os.environ.get('SCR_GROUP', 'screens_emit'); SK = float(os.environ.get('SCR_K', '1.3')); SUF = os.environ.get('OUTSUF', '')    # tuning knobs for the screen wall
HERE = os.path.dirname(os.path.abspath(__file__)); PH = 'models/polyhaven/{0}/1k/{0}_1k.gltf'
X0, X1, Z0, Z1, HT = -8.0, 8.0, -7.0, 5.0, 4.5                      # room: 16 x 12 m, 4.5 m high; back wall (screens) at z=-7, cameras inside near z=+4.5

def room(r, pbr):
    O = r['objects']
    O.append({'kind': 'box', 'name': 'floor', 'size': [16, .1, 12], 'pos': [0, -.05, -1], 'color': '#3a3d46', 'rough': .55, 'res': 2048, 'tex': ({'pbr': 'Concrete049', 'tile': 4.0, 'tint': '#7d869f', 'tint_amt': .75, 'rough_k': .8} if pbr else 'concrete'), 'res': 1024})
    O.append({'kind': 'box', 'name': 'ceiling', 'size': [16, .2, 12], 'pos': [0, HT + .1, -1], 'color': '#232832', 'tex': ('concrete' if not pbr else {'pbr': 'Plaster007', 'tile': 3, 'tint': '#7a8298', 'tint_amt': .8}), 'res': 1024})
    O.append({'kind': 'box', 'name': 'wall_back', 'size': [16, HT, .3], 'pos': [0, HT / 2, -7.15], 'color': '#2b303b', 'res': 1024})
    O.append({'kind': 'box', 'name': 'wall_front', 'size': [16, HT, .3], 'pos': [0, HT / 2, 5.15], 'color': '#2b303b', 'res': 1024})
    for nm, x in (('wall_l', -8.15), ('wall_r', 8.15)):
        O.append({'kind': 'box', 'name': nm, 'size': [.3, HT, 12], 'pos': [x, HT / 2, -1], 'color': '#303541', 'tex': ('brick' if not pbr else {'pbr': 'Bricks105', 'tile': 2.0, 'tint': '#7d86a4', 'tint_amt': .65}), 'res': 1024})
    # the wall of screens: back wall 14 x 6, side walls 8 x 3 each = 140 screens; one hero screen (SUBJECT 047)
    rng = random.Random(47)
    screen_wall(r, rng, -6.9, .6, -7.0, 14, 6, hero=(7, 3, '#ffa03a'), group=SG, k=SK)
    for sx, ry_ in ((-7.98, 90), (7.98, -90)):
        n0 = len(O)
        for r_ in range(3):
            for c in range(8):
                col, em = rng.choice([('#2a5f8a', .5), ('#38e8ff', .5), ('#4cff9a', .5), ('#d8e6f0', .55), ('#0b1218', .03), ('#5a7a9a', .45)])
                O.append({'kind': 'box', 'name': f'sscr{sx}_{r_}_{c}', 'size': [.03, .52, .9], 'pos': [sx, 1.2 + r_ * .6, -5.5 + c * .98], 'color': col, 'emit': em * SK, 'albedo': '#0a0e14', 'group': SG, 'nobevel': True})
    # ceiling strips (the same in A and B)
    for i, x in enumerate((-4.5, 0, 4.5)):
        O.append({'kind': 'box', 'name': f'strip{i}', 'size': [3.2, .06, .22], 'pos': [x, HT - .04, -2.2], 'color': '#dfeaff', 'emit': 1.4, 'group': 'strips_emit', 'nobevel': True})
    r['lights'] = [{'name': 'light_screens', 'type': 'point', 'pos': [0, 2.4, -5.6], 'color': '#7fd8ff', 'power': 260, 'engine_power': 2.0},
                   {'name': 'light_ceil_a', 'type': 'point', 'pos': [-4.5, 4.0, -2.2], 'color': '#d8e8ff', 'power': 140, 'engine_power': 1.2},
                   {'name': 'light_ceil_b', 'type': 'point', 'pos': [4.5, 4.0, -2.2], 'color': '#d8e8ff', 'power': 140, 'engine_power': 1.2},
                   {'name': 'light_hero', 'type': 'point', 'pos': [.2, 2.4, -6.2], 'color': '#ffa03a', 'power': 90, 'engine_power': 1.0}]
    r['cams'] = [{'name': 'cam_door', 'pos': [0, 1.5, 4.5], 'look': [0, 1.9, -7]}, {'name': 'cam_desk', 'pos': [-1, 1.15, .6], 'look': [.4, 1.35, -5]}]
    r['lowres'] = [SG, 'strips_emit', 'bezels']
    r['style'] = {'bevel': .02}

def variant_A():
    r = {'name': 'pilot_cctv_A', 'objects': [], 'world': {'color': '#080b12', 'strength': .15}}; room(r, False); O = r['objects']
    for i, x in enumerate((-6, -4, -2, 0, 2, 4, 6)):                        # row 1 desks against the screens: top + legs + monitor + chair
        O.append({'kind': 'box', 'name': f'desk{i}', 'size': [1.9, .05, .9], 'pos': [x, .78, -5.4], 'color': '#58606c', 'tex': 'metal', 'group': 'props'})
        O.append({'kind': 'box', 'name': f'deskb{i}', 'size': [1.8, .75, .8], 'pos': [x, .375, -5.4], 'color': '#3b414b', 'group': 'props'})
        O.append({'kind': 'box', 'name': f'mon{i}', 'size': [.45, .36, .35], 'pos': [x, 1.0, -5.5], 'color': '#cfc9b8', 'group': 'props'})
        O.append({'kind': 'box', 'name': f'chair{i}', 'size': [.5, .9, .5], 'pos': [x, .45, -4.5], 'color': '#2c3340', 'group': 'props'})
    for i, x in enumerate((-5, -3, 3, 5)):
        O.append({'kind': 'box', 'name': f'desk2_{i}', 'size': [1.9, .85, .9], 'pos': [x, .42, 1.2], 'color': '#4a525e', 'tex': 'metal', 'group': 'props'})
        O.append({'kind': 'box', 'name': f'chair2_{i}', 'size': [.5, .9, .5], 'pos': [x, .45, 2.2], 'color': '#2c3340', 'group': 'props'})
    for i, (x, z) in enumerate(((-7.2, 3.4), (-6.5, 3.9), (-7.3, 2.6), (-6.2, 2.8), (-7.0, 1.6))):
        O.append({'kind': 'box', 'name': f'box{i}', 'size': [.5, .4, .4], 'pos': [x, .2, z], 'color': '#8a6f4a', 'group': 'props'})
    O.append({'kind': 'box', 'name': 'cabinet', 'size': [1.1, 1.9, .5], 'pos': [7.5, .95, 1.5], 'color': '#4a5058', 'tex': 'metal', 'group': 'props'})
    r['colliders'] = [{'name': f'col_desk{i}', 'size': [1.9, .9, .9], 'pos': [x, .45, -5.4]} for i, x in enumerate((-6, -4, -2, 0, 2, 4, 6))] + [{'name': f'col_desk2_{i}', 'size': [1.9, .9, .9], 'pos': [x, .45, 1.2]} for i, x in enumerate((-5, -3, 3, 5))]
    r['lowres'].append('props'); return r

def variant_B():
    r = {'name': 'pilot_cctv_B', 'rig': 'cctv_room', 'objects': [], 'world': {}}; room(r, True); d = Dresser(r, seed=11)
    lane = [(-1.3, -4.6, 1.3, 4.4)]                                         # the aisle where the characters stand and walk stays free
    for i, x in enumerate((-6, -4, -2, 0, 2, 4, 6)):                        # row 1: desks against the screens, each with its own prop on top and a chair behind
        d.place(PH.format('metal_office_desk'), (x, 0, -5.4), ry=0)
        top = [('television_02', None), ('classic_laptop', .3), ('vintage_radio_transceiver', None), ('television_02', None)][i % 4]
        d.place(PH.format(top[0]), (x + (.35 if i % 2 else -.3), .79, -5.4), ry=d.rng.uniform(-15, 15), height=top[1], collide=False, foot=False)
        if i % 3 == 1: d.place(PH.format('clipboard'), (x + .55, .79, -5.15), ry=d.rng.uniform(0, 360), collide=False, foot=False)
        d.place(PH.format('SchoolChair_01'), (x + d.rng.uniform(-.2, .2), 0, -4.4), ry=180 + d.rng.uniform(-25, 25), collide=False)
    for x in (-5, -3, 3, 5):                                                # row 2: desks in the foreground = framing between the camera and the cast
        d.place(PH.format('metal_office_desk'), (x, 0, 1.2), ry=180)
        d.place(PH.format('SchoolChair_01'), (x + d.rng.uniform(-.2, .2), 0, 2.2), ry=d.rng.uniform(-30, 30), collide=False)
        d.place(PH.format('classic_laptop'), (x - .3, .79, 1.2), ry=190, height=.3, collide=False, foot=False)
    d.place(PH.format('drawer_cabinet'), (7.55, 0, 1.6), ry=-90)
    d.place(PH.format('industrial_storage_cart'), (-7.0, 0, 3.8), ry=20)
    d.place(PH.format('power_box_01'), (7.9, 1.4, -3.6), ry=-90, collide=False, foot=False)
    d.place(PH.format('fire_alarm'), (7.9, 1.5, -1.0), ry=-90, collide=False, foot=False)
    d.place(PH.format('WetFloorSign_01'), (1.9, 0, 2.6), ry=35, collide=False)
    for sx, ry_ in ((-7.4, 135), (7.4, -135)):                              # ceiling cameras watching the room
        d.place(PH.format('security_camera_01'), (sx, 4.2, -6.5), ry=ry_, collide=False, foot=False)
    for x in (-4.5, 0, 4.5): d.place(PH.format('mounted_fluorescent_lights'), (x, 4.1, -2.2), ry=0, collide=False, foot=False)
    d.scatter([(PH.format('cardboard_box_01'), None), (PH.format('cardboard_box_01'), .3)], (-7.8, 0.5, -5.6, 4.8), 7, keep_clear=lane)
    return r

for nm, rr in (('A', variant_A()), ('B', variant_B())):
    json.dump(rr, open(os.path.join(HERE, f'pilot_cctv_{nm}{SUF}.json'), 'w'), indent=1); print(nm, len(rr['objects']), 'objects')
