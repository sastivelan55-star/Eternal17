"""Validates exported GLB binaries and manifest in public/assets/monster-library."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "public" / "assets" / "monster-library"
EXPECTED = [
    "hollow-beast",
    "stone-guardian",
    "shadow-walker",
    "venom-queen",
    "fallen-seraph",
    "forgotten-reflection",
]

def main() -> int:
    manifest_path = LIB / "manifest.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"Missing {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    by_id = {c["id"]: c for c in manifest.get("creatures", [])}
    for slug in EXPECTED:
        glb = LIB / slug / f"{slug}.glb"
        if not glb.exists():
            raise FileNotFoundError(f"Missing GLB: {glb}")
        data = glb.read_bytes()
        if data[:4] != b"glTF" or len(data) < 256:
            raise ValueError(f"Invalid GLB header or size for {slug}")
        info = by_id.get(slug)
        if not info or info["triangles"] <= 0:
            raise ValueError(f"Invalid manifest entry for {slug}")
    print(f"Validated {len(EXPECTED)} GLB creature binaries cleanly.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
