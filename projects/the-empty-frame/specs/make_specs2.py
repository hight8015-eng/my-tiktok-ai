# THE LAST SCREAM (detective channel ep2): the four sets of the storyboard. Dense per the user rules (no empty walls, city/outdoors visible
# through openings, props that fit the place). Engine-side props that ACT (tape deck, timer plug, radio, police car, doors, chairs) live in block2.js.
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
P = 'the-empty-frame'
def save(n, S): json.dump(S, open(n + '.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
def B(name, size, pos, color, lay=2, **k): return {'layer': lay, 'kind': 'box', 'name': name, 'size': size, 'pos': pos, 'color': color, **k}
def C(name, r, h, pos, color, lay=2, **k): return {'layer': lay, 'kind': 'cyl', 'name': name, 'r': r, 'h': h, 'pos': pos, 'color': color, **k}
def Pl(need, at, lay=3, **k): return {'layer': lay, 'kind': 'place', 'need': need, 'at': at, **k}
def EM(name, size, pos, color, alb, e=.8, lay=2, **k): return B(name, size, pos, color, lay, emit=e, albedo=alb, nobevel=True, **k)
CREAM, STONE, SLATE, DARK = '#e2d4b8', '#efe6d0', '#3a3f52', '#2a2a30'

# ============================================================ MANOR: the mansion at night (rain), portico, fence, trees, driveway
L = []; M = {'group': 'manor'}
L += [B('mn_body', [20, 9.5, 8], [0, 4.75, -13], CREAM, 1, **M), B('mn_corn', [20.6, .5, 8.6], [0, 9.6, -13], STONE, 1, **M), B('mn_band', [20.2, .3, .3], [0, 4.7, -8.95], STONE, 1, **M),
      B('mn_roof', [20.4, 3.0, 8.4], [0, 11.2, -13], SLATE, 1, rot=[0, 0, 0], **M), B('mn_roofcap', [19, .3, 6], [0, 12.85, -13], '#2a2e3c', 1, **M),
      B('mn_plinth', [20.2, .6, .4], [0, .3, -8.95], '#b8ac94', 1, **M)]
for x in (-7.5, 7.5): L += [B(f'mn_chim{x}', [.9, 2.4, .9], [x, 13.3, -13.5], '#7a5a48', 1, **M), B(f'mn_chimc{x}', [1.1, .2, 1.1], [x, 14.5, -13.5], STONE, 1, **M)]
for row, y in ((0, 2.3), (1, 6.9)):
    for x in (-8.2, -6.0, -3.8, 3.8, 6.0, 8.2):
        lit = (int(x * 3) + row) % 3 != 0
        L += [EM(f'mn_w{row}_{x}_emit', [1.1, 2.0, .06], [x, y, -8.98], '#ffc870' if lit else '#3a4060', '#2a1808', .75 if lit else .15, 1, group='mnwin_emit'),
              B(f'mn_wf{row}_{x}', [1.35, .18, .2], [x, y + 1.12, -8.9], STONE, 1, **M), B(f'mn_ws{row}_{x}', [1.4, .12, .3], [x, y - 1.06, -8.88], STONE, 1, **M)]
# the portico: 4 columns, an entablature and a triangular pediment (two tilted slabs) over the double door
for x in (-2.7, -.9, .9, 2.7): L += [C(f'mn_col{x}', .32, 6.4, [x, 3.7, -7.0], STONE, 1, seg=20, **M), B(f'mn_colb{x}', [.85, .45, .85], [x, .72, -7.0], STONE, 1, **M), B(f'mn_colc{x}', [.8, .3, .8], [x, 7.05, -7.0], STONE, 1, **M)]
L += [B('mn_steps1', [7.4, .25, 2.8], [0, .125, -7.4], '#cfc4ae', 1, **M), B('mn_steps2', [6.8, .25, 2.2], [0, .375, -7.6], '#cfc4ae', 1, **M), B('mn_porchfl', [6.6, .1, 2.2], [0, .52, -7.9], '#d8ccb4', 1, **M),
      B('mn_entab', [6.8, .7, 2.4], [0, 7.55, -7.7], STONE, 1, **M), B('mn_ped_l', [3.9, .32, 2.4], [-1.65, 8.55, -7.7], STONE, 1, rot=[0, 0, 22], **M), B('mn_ped_r', [3.9, .32, 2.4], [1.65, 8.55, -7.7], STONE, 1, rot=[0, 0, -22], **M),
      B('mn_ped_fill', [5.6, .9, .3], [0, 8.2, -8.6], CREAM, 1, **M), B('mn_door', [1.9, 3.0, .12], [0, 2.0, -8.95], '#4a2a1a', 1, **M),
      EM('mn_door_glow_emit', [1.6, .6, .06], [0, 3.75, -8.9], '#ffd9a0', '#2a1808', .9, 1), EM('mn_balc_emit', [2.0, 2.2, .06], [0, 6.9, -8.98], '#ffd27a', '#2a1808', .7, 1, group='mnwin_emit')]
# grounds: lawns, driveway, iron fence with a gate, lamp posts, trees, bushes, a fountain
G = {'group': 'grounds'}
L += [B('lawn_l', [9.5, .08, 13], [-6.5, .04, -1.5], '#3a5a3a', 1, tex={'pbr': 'Grass004', 'tile': 5}, **G), B('lawn_r', [9.5, .08, 13], [6.5, .04, -1.5], '#3a5a3a', 1, tex={'pbr': 'Grass004', 'tile': 5}, **G)]
for i in range(41):
    x = -12 + i * .6
    if abs(x) > 1.8: L.append(C(f'fence{i}', .035, 1.8, [x, .9, 5.2], '#16161a', 2, seg=6, group='fence'))
L += [B('fence_top', [10.2, .06, .06], [-6.9, 1.7, 5.2], '#16161a', 2, group='fence'), B('fence_top2', [10.2, .06, .06], [6.9, 1.7, 5.2], '#16161a', 2, group='fence'),
      B('fence_mid', [10.2, .05, .05], [-6.9, .5, 5.2], '#16161a', 2, group='fence'), B('fence_mid2', [10.2, .05, .05], [6.9, .5, 5.2], '#16161a', 2, group='fence'),
      B('gatepost_l', [.5, 2.4, .5], [-2.0, 1.2, 5.2], '#b8ac94', 2, group='fence'), B('gatepost_r', [.5, 2.4, .5], [2.0, 1.2, 5.2], '#b8ac94', 2, group='fence'),
      C('gate_ball_l', .25, .3, [-2.0, 2.55, 5.2], '#b8ac94', 2, group='fence'), C('gate_ball_r', .25, .3, [2.0, 2.55, 5.2], '#b8ac94', 2, group='fence'),
      C('fountain', 1.4, .6, [0, .3, -1.8], '#b8ac94', 2, seg=28, group='fountain'), C('fountain_w', 1.25, .05, [0, .58, -1.8], '#3a5a7a', 2, seg=28, group='fountain'),
      C('fountain_c', .25, 1.3, [0, .9, -1.8], '#b8ac94', 2, seg=14, group='fountain'), C('fountain_t', .6, .15, [0, 1.6, -1.8], '#b8ac94', 2, seg=18, group='fountain')]
L += [Pl('island_tree_02', [[-9.5, 0, -6.5], [9.8, 0, -5.8], [-11, 0, 2.5]], 3, ry_list=[0, 140, 70], height=8.0, max_tris=9000),
      Pl('wild_rooibos_bush', [[-5.5, 0, -8.2], [5.5, 0, -8.2], [-3.8, 0, -8.3], [3.8, 0, -8.3], [-8.6, 0, -8.2], [8.6, 0, -8.2]], 3, height=1.1),
      Pl('street_lamp_02', [[-2.6, 0, 4.6], [2.6, 0, 4.6], [-2.4, 0, -4.5], [2.4, 0, -4.5]], 2, ry_list=[90, -90, 90, -90], height=3.4),
      Pl('fern_02', [[-1.4, .52, -8.4], [1.4, .52, -8.4]], 3, height=.8), Pl('potted_plant_02', [[-3.2, .5, -8.4], [3.2, .5, -8.4]], 3, height=1.2)]
save('manor', {'name': 'ls_manor', 'project': P, 'type': 'exterior', 'brief': 'a grand classical mansion at night in the rain: columned portico, lit windows, iron fence with gate, lawns, trees, fountain, lamp posts',
    'genre': 'detective mystery', 'style': 'toon_ink storybook', 'era': 'modern classic', 'time': 'night', 'weather': 'rain', 'mood': 'cold rain, warm windows, police lights', 'density': 'low',
    'ground': {'size': [36, 40], 'material': 'PavingStones046', 'tex_tile': 6}, 'world': {'color': '#0c1226', 'strength': .3},
    'lanes': [[-1.6, -6.5, 1.6, 14]], 'layers': L,
    'practicals': [{'pos': [0, 3.6, -8.3], 'color': '#ffd9a0', 'power': 120, 'engine_power': 1.4}, {'pos': [-2.6, 3.2, 4.6], 'color': '#ffc070', 'power': 70}, {'pos': [2.6, 3.2, 4.6], 'color': '#ffc070', 'power': 70},
                   {'pos': [-2.4, 3.2, -4.5], 'color': '#ffc070', 'power': 60}, {'pos': [2.4, 3.2, -4.5], 'color': '#ffc070', 'power': 60}],
    'cams': [{'name': 'cam_gate', 'pos': [0, 2.2, 12], 'look': [0, 4, -9]}]})

# ============================================================ BEDROOM: the locked room (gothic bed, nightstands, curtains, wardrobe, dresser)
L = [B('wains_b', [7.9, 1.0, .06], [0, .5, -2.97], '#5a3a2a', 1, group='bwall'), B('wains_l', [.06, 1.0, 5.9], [-3.97, .5, 0], '#5a3a2a', 1, group='bwall'), B('wains_r', [.06, 1.0, 5.9], [3.97, .5, 0], '#5a3a2a', 1, group='bwall'),
     B('trim_b', [7.9, .07, .1], [0, 1.03, -2.95], '#c8a050', 1, group='bwall'), B('crown_b', [7.9, .16, .14], [0, 3.12, -2.93], '#e8dcc0', 1, group='bwall'),
     Pl('GothicBed_01', [[0, 0, -1.9]], 2, ry=0, height=1.6), Pl('ClassicNightstand_01', [[1.45, 0, -2.6]], 3, ry=0, height=.62), Pl('painted_wooden_nightstand', [[-1.45, 0, -2.6]], 3, ry=0, height=.62),
     Pl('vintage_oil_lamp', [[-1.45, .62, -2.65]], 4, height=.35, on=True), Pl('alarm_clock_01', [[-1.3, .62, -2.5]], 4, height=.12, on=True),
     Pl('vintage_cabinet_01', [[-3.6, 0, 1.6]], 3, ry=90, height=2.1), Pl('painted_wooden_cabinet_02', [[3.65, 0, -1.0]], 3, ry=-90, height=1.0),
     Pl('ornate_mirror_01', [[3.94, 1.7, -1.0]], 3, ry=-90, height=1.1, mount=True), Pl('ArmChair_01', [[2.6, 0, 1.7]], 3, ry=-130, height=1.0),
     Pl('side_table_01', [[3.3, 0, 2.5]], 3, height=.6), Pl('mantel_clock_01', [[3.65, 1.0, -.7]], 4, height=.3, on=True), Pl('potted_plant_04', [[-3.5, 0, -2.5]], 3, height=1.2),
     Pl('book_encyclopedia_set_01', [[3.3, .6, 2.5]], 4, height=.2, on=True),
     B('rug', [3.2, .015, 2.4], [0, .008, .2], '#6a2030', 2, rough=.95), B('rug_b', [3.35, .012, 2.55], [0, .004, .2], '#c8a050', 2),
     EM('win_emit', [1.5, 1.9, .06], [-3.97, 1.75, -.6], '#1d2a55', '#0a0f20', .5, 1), B('winf', [.1, 2.1, 1.7], [-3.94, 1.75, -.6], '#e8dcc0', 1),
     B('curtain_l', [.12, 2.6, .7], [-3.85, 1.55, -1.5], '#5a1a2a', 2, rough=.95), B('curtain_r', [.12, 2.6, .7], [-3.85, 1.55, .3], '#5a1a2a', 2, rough=.95),
     B('curtain_v', [.16, .35, 2.3], [-3.82, 2.95, -.6], '#5a1a2a', 2, rough=.95), C('ceil_rose', .3, .08, [0, 3.16, 0], '#e8dcc0', 1)]
save('bedroom', {'name': 'ls_bedroom', 'project': P, 'type': 'interior', 'brief': 'the victim\'s master bedroom, locked from inside: a gothic bed, two nightstands (the right one holds the old tape deck and a timer plug in the wall socket), curtained window, wardrobe, dresser with mirror, armchair',
    'genre': 'detective mystery', 'style': 'toon_ink storybook', 'era': 'modern classic', 'time': 'night', 'weather': 'rain outside', 'mood': 'cold blue night, one warm lamp', 'density': 'high',
    'room': {'size': [8, 3.2, 6], 'z0': -3, 'floor': 'WoodFloor051', 'walls': 'Plaster007', 'ceiling': 'Plaster007', 'tint': '#8a7a9a', 'tex_tile': 2.5},
    'world': {'color': '#0c0e18', 'strength': .15}, 'lanes': [[-.9, -.8, .9, 2.8]], 'layers': L,
    'practicals': [{'pos': [-1.45, 1.2, -2.6], 'color': '#ffcf90', 'power': 50, 'engine_power': 1.3}, {'pos': [0, 2.9, .5], 'color': '#c8d0ff', 'power': 40}],
    'cams': [{'name': 'cam_door', 'pos': [0, 1.6, 2.8], 'look': [0, 1.0, -2.5]}]})

# ============================================================ INTERROGATION room: table, chairs, hanging lamp, one-way mirror, files
L = [B('int_table', [1.8, .06, 1.0], [0, .76, -.4], '#7a7a82', 2, group='itable'), B('int_tleg', [1.6, .72, .8], [0, .37, -.4], '#4a4a52', 2, group='itable'),
     B('mirror_glass', [2.6, 1.3, .06], [0, 1.6, -2.47], '#1a2230', 1, rough=.15), B('mirror_frame', [2.8, 1.5, .05], [0, 1.6, -2.49], '#3a3a42', 1),
     Pl('hanging_industrial_lamp', [[0, 2.35, -.4]], 3, height=.5), Pl('drawer_cabinet', [[2.55, 0, -2.0]], 3, ry=-90, height=1.4), Pl('wall_clock', [[-2.97, 2.3, -.8]], 3, ry=90, height=.4, mount=True),
     Pl('metal_trash_can', [[2.6, 0, 1.4]], 3, height=.5), Pl('cardboard_box_01', [[-2.5, 0, 1.6], [-2.4, .3, 1.6]], 3, height=.3), Pl('clipboard', [[.35, .79, -.3]], 4, ry=10, height=.03, on=True),
     Pl('office_notepads', [[-.4, .79, -.5]], 4, height=.05, on=True), B('pipe_v', [.08, 3, .08], [2.9, 1.5, -2.4], '#5a5a62', 2), EM('exit_emit', [.6, .22, .05], [0, 2.75, 2.47], '#3dff7a', '#0a1a0e', 1.0, 2)]
save('interro', {'name': 'ls_interro', 'project': P, 'type': 'interior', 'brief': 'police interrogation room: steel table, two chairs, a hanging lamp, a one-way mirror, a filing cabinet, a wall clock',
    'genre': 'detective mystery', 'style': 'toon_ink storybook', 'era': 'modern', 'time': 'night', 'weather': 'none', 'mood': 'hard top light, cold grey walls', 'density': 'medium',
    'room': {'size': [6, 3, 5], 'z0': -2.5, 'floor': 'Concrete048', 'walls': 'Concrete046', 'ceiling': 'Plaster007', 'tint': '#7a8090', 'tex_tile': 2.5},
    'world': {'color': '#0c0e14', 'strength': .12}, 'lanes': [[-.6, .6, .6, 2.3]], 'layers': L,
    'practicals': [{'pos': [0, 2.0, -.4], 'color': '#fff0d0', 'power': 90, 'engine_power': 1.6}],
    'cams': [{'name': 'cam_door', 'pos': [0, 1.6, 2.2], 'look': [0, 1.0, -2]}]})

# ============================================================ AUDIO LAB (police forensics): desk of monitors, console, speakers, tape shelves
L = [B('lab_desk', [3.2, .06, .9], [0, .78, -2.1], '#4a4a52', 2, group='ldesk'), B('lab_desk_b', [3.0, .74, .8], [0, .38, -2.1], '#2e2e36', 2, group='ldesk'),
     B('console', [1.4, .08, .5], [0, .84, -1.85], '#1a1a20', 3, group='console'), EM('console_led_emit', [1.2, .02, .3], [0, .885, -1.85], '#3dff7a', '#061008', .7, 3),
     Pl('television_02', [[-1.0, .81, -2.3], [1.0, .81, -2.3]], 3, ry_list=[15, -15], height=.55), B('spk_l', [.35, .6, .35], [-1.5, 1.1, -2.3], '#1a1a1e', 3, group='spk'), B('spk_r', [.35, .6, .35], [1.5, 1.1, -2.3], '#1a1a1e', 3, group='spk'),
     Pl('Shelf_01', [[-3.1, 0, -2.6], [3.1, 0, -2.6]], 3, ry=0, height=2.0), {'layer': 4, 'kind': 'on_surfaces', 'need': ['cardboard_box_01', 'binder_notebook'], 'target': 'Shelf_01', 'height': .25, 'fill': .9},
     Pl('vintage_radio_transceiver', [[2.4, .78, -2.2]], 4, height=.25, on=True), Pl('boombox', [[-2.3, 0, 1.6]], 3, ry=40, height=.35),
     Pl('desk_lamp_arm_01', [[1.5, .81, -2.0]], 4, height=.5, on=True), Pl('metal_trash_can', [[1.9, 0, -1.4]], 3, height=.45), Pl('potted_plant_04', [[-3.4, 0, 2.0]], 3, height=1.1),
     Pl('drawer_cabinet', [[3.6, 0, .8]], 3, ry=-90, height=1.4), B('cable_a', [2.6, .03, .05], [0, .02, -1.6], '#101014', 2), C('mug_a', .045, .1, [.75, .86, -1.75], '#c0283a', 4, seg=10)]
save('audiolab', {'name': 'ls_audiolab', 'project': P, 'type': 'interior', 'brief': 'police forensic audio lab: a long desk with monitors (waveform on screen), a mixing console, speakers, shelves of tapes and files, an evidence board',
    'genre': 'detective mystery', 'style': 'toon_ink storybook', 'era': 'modern', 'time': 'night', 'weather': 'none', 'mood': 'dark room, blue monitor glow', 'density': 'high',
    'room': {'size': [8, 3.2, 6], 'z0': -3, 'floor': 'WoodFloor064', 'walls': 'Plaster007', 'ceiling': 'Plaster007', 'tint': '#6a7088', 'tex_tile': 2.5},
    'world': {'color': '#0a0c14', 'strength': .12}, 'lanes': [[-.8, -1.2, .8, 2.8]], 'layers': L,
    'practicals': [{'pos': [0, 1.4, -2.4], 'color': '#7fb8ff', 'power': 60, 'engine_power': 1.5}, {'pos': [1.5, 1.4, -2.0], 'color': '#ffcf90', 'power': 40}],
    'cams': [{'name': 'cam_door', 'pos': [0, 1.6, 2.8], 'look': [0, 1.0, -2.5]}]})
print('specs2 ok')
