import type { WeatherProfileId } from "../open-world/types";

export interface CycleSummary {
  cycle: number;
  survivedReaping: boolean;
  rescuedCivilians: string[];
  enemiesDefeated: number;
  memoriesUnlocked: string[];
  endedAtRemaining: number;
  timestamp: number;
}

export interface CycleVariationProfile {
  cycle: number;
  seed: number;
  initialWeather: WeatherProfileId;
  invasionDirectionRad: number;
  patrolShiftAngle: number;
  bonusClueLocation: string;
}

const WEATHER_ROTATION: readonly WeatherProfileId[] = [
  "partly_cloudy",
  "clear",
  "mist",
  "overcast",
  "wind",
];

const CLUE_LOCATIONS = [
  "whispering_forest",
  "forgotten_library",
  "sunken_temple",
  "shattered_mountains",
  "crystal_caverns",
];

export function deterministicCycleHash(worldSeed: number, cycle: number, salt: number): number {
  let h = (worldSeed ^ (cycle * 374761393) ^ (salt * 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export class CycleHistory {
  readonly summaries: CycleSummary[] = [];

  record(summary: CycleSummary): void {
    const existing = this.summaries.findIndex((s) => s.cycle === summary.cycle);
    if (existing >= 0) {
      this.summaries[existing] = summary;
    } else {
      this.summaries.push(summary);
    }
  }

  getVariation(worldSeed: number, cycle: number): CycleVariationProfile {
    const h = deterministicCycleHash(worldSeed, cycle, 17);
    const weatherIdx = cycle <= 1 ? 0 : h % WEATHER_ROTATION.length;
    const angle = ((h % 360) * Math.PI) / 180;
    const patrolShift = (((h >>> 8) % 120) - 60) * (Math.PI / 180);
    const clueIdx = (h >>> 16) % CLUE_LOCATIONS.length;
    return {
      cycle,
      seed: h,
      initialWeather: WEATHER_ROTATION[weatherIdx],
      invasionDirectionRad: angle,
      patrolShiftAngle: patrolShift,
      bonusClueLocation: CLUE_LOCATIONS[clueIdx],
    };
  }
}
