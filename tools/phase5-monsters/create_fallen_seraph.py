"""Blender procedural generator for Fallen Seraph (Phase 5)."""
import sys

def build_fallen_seraph(output_path: str) -> None:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.28, depth=2.3, location=(0, 1.15, 0))
    bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB")

if __name__ == "__main__":
    if "--" in sys.argv:
        build_fallen_seraph(sys.argv[sys.argv.index("--") + 1])
