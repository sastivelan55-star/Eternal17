"""Blender procedural generator for Shadow Walker (Phase 5)."""
import sys

def build_shadow_walker(output_path: str) -> None:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.25, depth=1.85, location=(0, 0.925, 0))
    body = bpy.context.active_object
    body.name = "ShadowWalkerBody"
    bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB")

if __name__ == "__main__":
    if "--" in sys.argv:
        build_shadow_walker(sys.argv[sys.argv.index("--") + 1])
