export type SealId =
  | "seal_light"
  | "seal_memory"
  | "seal_time"
  | "seal_sacrifice"
  | "seal_truth";

export interface SealDefinition {
  id: SealId;
  name: string;
  locationId: string;
  position: { x: number; y: number; z: number };
  description: string;
}

export const DIVINE_SEALS: readonly SealDefinition[] = [
  {
    id: "seal_light",
    name: "Seal of Light",
    locationId: "sunken_temple",
    position: { x: 138, y: 1.5, z: 30 },
    description: "Align the three sunken mirrors to redirect sunlight onto the altar.",
  },
  {
    id: "seal_memory",
    name: "Seal of Memory",
    locationId: "mirror_sanctuary",
    position: { x: 42, y: 16.0, z: -234 },
    description: "Recall the four sacred symbols that endure across world resets.",
  },
  {
    id: "seal_time",
    name: "Seal of Time",
    locationId: "whispering_forest",
    position: { x: -116, y: 7.5, z: 10 },
    description: "Awaken the monument when eight minutes or fewer remain (<= 08:00).",
  },
  {
    id: "seal_sacrifice",
    name: "Seal of Sacrifice",
    locationId: "ashen_battlefield",
    position: { x: 14, y: 8.5, z: -130 },
    description: "Forfeit temporal power to shield another soul from Malith's harvest.",
  },
  {
    id: "seal_truth",
    name: "Seal of Truth",
    locationId: "forgotten_library",
    position: { x: 168, y: 14.0, z: -102 },
    description: "Order the true chronicle of the three original gods of Aetheria.",
  },
];
