# THE EMPTY FRAME dress pass 2 (RodMaiClub refs + cinematic prop prompt): 5 tiers per set, layered fg/mid/bg, warm practicals,
# no empty walls. Idempotent: strips layers tagged d2 then appends. Also writes street.json (the night exterior that opens the story).
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
def load(n): return json.load(open(n + '.json', encoding='utf-8'))
def save(n, S): json.dump(S, open(n + '.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
def B(name, size, pos, color, lay=3, **k): return {'layer': lay, 'kind': 'box', 'name': name, 'size': size, 'pos': pos, 'color': color, 'tag': 'd2', **k}
def P(need, at, lay=3, **k): return {'layer': lay, 'kind': 'place', 'need': need, 'at': at, 'tag': 'd2', **k}
def EM(name, size, pos, color, alb, e=1.0, lay=2): return B(name, size, pos, color, lay, emit=e, albedo=alb, nobevel=True)
def stanchions(pre, xs, z0, z1, n, lay=3):   # brass posts + red velvet rope between them
    out = []
    for x in xs:
        zs = [z0 + (z1 - z0) * i / (n - 1) for i in range(n)]
        for i, z in enumerate(zs):
            out += [B(f'{pre}post{x}_{i}', [.07, .95, .07], [x, .48, z], '#c8a050', lay, rough=.3), B(f'{pre}postb{x}_{i}', [.26, .04, .26], [x, .02, z], '#a8843a', lay)]
            if i: out.append(B(f'{pre}rope{x}_{i}', [.05, .05, abs(z - zs[i - 1]) - .08], [x, .8, (z + zs[i - 1]) / 2], '#8a1424', lay, rough=.9))
    return out
def easel(pre, x, z, ry_face, art, lay=3):    # a wooden easel holding a framed lot (front faces +z unless side)
    s = 1 if ry_face == 0 else 0
    legs = [B(f'{pre}legl', [.05, 1.7, .05], [x - .35, .85, z], '#6a4428', lay), B(f'{pre}legr', [.05, 1.7, .05], [x + .35, .85, z], '#6a4428', lay),
            B(f'{pre}legb', [.05, 1.6, .05], [x, .8, z - .35], '#6a4428', lay), B(f'{pre}ledge', [.85, .05, .12], [x, .95, z + .02], '#6a4428', lay),
            B(f'{pre}frame', [.95, .75, .06], [x, 1.37, z + .03], '#c8a050', lay, rough=.35), B(f'{pre}art', [.8, .6, .02], [x, 1.37, z + .065], art, lay, rough=.8)]
    return legs

# ---------------- HALL ----------------
S = load('hall'); S['layers'] = [l for l in S['layers'] if l.get('tag') != 'd2']; L = S['layers']
L += stanchions('aisle', (-1.55, 1.55), -3.2, 6.8, 6)                                   # primary path dressing: the velvet aisle
L += [P('wooden_candlestick', [[-1.3, 1.2, -5.1], [1.3, 1.2, -5.1]], 4, height=.45, on=True),      # tier 2: on the auction table
      P('book_encyclopedia_set_01', [[-3.2, 1.5, -5.4]], 4, height=.22, on=True),                 # the catalogue on the podium
      P('vintage_grandfather_clock_01', [[8.45, 0, -2.15]], 3, ry=-90, height=2.3),               # tier 3: environmental storytelling (the time of the blackout)
      P('ornate_mirror_01', [[-8.85, 2.3, -2.15]], 3, ry=90, height=1.5, mount=True),
      B('plinth_l', [.9, .9, .9], [-5.6, .45, -7.0], '#e6d8bc'), B('plinth_r', [.9, .9, .9], [5.6, .45, -7.0], '#e6d8bc'),
      P('bronze_ray_statue', [[-5.6, .9, -7.0]], 3, ry=30, height=1.0, on=True), P('gothic_statue', [[5.6, .9, -7.0]], 3, ry=-20, height=1.3, on=True),
      B('ped_l', [.55, 1.1, .55], [-8.3, .55, 4.7], '#e6d8bc'), B('ped_r', [.55, 1.1, .55], [8.3, .55, 4.7], '#e6d8bc'),
      P('marble_bust_01', [[-8.3, 1.1, 4.7], [8.3, 1.1, 4.7]], 3, ry_list=[90, -90], height=.55, on=True),
      P('potted_plant_02', [[-4.9, 0, -3.4], [4.9, 0, -3.4], [-8.2, 0, .5], [8.2, 0, .5], [-8.2, 0, 3.5], [8.2, 0, 3.5]], 3, height=1.4),
      P('side_table_01', [[-7.6, 0, 7.1], [7.6, 0, 7.1]], 3, height=.75),
      {'layer': 4, 'kind': 'on_surfaces', 'need': ['wine_bottles_01'], 'target': 'side_table_01', 'height': .3, 'fill': .9, 'tag': 'd2'},
      {'layer': 3, 'kind': 'ceiling', 'need': 'lantern_chandelier_01', 'points': [[-6.2, 0, -5.2], [6.2, 0, -5.2], [0, 0, 5.6]], 'height': 1.1, 'tag': 'd2'},
      B('stage_skirt', [9.05, .3, .04], [0, .15, -3.58], '#8a1e2a', 2, rough=.9), B('stage_trim', [9.1, .05, .06], [0, .31, -3.57], '#c8a050', 2),
      B('valance', [17.6, .7, .2], [0, 6.6, -7.7], '#8a1e2a', 2, rough=.9), B('valance_trim', [17.6, .08, .22], [0, 6.24, -7.68], '#c8a050', 2),
      B('rug_border', [3.3, .015, 12.3], [0, .005, 1.5], '#c8a050', 2)]
for i, (x, z, a) in enumerate([(-7.4, -1.4, '#2a4a6a'), (7.4, -1.4, '#6a3a2a'), (-7.4, 6.4, '#3a5a2a'), (7.4, 6.4, '#5a2a4a')]): L += easel(f'eas{i}', x, z, 0, a)   # tier 2: other lots on easels
for zz in (-5.5, 4.7 + 1.4, 7.4):                                                         # tier 5: warm wall sconces, both walls
    for sx in (-1, 1): L += [EM(f'sconce{sx}_{zz}_emit', [.06, .3, .16], [sx * 8.93, 3.3, zz], '#ffcf80', '#3a2410', .9), B(f'sconceb{sx}_{zz}', [.1, .12, .24], [sx * 8.9, 3.1, zz], '#c8a050', 2)]
S['practicals'] = [p for p in S['practicals'] if not p.get('d2')] + [{'pos': [-6.2, 5.2, -5.2], 'color': '#ffc880', 'power': 120, 'd2': 1}, {'pos': [6.2, 5.2, -5.2], 'color': '#ffc880', 'power': 120, 'd2': 1}, {'pos': [0, 5.4, 5.6], 'color': '#ffc880', 'power': 140, 'd2': 1}]
save('hall', S)

# ---------------- STORAGE ----------------
S = load('storage'); S['layers'] = [l for l in S['layers'] if l.get('tag') != 'd2']; L = S['layers']
L += [P('wooden_ladder', [[4.55, 0, -1.6]], 3, ry=-90, height=2.6),
      {'layer': 3, 'kind': 'scatter', 'need': ['vintage_suitcase', 'metal_toolbox', 'wooden_stool_01', 'Barrel_01', 'tool_cart', 'hand_truck'], 'rect': [-4.6, -3.8, 4.6, 4.6], 'count': 6, 'tag': 'd2'},
      P('hanging_picture_frame_01', [[-4.75, 0, -1.2], [-4.75, 0, 0.2]], 3, ry_list=[85, 95], height=1.0),
      {'layer': 3, 'kind': 'ceiling', 'need': 'Lantern_01', 'points': [[-3, 0, 1.5], [3, 0, -1.5]], 'drop': .5, 'height': .45, 'tag': 'd2'},
      B('sheet_c', [1.0, 1.1, .5], [-1.6, .55, -4.4], '#e0dacb', 3, rough=.95), B('sheet_c_fold', [1.05, .06, .55], [-1.6, 1.1, -4.4], '#cfc8b8', 3),
      B('tag_board', [.04, .8, 1.2], [4.97, 1.9, 2.2], '#b08a52', 2), B('tag1', [.02, .18, .12], [4.95, 2.05, 1.9], '#f2ead8', 2), B('tag2', [.02, .18, .12], [4.95, 2.0, 2.25], '#f2ead8', 2), B('tag3', [.02, .18, .12], [4.95, 1.8, 2.55], '#e2c070', 2),
      B('rope_coil', [.5, .12, .5], [-1.4, .06, 3.8], '#a08050', 3, rough=.95), B('straw', [1.6, .05, .9], [3.0, .02, 4.2], '#c8a860', 3, rough=1)]
S['practicals'] = [p for p in S['practicals'] if not p.get('d2')] + [{'pos': [-3, 3.0, 1.5], 'color': '#ffb860', 'power': 45, 'd2': 1}, {'pos': [3, 3.0, -1.5], 'color': '#ffb860', 'power': 45, 'd2': 1}]
save('storage', S)

# ---------------- CCTV ----------------
S = load('cctv'); S['layers'] = [l for l in S['layers'] if l.get('tag') != 'd2']; L = S['layers']
L += [P('wall_clock', [[-3.45, 2.5, -1.4]], 3, ry=90, height=.4, mount=True),
      P('security_camera_01', [[3.2, 3.0, -2.7]], 3, ry=-135, height=.35, mount=True),
      P('power_box_01', [[-3.3, 1.3, -2.4]], 3, ry=90, height=.6, mount=True),
      P('binder_notebook', [[.6, .79, -1.85]], 4, height=.08, on=True),
      P('alarm_clock_01', [[-.95, .79, -1.95]], 4, height=.12, on=True),
      P('metal_trash_can', [[1.3, 0, -1.5]], 3, height=.55),
      P('potted_plant_04', [[2.95, 0, 2.5]], 3, height=1.1),
      P('vintage_radio_transceiver', [[-1.0, .79, -2.5]], 4, height=.22, on=True),
      {'layer': 3, 'kind': 'ceiling', 'need': 'mounted_fluorescent_lights', 'points': [[0, 0, .3]], 'tag': 'd2'},
      B('cork', [.04, 1.0, 1.5], [-3.47, 1.6, .9], '#b08050', 2, rough=.95), B('cork_frame', [.05, 1.08, 1.58], [-3.48, 1.6, .9], '#5a3c28', 2)]
for i, (y, z, c) in enumerate([(1.85, .45, '#f2ead8'), (1.8, .95, '#e8e0c8'), (1.4, .7, '#f2ead8'), (1.35, 1.3, '#ffe08a'), (1.9, 1.4, '#dce8f2')]): L.append(B(f'pin{i}', [.02, .26, .2], [-3.44, y, z], c, 2))
L.append(B('pin_string', [.01, .02, .9], [-3.43, 1.62, .9], '#c0283a', 2))
save('cctv', S)

# ---------------- LAB ----------------
S = load('lab'); S['layers'] = [l for l in S['layers'] if l.get('tag') != 'd2']; L = S['layers']
L += [P('vintage_oil_lamp', [[-3.4, .9, -1.0]], 4, height=.35, on=True),
      P('metal_stool_01', [[-2.3, 0, -.35]], 3, height=.7),
      P('small_wooden_table_01', [[2.0, 0, -1.6]], 3, height=.75), P('Camera_01', [[2.0, .75, -1.6]], 4, ry=-30, height=.25, on=True),
      P('tool_cart', [[2.6, 0, .9]], 3, ry=-90, height=.9),
      {'layer': 3, 'kind': 'ceiling', 'need': 'hanging_industrial_lamp', 'points': [[0, 0, -2.2]], 'drop': .4, 'height': .5, 'tag': 'd2'},
      {'layer': 4, 'kind': 'on_surfaces', 'need': ['book_encyclopedia_set_01'], 'target': 'Shelf_01', 'height': .28, 'fill': .6, 'tag': 'd2'},
      B('chart', [.9, 1.2, .02], [-1.6, 1.9, -3.47], '#efe6cc', 2), B('chart_l1', [.7, .03, .01], [-1.6, 2.2, -3.455], '#5a3a7a', 2), B('chart_l2', [.6, .03, .01], [-1.6, 2.0, -3.455], '#5a3a7a', 2), B('chart_l3', [.65, .03, .01], [-1.6, 1.8, -3.455], '#5a3a7a', 2),
      B('jar1', [.12, .2, .12], [-3.0, 1.0, -.95], '#8ab0c8', 4), B('jar2', [.1, .26, .1], [-1.9, 1.03, -1.5], '#c88a4a', 4), B('rag', [.3, .02, .22], [-2.5, .91, -.9], '#d8d0c0', 4)]
L += easel('labeas', 1.5, -2.9, 0, '#3a4a6a')                                               # the old photo of the original, next to the suspect
save('lab', S)

# ---------------- RECORDS ----------------
S = load('records'); S['layers'] = [l for l in S['layers'] if l.get('tag') != 'd2']; L = S['layers']
L += [{'layer': 3, 'kind': 'along_wall', 'need': ['Shelf_01'], 'wall': 'right', 'count': 2, 'height': 2.0, 'tag': 'd2'},
      {'layer': 4, 'kind': 'on_surfaces', 'need': ['book_encyclopedia_set_01', 'binder_notebook'], 'target': 'Shelf_01', 'height': .28, 'fill': .85, 'tag': 'd2'},
      P('ArmChair_01', [[2.5, 0, 1.6]], 3, ry=-120, height=1.0), P('side_table_01', [[3.3, 0, .6]], 3, height=.6),
      P('vintage_oil_lamp', [[3.3, .6, .6]], 4, height=.35, on=True),
      P('mantel_clock_01', [[-.8, .8, -2.65]], 4, height=.3, on=True), P('binder_notebook', [[-.6, .8, -2.0]], 4, ry=20, height=.07, on=True),
      P('potted_plant_01', [[3.5, 0, -3.0]], 3, height=1.2),
      {'layer': 3, 'kind': 'ceiling', 'need': 'lantern_chandelier_01', 'points': [[0, 0, -.6]], 'height': .8, 'tag': 'd2'},
      B('rug', [3.2, .015, 2.4], [0, .008, -1.2], '#6a2a2a', 2, rough=.95), B('rug_b', [3.35, .012, 2.55], [0, .004, -1.2], '#c8a050', 2),
      B('stamp_pad', [.18, .03, .12], [.55, .815, -2.45], '#8a1424', 4)]
save('records', S)

# ---------------- STREET (new exterior: the gallery on auction night) ----------------
W = []
W += [B('facade', [15, 7.4, .6], [0, 3.7, -10.3], '#d8c8a8', 1), B('cornice', [15.6, .45, 1.0], [0, 7.2, -10.1], '#efe4cc', 1), B('plinthband', [15, .5, .7], [0, .25, -10.15], '#b8a888', 1)]
for x in (-6.9, -3.9, 3.9, 6.9): W.append(B(f'col{x}', [.6, 6.6, .5], [x, 3.6, -9.8], '#efe4cc', 1))
for x in (-5.4, 5.4):
    W += [EM(f'win{x}_emit', [2.0, 2.6, .06], [x, 2.4, -9.98], '#ffc870', '#2a1808', .85, 1), B(f'winf{x}', [2.2, .12, .12], [x, 3.75, -9.95], '#5a3c28', 1), B(f'winm{x}', [.08, 2.6, .1], [x, 2.4, -9.95], '#5a3c28', 1)]
    W += [EM(f'upw{x}_emit', [1.6, 1.6, .06], [x, 5.4, -9.98], '#ffb860', '#2a1808', .6, 1)]
for x in (-2.0, 2.0): W += [EM(f'upc{x}_emit', [1.1, 1.6, .06], [x, 5.4, -9.98], '#ffb860', '#2a1808', .6, 1)]
W += [B('door', [2.2, 3.2, .1], [0, 1.6 + .45, -9.97], '#3a2014', 1), EM('door_glow_emit', [1.8, .5, .06], [0, 3.95, -9.96], '#ffd9a0', '#2a1808', .9, 1)]
for i in range(3): W.append(B(f'step{i}', [5.2 - i * .6, .15, .7], [0, .075 + i * .15, -9.05 - i * .35], '#cfc4b0', 1))
W += [B('awning', [3.6, .12, 1.6], [0, 3.95, -9.2], '#8a1e2a', 2, rough=.9), B('awning_v', [3.6, .35, .04], [0, 3.78, -8.42], '#8a1e2a', 2), B('awning_t', [3.6, .05, .05], [0, 3.6, -8.4], '#c8a050', 2),
      B('carpet', [1.8, .02, 6.5], [0, .012, -5.4], '#8a1e2a', 2, rough=.95)]
W += stanchions('ent', (-1.3, 1.3), -8.4, -4.4, 4, 2)
for sx, col in ((-1, '#6a4a3a'), (1, '#4a5466')):                                         # neighbour buildings frame the street (lit windows = life)
    W.append(B(f'bld{sx}', [6, 10, 22], [sx * 11.2, 5, -1], col, 1))
    for z in (-9, -5.5, -2, 1.5, 5):
        for y in (2.2, 5, 7.8): W.append(EM(f'bw{sx}_{z}_{y}_emit', [.06, 1.3, .9], [sx * 8.18, y, z], '#ffcf80' if (int(z * 2 + y) % 3) else '#7fa8d8', '#1a1008', .55 if (int(z + y) % 2) else .25, 1))
    W += [B(f'walk{sx}', [2.8, .16, 22], [sx * 6.7, .08, -1], '#8c867a', 2), B(f'curb{sx}', [.2, .2, 22], [sx * 5.3, .1, -1], '#b8b0a0', 2)]
W += [P('street_lamp_01', [[-5.6, .16, -6.5], [5.6, .16, -6.5], [-5.6, .16, 1.0], [5.6, .16, 1.0], [-5.6, .16, 8.0], [5.6, .16, 8.0]], 2, ry_list=[90, -90] * 3, height=4.2),
      P('covered_car', [[-3.4, 0, -1.5]], 3, ry=8, height=1.5),
      P('painted_wooden_bench', [[7.2, .16, -3.0]], 3, ry=-90, height=.9), P('metal_trash_can', [[6.9, .16, -.6]], 3, height=.8),
      P('wooden_barrels_01', [[-7.2, .16, 3.5]], 3, ry=30, height=1.1), P('wooden_crate_01', [[-7.4, .16, 5.0]], 3, ry=12, height=.6),
      P('potted_plant_02', [[-3.0, 0, -9.3], [3.0, 0, -9.3]], 3, height=1.5),
      P('Lantern_01', [[-1.6, 2.6, -9.95], [1.6, 2.6, -9.95]], 3, height=.5, mount=True),
      P('standing_chalkboard_01', [[2.6, 0, -7.6]], 3, ry=-20, height=1.2),
      P('vintage_suitcase', [[-2.4, 0, -7.4]], 4, ry=30, height=.45),
      B('poster1', [.04, 1.3, .9], [-8.17, 1.9, 2.8], '#e8d8b0', 2), B('poster2', [.04, 1.1, .8], [8.17, 1.8, 3.2], '#d8b8a0', 2)]
street = {'name': 'ef_street', 'project': 'the-empty-frame', 'type': 'exterior', 'brief': 'the gallery on auction night: a lit classical facade with an awning and red carpet, velvet ropes, street lamps, a covered car, cobblestones, neighbour buildings with lit windows',
          'genre': 'detective mystery', 'style': 'toon_ink storybook', 'era': 'classic 1900s', 'time': 'night', 'weather': 'clear', 'mood': 'warm windows against a deep blue night', 'density': 'low',
          'ground': {'size': [24, 30], 'material': 'PavingStones046', 'tex_tile': 4}, 'world': {'color': '#0f1630', 'strength': .35},
          'lanes': [[-1.5, -8.6, 1.5, 12]], 'layers': W,
          'practicals': [{'pos': [x, 4.0, z], 'color': '#ffc070', 'power': 160} for x in (-5.0, 5.0) for z in (-6.5, 1.0, 8.0)] + [{'pos': [0, 3.4, -8.6], 'color': '#ffd9a0', 'power': 120, 'engine_power': 1.5}, {'pos': [-5.4, 2.4, -9.4], 'color': '#ffc870', 'power': 80}, {'pos': [5.4, 2.4, -9.4], 'color': '#ffc870', 'power': 80}],
          'cams': [{'name': 'cam_street', 'pos': [0, 2.2, 11], 'look': [0, 3, -10]}]}
save('street', street)
print('dress2 ok')
