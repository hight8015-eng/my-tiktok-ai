# THE EMPTY FRAME dress pass 3 (v9, user notes 2026-11-25: "the mansion's top half is missing", "backgrounds are empty",
# RicksClips density rules: 30+ prop kinds per place, no empty wall, 3 depth layers). Run after dress2.py. Idempotent (tag d3).
# Big architecture is grouped (one baked texture per group); engine-side detail (art walls, signs, doors, chairs, flags, string
# lights, skylines) lives in the episode block.
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
def load(n): return json.load(open(n + '.json', encoding='utf-8'))
def save(n, S): json.dump(S, open(n + '.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
def B(name, size, pos, color, lay=2, **k): return {'layer': lay, 'kind': 'box', 'name': name, 'size': size, 'pos': pos, 'color': color, 'tag': 'd3', **k}
def C(name, r, h, pos, color, lay=2, **k): return {'layer': lay, 'kind': 'cyl', 'name': name, 'r': r, 'h': h, 'pos': pos, 'color': color, 'tag': 'd3', **k}
def P(need, at, lay=3, **k): return {'layer': lay, 'kind': 'place', 'need': need, 'at': at, 'tag': 'd3', **k}
def EM(name, size, pos, color, alb, e=.8, lay=2, **k): return B(name, size, pos, color, lay, emit=e, albedo=alb, nobevel=True, **k)
def strip(S): S['layers'] = [l for l in S['layers'] if l.get('tag') != 'd3']; return S['layers']
CREAM, STONE, SLATE, COPPER = '#e6d6b8', '#efe4cc', '#3a3f52', '#4f7a72'

# ================================================================ STREET: the whole mansion + a living street
S = load('street'); L = strip(S); M = {'group': 'mansion'}
L += [B('m_upper', [15, 4.7, .6], [0, 9.75, -10.3], CREAM, 1, **M), B('m_cornice2', [15.9, .5, 1.15], [0, 12.25, -10.1], STONE, 1, **M),
      B('m_band', [15.2, .25, .8], [0, 7.55, -10.1], STONE, 1, **M)]
for x in (-7.2, -3.0, 3.0, 7.2): L.append(B(f'm_pil{x}', [.5, 4.6, .42], [x, 9.8, -9.92], STONE, 1, **M))
for x in (-6.0, -4.3, -1.3, 1.3, 4.3, 6.0):
    L += [EM(f'm_uw{x}_emit', [1.0, 1.9, .06], [x, 9.55, -9.98], '#ffc870' if abs(x) > 2 else '#ffe0a0', '#2a1808', .7 if abs(x) != 4.3 else .35, 1, group='mwin_emit'),
          B(f'm_uwh{x}', [1.3, .22, .22], [x, 10.65, -9.92], STONE, 1, **M), B(f'm_uws{x}', [1.3, .12, .3], [x, 8.55, -9.9], STONE, 1, **M)]
L += [B('m_balc', [5.4, .16, 1.2], [0, 7.75, -9.45], STONE, 2, **M), B('m_balrail', [5.4, .1, .14], [0, 8.6, -8.9], STONE, 2, **M)]
for i in range(14): L.append(C(f'm_bal{i}', .05, .75, [-2.5 + i * 5.0 / 13, 8.2, -8.9], STONE, 2, seg=8, **M))
L += [B('m_roof', [15.8, 3.1, .32], [0, 13.6, -10.75], SLATE, 1, rot=[-32, 0, 0], **M), B('m_roofcap', [15.2, .25, 1.0], [0, 14.95, -11.6], '#2e3242', 1, **M)]
for x in (-5.0, 5.0):
    L += [B(f'm_dorm{x}', [1.3, 1.4, 1.0], [x, 13.3, -10.35], CREAM, 1, **M), B(f'm_dormroof{x}', [1.6, .2, 1.2], [x, 14.1, -10.35], SLATE, 1, rot=[-12, 0, 0], **M),
          EM(f'm_dormw{x}_emit', [.7, .85, .06], [x, 13.25, -9.84], '#ffd27a', '#2a1808', .7, 1, group='mwin_emit')]
L += [B('m_pedi', [5.4, 2.6, .8], [0, 13.75, -10.2], STONE, 1, **M), B('m_peditop', [5.8, .3, 1.0], [0, 15.15, -10.2], STONE, 1, **M),
      C('m_clock', .78, .12, [0, 13.8, -9.76], '#f4efe2', 1, axis='z', seg=32, **M), C('m_clockrim', .86, .08, [0, 13.8, -9.79], '#c8a050', 1, axis='z', seg=32, **M),
      C('m_dome1', 1.35, .7, [0, 15.65, -10.4], COPPER, 1, seg=24, **M), C('m_dome2', .95, .6, [0, 16.3, -10.4], COPPER, 1, seg=24, **M),
      C('m_dome3', .5, .5, [0, 16.85, -10.4], COPPER, 1, seg=20, **M), C('m_spire', .06, 1.6, [0, 17.9, -10.4], '#c8a050', 1, seg=8, **M)]
for x in (-7.85, 7.85): L.append(B(f'm_gap{x}', [.8, 12.4, .6], [x, 6.2, -10.3], '#cfbf9f', 1, **M))
for x in (-7.4, 7.4): L += [B(f'm_urn{x}', [.4, .5, .4], [x, 12.75, -10.1], STONE, 1, **M), C(f'm_urnt{x}', .16, .3, [x, 13.15, -10.1], STONE, 1, seg=10, **M)]
# shopfronts on both neighbour buildings (signs are engine planes), balconies with flower boxes
SH = {'group': 'shops'}
for sx, cols in ((-1, ('#2a6a4a', '#f2ead8')), (1, ('#8a1e2a', '#f2ead8'))):
    X = sx * 8.18
    for z in (-5.6, 1.4, 6.6):
        L += [EM(f'shopw{sx}_{z}_emit', [.06, 1.7, 2.3], [X, 1.45, z], '#ffd9a0', '#2a1808', .75, 2, group='shopwin_emit'),
              B(f'shopf{sx}_{z}', [.12, 2.5, 3.0], [X + sx * .02, 1.35, z], '#3a2a20', 2, **SH),
              B(f'shopsign{sx}_{z}', [.1, .55, 2.6], [X - sx * .06, 3.05, z], '#1a1410', 2, **SH)]
        for k in range(5): L.append(B(f'awn{sx}_{z}_{k}', [1.0, .08, .52], [X - sx * .5, 2.55 - .0, z - 1.04 + k * .52], cols[k % 2], 2, rot=[0, 0, sx * 14], **SH))
    for y in (4.6, 7.4):
        for z in (-7.6, -3.6, .4, 4.4):
            L += [B(f'bal{sx}_{y}_{z}', [.7, .12, 1.6], [X - sx * .35, y, z], '#cfc4b0', 2, **SH), B(f'balr{sx}_{y}_{z}', [.06, .5, 1.6], [X - sx * .68, y + .3, z], '#2a2a30', 2, **SH),
                  B(f'flow{sx}_{y}_{z}', [.25, .2, 1.2], [X - sx * .5, y + .16, z], '#3a6a3a', 2, **SH), B(f'flowr{sx}_{y}_{z}', [.2, .1, 1.0], [X - sx * .5, y + .3, z], '#d94a5a' if z < 0 else '#f2c94c', 2, **SH)]
# background city behind and beside the mansion (lit windows), so no sky gap shows above the roofline
BG = {'group': 'bgbld'}
for i, (x, z, w, h, col) in enumerate([(-11.5, -17, 7, 19, '#3a3550'), (-4.5, -21, 6, 23, '#2e3450'), (4.0, -20, 7, 21, '#343a58'), (11.5, -16.5, 7, 17, '#3d3a4e'), (-16, -12, 5, 14, '#2e3046'), (16, -12, 5, 15, '#34304a')]):
    L.append(B(f'bg{i}', [w, h, 4], [x, h / 2, z], col, 1, **BG))
    for wy in range(3, int(h) - 1, 2):
        for wx in range(int(-w / 2) + 1, int(w / 2)):
            if (wx * 7 + wy * 3 + i) % 4 == 0: L.append(EM(f'bgw{i}_{wx}_{wy}_emit', [.5, .7, .05], [x + wx + .3, wy + .5, z + 2.03], '#ffd27a' if (wx + wy) % 3 else '#9fc8ff', '#101018', .5, 1, group='bgwin_emit'))
# a second car (period saloon, procedural), a news kiosk, a flower cart, more lamps and benches down the street
CAR = {'group': 'car2'}
L += [B('car2_body', [1.8, .7, 4.1], [3.7, .7, 4.6], '#2a4a3a', 3, **CAR), B('car2_cab', [1.6, .62, 2.0], [3.7, 1.36, 4.3], '#203a2e', 3, **CAR),
      EM('car2_win_emit', [1.62, .4, 1.6], [3.7, 1.4, 4.3], '#9fc8ff', '#101820', .25, 3), B('car2_bump', [1.9, .14, .2], [3.7, .42, 6.68], '#c8c8d0', 3, **CAR)]
for wx in (2.8, 4.6):
    for wz in (3.3, 5.9): L.append(C(f'car2_wh{wx}_{wz}', .36, .26, [wx, .36, wz], '#16161a', 3, axis='x', seg=16, **CAR))
L += [EM('car2_hl_emit', [1.4, .16, .06], [3.7, .78, 6.66], '#fff0c8', '#2a2010', .9, 3),
      B('kiosk', [1.4, 2.2, 1.2], [-6.9, 1.26, 7.6], '#2a4a3a', 3, group='kiosk'), B('kiosk_roof', [1.7, .15, 1.5], [-6.9, 2.45, 7.6], '#8a1e2a', 3, group='kiosk'),
      B('kiosk_papers', [.08, .6, 1.0], [-6.18, 1.3, 7.6], '#efe6cc', 3, group='kiosk'),
      B('cart_body', [1.4, .6, .8], [6.7, .9, 7.4], '#6a4028', 3, group='cart'), C('cart_w1', .3, .08, [6.2, .3, 7.85], '#3a2416', 3, axis='z', seg=14, group='cart'), C('cart_w2', .3, .08, [7.2, .3, 7.85], '#3a2416', 3, axis='z', seg=14, group='cart'),
      P('potted_plant_04', [[6.4, 1.2, 7.3], [7.0, 1.2, 7.5]], 4, height=.5, on=True),
      P('street_lamp_02', [[-5.6, .16, -2.8], [5.6, .16, 4.6]], 2, ry_list=[90, -90], height=4.0),
      P('painted_wooden_bench', [[-7.2, .16, -5.0]], 3, ry=90, height=.9), P('Barrel_01', [[7.1, .16, 2.6]], 3, height=.9),
      P('wooden_crate_02', [[-7.3, .16, 6.0]], 3, ry=20, height=.55)]
S['practicals'] = [p for p in S['practicals'] if not p.get('d3')] + [{'pos': [0, 13.8, -9.2], 'color': '#ffe9b8', 'power': 90, 'd3': 1}, {'pos': [-7.6, 2.6, -5.6], 'color': '#ffd9a0', 'power': 50, 'd3': 1}, {'pos': [7.6, 2.6, 1.4], 'color': '#ffd9a0', 'power': 50, 'd3': 1}]
save('street', S)

# ================================================================ HALL: coffered ceiling, the entrance wall (z = +8), reception
S = load('hall'); L = strip(S); CF = {'group': 'coffer'}
for z in (-6.0, -3.0, 0.0, 3.0, 6.0): L.append(B(f'cof_x{z}', [17.8, .32, .26], [0, 6.82, z], '#e8dcc0', 1, **CF))
for x in (-6.0, -3.0, 0.0, 3.0, 6.0): L.append(B(f'cof_z{x}', [.26, .32, 15.8], [x, 6.82, 0], '#e8dcc0', 1, **CF))
HW = {'group': 'hallwall'}
L += [B('wains_f', [17.9, 1.3, .06], [0, .65, 7.96], '#6a4028', 1, **HW), B('trim_f', [17.9, .08, .1], [0, 1.32, 7.94], '#c8a050', 1, **HW)]
for x in (-5.4, -2.4, 2.4, 5.4): L.append(B(f'pil_f{x}', [.55, 6.6, .3], [x, 3.3, 7.85], '#e6d8bc', 1, **HW))
L += [B('recep', [2.2, 1.0, .7], [5.6, .5, 6.9], '#6a4028', 3, group='recep'), B('recep_top', [2.35, .06, .82], [5.6, 1.03, 6.9], '#c8a050', 3, group='recep'),
      P('vintage_oil_lamp', [[6.3, 1.06, 6.85]], 4, height=.35, on=True), P('book_encyclopedia_set_01', [[5.1, 1.06, 6.85]], 4, height=.2, on=True),
      C('coat_pole', .035, 1.9, [-6.9, .95, 7.45], '#3a2416', 3, seg=8, group='coat'), C('coat_base', .25, .06, [-6.9, .03, 7.45], '#3a2416', 3, seg=12, group='coat'),
      B('coat1', [.36, .9, .14], [-6.78, 1.35, 7.45], '#2a2a34', 3, rot=[0, 0, 6], group='coat'), B('coat2', [.34, .8, .14], [-7.02, 1.4, 7.45], '#5a3a28', 3, rot=[0, 0, -8], group='coat'),
      C('hat1', .16, .12, [-6.82, 1.95, 7.45], '#16141a', 3, seg=12, group='coat'),
      P('fancy_picture_frame_02', [[-3.9, 3.0, 7.9], [3.9, 3.0, 7.9]], 3, ry_list=[180, 180], height=1.5, mount=True),
      P('potted_plant_01', [[-1.85, 0, 7.5], [1.85, 0, 7.5]], 3, height=1.6),
      P('painted_wooden_bench', [[-4.2, 0, 7.5]], 3, ry=180, height=.9)]
S['practicals'] = [p for p in S['practicals'] if not p.get('d3')] + [{'pos': [5.6, 1.6, 6.6], 'color': '#ffcf90', 'power': 40, 'd3': 1}]
save('hall', S)

# ================================================================ RECORDS: bookcase wall, a safe, coat rack, file boxes
S = load('records'); L = strip(S)
L += [P('Shelf_01', [[-3.1, 0, -3.25]], 3, ry=0, height=2.2), {'layer': 4, 'kind': 'on_surfaces', 'need': ['book_encyclopedia_set_01', 'binder_notebook'], 'target': 'Shelf_01', 'height': .28, 'fill': .95, 'tag': 'd3'},
      B('safe', [.72, .85, .62], [-1.75, .43, -3.1], '#34343c', 3, group='safe'), C('safe_dial', .09, .05, [-1.75, .55, -2.77], '#c8a050', 3, axis='z', seg=16, group='safe'),
      B('safe_handle', [.04, .2, .05], [-1.5, .45, -2.77], '#c8a050', 3, group='safe'), P('mantel_clock_01', [[-1.75, .86, -3.1]], 4, height=.3, on=True),
      C('coatr_pole', .035, 1.85, [-3.45, .93, 3.05], '#3a2416', 3, seg=8, group='coatr'), C('coatr_base', .24, .05, [-3.45, .03, 3.05], '#3a2416', 3, seg=12, group='coatr'),
      B('coatr_coat', [.36, .85, .14], [-3.35, 1.3, 3.05], '#6a5a48', 3, rot=[0, 0, 5], group='coatr'), C('coatr_hat', .16, .12, [-3.4, 1.9, 3.05], '#3a2a20', 3, seg=12, group='coatr'),
      {'layer': 3, 'kind': 'scatter', 'need': ['cardboard_box_01'], 'rect': [2.4, 1.9, 3.6, 3.2], 'count': 4, 'tag': 'd3'},
      P('metal_trash_can', [[1.4, 0, -2.6]], 3, height=.42), B('paperstack1', [.32, .14, .24], [-3.4, 1.86, -1.4], '#efe6cc', 4, group='papers'), B('paperstack2', [.3, .1, .22], [-3.4, 1.86, .6], '#e8dcc0', 4, group='papers'),
      B('ceil_beam1', [8, .22, .24], [0, 3.48, -1.2], '#5a3c28', 1, group='rbeams'), B('ceil_beam2', [8, .22, .24], [0, 3.48, 1.4], '#5a3c28', 1, group='rbeams')]
save('records', S)

# ================================================================ LAB: UV lamp stand, leaning canvases, sink bench, jars
S = load('lab'); L = strip(S)
L += [C('uvl_pole', .03, 1.7, [-1.15, .85, -2.15], '#2a2a30', 3, seg=8, group='uvl'), C('uvl_base', .25, .05, [-1.15, .03, -2.15], '#2a2a30', 3, seg=14, group='uvl'),
      B('uvl_head', [.5, .14, .22], [-.95, 1.72, -2.15], '#3a2a5a', 3, rot=[0, 0, -18], group='uvl'), EM('uvl_tube_emit', [.42, .04, .1], [-.95, 1.64, -2.12], '#b07aff', '#200a30', 1.0, 3),
      B('canv1', [.9, .7, .05], [-3.86, .38, 1.3], '#e8dcc0', 3, rot=[0, 90, -8], group='canv'), B('canv2', [.7, .9, .05], [-3.84, .48, 2.1], '#d8c8a8', 3, rot=[0, 90, -6], group='canv'),
      B('canv3', [1.0, .8, .05], [3.84, .43, 2.4], '#efe6cc', 3, rot=[0, -90, 7], group='canv'),
      B('sinkbench', [1.4, .9, .6], [3.2, .45, -3.05], '#4a4a52', 3, group='sink'), B('sink', [.6, .12, .4], [3.0, .92, -3.0], '#c8ccd4', 3, group='sink'),
      C('tap', .03, .3, [3.0, 1.06, -3.2], '#c8c8d0', 3, seg=8, group='sink')]
for i, (x, c) in enumerate([(-3.25, '#7ad0ff'), (-3.05, '#ffd24a'), (-2.85, '#9a7aff'), (-2.65, '#ff6a4a'), (-2.45, '#8ab17d')]): L.append(C(f'jar{i}', .05, .16, [x, .98, -1.55], c, 4, seg=10, group='jars'))
save('lab', S)

# ================================================================ CCTV: server rack with LEDs, cables, water cooler, mugs
S = load('cctv'); L = strip(S)
L += [B('rack', [.7, 2.0, .8], [2.85, 1.0, -2.45], '#1a1a20', 3, group='rack'), EM('rack_led_emit', [.04, 1.6, .5], [2.49, 1.05, -2.45], '#3dff7a', '#061008', .9, 3),
      C('cooler', .18, 1.1, [-2.95, .55, 2.45], '#d8dce4', 3, seg=14, group='cooler'), C('cooler_bottle', .16, .4, [-2.95, 1.3, 2.45], '#8ab8e8', 3, seg=14, group='cooler'),
      C('mug1', .045, .1, [.95, .84, -1.9], '#c0283a', 4, seg=10, group='mugs'), C('mug2', .045, .1, [-.7, .84, -1.85], '#f2ead8', 4, seg=10, group='mugs'),
      C('cable1', .025, 2.2, [1.6, .03, -2.3], '#101014', 2, axis='x', seg=6, group='cables'), C('cable2', .02, 1.8, [2.4, .03, -1.6], '#16161a', 2, axis='z', seg=6, group='cables')]
save('cctv', S)

# ================================================================ STORAGE: rolled carpets, wrapped frames, a statue under a sheet
S = load('storage'); L = strip(S)
L += [C('carpet1', .16, 1.8, [-2.4, .16, 3.9], '#8a3a2a', 3, axis='x', seg=14, group='carpets'), C('carpet2', .14, 1.7, [-2.3, .45, 3.9], '#3a5a7a', 3, axis='x', seg=14, group='carpets'),
      C('carpet3', .15, 1.9, [4.55, .95, -.3], '#a8843a', 3, seg=14, rot=[8, 0, 0], group='carpets'),
      B('wrap1', [1.1, .85, .08], [-4.75, .45, -2.6], '#b08a5a', 3, rot=[0, 90, -10], group='wraps'), B('wrap2', [.9, 1.1, .08], [-4.72, .56, -1.6], '#a07a4a', 3, rot=[0, 90, -8], group='wraps'),
      B('wrap3', [.8, .6, .08], [1.0, .32, -4.85], '#b89a6a', 3, rot=[-10, 0, 0], group='wraps'), B('wrap_twine', [.02, .87, .09], [-4.74, .45, -2.6], '#e8dcc0', 3, rot=[0, 90, -10], group='wraps'),
      B('statue_base', [.6, .5, .6], [-3.9, .25, 4.2], '#a8a8a0', 3, group='statue'), B('statue_sheet', [.75, 1.25, .7], [-3.9, 1.05, 4.2], '#e4ded0', 3, rot=[0, 12, 0], group='statue'),
      C('statue_head', .22, .35, [-3.9, 1.8, 4.2], '#e4ded0', 3, seg=12, group='statue'),
      P('Shelf_01', [[-2.5, 0, 4.72]], 3, ry=180, height=2.1), P('worn_metal_rack', [[2.6, 0, 4.7]], 3, ry=180, height=2.0),
      {'layer': 4, 'kind': 'on_surfaces', 'need': ['cardboard_box_01', 'vintage_suitcase'], 'target': 'worn_metal_rack', 'height': .3, 'fill': .9, 'tag': 'd3'},
      P('pull_chain_light_socket', [[1.2, 3.65, 4.4]], 3, height=.35)]
save('storage', S)
print('dress3 ok')
