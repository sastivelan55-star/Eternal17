"""Blender procedural generator for Stone Guardian (Phase 5)."""
import sys

def build_stone_guardian(output_path: str) -> None:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 2.1, 0))
    torso = bpy.context.active_object
    torso.name = "StoneGuardianTorso"
    torso.scale = (1.65, 1.8, 1.05)
    bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB")

if __name__ == "__main__":
    if "--" in sys.argv:
        build_stone_guardian(sys.argv[sys.argv.index("--") + 1])
