# builds ep6/block6b.js: header (loads the 4 Blender sets) + the plaza shots (transformed from block6.js) + custom shrine / scrapyard / skyline shots; then assemble6.py makes shots.js
import re
src = open('block6.js', encoding='utf-8').read()
a = src.index("// ======================================================================== shots")
head_old = src[:a]; shots = src[a:]
parts = re.split(r"(?m)^(?=(?://[^\n]*\n)?S\('X\d+')", shots)
byid = {}
for p in parts:
    m = re.search(r"S\('(X\d+)'", p)
    if m: byid[m.group(1)] = p.rstrip() + "\n"
PLAZA = [f'X{n:02d}' for n in (6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27, 29, 30)]
def conv(p):
    p = re.sub(r"\bS\('(X\d+)', ([\d.]+), '(\w+)', STREET, \(lt, t\) => \{ p6reset\(\); streetLight\(lt\);", r"PS('\1', \2, '\3', 'plaza', (lt, t) => {", p)
    p = p.replace('STREET', 'PLZ').replace(', .18, ', ', 0, ').replace('[0, .18, AZ1]', '[0, 0, AZ1]')
    p = p.replace('V(0, .22,', 'V(0, .04,')
    for x, y in [('pos: [-1.0, 1.1, -7.7], look: [0, .2, -11.4]', 'pos: [-1.0, 1.1, AZ1 + 4.9], look: [0, .2, AZ1 - .8]'), ('pos: [-.7, .9, -8.3], look: [0, .2, -11.8]', 'pos: [-.7, .9, AZ1 + 4.3], look: [0, .2, AZ1 - 1.2]'),
                 ('V(0, .04, -11.3 - L / 2 + 1)', 'V(0, .04, AZ1 - L / 2 + 1)'), ('V(0, .3, -9.6)', 'V(0, .3, AZ1 + 1.6)'), ('p: [0, 0, AZ1 + 2.1]', 'p: [0, 0, AZ1 + 2.6]')]:
        p = p.replace(x, y)
    p = re.sub(r"split\(BLD, PLZ, \[0, 0, ZZ - 8\], ([^,]+), 1\.7, \.6\)", r"bldSplit(\1)", p)
    return p
body = ''.join(conv(byid[i]) for i in PLAZA)
header = open('header6b.js', encoding='utf-8').read(); custom = open('custom6b.js', encoding='utf-8').read()
head_new = head_old.replace('const ZZ = -14.2, AZ0 = -8.0, AZ1 = -11.3;', 'const ZZ = -3.2, AZ0 = 8.4, AZ1 = 2.6;').replace(', .18, ', ', 0, ')
open('block6b.js', 'w', encoding='utf-8').write(head_new + header + "\n// ======================================================================== shots (plaza)\n" + body + "\n" + custom)
print('plaza shots', len(PLAZA))
