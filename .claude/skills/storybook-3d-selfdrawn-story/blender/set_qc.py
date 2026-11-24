# set_qc.py (v8.7, U9): quality check of a set recipe (+ its baked .glb) BEFORE it reaches a shot. Pure Python, seconds.
#   python blender/set_qc.py <recipe.json> [<baked.glb>] [--json report.json]
# Checks: missing / unmeasured assets, props overlapping, props outside the room, props in a walk lane, floating props (raised but nothing under them
# and not hung/mounted), implausible sizes for what the thing is, triangle budget, baked-texture memory, glb size, prop density per m2 for the density
# level. Score = 100 - penalties; every finding names the object so it can be fixed in the spec.
import json, os, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from dress import index, LIB
SIZE_RULES = {'street_lamp': (2.5, 6.5), 'lamp': (.05, 2.4), 'glass': (.02, 1.0), 'chair': (.7, 1.25), 'desk': (.6, 1.05), 'table': (.4, 1.1), 'shelf': (.8, 2.8), 'rack': (.8, 2.8), 'cabinet': (.6, 2.3), 'barrel': (.5, 1.3), 'door': (1.8, 2.5),
              'television': (.25, .9), 'laptop': (.02, .5), 'box': (.1, 1.0), 'bed': (.3, 1.3), 'sofa': (.6, 1.2), 'car': (1.1, 2.3)}
DENSITY_M2 = {'low': (.02, .12), 'medium': (.08, .25), 'high': (.15, .5), 'ultra': (.3, 1.2)}   # floor props per m2 (layers 2-5)
BUDGET = {'tris': 900_000, 'tex_mb': 900, 'glb_mb': 60}

def qc(recipe_path, glb=None):
    R = json.load(open(recipe_path, encoding='utf-8')); ix = index(); F = []
    def bad(sev, msg): F.append((sev, msg))
    room = R.get('_room'); lanes = R.get('_lanes', []); A = []
    for o in R['objects']:
        if o['kind'] != 'asset': continue
        if not os.path.exists(os.path.join(LIB, o['file'])): bad(10, f"{o['name']}: file missing {o['file']}"); continue
        if o['file'] not in ix: bad(3, f"{o['name']}: not measured (run blender/asset_prep.py)"); continue
        w, h, d = ix[o['file']]['size']; k = (o['height'] / h) if o.get('height') else o.get('scale', 1)
        import math; ry = math.radians(o.get('rot', [0, 0, 0])[1]); c, s = abs(math.cos(ry)), abs(math.sin(ry)); hw, hd = (w * c + d * s) * k / 2, (w * s + d * c) * k / 2
        x, y, z = o['pos']; A.append({'o': o, 'fp': (x - hw, z - hd, x + hw, z + hd), 'y0': y, 'y1': y + h * k, 'tris': min(ix[o['file']]['tris'], o.get('max_tris', 8000)), 'h': h * k})
    ov = lambda a, b, g=0: not (a[2] - g <= b[0] or b[2] - g <= a[0] or a[3] - g <= b[1] or b[3] - g <= a[1])
    for i, a in enumerate(A):
        nm = a['o']['name']; lo = nm.lower()
        for j in range(i + 1, len(A)):
            b = A[j]
            if a['y0'] < .05 and b['y0'] < .05 and ov(a['fp'], b['fp'], .03): bad(4, f"{nm} overlaps {b['o']['name']}")
        if room and not a['o'].get('on') and (a['fp'][0] < room[0] - .05 or a['fp'][2] > room[2] + .05 or a['fp'][1] < room[1] - .05 or a['fp'][3] > room[3] + .05): bad(5, f'{nm}: outside the room')
        if room and len(room) > 4 and a['y1'] > room[4] + .05: bad(4, f'{nm}: goes through the ceiling ({a["y1"]:.2f} m)')
        if a['y0'] < .05 and a['h'] > .12 and any(ov(a['fp'], l) for l in lanes): bad(6, f'{nm}: stands in a walk lane')   # flat things (papers) may lie in a lane
        if a['y0'] > .05 and not (a['o'].get('hang') or a['o'].get('mount') or a['o'].get('on')):
            sup = [b for b in A if b is not a and ov(a['fp'], b['fp']) and abs(b['y1'] - a['y0']) < .12] + [o for o in R['objects'] if o['kind'] == 'box' and abs(o['pos'][1] + o['size'][1] / 2 - a['y0']) < .12]
            if not sup: bad(5, f'{nm}: floating at {a["y0"]:.2f} m (nothing under it)')
        import re; W = set(re.findall(r'[a-z]+', lo))                                 # whole words: a 'cardboard' box is not a 'car'
        for key, (h0, h1) in SIZE_RULES.items():
            if key in W or key + 's' in W:                                    # the FIRST rule that names the thing decides (a desk lamp is a lamp)
                if not (h0 <= a['h'] <= h1): bad(3, f'{nm}: {a["h"]:.2f} m tall is implausible for a {key} ({h0}-{h1} m)')
                break
    tris = sum(a['tris'] for a in A) + 12 * sum(o['kind'] == 'box' for o in R['objects'])
    if tris > BUDGET['tris']: bad(8, f'{tris:,} triangles > budget {BUDGET["tris"]:,}')
    res = R.get('res_default', 1024); tex = sum((o.get('res') or (res // 2 if o['kind'] == 'asset' else res)) ** 2 * 4 for o in R['objects'] if o.get('group') is None) / 1e6
    if tex > BUDGET['tex_mb']: bad(5, f'baked textures ~{tex:.0f} MB > {BUDGET["tex_mb"]} MB')
    dens = R.get('_spec', {}).get('density')
    if room and dens in DENSITY_M2:
        area = (room[2] - room[0]) * (room[3] - room[1]); n = sum(1 for a in A if a['o'].get('layer', 3) >= 2 and a['y0'] < .05); per = n / area; lo_, hi_ = DENSITY_M2[dens]   # floor clutter only; things on shelves are detail, not density
        if not lo_ <= per <= hi_: bad(3, f'density {per:.2f} props/m2 outside {lo_}-{hi_} for "{dens}"')
    else: per = None
    g = {}
    if glb and os.path.exists(glb):
        b = open(glb, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); mb = len(b) / 1e6
        gt = sum(J['accessors'][p['indices']]['count'] // 3 for m in J.get('meshes', []) for p in m['primitives'] if 'indices' in p)
        g = {'glb_mb': round(mb, 1), 'glb_tris': gt, 'meshes': len(J.get('meshes', [])), 'images': len(J.get('images', []))}
        if mb > BUDGET['glb_mb']: bad(5, f'glb {mb:.0f} MB > {BUDGET["glb_mb"]} MB')
    score = max(0, 100 - sum(s for s, _ in F))
    rep = {'recipe': os.path.basename(recipe_path), 'score': score, 'props': len(A), 'tris': tris, 'tex_mb': round(tex), 'density_per_m2': per and round(per, 3), **g, 'findings': [m for _, m in sorted(F, key=lambda x: -x[0])]}
    return rep

if __name__ == '__main__':
    a = sys.argv[1:]; glb = next((x for x in a[1:] if x.endswith('.glb')), None); rep = qc(a[0], glb)
    print(f"QC {rep['recipe']}: score {rep['score']}/100  props {rep['props']}  tris {rep['tris']:,}  tex ~{rep['tex_mb']} MB  density {rep['density_per_m2']}" + (f"  glb {rep['glb_mb']} MB / {rep['glb_tris']:,} tris" if 'glb_mb' in rep else ''))
    for m in rep['findings'][:25]: print('  -', m)
    if '--json' in a: json.dump(rep, open(a[a.index('--json') + 1], 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
