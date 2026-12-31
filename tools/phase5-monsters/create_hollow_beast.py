"""Blender procedural generator for Hollow Beast (Phase 5).
Run with: blender --background --factory-startup --python create_hollow_beast.py -- out.glb
"""
import sys

def build_hollow_beast(output_path: str) -> None:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0.88, 0))
    arm = bpy.context.active_object
    arm.name = "HollowBeastRig"
    bpy.ops.mesh.primitive_cube_add(size=0.65, location=(0, 0.88, 0))
    body = bpy.context.active_object
    body.name = "HollowBeastMesh"
    body.scale = (0.55, 0.55, 1.35)
    bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB")

if __name__ == "__main__":
    if "--" in sys.argv:
        build_hollow_beast(sys.argv[sys.argv.index("--") + 1])
