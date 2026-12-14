// shots.js (cast line-up, 8 s): every cast member on a plain stage, idle, slow camera pan. Used for approval sheets / turnarounds.
import { THREE, scene, camera, clamp, lerp, POST, mesh, toon, group } from './engine.js';
import * as Wd from './world.js';
import { CHARS, pose, SPRG } from './chars.js';
export const TM = { env: [] };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let ST = null;
const L = { top: '#8fc3ff', mid: '#cfe6ff', hor: '#ffe7c4', fog: '#d8ecff', glowAmt: 0, sunDir: [-.6, .8, .9], sunC: '#fff3e2', sunI: 2.4, hemiS: '#ffffff', hemiG: '#e3d6c4', hemiI: 2.3, fogN: 40, fogF: 160, stars: 0, moon: 0 };
function stage() { if (ST) return; ST = group({ parent: scene }); mesh(new THREE.PlaneGeometry(60, 30), toon('#c9b48a'), { r: [-90, 0, 0], parent: ST }); }
function reset() { stage(); scene.children.forEach(c => { if (!c.isLight && c !== Wd.sky && c !== SPRG && c !== ST && !Object.values(CHARS).some(C => C.g === c)) c.visible = false; }); Wd.applyLight('dusk', L); POST.vig = .15; POST.dof = 0; }
export const SHOTS = [{ id: 'LINEUP', t0: 0, fn: (lt, t) => { reset(); const ids = Object.keys(CHARS), n = ids.length;
  ids.forEach((id, i) => { const C = CHARS[id]; if (C.g.parent !== scene) scene.add(C.g); pose(C, { p: [(i - (n - 1) / 2) * .78, 0, 0], ry: 0, ex: 'neutral' }); });
  const x = lerp(-3.4, 3.4, clamp(t / 8, 0, 1)); camera.position.set(x, 1.15, 4.6); camera.fov = 40; camera.updateProjectionMatrix(); camera.lookAt(V(x, .95, 0)); POST.focus = 4.6; Wd.updateSky(t); } }];
export function initShots(timing) { TM.env = timing.env; SHOTS[0].t1 = timing.end; }
export function runShot(sh, t) { sh.fn(t - sh.t0, t); }
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t) => SHOTS[0].fn(lt, 4) };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t) => SHOTS[0].fn(lt, t) };
