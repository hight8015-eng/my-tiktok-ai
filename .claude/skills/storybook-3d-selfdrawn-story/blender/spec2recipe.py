# spec2recipe.py (v8.7, U3+U4): SCENE SPEC (what the scene must be) -> set RECIPE for build_set.py (what Blender builds).
#   python blender/spec2recipe.py <spec.json> <out_recipe.json> [--no-fetch]
# The spec is written per scene (by Claude from the script, checked by the user); props are named by NEED ("worn metal shelf"), not by file:
# each need is resolved against the CC0 catalogue (tools/asset_lib.py search), downloaded if missing, measured (blender/asset_prep.py), then placed
# by dress.py. Nothing is a fixed preset: a new kind of place = a new spec. Also writes <project>/assets_used.json (project independence rule).
# Spec keys (see projects/the-puppet-master/ep7/specs/*.json for real ones):
#   name, project, type: interior|exterior, brief, genre, style, era, time, weather, mood, density: low|medium|high|ultra
#   room {size [w, h, d], floor, walls, ceiling: material NEED or ambientCG id, tint, tex_tile}   (interior)   ground {size [w, d], material} (exterior)
#   rig (blender/light_rigs.json) | world {...};  practicals [{pos, color, power, engine_power}];  cams [{name, pos, look}];  lanes [[x0, z0, x1, z1]] = keep clear
#   layers [ {layer 1..5, kind: place|rows|along_wall|scatter|ceiling|screens|box, need: str|[str], ...} ]  (layers 4-5 scale with density)
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SKILL = os.path.dirname(HERE); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(SKILL, 'tools'))
from dress import Dresser, screen_wall, index
import asset_lib as AL
BLENDER = os.environ.get('BLENDER', 'E:/SteamLibrary/steamapps/common/Blender/blender.exe')
DENS = {'low': .35, 'medium': .65, 'high': 1.0, 'ultra': 1.5}
KINDS = {'place', 'rows', 'along_wall', 'scatter', 'ceiling', 'screens', 'box', 'cyl', 'on_surfaces'}   # v9: cyl (r, h, axis, seg) passes through like box

def validate(S):
    err = [f'missing {k}' for k in ('name', 'type', 'layers') if k not in S]
    if S.get('type') not in ('interior', 'exterior'): err.append('type must be interior|exterior')
    if S.get('type') == 'interior' and 'size' not in S.get('room', {}): err.append('interior needs room.size [w, h, d]')
    if S.get('density', 'high') not in DENS: err.append('density must be ' + '|'.join(DENS))
    for i, L in enumerate(S.get('layers', [])):
        if L.get('kind') not in KINDS: err.append(f'layer {i}: kind must be one of {sorted(KINDS)}')
        if L.get('kind') not in ('screens', 'box', 'cyl') and not L.get('need'): err.append(f'layer {i}: needs "need"')
    if err: sys.exit('SPEC INVALID: ' + '; '.join(err))

class Resolver:
    """need text -> library file. Catalogue search (CC0 Poly Haven models, ambientCG materials), download on first use, measure for footprints."""
    def __init__(s, fetch=True): s.fetch = fetch; s.picked = {}; s.new = []
    def model(s, need, pick=0):
        if need.endswith(('.gltf', '.glb', '.fbx', '.obj', '.blend')): return need
        key = (need, pick)
        if key in s.picked: return s.picked[key]
        ids = {it['id'].lower(): it for it in json.loads(AL.CAT.read_text(encoding='utf-8'))['items'] if it['type'] == 'model'}
        hits = [dict(ids[need.lower()], score=99)] if need.lower() in ids else AL.search(need, 'model', 8, 'polyhaven')   # an exact catalogue id wins
        if not hits: sys.exit(f'no catalogue model for need "{need}": reword it or give a file')
        h = hits[min(pick, len(hits) - 1)]; rel = f"models/polyhaven/{h['id']}/1k/{h['id']}_1k.gltf"
        if not os.path.exists(os.path.join(AL.LIB, rel)):
            if not s.fetch: sys.exit(f'{rel} not downloaded (--no-fetch)')
            subprocess.run([sys.executable, os.path.join(SKILL, 'tools', 'asset_lib.py'), 'polyhaven', h['id'], '--res', '1k', '--formats', 'gltf'], check=True)
        if rel not in index(): s.new.append(rel)
        print(f'  need "{need}" -> {h["id"]} (score {h["score"]})'); s.picked[key] = rel; return rel
    def material(s, need):
        if not need: return None
        hits = [need] if need[:1].isupper() and ' ' not in need else [h['id'] for h in AL.search(need, 'material', 5, 'ambientcg')]
        if not hits: print(f'  no material for "{need}": procedural fallback'); return None
        mid = hits[0]
        if not os.path.isdir(os.path.join(AL.LIB, 'materials', 'ambientcg', mid, '1K-JPG')) and s.fetch:
            subprocess.run([sys.executable, os.path.join(SKILL, 'tools', 'asset_lib.py'), 'ambientcg', mid, '--res', '1K'], check=True)
        print(f'  material "{need}" -> {mid}'); return mid
    def measure(s):   # one Blender run for every newly downloaded model
        if not s.new: return
        subprocess.run([BLENDER, '-b', '-P', os.path.join(HERE, 'asset_prep.py'), '--', *s.new], check=True, capture_output=True)
        import dress; dress._IX = None; s.new = []

def build(S, fetch=True):
    validate(S); R = Resolver(fetch); D = DENS[S.get('density', 'high')]
    for L in S['layers']:                                                     # resolve + download + measure every need before placing anything
        for n in ([L['need']] if isinstance(L.get('need'), str) else L.get('need', [])): R.model(n, L.get('pick', 0))
    R.measure()
    r = {'name': S['name'], 'objects': [], 'style': {'bevel': .02}, 'lowres': ['screens_emit', 'bezels'], '_spec': {k: S.get(k) for k in ('brief', 'genre', 'style', 'era', 'time', 'mood', 'density')}}
    if S.get('rig'): r['rig'] = S['rig']
    r['world'] = S.get('world', {}) if S.get('rig') else S.get('world', {'color': '#10141c', 'strength': .25})
    O = r['objects']; tint = S.get('room', {}).get('tint') or S.get('ground', {}).get('tint')
    def tex(need, tile):
        m = R.material(need); return ({'pbr': m, 'tile': tile, 'tint': tint, 'tint_amt': .6} if tint else {'pbr': m, 'tile': tile}) if m else None
    if S['type'] == 'interior':
        w, h, d = S['room']['size']; z0 = S['room'].get('z0', -d / 2); zc = z0 + d / 2; t = S['room'].get('tex_tile', 2.5); r['_room'] = [-w / 2, z0, w / 2, z0 + d, h]
        O.append({'kind': 'box', 'name': 'floor', 'size': [w, .1, d], 'pos': [0, -.05, zc], 'color': '#3a3d46', 'res': 2048, **({'tex': tex(S['room'].get('floor'), t)} if S['room'].get('floor') else {})})
        O.append({'kind': 'box', 'name': 'ceiling', 'size': [w, .2, d], 'pos': [0, h + .1, zc], 'color': '#23262e', 'res': 1024, **({'tex': tex(S['room'].get('ceiling'), t)} if S['room'].get('ceiling') else {})})
        wt = tex(S['room'].get('walls'), t); openw = set(S['room'].get('open', []))     # open: walls left out (a glass wall onto the city is a layer 'box' named *_glass)
        for nm, size, pos in (('wall_back', [w, h, .3], [0, h / 2, z0 - .15]), ('wall_front', [w, h, .3], [0, h / 2, z0 + d + .15]), ('wall_l', [.3, h, d], [-w / 2 - .15, h / 2, zc]), ('wall_r', [.3, h, d], [w / 2 + .15, h / 2, zc])):
            if nm.split('_')[1] in openw: continue
            O.append({'kind': 'box', 'name': nm, 'size': size, 'pos': pos, 'color': S['room'].get('wall_color', '#2e333e'), 'res': 1024, **({'tex': wt} if wt else {})})
    else:
        gw, gd = S.get('ground', {}).get('size', [40, 40]); r['_room'] = [-gw / 2, -gd / 2, gw / 2, gd / 2, 30]
        O.append({'kind': 'box', 'name': 'ground', 'size': [gw, .1, gd], 'pos': [0, -.05, 0], 'color': '#3a3d46', 'res': 2048, **({'tex': tex(S['ground'].get('material'), S['ground'].get('tex_tile', 3))} if S.get('ground', {}).get('material') else {})})
    x0, z0_, x1, z1, H = r['_room']; dz = Dresser(r, seed=S.get('seed', 7)); lanes = [tuple(l) for l in S.get('lanes', [])]; r['_lanes'] = lanes
    big = lambda L: -max([max(dz.size(R.model(n, L.get('pick', 0)), L.get('height'))) for n in ([L['need']] if isinstance(L.get('need'), str) else L.get('need', []))] or [0])
    for L in sorted(S['layers'], key=lambda L: (L.get('layer', 3), big(L))):   # per layer: the biggest things first, small ones fill the gaps
        k = L['kind']; lay = L.get('layer', 3); needs = [L['need']] if isinstance(L.get('need'), str) else L.get('need', []); hgt = L.get('height')
        files = [R.model(n, L.get('pick', 0)) for n in needs]; meta = {'layer': lay}
        if L.get('mount'): meta['mount'] = True                                      # hung on a wall: not 'floating' for set_qc
        if L.get('max_tris') or lay >= 4: meta['max_tris'] = L.get('max_tris', 2000)          # small props: a few thousand triangles are plenty
        if lay >= 4 and L.get('group', True): meta['group'] = f"small_L{lay}"   # layers 4-5 bake into one shared texture per layer
        if k == 'place':
            for at, ry in zip(L.get('at', []), L.get('ry_list', [L.get('ry', 0)] * len(L.get('at', [])))): dz.place(files[0], at, ry, hgt, collide=lay <= 3, foot=at[1] < .05, **meta)
        elif k == 'rows':
            for off in L.get('repeat_x', [0]):
                p0 = [L['from'][0] + off, L['from'][1], L['from'][2]]; p1 = [L['to'][0] + off, L['to'][1], L['to'][2]]
                dz.row(files[0], p0, p1, L['count'], L.get('ry', 0), hgt, jitter=L.get('jitter', 0), collide=lay <= 3, **meta)
        elif k == 'along_wall':
            side = L.get('wall', 'back'); gap = L.get('gap', .05); n = L['count']; m = L.get('margin', .6)
            for i in range(n):
                f = files[i % len(files)]; sw, _, sd = dz.size(f, hgt); u = (i + .5) / n
                if side in ('back', 'front'): x = x0 + m + (x1 - x0 - 2 * m) * u; z = (z0_ + sd / 2 + gap) if side == 'back' else (z1 - sd / 2 - gap); ry = 0 if side == 'back' else 180
                else: z = z0_ + m + (z1 - z0_ - 2 * m) * u; x = (x0 + sd / 2 + gap) if side == 'left' else (x1 - sd / 2 - gap); ry = 90 if side == 'left' else -90
                fp = dz.foot(f, (x, 0, z), ry, hgt)
                if dz.free(fp, lanes, .02): dz.place(f, (x, 0, z), ry + L.get('ry', 0), hgt, collide=lay <= 3, **meta)
        elif k == 'scatter':
            n = max(1, round(L['count'] * (D if lay >= 4 else 1))); rect = L.get('rect', [x0 + .3, z0_ + .3, x1 - .3, z1 - .3])
            flat = max(dz.size(f, hgt)[1] for f in files) <= .12                  # papers / decals may lie in a walk lane, anything taller may not
            got = dz.scatter([(f, hgt) for f in files], rect, n, keep_clear=[] if flat else lanes, gap=L.get('gap', .1), y=L.get('y', 0), collide=lay <= 3, **meta)
            if got < n: print(f'  scatter "{needs[0]}": placed {got}/{n} (no room left)')
        elif k == 'ceiling':
            for p in L['points']: dz.place(files[0], [p[0], H - (L.get('drop', 0) + dz.size(files[0], hgt)[1]), p[2]], L.get('ry', 0), hgt, collide=False, foot=False, hang=True, **meta)
        elif k == 'screens':
            import random as _r; screen_wall(r, _r.Random(S.get('seed', 7)), L.get('x', x0 + .6), L.get('y', .6), L.get('z', z0_ + .02), L.get('cols', 10), L.get('rows', 4), L.get('w', .9), L.get('h', .52), axis=L.get('axis', 'x'), hero=tuple(L['hero']) if L.get('hero') else None)
        elif k == 'on_surfaces':                                              # things ON shelves / desk tops: surface heights come from the model (asset_prep 'surfaces')
            import math, random as _r; rr = _r.Random(S.get('seed', 7) + lay); fill = min(1, L.get('fill', .7) * (D if lay >= 4 else 1)); ix = index()
            for t in [o for o in list(O) if o['kind'] == 'asset' and L['target'] in o['name']]:
                tw, th, td = dz.size(t['file'], t.get('height')); lv = ix[t['file']].get('surfaces', [1.0]); lv = [v for v in lv if not (L.get('skip_top') and v > .95) and v >= L.get('min_level', 0)]   # min_level .9 = only on the top (stacking)
                a_ = math.radians(t['rot'][1]); cs, sn = math.cos(a_), math.sin(a_)
                for v in lv:
                    x = -tw / 2 + .06
                    while True:
                        f = rr.choice(files); iw, ih, idp = dz.size(f, hgt)
                        if x + iw > tw / 2 - .06: break
                        if rr.random() < fill and ih < (L.get('max_h') or 9):
                            lx = x + iw / 2; lz = rr.uniform(-1, 1) * max(0, td / 2 - idp / 2 - .03); y = t['pos'][1] + v * th
                            dz.place(f, [t['pos'][0] + lx * cs + lz * sn, y, t['pos'][2] - lx * sn + lz * cs], t['rot'][1] + rr.uniform(-8, 8), hgt, collide=False, foot=False, on=t['name'], **meta)
                        x += iw + rr.uniform(.02, .12)
        elif k in ('box', 'cyl'):
            O.append({'kind': k, **{q: v for q, v in L.items() if q not in ('kind', 'layer', 'tag')}})
    r['lights'] = [{'name': f"light_p{i}", 'type': 'point', 'pos': p['pos'], 'color': p.get('color', '#ffd9a8'), 'power': p.get('power', 150), 'engine_power': p.get('engine_power', 1.2)} for i, p in enumerate(S.get('practicals', []))]
    r['cams'] = S.get('cams', [{'name': 'cam_door', 'pos': [0, 1.5, z1 - .8], 'look': [0, 1.3, z0_ + 1]}])
    return r

if __name__ == '__main__':
    a = sys.argv[1:]; S = json.load(open(a[0], encoding='utf-8')); r = build(S, '--no-fetch' not in a)
    json.dump(r, open(a[1], 'w', encoding='utf-8'), indent=1)
    used = sorted({o['file'] for o in r['objects'] if o['kind'] == 'asset'} | {o['tex']['pbr'] for o in r['objects'] if isinstance(o.get('tex'), dict)})
    if S.get('project'):
        up = os.path.join('E:/Claude Animate/projects', S['project'], 'assets_used.json'); U = json.load(open(up, encoding='utf-8')) if os.path.exists(up) else {}
        U[S['name']] = used; json.dump(U, open(up, 'w', encoding='utf-8'), indent=1)
    print('RECIPE', a[1], len(r['objects']), 'objects,', len(used), 'library assets')
