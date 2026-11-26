"""
Steps 3 + 4: clean up and simplify the materials of a generated .glb in Blender (headless).

  blender -b -P blender_cleanup.py -- in.glb out.glb --tris 15000 --pivot base

- decimates to the triangle budget
- recalculates normals, removes doubles
- moves the origin (base | center | floor-front | spine-left)
- strips PBR: keeps only base colour (texture or flat), metallic 0, roughness 1,
  no normal/ORM maps (smaller files; the scene supplies lighting and reflections)
- merges materials that share the same base-colour image or colour
"""
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
src, dst = argv[0], argv[1]
tris = int(argv[argv.index("--tris") + 1]) if "--tris" in argv else 15000
pivot = argv[argv.index("--pivot") + 1] if "--pivot" in argv else "base"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]

# one object makes decimation and pivots predictable
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# clean + normals
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")

# decimate to budget
current = sum(len(p.vertices) - 2 for p in obj.data.polygons)
if current > tris:
    mod = obj.modifiers.new("decimate", "DECIMATE")
    mod.ratio = tris / current
    bpy.ops.object.modifier_apply(modifier=mod.name)
print(f"triangles: {current} -> {sum(len(p.vertices) - 2 for p in obj.data.polygons)}")

# pivot
bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
centre = (mn + mx) / 2
# Blender is Z-up; glTF export converts to Y-up. "front" = -Y in Blender = +Z in three.js
target = {
    "base": Vector((centre.x, centre.y, mn.z)),
    "center": centre,
    "floor-front": Vector((centre.x, mn.y, mn.z)),
    "spine-left": Vector((mn.x, centre.y, centre.z)),  # book hinge on the spine edge
}[pivot]
bpy.context.scene.cursor.location = target
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
obj.location = (0, 0, 0)

# simplify materials
seen = {}
for slot in obj.material_slots:
    mat = slot.material
    if not mat or not mat.use_nodes:
        continue
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        continue
    for name in ("Metallic", "Roughness", "Normal", "Emission Color", "Specular IOR Level"):
        sock = bsdf.inputs.get(name)
        if sock:
            for l in list(sock.links):
                links.remove(l)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 1.0
    for n in list(nodes):
        if n.type == "NORMAL_MAP":
            nodes.remove(n)
    base = bsdf.inputs["Base Color"]
    key = base.links[0].from_node.image.name if base.links and hasattr(base.links[0].from_node, "image") else tuple(base.default_value)
    if key in seen:
        slot.material = seen[key]
    else:
        seen[key] = mat

bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_apply=True, export_yup=True)
print(f"wrote {dst}")
