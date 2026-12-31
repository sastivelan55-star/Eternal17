import type { DifficultyPreset, DifficultyProfile } from "../types";

export class SeededRandom {
  private state: number;

  constructor(seed = 17017) {
    this.state = seed >>> 0 || 1;
  }

  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(minInclusive: number, maxExclusive: number): number {
    return Math.floor(this.range(minInclusive, maxExclusive));
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error("Cannot pick from empty array");
    return items[this.int(0, items.length)];
  }
}

export const DIFFICULTY_PROFILES: Record<DifficultyPreset, DifficultyProfile> =
  {
    story: {
      preset: "story",
      reactionDelay: 0.42,
      aggression: 0.7,
      attackVariance: 0.75,
      recoveryScale: 1.25,
      cooldownScale: 1.3,
      coordinationWeight: 0.65,
      maxSimultaneousMelee: 1,
      maxSimultaneousRanged: 1,
      adaptationMistakeRate: 0.36,
    },
    balanced: {
      preset: "balanced",
      reactionDelay: 0.24,
      aggression: 1.0,
      attackVariance: 1.0,
      recoveryScale: 1.0,
      cooldownScale: 1.0,
      coordinationWeight: 1.0,
      maxSimultaneousMelee: 2,
      maxSimultaneousRanged: 1,
      adaptationMistakeRate: 0.2,
    },
    challenging: {
      preset: "challenging",
      reactionDelay: 0.14,
      aggression: 1.22,
      attackVariance: 1.2,
      recoveryScale: 0.86,
      cooldownScale: 0.82,
      coordinationWeight: 1.25,
      maxSimultaneousMelee: 2,
      maxSimultaneousRanged: 2,
      adaptationMistakeRate: 0.1,
    },
  };

export function getDifficultyProfile(
  preset: DifficultyPreset = "balanced",
): DifficultyProfile {
  return DIFFICULTY_PROFILES[preset];
}
