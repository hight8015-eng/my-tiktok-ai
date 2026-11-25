# THE EMPTY FRAME cast (own project; storyboard look: round white heads, simple hats, readable silhouettes).
#   python tools/mk_ef.py <out_dir>   -> C21..C29 -F/Q/S/B.png on green for the engine's sprites.py
# C21 detective (bald, trench coat - the coat is the project.json uniform)   E02 gallery owner / auctioneer (black top hat, red band)
# E03 staff member (flat work cap)   E04 art expert (grey bun)   E05 lady (blonde bun)   E06 lady (brown bun)   E07 gentleman (top hat)
# E08 gentleman (bald)   E09 security guard (navy peaked cap)
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ef_draw import *
from ef_outfits import *
def cr(pts, n=8):
    P_ = pts + pts[:3]; out = []
    for k in range(len(P_) - 3):
        p0, p1, p2, p3 = P_[k:k + 4]
        for i in range(n):
            t = i / n; t2, t3 = t * t, t * t * t
            out.append(tuple(.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3) for c in (0, 1)))
    return out
def skull_cap(d, col, hair_y=474):            # hair hugging the head, one connected piece (hair joins the head, never a floating cap)
    outer = arc(CX, 600, 236, 232, 193, 347, 36); inner = [(CX + 198, 548), (CX + 140, 505), (CX + 62, hair_y + 6), (CX, hair_y), (CX - 62, hair_y + 6), (CX - 140, 505), (CX - 198, 548)]
    poly(d, outer + inner, col)
def back_cap(d, col, lo=760): poly(d, cr([(CX - 238, 560), (CX - 232, 420), (CX - 150, 345), (CX, 320), (CX + 150, 345), (CX + 232, 420), (CX + 238, 560), (CX + 220, lo), (CX, lo + 30), (CX - 220, lo)]), col)
def bald(d, view='F'): pass
def tophat(col, band):
    def f(d, view='F'):
        c, b = hexc(col), hexc(band)
        ell(d, CX, 452, 300, 48, c)                                                           # brim (sits on the head, crosses the skull)
        poly(d, [(CX - 175, 452), (CX - 165, 170), (CX + 165, 170), (CX + 175, 452)], c)        # crown
        poly(d, [(CX - 172, 400), (CX + 172, 400), (CX + 174, 445), (CX - 174, 445)], b)        # band
        ell(d, CX, 170, 165, 26, shade(c, 1.25))
    return f
def flatcap(col):
    def f(d, view='F'):
        c = hexc(col)
        if view != 'B': poly(d, cr([(CX - 200, 520), (CX, 500), (CX + 200, 520), (CX + 170, 560), (CX, 575), (CX - 170, 560)], 5), shade(c, .7))
        poly(d, cr([(CX - 250, 505), (CX - 250, 420), (CX - 180, 345), (CX, 318), (CX + 180, 345), (CX + 250, 420), (CX + 250, 505), (CX, 482)], 5), c)
        line(d, [(CX - 120, 360), (CX + 120, 360)], lw=5 * K, col=shade(c, .6))
    return f
def guardcap(d, view='F'):
    navy, gold, blk = hexc('#1f2c4a'), hexc('#e2b23c'), hexc('#121018')
    if view != 'B': poly(d, cr([(CX - 204, 520), (CX, 503), (CX + 204, 520), (CX + 178, 553), (CX, 576), (CX - 178, 553)], 5), blk)
    poly(d, cr([(CX - 246, 505), (CX - 258, 412), (CX - 196, 326), (CX, 280), (CX + 196, 326), (CX + 258, 412), (CX + 246, 505), (CX, 478)], 5), navy)
    poly(d, cr([(CX - 246, 505), (CX, 478), (CX + 246, 505), (CX + 242, 540), (CX, 514), (CX - 242, 540)], 4), blk)
    if view != 'B': poly(d, [(CX - 34, 352), (CX, 326), (CX + 34, 352), (CX + 28, 410), (CX, 426), (CX - 28, 410)], gold, lw=7 * K)
def bun(col):
    def f(d, view='F'):
        c = hexc(col)
        ell(d, CX, 330 if view != 'B' else 360, 92, 80, c)                                    # the bun on the crown (drawn first: the hair line overlaps it)
        if view == 'B': back_cap(d, c, 740)
        else: skull_cap(d, c, 470)
    return f
def deerstalker(d, view='F'):                       # the detective's hat: checked tweed dome, front + back peaks, ear flaps tied in a bow on the crown
    c, dk, ln = hexc('#a07a4a'), hexc('#6e5232'), hexc('#7a5a36')
    if view != 'B': poly(d, cr([(CX - 190, 500), (CX, 488), (CX + 190, 500), (CX + 160, 548), (CX, 566), (CX - 160, 548)], 5), dk)
    else: poly(d, cr([(CX - 190, 500), (CX, 488), (CX + 190, 500), (CX + 160, 548), (CX, 566), (CX - 160, 548)], 5), dk)
    poly(d, cr([(CX - 248, 505), (CX - 254, 410), (CX - 190, 330), (CX - 90, 294), (CX, 286), (CX + 90, 294), (CX + 190, 330), (CX + 254, 410), (CX + 248, 505), (CX, 482)], 5), c)
    for xx in range(-200, 221, 55): line(d, [(CX + xx, 300 + abs(xx) * .35), (CX + xx * 1.05, 492)], lw=4 * K, col=ln)
    for yy in (340, 395, 450): line(d, [(CX - 230 + (yy - 340) * .1, yy), (CX + 230 - (yy - 340) * .1, yy)], lw=4 * K, col=ln)
    for sg in (-1, 1): poly(d, cr([(CX + sg * 250, 470), (CX + sg * 272, 400), (CX + sg * 236, 360), (CX + sg * 214, 430)], 4), dk)
    ell(d, CX, 286, 30, 22, dk, lw=8 * K); ell(d, CX - 46, 276, 30, 16, dk, lw=8 * K); ell(d, CX + 46, 276, 30, 16, dk, lw=8 * K)
def fascinator(col, feather):                      # a bun + a small tilted pill-box hat with a curled feather (evening guest)
    b = bun(col)
    def f(d, view='F'):
        b(d, view)
        if view == 'B': return
        poly(d, cr([(CX + 70, 330), (CX + 200, 300), (CX + 220, 345), (CX + 90, 375)], 4), hexc('#1a1a22'))
        line(d, [(CX + 150, 320), (CX + 190, 240), (CX + 260, 200), (CX + 300, 215)], lw=14 * K, col=hexc(feather)); line(d, [(CX + 150, 320), (CX + 190, 240), (CX + 260, 200), (CX + 300, 215)], lw=5 * K, col=shade(hexc(feather), .7))
    return f
def bob(col):                                       # chin-length bob: the skull cap flows down both sides to the jaw (joined to the head)
    def f(d, view='F'):
        c = hexc(col)
        if view == 'B': back_cap(d, c, 700); return
        skull_cap(d, c, 465)
        for sg in (-1, 1):
            if view == 'S' and sg > 0: continue
            poly(d, cr([(CX + sg * 236, 540), (CX + sg * 250, 640), (CX + sg * 232, 720), (CX + sg * 190, 728), (CX + sg * 196, 640), (CX + sg * 205, 548)], 5), c)
        poly(d, cr([(CX - 150, 500), (CX - 40, 470), (CX + 60, 520), (CX - 60, 540)], 4), shade(c, 1.15))      # a side-swept fringe
    return f
def tonsure(col):                                   # bald crown, a band of grey hair round the sides and back (attached at the temples)
    def f(d, view='F'):
        c = hexc(col)
        if view == 'B': poly(d, cr([(CX - 236, 520), (CX - 226, 640), (CX, 700), (CX + 226, 640), (CX + 236, 520), (CX + 200, 600), (CX, 640), (CX - 200, 600)], 5), c); return
        for sg in (-1, 1):
            if view == 'S' and sg > 0: continue
            poly(d, cr([(CX + sg * 238, 520), (CX + sg * 250, 600), (CX + sg * 236, 660), (CX + sg * 205, 640), (CX + sg * 214, 560)], 5), c)
    return f
def receding(col):
    def f(d, view='F'):
        c = hexc(col)
        if view == 'B': back_cap(d, c, 690); return
        skull_cap(d, c, 500)
    return f
def curlers(col):                                   # a hair cap with three curlers (a neighbour woken by the scream)
    def f(d, view='F'):
        c = hexc(col); skull_cap(d, c, 470) if view != 'B' else back_cap(d, c, 720)
        for i, x in enumerate((-110, 0, 110)): ell(d, CX + x, 360 + abs(x) * .25, 42, 30, hexc('#e8a0b8'), lw=6 * K)
    return f
def headphones(col):
    def f(d, view='F'):
        c = hexc(col); skull_cap(d, c, 480) if view != 'B' else back_cap(d, c, 720)
        line(d, arc(CX, 600, 262, 258, 200, 340, 24), lw=22 * K, col=hexc('#2a2a30'))
        for sg in (-1, 1):
            if view == 'S' and sg > 0: continue
            ell(d, CX + sg * 258, 600, 46, 64, hexc('#2a2a30')); ell(d, CX + sg * 258, 600, 26, 40, hexc('#c0283a'))
    return f
CH = {'C21': (deerstalker, '#b08a52'), 'C22': (tophat('#16141a', '#8a1e2a'), '#5a3a28'), 'C23': (flatcap('#6a5a48'), '#5a6068'),
      'C24': (bun('#b8b8c0'), '#e8e8ec'), 'C25': (bun('#e9c46a'), '#3a5a9a'), 'C26': (fascinator('#7a4a2a', '#f2e6c8'), '#a8242e'),
      'C27': (tophat('#16141a', '#2a2a30'), '#1a1a20'), 'C28': (bald, '#1a1a20'), 'C29': (guardcap, '#1f2c4a'),
      'C30': (bun('#9a9aa4'), '#2e6a4a'), 'C31': (tophat('#4a3424', '#c8a050'), '#3a2a22'), 'C32': (fascinator('#e9c46a', '#b04a9a'), '#5a2a7a'), 'C33': (bald, '#2a2a34'),
      'C34': (bob('#6a3a22'), '#a8243a'), 'C35': (tonsure('#b8b8bc'), '#16141a'), 'C36': (receding('#c8c8cc'), '#c8a040'), 'C37': (bald, '#6a4a2a'),
      'C38': (curlers('#8a6a4a'), '#7a5a9a'), 'C39': (guardcap, '#1f2c4a'), 'C40': (headphones('#2a1a10'), '#3a5a7a')}
out = sys.argv[1]; ONLY = os.environ.get('ONLY')
for cid, (hat, col) in CH.items():
    if ONLY and cid not in ONLY.split(','): continue
    for v in 'FQSB':
        im = Image.new('RGB', (W, H), GREEN); d = ImageDraw.Draw(im)
        villager(im, d, v, hexc(col)); d = ImageDraw.Draw(im)
        SEED[0] = int(cid[1:]) * 7 + 3; ball(d, flip=(v == 'B')); hat(d, v)
        im.resize((1080, 1920), Image.LANCZOS).save(f'{out}/{cid}-{v}.png')
print('ok', len(CH))
