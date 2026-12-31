import type { DifficultyProfile, Vec3Like } from "../types";
import type { EnemyEntity } from "../core/EnemyEntity";

export class EnemyCoordinator {
  private meleeHolders = new Set<string>();
  private rangedHolders = new Set<string>();
  private globalAttackLockTimer = 0;

  update(
    dt: number,
    enemies: readonly EnemyEntity[],
    playerPos: Vec3Like,
    difficulty: DifficultyProfile,
  ): void {
    this.globalAttackLockTimer = Math.max(0, this.globalAttackLockTimer - dt);

    // Clear stale tokens from defeated/non-engaged enemies
    const activeSet = new Set(
      enemies
        .filter(
          (e) =>
            !e.health.defeated &&
            e.bb.targetConfirmed &&
            e.bb.state !== "stagger" &&
            e.bb.state !== "defeated",
        )
        .map((e) => e.instanceId),
    );
    for (const id of this.meleeHolders)
      if (!activeSet.has(id)) this.meleeHolders.delete(id);
    for (const id of this.rangedHolders)
      if (!activeSet.has(id)) this.rangedHolders.delete(id);

    // Group alert propagation between compatible pack/allied enemies
    for (const source of enemies) {
      if (
        source.health.defeated ||
        !source.bb.targetConfirmed ||
        !source.def.supportsGroupAlert
      )
        continue;
      for (const ally of enemies) {
        if (
          ally === source ||
          ally.health.defeated ||
          ally.bb.targetConfirmed ||
          !ally.def.supportsGroupAlert
        )
          continue;
        const dist = Math.hypot(
          ally.bb.position.x - source.bb.position.x,
          ally.bb.position.z - source.bb.position.z,
        );
        if (dist <= 16) {
          ally.bb.alertedByGroup = true;
          ally.perception.forceAlert(source.bb.lastKnownPlayerPos ?? playerPos);
        }
      }
    }

    // Assign tactical surround/flank angles and attack tokens
    const engaged = enemies
      .filter((e) => !e.health.defeated && e.bb.targetConfirmed)
      .sort((a, b) => a.bb.distanceToPlayer - b.bb.distanceToPlayer);

    const flankAngles = [
      0,
      -Math.PI * 0.42,
      Math.PI * 0.42,
      -Math.PI * 0.78,
      Math.PI * 0.78,
    ];

    engaged.forEach((enemy, index) => {
      enemy.bb.assignedFlankAngle = flankAngles[index % flankAngles.length];

      const isCommittingMelee =
        enemy.bb.state === "prepare_attack" || enemy.bb.state === "attack";
      if (
        !isCommittingMelee &&
        enemy.bb.state !== "chase" &&
        enemy.bb.state !== "approach"
      ) {
        this.meleeHolders.delete(enemy.instanceId);
      }

      // Grant melee token up to maxSimultaneousMelee
      if (
        !this.meleeHolders.has(enemy.instanceId) &&
        this.meleeHolders.size < difficulty.maxSimultaneousMelee &&
        this.globalAttackLockTimer <= 0 &&
        enemy.bb.distanceToPlayer <=
          Math.max(4.5, enemy.def.stats.attackRange + 3.0)
      ) {
        this.meleeHolders.add(enemy.instanceId);
        this.globalAttackLockTimer = 0.28; // prevent frame-identical stun-lock
      }

      if (
        !this.rangedHolders.has(enemy.instanceId) &&
        this.rangedHolders.size < difficulty.maxSimultaneousRanged
      ) {
        this.rangedHolders.add(enemy.instanceId);
      }

      enemy.bb.hasMeleeToken = this.meleeHolders.has(enemy.instanceId);
      enemy.bb.hasRangedToken = this.rangedHolders.has(enemy.instanceId);
    });
  }

  getFlankPosition(enemy: EnemyEntity, playerPos: Vec3Like): Vec3Like {
    if (!enemy.def.canFlank || enemy.bb.hasMeleeToken) {
      return playerPos;
    }
    const baseAngle = Math.atan2(
      enemy.bb.position.x - playerPos.x,
      enemy.bb.position.z - playerPos.z,
    );
    const desiredAngle = baseAngle + enemy.bb.assignedFlankAngle;
    const radius = enemy.def.stats.preferredCombatDistance + 1.4;
    return {
      x: playerPos.x + Math.sin(desiredAngle) * radius,
      y: playerPos.y,
      z: playerPos.z + Math.cos(desiredAngle) * radius,
    };
  }

  rallyPack(
    caller: EnemyEntity,
    enemies: readonly EnemyEntity[],
    playerPos: Vec3Like,
  ): void {
    for (const ally of enemies) {
      if (ally === caller || ally.health.defeated) continue;
      const dist = Math.hypot(
        ally.bb.position.x - caller.bb.position.x,
        ally.bb.position.z - caller.bb.position.z,
      );
      if (dist <= 22 && ally.def.supportsGroupAlert) {
        ally.bb.alertedByGroup = true;
        ally.perception.forceAlert(playerPos);
      }
    }
  }

  reset(): void {
    this.meleeHolders.clear();
    this.rangedHolders.clear();
    this.globalAttackLockTimer = 0;
  }
}
