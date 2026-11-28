// director.js (v9.4, 2026-11-28): UNIVERSAL ANIMATION DIRECTOR tables (user's motion PDF §13). No imports: runs in the page
// (elastic.js autoAct) and in Node (tools/direct_plan.mjs). Script line -> mood (exaggeration level, speed, techniques) + the
// actions its words call for, so every line gets a body performance that fits it.
export const MOODS = {
  comedy:  { k: 1,   speed: 1.15, hold: .25, use: ['rubberHose', 'squash', 'overshoot', 'smear'] },
  shock:   { k: .9,  speed: 1.3,  hold: .6,  use: ['headSnap', 'faceDeform', 'freeze'] },
  fight:   { k: .85, speed: 1.25, hold: .15, use: ['smear', 'momentum', 'impact', 'stretch'] },
  romance: { k: .3,  speed: .8,   hold: .5,  use: ['subtle', 'softSecondary'] },
  sad:     { k: .25, speed: .65,  hold: .8,  use: ['slow', 'headDroop', 'compress'] },
  fantasy: { k: 1,   speed: 1,    hold: .3,  use: ['elastic', 'physics'] },
  mystery: { k: .4,  speed: .9,   hold: .5,  use: ['subtle', 'snapLook'] },      // detective channel default
  calm:    { k: .35, speed: .9,   hold: .4,  use: ['subtle'] },
};
export const MOOD_WORDS = [
  ['fight', /ต่อย|ชก|เตะ|ฟัน|สู้|ปะทะ|โจมตี|ระเบิด|ซัด|punch|kick|fight|attack|slash/i],
  ['shock', /ตกใจ|สะดุ้ง|อึ้ง|ช็อก|ไม่อยากเชื่อ|เฮ้ย|อ้าปากค้าง|gasp|shock/i],
  ['sad', /เศร้า|ร้องไห้|เสียใจ|ผิดหวัง|น้ำตา|จากไป|สิ้นหวัง|cry|sad|tears|grief/i],
  ['comedy', /หัวเราะ|ขำ|ตลก|ฮา|โง่|ลื่น|หกล้ม|ป่วน|laugh|funny|silly|slip/i],
  ['romance', /รัก|หวาน|เขิน|จูบ|กอด(?!ี)|คิดถึง|love|kiss|hug|blush/i],
  ['fantasy', /เวทมนตร์|มังกร|เวท|วิเศษ|ลอย|บิน|magic|dragon|spell|fly/i],
  ['mystery', /คดี|ฆาตกร|ปริศนา|เบาะแส|สืบ|ศพ|ลึกลับ|clue|murder|detective|mystery/i],
];
// word -> module in elastic.js (first match per word chunk)
export const ACTION_WORDS = [
  ['jump', /กระโดด|โดด|jump|leap/i], ['surprise', /ตกใจ|สะดุ้ง|อ้าปากค้าง|ไม่อยากเชื่อ|gasp|startle/i], ['punch', /ต่อย|ชก|ซัด|หมัด|punch/i],
  ['grab', /หยิบ|คว้า|เอื้อม|ฉวย|grab|pick up|reach/i], ['slip', /ลื่น|หกล้ม|สะดุด|slip|trip|fall over/i], ['shy', /เขิน|อาย|shy|blush/i],
  ['angry', /โกรธ|โมโห|ฉุน|หัวร้อน|angry|furious/i], ['shout', /ตะโกน|ตวาด|กรีดร้อง|แหกปาก|shout|yell|scream/i],
  ['dizzy', /มึน|งง|เวียนหัว|dizzy|dazed/i], ['stop', /หยุดกึก|เบรก|ชะงัก|halt|skid/i],
];
export const moodOf = (text) => { for (const [m, re] of MOOD_WORDS) if (re.test(String(text))) return m; return 'calm'; };
// planLine('ช่างไม้|ตกใจ|แล้ว|กระโดด') -> { mood: 'shock', n: 4, actions: [{ kind: 'surprise', idx: 1, word: 'ตกใจ' }, { kind: 'jump', idx: 3, ... }] }
// idx = word chunk (| splits, as in project.json lines); at most 3 actions per line (PDF: 1-3 clear actions per 5-10 s).
export function planLine(line) { const parts = String(line).split('|'), actions = [];
  parts.forEach((w, idx) => { for (const [kind, re] of ACTION_WORDS) if (re.test(w)) { if (!actions.some(a => a.kind === kind)) actions.push({ kind, idx, word: w }); break; } });
  return { mood: moodOf(line), n: parts.length, actions: actions.slice(0, 3) }; }
