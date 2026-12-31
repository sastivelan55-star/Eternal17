import type { EnemyBlackboard } from "../core/EnemyBlackboard";
import type { SeededRandom } from "../config/EnemyDifficulty";
import type {
  DifficultyProfile,
  EnemyAttackDefinition,
  EnemyDefinition,
} from "../types";

export interface AttackScoreEntry {
  attack: EnemyAttackDefinition;
  score: number;
}

export class UtilitySelector {
  selectAttack(
    def: EnemyDefinition,
    bb: EnemyBlackboard,
    difficulty: DifficultyProfile,
    rng: SeededRandom,
    adaptationBias?: (atk: EnemyAttackDefinition) => number,
  ): EnemyAttackDefinition | null {
    const dist = bb.distanceToPlayer;
    const candidates: AttackScoreEntry[] = [];

    for (const atk of def.attacks) {
      if (atk.phaseMin && bb.currentPhase < atk.phaseMin) continue;
      if ((bb.attackCooldowns.get(atk.id) ?? 0) > 0) continue;
      if (dist < atk.minRange || dist > atk.range) continue;

      if (atk.requiredMovementState !== "any") {
        if (
          def.locomotion === "aerial" &&
          bb.flightDisabled &&
          !atk.requiredMovementState.includes("heavy_humanoid")
        ) {
          // Grounded Fallen Seraph cannot use aerial-only Celestial Dive
          if (atk.id === "celestial_dive") continue;
        }
      }

      // Token check for melee/ranged fairness
      const isRanged =
        atk.volumeType === "projectile" ||
        atk.id === "judgment_circle" ||
        atk.id === "pack_howl";
      if (!isRanged && !bb.hasMeleeToken && def.tier === "standard") continue;
      if (isRanged && !bb.hasRangedToken && def.tier === "standard") continue;

      // Distance suitability peak
      const mid = (atk.minRange + atk.range) * 0.5;
      const span = Math.max(0.5, (atk.range - atk.minRange) * 0.5);
      const rangeFit = Math.max(0.15, 1 - Math.abs(dist - mid) / (span * 1.4));

      let score = (atk.weight ?? 1.0) * rangeFit * difficulty.aggression;

      // Contextual scoring based on observed player state
      if (bb.playerRecovering && atk.damage >= 24) score *= 1.35;
      if (bb.observedWeapon === "earthbreaker" && atk.id === "pouncing_leap")
        score *= 1.15;
      if (atk.id === "pack_howl" && bb.alertedByGroup) score *= 0.2;
      if (atk.id === "burrow" && dist < 3.5) score *= 0.4;

      if (adaptationBias) {
        score *= adaptationBias(atk);
      }

      // Controlled randomness scaled by difficulty variance (prevents predictable identical loops without spamming)
      score *= 0.82 + rng.next() * 0.36 * difficulty.attackVariance;
      candidates.push({ attack: atk, score });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].attack;
  }
}
