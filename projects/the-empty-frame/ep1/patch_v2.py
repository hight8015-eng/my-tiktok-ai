# block1 v2: street exterior opening, canvas signs (readable lot cards / banners / posters), dust motes, guest spacing for the new hall dressing
p = 'block1.js'; s = open(p, encoding='utf-8').read()
def R(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:80]); s = s.replace(a, b)
R("['records', 'sets/ef_records.glb', [3000, 0, 1600]]]", "['records', 'sets/ef_records.glb', [3000, 0, 1600]], ['street', 'sets/ef_street.glb', [3000, 0, 2000]]]")
R("REC = SETS.records.root;", "REC = SETS.records.root, STR = SETS.street.root;")
R("  records: { dir:", "  street: { dir: [-.4, .7, .6], cel: .56, base: 1.0, key: ['#ffd09a', .4], keySide: -1, fill: ['#3a4a8a', .26], top: ['#b8c8ff', .12], rim: ['#ffb060', .5], rimDir: [1, .3], rim2: ['#7a9aff', .4], shadow: .18, rimW: .007 },\n  records: { dir:")
R("  else { nightCity({ hemiI: 1.5,", "  else if (key === 'street') { nightCity({ hemiI: 1.7, sunI: .25, fog: '#141a34', fogN: 25, fogF: 90, stars: .8, moon: .9, glowAmt: .35 }); neonPt(0, W(0, 3.3, -8.4), '#ffd9a0', 7, 10); neonPt(1, W(-5, 3.9, -6.5), '#ffc070', 5, 9); neonPt(2, W(5, 3.9, 1), '#ffc070', 5, 9); }\n  else { nightCity({ hemiI: 1.5,")
# readable signs + dust motes (after the painting textures exist)
R("const PT = makePainting(HALL);", """const sign = (parent, w, h, p, r, draw, px = 512) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cnv(px, Math.round(px * h / w), draw), transparent: true }), { p, r, parent, cast: false }); m.userData.noInk = true; return m; };
const plate = (bg, fg, edge, lines) => (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = edge; x.lineWidth = H * .06; x.strokeRect(H * .05, H * .05, W - H * .1, H - H * .1); x.fillStyle = fg; x.textAlign = 'center';
  lines.forEach(([txt, sz, y]) => { x.font = `bold ${Math.round(H * sz)}px Tahoma`; x.fillText(txt, W / 2, H * y); }); };
sign(STR, 7.2, .62, [0, 6.6, -9.68], [0, 0, 0], plate('#1a1410', '#ffd86a', '#d9a93a', [['MAISON LUMIERE  GALLERY', .5, .68]]), 1024);
sign(STR, 3.4, .95, [0, 4.75, -9.68], [0, 0, 0], plate('#8a1e2a', '#fff2d0', '#e2b23c', [['GRAND AUCTION', .36, .45], ['TONIGHT  ·  LOT 47', .22, .8]]), 768);
sign(STR, .8, 1.2, [-8.12, 1.9, 2.8], [0, 90, 0], plate('#efe2c0', '#5a1a20', '#8a1e2a', [['ART', .16, .22], ['AUCTION', .12, .38], ['LOT 47', .1, .62], ['8 PM', .1, .82]]), 384);
sign(STR, .72, 1.0, [8.12, 1.8, 3.2], [0, -90, 0], plate('#d8c0a0', '#1a2a4a', '#2a4a6a', [['GALLERY', .13, .28], ['OPEN', .13, .48], ['NIGHT', .13, .68]]), 384);
sign(HALL, 6.4, .5, [0, 6.6, -7.58], [0, 0, 0], plate('#8a1e2a', '#ffe08a', '#e2b23c', [['GRAND AUCTION  ·  MAISON LUMIERE', .5, .68]]), 1024);
for (const [x, z, n] of [[-7.4, -1.4, 'LOT 12'], [7.4, -1.4, 'LOT 23'], [-7.4, 6.4, 'LOT 31'], [7.4, 6.4, 'LOT 38']]) sign(HALL, .42, .14, [x, .82, z + .06], [0, 0, 0], plate('#f4efe2', '#1a1410', '#c8a050', [[n, .6, .74]]), 256);
sign(STO, 2.6, .42, [0, 2.95, -4.97], [0, 0, 0], plate('#2a2a2e', '#f2e6c8', '#c8a050', [['STORAGE  ·  STAFF ONLY', .5, .7]]), 768);
sign(LAB, .9, .26, [1.5, 1.86, -2.83], [0, 0, 0], plate('#f4efe2', '#3a2a5a', '#7a5aa0', [['ARCHIVE PHOTO 1962', .4, .66]]), 512);
const MOTES = {}; for (const [k, R0, b, col, n] of [['hall', HALL, [-7, .3, -6, 7, 5.5, 6], '#ffe0a0', 420], ['storage', STO, [-4, .2, -4, 4, 3.6, 4], '#ffd9a0', 300], ['lab', LAB, [-3, .3, -3, 3, 3.2, 3], '#c8a8ff', 220], ['records', REC, [-3, .3, -3, 3, 3.2, 3], '#ffe0b0', 180], ['street', STR, [-6, .3, -9, 6, 6, 8], '#fff0c8', 160]]) {
  const g = new THREE.BufferGeometry(), seed = [], pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) seed.push([Math.random(), Math.random(), Math.random(), Math.random() * 6.28]);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: k === 'street' ? .05 : .03, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  m.userData.noInk = true; m.frustumCulled = false; R0.add(m);
  MOTES[k] = (t) => { for (let i = 0; i < n; i++) { const [a, c, e, ph] = seed[i]; pos[i * 3] = b[0] + (b[3] - b[0]) * a + .25 * Math.sin(t * .3 + ph); pos[i * 3 + 1] = b[1] + (b[4] - b[1]) * ((c + t * .012) % 1); pos[i * 3 + 2] = b[2] + (b[5] - b[2]) * e + .25 * Math.cos(t * .25 + ph); } g.attributes.position.needsUpdate = true; }; }
const PT = makePainting(HALL);""")
R("fn(lt, t); setLight(key); }, { push: 0", "fn(lt, t); setLight(key); MOTES[key]?.(t); }, { push: 0")
# guests clear of the new aisle ropes and door plants
R("lady3: [-1.9, 0, -1.2, 10]", "lady3: [-2.4, 0, -1.3, 10]"); R("gent3: [1.7, 0, -.9, -15]", "gent3: [2.3, 0, -1.0, -15]")
R("p: [8.0, 0, 3.4], ry: -90", "p: [7.6, 0, 2.8], ry: -90")
# 0-1 open OUTSIDE: crane down the lit facade on auction night, guests arriving on the red carpet; 3 = the grand interior reveal
i0 = s.index("PS('A00'"); i2 = s.index("PS('A02'")
street = """const arrive = (t) => { put(CHARS.lady1, STR, { ry: 180, ex: 'happy', ...detW(t, L(0) - .4, [-.45, 4.2], [-.45, -7.6], 9.5, 'lady1') }); put(CHARS.gent1, STR, { ry: 180, ex: 'calm', ...detW(t, L(0), [.45, 5.0], [.45, -7.0], 9.5, 'gent1') });
  put(CHARS.lady2, STR, live(t, 12, { p: [-2.4, 0, -5.4], ry: 60, ex: 'happy', ...MO(CHARS.lady2, 'Idle_Talking_Loop', t, { loop: true }) }, .7)); put(CHARS.gent2, STR, live(t, 13, { p: [-3.3, 0, -4.9], ry: 110, ex: 'calm' }, .7));
  put(CHARS.lady4, STR, live(t, 14, { p: [2.6, 0, -5.0], ry: -60, ex: 'calm', ...MO(CHARS.lady4, 'Idle_Loop', t, { loop: true }) }, .7)); put(GRD(), STR, live(t, 20, { p: [1.9, 0, -8.3], ry: 200, ex: 'calm' }, .7)); };
PS('A00', L(0), 'dis', 'street', (lt, t) => { MIND = 0; arrive(t);
  camK(STR, [{ at: 0, pos: [0, 8.8, 13], look: [0, 5.2, -10], fov: 50 }, { at: .05, glide: 90, pos: [1.2, 2.6, 7.2], look: [0, 2.8, -9.5], fov: 48 }], lt, t, { noPunch: true }); });
PS('A01', L(1), 'dis', 'street', (lt, t) => { MIND = 0; arrive(t);
  camK(STR, [{ at: 0, pos: [3.6, 1.7, -.6], look: [-.4, 1.6, -6.5], fov: 46 }, { at: .1, glide: 80, pos: [2.8, 1.9, -2.8], look: [0, 2.6, -9.6], fov: 46 }], lt, t); });
"""
a03 = s.index("PS('A03'"); a04 = s.index("PS('A04'")
s = s[:i0] + street + s[i2:a03] + """PS('A03', L(3), 'dis', 'hall', (lt, t) => { MIND = 0; crowd(lt, 'calm', { mocap: 'Idle_Talking_Loop' }); ownerAt(lt); holdIt(OWN(), GAVEL, [0, 0, 0]);
  camK(HALL, [{ at: 0, pos: [0, 5.2, 7.2], look: [0, 2.2, -6], fov: 50 }, { at: .1, glide: 90, pos: [0, 3.0, 4.4], look: [0, 1.8, -6], fov: 48 }], lt, t, { noPunch: true }); });
""" + s[a04:]
open(p, 'w', encoding='utf-8').write(s); print('patched', s.count('\n'))
