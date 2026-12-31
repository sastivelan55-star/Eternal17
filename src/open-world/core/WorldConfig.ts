import type { QualitySettings, QualityTier } from "../types";

export const WORLD_SIZE = 832; // 13 x 13 chunks of 64 m (~800 x 800 m playable footprint)
export const HALF_WORLD = 400; // playable boundary [-400, 400]
export const CHUNK_SIZE = 64;
export const CHUNK_SEGMENTS = 32; // 2 m vertex spacing per chunk
export const DEFAULT_WORLD_SEED = 17017;
export const CYCLE_DURATION_SECONDS = 1020; // 17 minutes

export const QUALITY_PRESETS: Record<QualityTier, QualitySettings> = {
  low: {
    tier: "low",
    chunkLoadRadius: 2,
    grassDensity: 0.32,
    treeDensity: 0.55,
    shadowMapSize: 512,
    particleDensity: 0.3,
    waterDetail: 0,
  },
  medium: {
    tier: "medium",
    chunkLoadRadius: 3,
    grassDensity: 0.65,
    treeDensity: 0.8,
    shadowMapSize: 1024,
    particleDensity: 0.65,
    waterDetail: 1,
  },
  high: {
    tier: "high",
    chunkLoadRadius: 4,
    grassDensity: 1.0,
    treeDensity: 1.0,
    shadowMapSize: 2048,
    particleDensity: 1.0,
    waterDetail: 2,
  },
  ultra: {
    tier: "ultra",
    chunkLoadRadius: 5,
    grassDensity: 1.35,
    treeDensity: 1.15,
    shadowMapSize: 2048,
    particleDensity: 1.35,
    waterDetail: 2,
  },
};
