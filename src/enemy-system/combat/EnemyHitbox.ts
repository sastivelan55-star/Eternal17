import type { EnemyAttackDefinition, ObstacleVolume, Vec3Like } from "../types";
import { segmentIntersectsObstacle } from "../perception/EnemyPerception";

export interface TargetVolume {
  position: Vec3Like;
  radius: number;
  height: number;
  grounded: boolean;
}

export class EnemyHitbox {
  static evaluateAttackHit(
    attackerPos: Vec3Like,
    attackerYaw: number,
    attack: EnemyAttackDefinition,
    target: TargetVolume,
    obstacles: readonly ObstacleVolume[],
    volumeOrigin?: Vec3Like,
  ): boolean {
    const origin = volumeOrigin ?? attackerPos;
    const dx = target.position.x - origin.x;
    const dz = target.position.z - origin.z;
    const horizDist = Math.hypot(dx, dz);

    // Jumpable ground shockwaves can be jumped over
    if (
      attack.jumpable &&
      target.position.y > origin.y + 0.65 &&
      !target.grounded
    ) {
      return false;
    }

    const effectiveRadius =
      attack.volumeType === "melee_sweep" ||
      attack.volumeType === "bite" ||
      attack.volumeType === "claw"
        ? attack.range + target.radius
        : attack.volumeRadius + target.radius;

    if (horizDist > effectiveRadius) return false;
    if (Math.abs(target.position.y - origin.y) > 2.8) return false;

    // Directional arc check for non-360 attacks
    if (attack.arcAngle < 359 && horizDist > 0.25) {
      const fwdX = -Math.sin(attackerYaw);
      const fwdZ = -Math.cos(attackerYaw);
      const dot = (dx / horizDist) * fwdX + (dz / horizDist) * fwdZ;
      const angleDeg =
        (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
      if (angleDeg > attack.arcAngle * 0.5) return false;
    }

    // Prevent damage through solid walls/pillars
    const from = { x: origin.x, y: origin.y + 1.0, z: origin.z };
    const to = {
      x: target.position.x,
      y: target.position.y + target.height * 0.5,
      z: target.position.z,
    };
    for (const obs of obstacles) {
      if (segmentIntersectsObstacle(from, to, obs)) {
        return false;
      }
    }

    return true;
  }
}
