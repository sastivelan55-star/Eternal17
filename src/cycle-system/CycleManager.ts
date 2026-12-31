import { CycleClock } from "../timeloop/CycleClock";
import {
  CYCLE_THRESHOLDS,
  getCycleObjective,
  type CycleStateId,
} from "./CycleConfig";
import { CycleEventBus } from "./CycleEvents";
import { CycleHistory, type CycleVariationProfile } from "./CycleHistory";
import { CycleStateMachine } from "./CycleStateMachine";

export class CycleManager {
  readonly events = new CycleEventBus();
  readonly fsm = new CycleStateMachine();
  readonly history = new CycleHistory();
  private firedThresholds = new Set<string>();

  constructor(
    readonly clock: CycleClock,
    readonly worldSeed = 17017,
  ) {
    this.fsm.transition("PEACEFUL");
  }

  get cycle(): number {
    return this.clock.cycle;
  }

  get state(): CycleStateId {
    return this.fsm.state;
  }

  get remaining(): number {
    return this.clock.remaining;
  }

  get elapsed(): number {
    return this.clock.elapsed;
  }

  get display(): string {
    return this.clock.display;
  }

  get objective(): string {
    return getCycleObjective(this.clock.cycle, this.fsm.state);
  }

  getVariation(): CycleVariationProfile {
    return this.history.getVariation(this.worldSeed, this.clock.cycle);
  }

  startCycle(): void {
    this.firedThresholds.clear();
    this.clock.start();
    this.fsm.forceState("PEACEFUL");
    this.events.emit("CycleStarted", { cycle: this.clock.cycle });
    this.processThresholds(Infinity, this.clock.remaining);
  }

  /**
   * Advances the authoritative CycleClock and fires all crossed thresholds
   * in descending chronological order without skipping any state transitions.
   */
  tick(dt: number, timeScale = 1): void {
    if (dt <= 0 || !Number.isFinite(dt)) return;
    if (this.clock.remaining <= 0) return;

    const before = this.clock.remaining;
    this.clock.tick(dt * timeScale);
    const after = this.clock.remaining;
    if (after !== before) {
      this.processThresholds(before, after);
    }
  }

  /**
   * Development-only or checkpoint jump that still processes every intermediate
   * threshold cleanly in chronological order.
   */
  jumpToRemaining(targetSeconds: number): void {
    const clamped = Math.max(0, Math.min(this.clock.duration, targetSeconds));
    const before = this.clock.remaining;
    if (clamped < before) {
      const delta = before - clamped;
      this.clock.resume();
      this.clock.tick(delta);
      this.processThresholds(before, this.clock.remaining);
    } else {
      this.firedThresholds.clear();
      this.clock.remaining = clamped;
      this.processThresholds(Infinity, clamped);
    }
  }

  private processThresholds(before: number, after: number): void {
    const cycle = this.clock.cycle;
    for (const th of CYCLE_THRESHOLDS) {
      if (before >= th.remaining && after <= th.remaining && !this.firedThresholds.has(th.id)) {
        this.firedThresholds.add(th.id);
        this.events.emit("CycleThresholdReached", {
          cycle,
          id: th.id,
          remaining: th.remaining,
          label: th.label,
        });

        if (this.fsm.canTransition(th.state)) {
          this.fsm.transition(th.state);
        }

        switch (th.id) {
          case "stage_disturbed":
            this.events.emit("WorldDisturbed", { cycle, remaining: after });
            this.events.emit("NPCDangerState", { cycle, level: "disturbed" });
            break;
          case "monument_clue":
            this.events.emit("HiddenClueRevealed", {
              cycle,
              clueId: "monument_vibration",
              locationId: this.getVariation().bonusClueLocation,
            });
            break;
          case "stage_awakening":
            this.events.emit("AncientTemplesActivated", { cycle, remaining: after });
            this.events.emit("TempleActivated", { cycle, templeId: "sunken_temple" });
            this.events.emit("PuzzleWindowOpened", { cycle, windowId: "eight_minute_window" });
            break;
          case "stage_corruption":
            this.events.emit("CorruptionStarted", { cycle, remaining: after });
            break;
          case "malith_shadow":
            this.events.emit("DivinePresenceDetected", { cycle, remaining: after });
            break;
          case "stage_dying":
            this.events.emit("NPCDangerState", { cycle, level: "dying" });
            break;
          case "reaping_warning":
            this.events.emit("ReapingWarning", {
              cycle,
              message: "The Reaping approaches.",
              remaining: after,
            });
            this.events.emit("NPCSeekShelter", { cycle, regionId: "dawnfall_village" });
            this.events.emit("VillageEmergency", { cycle, active: true });
            break;
          case "stage_reaping":
            this.events.emit("NPCDangerState", { cycle, level: "reaping" });
            this.events.emit("ReapingStarted", { cycle });
            break;
        }
      }
    }
  }

  prepareNextCycle(nextCycleNumber = this.clock.cycle + 1): void {
    this.firedThresholds.clear();
    this.clock.reset(nextCycleNumber);
    this.fsm.forceState("NEXT_CYCLE");
    this.events.emit("NextCycleStarted", { cycle: nextCycleNumber });
    this.startCycle();
  }

  dispose(): void {
    this.events.clear();
  }
}
