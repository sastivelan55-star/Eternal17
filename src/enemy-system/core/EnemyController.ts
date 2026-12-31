import { EnemyAbilityManager } from "../abilities/EnemyAbility";
import type { EnemySystemPorts } from "../adapters/contracts";
import { EnemyCoordinator } from "../encounters/EnemyCoordinator";
import {
  EnemyNavigation,
  SpatialHashGrid,
} from "../navigation/EnemyNavigation";
import type {
  DifficultyPreset,
  EnemyId,
  IncomingPlayerHit,
  NoiseCategory,
  NoiseEvent,
  Vec3Like,
} from "../types";
import { DEFAULT_NOISE_RADII } from "../perception/EnemyPerception";
import { EnemyEntity, type EnemyEntityCallbacks } from "./EnemyEntity";
import { defaultEnemyRegistry, type EnemyRegistry } from "./EnemyRegistry";

export class EnemyController {
  readonly navigation: EnemyNavigation;
  readonly abilities = new EnemyAbilityManager();
  readonly coordinator = new EnemyCoordinator();
  readonly spatialGrid = new SpatialHashGrid<
    EnemyEntity & { position: Vec3Like }
  >(6);
  readonly entities: EnemyEntity[] = [];
  private noiseEvents: NoiseEvent[] = [];
  private serial = 1;
  private noiseSerial = 1;
  private timeElapsed = 0;
  aiEnabled = true;
  difficulty: DifficultyPreset = "balanced";

  constructor(
    readonly ports: EnemySystemPorts,
    readonly registry: EnemyRegistry = defaultEnemyRegistry,
    private readonly callbacks: EnemyEntityCallbacks = {},
    private readonly maxActiveEnemies = 12,
  ) {
    this.navigation = new EnemyNavigation(ports.navigation);
  }

  emitNoise(
    category: NoiseCategory,
    position: Vec3Like,
    radiusOverride?: number,
    sourceEntityId?: string,
  ): NoiseEvent {
    const ev: NoiseEvent = {
      id: `noise_${this.noiseSerial++}`,
      category,
      position: { ...position },
      radius: radiusOverride ?? DEFAULT_NOISE_RADII[category],
      timestamp: this.timeElapsed,
      sourceEntityId,
    };
    this.noiseEvents.push(ev);
    if (this.noiseEvents.length > 32) this.noiseEvents.shift();
    return ev;
  }

  spawnEnemy(
    enemyId: EnemyId,
    position: Vec3Like,
    yaw = 0,
    patrolWaypoints: Vec3Like[] = [],
  ): EnemyEntity | null {
    if (this.entities.length >= this.maxActiveEnemies) return null;
    const def = this.registry.get(enemyId);
    const id = `${enemyId}_${this.serial++}`;
    const entity = new EnemyEntity(
      id,
      def,
      this.navigation,
      this.ports,
      this.difficulty,
      17017 + this.serial * 31,
      this.callbacks,
    );
    entity.spawn(position, yaw, patrolWaypoints);
    this.entities.push(entity);
    return entity;
  }

  despawnEnemy(instanceId: string): boolean {
    const idx = this.entities.findIndex((e) => e.instanceId === instanceId);
    if (idx < 0) return false;
    const [removed] = this.entities.splice(idx, 1);
    if (removed.def.tier === "boss") {
      this.ports.hud.hideBossBanner(removed.def.id);
    }
    return true;
  }

  setDifficulty(preset: DifficultyPreset): void {
    this.difficulty = preset;
    for (const e of this.entities) e.setDifficulty(preset);
  }

  step(dt: number): void {
    this.timeElapsed += dt;
    const player = this.ports.playerObservation.getObservableState();
    const obstacles = this.ports.navigation.getObstacles();

    // Update spatial grid for fast neighbor queries
    this.spatialGrid.clear();
    const wrapped = this.entities.map((e) =>
      Object.assign(e, { position: e.bb.position }),
    );
    for (const e of wrapped) {
      if (!e.health.defeated) this.spatialGrid.insert(e);
    }

    if (this.aiEnabled) {
      this.coordinator.update(
        dt,
        this.entities,
        player.position,
        this.entities[0]?.difficulty ?? {
          preset: this.difficulty,
          reactionDelay: 0.24,
          aggression: 1,
          attackVariance: 1,
          recoveryScale: 1,
          cooldownScale: 1,
          coordinationWeight: 1,
          maxSimultaneousMelee: 2,
          maxSimultaneousRanged: 1,
          adaptationMistakeRate: 0.2,
        },
      );
    }

    for (const e of this.entities) {
      const nearby = this.spatialGrid
        .queryRadius(e.bb.position, 4.5)
        .filter((other) => other.instanceId !== e.instanceId)
        .map((other) => ({
          position: other.bb.position,
          radius: other.def.dimensions.radius,
        }));

      e.fixedUpdate(
        dt,
        player,
        obstacles,
        this.noiseEvents,
        nearby,
        this.abilities,
        this.coordinator,
        this.entities,
        this.aiEnabled,
      );

      // Sync active status effects onto blackboard for HUD
      e.bb.activeStatusEffects.clear();
      for (const st of this.abilities.playerStatuses.keys()) {
        e.bb.activeStatusEffects.add(st);
      }
    }

    this.abilities.update(dt, player, obstacles, this.ports.damage, (x, z) =>
      this.navigation.sampleGroundHeight(x, z),
    );

    // Clear old noise events (> 0.6s)
    this.noiseEvents = this.noiseEvents.filter(
      (n) => this.timeElapsed - n.timestamp <= 0.6,
    );

    // Push HUD snapshots
    const nearest = this.findNearestTargetable(player.position);
    this.ports.hud.updateEnemyHud(
      this.entities.map((e) =>
        e.getHudSnapshot(e.instanceId === nearest?.instanceId),
      ),
    );
  }

  applyPlayerMeleeHit(
    origin: Vec3Like,
    forwardYaw: number,
    range: number,
    arcDeg: number,
    hit: Omit<IncomingPlayerHit, "hitPosition" | "attackerPosition">,
  ): {
    entity: EnemyEntity;
    result: ReturnType<EnemyEntity["receivePlayerHit"]>;
  }[] {
    const hits: {
      entity: EnemyEntity;
      result: ReturnType<EnemyEntity["receivePlayerHit"]>;
    }[] = [];
    const fwdX = -Math.sin(forwardYaw);
    const fwdZ = -Math.cos(forwardYaw);

    for (const e of this.entities) {
      if (e.health.defeated) continue;
      const dx = e.bb.position.x - origin.x;
      const dz = e.bb.position.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + e.def.dimensions.radius) continue;
      if (dist > 0.2 && arcDeg < 359) {
        const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
        const ang = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
        if (ang > arcDeg * 0.5) continue;
      }

      const result = e.receivePlayerHit({
        ...hit,
        attackerPosition: origin,
        hitPosition: {
          x: e.bb.position.x,
          y: e.bb.position.y + e.def.dimensions.height * 0.5,
          z: e.bb.position.z,
        },
      });
      hits.push({ entity: e, result });
    }
    return hits;
  }

  findNearestTargetable(pos: Vec3Like): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.entities) {
      if (e.health.defeated) continue;
      const d = Math.hypot(e.bb.position.x - pos.x, e.bb.position.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  resetAll(): void {
    for (const e of this.entities) {
      if (e.def.tier === "boss") {
        this.ports.hud.hideBossBanner(e.def.id);
      }
    }
    this.entities.length = 0;
    this.abilities.clearAll();
    this.coordinator.reset();
    this.spatialGrid.clear();
    this.noiseEvents = [];
    this.ports.hud.updateEnemyHud([]);
  }
}
