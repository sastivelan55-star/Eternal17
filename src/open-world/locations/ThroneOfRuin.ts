import * as T from "three";
import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildThroneOfRuin(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
  floatingStones: { mesh: T.Object3D; baseY: number; phase: number }[],
): void {
  const cx = 0;
  const cz = -346;
  const y = b.heightMap.sampleHeight(cx, cz);

  // Massive Obsidian Fortress Terrace & Approach Causeway
  b.addBox(cx, y - 0.5, cz + 26, 10, 1.5, 36, b.palette.obsidian, 0, 0, 0, true);
  b.addPillar(cx, y - 0.5, cz, 26, 1.2, b.palette.obsidian, true);

  // Towering Black Citadel Spires visible across Aetheria
  b.addBox(cx, y + 26, cz - 8, 12, 54, 12, b.palette.obsidian, 0, 0, 0, true);
  b.addBox(cx - 14, y + 17, cz - 2, 7, 36, 7, b.palette.obsidian, 0, 0, 0.12);
  b.addBox(cx + 14, y + 17, cz - 2, 7, 36, 7, b.palette.obsidian, 0, 0, -0.12);

  // Inverted divine crimson-glowing crown
  b.addBox(cx, y + 48, cz - 8, 16, 2.2, 16, b.palette.crimsonCrystal, 0, 0, Math.PI * 0.25);
  b.addCrystalCluster(cx, y + 50, cz - 8, 3.2, b.palette.crimsonCrystal);

  // Giant diagonal chains & floating corrupted shards
  for (const s of [-1, 1]) {
    b.addBox(cx + s * 18, y + 16, cz + 4, 0.7, 32, 0.7, b.palette.iron, 0, 0.25, -s * 0.45);
    const shard = b.addBox(cx + s * 22, y + 22, cz - 14, 3.2, 6.5, 3.2, b.palette.obsidian, 0.3, 0.2, 0.2);
    floatingStones.push({ mesh: shard, baseY: y + 22, phase: s * 2.0 });
  }

  interactions.push({
    id: "throne_gateway_threshold",
    kind: "seal_socket",
    locationId: "throne_of_ruin",
    label: "Throne of Ruin Outer Gate",
    prompt: "[E] Inspect Malith's Citadel Gate (Phase 12)",
    position: { x: cx, y: y + 1.2, z: cz + 12 },
    radius: 3.6,
    state: "idle",
    storyText: "Seventeen chains bind the storm above. Only awakened Aureon and Elyon may cross.",
  });
}
