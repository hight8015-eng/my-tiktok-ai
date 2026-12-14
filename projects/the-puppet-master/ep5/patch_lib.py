# shared helpers for patching block5.js: cam(shot_id, new_camK_call) replaces the first camK(...) call of that shot; rep(a, b) = exact replace once
p = 'block5.js'; s = open(p, encoding='utf-8').read()
def cam(sid, new):
    global s
    i = s.index(f"'{sid}',"); j = s.index("camK(", i); depth = 0; m = j
    while True:
        ch = s[m]
        if ch == '(': depth += 1
        elif ch == ')':
            depth -= 1
            if depth == 0: break
        m += 1
    s = s[:j] + new + s[m + 1:]
def rep(a, b):
    global s
    assert a in s, 'missing: ' + a[:90]
    s = s.replace(a, b, 1)
def done():
    open(p, 'w', encoding='utf-8').write(s); print('patched')
