# Face and expression library (the user's own sheets)

- **Sheets:** `references/expressions/sheet1-5.jpg`, each 1376 × 768. The user sent 6 images; two were the same sheet.
- **Layout per sheet:** 5 emotion rows. Women are the left 5 columns (w1–w5), men the right 5 (m1–m5).
- **Faces:** 250 faces are cut into `references/expressions/faces/<sheet>_<row>_<who>.png`. The index is `faces.json` and the overview is `all_faces_contact.jpg`.

## Rows (the user's Thai labels → key)

| Sheet | Rows |
|---|---|
| 1 | หน้าว เหนื่อว `smug` · แลบลิ้น ทำหน้าด้าน `tongue_shameless` · หน้างอน ฮา เหวอ `sulky_lol_stunned` · กวนโอ๊ย `teasing` · คลั่งเลือด บ้าคลั่ง `bloodlust` |
| 2 | สะใจ `gloat` · บ้าคลั่ง จิตหลุด `insane` · โหดตา กดขี่ `cruel_glare` · สะใจเมื่อเห็นคนล้ม กลั้นแกล้ง `schadenfreude` · คลั่งเลือด `bloodlust2` |
| 3 | ง่วง/เหนื่อย `sleepy_tired` · เจ็บ/ป่วย `hurt_sick` · เจ้าเล่ห์ `sly` · หลงรัก `lovestruck` · หมั่นไส้ ไม่สนใจ `annoyed_indifferent` |
| 4 | สุข `happy` · โศก `sad` · โกรธ `angry` · กลัว `afraid` · อื่นๆ `misc` |
| 5 | หน้านิ่ง `blank` · หน้าปกติ `normal` · ตึงเครียด `stressed` · เศร้า/โกรธ `sad_angry` · กลัว/อื่นๆ `afraid_misc` |

## How the faces are drawn (what to copy)

### Head
- A round, pale ball with a thick, slightly rough dark outline. **No ears**: only a few men show ears, and the user asked to remove them.
- Soft pink blush ovals under the eyes. Light pencil hatching on the cheeks or under the eyes when tired, shamed or sick.

### Hair
- Dark, cap-like hair with a soft fringe.
- **Women:** long hair parted in the middle that frames the face (braids, a bun, a bob).
- **Men:** short hair, coloured black, navy or brown.

### Women
- **Eyes:** almond or cat-shaped, with a thick upper lash line and 1–2 flicks at the outer corner. Grey or black irises with a white highlight.
- **Brows:** thin and arched.
- **Nose:** a small outlined triangle, pale or pink.
- **Mouth:** small. A smile, a toothy grin, or fangs.

### Men
- **Nose:** a big red ball with a dark shade and a white highlight.
- **Eyes:** round or oval with black pupils.
- **Brows:** heavy when angry.
- **Mouth:** a wide toothy grin, fangs, or a frown.

### The emotion is carried by the whole face, not only the mouth

| Signal | Used for |
|---|---|
| **Face tint** | red: angry, bloodlust, embarrassed; blue: fear, shock; green: sick; dark grey or black: evil, the red eyes in shadow |
| **Aura behind the head** | red or orange flames: rage; purple or black smoke: evil, smug; teal: calm; sparkles: Liora and the happy faces |
| **Eyes** | crescents (laugh), half-lidded (smug, sleepy), tiny dots (shock), spirals (dizzy), hearts (love), glowing red (villain), tears, wet shine |
| **Mouth** | tongue out, fangs, gritted teeth, wavy (nervous), open "O", drool, a puff of breath |
| **Extras** | sweat drop, anger vein, "?" / "!", zzz, tears, bandage, plaster, ice bag, thermometer, a hand at the mouth, cheek or head, a scarf |

## Use
1. Pick each character's face set from their column (hair type and gender).
2. Every expression in a script maps to one row key.
3. The engine's expressions (chars.js `EX`) and the SVG reconstruction both take their eyes, brows, mouths, tints and extras from these faces.
