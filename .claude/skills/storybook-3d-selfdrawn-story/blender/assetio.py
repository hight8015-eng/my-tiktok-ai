# assetio.py (v8.4, M2): bring ONE downloaded asset (glb / gltf / fbx / obj / blend) into the current Blender scene in a known shape.
# Runs inside Blender (imported by build_set.py and asset_prep.py).  Result: one joined mesh object, Z-up metres, armature/animation/empties removed,
# transforms applied, ORIGIN at the bottom centre of its bounding box, optionally scaled to a target height.
import bpy, os
from mathutils import Vector

def _import(f):
    f_l = f.lower()
    if f_l.endswith(('.glb', '.gltf')): bpy.ops.import_scene.gltf(filepath=f)
    elif f_l.endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=f)
    elif f_l.endswith('.obj'): bpy.ops.wm.obj_import(filepath=f)
    elif f_l.endswith('.blend'):
        with bpy.data.libraries.load(f, link=False) as (src, dst): dst.objects = list(src.objects)
        for x in dst.objects:
            if x is not None:
                x.hide_viewport = False; x.hide_set(False) if x.name in bpy.context.view_layer.objects else None
                bpy.context.scene.collection.objects.link(x)
    else: raise ValueError('unsupported asset format: ' + f)

def tris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def world_bbox(ob):
    bpy.context.view_layer.update(); c = [ob.matrix_world @ Vector(v) for v in ob.bound_box]
    return Vector((min(v.x for v in c), min(v.y for v in c), min(v.z for v in c))), Vector((max(v.x for v in c), max(v.y for v in c), max(v.z for v in c)))

def surfaces(ob, min_frac=.25):
    """heights (fractions of the object's height) of flat, upward faces big enough to put things on: shelves, desk tops, table tops"""
    lo, hi = world_bbox(ob); H = max(1e-6, hi.z - lo.z); foot = max(1e-6, (hi.x - lo.x) * (hi.y - lo.y)); acc = {}
    M = ob.matrix_world; R = M.to_3x3()
    for p in ob.data.polygons:
        n = (R @ p.normal).normalized()
        if n.z > .9: z = round(((M @ p.center).z - lo.z) / H, 2); acc[z] = acc.get(z, 0) + p.area
    return sorted(z for z, a in acc.items() if a > min_frac * foot and z > .03)

def load_asset(f, height=None, max_tris=None):
    """-> (object, info). info = {'tris', 'size': [width, height, depth] in engine axes (y-up), 'materials', 'src'}"""
    before = set(bpy.data.objects); imgs0 = set(bpy.data.images); _import(f)
    allnew = [x for x in bpy.data.objects if x not in before]; meshes = [x for x in allnew if x.type == 'MESH']
    if not meshes: raise RuntimeError('ASSET EMPTY ' + f)
    for x in meshes:                                                                 # animation rigs are not wanted in a baked set
        for md in list(x.modifiers):
            if md.type == 'ARMATURE': x.modifiers.remove(md)
    bpy.ops.object.select_all(action='DESELECT')
    for x in meshes: x.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    for x in allnew:
        if x not in meshes: bpy.data.objects.remove(x, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for x in meshes: x.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.object
    if max_tris and tris(ob) > max_tris:                                              # photoscan props (20-40k tris) are far more than a baked toon set needs
        md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = max_tris / tris(ob); bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    lo, hi = world_bbox(ob); ob.data.transform(__import__('mathutils').Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))))
    ob.location = (0, 0, 0); h = hi.z - lo.z
    if height and h > 1e-6: k = height / h; ob.scale = (k, k, k); bpy.ops.object.transform_apply(scale=True)
    lo, hi = world_bbox(ob); d = hi - lo
    miss = [im.name for im in bpy.data.images if im not in imgs0 and im.source == 'FILE' and im.size[0] == 0]
    if miss: print('MISSING TEXTURE', os.path.basename(f), miss)      # a missing image bakes as magenta: say so instead of failing silently
    return ob, {'surfaces': surfaces(ob), 'tris': tris(ob), 'size': [round(d.x, 3), round(d.z, 3), round(d.y, 3)], 'materials': len(ob.data.materials), 'src': os.path.basename(f)}
