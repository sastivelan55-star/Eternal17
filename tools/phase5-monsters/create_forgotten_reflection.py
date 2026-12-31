"""Blender procedural generator for Forgotten Reflection (Phase 5)."""
import sys

def build_forgotten_reflection(output_path: str) -> None:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.24, depth=1.82, location=(0, 0.91, 0))
    bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB")

if __name__ == "__main__":
    if "--" in sys.argv:
        build_forgotten_reflection(sys.argv[sys.argv.index("--") + 1])
