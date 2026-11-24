// ===================================================================== EP6 "ดาบที่ตัดได้ทุกสิ่ง": Aren faces Zero, the swordsman who cuts anything (rain street, concrete, a building behind him)
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1]] : k);
  const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };
const wt = (w, fb, n = 1) => { try { return wordTime([w, n], TM); } catch (e) { return fb; } };
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;
const ZR = () => CHARS.zero;
const ZZ = -14.2, AZ0 = -8.0, AZ1 = -11.3;                    // Zero stands at z -14.2 facing the camera side; Aren walks from -8 to -11.3 (facing -z)
const AWALK6 = (t) => walkAlong(t, (u) => [0, lerp(AZ0, AZ1, clamp((u - 18.98) / 4.2))], { stride: .21, LK, s: AR().spec.s, t0: 18.98, id: 'aren' });
const AP = (t) => t < 23.1 ? { p: [0, .18, lerp(AZ0, AZ1, clamp((t - 18.98) / 4.2))], ry: 180, ...AWALK6(t) } : { p: [0, .18, AZ1], ry: 180 };
const ZP = (lt, extra = {}) => live(lt, 31, { p: [0, .18, ZZ], ry: 0, ex: 'stoic', ...extra }, .7);
// ---- props: the katana, things it cuts, the crack in the concrete, the building that splits
const SWORD = group({ parent: scene }); SWORD.visible = false;
const BLADE = mesh(rbox(.016, 1.05, .034), basic('#eef4ff'), { p: [0, .62, 0], parent: SWORD, cast: false });
mesh(rbox(.05, .02, .09), toon('#c9a24a'), { p: [0, .09, 0], parent: SWORD, cast: false }); mesh(new THREE.CylinderGeometry(.018, .02, .26, 8), toon('#1a1420'), { p: [0, -.05, 0], parent: SWORD, cast: false });
const SGL = Wd.glowSprite('#cfe0ff', .8, { opacity: 0 }); scene.add(SGL);
const CUTL = mesh(new THREE.PlaneGeometry(1, 1), basic('#ffffff', { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), { parent: scene, cast: false }); CUTL.userData.noInk = true; CUTL.visible = false;
const half = (w, h, d, col) => { const g = group({ parent: scene }); g.userData.a = mesh(rbox(w, h, d), toon(col), { p: [-w / 2, h / 2, 0], parent: g }); g.userData.b = mesh(rbox(w, h, d), toon(col), { p: [w / 2, h / 2, 0], parent: g }); g.visible = false; return g; };
const PIPE = half(.07, 1.6, .07, '#6a6f7a'), PLATE = half(.3, .55, .08, '#8a7a4a'), BAR = half(.05, 1.2, .05, '#9aa0ab');
const BLD = half(3.2, 16, 5, '#3a2f4a');
const FLOORCRACK = mesh(new THREE.PlaneGeometry(.34, 1), basic('#ff9a3c', { transparent: true, opacity: .0, depthWrite: false, blending: THREE.AdditiveBlending }), { parent: scene, r: [-90, 0, 0], cast: false }); FLOORCRACK.userData.noInk = true; FLOORCRACK.visible = false;
const FLOORCRACKD = mesh(new THREE.PlaneGeometry(.14, 1), basic('#07050b'), { parent: scene, r: [-90, 0, 0], cast: false }); FLOORCRACKD.visible = false;
function p6reset() { p4reset(); SWORD.visible = false; SGL.material.opacity = 0; CUTL.visible = false; [PIPE, PLATE, BAR, BLD].forEach(h => h.visible = false); FLOORCRACK.visible = FLOORCRACKD.visible = false; BLADE.scale.y = 1; }
// split a half-object: place at a street-local spot, parted by k (0 = whole .. 1 = fully apart)
function split(h, set, p, k, slide = .28, drop = 0) { h.visible = true; h.position.copy(set.localToWorld(V(...p))); h.userData.a.position.x = -h.userData.a.geometry.parameters.width / 2 - slide * k; h.userData.b.position.x = h.userData.b.geometry.parameters.width / 2 + slide * k; h.userData.b.position.y = h.userData.b.geometry.parameters.height / 2 - drop * k; h.userData.a.rotation.z = .08 * k; h.userData.b.rotation.z = -.08 * k; }
function cutFlash(set, p, age, len = .9) { if (age < 0 || age > .35) { return; } CUTL.visible = true; CUTL.position.copy(set.localToWorld(V(...p))); CUTL.quaternion.copy(camera.quaternion); CUTL.scale.set(len, .02 + .05 * (1 - age / .35), 1); CUTL.material.opacity = 1 - age / .35; }
// the sword at Zero's right hand: a = pitch from vertical (deg; 0 up, 90 forward, 180 down), len = how much blade shows (0 = sheathed)
function swordAt(C, a, len) { SWORD.visible = len > .02; if (!SWORD.visible) return; SWORD.position.copy(hw(C, 1)); SWORD.rotation.set(a * D2R, 0, 0); BLADE.scale.y = len; BLADE.position.y = .1 + .52 * len; SGL.position.copy(SWORD.localToWorld(V(0, .1 + 1.04 * len, 0))); SGL.material.opacity = .5 * Math.min(1, len); }

// ======================================================================== shots
// X01 "ถ้าผมต้องสู้กับผู้ชายคนนี้ตรง ๆ… ผมตายแน่": Aren's face, calm; Zero's long shadow with a sword glint behind him
S('X01', 0, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.8; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 170, ex: lt < 2.6 ? 'calm' : 'focused' }, .7));
  put(ZR(), STREET, ZP(lt, { p: [0, .18, ZZ - 1.2], ry: 0, ex: 'stoic' })); swordAt(ZR(), 20, 1); SGL.material.opacity = .4 + .4 * Math.sin(lt * 5);
  camK(STREET, [{ at: 0, pos: [-.7, 1.6, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .1, glide: 100, pos: [-.5, 1.62, AZ1 - 1.8], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
// X02 "ชื่อของเขาคือเซโร่": Zero from low, the name appears
S('X02', 4.42, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.2; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  const n = U(lt - .3, .5); if (n > 0) bigWord && 0; camK(STREET, [{ at: 0, pos: [-1.8, .6, ZZ + 4.2], look: [0, 1.7, ZZ], fov: 42 }, { at: .1, glide: 50, pos: [-1.0, .75, ZZ + 3.4], look: [0, 1.75, ZZ], fov: 38 }], lt, t); }, { push: 0 });
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": a steel pipe parts cleanly; sparkles at the cut (atoms)
S('X03', 6.08, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; const k = U(lt - 1.2, .7); split(PIPE, STREET, [.4, .18, -10.5], k, .22, .1); cutFlash(STREET, [.4, 1.0, -10.5], lt - 1.2, 1.1);
  if (lt > 1.2) for (let i = 0; i < 6; i++) sparkAt(STREET.localToWorld(V(.4 + (hs(i) - .5) * .2, .9 + hs(i + 5) * .3, -10.5)), 1 - clamp((lt - 1.2) / 1.6), .5);
  camK(STREET, [{ at: 0, pos: [1.3, 1.2, -9.2], look: [.4, 1.0, -10.5], fov: 34 }, { at: .1, glide: 90, pos: [1.0, 1.05, -9.6], look: [.4, 1.0, -10.5], fov: 28 }], lt, t, { kick: [[1.2, .6]] }); }, { push: 0 });
// X04 "ไม่มีเกราะไหนกันได้": an armour plate parts
S('X04', 10.3, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; const k = U(lt - .5, .5); split(PLATE, STREET, [-.3, 1.0, -10.5], k, .3, .05); cutFlash(STREET, [-.3, 1.28, -10.5], lt - .5, .6);
  camK(STREET, [{ at: 0, pos: [-.3, 1.5, -9.1], look: [-.3, 1.28, -10.5], fov: 32 }, { at: .1, glide: 60, pos: [-.3, 1.38, -9.5], look: [-.3, 1.28, -10.5], fov: 28 }], lt, t, { kick: [[.5, .5]] }); }, { push: 0 });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a steel bar parted in a block
S('X05', 11.92, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; const k = U(lt - 1.6, .5); split(BAR, STREET, [.1, .18, -10.5], k, .2, .08); cutFlash(STREET, [.1, .8, -10.5], lt - 1.6, .8);
  camK(STREET, [{ at: 0, pos: [-.9, 1.1, -9.0], look: [.1, .8, -10.5], fov: 34 }, { at: .1, glide: 80, pos: [-.6, 1.0, -9.4], look: [.1, .8, -10.5], fov: 30 }], lt, t, { kick: [[1.6, .5]] }); }, { push: 0 });
// X06 "และที่สำคัญ…": Aren
S('X06', 14.82, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.7; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ0], ry: 170, ex: 'suspicious' }, .8));
  camK(STREET, [{ at: 0, pos: [.55, 1.62, AZ0 - 2.2], look: [0, 1.62, AZ0], fov: 34 }, { at: .1, glide: 40, pos: [.4, 1.62, AZ0 - 1.8], look: [0, 1.64, AZ0], fov: 31 }], lt, t); }, { push: 0 });
// X07 "เขาไม่เคยเข้าร่วมกับกลุ่มไหนเลย": Zero alone at the end of the empty street, rain
S('X07', 15.82, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.6; put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [1.2, 2.4, -3.6], look: [0, 1.4, ZZ], fov: 46 }, { at: .2, glide: 120, pos: [.5, 1.9, -5.2], look: [0, 1.5, ZZ], fov: 40 }], lt, t); }, { push: 0 });
// X08 "ผมเดินเข้าไปหาเขา": Aren walks toward Zero, seen from behind
S('X08', 18.98, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.4; put(AR(), STREET, { ...AP(t), ex: 'calm' }); put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [-.5, 1.5, AZ0 + 3.2], look: [0, 1.5, AZ0 - 2.5], fov: 40 }, { at: .1, glide: 60, pos: [-.3, 1.4, AZ0 + 1.2], look: [0, 1.5, AZ0 - 4.5], fov: 38 }], lt, t); }, { push: 0 });
// X09 "เขาชักดาบออกมาแค่นิดเดียว": Zero's hand, the blade shows a hand's width, a flash
S('X09', 20.34, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); const d = U(lt - .5, .25); swordAt(ZR(), 160 - 70 * d, .1 + .12 * d); tintAt('#dfe8ff', Math.max(0, .35 * (1 - (lt - .75) * 3)) * (lt > .7 ? 1 : 0));
  camK(STREET, [{ at: 0, pos: [-.7, 1.25, ZZ + 1.9], look: [.2, 1.1, ZZ], fov: 36 }, { at: .1, glide: 50, pos: [-.5, 1.2, ZZ + 1.6], look: [.2, 1.1, ZZ], fov: 30 }], lt, t, { kick: [[.75, .7]] }); }, { push: 0 });
// X10 "พื้นคอนกรีตตรงหน้าผม แยกเป็นสองซีกทันที": a crack runs across the concrete toward the camera and opens; dust
S('X10', 23.0, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; const r = eOut(clamp((lt - .4) / .5)), o = U(lt - .6, 1.4);
  FLOORCRACK.visible = FLOORCRACKD.visible = true; const L = 7.5 * r; for (const m of [FLOORCRACK, FLOORCRACKD]) { m.scale.set(m === FLOORCRACK ? 1 + 1.2 * o : .5 + 2.2 * o, L, 1); m.position.copy(STREET.localToWorld(V(0, .22, -11.3 - L / 2 + 1))); } FLOORCRACK.material.opacity = .9 * (1 - .4 * o);
  dustAt(STREET.localToWorld(V(0, .3, -9.6)), (lt - .5) / 1.4, 1.4);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1 - 1.9], ry: 175, ex: 'shocked' }, .6));
  camK(STREET, [{ at: 0, pos: [-1.0, 1.1, -7.7], look: [0, .2, -11.4], fov: 46 }, { at: .1, glide: 60, pos: [-.7, .9, -8.3], look: [0, .2, -11.8], fov: 42 }], lt, t, { kick: [[.45, .9]] }); }, { push: 0 });
// X11 "พูดมา… ก่อนที่ฉันจะเปลี่ยนใจ": Zero speaks, low and close; the crack glows below him
S('X11', 26.76, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 26.76, 29.1) })); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [-.55, 1.2, ZZ + 2.9], look: [0, 1.7, ZZ], fov: 38 }, { at: .2, glide: 40, pos: [-.4, 1.25, ZZ + 2.6], look: [0, 1.74, ZZ], fov: 34 }], lt, t); }, { push: 0 });
// X12 "ผมมองดาบในมือเขา": the sword close, Aren's reflection in the blade
S('X12', 29.5, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 12 + 3 * Math.sin(lt * 2), 1);
  camK(STREET, [{ at: 0, pos: [-.6, 1.5, ZZ + 1.9], look: [.15, 1.35, ZZ], fov: 36 }, { at: .1, glide: 40, pos: [-.5, 1.4, ZZ + 1.5], look: [.15, 1.3, ZZ], fov: 30 }], lt, t); }, { push: 0 });
// X13 "ผมไม่ได้มาขอให้คุณช่วย / ผมแค่อยากรู้ว่า": Aren, calm
S('X13', 31.42, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.7; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 170, ex: 'calm', talk: say(t, 31.42, 34.7) }, .8));
  camK(STREET, [{ at: 0, pos: [-.6, 1.62, AZ1 - 2.3], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 50, pos: [-.4, 1.64, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
// X14 "ใครสั่งให้คุณฆ่าคนในเขตตะวันตก": two-shot over Aren's shoulder, Zero's blade hand in frame
S('X14', 34.94, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 180, ex: 'focused', talk: say(t, 34.94, 37.5) }, .8)); put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [.9, 1.75, AZ1 + 1.7], look: [-.2, 1.6, ZZ + .6], fov: 36 }, { at: .2, glide: 60, pos: [.7, 1.72, AZ1 + 1.4], look: [-.1, 1.62, ZZ + .4], fov: 33 }], lt, t); }, { push: 0 });
// X15 "ดวงตาของเซโร่ เปลี่ยนไปทันที": Zero's eyes, extreme close
S('X15', 37.72, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 0.9; put(ZR(), STREET, ZP(lt, { ex: lt < .9 ? 'stoic' : 'shocked', head: [0, 0, 0] }));
  camK(STREET, [{ at: 0, pos: [.3, 1.78, ZZ + 1.9], look: [0, 1.74, ZZ], fov: 30 }, { at: .1, glide: 40, pos: [.2, 1.76, ZZ + 1.5], look: [0, 1.75, ZZ], fov: 26 }], lt, t, { kick: [[.9, .6]] }); }, { push: 0 });
// X16 "แกรู้เรื่องนั้นได้ยังไง": Zero speaks, tense
S('X16', 40.64, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 40.64, 42) })); swordAt(ZR(), 25, 1);
  camK(STREET, [{ at: 0, pos: [-.7, 1.4, ZZ + 2.6], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [-.5, 1.45, ZZ + 2.3], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
// X17 "ผมไม่ตอบ": Aren says nothing, still
S('X17', 42.28, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 172, ex: 'stoic' }, .8));
  camK(STREET, [{ at: 0, pos: [.5, 1.62, AZ1 - 2.1], look: [0, 1.62, AZ1], fov: 33 }], lt, t, { push: .3 }); }, { push: 0 });
// X18 "เพราะคำถามที่สำคัญกว่าคือ … โดยไม่เคยถามว่าใครอยู่เบื้องหลัง": the camera circles Zero slowly; strings of rain behind him
S('X18', 43.36, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  const a = -.8 + 1.3 * U(lt, 8.3, eSine); camK(STREET, [{ at: 0, pos: [3.4 * Math.sin(a), 1.5, ZZ + 3.4 * Math.cos(a)], look: [0, 1.5, ZZ], fov: 38 }], lt, t, { push: 0 }); }, { push: 0 });
// X19 "เซโร่กำดาบแน่น": the hand tightens on the grip
S('X19', 52.06, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; put(ZR(), STREET, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 15 + 4 * U(lt, .6), 1);
  camK(STREET, [{ at: 0, pos: [-.5, 1.3, ZZ + 1.8], look: [.2, 1.25, ZZ], fov: 34 }, { at: .1, glide: 50, pos: [-.4, 1.28, ZZ + 1.5], look: [.2, 1.25, ZZ], fov: 28 }], lt, t, { kick: [[.3, .4]] }); }, { push: 0 });
// X20 "แกกำลังจะบอกว่า ฉันถูกหลอกงั้นเหรอ": Zero, angry, talks
S('X20', 53.84, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 53.84, 56.7) })); swordAt(ZR(), 20, 1);
  camK(STREET, [{ at: 0, pos: [.6, 1.45, ZZ + 2.6], look: [0, 1.7, ZZ], fov: 36 }, { at: .2, glide: 60, pos: [.4, 1.5, ZZ + 2.2], look: [0, 1.72, ZZ], fov: 32 }], lt, t); }, { push: 0 });
// X21 "ผมไม่ได้บอกอะไรเลย / คุณต่างหากที่เริ่มสงสัย": Aren, deadpan then a sly line
S('X21', 56.92, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 172, ex: lt < 1.6 ? 'stoic' : 'sly', talk: say(t, 56.92, 60.6) }, .8));
  camK(STREET, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .3, glide: 80, pos: [.5, 1.6, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
// X22 "ทันใดนั้น…": a flash of the blade
S('X22', 60.84, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.8; put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1); SGL.material.opacity = Math.min(1, lt * 1.2);
  camK(STREET, [{ at: 0, pos: [.6, 1.0, ZZ + 3.2], look: [0, 1.5, ZZ], fov: 40 }, { at: .1, glide: 24, pos: [.3, .95, ZZ + 2.2], look: [0, 1.6, ZZ], fov: 34 }], lt, t); }, { push: 0 });
// X23 "เซโร่ฟันดาบลงบนพื้น": the downward stroke, impact on the street
S('X23', 62.08, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; const hit = .55, s = U(lt - .2, hit - .2, eIn); put(ZR(), STREET, ZP(lt, { ex: 'angry', lean: lt > .2 ? 24 * s : 0, hR: [.3, .5, .1 + .3 * s] }));
  swordAt(ZR(), lt < .2 ? 15 : 15 + 160 * s, 1); if (lt > hit) { FLOORCRACK.visible = true; FLOORCRACK.material.opacity = Math.max(0, .9 - (lt - hit)); FLOORCRACK.scale.set(2.5, 6, 1); FLOORCRACK.position.copy(STREET.localToWorld(V(0, .22, ZZ + 3))); impactAt(STREET.localToWorld(V(0, .3, ZZ + .8)), (lt - hit) / .5, 1.3); dustAt(STREET.localToWorld(V(0, .3, ZZ + 1)), (lt - hit) / 1.4, 1.6); }
  camK(STREET, [{ at: 0, pos: [-1.1, .9, ZZ + 3.4], look: [0, 1.2, ZZ], fov: 42 }, { at: .1, glide: 50, pos: [-.8, .7, ZZ + 2.8], look: [0, .9, ZZ + .6], fov: 38 }], lt, t, { kick: [[hit, 1.2]] }); }, { push: 0 });
// X24 "แรงดาบผ่าอาคารด้านหลัง ออกเป็นสองท่อน": the building behind Zero parts from top to bottom; dust and debris
S('X24', 64.26, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.4; const k = eOut(clamp((lt - .4) / 2.4)); split(BLD, STREET, [0, .18, ZZ - 8], k, 1.7, .6); put(ZR(), STREET, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 175, 1);
  dustAt(STREET.localToWorld(V(0, 1.5, ZZ - 5.6)), (lt - .4) / 2.6, 3.2); if (lt > .4 && lt < 1.4) cutFlash(STREET, [0, 7, ZZ - 5.5], lt - .4, 2.6);
  camK(STREET, [{ at: 0, pos: [-2.4, 1.0, ZZ + 4.6], look: [0, 6.5, ZZ - 8], fov: 62 }, { at: .1, glide: 90, pos: [-1.2, 1.2, ZZ + 3.4], look: [0, 6.0, ZZ - 8], fov: 58 }], lt, t, { kick: [[.4, 1.2]] }); }, { push: 0 });
// X25 "ถ้าแกโกหก ฉันจะฆ่าแก": Zero, down on one knee of rage, close
S('X25', 67.6, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 67.6, 69.9) })); swordAt(ZR(), 150, 1);
  camK(STREET, [{ at: 0, pos: [.7, 1.4, ZZ + 2.4], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [.5, 1.45, ZZ + 2.1], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
// X26 "ผมเดินผ่านเขาไปโดยไม่หันกลับ": Aren walks past Zero's shoulder and does not turn
S('X26', 70.26, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; const u = clamp(lt / 2.2); put(ZR(), STREET, ZP(lt, { ex: 'angry', ry: 0 })); swordAt(ZR(), 160, 1);
  put(AR(), STREET, { p: [.7, .18, lerp(ZZ + 1.8, ZZ - 2.4, eIO(u))], ry: 180, ex: 'calm', ...walkAlong(t, (x) => [.7, lerp(ZZ + 1.8, ZZ - 2.4, eIO(clamp((x - 70.26) / 2.2)))], { stride: .21, LK, s: AR().spec.s, t0: 70.26, id: 'aren' }) });
  camK(STREET, [{ at: 0, pos: [-1.9, 1.5, ZZ + 3.0], look: [.3, 1.5, ZZ - .6], fov: 40 }, { at: .1, glide: 70, pos: [-1.6, 1.5, ZZ + 2.2], look: [.5, 1.5, ZZ - 1.6], fov: 38 }], lt, t); }, { push: 0 });
// X27 "ถ้าผมโกหก คุณคงไม่เสียเวลาขู่ผมหรอก": Aren from behind as he walks away into the rain; Zero stands still
S('X27', 72.44, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.6; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 165, 1);
  put(AR(), STREET, { p: [.7, .18, lerp(ZZ - 2.4, ZZ - 9, U(lt, 3.3, eIO))], ry: 180, ex: 'sly', ...walkAlong(t, (x) => [.7, lerp(ZZ - 2.4, ZZ - 9, eIO(clamp((x - 72.44) / 3.3)))], { stride: .21, LK, s: AR().spec.s, t0: 72.44, id: 'aren' }) });
  camK(STREET, [{ at: 0, pos: [-.4, 1.5, ZZ + 2.4], look: [.4, 1.5, ZZ - 3], fov: 42 }, { at: .1, glide: 100, pos: [-.2, 1.7, ZZ + 3.4], look: [.5, 1.4, ZZ - 7], fov: 44 }], lt, t); }, { push: 0 });
// X28 "วันนั้น ผมไม่ได้ได้พันธมิตรมา": Aren alone in the rain, the street empty behind
S('X28', 76.16, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; put(AR(), STREET, live(lt, 1, { p: [0, .18, ZZ - 9.5], ry: 0, ex: 'calm' }, .8));
  camK(STREET, [{ at: 0, pos: [.8, 1.55, ZZ - 6.8], look: [0, 1.6, ZZ - 9.5], fov: 36 }, { at: .2, glide: 90, pos: [.4, 1.6, ZZ - 7.4], look: [0, 1.62, ZZ - 9.5], fov: 33 }], lt, t); }, { push: 0 });
// X29 "ผมแค่สร้างศัตรูที่อันตรายที่สุด ให้ใครบางคน": Zero's silhouette, the half-split building behind, his eyes red-lit
S('X29', 79.02, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.4; split(BLD, STREET, [0, .18, ZZ - 8], 1, 1.7, .6); put(ZR(), STREET, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 165, 1); lightAt(STREET.localToWorld(V(0, 1.7, ZZ + .6)), '#ff2a3a', 1.4, .8);
  camK(STREET, [{ at: 0, pos: [-1.2, .9, ZZ + 5.4], look: [0, 1.7, ZZ], fov: 46 }, { at: .1, glide: 110, pos: [-.4, 1.0, ZZ + 4.2], look: [0, 1.9, ZZ], fov: 40 }], lt, t); }, { push: 0 });
// X30 "และผมได้เบาะแสสำคัญมาหนึ่งอย่าง": Aren's face, the clue clicks into place
S('X30', 83.16, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 170, ex: lt < 1.2 ? 'focused' : 'sly' }, .8));
  camK(STREET, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 60, pos: [-.3, 1.63, AZ1 - 1.8], look: [0, 1.64, AZ1], fov: 30 }], lt, t); }, { push: 0 });
// X31 "มีคนกำลังใช้นักโทษทั้งเมือง เป็นหนูทดลอง": the city from above, a grid of tiny figures running a maze under watching red eyes
S('X31', 85.9, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 0; TOWER.visible = true; EYEG.visible = true;
  camK(STREET, [{ at: 0, pos: [0, 5.5, -3.0], look: [0, 1.5, -14], fov: 50 }, { at: .1, glide: 160, pos: [0, 15, -3], look: [0, .5, -16], fov: 50 }], lt, t); }, { push: 0 });
