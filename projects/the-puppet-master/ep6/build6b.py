# builds ep6/block6b.js: header (loads the 4 Blender sets, sword hold, slash FX) + the plaza shots (transformed from block6.js) + custom shots; then assemble6.py makes shots.js
import re
NL = chr(10)
src = open('block6.js', encoding='utf-8').read()
a = src.index("// ======================================================================== shots")
head_old = src[:a]; shots = src[a:]
head_old = re.sub(r"function swordAt\(C, a, len\) \{[^" + NL + r"]*" + NL, "", head_old).replace("scene.add(SGL);", "SWORD.add(SGL);")
parts = re.split(r"(?m)^(?=(?://[^" + NL + r"]*" + NL + r")?S\('X\d+')", shots)
byid = {}
for p in parts:
    m = re.search(r"S\('(X\d+)'", p)
    if m: byid[m.group(1)] = p.rstrip() + NL
PLAZA = [f'X{n:02d}' for n in (6, 8, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 25, 26, 27, 29, 30)]
def conv(p):
    p = re.sub(r"\bS\('(X\d+)', ([\d.]+), '(\w+)', STREET, \(lt, t\) => \{ p6reset\(\); streetLight\(lt\);", r"PS('\1', \2, '\3', 'plaza', (lt, t) => {", p)
    p = p.replace('STREET', 'PLZ').replace(', .18, ', ', 0, ').replace('[0, .18, AZ1]', '[0, 0, AZ1]')
    return p
body = ''.join(conv(byid[i]) for i in PLAZA)
header = open('header6b.js', encoding='utf-8').read() + NL + open('header6c.js', encoding='utf-8').read() + NL + open('header6d.js', encoding='utf-8').read(); custom = open('custom6b.js', encoding='utf-8').read(); custom = custom.replace('SHOTS.sort((a, b) => a.t0 - b.t0);', '') + NL + open('custom6c.js', encoding='utf-8').read()
head_new = head_old.replace('const ZZ = -14.2, AZ0 = -8.0, AZ1 = -11.3;', 'const ZZ = -3.2, AZ0 = 8.4, AZ1 = 2.6;').replace(', .18, ', ', 0, ')
open('block6b.js', 'w', encoding='utf-8').write(head_new + header + NL + "// ======================================================================== shots (plaza)" + NL + body + NL + custom)
print('plaza shots', len(PLAZA))
