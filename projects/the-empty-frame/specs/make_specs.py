# THE EMPTY FRAME: the five set specs (storyboard images = the look): auction hall, storage room, security office, expert's lab, records office
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
P = 'the-empty-frame'
def save(n, S): json.dump(S, open(n + '.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

hall = {"name": "ef_hall", "project": P, "type": "interior", "brief": "a grand auction hall at night (storyboard): tall arched windows with stars, chandeliers, gold frames on warm walls, red velvet curtains, EXIT signs, rows of guest chairs, the auction table with the star painting in the middle, a podium",
        "genre": "detective mystery", "style": "toon_ink storybook", "era": "classic 1900s elegance", "time": "night", "weather": "none", "mood": "warm gold light, then suspense", "density": "high",
        "room": {"size": [18, 7, 16], "z0": -8, "floor": "WoodFloor051", "walls": "Plaster007", "ceiling": "Plaster007", "tint": "#c9a98a", "tex_tile": 3},
        "world": {"color": "#1a1420", "strength": 0.3}, "lanes": [[-1.4, -5.4, 1.4, 7.4]], "layers": []}
L = hall["layers"]
for x in (-5.5, 0, 5.5):
    L += [{"layer": 1, "kind": "box", "name": f"win{int(x)}_emit", "size": [2.6, 4.2, .06], "pos": [x, 3.6, -7.95], "color": "#1d2a55", "emit": 0.6, "albedo": "#0a0f20", "nobevel": True},
          {"layer": 1, "kind": "box", "name": f"winframe{int(x)}", "size": [2.9, .16, .14], "pos": [x, 5.75, -7.9], "color": "#e8dcc0"},
          {"layer": 1, "kind": "box", "name": f"winmul{int(x)}", "size": [.1, 4.2, .12], "pos": [x, 3.6, -7.9], "color": "#e8dcc0"},
          {"layer": 1, "kind": "box", "name": f"winmulh{int(x)}", "size": [2.6, .1, .12], "pos": [x, 3.8, -7.9], "color": "#e8dcc0"}]
for x in (-8.4, -2.8, 2.8, 8.4): L.append({"layer": 1, "kind": "box", "name": f"pillar{x}", "size": [.7, 7, .7], "pos": [x, 3.5, -7.6], "color": "#e6d8bc"})
for x in (-7.4, 7.4): L.append({"layer": 2, "kind": "box", "name": f"curtain{x}", "size": [1.4, 6.4, .3], "pos": [x, 3.2, -7.5], "color": "#8a1e2a", "rough": .9})
L += [{"layer": 2, "kind": "box", "name": "exit_l_emit", "size": [.06, .35, .9], "pos": [-8.9, 4.6, 2.0], "color": "#3dff7a", "emit": 1.0, "albedo": "#0a1a0e"},
      {"layer": 2, "kind": "box", "name": "exit_r_emit", "size": [.06, .35, .9], "pos": [8.9, 4.6, 2.0], "color": "#ff3a3a", "emit": 1.0, "albedo": "#1a0a0a"},
      {"layer": 2, "kind": "box", "name": "door_l", "size": [.12, 3.2, 1.8], "pos": [-8.95, 1.6, 2.0], "color": "#5a3826"},
      {"layer": 2, "kind": "box", "name": "door_r", "size": [.12, 3.2, 1.8], "pos": [8.95, 1.6, 2.0], "color": "#5a3826"},
      {"layer": 2, "kind": "box", "name": "stage", "size": [9, .3, 4], "pos": [0, .15, -5.6], "color": "#4a2c20", "rough": .4},
      {"layer": 2, "kind": "box", "name": "rug", "size": [3, .02, 12], "pos": [0, .01, 1.5], "color": "#8a2230", "rough": .95},
      {"layer": 2, "kind": "box", "name": "auction_table", "size": [3.2, .9, 1.2], "pos": [0, .75, -5.2], "color": "#6a4028", "rough": .5},
      {"layer": 2, "kind": "box", "name": "podium", "size": [.9, 1.2, .7], "pos": [-3.2, .9, -5.4], "color": "#5a3424"},
      {"layer": 3, "kind": "place", "need": "fancy_picture_frame_01", "at": [[0, 1.2, -5.4]], "ry": 0, "height": 1.3, "mount": True},
      {"layer": 3, "kind": "place", "need": "fancy_picture_frame_02", "at": [[-8.85, 2.2, -3.5], [-8.85, 2.2, 6.0], [8.85, 2.2, -3.5], [8.85, 2.2, 6.0]], "ry_list": [90, 90, -90, -90], "height": 1.4, "mount": True},
      {"layer": 3, "kind": "place", "need": "hanging_picture_frame_01", "at": [[-8.85, 2.4, -0.8], [8.85, 2.4, -0.8], [-8.85, 2.4, 3.4], [8.85, 2.4, 3.4]], "ry_list": [90, 90, -90, -90], "height": 1.2, "mount": True},
      {"layer": 3, "kind": "ceiling", "need": "Chandelier_01", "points": [[0, 0, -3], [-5, 0, 2.5], [5, 0, 2.5]], "height": 1.6},
      {"layer": 3, "kind": "rows", "need": "painted_wooden_chair_01", "from": [-6.5, 0, 0.5], "to": [-2.2, 0, 0.5], "count": 4, "ry": 180},
      {"layer": 3, "kind": "rows", "need": "painted_wooden_chair_01", "from": [2.2, 0, 0.5], "to": [6.5, 0, 0.5], "count": 4, "ry": 180},
      {"layer": 3, "kind": "rows", "need": "painted_wooden_chair_01", "from": [-6.5, 0, 2.4], "to": [-2.2, 0, 2.4], "count": 4, "ry": 180},
      {"layer": 3, "kind": "rows", "need": "painted_wooden_chair_01", "from": [2.2, 0, 2.4], "to": [6.5, 0, 2.4], "count": 4, "ry": 180},
      {"layer": 3, "kind": "place", "need": "brass_vase_01", "at": [[-4.2, .3, -5.6], [4.2, .3, -5.6]], "height": .8},
      {"layer": 3, "kind": "place", "need": "bronze_whale_statue", "at": [[-7.6, 0, 5.6]], "ry": 45, "height": 1.1},
      {"layer": 3, "kind": "place", "need": "antique_ceramic_vase_01", "at": [[7.6, 0, 5.6], [7.6, 0, -5.0], [-7.6, 0, -5.0]], "height": 1.0}]
hall["practicals"] = [{"pos": [0, 5.6, -3], "color": "#ffd9a0", "power": 260}, {"pos": [-5, 5.6, 2.5], "color": "#ffd9a0", "power": 200}, {"pos": [5, 5.6, 2.5], "color": "#ffd9a0", "power": 200}, {"pos": [0, 3, -4.2], "color": "#ffe6b8", "power": 120, "engine_power": 1.4}]
hall["cams"] = [{"name": "cam_door", "pos": [0, 2.0, 7.4], "look": [0, 1.8, -6]}]
save('hall', hall)

save('storage', {"name": "ef_storage", "project": P, "type": "interior", "brief": "the gallery storage room (storyboard ep02): wooden crates stacked high, frames leaning on walls, dust sheets, shelves of boxes, an old cabinet in the corner (the original hidden behind it), one hanging bulb",
 "genre": "detective mystery", "style": "toon_ink storybook", "era": "classic", "time": "night", "weather": "none", "mood": "dusty, warm single bulb", "density": "ultra",
 "room": {"size": [10, 4, 10], "z0": -5, "floor": "WoodFloor064", "walls": "Bricks105", "ceiling": "Plaster007", "tint": "#a8907a", "tex_tile": 2.5},
 "world": {"color": "#120e0c", "strength": 0.2}, "lanes": [[-1.0, -2.5, 1.0, 4.8]],
 "layers": [{"layer": 2, "kind": "place", "need": "vintage_cabinet_01", "at": [[3.2, 0, -4.4]], "ry": 0, "height": 2.1},
  {"layer": 2, "kind": "place", "need": "painted_wooden_cabinet_02", "at": [[-3.6, 0, -4.4]], "ry": 0, "height": 1.9},
  {"layer": 2, "kind": "along_wall", "need": ["Shelf_01", "worn_metal_rack"], "wall": "left", "count": 3, "height": 2.0},
  {"layer": 3, "kind": "scatter", "need": ["wooden_crate_01", "wooden_crate_02", "old_military_crate"], "rect": [1.4, -3.4, 4.7, 4.6], "count": 9},
  {"layer": 3, "kind": "scatter", "need": ["wooden_crate_02", "wooden_crate_01"], "rect": [-4.0, -3.6, -1.3, 4.6], "count": 5},
  {"layer": 3, "kind": "place", "need": "hanging_picture_frame_02", "at": [[-2.4, 0, -4.7], [-1.6, 0, -4.75], [4.7, 0, 1.0]], "ry_list": [8, -6, -80], "height": 1.1},
  {"layer": 3, "kind": "place", "need": "fancy_picture_frame_02", "at": [[1.4, 0, -4.7]], "ry": 4, "height": 1.2},
  {"layer": 3, "kind": "box", "name": "sheet_a", "size": [1.2, 1.3, .9], "pos": [-3.9, .65, 2.6], "color": "#d8d2c4", "rough": .95},
  {"layer": 3, "kind": "box", "name": "sheet_b", "size": [.8, 1.6, .7], "pos": [3.9, .8, 3.6], "color": "#cfc8b8", "rough": .95},
  {"layer": 4, "kind": "on_surfaces", "need": ["cardboard_box_01"], "target": "Shelf_01", "height": .28, "fill": .8},
  {"layer": 4, "kind": "on_surfaces", "need": ["cardboard_box_01"], "target": "worn_metal_rack", "height": .3, "fill": .8},
  {"layer": 3, "kind": "ceiling", "need": "pull_chain_light_socket", "points": [[0, 0, 0]], "drop": .3}],
 "practicals": [{"pos": [0, 3.3, 0], "color": "#ffcf90", "power": 140, "engine_power": 1.5}], "cams": [{"name": "cam_door", "pos": [0, 1.6, 4.6], "look": [0, 1.2, -4]}]})

save('cctv', {"name": "ef_cctv", "project": P, "type": "interior", "brief": "the gallery security office: a desk with old CRT monitors replaying the hall, a small wall of screens, filing cabinets, a desk lamp",
 "genre": "detective mystery", "style": "toon_ink storybook", "era": "classic-modern", "time": "night", "weather": "none", "mood": "dim, blue screen light", "density": "high",
 "room": {"size": [7, 3.4, 6], "z0": -3, "floor": "WoodFloor064", "walls": "Plaster007", "ceiling": "Plaster007", "tint": "#8a8ea8", "tex_tile": 2.5},
 "world": {"color": "#0e1018", "strength": 0.15}, "lanes": [[-.8, -1.6, .8, 2.6]],
 "layers": [{"layer": 2, "kind": "screens", "x": -2.4, "y": 1.2, "z": -2.97, "cols": 5, "rows": 3},
  {"layer": 2, "kind": "place", "need": "metal_office_desk", "at": [[0, 0, -2.2]], "ry": 0},
  {"layer": 3, "kind": "place", "need": "television_02", "at": [[-.55, .79, -2.4], [.45, .79, -2.4]], "ry": 0},
  {"layer": 3, "kind": "place", "need": "desk_lamp_arm_01", "at": [[.85, .79, -2.1]], "height": .5},
  {"layer": 3, "kind": "place", "need": "SchoolChair_01", "at": [[0, 0, -1.2]], "ry": 180},
  {"layer": 3, "kind": "along_wall", "need": ["drawer_cabinet", "vintage_cabinet_01"], "wall": "right", "count": 2, "height": 1.8},
  {"layer": 4, "kind": "scatter", "need": ["cardboard_box_01"], "rect": [-3.3, 1.0, -1.2, 2.8], "count": 3},
  {"layer": 5, "kind": "place", "need": "clipboard", "at": [[-.1, .79, -1.95]], "ry": 20}],
 "practicals": [{"pos": [0, 1.4, -2.6], "color": "#7fb8ff", "power": 60, "engine_power": 1.5}, {"pos": [.85, 1.4, -2.0], "color": "#ffcf90", "power": 40}], "cams": [{"name": "cam_door", "pos": [0, 1.5, 2.6], "look": [0, 1.2, -3]}]})

save('lab', {"name": "ef_lab", "project": P, "type": "interior", "brief": "an art expert's restoration lab: the suspect painting on a stand under a UV lamp, a workbench with a vintage microscope, desk lamp, magnifying glass, shelves of bottles",
 "genre": "detective mystery", "style": "toon_ink storybook", "era": "classic", "time": "night", "weather": "none", "mood": "dark room, purple UV glow", "density": "high",
 "room": {"size": [8, 3.6, 7], "z0": -3.5, "floor": "WoodFloor051", "walls": "Plaster007", "ceiling": "Plaster007", "tint": "#7d7a98", "tex_tile": 2.5},
 "world": {"color": "#0d0b14", "strength": 0.12}, "lanes": [[-.9, -1.5, .9, 3.2]],
 "layers": [{"layer": 2, "kind": "box", "name": "stand", "size": [1.6, 1.0, .25], "pos": [0, .5, -2.6], "color": "#3a2a20"},
  {"layer": 2, "kind": "place", "need": "fancy_picture_frame_01", "at": [[0, 1.0, -2.6]], "height": 1.1, "mount": True},
  {"layer": 2, "kind": "box", "name": "workbench", "size": [2.4, .9, .9], "pos": [-2.4, .45, -1.2], "color": "#5a3c28"},
  {"layer": 3, "kind": "place", "need": "vintage_microscope", "at": [[-2.8, .9, -1.25]], "height": .45},
  {"layer": 3, "kind": "place", "need": "desk_lamp_arm_01", "at": [[-1.6, .9, -1.4]], "height": .5},
  {"layer": 3, "kind": "place", "need": "magnifying_glass_01", "at": [[-2.1, .9, -.95]], "height": .06},
  {"layer": 3, "kind": "along_wall", "need": ["Shelf_01", "vintage_cabinet_01"], "wall": "right", "count": 3, "height": 2.0},
  {"layer": 4, "kind": "on_surfaces", "need": ["wine_bottles_01"], "target": "Shelf_01", "height": .3, "fill": .7}],
 "practicals": [{"pos": [0, 2.2, -1.4], "color": "#a25bff", "power": 90, "engine_power": 1.8}, {"pos": [-1.6, 1.5, -1.3], "color": "#ffd9a8", "power": 50}], "cams": [{"name": "cam_door", "pos": [0, 1.5, 3.2], "look": [0, 1.2, -3]}]})

save('records', {"name": "ef_records", "project": P, "type": "interior", "brief": "the gallery office / records room: a heavy wooden desk with transfer documents, drawer cabinets of files, a lamp, paintings on the wall, a night window",
 "genre": "detective mystery", "style": "toon_ink storybook", "era": "classic", "time": "night", "weather": "none", "mood": "warm lamp, paperwork, suspicion", "density": "high",
 "room": {"size": [8, 3.6, 7], "z0": -3.5, "floor": "WoodFloor064", "walls": "Plaster007", "ceiling": "Plaster007", "tint": "#b89a7e", "tex_tile": 2.5},
 "world": {"color": "#120e0c", "strength": 0.15}, "lanes": [[-.9, -1.2, .9, 3.2]],
 "layers": [{"layer": 1, "kind": "box", "name": "win_emit", "size": [1.6, 1.8, .06], "pos": [2.4, 1.9, -3.45], "color": "#1d2a55", "emit": .6, "albedo": "#0a0f20"},
  {"layer": 2, "kind": "box", "name": "desk", "size": [2.2, .8, 1.0], "pos": [0, .4, -2.3], "color": "#4a2c1c"},
  {"layer": 2, "kind": "along_wall", "need": ["drawer_cabinet", "vintage_wooden_drawer_01"], "wall": "left", "count": 3, "height": 1.8},
  {"layer": 3, "kind": "place", "need": "desk_lamp_arm_01", "at": [[.8, .8, -2.5]], "height": .5},
  {"layer": 3, "kind": "place", "need": "office_notepads", "at": [[-.2, .8, -2.2]]},
  {"layer": 3, "kind": "place", "need": "clipboard", "at": [[.3, .8, -2.0]], "ry": -15},
  {"layer": 3, "kind": "place", "need": "hanging_picture_frame_02", "at": [[-1.6, 1.7, -3.45], [3.9, 1.7, 0.0]], "ry_list": [0, -90], "height": .9, "mount": True},
  {"layer": 3, "kind": "place", "need": "painted_wooden_chair_02", "at": [[0, 0, -1.5]], "ry": 180}],
 "practicals": [{"pos": [.8, 1.4, -2.4], "color": "#ffcf90", "power": 70, "engine_power": 1.4}, {"pos": [0, 3.2, 0], "color": "#ffe0b0", "power": 70}], "cams": [{"name": "cam_door", "pos": [0, 1.5, 3.2], "look": [0, 1.2, -3]}]})
print('specs ok')
