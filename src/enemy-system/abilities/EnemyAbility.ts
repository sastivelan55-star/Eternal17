import type {
  EnemyDamageAdapter,
  ObservablePlayerState,
} from "../adapters/contracts";
import { segmentIntersectsObstacle } from "../perception/EnemyPerception";
import type {
  EnemyId,
  ObstacleVolume,
  StatusEffectSpec,
  StatusEffectType,
  Vec3Like,
} from "../types";

export interface ActiveProjectile {
  id: string;
  active: boolean;
  sourceInstanceId: string;
  sourceEnemyId: EnemyId;
  attackId: string;
  attackInstanceId: string;
  position: Vec3Like;
  velocity: Vec3Like;
  radius: number;
  damage: number;
  postureDamage: number;
  age: number;
  maxLifetime: number;
  kind: "venom" | "broken_light";
  createsPoisonPool: boolean;
  statusEffect?: StatusEffectSpec;
}

export interface ActiveShockwave {
  id: string;
  sourceInstanceId: string;
  sourceEnemyId: EnemyId;
  attackId: string;
  attackInstanceId: string;
  center: Vec3Like;
  currentRadius: number;
  maxRadius: number;
  speed: number;
  bandThickness: number;
  damage: number;
  postureDamage: number;
  hitClaimed: boolean;
}

export interface ActivePoisonPool {
  id: string;
  center: Vec3Like;
  radius: number;
  remainingDuration: number;
  tickTimer: number;
  spec: StatusEffectSpec;
}

export interface ActiveDecoy {
  id: string;
  ownerInstanceId: string;
  position: Vec3Like;
  yaw: number;
  velocity: Vec3Like;
  remainingDuration: number;
}

export interface ActiveStatusInstance {
  type: StatusEffectType;
  stacks: number;
  remainingDuration: number;
  tickTimer: number;
  spec: StatusEffectSpec;
}

export class EnemyAbilityManager {
  readonly projectiles: ActiveProjectile[] = [];
  readonly shockwaves: ActiveShockwave[] = [];
  readonly poisonPools: ActivePoisonPool[] = [];
  readonly decoys: ActiveDecoy[] = [];
  readonly playerStatuses = new Map<StatusEffectType, ActiveStatusInstance>();
  private serial = 1;
  private readonly maxProjectiles = 24;
  private readonly maxPoisonPools = 8;

  constructor(private readonly poisonResistance = 0) {
    for (let i = 0; i < this.maxProjectiles; i++) {
      this.projectiles.push({
        id: `proj_${i}`,
        active: false,
        sourceInstanceId: "",
        sourceEnemyId: "venom_queen",
        attackId: "",
        attackInstanceId: "",
        position: { x: 0, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        radius: 0.45,
        damage: 0,
        postureDamage: 0,
        age: 0,
        maxLifetime: 4.5,
        kind: "venom",
        createsPoisonPool: false,
      });
    }
  }

  spawnProjectile(
    params: Omit<ActiveProjectile, "id" | "active" | "age">,
  ): ActiveProjectile | null {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return null;
    Object.assign(slot, params, { active: true, age: 0 });
    return slot;
  }

  spawnShockwave(
    params: Omit<ActiveShockwave, "id" | "currentRadius" | "hitClaimed">,
  ): void {
    this.shockwaves.push({
      id: `wave_${this.serial++}`,
      currentRadius: 0.6,
      hitClaimed: false,
      ...params,
    });
  }

  spawnPoisonPool(
    center: Vec3Like,
    radius: number,
    duration: number,
    spec: StatusEffectSpec,
  ): void {
    if (this.poisonPools.length >= this.maxPoisonPools) {
      this.poisonPools.shift();
    }
    this.poisonPools.push({
      id: `pool_${this.serial++}`,
      center: { ...center },
      radius,
      remainingDuration: duration,
      tickTimer: 0.25,
      spec,
    });
  }

  spawnDecoys(
    ownerInstanceId: string,
    anchor: Vec3Like,
    yaw: number,
    count = 2,
  ): void {
    // Limit to 2 active decoys per owner
    const existing = this.decoys.filter(
      (d) => d.ownerInstanceId === ownerInstanceId,
    );
    while (existing.length + count > 2) {
      const idx = this.decoys.findIndex(
        (d) => d.ownerInstanceId === ownerInstanceId,
      );
      if (idx >= 0) this.decoys.splice(idx, 1);
      else break;
    }

    for (let i = 0; i < count; i++) {
      const side = i === 0 ? -1 : 1;
      const angle = yaw + side * 1.1;
      this.decoys.push({
        id: `decoy_${this.serial++}`,
        ownerInstanceId,
        position: {
          x: anchor.x + Math.sin(angle) * 2.2,
          y: anchor.y,
          z: anchor.z + Math.cos(angle) * 2.2,
        },
        yaw,
        velocity: {
          x: Math.sin(angle + side * 0.4) * 3.8,
          y: 0,
          z: Math.cos(angle + side * 0.4) * 3.8,
        },
        remainingDuration: 4.5,
      });
    }
  }

  applyStatusToPlayer(spec: StatusEffectSpec): void {
    const existing = this.playerStatuses.get(spec.type);
    if (existing) {
      existing.stacks = Math.min(spec.maxStacks, existing.stacks + 1);
      existing.remainingDuration = spec.duration;
    } else {
      this.playerStatuses.set(spec.type, {
        type: spec.type,
        stacks: 1,
        remainingDuration: spec.duration,
        tickTimer: spec.tickInterval,
        spec,
      });
    }
  }

  update(
    dt: number,
    player: ObservablePlayerState,
    obstacles: readonly ObstacleVolume[],
    damageAdapter: EnemyDamageAdapter,
    sampleGroundHeight: (x: number, z: number) => number,
  ): void {
    // Update projectiles
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxLifetime) {
        p.active = false;
        continue;
      }

      const prev = { ...p.position };
      p.position.x += p.velocity.x * dt;
      p.position.y += p.velocity.y * dt;
      p.position.z += p.velocity.z * dt;

      // Gravity slight arc for venom
      if (p.kind === "venom") {
        p.velocity.y -= 5.4 * dt;
      }

      // Ground collision
      const groundY = sampleGroundHeight(p.position.x, p.position.z);
      if (p.position.y <= groundY + 0.15) {
        if (p.createsPoisonPool && p.statusEffect) {
          this.spawnPoisonPool(
            { x: p.position.x, y: groundY, z: p.position.z },
            2.4,
            7.5,
            p.statusEffect,
          );
        }
        p.active = false;
        continue;
      }

      // Obstacle collision
      let blocked = false;
      for (const obs of obstacles) {
        if (segmentIntersectsObstacle(prev, p.position, obs)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        p.active = false;
        continue;
      }

      // Player collision
      if (player.alive) {
        const dx = p.position.x - player.position.x;
        const dy = p.position.y - (player.position.y + player.height * 0.5);
        const dz = p.position.z - player.position.z;
        const hitDist = p.radius + player.radius;
        if (dx * dx + dy * dy + dz * dz <= hitDist * hitDist) {
          const res = damageAdapter.requestPlayerDamage({
            sourceEnemyInstanceId: p.sourceInstanceId,
            sourceEnemyId: p.sourceEnemyId,
            attackId: p.attackId,
            attackInstanceId: `${p.attackInstanceId}:${p.id}`,
            amount: p.damage,
            postureDamage: p.postureDamage,
            knockback: {
              x: p.velocity.x * 0.15,
              y: 0,
              z: p.velocity.z * 0.15,
            },
            hitPosition: { ...p.position },
            blockable: true,
            parryable: false,
            dodgeable: true,
            statusEffect: p.statusEffect,
          });
          if (res.accepted && p.statusEffect) {
            this.applyStatusToPlayer(p.statusEffect);
          }
          if (p.createsPoisonPool && p.statusEffect) {
            this.spawnPoisonPool(
              { x: p.position.x, y: groundY, z: p.position.z },
              2.2,
              6.5,
              p.statusEffect,
            );
          }
          p.active = false;
        }
      }
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.currentRadius += w.speed * dt;
      if (!w.hitClaimed && player.alive) {
        const dist = Math.hypot(
          player.position.x - w.center.x,
          player.position.z - w.center.z,
        );
        const withinRing =
          Math.abs(dist - w.currentRadius) <= w.bandThickness + player.radius;
        const jumpedOver =
          player.position.y > w.center.y + 0.65 && !player.grounded;
        if (withinRing && !jumpedOver) {
          w.hitClaimed = true;
          damageAdapter.requestPlayerDamage({
            sourceEnemyInstanceId: w.sourceInstanceId,
            sourceEnemyId: w.sourceEnemyId,
            attackId: w.attackId,
            attackInstanceId: w.attackInstanceId,
            amount: w.damage,
            postureDamage: w.postureDamage,
            knockback: {
              x: ((player.position.x - w.center.x) / Math.max(0.1, dist)) * 3.5,
              y: 0,
              z: ((player.position.z - w.center.z) / Math.max(0.1, dist)) * 3.5,
            },
            hitPosition: { ...player.position },
            blockable: false,
            parryable: false,
            dodgeable: true,
            jumpable: true,
          });
        }
      }
      if (w.currentRadius >= w.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Update poison pools
    for (let i = this.poisonPools.length - 1; i >= 0; i--) {
      const pool = this.poisonPools[i];
      pool.remainingDuration -= dt;
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0 && player.alive) {
        pool.tickTimer = 0.6;
        const dist = Math.hypot(
          player.position.x - pool.center.x,
          player.position.z - pool.center.z,
        );
        if (
          dist <= pool.radius + player.radius &&
          player.position.y <= pool.center.y + 1.0
        ) {
          this.applyStatusToPlayer(pool.spec);
        }
      }
      if (pool.remainingDuration <= 0) {
        this.poisonPools.splice(i, 1);
      }
    }

    // Update decoys (non-damaging illusions)
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.remainingDuration -= dt;
      d.position.x += d.velocity.x * dt;
      d.position.z += d.velocity.z * dt;
      d.position.y = sampleGroundHeight(d.position.x, d.position.z);
      if (d.remainingDuration <= 0) {
        this.decoys.splice(i, 1);
      }
    }

    // Update player poison status ticks
    for (const [type, st] of this.playerStatuses) {
      st.remainingDuration -= dt;
      st.tickTimer -= dt;
      if (st.tickTimer <= 0 && player.alive) {
        st.tickTimer = st.spec.tickInterval;
        const dmg =
          st.spec.damagePerTick * st.stacks * (1 - this.poisonResistance);
        if (dmg > 0) {
          damageAdapter.requestPlayerDamage({
            sourceEnemyInstanceId: "status_effect",
            sourceEnemyId: "venom_queen",
            attackId: "poison_tick",
            attackInstanceId: `poison:${this.serial++}`,
            amount: dmg,
            postureDamage: 0,
            knockback: { x: 0, y: 0, z: 0 },
            hitPosition: { ...player.position },
            blockable: false,
            parryable: false,
            dodgeable: false,
            statusEffect: st.spec,
          });
        }
      }
      if (st.remainingDuration <= 0 || !player.alive) {
        this.playerStatuses.delete(type);
      }
    }
  }

  clearAll(): void {
    for (const p of this.projectiles) p.active = false;
    this.shockwaves.length = 0;
    this.poisonPools.length = 0;
    this.decoys.length = 0;
    this.playerStatuses.clear();
  }
}
