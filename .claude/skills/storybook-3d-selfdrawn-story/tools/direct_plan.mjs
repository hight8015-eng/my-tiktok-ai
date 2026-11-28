// node tools/direct_plan.mjs [src/project.json]  -> per script line: mood, exaggeration level, actions (word chunk) = the auto director's plan
// v9.4 (2026-11-28, user's motion PDF §13). Use it to review the plan before writing shots; elastic.js autoAct() performs the same plan.
import fs from 'fs'; import { planLine, MOODS } from '../src/director.js';
const P = JSON.parse(fs.readFileSync(process.argv[2] || 'src/project.json', 'utf8'));
const cnt = {}; (P.lines || []).forEach((l, i) => { const r = planLine(l); cnt[r.mood] = (cnt[r.mood] || 0) + 1;
  console.log(String(i + 1).padStart(3), r.mood.padEnd(8), String(MOODS[r.mood].k).padEnd(5), r.actions.map(a => `${a.kind}@${a.idx}/${r.n}(${a.word})`).join(' ').padEnd(40), l.replace(/\|/g, '').slice(0, 50)); });
console.log('\nmoods:', JSON.stringify(cnt));
