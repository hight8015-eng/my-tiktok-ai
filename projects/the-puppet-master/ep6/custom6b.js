// ======================================================================== shots (other places)
// X01 "ถ้าผมต้องสู้กับผู้ชายคนนี้ตรง ๆ… ผมตายแน่": plaza, wide and high: two tiny figures under the unfinished tower, then a push to Aren's face
PS('X01', 0, 'cut', 'plaza', (lt, t) => { MIND = 1.8; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 180, ex: lt < 2.6 ? 'calm' : 'focused' }, .7)); put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [4.5, 7.5, 13], look: [0, 3.4, -5], fov: 46 }, { at: 1.6, glide: 70, pos: [-.9, 1.7, AZ1 - 2.4], look: [0, 1.62, AZ1], fov: 34 }], lt, t); });
// X02 "ชื่อของเขาคือเซโร่": the shrine court, Zero in front of the red torii (low angle, lantern light)
PS('X02', 4.42, 'cut', 'shrine', (lt, t) => { MIND = 2.0; put(ZR(), SHR, ZPS(lt)); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [-2.2, .6, -3.6], look: [0, 1.8, -8], fov: 44 }, { at: .1, glide: 48, pos: [-1.3, .8, -4.6], look: [0, 1.85, -8], fov: 38 }], lt, t); });
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": the scrapyard, a steel pipe stands before Zero; one stroke and it parts; sparks
PS('X03', 6.08, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const k = U(lt - 1.3, .7), sw = U(lt - 1.15, .14); put(ZR(), SCR, ZPC(lt, { ex: 'stoic' })); swordAt(ZR(), 15 + 130 * Math.sin(Math.PI * sw), 1);
  split(PIPE, SCR, [1.7, 0, -.4], k, .22, .1); cutFlash(SCR, [1.7, 1.0, -.4], lt - 1.3, 1.1);
  if (lt > 1.3) for (let i = 0; i < 8; i++) sparkAt(SCR.localToWorld(V(1.7 + (hs(i) - .5) * .3, .9 + hs(i + 5) * .4, -.4)), 1 - clamp((lt - 1.3) / 1.6), .5);
  camK(SCR, [{ at: 0, pos: [4.2, 1.4, 2.6], look: [1.5, 1.0, -.6], fov: 40 }, { at: .1, glide: 90, pos: [3.4, 1.1, 1.4], look: [1.6, 1.0, -.5], fov: 32 }], lt, t, { kick: [[1.3, .6]] }); });
// X04 "ไม่มีเกราะไหนกันได้": an armour plate on the rack parts
PS('X04', 10.3, 'cut', 'scrap', (lt, t) => { MIND = 1.2; const k = U(lt - .5, .5); put(ZR(), SCR, ZPC(lt)); swordAt(ZR(), 15 + 150 * Math.sin(Math.PI * U(lt - .4, .14)), 1); split(PLATE, SCR, [1.5, 1.0, -.3], k, .3, .05); cutFlash(SCR, [1.5, 1.28, -.3], lt - .5, .6);
  camK(SCR, [{ at: 0, pos: [1.5, 1.6, 1.5], look: [1.5, 1.28, -.3], fov: 32 }, { at: .1, glide: 60, pos: [1.5, 1.45, 1.0], look: [1.5, 1.28, -.3], fov: 28 }], lt, t, { kick: [[.5, .5]] }); });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a bundle of steel bars parts; wide with the whole yard
PS('X05', 11.92, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const k = U(lt - 1.6, .5); put(ZR(), SCR, ZPC(lt)); swordAt(ZR(), 15 + 150 * Math.sin(Math.PI * U(lt - 1.5, .14)), 1); split(BAR, SCR, [1.3, 0, -.3], k, .2, .08); cutFlash(SCR, [1.3, .8, -.3], lt - 1.6, .8);
  camK(SCR, [{ at: 0, pos: [-4.5, 2.6, 6], look: [.6, 1.0, -1.5], fov: 50 }, { at: .1, glide: 100, pos: [-3.2, 1.9, 4.2], look: [.9, 1.0, -.8], fov: 40 }], lt, t, { kick: [[1.6, .5]] }); });
// X07 "เขาไม่เคยเข้าร่วมกับกลุ่มไหนเลย": the shrine court, Zero alone at the torii, lanterns, rain; the camera drifts in from the far end
PS('X07', 15.82, 'cut', 'shrine', (lt, t) => { MIND = 2.6; put(ZR(), SHR, ZPS(lt)); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [3.2, 3.4, 9], look: [0, 1.5, -8], fov: 46 }, { at: .2, glide: 130, pos: [1.2, 2.0, 1], look: [0, 1.6, -8], fov: 40 }], lt, t); });
// X18a/b/c "ทำไมคนที่แข็งแกร่งขนาดนี้ ถึงรับงานสังหาร โดยไม่เคยถามว่าใครอยู่เบื้องหลัง": three places in three beats (plaza circle, scrapyard, shrine)
PS('X18a', 43.36, 'cut', 'plaza', (lt, t) => { MIND = 2.0; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1); const a = -.8 + .9 * U(lt, 3.5, eSine); camK(PLZ, [{ at: 0, pos: [3.4 * Math.sin(a), 1.5, ZZ + 3.4 * Math.cos(a)], look: [0, 1.5, ZZ], fov: 38 }], lt, t, { push: 0 }); });
PS('X18b', 46.9, 'cut', 'scrap', (lt, t) => { MIND = 1.8; put(ZR(), SCR, ZPC(lt, { ex: 'stoic', ry: 20 })); swordAt(ZR(), 15, 1);
  camK(SCR, [{ at: 0, pos: [-6, 2.4, 6.5], look: [.5, 1.2, -1.5], fov: 50 }, { at: .1, glide: 80, pos: [-5, 2.0, 5], look: [.5, 1.3, -1.2], fov: 44 }], lt, t); });
PS('X18c', 49.6, 'cut', 'shrine', (lt, t) => { MIND = 1.8; put(ZR(), SHR, ZPS(lt, { ry: 180 })); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [-2.6, 1.6, -3.2], look: [0, 1.7, -8], fov: 42 }, { at: .1, glide: 70, pos: [-1.8, 1.5, -4.2], look: [0, 1.7, -8], fov: 38 }], lt, t); });
// X28 "วันนั้น ผมไม่ได้ได้พันธมิตรมา": Aren alone under the torii, lantern light, rain
PS('X28', 76.16, 'cut', 'shrine', (lt, t) => { MIND = 2.0; put(AR(), SHR, live(lt, 1, { p: [0, 0, -3.6], ry: 0, ex: 'calm' }, .8));
  camK(SHR, [{ at: 0, pos: [1.0, 1.55, -.6], look: [0, 1.6, -3.6], fov: 36 }, { at: .2, glide: 90, pos: [.5, 1.6, -1.2], look: [0, 1.62, -3.6], fov: 33 }], lt, t); });
// X31 "มีคนกำลังใช้นักโทษทั้งเมือง เป็นหนูทดลอง": the maze city from high above: small lights run the streets (the mice), red eyes watch from the towers
PS('X31', 85.9, 'cut', 'sky', (lt, t) => { MIND = 0;
  MICE.forEach((m, i) => { const ph = i * 1.7, x = Math.sin(t * .35 + ph) * 18 + Math.sin(t * .8 + ph * 2) * 3, z = Math.cos(t * .27 + ph * .8) * 18; m.position.copy(SKY.localToWorld(V(x, .9, z))); m.material.opacity = .9 * clamp(lt / .6); });
  camK(SKY, [{ at: 0, pos: [0, 30, 34], look: [0, 0, -2], fov: 50 }, { at: .1, glide: 150, pos: [-6, 17, 24], look: [0, 3, -4], fov: 52 }], lt, t); });
SHOTS.sort((a, b) => a.t0 - b.t0);   // the shots were written place by place: keep them in time order

