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
    chunkLoadRadius: 1,
    grassDensity: 0.25,
    treeDensity: 0.45,
    shadowMapSize: 512,
    particleDensity: 0.3,
    waterDetail: 0,
  },
  medium: {
    tier: "medium",
    chunkLoadRadius: 2,
    grassDensity: 0.48,
    treeDensity: 0.72,
    shadowMapSize: 1024,
    particleDensity: 0.6,
    waterDetail: 1,
  },
  high: {
    tier: "high",
    chunkLoadRadius: 2,
    grassDensity: 0.75,
    treeDensity: 0.9,
    shadowMapSize: 1024,
    particleDensity: 0.9,
    waterDetail: 2,
  },
  ultra: {
    tier: "ultra",
    chunkLoadRadius: 3,
    grassDensity: 1.0,
    treeDensity: 1.1,
    shadowMapSize: 2048,
    particleDensity: 1.2,
    waterDetail: 2,
  },
};
