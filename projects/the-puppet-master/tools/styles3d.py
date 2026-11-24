# styles3d.py (v8 M3, 2026-11-24): the ORIGINAL approved hairstyles as 3D hair models. User rule: the FRONT view stays the original
# drawing, pixel for pixel; the 3/4, side and back views are projections of a 3D model built from that same front outline
# (hair3d.from_outline), so all views are one hairstyle.
from hair3d import Hair, from_outline
from pm_draw import hexc, CX
import hair_library as HL

def aren(): return [from_outline(Hair(hexc('#16131d'), t=26, hl=(470, 640, 700)), HL.AREN, fringe_from=478, lock_r=34)]
def noah():                                         # smooth in every view like the front: a soft swept cap, rounded locks on top, one fringe lock over the forehead (no spikes)
    from hair3d import sph
    h = Hair(hexc('#cdd0da'), t=26, hl=(470, 620, 700))
    for az, el, r in [(0, 80, 52), (40, 74, 46), (-40, 74, 44), (90, 66, 42), (-90, 66, 40), (150, 64, 46), (-150, 64, 44), (180, 74, 52)]: h.puff(az, el, r)
    for az, el, L, w, sd in [(8, 84, 78, 50, 6), (38, 78, 92, 54, 10), (70, 68, 80, 48, 14)]:           # the 3 soft peaks of the front drawing, wide and short, tilted back-right like the front
        h.spike(az, el, L, w, 0, sd, 1.0, 10)
    h.spike(150, 66, 70, 46, 0, 8, 1.0, 8)                                                              # one more peak at the back, same softness
    h.strand([sph(-70, 52, 236), sph(-52, 36, 250), sph(-38, 18, 246)], [40, 30, 6], False)      # the long lock on the left of the front drawing
    return [h]
def curly():                                        # curls all over the cap (balls of hair), the face kept free; front view = the original drawing
    h = Hair(hexc('#6b4630'), t=30, hl=(470, 640, 705))
    for el, step, r in [(82, 120, 44), (64, 40, 42), (46, 34, 40), (28, 30, 38), (12, 30, 36)]:
        az = -180
        while az < 180:
            if not (el < 40 and abs(az) < 60): h.puff(az, el, r)
            az += step
    return [h]
def buzz(): return [Hair(hexc('#3a3236'), t=6, hl=(470, 560, 640))]
def mohawk():
    g = Hair(hexc('#4a3a40'), t=5, hl=(476, 560, 640)); fin = Hair(hexc('#c2348a'), t=5, hl=(-9999, -9999, -9999))   # fin: no scalp layer
    # a broad crest (the original front fin is ~150 wide): three rows of spikes along the middle of the head, front to back
    for az, el, L, w in [(0, 38, 90, 30), (0, 54, 120, 34), (0, 70, 140, 36), (0, 86, 150, 36), (180, 72, 140, 34), (180, 56, 120, 32), (180, 40, 95, 28), (180, 24, 70, 24)]:
        for side, k in ((0, 1.0), (14, .8), (-14, .8)):
            fin.spike(az, el, L * k, w * 1.7, 0, side * (1 if az == 0 else -1)) if side == 0 else fin.spike(az + (side if az == 0 else -side), el, L * k, w * 1.5, 0, 0)
    return [g, fin]
def topknot():                                     # C11: tight cap + a bun on the crown (same as the front drawing's top knot)
    h = Hair(hexc('#3a1f28'), t=8, hl=(468, 560, 640)); h.puff(180, 82, 66, lift=20); return [h]
def zero():                                        # C12: cap + bangs + long falls, drawn like the front (outline only, no hatching) + the silver streak at every angle
    from hair3d import sph
    h = Hair(hexc('#262b3a'), t=24, hl=(470, 640, 700))
    for az in range(66, 295, 19):                     # falls grow from high on the head (no shelf at the ears), hug it, and taper
        x0, y0, z0 = sph(az, 44, 238); x1, y1, z1 = sph(az, 6, 250); L = 252 + 10 * ((az // 19) % 2)
        h.strand([(x0, y0, z0), (x1, y1, z1), (x1 * 1.0, -120, z1 * 1.0), (x1 * .94, -L, z1 * .94)], [46, 50, 44, 16], False)
    for az in (-44, -22, 0, 22, 44):
        h.strand([sph(az, 46, 240), sph(az, 26, 252), sph(az * 1.05, 12, 246)], [34, 26, 6], False)
    st = Hair(hexc('#d9dde8'), t=24, hl=(-9999, -9999, -9999))      # the streak: same lock as the front drawing (left of the parting)
    st.strand([sph(-30, 62, 262), sph(-32, 40, 266), sph(-33, 20, 262)], [16, 14, 5], False)
    return [h, st]
def _clean(fn):                                    # the small improvement: no dense strand-hatching lines in the turned views (outline only, like the front)
    def g():
        out = fn()
        for h in out: h.parts = [(pt[0], pt[1], pt[2], False) + tuple(pt[4:]) if pt[0] == 'tube' else pt for pt in h.parts]
        return out
    return g
def director(): return [Hair(hexc('#a8aeb8'), t=7, hl=(436, 540, 630))]   # C13: thin slick cap, high hairline
STYLES = {'C04': buzz, 'C10': curly, 'C13': director}   # C01 Aren, C05 mohawk, C09 Noah, C11 top-knot, C12 Zero: hand-drawn turned views in hair_library, same line style as the front (user 2026-11-24)
