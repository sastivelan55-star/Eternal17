import addon_utils
addon_utils.enable("bl_ext.blender_org.mpfb")
import bpy
import sys
import json
from pathlib import Path
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from bl_ext.blender_org.mpfb.services.exportservice import ExportService
from bl_ext.blender_org.mpfb.services.objectservice import ObjectService
from bl_ext.blender_org.mpfb.entities.objectproperties import HumanObjectProperties

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if len(args) != 1:
    raise ValueError("Pass one JSON profile after --")
cfg = json.loads(Path(args[0]).read_text(encoding="utf-8"))
skin = Path(cfg["skin"])
assets = [(Path(a["path"]), a["type"]) for a in cfg["assets"]]
missing = [str(p) for p in [skin] + [a[0] for a in assets] if not p.is_file()]
if missing: raise FileNotFoundError(", ".join(missing))
out = Path(args[0]).resolve().parent / "generated" / cfg["name"]
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
human = HumanService.create_human()
human.name = cfg["name"]
for key, value in cfg["macro"].items():
    HumanObjectProperties.set_value(key, value, entity_reference=human)
TargetService.reapply_macro_details(human)
HumanService.set_character_skin(str(skin), human, skin_type="GAMEENGINE")
HumanService.add_builtin_rig(human, "game_engine")
for path, kind in assets:
    HumanService.add_mhclo_asset(str(path), human, asset_type=kind, material_type="GAMEENGINE")
bpy.ops.wm.save_as_mainfile(filepath=str(out / (cfg["name"] + ".blend")))
root = ExportService.create_character_copy(human, name_suffix="_export")
mesh = ObjectService.find_object_of_type_amongst_nearest_relatives(root, "Basemesh")
ExportService.bake_modifiers_remove_helpers(mesh, bake_masks=True, bake_subdiv=False, remove_helpers=True, also_proxy=True)
bpy.ops.object.select_all(action="DESELECT")
root.select_set(True)
for child in root.children_recursive:
	child.select_set(True)
bpy.context.view_layer.objects.active = root
bpy.ops.export_scene.fbx(filepath=str(out / (cfg["name"] + ".fbx")), use_selection=True, add_leaf_bones=False, bake_anim=False)
bpy.ops.export_scene.gltf(filepath=str(out / (cfg["name"] + ".glb")), export_format="GLB", use_selection=True)
print("GENERATED", out, cfg["name"])