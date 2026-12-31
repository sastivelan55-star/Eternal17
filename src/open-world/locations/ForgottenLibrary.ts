import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildForgottenLibrary(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): void {
  const cx = 168;
  const cz = -108;
  const y = b.heightMap.sampleHeight(cx, cz);

  // Grand Stone Platform & Arched Colonnade
  b.addBox(cx, y - 0.3, cz, 44, 0.8, 44, b.palette.stone, 0, 0, 0, true);
  for (let i = -2; i <= 2; i++) {
    b.addPillar(cx - 18, y, cz + i * 8, 1.0, 9.5, b.palette.stone, true);
    b.addPillar(cx + 18, y, cz + i * 8, 1.0, 9.5, b.palette.stone, true);
  }
  // Broken arched rafters allowing moonlight shafts
  for (let i = -1; i <= 1; i++) {
    b.addBox(cx, y + 9.8, cz + i * 12, 38, 1.2, 2.4, b.palette.stone);
  }

  // Collapsed Bookshelves & Archive Corridors (Shadow Walker ambush cover)
  for (const sx of [-10, -4, 4, 10]) {
    for (const sz of [-10, 4]) {
      b.addBox(cx + sx, y + 2.2, cz + sz, 1.1, 4.4, 5.6, b.palette.wood, 0, 0, 0, true);
      b.addBox(cx + sx, y + 2.6, cz + sz, 1.2, 0.3, 5.4, b.palette.gold);
    }
  }

  // North Mural Wall: Three Gods, Damaged Aureon, Erased Malith, 17-Segment Circle
  b.addBox(cx, y + 4.5, cz - 20, 24, 9.0, 1.6, b.palette.darkStone, 0, 0, 0, true);
  b.addSeventeenRing(cx, y + 4.5, cz - 19.0, 2.8, b.palette.gold);
  // Three Gods relief panels (Aureon gold, Elyon ivory/blue, Malith fractured crimson)
  b.addBox(cx - 6.5, y + 4.5, cz - 19.0, 2.4, 4.2, 0.25, b.palette.gold);
  b.addBox(cx, y + 4.8, cz - 19.0, 2.4, 4.4, 0.25, b.palette.blueCrystal);
  b.addBox(cx + 6.5, y + 4.2, cz - 19.0, 2.4, 3.8, 0.25, b.palette.crimsonCrystal, 0, 0, 0.14);

  // Secret Divine Chamber & Ancient Map Table
  b.addBox(cx, y + 0.7, cz + 12, 3.8, 1.1, 2.8, b.palette.stone, 0, 0, 0, true);

  interactions.push(
    {
      id: "library_three_gods_mural",
      kind: "inscription",
      locationId: "forgotten_library",
      label: "Mural of the Three Worlds",
      prompt: "[E] Study Ancient Mural",
      position: { x: cx, y: y + 1.5, z: cz - 17.5 },
      radius: 3.5,
      state: "idle",
      storyText: "Three deities stand beneath seventeen stars; the crimson figure's name has been violently chiseled away.",
    },
    {
      id: "library_reincarnation_scroll",
      kind: "inscription",
      locationId: "forgotten_library",
      label: "Restricted Archive Tablet",
      prompt: "[E] Read Forgotten Chronicle",
      position: { x: cx, y: y + 1.3, z: cz + 12 },
      radius: 3.0,
      state: "idle",
      storyText: "'Half of the Creator's light fled into mortal flesh; though the world forgets, one soul remembers.'",
    },
  );
}
