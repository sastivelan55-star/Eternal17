import type {
  AIState,
  ArmourRegionDefinition,
  ArmourRegionId,
  IncomingPlayerHit,
  Vec3Like,
  WeaponCategory,
  WeakPointDefinition,
  WeakPointId,
} from "../types";

export interface ArmourRuntimeState {
  definition: ArmourRegionDefinition;
  currentDurability: number;
  broken: boolean;
}

export interface WeakPointRuntimeState {
  definition: WeakPointDefinition;
  integrity: number;
  destroyed: boolean;
}

export class EnemyWeakness {
  private armour = new Map<ArmourRegionId, ArmourRuntimeState>();
  private weakPoints = new Map<WeakPointId, WeakPointRuntimeState>();
  private baseArmourReduction: number;

  constructor(
    armourRegions: readonly ArmourRegionDefinition[],
    weakPoints: readonly WeakPointDefinition[],
    baseArmourReduction: number,
  ) {
    this.baseArmourReduction = baseArmourReduction;
    for (const r of armourRegions) {
      this.armour.set(r.id, {
        definition: r,
        currentDurability: r.durability,
        broken: false,
      });
    }
    for (const w of weakPoints) {
      this.weakPoints.set(w.id, {
        definition: w,
        integrity: w.maxIntegrity ?? 100,
        destroyed: false,
      });
    }
  }

  getBrokenArmourIds(): ArmourRegionId[] {
    const out: ArmourRegionId[] = [];
    for (const [id, st] of this.armour) if (st.broken) out.push(id);
    return out;
  }

  getDestroyedWeakPointIds(): WeakPointId[] {
    const out: WeakPointId[] = [];
    for (const [id, st] of this.weakPoints) if (st.destroyed) out.push(id);
    return out;
  }

  getArmourState(id: ArmourRegionId): ArmourRuntimeState | undefined {
    return this.armour.get(id);
  }

  getWeakPointState(id: WeakPointId): WeakPointRuntimeState | undefined {
    return this.weakPoints.get(id);
  }

  getExposedWeakPoints(currentState: AIState): WeakPointId[] {
    const exposed: WeakPointId[] = [];
    for (const [id, wp] of this.weakPoints) {
      if (wp.destroyed) continue;
      if (wp.definition.requiresArmourBroken) {
        const arm = this.armour.get(wp.definition.requiresArmourBroken);
        if (!arm?.broken) continue;
      }
      if (
        wp.definition.requiresExposureState &&
        !wp.definition.requiresExposureState.includes(currentState)
      ) {
        continue;
      }
      exposed.push(id);
    }
    return exposed;
  }

  private isBehindEnemy(
    enemyPos: Vec3Like,
    enemyYaw: number,
    attackerPos: Vec3Like,
  ): boolean {
    const fwdX = -Math.sin(enemyYaw);
    const fwdZ = -Math.cos(enemyYaw);
    const dx = attackerPos.x - enemyPos.x;
    const dz = attackerPos.z - enemyPos.z;
    const len = Math.hypot(dx, dz) || 1;
    const dot = (dx / len) * fwdX + (dz / len) * fwdZ;
    return dot < -0.3;
  }

  evaluateIncomingHit(
    hit: IncomingPlayerHit,
    currentState: AIState,
    enemyPos: Vec3Like,
    enemyYaw: number,
    weaponArmourBonus: number,
    weaponWeakPointBonus: number,
  ): {
    healthMultiplier: number;
    postureMultiplier: number;
    hitWeakPoint?: WeakPointId;
    damagedArmour?: ArmourRegionId;
    armourBroken?: ArmourRegionId;
    crystalBroken?: WeakPointId;
  } {
    let healthMultiplier = 1 - this.baseArmourReduction;
    let postureMultiplier = 1;
    let hitWeakPoint: WeakPointId | undefined;
    let damagedArmour: ArmourRegionId | undefined;
    let armourBroken: ArmourRegionId | undefined;
    let crystalBroken: WeakPointId | undefined;

    const isHeavyWeapon =
      hit.weaponCategory === "earthbreaker" || hit.attackType === "heavy";

    // Check explicit or positional weak point hit
    const exposed = this.getExposedWeakPoints(currentState);
    let candidateWp = hit.targetWeakPoint;
    if (!candidateWp && exposed.length > 0) {
      for (const wpId of exposed) {
        const wp = this.weakPoints.get(wpId)!;
        if (wp.definition.isRearCone) {
          if (this.isBehindEnemy(enemyPos, enemyYaw, hit.attackerPosition)) {
            candidateWp = wpId;
            break;
          }
        } else if (
          wp.definition.requiresArmourBroken ||
          wp.definition.requiresExposureState
        ) {
          candidateWp = wpId;
          break;
        }
      }
    }

    if (candidateWp && exposed.includes(candidateWp)) {
      const wp = this.weakPoints.get(candidateWp)!;
      hitWeakPoint = candidateWp;
      healthMultiplier = wp.definition.damageMultiplier * weaponWeakPointBonus;
      postureMultiplier = wp.definition.postureMultiplier;
      if (wp.definition.destructible && !wp.destroyed) {
        const crystalDamage =
          hit.amount * (hit.weaponCategory === "celestial_spear" ? 1.35 : 1.0);
        wp.integrity = Math.max(0, wp.integrity - crystalDamage);
        if (wp.integrity <= 0) {
          wp.destroyed = true;
          crystalBroken = candidateWp;
        }
      }
    } else if (this.armour.size > 0) {
      const targetRegion: ArmourRegionId =
        hit.targetArmourRegion ??
        this.pickNearestIntactArmour(hit.hitPosition, enemyPos);
      const region = this.armour.get(targetRegion);
      if (region && !region.broken) {
        damagedArmour = targetRegion;
        healthMultiplier = 1 - region.definition.damageReduction;
        const armourDmg =
          hit.amount *
          (hit.armourMultiplier ?? 1) *
          weaponArmourBonus *
          (isHeavyWeapon ? region.definition.heavyBonusMultiplier : 1.0);
        region.currentDurability = Math.max(
          0,
          region.currentDurability - armourDmg,
        );
        if (region.currentDurability <= 0) {
          region.broken = true;
          armourBroken = targetRegion;
          healthMultiplier = 1.0;
          postureMultiplier = 1.5;
        }
      } else if (this.armour.get("chest")?.broken) {
        // Chest armour already broken: ordinary hits deal full unmitigated damage
        healthMultiplier = 1.0;
      }
    }

    // Bonus damage on stagger
    if (currentState === "stagger") {
      healthMultiplier = Math.max(healthMultiplier, 1.35);
    }

    return {
      healthMultiplier,
      postureMultiplier,
      hitWeakPoint,
      damagedArmour,
      armourBroken,
      crystalBroken,
    };
  }

  private pickNearestIntactArmour(
    hitPos: Vec3Like,
    enemyPos: Vec3Like,
  ): ArmourRegionId {
    const chest = this.armour.get("chest");
    const dx = hitPos.x - enemyPos.x;
    const dy = hitPos.y - enemyPos.y;
    if (dy < enemyPos.y + 1.1 && !this.armour.get("legs")?.broken)
      return "legs";
    if (dx < -0.35 && !this.armour.get("left_shoulder")?.broken)
      return "left_shoulder";
    if (dx > 0.35 && !this.armour.get("right_shoulder")?.broken)
      return "right_shoulder";
    if (chest && !chest.broken) return "chest";
    for (const [id, st] of this.armour) if (!st.broken) return id;
    return "chest";
  }

  static getDefaultArmourBonus(category: WeaponCategory): number {
    switch (category) {
      case "earthbreaker":
        return 1.85;
      case "celestial_spear":
        return 1.1;
      case "echo_blade":
      case "divine_blade":
        return 1.0;
      case "twin_fangs":
        return 0.75;
      default:
        return 1.0;
    }
  }

  reset(): void {
    for (const st of this.armour.values()) {
      st.currentDurability = st.definition.durability;
      st.broken = false;
    }
    for (const st of this.weakPoints.values()) {
      st.integrity = st.definition.maxIntegrity ?? 100;
      st.destroyed = false;
    }
  }
}
