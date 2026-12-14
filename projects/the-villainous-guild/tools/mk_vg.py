# THE RISE OF THE VILLAINOUS GUILD cast heads (own project; engine 2D sprite style: round ivory ball heads + hair/hoods/hats,
# costumes come from project.json "uniform" (capsule body). 4 views: F (front), Q (3/4, faces screen-left), S (side), B (back).
#   python tools/mk_vg.py <out_dir>   -> C61..C72 -F/Q/S/B.png on green for the engine's tools/sprites.py
# Rules: hair is one connected piece with the head (never a floating cap); hair ends above y 875 so the head/body gap stays;
# light hair colours stay below the ivory key (min channel < 170) so sprites.py / headmask.py still find the face ball.
import sys, os, math, random
from PIL import Image, ImageDraw
K = 3; W, H = 1080 * K, 1920 * K; GREEN = (0, 177, 64); INK = (18, 15, 20); LW = 15 * K; IVORY = (247, 242, 232); EAR = (246, 194, 170)   # v3: the user's own line: pure black, thick
CX = 540; YS = .6
def YM(y): return y if y <= 890 else 890 + (y - 890) * YS
def P(pts): return [(x * K, YM(y) * K) for x, y in pts]
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def shade(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)
def arc(cx, cy, rx, ry, a0, a1, n=40): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def cr(pts, n=8):                                           # closed Catmull-Rom: smooth hand-drawn curves through the points
    P_ = pts + pts[:3]; out = []
    for k in range(len(P_) - 3):
        p0, p1, p2, p3 = P_[k:k + 4]
        for i in range(n):
            t = i / n; t2, t3 = t * t, t * t * t
            out.append(tuple(.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3) for c in (0, 1)))
    return out
def co(pts, n=6):                                           # open Catmull-Rom (a hairline, a rim): no closing segment across the face
    P_ = [pts[0]] + pts + [pts[-1]]; out = []
    for k in range(len(P_) - 3):
        p0, p1, p2, p3 = P_[k:k + 4]
        for i in range(n):
            t = i / n; t2, t3 = t * t, t * t * t
            out.append(tuple(.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3) for c in (0, 1)))
    return out + [pts[-1]]
SKETCH = False; INK2 = (70, 56, 78)   # the user's drawings use ONE thick rough line, no second stroke
def sketch(d, p, lw):                                      # v3 hand-drawn look: a thin second stroke that wanders off the main line
    if not SKETCH or lw < LW * .5 or len(p) < 3: return
    j = [(x + 4 * K * math.sin(i * .37 + x * .002), y - 3 * K * math.cos(i * .29 + y * .002)) for i, (x, y) in enumerate(p)]
    d.line(j, fill=INK2, width=max(2, int(lw * .3)), joint='curve')
def poly(d, pts, fill, lw=LW):
    p = P(pts); d.polygon(p, fill=fill)
    if lw:
        q = p + [p[0], p[1]]
        if lw >= LW * .5: q = [(x + 1.6 * K * math.sin(x * .021 + y * .013), y + 1.6 * K * math.cos(y * .019 - x * .011)) for x, y in q]   # rough brush edge
        d.line(q, fill=INK, width=lw, joint='curve'); sketch(d, p + [p[0]], lw)
def line(d, pts, lw=LW, col=INK):
    p = P(pts); d.line(p, fill=col, width=lw, joint='curve')
    for q in (p[0], p[-1]): d.ellipse([q[0] - lw / 2, q[1] - lw / 2, q[0] + lw / 2, q[1] + lw / 2], fill=col)
def ell(d, cx, cy, rx, ry, fill, lw=LW):
    cy = YM(cy); d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=fill, outline=INK if lw else None, width=lw)
SEED = [0]
def blob(R=205, cx=CX, cy=600, grow=0, off=(0, 0), flip=False):
    rd = random.Random(SEED[0]); p1, p2, p3 = [rd.uniform(0, 6.28) for _ in range(3)]; a2, a3, a5 = rd.uniform(.022, .034), rd.uniform(.016, .026), rd.uniform(.008, .013); sk = rd.uniform(-.05, .05)
    pts = []
    for i in range(120):
        th = 6.2832 * i / 120; c, s_ = math.cos(th), math.sin(th)
        r = (R + grow) * (1 + a2 * math.cos(2 * th + p1) + a3 * math.cos(3 * th + p2) + a5 * math.cos(5 * th + p3) + (.006 * math.cos(29 * th + p2) if grow > 0 else 0))   # rough rim
        x = r * c * .96 * (1 - .06 * max(0, s_)); y = r * s_ * (1.04 if s_ < 0 else 1.03) + R * .02; x += sk * y   # v3: egg head, a little taller than wide (user reference)
        pts.append((cx + (-x if flip else x) + off[0], cy + y + off[1]))
    return pts
def ball(d, flip=False):
    d.polygon(P(blob(grow=15, off=(3, 5), flip=flip)), fill=INK); d.polygon(P(blob(grow=-1, flip=flip)), fill=IVORY); sketch(d, P(blob(grow=22, off=(-4, 2), flip=flip)), LW)
# ---------------- view helpers: Q / S turn the face to screen-left; the back of the head is +x ----------------
VK = {'F': 1, 'Q': .86, 'S': .62, 'B': 1}; DX = {'F': 0, 'Q': -70, 'S': -150, 'B': 0}
def fx(pts, v):                                                                       # face-side features (fringe, forelock)
    lim = CX - 226 if v in 'QS' else -1e9                                              # never past the face edge of the ball (it would close a hole)
    return [(max(lim, CX + (x - CX) * VK[v] + DX[v]), y) for x, y in pts]
def bk(pts, v): return [(CX + (x - CX) * VK[v] - DX[v] * .9, y) for x, y in pts]       # back-side features (tail, bun)
# ---------------- hair pieces ----------------
def bumpy(rx, ry, a0, a1, n=64, k=7, amp=24):                      # v2: hair edge in soft clumps, not a smooth helmet
    return [(CX + (rx + amp * abs(math.sin(math.radians(a0 + (a1 - a0) * i / n) * k / 2)) ** .7) * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             600 + (ry + amp * abs(math.sin(math.radians(a0 + (a1 - a0) * i / n) * k / 2)) ** .7) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def shine(d, col, v):                                               # v2: a lighter band on the crown + 3 strand lines
    hi = shade(col, 1.32) if sum(col) < 600 else shade(col, 1.12); sx = {'F': 0, 'Q': 30, 'S': 70, 'B': 0}[v]
    poly(d, cr([(CX - 150 + sx, 452), (CX - 60 + sx, 418), (CX + 40 + sx, 410), (CX + 70 + sx, 424), (CX - 20 + sx, 436), (CX - 120 + sx, 470)], 5), hi, lw=0)
    for (dx_, dy_, r_) in (((-178, 470, 7), (-150, 440, 5), (-162, 500, 4), (-110, 420, 5)) if v != 'B' else ()): ell(d, CX + dx_ + sx, dy_, r_, r_, (255, 255, 255), lw=0)   # white sparkle dots (not on the back: the face finder would read them as skin)
    for x0, x1 in ():                                                   # no strand lines in the user's style (flat hair + highlight)
        line(d, [(CX + x0 + sx, 420 + abs(x0) * .15), (CX + (x0 + x1) / 2 + sx, 450 + abs(x0) * .2), (CX + x1 + sx, 486 + abs(x1) * .1)], lw=5 * K, col=shade(col, .62))
def cap(d, col, v, hl=470, side=600, ext=26):
    outer = bumpy(219 + ext, 196 + ext, 186, 354)
    if v == 'B':
        poly(d, outer + co([(CX + 236, 640), (CX + 224, 770), (CX + 176, 812), (CX + 150, 840), (CX + 96, 818), (CX + 50, 852), (CX, 826), (CX - 50, 852), (CX - 96, 818), (CX - 150, 840), (CX - 176, 812), (CX - 224, 770), (CX - 236, 640)], 4), col)
        shine(d, col, v); return
    nape = {'F': 0, 'Q': 70, 'S': 160}[v]
    inner = fx([(CX + 196, side - 6), (CX + 178, 540), (CX + 120, hl + 22), (CX, hl), (CX - 120, hl + 22), (CX - 178, 540), (CX - 196, side - 6)], v)
    inner[0] = (max(inner[0][0], CX + 150), side - 6 + nape)                                # the back side reaches the nape when turned
    poly(d, outer + [(CX + 224, side + nape)] + co(inner, 5) + [(CX - 224, side)], col)
    shine(d, col, v)
def fringe(d, col, v, kind):
    if v == 'B' or kind is None: return
    F = {'messy': [(CX - 204, 528), (CX - 170, 552), (CX - 122, 506), (CX - 72, 548), (CX - 20, 504), (CX + 44, 546), (CX + 96, 504), (CX + 150, 540), (CX + 204, 510), (CX + 160, 448), (CX, 434), (CX - 160, 448)],
         'swept': [(CX + 202, 520), (CX + 70, 466), (CX - 110, 492), (CX - 206, 540), (CX - 176, 466), (CX, 430), (CX + 184, 452)],
         'bangs': [(CX - 196, 540), (CX - 120, 524), (CX - 60, 540), (CX, 526), (CX + 60, 540), (CX + 120, 524), (CX + 196, 540), (CX + 190, 466), (CX, 444), (CX - 190, 466)],
         'part': [(CX - 8, 446), (CX - 118, 498), (CX - 202, 612), (CX - 214, 520), (CX - 130, 450), (CX + 8, 446), (CX + 118, 498), (CX + 202, 612), (CX + 214, 520), (CX + 130, 450)]}[kind]
    if kind == 'messy':                                              # v2: 5 rounded locks that overlap, not a row of teeth
        for i, (x, ln, tilt) in enumerate([(-150, 92, -18), (-80, 112, -10), (-6, 100, 4), (70, 112, 12), (146, 88, 20)]):
            pts = [(CX + x - 50, 436 + abs(x) * .12), (CX + x - 34, 470), (CX + x + tilt * .6, 470 + ln), (CX + x + 40, 470), (CX + x + 52, 436 + abs(x) * .12), (CX + x, 422)]
            poly(d, cr(fx(pts, v), 6), col)
        return
    if kind == 'part':
        poly(d, cr(fx(F[:5], v), 5), col); poly(d, cr(fx(F[5:], v), 5), col)
    else: poly(d, cr(fx(F, v), 5), col)
def forelock(d, col, v):
    if v in 'SB': return
    poly(d, cr(fx([(CX - 96, 462), (CX - 72, 470), (CX - 120, 548), (CX - 168, 614), (CX - 176, 572), (CX - 128, 510)], v), 6), col)   # signature forelock beside the eye, not over it
def long_back(d, col, v, lo=838, wide=252):                    # drawn BEFORE the ball (behind the head)
    pts = [(CX - wide + 14, 470), (CX - wide, 700), (CX - wide + 18, lo), (CX, lo + 12), (CX + wide - 18, lo), (CX + wide, 700), (CX + wide - 14, 470), (CX, 380)]
    poly(d, cr(pts if v in 'FB' else bk(pts, v), 6), col)
def ponytail(d, col, ribbon, v, behind):
    if v == 'B':
        if not behind: poly(d, cr([(CX - 40, 470), (CX + 40, 470), (CX + 56, 690), (CX + 20, 832), (CX - 26, 820), (CX - 52, 680)], 6), col); ell(d, CX, 478, 46, 30, ribbon)
        return
    if v == 'F' and not behind: return
    if v != 'F' and behind: return
    tail = [(CX + 150, 470), (CX + 236, 520), (CX + 316, 620), (CX + 330, 760), (CX + 270, 826), (CX + 262, 712), (CX + 214, 600), (CX + 160, 540)]
    poly(d, cr(tail if v == 'F' else bk(tail, v), 6), col); x, y = (bk([(CX + 176, 482)], v)[0] if v != 'F' else (CX + 176, 482)); ell(d, x, y, 34, 28, ribbon)
def bun(d, col, v):
    x, y = (CX, 420) if v == 'B' else (bk([(CX + 40, 398)], v)[0] if v != 'F' else (CX + 40, 398)); ell(d, x, y, 84, 74, col)
    line(d, [(x - 96, y + 44), (x + 70, y - 70)], lw=11 * K, col=hexc('#e2b23c')); line(d, [(x + 70, y - 70), (x + 92, y - 86)], lw=11 * K, col=hexc('#3a2a20'))  # pencil
def crown(d, v, petal=(248, 240, 246), core=(242, 196, 92), pink=(232, 150, 182)):     # v3 Liora's flower crown along the top of the head
    for i, a_ in enumerate(range(196, 346, 16)):
        x = CX + 236 * math.cos(math.radians(a_)); y = 600 + 214 * math.sin(math.radians(a_)) + 6
        ell(d, x, y, 24, 22, pink if i % 3 == 1 else petal, lw=6 * K); ell(d, x, y, 9, 9, core, lw=0)
def ear(d, x, y, flip=1, front=False):                              # v3 the user's ear: an outlined lobe with an inner C curve
    poly(d, cr([(x, y - 56), (x + flip * 34, y - 44), (x + flip * 44, y), (x + flip * 30, y + 48), (x, y + 54), (x - flip * 10, y)], 6), EAR)
    line(d, [(x + flip * 6, y - 26), (x + flip * 24, y - 14), (x + flip * 22, y + 14), (x + flip * 8, y + 22)], lw=9 * K)
def ears(d, v, front):
    if v == 'S':
        if front: ear(d, CX + 40, 640, 1)
        return
    if front: return
    if v in 'FB': ear(d, CX - 200, 640, -1); ear(d, CX + 200, 640, 1)
    else: ear(d, CX + 186, 640, 1)
def goggles(d, v):
    if v == 'B': ell(d, CX, 470, 210, 24, hexc('#5a3a24'), lw=8 * K); return
    pts = fx([(CX - 90, 452), (CX + 90, 452)], v); line(d, [(CX - 214, 470), (CX + 214, 470)], lw=22 * K, col=hexc('#5a3a24'))
    for x, y in pts: ell(d, x, y, 56, 46, hexc('#c97a2a')); ell(d, x, y, 38, 30, hexc('#9fd8e8'), lw=6 * K)
def braid(d, col, pin, v):
    if v == 'S': return
    base = [(CX - 206, 606 + i * 54) for i in range(5)] if v != 'B' else [(CX - 120, 630 + i * 50) for i in range(5)]
    pts = fx(base, v) if v == 'Q' else base
    for i, (x, y) in enumerate(pts): ell(d, x - 4 * i, y, 34 - 2 * i, 36, col)
    if v != 'B':
        px, py = fx([(CX - 186, 516)], v)[0]; ell(d, px, py, 34, 34, pin); ell(d, px - 6, py - 4, 16, 14, shade(pin, 1.25), lw=5 * K)
def hood_back(d, col, v, lo=822):                               # BEFORE the ball
    pts = [(CX - 268, 560), (CX - 252, 400), (CX, 326), (CX + 252, 400), (CX + 268, 560), (CX + 252, lo), (CX - 252, lo)]
    poly(d, cr(pts if v in 'FB' else bk(pts, v), 6), col)
def hood_front(d, col, v, ears=None):
    if v == 'B':
        poly(d, arc(CX, 600, 262, 250, 180, 360, 40) + co([(CX + 256, 700), (CX + 200, 800), (CX, 822), (CX - 200, 800), (CX - 256, 700)], 5), col)
    else:
        rim = arc(CX, 610, 250, 238, 196, 344, 32) + co(fx(arc(CX, 600, 212, 176, 338, 202, 10), v), 3)
        poly(d, rim, col)
        if v != 'F': poly(d, cr(bk([(CX + 200, 470), (CX + 262, 560), (CX + 250, 790), (CX + 180, 750), (CX + 196, 600)], v), 5), col)
    if ears:
        for sx in (-1, 1):
            x = CX + sx * 168 if v in 'FB' else bk([(CX + sx * 150, 0)], v)[0][0]
            ell(d, x, 372, 60, 56, col); ell(d, x, 378, 34, 32, hexc(ears), lw=6 * K)
def scarf_mask(d, col, v):
    if v == 'B': return
    poly(d, cr(fx([(CX - 210, 736), (CX + 210, 736), (CX + 196, 800), (CX, 836), (CX - 196, 800)], v), 5), col)   # scarf over the mouth only: the eyes stay readable
def wizard_hat(d, col, band, v):
    if v == 'B': tip = [(CX - 20, 90), (CX - 150, 140)]
    else: tip = bk([(CX + 40, 90), (CX + 176, 150)], v) if v != 'F' else [(CX + 40, 90), (CX + 176, 150)]
    poly(d, cr([(CX - 160, 452), tip[0], tip[1], (tip[0][0] + 30, 160), (CX + 160, 452)], 6), col)
    poly(d, [(CX - 168, 400), (CX + 168, 400), (CX + 172, 446), (CX - 172, 446)], hexc(band))
    ell(d, CX, 456, 318, 56, shade(col, .85))
    for sx, sy in ((-60, 300), (40, 220), (90, 350)):
        x, y = CX + sx, sy; poly(d, [(x, y - 22), (x + 8, y - 6), (x + 24, y - 4), (x + 12, y + 8), (x + 16, y + 26), (x, y + 16), (x - 16, y + 26), (x - 12, y + 8), (x - 24, y - 4), (x - 8, y - 6)], hexc('#f2d25a'), lw=5 * K)
# ---------------- bodies (only the shape and colour matter: the engine redraws the costume from "uniform") ----------------
def body(d, col, v, wt=200, wb=226):
    k = {'F': 1, 'B': 1, 'Q': .93, 'S': .74}[v]; BY0, BY1 = 890, 1630; r = 70
    pts = arc(CX - wt * k + r, BY0 + r, r, r, 180, 270, 10) + arc(CX + wt * k - r, BY0 + r, r, r, 270, 360, 10) + arc(CX + wb * k - r, BY1 - r, r, r, 0, 90, 10) + arc(CX - wb * k + r, BY1 - r, r, r, 90, 180, 10)
    poly(d, pts, col)
# ---------------- the cast ----------------
def C(hair, **o): return dict(hair=hair, **o)
CAST = {
    'C61': C('#2a2430', fr='messy', lock=True, body='#1a1a22'),                       # Ren (Black Banner look)
    'C62': C('#2a2430', fr='messy', lock=True, body='#8a6440'),                       # Ren (S1 innocent look)
    'C63': C('#a99ac8', fr='part', back='long', braid='#a99ac8', pin='#d8557a', crown=True, body='#1f5a63'),   # Liora (lavender, flower crown)
    'C64': C('#2c3a52', fr='swept', side=560, body='#34507a'),                        # Kaine
    'C65': C('#b0502a', fr='messy', bun=True, goggles=True, body='#c9932e'),          # Mira
    'C66': C('#4a3526', fr='messy', hood='#3e4f2e', scarf='#7a6a44', body='#3e4f2e'), # Rook
    'C67': C('#e2bf62', fr='part', back='long', body='#f4f0e6'),                      # Elen
    'C68': C('#3a2a3a', fr='messy', hood='#3a3040', ears='#b8a0b0', body='#3a3040'),  # Venn
    'C69': C('#4fa9dc', fr='bangs', tail='#4fa9dc', ribbon='#f4f6fa', body='#f4f6fa'),# Lyra
    'C70': C('#4a3424', hl=452, side=540, ext=12, body='#8a5a2a'),                    # Darius (buzz cut)
    'C71': C('#8a5a2a', fr='swept', side=570, body='#7a1f2e'),                        # Sylas
    'C72': C('#5a3a8a', fr='bangs', back='bob', hat='#4b2d7a', band='#d9c25a', body='#4b2d7a'),   # Nia
}
def draw(cid, spec, v):
    im = Image.new('RGB', (W, H), GREEN); d = ImageDraw.Draw(im); col = hexc(spec['hair'])
    body(d, hexc(spec['body']), v)
    if spec.get('back') == 'long': long_back(d, col, v)
    if spec.get('back') == 'bob': long_back(d, col, v, lo=760, wide=240)
    if spec.get('hood'): hood_back(d, hexc(spec['hood']), v)
    if spec.get('tail'): ponytail(d, col, hexc(spec['ribbon']), v, behind=True)
    # ears removed (user 2026-11-28: 'เอาหูออก')
    SEED[0] = int(cid[1:]) * 7 + 3; ball(d, flip=(v == 'B'))

    if spec.get('hood'):
        if v != 'B': fringe(d, col, v, 'messy')
        hood_front(d, hexc(spec['hood']), v, spec.get('ears'))
        if spec.get('scarf'): scarf_mask(d, hexc(spec['scarf']), v)
    else:
        cap(d, col, v, hl=spec.get('hl', 470), side=spec.get('side', 600), ext=spec.get('ext', 26))
        fringe(d, col, v, spec.get('fr'))
        if spec.get('lock'): forelock(d, col, v)
        if spec.get('back') in ('long', 'bob') and v == 'B': long_back(d, col, v, lo=838 if spec['back'] == 'long' else 760)
        if spec.get('tail'): ponytail(d, col, hexc(spec['ribbon']), v, behind=False)
        if spec.get('bun'): bun(d, col, v)
        if spec.get('goggles'): goggles(d, v)
        if spec.get('braid'): braid(d, col, hexc(spec['pin']), v)
        if spec.get('crown'): crown(d, v)
        if spec.get('hat'): wizard_hat(d, hexc(spec['hat']), spec['band'], v)
    # gaps of background trapped between hair pieces (turned views) are filled with the hair colour: no holes in the silhouette
    import numpy as np; from scipy import ndimage as nd
    A = np.asarray(im).copy(); top = int(880 * K); g = np.array(GREEN)
    bg = (np.abs(A[:top].astype(int) - g).sum(2) < 60); holes = nd.binary_fill_holes(~bg) & bg
    if holes.any(): A[:top][holes] = col; im = Image.fromarray(A)
    return im.resize((1080, 1920), Image.LANCZOS)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
    for cid, spec in CAST.items():
        if only and cid not in only: continue
        for v in 'FQSB': draw(cid, spec, v).save(f'{out}/{cid}-{v}.png')
    print('ok', len(CAST))
