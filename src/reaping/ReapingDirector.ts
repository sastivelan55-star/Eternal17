import type { CycleManager } from "../cycle-system/CycleManager";
import type { EnemyController } from "../enemy-system/core/EnemyController";
import type { MemoryManager } from "../memory-system/MemoryManager";
import type { DestructibleManager } from "../open-world/exploration/DestructibleManager";
import type { HeightMap } from "../open-world/terrain/HeightMap";
import type { ResetCoordinator } from "../world-reset/ResetCoordinator";
import { DestructionManager } from "./DestructionManager";
import { InvasionDirector } from "./InvasionDirector";
import type { Phase8NpcAdapter } from "./NpcIntegrationAdapter";
import { RescueManager } from "./RescueManager";
import { ResourceExtraction } from "./ResourceExtraction";

export class ReapingDirector {
  readonly extraction = new ResourceExtraction();
  readonly destruction = new DestructionManager();
  readonly invasion: InvasionDirector;
  readonly rescue: RescueManager;
  private extractionTimer = 0;
  private collapseTimer = 0;

  constructor(
    private readonly cycleManager: CycleManager,
    npcAdapter: Phase8NpcAdapter,
    private readonly memory: MemoryManager,
    heightMap?: HeightMap,
  ) {
    this.invasion = new InvasionDirector(cycleManager.events, heightMap);
    this.rescue = new RescueManager(npcAdapter, cycleManager.events, memory);
  }

  beginReaping(
    enemies: EnemyController | undefined,
    playerPos: { x: number; y: number; z: number },
    destructibles?: DestructibleManager,
  ): void {
    const cycle = this.cycleManager.cycle;
    this.cycleManager.fsm.forceState("RESOURCE_EXTRACTION");
    this.extraction.start();
    this.extractionTimer = 0;
    this.destruction.setStage("structural", destructibles);
    this.cycleManager.events.emit("ResourceHarvestStarted", {
      cycle,
      duration: this.extraction.duration,
    });

    this.rescue.beginInvasion(cycle, "dawnfall_village");
    this.invasion.start(
      cycle,
      enemies,
      playerPos,
      this.cycleManager.getVariation().invasionDirectionRad,
    );
  }

  triggerCollapse(destructibles?: DestructibleManager): void {
    if (this.cycleManager.fsm.state === "WORLD_COLLAPSE" || this.cycleManager.fsm.state === "REBIRTH") {
      return;
    }
    this.cycleManager.fsm.forceState("WORLD_COLLAPSE");
    this.destruction.setStage("divine_collapse", destructibles);
    this.collapseTimer = 0;
    this.invasion.stop();
    this.cycleManager.events.emit("WorldCollapseStarted", {
      cycle: this.cycleManager.cycle,
    });
  }

  update(
    dt: number,
    enemies: EnemyController | undefined,
    playerPos: { x: number; y: number; z: number },
    destructibles: DestructibleManager | undefined,
    onEnterRebirth: () => void,
    resetCoordinator?: ResetCoordinator,
  ): void {
    const state = this.cycleManager.fsm.state;
    const cycle = this.cycleManager.cycle;

    if (state === "RESOURCE_EXTRACTION") {
      this.extractionTimer += dt;
      this.extraction.update(dt);
      this.invasion.update(
        dt,
        cycle,
        enemies,
        playerPos,
        this.cycleManager.getVariation().invasionDirectionRad,
      );
      if (this.extractionTimer >= 6.0) {
        this.cycleManager.fsm.forceState("MONSTER_INVASION");
        this.destruction.setStage("regional", destructibles);
      }
      return;
    }

    if (state === "MONSTER_INVASION") {
      this.extraction.update(dt);
      const status = this.invasion.update(
        dt,
        cycle,
        enemies,
        playerPos,
        this.cycleManager.getVariation().invasionDirectionRad,
      );
      if (status === "completed") {
        this.triggerCollapse(destructibles);
      }
      return;
    }

    if (state === "WORLD_COLLAPSE") {
      this.collapseTimer += dt;
      this.destruction.update(dt);
      if (this.collapseTimer >= 4.0) {
        this.cycleManager.fsm.forceState("REBIRTH");
        // Record cycle summary & unlock first-reaping + Echo Memory
        this.cycleManager.history.record({
          cycle,
          survivedReaping: true,
          rescuedCivilians: this.rescue.getRescuedIds(),
          enemiesDefeated: this.invasion.enemiesDefeatedThisInvasion,
          memoriesUnlocked: this.memory.getAll().map((m) => m.id),
          endedAtRemaining: 0,
          timestamp: Date.now(),
        });
        this.memory.unlock("the_first_reaping", cycle);
        this.memory.unlock("maliths_harvest", cycle);
        this.memory.unlockEchoMemory();
        if (cycle >= 2) this.memory.unlock("forgotten_neighbours", cycle);
        onEnterRebirth();
        void resetCoordinator;
      }
    }
  }

  restore(destructibles?: DestructibleManager): void {
    this.extraction.restore();
    this.destruction.restore(destructibles);
    this.invasion.stop();
    this.rescue.resetForNextCycle();
  }
}
