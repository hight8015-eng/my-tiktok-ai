# python tools/cut_faces.py  -> references/expressions/faces/<sheet>_<row-key>_<w1..w5|m1..m5>.png + faces.json + contact sheet
# The user's expression sheets (5 sheets x 5 emotion rows x 10 faces: women w1-w5 left, men m1-m5 right). Faces are found as the big
# ivory blobs, sorted into rows and columns, and cut with their hair, hands and effects (a fixed box around each face centre).
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); EX = os.path.join(ROOT, 'references', 'expressions'); OUT = os.path.join(EX, 'faces')
os.makedirs(OUT, exist_ok=True)
ROWS = {  # the user's Thai row labels -> keys
    'sheet1': [('smug', 'หน้าว เหนื่อว'), ('tongue_shameless', 'แลบลิ้น ทำหน้าด้าน'), ('sulky_lol_stunned', 'หน้างอน ฮา เหวอ'), ('teasing', 'กวนโอ๊ย'), ('bloodlust', 'คลั่งเลือด บ้าคลั่ง')],
    'sheet2': [('gloat', 'สะใจ สะใจ'), ('insane', 'บ้าคลั่ง จิตหลุด'), ('cruel_glare', 'โหดตา กดขี่'), ('schadenfreude', 'สะใจเมื่อเห็นคนล้ม กลั้นแกล้ง'), ('bloodlust2', 'คลั่งเลือด บ้าคลั่ง')],
    'sheet3': [('sleepy_tired', 'ง่วง/เหนื่อย'), ('hurt_sick', 'เจ็บ/ป่วย'), ('sly', 'เจ้าเล่ห์'), ('lovestruck', 'หลงรัก'), ('annoyed_indifferent', 'หมั่นไส้ ไม่สนใจ')],
    'sheet4': [('happy', 'สุข'), ('sad', 'โศก'), ('angry', 'โกรธ'), ('afraid', 'กลัว'), ('misc', 'อื่นๆ')],
    'sheet5': [('blank', 'หน้านิ่ง'), ('normal', 'หน้าปกติ'), ('stressed', 'ตึงเครียด'), ('sad_angry', 'เศร้า/โกรธ'), ('afraid_misc', 'กลัว/อื่นๆ')],
}
index = []; tiles = []
for sheet, rows in ROWS.items():
    im = Image.open(os.path.join(EX, sheet + '.jpg')).convert('RGB'); a = np.asarray(im).astype(int)
    # the 5 sheets share one layout (1376 x 768): measured face centres
    rcent = [103, 250, 396, 541, 688]; ccent = [140, 262, 384, 506, 630, 788, 914, 1040, 1166, 1293]
    for ri, (key, th) in enumerate(rows):
        for ci in range(10):
            cy, cx = rcent[ri], ccent[ci]; box = (int(cx - 66), int(cy - 70), int(cx + 66), int(cy + 66))
            tile = im.crop(box); who = ('w%d' % (ci + 1)) if ci < 5 else ('m%d' % (ci - 4))
            fn = f'{sheet}_{key}_{who}.png'; tile.save(os.path.join(OUT, fn))
            index.append(dict(file=fn, sheet=sheet, row=key, thai=th, who=who, center=[round(float(cx)), round(float(cy))])); tiles.append(tile)
json.dump(index, open(os.path.join(EX, 'faces.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
# contact sheet: one row per emotion, 10 faces each
W = 132; sh = Image.new('RGB', (W * 10, W * len(index) // 10), (20, 24, 28))
for i, t in enumerate(tiles): sh.paste(t.resize((W, W)), ((i % 10) * W, (i // 10) * W))
sh.save(os.path.join(EX, 'all_faces_contact.jpg'), quality=85); print('faces', len(index))
