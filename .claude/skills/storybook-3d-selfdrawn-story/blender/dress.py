# dress.py (v8.4, M5): place library props into a set recipe (pure Python, no Blender needed; the recipe is baked later by build_set.py).
#   from dress import Dresser
#   d = Dresser(recipe, seed=7); d.place('models/polyhaven/metal_office_desk/1k/metal_office_desk_1k.gltf', (0, 0, -5.4), ry=0, height=None)
#   d.scatter([(file, height), ...], rect=(x0, z0, x1, z1), n=8, keep_clear=[(x0, z0, x1, z1)])      # random, no overlap, never inside a keep-clear lane
#   d.row(file, (x0, y, z0), (x1, y, z1), n, ry=0)                                                   # evenly spaced
# Footprints come from projects/asset_library/index.json (blender/asset_prep.py). Rule from BLENDER_SET_STUDY section 5: something every ~1 m, walkable lanes stay free.
import json, math, os, random
LIB = os.environ.get('ASSET_LIB', 'E:/Claude Animate/projects/asset_library')
_IX = None
def index():
    global _IX
    if _IX is None: _IX = json.load(open(os.path.join(LIB, 'index.json'), encoding='utf-8'))
    return _IX

def _overlap(a, b, gap=0.0):
    return not (a[2] + gap <= b[0] or b[2] + gap <= a[0] or a[3] + gap <= b[1] or b[3] + gap <= a[1])

class Dresser:
    def __init__(self, recipe, seed=1):
        self.r = recipe; self.rng = random.Random(seed); self.feet = []; self.n = 0; recipe.setdefault('objects', [])

    def size(self, file, height=None):
        w, h, dp = index()[file]['size']; k = (height / h) if height else 1.0
        return w * k, h * k, dp * k

    def foot(self, file, pos, ry, height=None):
        w, _, dp = self.size(file, height); c, s = abs(math.cos(math.radians(ry))), abs(math.sin(math.radians(ry)))
        hw, hd = (w * c + dp * s) / 2, (w * s + dp * c) / 2
        return (pos[0] - hw, pos[2] - hd, pos[0] + hw, pos[2] + hd)

    def place(self, file, pos, ry=0, height=None, name=None, collide=True, foot=True, **kw):
        pos = list(pos) + [0] * (3 - len(pos)) if len(pos) < 3 else list(pos)
        self.n += 1; name = name or f"{os.path.basename(file).split('_1k')[0]}_{self.n}"
        o = {'kind': 'asset', 'name': name, 'file': file, 'pos': pos, 'rot': [0, ry, 0]}
        if height: o['height'] = height
        if collide: o['collide'] = True
        o.update(kw); self.r['objects'].append(o)
        if foot: self.feet.append(self.foot(file, pos, ry, height))
        return o

    def free(self, fp, keep_clear=(), gap=0.12):
        return not any(_overlap(fp, k) for k in keep_clear) and not any(_overlap(fp, f, gap) for f in self.feet)

    def scatter(self, items, rect, n, keep_clear=(), gap=0.12, tries=60, ry=(0, 360), y=0.0, collide=True, **kw):
        """items: [(file, height_or_None)]; rect = (x0, z0, x1, z1). Returns how many were placed."""
        ok = 0
        for _ in range(n):
            for _t in range(tries):
                file, hgt = self.rng.choice(items); r = self.rng.uniform(*ry)
                x = self.rng.uniform(rect[0], rect[2]); z = self.rng.uniform(rect[1], rect[3]); fp = self.foot(file, (x, y, z), r, hgt)
                if fp[0] < rect[0] or fp[2] > rect[2] or fp[1] < rect[1] or fp[3] > rect[3]: continue
                if self.free(fp, keep_clear, gap): self.place(file, (x, y, z), r, hgt, collide=collide, **kw); ok += 1; break
        return ok

    def row(self, file, p0, p1, n, ry=0, height=None, jitter=0.0, **kw):
        for i in range(n):
            t = i / max(1, n - 1); p = [p0[k] + (p1[k] - p0[k]) * t for k in range(3)]
            p[0] += self.rng.uniform(-jitter, jitter); p[2] += self.rng.uniform(-jitter, jitter)
            self.place(file, p, ry + self.rng.uniform(-jitter * 30, jitter * 30), height, **kw)

def screen_wall(recipe, rng, x0, y0, z, cols, rows, w=0.9, h=0.52, gap=0.08, ry=0, axis='x', hero=None, group='screens_emit', k=1.0):
    """A wall of CCTV monitors = emissive boxes (one baked group) in front of a dark bezel panel. axis 'x': the wall runs along x at depth z (faces +z);
    axis 'z': runs along z at x (faces -x if ry=90). hero = (col, row, '#hex') makes one screen the warm hero screen."""
    pal = [('#2a5f8a', .5), ('#38e8ff', .5), ('#4cff9a', .5), ('#d8e6f0', .55), ('#0b1218', .03), ('#2a5f8a', .4), ('#ff3344', .7), ('#5a7a9a', .45)]   # emission <= ~1: the bake stores it in an 8-bit texture, more than 1 only clips to white
    wts = [5, 3, 3, 3, 3, 4, 0.4, 3]; W = cols * (w + gap) + gap; Hh = rows * (h + gap) + gap
    sgn = 1 if ry == 0 else -1
    if axis == 'x':
        recipe['objects'].append({'kind': 'box', 'name': f'{group}_bezel', 'size': [W, Hh, .06], 'pos': [x0 + W / 2 - gap, y0 + Hh / 2 - gap, z - .04], 'color': '#10141a', 'rough': .6, 'group': 'bezels'})
    n = 0
    for r_ in range(rows):
        for c in range(cols):
            col, em = rng.choices(pal, wts)[0]
            if hero and (c, r_) == (hero[0], hero[1]): col, em = hero[2], .95
            em *= k; px = x0 + gap + c * (w + gap) + w / 2; py = y0 + gap + r_ * (h + gap) + h / 2
            if axis == 'x': recipe['objects'].append({'kind': 'box', 'name': f'scr{n}', 'size': [w, h, .03], 'pos': [px, py, z], 'color': col, 'emit': em, 'albedo': '#0a0e14', 'group': group, 'nobevel': True})
            else:           recipe['objects'].append({'kind': 'box', 'name': f'scr{n}', 'size': [.03, h, w], 'pos': [z, py, x0 + gap + c * (w + gap) + w / 2], 'color': col, 'emit': em, 'albedo': '#0a0e14', 'group': group, 'nobevel': True})
            n += 1
    return n
