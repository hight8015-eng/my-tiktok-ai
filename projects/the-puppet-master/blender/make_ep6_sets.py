# EP6 sets for THE PUPPET MASTER (ZERO CITY). usage: python make_ep6_sets.py <out_dir>   -> shrine.json scrapyard.json plaza.json skyline.json
# Each set has its OWN colour identity inside the night look (study 2026-11-24: a new place + palette every 2-4 s):
#   shrine   = indigo + warm lantern gold + red torii        scrapyard = teal / cold white floodlight + orange fire
#   plaza    = blue-grey concrete + orange hazard + floodlights (the building skeleton is TWO objects bld_a / bld_b so the engine can split it)
#   skyline  = deep blue maze-city seen from above, magenta windows, red watching eyes
import json, random, math, sys, os
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
class S:
    def __init__(s, name, seed): s.name = name; s.R = random.Random(seed); s.O = []; s.L = []; s.C = []; s.cams = []; s.n = 0
    def nm(s, p): s.n += 1; return f'{p}{s.n}'
    def box(s, size, pos, color, group=None, emit=0, rot=None, tex=None, rough=.7):
        o = {'kind': 'box', 'name': s.nm('b'), 'size': [round(v, 3) for v in size], 'pos': [round(v, 3) for v in pos], 'color': color, 'rough': rough}
        if group: o['group'] = group
        if emit: o['emit'] = emit
        if rot: o['rot'] = rot
        if tex: o['tex'] = tex
        s.O.append(o)
    def cyl(s, r, h, pos, color, axis='y', group=None, emit=0, seg=14, tex=None):
        o = {'kind': 'cyl', 'name': s.nm('c'), 'r': r, 'h': h, 'pos': [round(v, 3) for v in pos], 'color': color, 'axis': axis, 'seg': seg}
        if group: o['group'] = group
        if emit: o['emit'] = emit
        if tex: o['tex'] = tex
        s.O.append(o)
    def light(s, name, typ, pos, color, power, ep=1.5, rot=None):
        l = {'name': name, 'type': typ, 'pos': pos, 'color': color, 'power': power, 'engine_power': ep}
        if rot: l['rot'] = rot
        s.L.append(l)
    def save(s, world, lowres=()):
        d = {'name': s.name, 'style': {'bevel': .02}, 'objects': s.O, 'lights': s.L, 'world': world, 'cams': s.cams, 'colliders': s.C, 'lowres': list(lowres)}
        json.dump(d, open(os.path.join(OUT, s.name + '.json'), 'w'), indent=0); print(s.name, len(s.O), 'objects')

# ------------------------------------------------------------------ SHRINE COURT: Zero's place. 20 x 28 m, the torii at z -12, the hall behind, lanterns along a gravel path
def shrine():
    s = S('shrine', 11); g = s.box
    g([24, .2, 34], [0, -.1, -4], '#2c3358', 'ground', tex='concrete')                                   # gravel court
    g([3.2, .06, 30], [0, .03, -3], '#4a5278', 'ground', tex='concrete')                                  # stone path
    for z in range(-16, 12, 2): g([2.6, .05, .9], [0, .06, z], '#5b6490', 'ground')                      # path slabs
    # torii gate at z -12
    for x in (-2.4, 2.4): s.cyl(.28, 6.2, [x, 3.1, -12], '#c2282e', group='torii')
    g([8.6, .5, .6], [0, 6.4, -12], '#c2282e', 'torii'); g([7.2, .4, .5], [0, 5.3, -12], '#9a1e26', 'torii'); g([9.2, .22, .8], [0, 6.75, -12], '#1a1626', 'torii')
    g([.5, 1.0, .5], [0, 5.9, -12], '#9a1e26', 'torii')
    for x in (-2.4, 2.4): s.cyl(.4, .5, [x, .25, -12], '#3a3a50', group='torii')
    # stone lanterns (glow)
    for i, z in enumerate(range(-8, 10, 4)):
        for x in (-3.4, 3.4):
            s.cyl(.22, .9, [x, .45, z], '#6b7090', group='lant'); g([.6, .5, .6], [x, 1.15, z], '#6b7090', 'lant'); g([.7, .26, .7], [x, 1.15, z], '#ffb860', 'lantemit', emit=9)
            g([.9, .16, .9], [x, 1.52, z], '#58607f', 'lant'); s.cyl(.14, .24, [x, 1.72, z], '#58607f', group='lant')
            s.light(f'light_lant{i}{int(x > 0)}', 'point', [x, 1.25, z], '#ffb35c', 55, 0.7)
    # main hall at the back (z -20): raised floor, posts, a layered roof
    g([14, .8, 9], [0, .4, -21], '#5a3a2a', 'hall');
    for x in (-5.5, -2, 2, 5.5):
        for z in (-24.5, -17.5): s.cyl(.3, 4.4, [x, 3, z], '#6a2a22', group='hall')
    g([13, .3, 9.4], [0, 5.4, -21], '#2a2438', 'roof'); g([11, .3, 8], [0, 5.85, -21], '#34304a', 'roof'); g([8.4, .3, 6.4], [0, 6.25, -21], '#2a2438', 'roof'); g([.7, .7, 6.6], [0, 6.7, -21], '#3a3652', 'roof')
    g([12, 3.6, .3], [0, 2.9, -25], '#3a2c3a', 'hall'); g([2.2, 2.6, .35], [0, 2.3, -24.7], '#ffcf80', 'hallemit', emit=1.6)      # warm doorway glow
    for x in (-4, 4): g([3.2, 2.2, .2], [x, 2.4, -24.8], '#7a5a3a', 'hall')
    for k in range(5): g([14, .3, .4], [0, .9 + k * 0, -16.4 + 0], '#6a4a32', 'hall', rot=None) if k == 0 else None
    for k in range(4): g([6, .22, .7], [0, .08 + .2 * k, -16.2 + .7 * (k > 0) * 0 - .6 * k], '#6a5a52', 'hall')  # steps up to the hall
    # perimeter stone wall with a tile cap and a few trees (trunk + stacked canopies)
    g([24, 1.6, .6], [0, .8, 13], '#3a4064', 'wall'); g([.6, 1.6, 34], [-12, .8, -4], '#3a4064', 'wall'); g([.6, 1.6, 34], [12, .8, -4], '#3a4064', 'wall')
    for x, z in [(-8, -6), (8.5, -3), (-9, 6), (9, 8)]:
        s.cyl(.4, 3.4, [x, 1.7, z], '#3a2a28', group='trees')
        for k, r in enumerate((2.6, 2.0, 1.3)): s.cyl(r, 1.1, [x, 3.6 + k * .9, z], ['#1f4a50', '#25606a', '#2f7480'][k], group='trees', seg=9)
    # bamboo clusters along the left wall
    for i in range(14):
        x = -10.6 + s.R.random() * 1.2; z = -14 + i * 1.5 + s.R.random(); h = 5 + s.R.random() * 3; s.cyl(.07, h, [x, h / 2, z], '#2f8a74', group='bamboo', seg=6)
    # a sword stand next to the path (Zero's place) + a lone stone
    g([.5, 1.4, .5], [-2.2, .7, 3], '#2a2030', 'stand'); g([.1, 1.3, .1], [-2.1, 1.5, 3], '#cfd8ee', 'stand')
    for i, x in enumerate((-5, -2.5, 0, 2.5, 5)):                                               # paper lanterns on a rope in front of the hall
        g([.34, .5, .34], [x, 3.9 - .1 * (i % 2), -15.5], '#ffb860', 'lantpaper', emit=8)
    g([12, .05, .05], [0, 4.2, -15.5], '#3a2a2a', 'plant')
    for x in (-6, 6): s.cyl(.1, 4.3, [x, 2.15, -15.5], '#5a3a2a', group='plant')
    g([1.6, .9, .8], [3.8, .45, -9.5], '#5a3a2a', 'plant'); g([1.8, .12, .9], [3.8, .96, -9.5], '#3a2a24', 'plant')      # offering box
    s.cyl(.7, .5, [-4.6, .25, -9], '#6b7090', group='plant', seg=16); s.cyl(.55, .08, [-4.6, .54, -9], '#2a4a8a', group='plant', seg=16)   # water basin
    s.light('light_moon', 'sun', None, '#8fa8ff', 2.0, 0.0, rot=[48, 0, 28]); s.L[-1].pop('pos', None)
    s.cams = [{'name': 'cam_door', 'pos': [0, 1.6, 12], 'look': [0, 2.5, -14]}, {'name': 'cam_aerial', 'pos': [8, 9, 14], 'look': [0, 2, -10]}]
    s.C = [{'name': 'col_hall', 'size': [14, 5, 9], 'pos': [0, 2.5, -21]}, {'name': 'col_torii_l', 'size': [.7, 6, .7], 'pos': [-2.4, 3, -12]}, {'name': 'col_torii_r', 'size': [.7, 6, .7], 'pos': [2.4, 3, -12]}]
    s.save({'color': '#171a36', 'strength': .5}, lowres=['lantemit', 'hallemit', 'bamboo', 'lantpaper'])

# ------------------------------------------------------------------ SCRAPYARD: where Zero cuts steel. 26 x 30 m
def scrapyard():
    s = S('scrapyard', 21); g = s.box; R = s.R
    g([30, .2, 36], [0, -.1, 0], '#26343c', 'ground', tex='concrete'); g([12, .02, 30], [0, .02, 0], '#1c262e', 'ground')   # packed ground + a dark service lane
    # shipping containers (rust, teal, blue) stacked 2 high on both sides
    cols = ['#2a6a74', '#7a3a2a', '#2a4a8a', '#3a7a6a', '#8a5a2a']
    for i, z in enumerate(range(-14, 14, 6)):
        for x in (-11, 11):
            c = cols[(i + int(x > 0)) % 5]; g([2.6, 2.6, 5.8], [x, 1.3, z], c, 'cont'); g([2.6, .1, 5.8], [x, 2.62, z], '#1a2228', 'cont')
            if i % 2 == 0: g([2.6, 2.6, 5.8], [x, 3.95, z + 1], cols[(i + 2) % 5], 'cont2')
            for k in range(6): g([.05, 2.5, .08], [x + (1.33 if x < 0 else -1.33), 1.3, z - 2.6 + k * 1.04], shade_hex(c, .7), 'cont')
    # pipe stacks (pyramid of cylinders along x) at the lane edges
    for zc, col in [(-8, '#6a7480'), (7, '#8a8f98')]:
        for row, n in enumerate((6, 5, 4, 3)):
            for k in range(n): s.cyl(.3, 5, [-2.2 - 0 + (k - (n - 1) / 2) * .62 + 5.5, .3 + row * .54, zc], col, axis='x', group='pipes', seg=12) if False else s.cyl(.3, 5, [6 + 0, .3 + row * .52, zc + (k - (n - 1) / 2) * .6 + 0], col, axis='x', group='pipes', seg=12) if False else s.cyl(.3, 4.4, [-6 + 0, .3 + row * .52, zc + (k - (n - 1) / 2) * .6], col, axis='x', group='pipes', seg=12)
    # I-beams (boxes) lying in a stack + upright beams
    for k in range(5): g([5.2, .3, .3], [6.5, .2 + k * .32, -3], '#7a828c', 'beams'); g([5.2, .1, .8], [6.5, .1 + k * .32, -3], '#6a727c', 'beams')
    for x in (-4.5, 4.5): g([.4, 5.5, .4], [x, 2.75, -13], '#8a7a4a', 'beams'); g([9.4, .4, .4], [0, 5.5, -13], '#8a7a4a', 'beams')
    # armour plates on a rack (the "ไม่มีเกราะไหนกันได้" prop) + a steel bar bundle
    g([3.2, .12, .5], [-4.5, .6, 4], '#3a2a2a', 'rack'); g([3.2, .12, .5], [-4.5, 1.5, 4], '#3a2a2a', 'rack')
    for k in range(4): g([.2, 1.6, .9], [-5.7 + k * .8, .85, 4], ['#8a7a4a', '#9a8a5a', '#7a6a3a', '#8a7a4a'][k], 'plates')
    for k in range(7): s.cyl(.06, 4, [-4.5 + 0, .3 + (k % 3) * .14, 6.3 + (k // 3) * .14 + .0], '#9aa0ab', axis='x', group='bars', seg=6)
    # oil drums, one burning (orange fire light), pallets, a wrecked car (boxes)
    for i, (x, z) in enumerate([(-6.5, -1), (-7.2, 0), (-6.2, .8), (3.6, 9), (4.4, 9.8)]): s.cyl(.32, .9, [x, .45, z], ['#2a6a74', '#7a3a2a', '#2a4a8a'][i % 3], group='drums', seg=12)
    s.cyl(.34, .1, [-6.5, .95, -1], '#ff8a2a', group='fire', emit=7, seg=10); s.light('light_fire', 'point', [-6.5, 1.4, -1], '#ff8a3a', 90, 1.0)
    g([2.2, .7, 4.6], [3.2, .55, 4.2], '#4a2a3a', 'car'); g([2.0, .6, 2.4], [3.2, 1.15, 4.0], '#3a2430', 'car');
    for x, z in [(2.3, 2.6), (4.1, 2.6), (2.3, 5.8), (4.1, 5.8)]: s.cyl(.34, .3, [x, .34, z], '#12151a', axis='x', group='car', seg=10)
    for k in range(5): g([1.2, .15, 1.2], [-1.2 + (k % 2) * .1, .08 + k * .15, 11], '#7a5a3a', 'pallets')
    # floodlight poles (cold cyan-white) + a crane arm
    for x, z in [(-9, 11), (9, -10)]:
        s.cyl(.14, 8, [x, 4, z], '#3a4a54', group='poles'); g([1.4, .5, .3], [x, 8.2, z], '#e8f6ff', 'lamps', emit=9); s.light(f'light_flood{int(x > 0)}', 'spot', [x, 8, z], '#cfeaff', 900, 1.2, rot=[60, 0, 0])
    g([.7, 11, .7], [-12.5, 5.5, -17], '#6a5a2a', 'crane'); g([14, .6, .6], [-6, 10.8, -17], '#6a5a2a', 'crane'); g([.2, 4, .2], [-1, 8.6, -17], '#1a1a1a', 'crane'); g([1.2, .6, .8], [-1, 6.4, -17], '#8a7a4a', 'crane')
    # chain-link fence along the back (thin grid)
    for x in range(-14, 15, 2): g([.08, 3, .08], [x, 1.5, 17], '#4a5660', 'fence')
    g([30, .08, .08], [0, 3, 17], '#4a5660', 'fence'); g([30, .08, .08], [0, 1.5, 17], '#4a5660', 'fence')
    for i in range(4): s.cyl(.42, .22, [-8.5, .11 + i * .22, 6], '#16181c', group='tires', seg=14)
    for i in range(3): s.cyl(.42, .22, [-8.0, .11 + i * .22, 6.8], '#1c1e22', group='tires', seg=14)
    g([2.2, .9, .8], [7.6, .45, 10.2], '#5a4a3a', 'bench'); g([.9, .22, .5], [7.2, 1.0, 10.2], '#7a828c', 'bench')
    s.cyl(.03, 3, [-1.5, 6.5, -6], '#1a1a1a', group='lamp'); g([.5, .3, .5], [-1.5, 4.9, -6], '#ffd8a0', 'lampemit', emit=8); s.light('light_work', 'point', [-1.5, 4.6, -6], '#ffcf90', 120, .8)
    s.light('light_moon', 'sun', None, '#7fa8ff', 1.6, 0.0, rot=[52, 0, -30]); s.L[-1].pop('pos', None)
    s.cams = [{'name': 'cam_door', 'pos': [0, 1.6, 16], 'look': [0, 1.8, -6]}, {'name': 'cam_aerial', 'pos': [-12, 12, 16], 'look': [2, 1, -4]}]
    s.C = [{'name': 'col_rackL', 'size': [3.4, 1.8, 1.2], 'pos': [-4.5, .9, 4]}]
    s.save({'color': '#101c26', 'strength': .5}, lowres=['fire', 'lamps', 'fence', 'lampemit'])

def shade_hex(h, k): h = h.lstrip('#'); v = [int(int(h[i:i + 2], 16) * k) for i in (0, 2, 4)]; return '#%02x%02x%02x' % tuple(min(255, x) for x in v)

# ------------------------------------------------------------------ PLAZA: the unfinished tower. Concrete slab 26 x 30, the skeleton at z -14 is TWO objects (bld_a left, bld_b right of x 0) so the sword can split it
def plaza():
    s = S('plaza', 31); g = s.box
    g([34, .2, 40], [0, -.1, -6], '#3c4560', 'ground', tex='concrete'); g([8, .02, 30], [0, .03, 0], '#2a3148', 'ground')
    def bld(side, grp):
        sx = -1 if side == 'a' else 1; W = 7.2; col = '#4a5474'
        for fl in range(7):                                                                          # floors: slab + columns + a rebar fringe
            y = fl * 3.2
            g([W, .35, 12], [sx * W / 2, y + .17, -14], col, grp)
            for cx in (.4, W / 2, W - .4):
                for cz in (-19, -14, -9): g([.55, 3.0, .55], [sx * cx, y + 1.85, cz], '#58628a', grp)
            if fl < 6 and fl % 2 == 0: g([W - .6, 1.0, .2], [sx * W / 2, y + 3.4, -19.8], '#2a3150', grp)       # parapet walls
        g([W, .3, 12], [sx * W / 2, 22.6, -14], '#4a5474', grp)
        for k in range(8): s.cyl(.04, 2, [sx * (.6 + k * .85), 23.7, -19 + (k % 3) * 4], '#8a5a3a', group=grp, seg=5)   # rebar on top
        for k in range(6): g([.06, 3.2, .06], [sx * (.3 + k * 1.2), 11.5, -8.9], '#3a4060', grp)               # scaffold poles on the front
    bld('a', 'bld_a'); bld('b', 'bld_b')
    # hazard barriers (orange/black stripes via alternating boxes), traffic cones, concrete blocks, a mixer truck body, pallets of bricks
    for x in (-9, -6, 6, 9):
        g([2.4, .9, .2], [x, .6, 5], '#e8821e', 'barrier'); g([.18, 1.2, .18], [x - 1, .6, 5], '#222226', 'barrier'); g([.18, 1.2, .18], [x + 1, .6, 5], '#222226', 'barrier')
        for k in range(3): g([.35, .86, .22], [x - .8 + k * .8, .6, 5.01], '#1a1a1a', 'barrier')
    for k in range(8): s.cyl(.18, .6, [-12 + k * 1.1, .3, 9 + (k % 2) * .3], '#ff7a22', group='cones', seg=10)
    for x, z, w in [(-10, -3, 2.4), (-12, 1, 2.0), (10, -2, 2.6)]: g([w, 1.3, 1.1], [x, .65, z], '#59627e', 'blocks')
    g([2.4, 1.6, 5], [11, .9, 6], '#e2a21e', 'truck'); g([2.2, 1.9, 2.2], [11, 1.2, 3.2], '#e2a21e', 'truck'); s.cyl(.9, 2.6, [11, 2.2, 6.4], '#c8cfdc', axis='z', group='truck')
    # floodlight towers (cold) + one tower crane silhouette behind the skeleton
    for x, z, c in [(-14, 4, '#d6e8ff'), (14, 4, '#d6e8ff'), (0, 12, '#ffd8a0')]:
        s.cyl(.16, 9, [x, 4.5, z], '#3a4258', group='poles'); g([1.6, .6, .3], [x, 9.2, z], c, 'lampsemit', emit=9); s.light(f'light_tower{int(x)}', 'spot', [x, 9, z], c, 1100, 1.3, rot=[62, 0, 0])
    g([.8, 30, .8], [-16, 15, -24], '#7a6a2a', 'crane'); g([26, .7, .7], [-3, 29.5, -24], '#7a6a2a', 'crane'); g([3, 1.2, 1.2], [8, 28.6, -24], '#5a5a62', 'crane')
    for k in range(12): g([.18, .18, .18], [-9 + k * 1.6, 4.0 + .15 * math.sin(k), 8.5], '#ffd8a0' if k % 2 else '#ffb060', 'strlights', emit=7)
    g([22, .05, .05], [0, 4.1, 8.5], '#2a2a30', 'strlights')
    for k in range(5): g([2.2, .08, .35], [-7.2 + k * .9, .08 + .08 * k, 8 - k * .2], '#7a5a3a', 'planks')
    for x in (-6, -3, 3, 6): s.cyl(.04, 1.0, [x, .5, 10.5], '#e8821e', group='tape', seg=6)
    s.light('light_moon', 'sun', None, '#8aa8ff', 1.4, 0.0, rot=[50, 0, 10]); s.L[-1].pop('pos', None)
    s.cams = [{'name': 'cam_door', 'pos': [0, 1.6, 12], 'look': [0, 5, -14]}, {'name': 'cam_aerial', 'pos': [14, 14, 14], 'look': [0, 6, -12]}]
    s.C = [{'name': 'col_truck', 'size': [2.4, 2.2, 5.4], 'pos': [11, 1.1, 6]}]
    s.save({'color': '#141a2e', 'strength': .55}, lowres=['lampsemit', 'cones', 'strlights', 'tape'])

# ------------------------------------------------------------------ SKYLINE: a maze-city block seen from above (the prisoners are the mice). 56 x 56 m, streets form a maze, magenta + amber windows, red watching eyes on the towers
def skyline():
    s = S('skyline', 41); g = s.box; R = s.R
    g([64, .3, 64], [0, -.15, 0], '#1a2040', 'ground'); N = 8; C = 6.6; ST = 1.6
    maze = set(); cx, cz = 0, 0                                                                       # a random walk path (the maze route) kept as streets; everything else is built up
    for _ in range(26): maze.add((cx, cz)); cx = max(-3, min(3, cx + R.choice((-1, 0, 1)))); cz = max(-3, min(3, cz + R.choice((-1, 1))))
    for i in range(-N // 2, N // 2):
        for j in range(-N // 2, N // 2):
            x = i * C + C / 2; z = j * C + C / 2
            if (i, j) in maze: g([C - ST, .12, C - ST], [x, .12, z], '#2a3260', 'streets'); continue
            h = 1.5 + R.random() ** 1.6 * 11; w = C - ST - .4 - R.random() * 1.2; d = C - ST - .4 - R.random() * 1.2
            col = ['#2a3a6a', '#3a2a5a', '#1f4a6a', '#4a2a5a', '#2a2f5a'][R.randrange(5)]; g([w, h, d], [x, h / 2, z], col, f'bl{(i + j) % 3}')
            for k in range(int(h // 1.2)):
                if R.random() < .5: g([.5, .35, .08], [x + (R.random() - .5) * w * .8, .8 + k * 1.2, z + d / 2 + .02], '#ffb860' if R.random() < .55 else '#ff4aa8', 'win', emit=5)
            if h > 9 and R.random() < .6: g([.9, .9, .12], [x, h - 1.2, z + d / 2 + .06], '#ff2030', 'eyes', emit=12); s.light(f'light_eye{i}{j}', 'point', [x, h, z + d / 2 + 1], '#ff2a3a', 180, 0.6)
    # tall central tower
    g([4, 22, 4], [0, 11, -7], '#2a2f5a', 'tower'); g([4.2, .6, 4.2], [0, 22.3, -7], '#c01c2c', 'towere', emit=6); s.light('light_tower', 'point', [0, 22, -7], '#ff2a3a', 400, 1.0)
    s.light('light_moon', 'sun', None, '#7f9bff', 1.8, 0.0, rot=[40, 0, 20]); s.L[-1].pop('pos', None)
    s.cams = [{'name': 'cam_door', 'pos': [0, 30, 36], 'look': [0, 0, 0]}, {'name': 'cam_low', 'pos': [0, 3, 30], 'look': [0, 4, 0]}]
    s.save({'color': '#0d1230', 'strength': .5}, lowres=['win', 'eyes', 'towere', 'streets'])

for f in (shrine, scrapyard, plaza, skyline): f()
