import type { CycleManager } from "../cycle-system/CycleManager";

export interface ResettableSubsystem {
  readonly id: string;
  prepareReset?(): void;
  capturePersistentState?(): void;
  clearTransientState?(): void;
  restoreBaseline?(): void;
  applyPersistentState?(): void;
  validateReset?(): boolean;
  resumeGameplay?(): void;
}

export interface ResetReport {
  fromCycle: number;
  toCycle: number;
  durationMs: number;
  validated: boolean;
  subsystemsRun: number;
}

export class ResetCoordinator {
  private subsystems: ResettableSubsystem[] = [];
  private resetInProgress = false;
  lastReport: ResetReport | null = null;

  constructor(private readonly cycleManager: CycleManager) {}

  register(subsystem: ResettableSubsystem): void {
    if (!this.subsystems.some((s) => s.id === subsystem.id)) {
      this.subsystems.push(subsystem);
    }
  }

  unregister(id: string): void {
    this.subsystems = this.subsystems.filter((s) => s.id !== id);
  }

  get isResetting(): boolean {
    return this.resetInProgress;
  }

  /**
   * Executes the deterministic 19-step world restoration with re-entrancy guard.
   * Never increments cycle twice, even if triggered during cinematic skip.
   */
  executeReset(commitSave?: () => void): ResetReport | null {
    if (this.resetInProgress) return null;
    this.resetInProgress = true;
    const t0 = performance.now();
    const fromCycle = this.cycleManager.cycle;
    const toCycle = fromCycle + 1;

    try {
      this.cycleManager.fsm.forceState("RESTORING");
      this.cycleManager.events.emit("WorldResetStarted", {
        cycle: fromCycle,
        fromState: "REBIRTH",
      });

      // 1-2. Prepare reset (lock inputs & stop spawns)
      for (const s of this.subsystems) s.prepareReset?.();
      // 3. Capture persistent progression
      for (const s of this.subsystems) s.capturePersistentState?.();
      // 4-5. Clear transient projectiles, statuses, effects
      for (const s of this.subsystems) s.clearTransientState?.();
      // 6-9. Restore enemies, environment baseline, NPCs, resources
      for (const s of this.subsystems) s.restoreBaseline?.();
      // 10-13. Reapply persistent discoveries, spawn Jack, weapon, HP/stamina
      for (const s of this.subsystems) s.applyPersistentState?.();

      // 14-15. Validate terrain, collision, and required entities
      let validated = true;
      for (const s of this.subsystems) {
        if (s.validateReset && !s.validateReset()) {
          validated = false;
        }
      }

      // 16-18. Increment cycle exactly once, restore 17:00, commit save
      this.cycleManager.prepareNextCycle(toCycle);
      commitSave?.();

      // 19. Resume gameplay
      for (const s of this.subsystems) s.resumeGameplay?.();

      const durationMs = Math.round((performance.now() - t0) * 100) / 100;
      const report: ResetReport = {
        fromCycle,
        toCycle,
        durationMs,
        validated,
        subsystemsRun: this.subsystems.length,
      };
      this.lastReport = report;
      this.cycleManager.events.emit("WorldResetCompleted", {
        cycle: fromCycle,
        nextCycle: toCycle,
        durationMs,
      });
      return report;
    } finally {
      this.resetInProgress = false;
    }
  }
}
