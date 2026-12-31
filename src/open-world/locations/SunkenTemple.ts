import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildSunkenTemple(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): void {
  const cx = 138;
  const cz = 36;
  const floorY = 1.5;

  // Dry central Venom Queen arena platform + 4 radial stone causeways (prevents getting trapped in water!)
  b.addPillar(cx, floorY - 0.5, cz, 14.5, 0.8, b.palette.stone, true);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.addBox(
      cx + Math.cos(a) * 22,
      floorY - 0.1,
      cz + Math.sin(a) * 22,
      i % 2 === 0 ? 18 : 5.2,
      0.7,
      i % 2 === 0 ? 5.2 : 18,
      b.palette.stone,
      0,
      0,
      0,
      true,
    );
  }

  // Ring of ancient temple columns (some broken)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const h = i % 3 === 0 ? 3.2 : 7.8;
    b.addPillar(cx + Math.cos(a) * 24, floorY - 0.5, cz + Math.sin(a) * 24, 1.0, h, b.palette.stone, true);
  }

  // Rotating Stone Mirror Puzzle Anchors & Pressure Plates (Phase 9 ready)
  for (const s of [-1, 1]) {
    const mx = cx + s * 11;
    const mz = cz - 11;
    b.addPillar(mx, floorY, mz, 0.85, 1.4, b.palette.stone, true);
    b.addBox(mx, floorY + 2.0, mz, 1.4, 1.6, 0.25, b.palette.mirror, s * 0.45);
    interactions.push({
      id: `temple_mirror_${s < 0 ? "west" : "east"}`,
      kind: "mechanism",
      locationId: "sunken_temple",
      label: "Ancient Rotating Mirror",
      prompt: "[E] Rotate Stone Mirror",
      position: { x: mx, y: floorY + 1.0, z: mz },
      radius: 2.8,
      state: "idle",
      storyText: "The mirror pivots smoothly, awaiting sunlight alignment (Phase 9 puzzle).",
    });
  }

  // Floodgate mechanism & divine symbol tablet
  b.addBox(cx, floorY + 1.5, cz - 26, 7.5, 3.2, 1.4, b.palette.darkStone, 0, 0, 0, true);
  interactions.push({
    id: "temple_floodgate_tablet",
    kind: "inscription",
    locationId: "sunken_temple",
    label: "Sunken Floodgate Tablet",
    prompt: "[E] Inspect Divine Tablet",
    position: { x: cx, y: floorY + 1.2, z: cz - 24 },
    radius: 3.0,
    state: "idle",
    storyText: "Carvings depict sacred waters purifying the soil—now stained emerald by the Venom Queen.",
  });
}
