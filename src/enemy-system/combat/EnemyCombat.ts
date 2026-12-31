import type {
  EnemyDamageAdapter,
  ObservablePlayerState,
  PlayerCombatAdapter,
} from "../adapters/contracts";
import type { EnemyBlackboard } from "../core/EnemyBlackboard";
import type {
  DifficultyProfile,
  EnemyAttackDefinition,
  EnemyDefinition,
  ObstacleVolume,
  Vec3Like,
} from "../types";
import {
  getScaledCooldown,
  getScaledRecovery,
  nextAttackInstanceId,
} from "./EnemyAttackDefinition";
import { EnemyHitbox } from "./EnemyHitbox";
import type { EnemyAbilityManager } from "../abilities/EnemyAbility";

export interface AttackEventCallbacks {
  onAttackStarted?: (atk: EnemyAttackDefinition, instanceId: string) => void;
  onActiveHitWindow?: (atk: EnemyAttackDefinition, instanceId: string) => void;
  onAttackParried?: (atk: EnemyAttackDefinition) => void;
  onAttackMissed?: (atk: EnemyAttackDefinition) => void;
  onAttackFinished?: (atk: EnemyAttackDefinition) => void;
}

export class EnemyCombat {
  private hitStrikeIndex = 0;

  startAttack(
    instanceId: string,
    def: EnemyDefinition,
    bb: EnemyBlackboard,
    atk: EnemyAttackDefinition,
    playerPos: Vec3Like,
    callbacks: AttackEventCallbacks = {},
  ): void {
    if (bb.state === "defeated") return;
    bb.activeAttack = atk;
    bb.activeAttackInstanceId = nextAttackInstanceId(instanceId, atk.id);
    bb.attackSubPhase = "prepare";
    bb.attackPhaseTimer = atk.prepareTime;
    bb.attackHitsDealt = 0;
    bb.lockedTargetPos = { ...playerPos };
    this.hitStrikeIndex = 0;
    bb.animationClip = atk.animRef;
    callbacks.onAttackStarted?.(atk, bb.activeAttackInstanceId);
    if (def.id === "venom_queen" && atk.id === "burrow") {
      bb.burrowed = true;
    }
  }

  cancelActiveAttack(bb: EnemyBlackboard): void {
    bb.activeAttack = null;
    bb.activeAttackInstanceId = null;
    bb.attackSubPhase = "none";
    bb.attackPhaseTimer = 0;
    bb.attackHitsDealt = 0;
    bb.lockedTargetPos = null;
    bb.burrowed = false;
  }

  update(
    dt: number,
    instanceId: string,
    def: EnemyDefinition,
    bb: EnemyBlackboard,
    difficulty: DifficultyProfile,
    phaseCooldownMultiplier: number,
    player: ObservablePlayerState,
    obstacles: readonly ObstacleVolume[],
    damageAdapter: EnemyDamageAdapter,
    playerCombat: PlayerCombatAdapter,
    abilities: EnemyAbilityManager,
    callbacks: AttackEventCallbacks = {},
  ):
    | "none"
    | "prepare"
    | "telegraph"
    | "active"
    | "recovery"
    | "finished"
    | "parried" {
    // Tick cooldowns
    for (const [id, rem] of bb.attackCooldowns) {
      const next = rem - dt;
      if (next <= 0) bb.attackCooldowns.delete(id);
      else bb.attackCooldowns.set(id, next);
    }

    if (bb.state === "defeated") {
      this.cancelActiveAttack(bb);
      return "none";
    }

    const atk = bb.activeAttack;
    const atkInstId = bb.activeAttackInstanceId;
    if (!atk || !atkInstId || bb.attackSubPhase === "none") {
      return "none";
    }

    bb.attackPhaseTimer -= dt;

    if (bb.attackSubPhase === "prepare") {
      if (atk.tracksDuringPrepare && player.alive) {
        bb.lockedTargetPos = { ...player.position };
      }
      if (bb.attackPhaseTimer <= 0) {
        bb.attackSubPhase = "telegraph";
        bb.attackPhaseTimer = atk.telegraphDuration;
        if (atk.locksTargetOnTelegraph && player.alive) {
          bb.lockedTargetPos = { ...player.position };
        }
      }
      return "prepare";
    }

    if (bb.attackSubPhase === "telegraph") {
      if (bb.attackPhaseTimer <= 0) {
        bb.attackSubPhase = "active";
        bb.attackPhaseTimer = atk.activeWindow;
        this.spawnAttackAbilities(instanceId, def, bb, atk, player, abilities);
        callbacks.onActiveHitWindow?.(atk, atkInstId);
      }
      return "telegraph";
    }

    if (bb.attackSubPhase === "active") {
      // Forward lunge motion during leap/charge/strike
      if (
        (atk.id === "pouncing_leap" ||
          atk.id === "shield_charge" ||
          atk.id === "serpent_strike" ||
          atk.id === "celestial_dive") &&
        bb.lockedTargetPos
      ) {
        const dx = bb.lockedTargetPos.x - bb.position.x;
        const dz = bb.lockedTargetPos.z - bb.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const stepSpeed =
            atk.id === "pouncing_leap"
              ? 13.5
              : atk.id === "celestial_dive"
                ? 16
                : 9.5;
          const stepDist = Math.min(dist, stepSpeed * dt);
          bb.position.x += (dx / dist) * stepDist;
          bb.position.z += (dz / dist) * stepDist;
        }
      }

      // Active hit evaluation (only inside activeWindow; deduplicated by hitLimit)
      if (
        atk.damage > 0 &&
        atk.volumeType !== "projectile" &&
        atk.volumeType !== "shockwave" &&
        bb.attackHitsDealt < atk.hitLimit &&
        player.alive
      ) {
        const strikeThreshold =
          atk.multiStrikeCount && atk.multiStrikeCount > 1
            ? atk.activeWindow *
              (1 - (this.hitStrikeIndex + 0.35) / atk.multiStrikeCount)
            : Infinity;

        if (bb.attackPhaseTimer <= strikeThreshold) {
          const origin =
            atk.id === "judgment_circle" && bb.lockedTargetPos
              ? bb.lockedTargetPos
              : bb.position;
          const hit = EnemyHitbox.evaluateAttackHit(
            bb.position,
            bb.yaw,
            atk,
            {
              position: player.position,
              radius: player.radius,
              height: player.height,
              grounded: player.grounded,
            },
            obstacles,
            origin,
          );
          if (hit) {
            const dx = player.position.x - origin.x;
            const dz = player.position.z - origin.z;
            const len = Math.hypot(dx, dz) || 1;
            const strikeKey = `${atkInstId}:hit:${this.hitStrikeIndex}`;
            const result = damageAdapter.requestPlayerDamage({
              sourceEnemyInstanceId: instanceId,
              sourceEnemyId: def.id,
              attackId: atk.id,
              attackInstanceId: strikeKey,
              amount: atk.damage,
              postureDamage: atk.postureDamage,
              knockback: {
                x: (dx / len) * atk.knockback,
                y: 0,
                z: (dz / len) * atk.knockback,
              },
              hitPosition: { ...player.position },
              blockable: atk.blockable,
              parryable: atk.parryable,
              dodgeable: atk.dodgeable,
              jumpable: atk.jumpable,
              statusEffect: atk.statusEffect,
            });
            bb.attackHitsDealt++;
            this.hitStrikeIndex++;

            if (result.parried && atk.parryable) {
              playerCombat.grantCounterOpening(1.4);
              this.cancelActiveAttack(bb);
              bb.attackCooldowns.set(
                atk.id,
                getScaledCooldown(atk, difficulty, phaseCooldownMultiplier),
              );
              callbacks.onAttackParried?.(atk);
              return "parried";
            }
            if (result.accepted && atk.statusEffect) {
              abilities.applyStatusToPlayer(atk.statusEffect);
            }
          }
        }
      }

      if (bb.attackPhaseTimer <= 0) {
        bb.burrowed = false;
        if (bb.attackHitsDealt === 0 && atk.damage > 0) {
          callbacks.onAttackMissed?.(atk);
        }
        if (atk.exposesWeakPoint) {
          bb.exposedWeakPoints.add(atk.exposesWeakPoint);
        }
        bb.attackSubPhase = "recovery";
        bb.attackPhaseTimer = getScaledRecovery(atk, difficulty);
        bb.attackCooldowns.set(
          atk.id,
          getScaledCooldown(atk, difficulty, phaseCooldownMultiplier),
        );
      }
      return "active";
    }

    if (bb.attackSubPhase === "recovery") {
      if (bb.attackPhaseTimer <= 0) {
        if (atk.exposesWeakPoint) {
          bb.exposedWeakPoints.delete(atk.exposesWeakPoint);
        }
        this.cancelActiveAttack(bb);
        callbacks.onAttackFinished?.(atk);
        return "finished";
      }
      return "recovery";
    }

    return "none";
  }

  private spawnAttackAbilities(
    instanceId: string,
    def: EnemyDefinition,
    bb: EnemyBlackboard,
    atk: EnemyAttackDefinition,
    player: ObservablePlayerState,
    abilities: EnemyAbilityManager,
  ): void {
    const target = bb.lockedTargetPos ?? player.position;
    if (atk.volumeType === "projectile") {
      const count = atk.projectileCount ?? 1;
      const speed = atk.projectileSpeed ?? 14;
      const dx = target.x - bb.position.x;
      const dy = target.y + 0.9 - (bb.position.y + 1.4);
      const dz = target.z - bb.position.z;
      const baseAngle = Math.atan2(dx, dz);
      const horiz = Math.max(0.5, Math.hypot(dx, dz));
      const pitch = Math.atan2(
        dy + (def.id === "venom_queen" ? horiz * 0.14 : 0),
        horiz,
      );

      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.16;
        const yaw = baseAngle + spread;
        const vx = Math.sin(yaw) * Math.cos(pitch) * speed;
        const vy = Math.sin(pitch) * speed;
        const vz = Math.cos(yaw) * Math.cos(pitch) * speed;
        abilities.spawnProjectile({
          sourceInstanceId: instanceId,
          sourceEnemyId: def.id,
          attackId: atk.id,
          attackInstanceId: `${bb.activeAttackInstanceId}:${i}`,
          position: {
            x: bb.position.x,
            y: bb.position.y + 1.4,
            z: bb.position.z,
          },
          velocity: { x: vx, y: vy, z: vz },
          radius: atk.volumeRadius,
          damage: atk.damage,
          postureDamage: atk.postureDamage,
          maxLifetime: 4.0,
          kind: def.id === "venom_queen" ? "venom" : "broken_light",
          createsPoisonPool: Boolean(atk.createsPoisonPool),
          statusEffect: atk.statusEffect,
        });
      }
    } else if (atk.volumeType === "shockwave") {
      abilities.spawnShockwave({
        sourceInstanceId: instanceId,
        sourceEnemyId: def.id,
        attackId: atk.id,
        attackInstanceId: bb.activeAttackInstanceId ?? atk.id,
        center: { ...bb.position },
        maxRadius: atk.shockwaveMaxRadius ?? 10,
        speed: atk.shockwaveSpeed ?? 10,
        bandThickness: 0.9,
        damage: atk.damage,
        postureDamage: atk.postureDamage,
      });
    } else if (atk.id === "illusion_trap") {
      abilities.spawnDecoys(instanceId, bb.position, bb.yaw, 2);
    } else if (atk.id === "burrow" && atk.statusEffect) {
      abilities.spawnPoisonPool({ ...bb.position }, 2.6, 8.0, atk.statusEffect);
    }
  }
}
