export const CYCLE_DURATION_SECONDS = 1020; // 17:00

export type CycleStateId =
  | "INITIALIZING"
  | "PEACEFUL"
  | "DISTURBED"
  | "ANCIENT_AWAKENING"
  | "CORRUPTION"
  | "IMMINENT_REAPING"
  | "DIVINE_ARRIVAL"
  | "RESOURCE_EXTRACTION"
  | "MONSTER_INVASION"
  | "WORLD_COLLAPSE"
  | "REBIRTH"
  | "RESTORING"
  | "NEXT_CYCLE";

export interface CycleThresholdSpec {
  remaining: number;
  id: string;
  state: CycleStateId;
  label: string;
}

export const CYCLE_THRESHOLDS: readonly CycleThresholdSpec[] = [
  { remaining: 1020, id: "stage_peaceful", state: "PEACEFUL", label: "The Peaceful World" },
  { remaining: 720, id: "stage_disturbed", state: "DISTURBED", label: "The First Disturbance" },
  { remaining: 600, id: "monument_clue", state: "DISTURBED", label: "Ancient Stones Stir" },
  { remaining: 480, id: "stage_awakening", state: "ANCIENT_AWAKENING", label: "The Ancient Awakening" },
  { remaining: 300, id: "stage_corruption", state: "CORRUPTION", label: "Spreading Corruption" },
  { remaining: 180, id: "malith_shadow", state: "CORRUPTION", label: "A Shadow Beyond the Clouds" },
  { remaining: 120, id: "stage_dying", state: "CORRUPTION", label: "The Dying World" },
  { remaining: 60, id: "reaping_warning", state: "CORRUPTION", label: "The Reaping approaches." },
  { remaining: 30, id: "stage_arrival", state: "DIVINE_ARRIVAL", label: "Malith's Arrival" },
  { remaining: 10, id: "final_urgency", state: "IMMINENT_REAPING", label: "Ten Seconds Remain" },
  { remaining: 5, id: "circle_awaken", state: "IMMINENT_REAPING", label: "Seventeen Marks Align" },
  { remaining: 0, id: "stage_reaping", state: "RESOURCE_EXTRACTION", label: "The Reaping" },
];

export function getCycleObjective(cycle: number, state: CycleStateId): string {
  if (state === "MONSTER_INVASION") {
    return "Protect Dawnfall Village and survive The Reaping.";
  }
  if (state === "RESOURCE_EXTRACTION") {
    return "Malith is harvesting Aetheria. Brace for the invasion.";
  }
  if (state === "DIVINE_ARRIVAL" || state === "IMMINENT_REAPING") {
    return "Seek shelter or prepare for The Reaping.";
  }
  if (cycle <= 1) return "Discover why the world keeps repeating.";
  if (cycle === 2) return "Use Echo Memory [G] and your Journal [J] to uncover forgotten truths.";
  if (cycle === 3) return "Investigate the monuments when eight minutes remain.";
  return "Uncover the five divine seals and break the seventeen-minute cycle.";
}
