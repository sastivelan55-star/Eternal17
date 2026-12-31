import type {
  NavigationAdapter,
  WorldEventAdapter,
} from "../adapters/contracts";
import type {
  EnemyId,
  SpawnPointConfig,
  Vec3Like,
  WorldLifecycleEvent,
} from "../types";

export interface SpawnValidationResult {
  valid: boolean;
  position: Vec3Like;
  reason?: string;
}

export class EnemySpawner {
  private cooldowns = new Map<string, number>();
  private activePerPoint = new Map<string, Set<string>>();
  private unsubscribe?: () => void;

  constructor(
    private readonly spawnPoints: readonly SpawnPointConfig[],
    private readonly nav: NavigationAdapter,
    private readonly worldEvents: WorldEventAdapter,
    private readonly maxGlobalEnemies = 12,
  ) {
    this.unsubscribe = this.worldEvents.subscribe((ev) =>
      this.handleWorldEvent(ev),
    );
  }

  private handleWorldEvent(ev: WorldLifecycleEvent): void {
    if (ev.type === "WorldReset" || ev.type === "CycleStarted") {
      this.resetAll();
    } else if (ev.type === "EnemyDefeated" || ev.type === "BossDefeated") {
      for (const [pointId, set] of this.activePerPoint) {
        if (set.delete(ev.instanceId)) {
          const cfg = this.spawnPoints.find((s) => s.id === pointId);
          if (cfg) this.cooldowns.set(pointId, cfg.cooldown);
        }
      }
    }
  }

  validateSpawnPosition(
    desired: Vec3Like,
    playerPos: Vec3Like,
    entityRadius: number,
    minClearanceFromPlayer = 4.5,
  ): SpawnValidationResult {
    if (!Number.isFinite(desired.x) || !Number.isFinite(desired.z)) {
      return {
        valid: false,
        position: desired,
        reason: "Non-finite coordinates",
      };
    }
    const distPlayer = Math.hypot(
      desired.x - playerPos.x,
      desired.z - playerPos.z,
    );
    if (distPlayer < minClearanceFromPlayer) {
      return { valid: false, position: desired, reason: "Too close to Jack" };
    }
    if (!this.nav.isPositionWalkable(desired.x, desired.z, entityRadius, 46)) {
      return {
        valid: false,
        position: desired,
        reason: "Blocked or unwalkable terrain",
      };
    }
    const y = this.nav.sampleTerrainHeight(desired.x, desired.z);
    return { valid: true, position: { x: desired.x, y, z: desired.z } };
  }

  update(
    dt: number,
    playerPos: Vec3Like,
    totalActiveCount: number,
    spawnCallback: (cfg: SpawnPointConfig, pos: Vec3Like) => string | null,
    despawnCallback: (instanceId: string) => void,
    getEnemyPosition: (instanceId: string) => Vec3Like | null,
  ): void {
    for (const [id, rem] of this.cooldowns) {
      if (rem - dt <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, rem - dt);
    }

    // Despawn out-of-range enemies cleanly
    for (const cfg of this.spawnPoints) {
      const set = this.activePerPoint.get(cfg.id);
      if (!set) continue;
      for (const instId of [...set]) {
        const pos = getEnemyPosition(instId);
        if (!pos) {
          set.delete(instId);
          continue;
        }
        const dist = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z);
        if (dist > cfg.despawnDistance) {
          despawnCallback(instId);
          set.delete(instId);
        }
      }
    }

    // Trigger new spawns within activation range under population caps
    for (const cfg of this.spawnPoints) {
      if (totalActiveCount >= this.maxGlobalEnemies) break;
      if ((this.cooldowns.get(cfg.id) ?? 0) > 0) continue;
      const set = this.activePerPoint.get(cfg.id) ?? new Set<string>();
      if (set.size >= cfg.maxPopulation) continue;

      const distToPlayer = Math.hypot(
        cfg.position.x - playerPos.x,
        cfg.position.z - playerPos.z,
      );
      if (distToPlayer > cfg.activationRange) continue;

      const check = this.validateSpawnPosition(cfg.position, playerPos, 0.8);
      if (!check.valid) continue;

      const instId = spawnCallback(cfg, check.position);
      if (instId) {
        set.add(instId);
        this.activePerPoint.set(cfg.id, set);
        totalActiveCount++;
      }
    }
  }

  getGroupPresets(
    group: SpawnPointConfig["group"],
  ): readonly SpawnPointConfig[] {
    return this.spawnPoints.filter((s) => s.group === group);
  }

  static createDefaultSpawnTable(): SpawnPointConfig[] {
    const mk = (
      id: string,
      group: SpawnPointConfig["group"],
      enemyId: EnemyId,
      x: number,
      z: number,
      maxPopulation = 1,
    ): SpawnPointConfig => ({
      id,
      group,
      enemyId,
      position: { x, y: 0, z },
      yaw: 0,
      patrolRadius: 6,
      activationRange: 28,
      despawnDistance: 55,
      cooldown: 15,
      maxPopulation,
    });

    return [
      mk("forest_pack_1", "forest", "hollow_beast", -14, -12, 2),
      mk("forest_pack_2", "forest", "hollow_beast", 14, -15, 1),
      mk("outskirts_1", "village_outskirts", "hollow_beast", 12, 10, 2),
      mk("mountain_1", "mountain_ruins", "stone_guardian", -18, -22, 1),
      mk("ruins_assassin", "mountain_ruins", "shadow_walker", 16, -24, 1),
      mk("temple_boss", "temple", "venom_queen", 20, -10, 1),
      mk("gateway_boss", "celestial_gateway", "fallen_seraph", 0, -26, 1),
      mk("reaping_wave_1", "reaping_invasion", "hollow_beast", -12, -16, 2),
      mk("reaping_wave_2", "reaping_invasion", "shadow_walker", 12, -18, 1),
      mk("reaping_wave_3", "reaping_invasion", "stone_guardian", 0, -22, 1),
    ];
  }

  resetAll(): void {
    this.cooldowns.clear();
    this.activePerPoint.clear();
  }

  dispose(): void {
    this.unsubscribe?.();
  }
}
