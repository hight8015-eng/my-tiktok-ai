# THE EMPTY FRAME ep1 project.json (own channel style: detective mystery). Lines = the recorded narration, split so every line can carry its own picture (~2 s).
import json
L = """ลองจินตนาการ|ดูนะ
ในงานประมูล|ภาพวาด|แห่งหนึ่ง
มีภาพวาด|ราคาเกือบ|*10 ล้านดอลลาร์*
ถูกจัดแสดง|อยู่กลางห้อง
แต่จู่ๆ|ไฟก็*ดับลง*|เพียง|*3 วินาที*
และเมื่อ|ไฟกลับมา
ภาพวาด|กลับ*หายไป*
ที่แปลกก็คือ
ประตูทุกบาน|ยัง*ล็อก*อยู่
ไม่มีใคร|เดินออก|จากห้อง
และกล้องวงจรปิด
ก็ไม่พบว่า|มีใคร|นำภาพออกไปเลย
แล้วภาพวาด|หายไป|*ได้ยังไง*
นักสืบ|ที่ถูกเรียกตัวมา
จึงเริ่มตรวจสอบ|*กรอบภาพ*|อย่างละเอียด
เขาพบ|*รอยกดเล็กๆ*|บริเวณขอบกรอบ
เหมือนเคยมี|ภาพอีกชิ้น
ถูกติดตั้ง|อยู่ตรงนั้น
จากนั้น|เขาขอดูภาพ
จาก*กล้องวงจรปิด*|ย้อนหลัง
และพบว่า|ก่อนเริ่มงาน|มี*พนักงาน*คนหนึ่ง|เข้ามาตรวจสอบกรอบภาพ|เป็นเวลาสั้นๆ
แต่สิ่งที่|น่าสงสัย|กว่านั้นคือ
ภาพที่อยู่บนผนัง|*ไม่เหมือน*|กับภาพ|ในแค็ตตาล็อกประมูล|เสียทีเดียว
นักสืบ|จึงให้*ผู้เชี่ยวชาญ*|ตรวจสอบ|ภาพถ่ายเก่า
และใช้*แสง UV*|ตรวจดู|พื้นผิวของภาพ
ผลปรากฏว่า|มีบางบริเวณ|ที่มี*ร่องรอยการซ่อมแซม*|ซึ่งไม่ตรงกับ|ประวัติของภาพต้นฉบับ
เขาจึงย้อนกลับไป|ตรวจ*เอกสาร*|การเคลื่อนย้ายภาพ
และพบว่า|ก่อนงานประมูล|*1 วัน*
*เจ้าของแกลเลอรี*|ได้อนุมัติ|ให้นำภาพต้นฉบับ|ออกจากห้องเก็บรักษา
แต่ไม่มีหลักฐาน|ยืนยันว่า|ภาพนั้นถูกนำ*กลับมา*|แล้วจริงๆ
เมื่อนักสืบ|เข้าไปค้น|ใน*ห้องเก็บของ*
เขาพบ|*ภาพวาดต้นฉบับ*|ซ่อนอยู่|หลังตู้เก็บอุปกรณ์
ความจริงก็คือ
ภาพบนผนัง|*ไม่ใช่ภาพต้นฉบับ*|ตั้งแต่แรก
เจ้าของแกลเลอรี|นำภาพจริง|ไป*ซ่อนไว้*
แล้วนำ*ภาพเลียนแบบ*|มาติดตั้งแทน
ส่วนการดับไฟ|เป็นเพียง|การ*สร้างสถานการณ์*
ให้ทุกคนคิดว่า|ภาพถูก*ขโมย*ไป
แต่เขา|*ลืมไป*|อย่างหนึ่ง
ต่อให้ภาพปลอม|จะเหมือนของจริง|แค่ไหน
*ประวัติ*ของมัน|ก็ไม่สามารถ|เปลี่ยนตามไป|ด้วยได้
แล้วถ้าเป็นคุณ
คุณจะสังเกตเห็น|ความผิดปกตินี้|*ก่อนนักสืบ*|หรือเปล่า""".split('\n')
U = lambda **k: {'shape': 'dress', 'robe': False, 'flare': .1, 'waistAt': .52, 'buttons': 0, **k}
cast = [   # costumes that tell the role (refs: props on the costume, not plain colours)
 {'id': 'det', 'sprite': 'C21', 'monocle': True, 'pipe': True, 'browC': '#5a3c22', 's': .86, 'long': 1.42, 'uniform': U(base='#b08a52', robe=True, robeOpen=.14, inner='#e8e2d4', lapels='#8a6a3a', belt='#6a4a28', collar='vee', tie='#5a2a24', buttons=4, scarf='#6a2a2a', pocket='chest', watch='#d9a93a')},
 {'id': 'owner', 'sprite': 'C22', 'stache': True, 'stacheC': '#3a2a22', 'browC': '#3a2a22', 's': .9, 'long': 1.38, 'uniform': U(base='#4a2e20', robe=True, robeOpen=.22, inner='#f2ead8', lapels='#2a1810', vest='#8a6a3a', bowtie='#8a1e2a', watch='#e2b23c', pocketSquare='#f2ead8', flower='#c0283a')},
 {'id': 'staff', 'sprite': 'C23', 's': .84, 'long': 1.32, 'uniform': U(base='#5a6068', collar='shirt', apron='#3a4048', pocket='chest4', idBadge='#2a6ab0', belt='#2a2a2e')},
 {'id': 'expert', 'sprite': 'C24', 'glasses2D': True, 'glassesC': '#b8862a', 'earrings': '#f4f1e8', 's': .82, 'long': 1.36, 'uniform': U(base='#ecebf0', robe=True, robeOpen=.2, inner='#4a5a7a', lapels='#d6d6de', pocket='chest', idBadge='#7a3ab0', collar='vee')},
 {'id': 'lady1', 'sprite': 'C25', 'earrings': '#f4f1e8', 's': .82, 'long': 1.46, 'uniform': U(base='#3a5a9a', flare=.32, waistAt=.42, skirt='#34528e', pearls='#f4f1e8', stole='#f2ece0')},
 {'id': 'lady2', 'sprite': 'C26', 'earrings': '#e2b23c', 's': .82, 'long': 1.46, 'uniform': U(base='#a8242e', flare=.32, waistAt=.42, skirt='#96202a', pearls='#f4f1e8', sash='#e2b23c')},
 {'id': 'gent1', 'sprite': 'C27', 'stache': True, 'stacheC': '#2a2a30', 's': .88, 'long': 1.38, 'uniform': U(base='#1a1a20', robe=True, robeOpen=.22, inner='#f2f2f2', lapels='#0e0e12', bowtie='#0e0e12', pocketSquare='#f2f2f2', watch='#d9a93a')},
 {'id': 'gent2', 'sprite': 'C28', 'beard': '#c8c4bc', 'monocle': True, 'monocleC': '#c8c8d0', 's': .88, 'long': 1.38, 'uniform': U(base='#20202a', robe=True, robeOpen=.22, inner='#f2f2f2', lapels='#0e0e12', bowtie='#8a1e2a', flower='#f2f2f2')},
 {'id': 'lady3', 'sprite': 'C30', 'glasses2D': True, 'glassesC': '#3a3a44', 'earrings': '#e2b23c', 's': .8, 'long': 1.44, 'uniform': U(base='#2e6a4a', flare=.3, waistAt=.42, skirt='#285e42', pearls='#e2b23c')},
 {'id': 'gent3', 'sprite': 'C31', 'stache': True, 'stacheC': '#6a4a2a', 's': .88, 'long': 1.38, 'uniform': U(base='#3a2a22', robe=True, robeOpen=.2, inner='#efe6d2', lapels='#24180f', vest='#6a5a2a', tie='#2a4a6a', watch='#d9a93a')},
 {'id': 'lady4', 'sprite': 'C32', 'earrings': '#f4f1e8', 's': .8, 'long': 1.46, 'uniform': U(base='#5a2a7a', flare=.34, waistAt=.42, skirt='#50246e', stole='#e8dcc8', pearls='#f4f1e8')},
 {'id': 'gent4', 'sprite': 'C33', 'beard': '#e8e6e0', 'glasses2D': True, 's': .86, 'long': 1.36, 'uniform': U(base='#2a2a34', robe=True, robeOpen=.22, inner='#f2f2f2', lapels='#16161c', bowtie='#2a4a8a', pocketSquare='#2a4a8a')},
 {'id': 'guard', 'sprite': 'C29', 's': .9, 'long': 1.36, 'uniform': U(base='#1f2c4a', belt='#121018', collar='shirt', tie='#121018', badge='star', radio=True, pocket='chest4', buttons=4)}]
p = {'title': 'THE EMPTY FRAME', 'vo': 'vo.wav', 'tail': 1.6, 'silence_db': -35, 'silence_min': .2, 'lines': L, 'cast': cast, 'labels': [],
     'cover': {'sub': 'THE EMPTY FRAME', 'l1': 'ภาพที่หายไป', 'l2': 'จากห้องปิดตาย'},
     'post': {'title': 'THE EMPTY FRAME ภาพวาดที่หายไปจากห้องปิดตาย', 'hook': 'ไฟดับแค่ 3 วินาที… ภาพราคา 10 ล้านหายไปจากห้องที่ล็อกทุกบาน', 'series': 'THE EMPTY FRAME', 'part': 'คดีที่ 1',
              'tags': ['นักสืบ', 'สืบสวน', 'ปริศนา', 'การ์ตูน', 'เรื่องเล่า'], 'question': 'คุณจะสังเกตเห็นความผิดปกตินี้ก่อนนักสืบหรือเปล่า? 👇'},
     'endCard': {'text': 'คุณจับได้ก่อนนักสืบไหม?', 'sub': 'THE EMPTY FRAME', 'dur': 1.6},
     'captions': {'style': 'story', 'anim': 'pop', 'hiStyle': 'color', 'y': 1250}, 'hiWords': ['นักสืบ', 'UV', 'แกลเลอรี']}
json.dump(p, open('project.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print(len(L), 'lines')
