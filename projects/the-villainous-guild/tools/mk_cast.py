# python tools/mk_cast.py  -> cast/project.json + cast/timing.json (the cast approval workspace; design: DESIGN.md section C)
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'cast')
def W(sleeve, pants, boot, glove=None):
    o = dict(sleeve=sleeve, pants=pants, boot=boot)
    if glove: o['glove'] = glove
    return o
cast = [
 dict(id='ren', sprite='C61', s=.86, build={'type': 'slim', 'w': .88, 'legL': 1.0}, face={'type': 'plain', 'nose': 'dot', 'brow': 'thin'}, browC='#2a2430', move={'exag': .9, 'weight': .95},
      wear=W('#1a1a22', '#22222c', '#141418', '#2a2a34'), long=1.25,
      uniform=dict(shape='dress', robe=True, robeOpen=.18, flare=.12, waistAt=.5, base='#1a1a22', inner='#d8d8e0', lapels='#2a2a36', trim='#b8c0d0', belt='#2a2230', emblem='#c8d0e0', scarf='#26262e', buttons=0)),
 dict(id='ren_s1', sprite='C62', s=.86, build={'type': 'slim', 'w': .88, 'legL': 1.0}, face={'type': 'plain', 'nose': 'dot', 'brow': 'thin'}, browC='#2a2430',
      wear=W('#8a6440', '#4a4a3a', '#5a3a24'),
      uniform=dict(shape='torso', base='#8a6440', inner='#e8dcc0', scarf='#e6d6b0', belt='#4a3020', pocket='chest', buttons=2, collar='round')),
 dict(id='liora', sprite='C63', s=.84, build={'type': 'hourglass', 'legL': 1.0, 'w': .9}, face='beauty', browC='#6a6e88', earrings='#d8dce8', long=1.35,
      wear=W('#1f5a63', '#1f2a30', '#2a2a30'),
      uniform=dict(shape='dress', robe=False, flare=.28, waistAt=.4, base='#1f5a63', trim='#c8ccd8', sash='#c8ccd8', flower='#d8557a', highCollar='#eef0f4', clasp='#c8ccd8', hem='#c8ccd8', hairBack='#a99ac8', hairLen=.62, buttons=0)),
 dict(id='kaine', sprite='C64', s=.88, build='strong', face='square', browC='#2c3a52',
      wear=W('#8a94a4', '#2a3248', '#2a2018', '#3a2a20'),
      uniform=dict(shape='torso', base='#34507a', tabard='#e8ecf2', emblem='#d4dae4', pauldron='#a8b4c8', pauldronRim='#7a889c', belt='#3a2a20', mail='#8a94a4', cape='#2a4a7a')),
 dict(id='mira', sprite='C65', s=.8, build='standard', face={'nose': 'button', 'freckles': .5, 'brow': 'thick'}, browC='#8a3a1a',
      wear=W('#c9932e', '#5a3a2a', '#3a2a1a', '#6a4a30'),
      uniform=dict(shape='torso', base='#c9932e', apron='#7a2a36', inner='#efe4cc', belt='#4a3020', collar='round', pocket='chest')),
 dict(id='rook', sprite='C66', s=.86, build={'type': 'lanky', 'legL': 1.12, 'w': .8}, face={'type': 'long', 'brow': 'thin'}, browC='#4a3526', long=1.3,
      wear=W('#3e4f2e', '#5a4e3a', '#2a2418', '#2a2a1a'),
      uniform=dict(shape='dress', robe=True, robeOpen=.1, flare=.18, waistAt=.5, base='#3e4f2e', inner='#8a7a5a', belt='#3a2a1a', sash='#5a3a22', buttons=0)),
 dict(id='elen', sprite='C67', s=.83, build={'type': 'slim', 'w': .86, 'legL': 1.0}, face='kind', browC='#b08a3a', long=1.45,
      wear=W('#f4f0e6', '#e8e0d0', '#c8a870'),
      uniform=dict(shape='dress', robe=False, flare=.3, waistAt=.45, base='#f4f0e6', trim='#d9b25a', stole='#d9b25a', emblem='#5aa06a', hem='#d9b25a', hairBack='#e2bf62', hairLen=.66, buttons=0)),
 dict(id='venn', sprite='C68', s=.8, build={'type': 'slim', 'lean': 5, 'w': .86, 'legL': .95}, face='sharp', browC='#3a2a3a',
      wear=W('#2a2430', '#2a2430', '#1a161e', '#1a161e'),
      uniform=dict(shape='torso', base='#3a3040', vest='#5a3a6a', pocket='chest', belt='#2a2028', collar='vee', buttons=3)),
 dict(id='lyra', sprite='C69', s=.8, build={'type': 'slim', 'h': .92, 'w': .86, 'legL': .92}, face='kid', browC='#2a78b0',
      wear=W('#3a8ad0', '#2a4a6a', '#c87a3a'),
      uniform=dict(shape='torso', base='#f4f6fa', sash='#3a8ad0', trim='#5bb8e8', belt='#3a8ad0', collar='round')),
 dict(id='darius', sprite='C70', s=.9, build={'type': 'big', 'w': 1.34, 'round': .6, 'belly': .1, 'legL': .82}, face='tough', beard='#4a3424', browC='#4a3424',
      wear=W('#6a4a2a', '#4a3a2a', '#3a2a1a', '#4a3020'),
      uniform=dict(shape='torso', base='#8a5a2a', plate='#b07a3a', pauldron='#c08a4a', pauldronRim='#8a5a2a', belt='#4a3020', mail='#8a7a6a')),
 dict(id='sylas', sprite='C71', s=.84, build='heavy', face={'nose': 'round', 'brow': 'normal'}, monocle=True, monocleC='#e2b23c', browC='#8a5a2a',
      wear=W('#7a1f2e', '#3a2a2a', '#2a1a14', '#f2ead8'),
      uniform=dict(shape='torso', base='#7a1f2e', vest='#d9a93a', lapels='#5a1420', watch='#e2b23c', pocketSquare='#f2e2a0', bowtie='#d9a93a', buttons=3)),
 dict(id='nia', sprite='C72', s=.76, build={'type': 'slim', 'head': 1.12, 'h': .88, 'legL': .9}, face={'type': 'beauty', 'eyeK': 1.12}, glasses2D=True, glassesC='#2a2030', browC='#5a3a8a', long=1.3,
      wear=W('#4b2d7a', '#3a2a4a', '#3a2a4a'),
      uniform=dict(shape='dress', robe=False, flare=.32, waistAt=.42, base='#4b2d7a', trim='#d9c25a', emblem='#f2d25a', sash='#7a5ab0', buttons=0)),
]
for c in cast:
    c.setdefault('bigEyes', True); c.setdefault('limbW', .9); c.setdefault('eyeY', .56)   # eyes a little lower: clear of the fringe
    girl = c['id'] in ('liora', 'elen', 'lyra', 'mira', 'nia'); tri = c['id'] in ('liora', 'elen', 'lyra')
    f = c.get('face'); f = {'type': f} if isinstance(f, str) else dict(f or {}); f.update(nose='tri' if tri else 'bulb')   # v4 the user's own drawings: red bulb nose, small triangle for some women
    if girl: f['lashes'] = True
    f.setdefault('eyeGap', 1.14)   # ring eyes apart, the nose between them (not a pair of glasses)
    if c['id'] in ('mira', 'lyra', 'darius'): f.update(freckles=1, freckleC='#ffffff')
    c['face'] = f; c.setdefault('noseC', '#b8323c'); c.setdefault('cheek', 'rgba(240,100,128,.62)'); c['ink'] = '#141216'; c['eyeStyle'] = 'ring'
    c['uniform']['ink'] = '#141216'; c['uniform'].pop('sketch', None)   # v2 (user: 'faces look strange'): big expressive eyes + thicker limbs like the reference cast
P = dict(title='THE RISE OF THE VILLAINOUS GUILD - cast', vo='vo.wav', tail=1.0, lines=[], cast=cast, motion={'elastic': .6}, profile='epic', light='day', captions={'style': 'story'}, endCard=None, hook=None, labels=[])
os.makedirs(OUT, exist_ok=True)
json.dump(P, open(os.path.join(OUT, 'project.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
N = 8 * 30 + 30
json.dump({'end': 8.0, 'pause': None, 'islands': [], 'caps': [], 'env': [0] * N, 'vis': 'X' * N, 'vis_lead': 1}, open(os.path.join(OUT, 'timing.json'), 'w'))
print('cast', len(cast))
