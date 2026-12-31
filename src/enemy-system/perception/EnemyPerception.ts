import type {
  ObservablePlayerState,
  PhysicsAdapter,
} from "../adapters/contracts";
import type {
  EnemyPerceptionConfig,
  NoiseCategory,
  NoiseEvent,
  ObstacleVolume,
  Vec3Like,
} from "../types";
import { EnemyMemory } from "./EnemyMemory";

export const DEFAULT_NOISE_RADII: Record<NoiseCategory, number> = {
  crouching: 2,
  walking: 5,
  jogging: 9,
  sprinting: 16,
  jumping: 8,
  heavy_landing: 12,
  sword_impact: 20,
  hammer_impact: 25,
  weapon_ability: 22,
  environmental: 14,
};

export interface PerceptionEvaluation {
  canSeePlayer: boolean;
  suspicion: number;
  targetConfirmed: boolean;
  targetLost: boolean;
  heardNoise: NoiseEvent | null;
  lastKnownPosition: Vec3Like | null;
  distanceToPlayer: number;
}

export function segmentIntersectsObstacle(
  a: Vec3Like,
  b: Vec3Like,
  obs: ObstacleVolume,
): boolean {
  if (!obs.blocksSight) return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;

  if (obs.kind === "cylinder") {
    const r = obs.radius ?? 0.6;
    const h = obs.height ?? 4;
    const minY = obs.position.y - h * 0.5;
    const maxY = obs.position.y + h * 0.5;
    if (Math.max(a.y, b.y) < minY || Math.min(a.y, b.y) > maxY) return false;

    const fx = a.x - obs.position.x;
    const fz = a.z - obs.position.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return fx * fx + fz * fz <= r * r;
    const t = Math.max(0, Math.min(1, -(fx * dx + fz * dz) / lenSq));
    const cx = fx + dx * t;
    const cz = fz + dz * t;
    return cx * cx + cz * cz <= r * r;
  }

  const ext = obs.halfExtents ?? { x: 0.5, y: 1, z: 0.5 };
  const minX = obs.position.x - ext.x;
  const maxX = obs.position.x + ext.x;
  const minY = obs.position.y - ext.y;
  const maxY = obs.position.y + ext.y;
  const minZ = obs.position.z - ext.z;
  const maxZ = obs.position.z + ext.z;

  let tmin = 0;
  let tmax = 1;
  const axes: [number, number, number, number][] = [
    [a.x, dx, minX, maxX],
    [a.y, dy, minY, maxY],
    [a.z, dz, minZ, maxZ],
  ];
  for (const [origin, dir, bmin, bmax] of axes) {
    if (Math.abs(dir) < 1e-7) {
      if (origin < bmin || origin > bmax) return false;
    } else {
      let t1 = (bmin - origin) / dir;
      let t2 = (bmax - origin) / dir;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return true;
}

export class EnemyPerception {
  suspicion = 0;
  targetConfirmed = false;
  private losCacheTimer = 0;
  private cachedLos = false;
  private lastProcessedNoiseIds = new Set<string>();

  constructor(
    readonly config: EnemyPerceptionConfig,
    readonly memory: EnemyMemory,
  ) {}

  evaluate(
    dt: number,
    enemyPos: Vec3Like,
    enemyYaw: number,
    eyeHeight: number,
    player: ObservablePlayerState,
    obstacles: readonly ObstacleVolume[],
    noiseEvents: readonly NoiseEvent[],
    physics?: PhysicsAdapter,
    externalLosCheck?: (from: Vec3Like, to: Vec3Like) => boolean,
  ): PerceptionEvaluation {
    if (!player.alive) {
      this.suspicion = Math.max(
        0,
        this.suspicion - this.config.suspicionDecayRate * dt * 2,
      );
      if (this.suspicion === 0) this.targetConfirmed = false;
      const mem = this.memory.update(dt, false);
      return {
        canSeePlayer: false,
        suspicion: this.suspicion,
        targetConfirmed: false,
        targetLost: mem.targetLost,
        heardNoise: null,
        lastKnownPosition: mem.lastKnownPosition,
        distanceToPlayer: Infinity,
      };
    }

    const dx = player.position.x - enemyPos.x;
    const dy =
      player.position.y + player.height * 0.6 - (enemyPos.y + eyeHeight);
    const dz = player.position.z - enemyPos.z;
    const horizDist = Math.hypot(dx, dz);
    const distance = Math.hypot(dx, dy, dz);

    let canSee = false;
    if (distance <= this.config.sightRange) {
      // Forward vector matches Three.js Y-up -Z forward convention
      const fwdX = -Math.sin(enemyYaw);
      const fwdZ = -Math.cos(enemyYaw);
      const invH = horizDist > 1e-5 ? 1 / horizDist : 0;
      const dot = horizDist > 1e-5 ? dx * invH * fwdX + dz * invH * fwdZ : 1;
      const horizAngleDeg =
        (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
      const vertAngleDeg =
        (Math.atan2(Math.abs(dy), Math.max(0.01, horizDist)) * 180) / Math.PI;

      const effectiveHalfFov =
        this.config.horizontalFovDeg * 0.5 * (player.crouching ? 0.85 : 1.0);
      if (
        horizAngleDeg <= effectiveHalfFov &&
        vertAngleDeg <= this.config.verticalLimitDeg
      ) {
        this.losCacheTimer -= dt;
        if (this.losCacheTimer <= 0) {
          this.losCacheTimer = 0.08;
          const eyeOrigin = {
            x: enemyPos.x,
            y: enemyPos.y + eyeHeight,
            z: enemyPos.z,
          };
          const targetEye = {
            x: player.position.x,
            y: player.position.y + player.height * 0.6,
            z: player.position.z,
          };
          let blocked = false;
          for (const obs of obstacles) {
            if (segmentIntersectsObstacle(eyeOrigin, targetEye, obs)) {
              blocked = true;
              break;
            }
          }
          if (!blocked && physics) {
            const len = Math.max(0.01, distance);
            const hit = physics.raycastObstacles(
              eyeOrigin,
              { x: dx / len, y: dy / len, z: dz / len },
              len,
            );
            if (hit.hit && hit.distance < len - 0.35) blocked = true;
          }
          if (!blocked && externalLosCheck) {
            blocked = !externalLosCheck(eyeOrigin, targetEye);
          }
          this.cachedLos = !blocked;
        }
        canSee = this.cachedLos;
      }
    }

    if (canSee) {
      const distFactor = Math.max(
        0.35,
        1.35 - distance / Math.max(1, this.config.sightRange),
      );
      const stealthFactor = player.crouching ? 0.55 : 1.0;
      this.suspicion = Math.min(
        1,
        this.suspicion +
          this.config.suspicionGainRate * distFactor * stealthFactor * dt,
      );
      if (this.suspicion >= this.config.confirmThreshold || distance < 4.5) {
        this.targetConfirmed = true;
        this.suspicion = 1;
      }
      this.memory.recordVisualContact(player.position);
    } else {
      this.suspicion = Math.max(
        0,
        this.suspicion - this.config.suspicionDecayRate * dt,
      );
    }

    // Hearing evaluation
    let strongestNoise: NoiseEvent | null = null;
    let strongestScore = 0;
    for (const noise of noiseEvents) {
      if (this.lastProcessedNoiseIds.has(noise.id)) continue;
      const ndx = noise.position.x - enemyPos.x;
      const ndz = noise.position.z - enemyPos.z;
      const nDist = Math.hypot(ndx, noise.position.y - enemyPos.y, ndz);
      let effectiveRadius = noise.radius * this.config.hearingMultiplier;

      // Attenuate through solid walls
      let wallCount = 0;
      const eyeOrigin = {
        x: enemyPos.x,
        y: enemyPos.y + eyeHeight,
        z: enemyPos.z,
      };
      const soundOrigin = {
        x: noise.position.x,
        y: noise.position.y + 0.5,
        z: noise.position.z,
      };
      for (const obs of obstacles) {
        if (segmentIntersectsObstacle(eyeOrigin, soundOrigin, obs)) wallCount++;
      }
      effectiveRadius *= Math.pow(0.55, wallCount);

      if (nDist <= effectiveRadius) {
        const score = 1 - nDist / Math.max(0.1, effectiveRadius);
        if (score > strongestScore) {
          strongestScore = score;
          strongestNoise = noise;
        }
        this.lastProcessedNoiseIds.add(noise.id);
      }
    }

    if (this.lastProcessedNoiseIds.size > 120) {
      this.lastProcessedNoiseIds.clear();
    }

    if (strongestNoise && !canSee) {
      this.suspicion = Math.min(
        1,
        Math.max(this.suspicion, 0.35 + strongestScore * 0.45),
      );
      this.memory.recordNoise(strongestNoise);
    }

    const mem = this.memory.update(dt, canSee);
    if (mem.targetLost) {
      this.targetConfirmed = false;
      this.suspicion = Math.min(this.suspicion, 0.25);
    }

    return {
      canSeePlayer: canSee,
      suspicion: this.suspicion,
      targetConfirmed: this.targetConfirmed,
      targetLost: mem.targetLost,
      heardNoise: strongestNoise,
      lastKnownPosition: mem.lastKnownPosition,
      distanceToPlayer: distance,
    };
  }

  forceAlert(targetPosition: Vec3Like): void {
    this.suspicion = 1;
    this.targetConfirmed = true;
    this.memory.recordVisualContact(targetPosition);
  }

  reset(): void {
    this.suspicion = 0;
    this.targetConfirmed = false;
    this.losCacheTimer = 0;
    this.cachedLos = false;
    this.lastProcessedNoiseIds.clear();
    this.memory.reset();
  }
}
