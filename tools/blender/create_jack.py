"""Refine the generated rig and actions without touching any user scene."""
import sys
import bpy
import bmesh

source, destination = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
rig = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
assert len(rig.data.bones) >= 23 and bpy.data.actions
for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    assert obj.find_armature() == rig and len(obj.vertex_groups) > 0
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.dissolve_degenerate(bm, edges=list(bm.edges), dist=0.000001)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.validate()
    obj.data.update()
    for material in obj.data.materials:
        material.use_backface_culling = False
assert bpy.ops.export_scene.gltf(filepath=destination, export_format="GLB",
    export_yup=True, export_skins=True, export_animations=True,
    export_animation_mode="ACTIONS", export_def_bones=False) == {"FINISHED"}
