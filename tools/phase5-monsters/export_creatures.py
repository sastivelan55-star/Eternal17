"""Batch exporter invoking creature generators when Blender is installed."""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "public" / "assets" / "monster-library"

SCRIPTS = [
    ("hollow-beast", "create_hollow_beast.py"),
    ("stone-guardian", "create_stone_guardian.py"),
    ("shadow-walker", "create_shadow_walker.py"),
    ("venom-queen", "create_venom_queen.py"),
    ("fallen-seraph", "create_fallen_seraph.py"),
    ("forgotten-reflection", "create_forgotten_reflection.py"),
]

def main() -> int:
    blender = shutil.which("blender")
    if not blender:
        print("Blender not installed; use `node tools/phase5-monsters/generate_monsters.mjs`.")
        return 0
    for slug, script in SCRIPTS:
        out_dir = LIB / slug
        out_dir.mkdir(parents=True, exist_ok=True)
        subprocess.check_call([
            blender, "--background", "--factory-startup",
            "--python", str(Path(__file__).parent / script),
            "--", str(out_dir / f"{slug}.glb"),
        ])
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
