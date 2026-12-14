# asset_prep.py (v8.4, M2): measure library assets once -> projects/asset_library/index.json  {relative file: {tris, size [w,h,d] m (y-up), materials}}
#   blender -b -P blender/asset_prep.py -- <glob under the library> [<glob> ...] [--lib DIR] [--max-tris 8000]
# dress.py reads the index to place props without overlap (footprint) and to scale them to a target height.
import bpy, sys, os, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import assetio
a = sys.argv[sys.argv.index('--') + 1:]
LIB = a[a.index('--lib') + 1] if '--lib' in a else 'E:/Claude Animate/projects/asset_library'
MT = int(a[a.index('--max-tris') + 1]) if '--max-tris' in a else 8000
pats = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] not in ('--lib', '--max-tris'))]
ix_path = os.path.join(LIB, 'index.json'); ix = json.load(open(ix_path, encoding='utf-8')) if os.path.exists(ix_path) else {}
for pat in pats:
    for f in sorted(glob.glob(os.path.join(LIB, pat))):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        try: ob, info = assetio.load_asset(f, None, MT)
        except Exception as e: print('SKIP', f, e); continue
        ix[os.path.relpath(f, LIB).replace(os.sep, '/')] = info; print('INDEXED', os.path.basename(f), info)
json.dump(ix, open(ix_path, 'w', encoding='utf-8'), indent=1); print('INDEX', ix_path, len(ix))
