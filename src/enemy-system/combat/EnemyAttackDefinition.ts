import type { DifficultyProfile, EnemyAttackDefinition } from "../types";

let attackSerial = 1;

export function nextAttackInstanceId(
  enemyInstanceId: string,
  attackId: string,
): string {
  return `${enemyInstanceId}:${attackId}:${attackSerial++}`;
}

export function getScaledCooldown(
  atk: EnemyAttackDefinition,
  difficulty: DifficultyProfile,
  phaseCooldownMultiplier: number,
): number {
  return Math.max(
    0.5,
    atk.cooldown * difficulty.cooldownScale * phaseCooldownMultiplier,
  );
}

export function getScaledRecovery(
  atk: EnemyAttackDefinition,
  difficulty: DifficultyProfile,
): number {
  return Math.max(0.25, atk.recoveryDuration * difficulty.recoveryScale);
}
