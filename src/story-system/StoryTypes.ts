export type AwakenedPowerId =
  | "divine_transformation"
  | "teleport_dash"
  | "lightning_strike"
  | "divine_shield"
  | "aerial_attacks"
  | "time_distortion";

export const ALL_AWAKENED_POWERS: readonly AwakenedPowerId[] = [
  "divine_transformation",
  "teleport_dash",
  "lightning_strike",
  "divine_shield",
  "aerial_attacks",
  "time_distortion",
];

export interface StoryProgressionState {
  openingCompleted: boolean;
  elyonMet: boolean;
  divineAwakened: boolean;
  countdownFrozen: boolean;
  throneAccessible: boolean;
  unlockedPowers: AwakenedPowerId[];
}

export function createInitialStoryState(): StoryProgressionState {
  return {
    openingCompleted: false,
    elyonMet: false,
    divineAwakened: false,
    countdownFrozen: false,
    throneAccessible: false,
    unlockedPowers: [],
  };
}
