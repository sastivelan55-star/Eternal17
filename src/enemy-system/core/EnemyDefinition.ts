import type { EnemyDefinition } from "../types";

export function validateEnemyDefinition(def: EnemyDefinition): void {
  if (!def.id || !def.name) {
    throw new Error(`Enemy definition missing id or name`);
  }
  if (def.stats.maxHealth <= 0 || def.stats.maxPosture <= 0) {
    throw new Error(`Enemy ${def.id} must have positive health and posture`);
  }
  if (def.stats.walkSpeed <= 0 || def.stats.chaseSpeed < def.stats.walkSpeed) {
    throw new Error(`Enemy ${def.id} has invalid movement speeds`);
  }
  if (def.perception.sightRange <= 0 || def.perception.horizontalFovDeg <= 0) {
    throw new Error(`Enemy ${def.id} has invalid perception configuration`);
  }
  if (def.allowedStates.length === 0) {
    throw new Error(`Enemy ${def.id} must specify allowedStates`);
  }
  if (def.attacks.length === 0) {
    throw new Error(`Enemy ${def.id} must define at least one attack`);
  }
  const seenAttackIds = new Set<string>();
  for (const atk of def.attacks) {
    if (seenAttackIds.has(atk.id)) {
      throw new Error(`Duplicate attack id ${atk.id} on ${def.id}`);
    }
    seenAttackIds.add(atk.id);
    if (
      atk.prepareTime < 0 ||
      atk.telegraphDuration < 0 ||
      atk.activeWindow <= 0 ||
      atk.recoveryDuration < 0 ||
      atk.range <= 0 ||
      atk.hitLimit <= 0
    ) {
      throw new Error(
        `Invalid timing or range on attack ${atk.id} of ${def.id}`,
      );
    }
  }
  for (const phase of def.phases) {
    if (phase.healthRatio <= 0 || phase.healthRatio > 1) {
      throw new Error(`Invalid phase health ratio on ${def.id}`);
    }
  }
}
