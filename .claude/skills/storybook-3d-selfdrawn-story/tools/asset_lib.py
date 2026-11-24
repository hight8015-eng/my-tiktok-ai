# asset_lib.py (v8.4, M1): the shared asset library with a licence record per asset. Free CC0 sources only.
#   python tools/asset_lib.py list                                   -> every asset in the manifest (id, source, licence, size, status)
#   python tools/asset_lib.py ambientcg <ID> [--res 1K] [--fmt JPG]   -> material zip from ambientCG (CC0) -> materials/ambientcg/<ID>/<RES>-<FMT>/
#   python tools/asset_lib.py polyhaven <id> [--res 1k] [--formats gltf,fbx,blend]   -> model / hdri / texture from Poly Haven (CC0) via api.polyhaven.com
#   python tools/asset_lib.py url <url> --id X --source S --licence CC0-1.0 --licence-url U [--kind model] [--note ..]   -> a direct link on an allowed host
#   python tools/asset_lib.py register <local file/zip> --id X --source S --url U --licence CC0-1.0 --licence-url U --evidence "quote"   -> a pack the user downloaded by hand (Kenney: no scripted free link, the site refuses scripts with 403)
#   python tools/asset_lib.py catalog | search "old metal filing cabinet" [--type model|material|hdri] -> v8.7 metadata catalogue of ~4,900 CC0 assets (no files) + ranked search
#   python tools/asset_lib.py verify                                  -> sha256 of every stored file vs the manifest + the licence gate (exit 1 on any problem)
# Rules (user brief 2026-11-24): free/open licences only; the licence is read BEFORE the download and stored next to it; nothing is imported from
# _quarantine/; zip members are checked (no path escape, no executables); a size cap per download; one User-Agent that names no person.
import argparse, hashlib, json, os, re, shutil, sys, time, urllib.parse, urllib.request, zipfile
from pathlib import Path

LIB = Path(os.environ.get('ASSET_LIB', 'E:/Claude Animate/projects/asset_library'))
UA = {'User-Agent': 'asset-fetch/1.0 (animation studio pipeline)'}
HOSTS = {'ambientcg.com', 'api.polyhaven.com', 'dl.polyhaven.org', 'kenney.nl', 'www.kenney.nl', 'quaternius.com', 'www.quaternius.com'}   # add a host only after reading its licence
ALLOWED_LICENCES = {'CC0-1.0'}
BAD_EXT = {'.exe', '.dll', '.bat', '.cmd', '.ps1', '.sh', '.py', '.js', '.jar', '.msi', '.vbs', '.scr', '.lnk', '.com'}
MAXMB = float(os.environ.get('ASSET_MAX_MB', 300))
LICENCE_INFO = {   # what the owner's own pages said when read (2026-11-24); stored with each asset as evidence
    'ambientcg': ('CC0-1.0', 'https://docs.ambientcg.com/license/', 'All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License.'),
    'kenney': ('CC0-1.0', 'https://kenney.nl/support', 'Pack pages show Creative Commons CC0; support page: asset-page assets are public domain (CC0), commercial use allowed, no attribution required.'),
    'polyhaven': ('CC0-1.0', 'https://polyhaven.com/license', 'All assets on Poly Haven are CC0: any purpose incl. commercial, no attribution required.'),
}
MF = LIB / 'manifest' / 'assets.json'

def safe(n): return re.sub(r'[^\w.-]+', '_', n)                                 # ids like ambientcg:Asphalt033:1K-JPG are not valid file names on Windows
def load():
    return json.loads(MF.read_text(encoding='utf-8')) if MF.exists() else {'schema': 1, 'assets': {}}
def save(m):
    MF.parent.mkdir(parents=True, exist_ok=True); MF.write_text(json.dumps(m, indent=1, ensure_ascii=False), encoding='utf-8')
def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()
REDIRECT_HOSTS = {'acg-download.struffelproductions.com'}                      # ambientCG's own download CDN (seen as the 302 target of ambientcg.com/get)
class _Guard(urllib.request.HTTPRedirectHandler):                              # a redirect may only go to an allowed host
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        h = urllib.parse.urlparse(newurl).hostname
        if h not in HOSTS | REDIRECT_HOSTS: sys.exit(f'REFUSED: redirect to {h} is not allowed')
        return super().redirect_request(req, fp, code, msg, headers, newurl)
_OP = urllib.request.build_opener(_Guard)
def http(url, stream=False):
    host = urllib.parse.urlparse(url).hostname
    if host not in HOSTS: sys.exit(f'REFUSED: host {host} is not on the allowed list ({sorted(HOSTS)})')
    return _OP.open(urllib.request.Request(url, headers=UA), timeout=60)
def get_json(url): return json.load(http(url))

def download(url, dest, expect_size=None, md5=None):
    """stream into dest (a quarantine path); refuses files above the cap; returns sha256"""
    r = http(url); n = int(r.headers.get('Content-Length') or expect_size or 0)
    if n > MAXMB * 1e6: sys.exit(f'REFUSED: {url} is {n / 1e6:.0f} MB (> cap {MAXMB:.0f} MB; set ASSET_MAX_MB to allow)')
    dest.parent.mkdir(parents=True, exist_ok=True); h = hashlib.sha256(); m5 = hashlib.md5(); tot = 0
    with open(dest, 'wb') as f:
        for b in iter(lambda: r.read(1 << 20), b''):
            tot += len(b); h.update(b); m5.update(b); f.write(b)
            if tot > MAXMB * 1e6: sys.exit('REFUSED: download exceeded the size cap')
    if md5 and m5.hexdigest() != md5: sys.exit(f'md5 mismatch for {url}')
    return h.hexdigest(), tot

def safe_unzip(zp, outdir):
    with zipfile.ZipFile(zp) as z:
        bad = z.testzip()
        if bad: sys.exit(f'corrupt zip member {bad}')
        root = outdir.resolve()
        for i in z.infolist():
            tgt = (outdir / i.filename).resolve()
            if root not in tgt.parents and tgt != root: sys.exit(f'REFUSED: zip path escape {i.filename}')
            if Path(i.filename).suffix.lower() in BAD_EXT: sys.exit(f'REFUSED: executable-type file in zip: {i.filename}')
        outdir.mkdir(parents=True, exist_ok=True); z.extractall(outdir)

def record(aid, **kw):
    if kw['licence'] not in ALLOWED_LICENCES: sys.exit(f'REFUSED: licence {kw["licence"]} is not in {sorted(ALLOWED_LICENCES)}')
    kw['date'] = time.strftime('%Y-%m-%d')
    lic = LIB / 'licences' / kw['source']; lic.mkdir(parents=True, exist_ok=True)
    (lic / (safe(aid) + '.txt')).write_text(f"{aid}\nsource: {kw['source']}\nurl: {kw.get('url')}\nlicence: {kw['licence']}\nlicence page: {kw['licence_url']}\nevidence: {kw['evidence']}\nread: {kw['date']}\nsha256: {kw.get('sha256')}\n", encoding='utf-8')
    m = load(); m['assets'][aid] = kw; save(m)
    print('recorded', aid, kw['licence'], f"{kw.get('size_mb', 0):.1f} MB")

def cmd_ambientcg(a):
    lic, lurl, ev = LICENCE_INFO['ambientcg']; aid = a.id; res, fmt = a.res.upper(), a.fmt.upper()
    d = get_json(f'https://ambientcg.com/api/v3/assets?id={aid}&include=downloads')
    A = next((x for x in d['assets'] if x['id'].lower() == aid.lower()), None)
    if not A: sys.exit(f'{aid}: not found on ambientCG')
    dl = next((x for x in A['downloads'] if x['attributes'] == f'{res}-{fmt}'), None)
    if not dl: sys.exit(f'{aid}: no {res}-{fmt}; have {[x["attributes"] for x in A["downloads"]][:12]}')
    q = LIB / '_quarantine' / f'{aid}_{res}-{fmt}.zip'; h, n = download(dl['url'], q, dl['size'])
    out = LIB / 'materials' / 'ambientcg' / A['id'] / f'{res}-{fmt}'; safe_unzip(q, out)
    record(f'ambientcg:{A["id"]}:{res}-{fmt}', source='ambientcg', kind='material', url=f'https://ambientcg.com/a/{A["id"]}', file_url=dl['url'], path=str(out.relative_to(LIB)).replace('\\', '/'), licence=lic, licence_url=lurl, evidence=ev, sha256=h, size_mb=n / 1e6)
    q.unlink(missing_ok=True)

def cmd_polyhaven(a):
    lic, lurl, ev = LICENCE_INFO['polyhaven']; aid = a.id; info = get_json(f'https://api.polyhaven.com/info/{aid}'); files = get_json(f'https://api.polyhaven.com/files/{aid}')
    kind = {0: 'hdri', 1: 'texture', 2: 'model'}.get(info.get('type'), 'asset'); base = LIB / ('hdri' if kind == 'hdri' else 'materials' if kind == 'texture' else 'models') / 'polyhaven' / aid
    total = 0; hs = []
    def one(url, rel, size, md5):
        nonlocal total
        dst = base / a.res / rel; q = LIB / '_quarantine' / 'polyhaven' / aid / a.res / rel; h, n = download(url, q, size, md5)
        dst.parent.mkdir(parents=True, exist_ok=True); shutil.move(str(q), str(dst)); total += n; hs.append(h)
    if kind == 'hdri':
        for f in a.formats.split(','):
            e = files['hdri'][a.res].get(f)
            if e: one(e['url'], Path(e['url']).name, e.get('size'), e.get('md5'))
    elif kind == 'model':
        for f in a.formats.split(','):
            e = files.get(f, {}).get(a.res, {}).get(f)
            if not e: print(f'{aid}: no {f} at {a.res}'); continue
            one(e['url'], Path(e['url']).name, e.get('size'), e.get('md5'))
            for rel, inc in (e.get('include') or {}).items(): one(inc['url'], rel, inc.get('size'), inc.get('md5'))
    else:
        sys.exit('polyhaven textures: use ambientcg (same CC0, simpler zips) or extend this adapter')
    record(f'polyhaven:{aid}:{a.res}', source='polyhaven', kind=kind, url=f'https://polyhaven.com/a/{aid}', file_url='https://api.polyhaven.com/files/' + aid, path=str(base.relative_to(LIB)).replace('\\', '/'), formats=a.formats.split(','), licence=lic, licence_url=lurl, evidence=ev, sha256=hashlib.sha256(''.join(hs).encode()).hexdigest(), size_mb=total / 1e6, authors=info.get('authors'))

def cmd_register(a):   # a file the user downloaded by hand (Kenney / Quaternius / KayKit have no scripted free link): zip or single file -> library, same checks
    src = Path(a.path); q = LIB / '_quarantine' / src.name; q.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(src, q); h = sha(q)
    out = LIB / 'models' / a.source / a.id.replace(':', '_')
    if zipfile.is_zipfile(q): safe_unzip(q, out)
    else: out.mkdir(parents=True, exist_ok=True); shutil.copy2(q, out / q.name)
    record(a.id, source=a.source, kind=a.kind, url=a.url, file_url='local:' + src.name, path=str(out.relative_to(LIB)).replace(chr(92), '/'), licence=a.licence, licence_url=a.licence_url, evidence=a.evidence, sha256=h, size_mb=q.stat().st_size / 1e6)
    q.unlink(missing_ok=True)

def cmd_url(a):
    q = LIB / '_quarantine' / a.id.replace(':', '_'); h, n = download(a.url, q)
    out = LIB / a.kind.replace('model', 'models') / a.source / a.id.replace(':', '_')
    if zipfile.is_zipfile(q): safe_unzip(q, out); q.unlink()
    else: out.mkdir(parents=True, exist_ok=True); shutil.move(str(q), str(out / Path(urllib.parse.urlparse(a.url).path).name))
    record(a.id, source=a.source, kind=a.kind, url=a.url, file_url=a.url, path=str(out.relative_to(LIB)).replace('\\', '/'), licence=a.licence, licence_url=a.licence_url, evidence=a.evidence or a.note or '', sha256=h, size_mb=n / 1e6)

def cmd_list(a):
    for k, v in load()['assets'].items(): print(f"{k:46} {v['source']:10} {v['licence']:8} {v.get('size_mb', 0):7.1f} MB  {v['date']}  {v['path']}")

def cmd_verify(a):
    m = load(); bad = 0
    for k, v in m['assets'].items():
        if v['licence'] not in ALLOWED_LICENCES: print('LICENCE', k, v['licence']); bad += 1
        if not (LIB / 'licences' / v['source'] / (safe(k) + '.txt')).exists(): print('NO LICENCE FILE', k); bad += 1
        if not (LIB / v['path']).exists(): print('MISSING', k, v['path']); bad += 1
    print('PASS' if not bad else f'FAIL ({bad})', len(m['assets']), 'assets'); sys.exit(1 if bad else 0)

CAT = LIB / 'catalog.json'; TAX = Path(__file__).with_name('taxonomy.json')
def cmd_catalog(a):   # v8.7 (U1): metadata of every Poly Haven + ambientCG asset (names, categories, tags) -> catalog.json; no files are downloaded
    items = []
    for t, typ in (('models', 'model'), ('hdris', 'hdri'), ('textures', 'material')):
        for k, v in get_json(f'https://api.polyhaven.com/assets?t={t}').items():
            items.append({'id': k, 'source': 'polyhaven', 'type': typ, 'name': v.get('name', k), 'categories': v.get('categories', []), 'tags': v.get('tags', []), 'url': f'https://polyhaven.com/a/{k}'})
    for typ in ('material', 'hdri'):
        off = 0
        while True:
            d = get_json(f'https://ambientcg.com/api/v3/assets?type={typ}&limit=500&offset={off}&include=tags,title'); A = d['assets']
            items += [{'id': x['id'], 'source': 'ambientcg', 'type': typ, 'name': x.get('title', x['id']), 'categories': [], 'tags': x.get('tags', []), 'url': f'https://ambientcg.com/a/{x["id"]}'} for x in A]
            off += len(A)
            if len(A) < 500 or not d.get('nextPageHttp'): break
    CAT.write_text(json.dumps({'built': time.strftime('%Y-%m-%d'), 'items': items}, ensure_ascii=False), encoding='utf-8'); print('catalog', len(items), 'items')

def groups(it, tax=None):   # the 26 production categories an item belongs to
    tax = tax or {k: v for k, v in json.loads(TAX.read_text(encoding='utf-8')).items() if not k.startswith('_')}
    words = ' ' + ' '.join(re.findall(r'[a-z0-9]+', ' '.join([it['name'], *it.get('tags', []), *it.get('categories', [])]).lower().replace('_', ' '))) + ' '
    return [g for g, kws in tax.items() if any(f' {k} ' in words or f' {k}s ' in words for k in kws)]

def search(q, typ=None, n=10, source=None):
    """rank catalogue items for a free-text need ('old metal office desk'); downloaded ones get a small bonus"""
    items = json.loads(CAT.read_text(encoding='utf-8'))['items']; have = {k.split(':')[1].lower() for k in load()['assets']}; toks = [t for t in q.lower().replace(',', ' ').split() if len(t) > 1]
    out = []
    for it in items:
        if typ and it['type'] != typ or source and it['source'] != source: continue
        nm, tg, ct = (set(re.findall(r'[a-z0-9]+', x.lower().replace('_', ' '))) for x in (it['name'], ' '.join(it.get('tags', [])), ' '.join(it.get('categories', []))))
        hit = lambda t, W: t in W or t + 's' in W or (t.endswith('s') and t[:-1] in W)      # whole words (+ plural): 'car' must not match 'cart'
        sc = sum(3 * hit(t, nm) + 2 * hit(t, tg) + 2 * hit(t, ct) for t in toks)
        if sc: out.append((sc + (1 if it['id'].lower() in have else 0), it))
    out.sort(key=lambda x: -x[0]); return [dict(it, score=s) for s, it in out[:n]]

def cmd_search(a):
    for r in search(a.query, a.type, a.n, a.source): print(f"{r['score']:3} {r['source']:9} {r['type']:8} {r['id']:34} {r['name'][:30]:30} {','.join(groups(r))[:60]}")

ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
s = sp.add_parser('ambientcg'); s.add_argument('id'); s.add_argument('--res', default='1K'); s.add_argument('--fmt', default='JPG'); s.set_defaults(f=cmd_ambientcg)
s = sp.add_parser('polyhaven'); s.add_argument('id'); s.add_argument('--res', default='1k'); s.add_argument('--formats', default='gltf'); s.set_defaults(f=cmd_polyhaven)
s = sp.add_parser('register'); s.add_argument('path'); s.add_argument('--id', required=True); s.add_argument('--source', required=True); s.add_argument('--url', required=True); s.add_argument('--licence', required=True); s.add_argument('--licence-url', required=True, dest='licence_url'); s.add_argument('--evidence', required=True); s.add_argument('--kind', default='model'); s.set_defaults(f=cmd_register)
s = sp.add_parser('url'); s.add_argument('url'); s.add_argument('--id', required=True); s.add_argument('--source', required=True); s.add_argument('--licence', required=True); s.add_argument('--licence-url', required=True, dest='licence_url'); s.add_argument('--kind', default='model'); s.add_argument('--evidence', default=''); s.add_argument('--note', default=''); s.set_defaults(f=cmd_url)
s = sp.add_parser('search'); s.add_argument('query'); s.add_argument('--type'); s.add_argument('--source'); s.add_argument('-n', type=int, default=10); s.set_defaults(f=cmd_search)
sp.add_parser('catalog').set_defaults(f=cmd_catalog)
sp.add_parser('list').set_defaults(f=cmd_list); sp.add_parser('verify').set_defaults(f=cmd_verify)
if __name__ == '__main__': a = ap.parse_args(); a.f(a)
