# v9 Blender animation -> engine: bake a CLOTH simulation and export it as a vertex cache the three.js engine plays (v9.js vcache()).
#   blender -b -P blender/vcache_cloth.py -- <out.json> [--preset sheet_pull] [--frames 60]
# Preset sheet_pull: a dust sheet draped over a framed painting leaning on a wall is grabbed low on its front and pulled off towards
# the camera, sliding over the top edge and falling into a heap. Two passes:
#   pass 1 drapes a flat sheet over the painting (no pins) and freezes that draped shape as the new mesh;
#   pass 2 pins a handful of front vertices to a Hook empty whose keyed path is the "hand", and simulates the pull.
# Coordinates: engine (x, y, z) = Blender (x, -y, z) swapped to Y-up: engine = (bx, bz, -by). Local frame: painting centre (0, .55, 0),
# its face towards engine +z (the camera side), the wall behind at engine z = -.14.
import bpy, bmesh, sys, json, math, base64, struct
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; NF = int(a[a.index('--frames') + 1]) if '--frames' in a else 60
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30
B = lambda x, y, z: (x, -z, y)                       # engine -> Blender location
def collider(name, size, loc, rot=(0, 0, 0), outer=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size; o.rotation_euler = rot
    bpy.ops.object.transform_apply(scale=True, rotation=True); o.modifiers.new('col', 'COLLISION'); o.collision.thickness_outer = outer; o.collision.cloth_friction = 8; return o
# painting (with its frame) leaning back 7 deg, the floor, the wall/cabinet behind it
collider('painting', (1.14, .1, .94), B(0, .55, 0), (-.12, 0, 0))
collider('floor', (6, 6, .1), B(0, -.05, 0))
collider('wall', (6, .1, 3), B(0, 1.5, -.2))
def cloth_on(o, pin=None):
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 10; s.mass = .22; s.air_damping = 1.2
    s.tension_stiffness = 14; s.compression_stiffness = 14; s.shear_stiffness = 6; s.bending_stiffness = .25
    c = m.collision_settings; c.collision_quality = 4; c.distance_min = .008; c.use_self_collision = False; c.friction = 6
    if pin: s.vertex_group_mass = pin; s.pin_stiffness = 1
    m.point_cache.frame_start = 1; m.point_cache.frame_end = 400; return m
# pass 1: drape
bpy.ops.mesh.primitive_grid_add(x_subdivisions=30, y_subdivisions=30, size=1.55, location=B(0, 1.12, .3)); sh = bpy.context.object; sh.name = 'sheet'
cloth_on(sh)
for f in range(1, 56): sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(sh.evaluated_get(dg)); mw = sh.matrix_world.copy()
bpy.data.objects.remove(sh, do_unlink=True)
me.transform(mw); d = bpy.data.objects.new('sheet2', me); sc.collection.objects.link(d)   # identity object matrix: the hook below then moves its pinned verts by exactly the hand's offset
# pass 2: the hand grabs the lowest front cluster and pulls (engine +z = towards the camera, then aside and down)
W = [(i, v.co.copy()) for i, v in enumerate(me.vertices)]
grab = Vector(B(0.05, .42, .2)); pick = sorted(W, key=lambda q: (q[1] - grab).length)[:10]; idx = [i for i, _ in pick]
vg = d.vertex_groups.new(name='pin'); vg.add(idx, 1.0, 'REPLACE')
bpy.ops.object.empty_add(location=(0, 0, 0)); hand = bpy.context.object; hand.name = 'hand'
hm = d.modifiers.new('hook', 'HOOK'); hm.object = hand; hm.vertex_indices_set(idx)
cloth_on(d, 'pin')
path = [(1, (0, 0, 0)), (8, (0, 0, 0)), (16, (.05, .25, .55)), (24, (.15, .55, 1.0)), (32, (.45, .45, 1.25)), (42, (.75, -.05, 1.3)), (NF + 40, (.78, -.15, 1.3))]
for f, (x, y, z) in path: hand.location = B(x, y, z); hand.keyframe_insert('location', frame=f)
for fc in (hand.animation_data.action.fcurves if hand.animation_data.action and hasattr(hand.animation_data.action, 'fcurves') else []):
    for k in fc.keyframe_points: k.interpolation = 'BEZIER'
frames = []
for f in range(1, NF + 1):
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); ev = d.evaluated_get(dg); em = ev.to_mesh()
    M = ev.matrix_world; fr = []
    for v in em.vertices: p = M @ v.co; fr += [p.x, p.z, -p.y]
    frames.append(fr); ev.to_mesh_clear()
V = len(me.vertices); tri = []
for p in me.polygons:
    vs = list(p.vertices)
    for k in range(1, len(vs) - 1): tri += [vs[0], vs[k], vs[k + 1]]
uv = [0.0] * (V * 2)
if me.uv_layers:
    L = me.uv_layers.active.data
    for p in me.polygons:
        for li in p.loop_indices: vi = me.loops[li].vertex_index; uv[vi * 2], uv[vi * 2 + 1] = L[li].uv[0], L[li].uv[1]
flat = [c for fr in frames for c in fr]; raw = struct.pack(f'<{len(flat)}f', *flat)
json.dump({'verts': V, 'frames': len(frames), 'fps': 30, 'index': tri, 'uv': [round(u, 4) for u in uv], 'color': '#ddd6c6', 'pos': base64.b64encode(raw).decode()}, open(OUT, 'w'))
print('VCACHE', OUT, V, 'verts', len(frames), 'frames', round(len(raw) / 1e6, 2), 'MB')
