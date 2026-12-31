"""Blender procedural generator for Venom Queen (Phase 5)."""
import sys

def build_venom_queen(output_path: str) -> None:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i in range(11):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.52 * (1 - i * 0.06), location=(0, 0.7, i * 0.72))
    bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB")

if __name__ == "__main__":
    if "--" in sys.argv:
        build_venom_queen(sys.argv[sys.argv.index("--") + 1])
