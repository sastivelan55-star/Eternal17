"""Optional Blender refinement. blender -b --factory-startup --python-exit-code 1 -P tools/phase4-weapons/export_weapons.py"""
from pathlib import Path
import bpy
import bmesh

library = Path(__file__).resolve().parents[2] / 'public/assets/weapon-library'
for source in library.glob('*/weapon.glb'):
    out = source.with_name('refined.glb')
    if out.exists():
        raise FileExistsError(out)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    assert bpy.data.objects.get('right')
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH':
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.000001)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
    assert bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_extras=True, export_yup=True) == {'FINISHED'}
