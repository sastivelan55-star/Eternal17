import type { CycleEventBus } from "../cycle-system/CycleEvents";
import type { EnemyController } from "../enemy-system/core/EnemyController";
import type { EnemyId } from "../enemy-system/types";
import type { HeightMap } from "../open-world/terrain/HeightMap";

export class InvasionDirector {
  active = false;
  wave = 0;
  elapsed = 0;
  readonly maxDuration = 90.0;
  private spawnedIds = new Set<string>();
  enemiesDefeatedThisInvasion = 0;

  constructor(
    private readonly events?: CycleEventBus,
    private readonly heightMap?: HeightMap,
  ) {}

  start(
    cycle: number,
    enemies: EnemyController | undefined,
    playerPos: { x: number; y: number; z: number },
    invasionAngleRad = 0,
  ): void {
    this.active = true;
    this.wave = 1;
    this.elapsed = 0;
    this.spawnedIds.clear();
    this.enemiesDefeatedThisInvasion = 0;

    this.spawnWave(1, cycle, enemies, playerPos, invasionAngleRad);
    this.events?.emit("MonsterInvasionStarted", { cycle, wave: 1 });
  }

  private spawnWave(
    wave: number,
    cycle: number,
    enemies: EnemyController | undefined,
    playerPos: { x: number; y: number; z: number },
    angleBase: number,
  ): void {
    if (!enemies) return;
    const specs: { id: EnemyId; offsetAng: number; dist: number }[] =
      wave === 1
        ? [
            { id: "hollow_beast", offsetAng: 0.25, dist: 18 },
            { id: "hollow_beast", offsetAng: -0.35, dist: 20 },
          ]
        : wave === 2
          ? [
              { id: "hollow_beast", offsetAng: 0.8, dist: 22 },
              { id: "shadow_walker", offsetAng: -0.9, dist: 21 },
            ]
          : [
              {
                id: cycle >= 2 ? "stone_guardian" : "shadow_walker",
                offsetAng: 0,
                dist: 24,
              },
            ];

    for (const s of specs) {
      const ang = angleBase + s.offsetAng;
      const sx = Math.max(-380, Math.min(380, playerPos.x + Math.cos(ang) * s.dist));
      const sz = Math.max(-380, Math.min(380, playerPos.z + Math.sin(ang) * s.dist));
      const sy = this.heightMap ? this.heightMap.sampleHeight(sx, sz) : playerPos.y;
      const ent = enemies.spawnEnemy(s.id, { x: sx, y: sy, z: sz }, ang + Math.PI);
      if (ent) this.spawnedIds.add(ent.instanceId);
    }
  }

  update(
    dt: number,
    cycle: number,
    enemies: EnemyController | undefined,
    playerPos: { x: number; y: number; z: number },
    invasionAngleRad = 0,
  ): "ongoing" | "completed" {
    if (!this.active) return "completed";
    this.elapsed += dt;

    if (this.wave === 1 && this.elapsed >= 18) {
      this.wave = 2;
      this.spawnWave(2, cycle, enemies, playerPos, invasionAngleRad);
      this.events?.emit("MonsterInvasionStarted", { cycle, wave: 2 });
    } else if (this.wave === 2 && this.elapsed >= 42) {
      this.wave = 3;
      this.spawnWave(3, cycle, enemies, playerPos, invasionAngleRad);
      this.events?.emit("MonsterInvasionStarted", { cycle, wave: 3 });
    }

    if (enemies) {
      let aliveCount = 0;
      let defeatedCount = 0;
      for (const e of enemies.entities) {
        if (!this.spawnedIds.has(e.instanceId)) continue;
        if (e.health.defeated) defeatedCount++;
        else aliveCount++;
      }
      this.enemiesDefeatedThisInvasion = defeatedCount;
      if (this.wave >= 3 && aliveCount === 0 && this.elapsed > 5) {
        this.active = false;
        return "completed";
      }
    }

    if (this.elapsed >= this.maxDuration) {
      this.active = false;
      return "completed";
    }
    return "ongoing";
  }

  stop(): void {
    this.active = false;
    this.wave = 0;
    this.elapsed = 0;
    this.spawnedIds.clear();
  }
}
