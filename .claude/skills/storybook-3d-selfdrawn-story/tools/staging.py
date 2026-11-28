# python tools/staging.py <project.json | episode dir> [--level simple|standard|epic] [--shots STORYBOARD.md]
# v9.6 (2026-11-28, after Ricks Clips V1.3 tools/staging.py): THE STAGING BUDGET + THE ROUND CAP, for our scripts.
# Every script line (project.json "lines", or every "- " / "N." line of a storyboard file) gets a difficulty score from what it asks the
# picture to do (water, crowds, weather, fire, fights, vehicles, flying, magic, many named characters, night). The project's staging level
# ("staging" in project.json, asked ONCE at the start) gives the budget per line: simple 3, standard 6, epic 10 (the kit's numbers).
# A line over budget is simplified BEFORE it is built, the story stays: show the aftermath, move the hard thing off screen, cut to a
# reaction, split it over two lines, or a close shot instead of a wide one.
# ROUND CAP (rule): when the same check fails twice on one stretch, simplify that shot instead of a third fix round.
import json, re, sys
from pathlib import Path
BUDGET = {'simple': 3, 'standard': 6, 'epic': 10}
COST = [  # (weight, label, regex Thai + English)
    (3, 'water', r'ทะเล|มหาสมุทร|แม่น้ำ|น้ำท่วม|คลื่น|ว่ายน้ำ|จมน้ำ|ทะเลสาบ|\b(sea|ocean|river|flood|waves?|swim\w*|lake|harbou?r)\b'),
    (3, 'crowd', r'ฝูงชน|ผู้คนนับ|คนนับร้อย|คนนับพัน|กองทัพ|ทหารนับ|ฝูง|ทั้งเมือง|\b(crowd|army|armies|hundreds|thousands|mob|soldiers)\b'),
    (2, 'ships', r'เรือ|\b(ship|ships|boat|fleet)\b'),
    (2, 'weather', r'พายุ|ฝน|หิมะ|ฟ้าผ่า|ลมแรง|พายุทราย|\b(storm|rain|snow|lightning|blizzard|tornado)\b'),
    (2, 'fire', r'ไฟไหม้|ระเบิด|เปลวไฟ|ลุกเป็นไฟ|\b(fire|explod\w*|explosion|blaze|burning)\b'),
    (2, 'fight', r'ต่อสู้|ปะทะ|ฟัน|ต่อย|เตะ|สงคราม|ศึก|\b(fight|battle|war|clash|duel|punch|slash)\b'),
    (2, 'vehicle', r'รถม้า|ขี่ม้า|รถไฟ|รถ|เกวียน|\b(car|cart|carriage|train|horse|ride|riding)\b'),
    (2, 'flying', r'บิน|ลอยฟ้า|กระโดดจาก|ตกจาก|\b(fly|flying|flight|falls? from|leap)\b'),
    (1, 'magic', r'เวท|พลัง|แสงสว่าง|มิติ|อักขระ|\b(magic|spell|power|portal|glow)\b'),
    (1, 'night', r'กลางคืน|มืด|ยามค่ำ|\b(night|dark)\b'),
    (1, 'chase', r'ไล่ล่า|วิ่งหนี|หลบหนี|\b(chase|flee|escape|run(s|ning)? away)\b'),
]
def load(arg, shots):
    p = Path(arg); pj = p / 'project.json' if p.is_dir() else p
    P = json.loads(pj.read_text(encoding='utf-8')) if pj.exists() else {}
    lines = [l.replace('|', '') for l in P.get('lines', [])]
    if shots:
        for l in Path(shots).read_text(encoding='utf-8').splitlines():
            m = re.match(r'\s*(?:[-*]|\d+[.)])\s+(.*)', l)
            if m: lines.append(m.group(1))
    names = [c['id'] for c in P.get('cast', [])] + [c.get('name', '') for c in P.get('cast', []) if c.get('name')]
    return P, lines, [n for n in names if n]
def score(line, names):
    hits = [(w, lab) for w, lab, rx in COST if re.search(rx, line, re.I)]
    who = [n for n in names if re.search(re.escape(n), line, re.I)]
    s = sum(w for w, _ in hits) + max(0, len(who) - 3)          # more than three named people in one line costs one each
    return s, [lab for _, lab in hits] + ([f'{len(who)} people'] if len(who) > 3 else [])
if __name__ == '__main__':
    A = sys.argv[1:]; get = lambda k, d=None: A[A.index(k) + 1] if k in A else d
    P, lines, names = load(A[0], get('--shots'))
    lvl = (get('--level') or P.get('staging') or 'standard').lower(); bud = BUDGET.get(lvl, 6); over = 0
    print(f'staging level {lvl} (budget {bud} per line), {len(lines)} lines')
    for i, l in enumerate(lines, 1):
        s, why = score(l, names)
        if s > bud or (s and '--all' in A):
            over += s > bud
            print(f"{'OVER' if s > bud else '    '} {i:3d}  {s:2d}  {', '.join(why):40s} {l[:60]}")
    print(f'\n{over} line(s) over budget' + (': simplify them before building (aftermath, off screen, a reaction, split, a closer shot)' if over else ''))
    sys.exit(1 if over else 0)
