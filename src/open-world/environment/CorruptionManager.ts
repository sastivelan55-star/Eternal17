import type { WorldEventBus } from "../core/WorldEvents";
import type { CorruptionStageIndex } from "../types";

export interface CorruptionEnvironmentState {
  stage: CorruptionStageIndex;
  label: string;
  remainingSeconds: number;
  corruptionIntensity: number; // 0 (peaceful) .. 1 (the reaping)
  windBoost: number;
  cloudCoverage: number;
  sunDimming: number;
  wildlifeFactor: number;
  monumentGlow: number;
  ashIntensity: number;
  reapingActive: boolean;
}

const STAGE_THRESHOLDS: { minRemaining: number; stage: CorruptionStageIndex; label: string }[] = [
  { minRemaining: 720, stage: 1, label: "The Peaceful World" },
  { minRemaining: 480, stage: 2, label: "The First Disturbance" },
  { minRemaining: 300, stage: 3, label: "The Awakening Ruins" },
  { minRemaining: 120, stage: 4, label: "The Corruption" },
  { minRemaining: 30, stage: 5, label: "The Dying World" },
  { minRemaining: 0.001, stage: 6, label: "The Final Warning" },
  { minRemaining: 0, stage: 7, label: "The Reaping" },
];

export class CorruptionManager {
  state: CorruptionEnvironmentState = {
    stage: 1,
    label: "The Peaceful World",
    remainingSeconds: 1020,
    corruptionIntensity: 0,
    windBoost: 0,
    cloudCoverage: 0.18,
    sunDimming: 0,
    wildlifeFactor: 1,
    monumentGlow: 0.15,
    ashIntensity: 0,
    reapingActive: false,
  };

  constructor(private readonly events?: WorldEventBus) {}

  evaluate(remainingSeconds: number, manualBoost = 0): CorruptionEnvironmentState {
    const clamped = Math.max(0, Math.min(1020, remainingSeconds));
    const prevStage = this.state.stage;

    let stage: CorruptionStageIndex = 7;
    let label = "The Reaping";
    for (const entry of STAGE_THRESHOLDS) {
      if (clamped >= entry.minRemaining) {
        stage = entry.stage;
        label = entry.label;
        break;
      }
    }

    const elapsedNorm = 1 - clamped / 1020;
    const smoothCorruption = Math.min(
      1,
      Math.max(0, Math.pow(elapsedNorm, 1.35) + manualBoost * 0.35),
    );

    const monumentGlow =
      clamped <= 480 ? Math.min(1, 0.25 + (480 - clamped) / 480) : 0.15;

    this.state = {
      stage,
      label,
      remainingSeconds: clamped,
      corruptionIntensity: smoothCorruption,
      windBoost: smoothCorruption * 1.4,
      cloudCoverage: Math.min(1, 0.18 + smoothCorruption * 0.78),
      sunDimming: smoothCorruption * 0.68,
      wildlifeFactor: Math.max(0, 1 - smoothCorruption * 1.35),
      monumentGlow,
      ashIntensity: clamped <= 300 ? Math.min(1, (300 - clamped) / 240) : 0,
      reapingActive: clamped <= 0.01,
    };

    if (stage !== prevStage) {
      this.events?.emit("CorruptionStageChanged", {
        stage,
        label,
        intensity: smoothCorruption,
      });
    }

    return this.state;
  }
}
