import { DEFAULT_WORLD_SEED } from "../core/WorldConfig";
import { AETHERIA_LOCATIONS, AETHERIA_RIVER, AETHERIA_ROADS } from "../core/WorldRegistry";
import { fbm2D, ridgedFbm2D } from "../core/WorldSeed";
import type { BiomeId, TerrainSample, Vec2, Vec3 } from "../types";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function distToSegment(px: number, pz: number, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const wx = px - a.x;
  const wz = pz - a.z;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  return Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t));
}

function distToPolyline(x: number, z: number, pts: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const d = distToSegment(x, z, pts[i - 1], pts[i]);
    if (d < best) best = d;
  }
  return best;
}

export class HeightMap {
  constructor(readonly seed = DEFAULT_WORLD_SEED) {}

  samplePathMask(x: number, z: number): number {
    let best = 0;
    for (const road of AETHERIA_ROADS) {
      const d = distToPolyline(x, z, road.points);
      const mask = 1 - smoothstep(road.width * 0.45, road.width * 1.15, d);
      if (mask > best) best = mask;
    }
    return best;
  }

  sampleRiverDistance(x: number, z: number): number {
    return distToPolyline(x, z, AETHERIA_RIVER.points);
  }

  sampleBaseHeight(x: number, z: number): number {
    // Macro rolling Aetheria landforms
    const rolling = fbm2D(x * 0.0055, z * 0.0055, this.seed, 4) * 7.5 + 5.2;
    const detail = fbm2D(x * 0.024, z * 0.024, this.seed + 503, 3) * 1.4;

    // Northern mountain range & outer border rim
    const northWeight = smoothstep(-40, -280, z);
    const radialRim = smoothstep(320, 415, Math.hypot(x, z));
    const ridge = ridgedFbm2D(x * 0.0075, z * 0.0075, this.seed + 911, 4) * 32;

    let h = rolling + detail + northWeight * ridge * 0.65 + radialRim * 28;

    // Ashen Battlefield craters
    const ashDist = Math.hypot(x - 12, z + 132);
    if (ashDist < 75) {
      const c1 = Math.max(0, 1 - Math.hypot(x - 4, z + 124) / 14);
      const c2 = Math.max(0, 1 - Math.hypot(x - 26, z + 144) / 11);
      h -= (c1 * c1 + c2 * c2) * 2.8;
    }

    // River valley carving
    const rDist = this.sampleRiverDistance(x, z);
    const riverCarve = 1 - smoothstep(AETHERIA_RIVER.width * 0.45, AETHERIA_RIVER.width * 2.1, rDist);
    h = h * (1 - riverCarve * 0.72) + (h - 3.6) * (riverCarve * 0.72);

    // Blend authored flat/gently sloped landmark pads & plateaus (excluding underground caverns)
    for (const loc of AETHERIA_LOCATIONS) {
      if (loc.underground) continue;
      const d = Math.hypot(x - loc.center.x, z - loc.center.z);
      if (d < loc.radius) {
        const w = 1 - smoothstep(loc.plateauRadius * 0.65, loc.radius, d);
        h = h * (1 - w) + loc.targetElevation * w;
      }
    }

    // Cave entrance depression sloping smoothly toward the cavern mouth at (-188, -152)
    const caveMouthDist = Math.hypot(x + 188, z + 152);
    if (caveMouthDist < 18) {
      const w = 1 - smoothstep(4, 18, caveMouthDist);
      h = h * (1 - w) + 18.5 * w;
    }

    // Gentle grading along roads to eliminate impassable cliffs on routes
    const pathMask = this.samplePathMask(x, z);
    if (pathMask > 0.01) {
      const avg =
        (fbm2D((x + 6) * 0.0055, z * 0.0055, this.seed, 2) * 7.5 +
          5.2 +
          h) *
        0.5;
      h = h * (1 - pathMask * 0.25) + avg * (pathMask * 0.25);
    }

    return h;
  }

  sampleHeight(x: number, z: number): number {
    return this.sampleBaseHeight(x, z);
  }

  sampleSlopeDeg(x: number, z: number): number {
    const e = 0.75;
    const hx = (this.sampleHeight(x + e, z) - this.sampleHeight(x - e, z)) / (2 * e);
    const hz = (this.sampleHeight(x, z + e) - this.sampleHeight(x, z - e)) / (2 * e);
    return (Math.atan(Math.hypot(hx, hz)) * 180) / Math.PI;
  }

  classifyBiome(x: number, z: number, height: number): BiomeId {
    let bestBiome: BiomeId = height > 22 ? "mountain" : "village_meadow";
    let bestRatio = 1.05;
    for (const loc of AETHERIA_LOCATIONS) {
      if (loc.underground) continue;
      const r = Math.hypot(x - loc.center.x, z - loc.center.z) / loc.radius;
      if (r < bestRatio) {
        bestRatio = r;
        bestBiome = loc.biome;
      }
    }
    return bestBiome;
  }

  sampleDetails(x: number, z: number): TerrainSample {
    const height = this.sampleHeight(x, z);
    const slopeDeg = this.sampleSlopeDeg(x, z);
    const pathMask = this.samplePathMask(x, z);
    const rDist = this.sampleRiverDistance(x, z);
    const waterMask = 1 - smoothstep(AETHERIA_RIVER.width * 0.4, AETHERIA_RIVER.width * 0.95, rDist);
    const biome = this.classifyBiome(x, z, height);

    const moisture = Math.max(
      waterMask,
      biome === "temple_basin" || biome === "forest" || biome === "sanctuary_water" ? 0.65 : 0.25,
    );

    const corruptionBase =
      biome === "volcanic_ruin"
        ? 0.95
        : biome === "ashen_waste"
          ? 0.72
          : biome === "sanctuary_water"
            ? 0.55
            : biome === "forest" && z < 0
              ? smoothstep(0, -65, z) * 0.45
              : 0;

    return {
      height,
      slopeDeg,
      moisture,
      pathMask,
      waterMask,
      biome,
      corruptionMask: corruptionBase,
    };
  }

  isInsideCave(pos: Vec3): boolean {
    const dx = pos.x + 222;
    const dz = pos.z + 152;
    return Math.hypot(dx, dz) < 56 && pos.y < 6;
  }
}
