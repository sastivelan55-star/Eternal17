import { EventBus } from "../core/EventBus";
export const stages: [number, string][] = [
  [1020, "Peaceful world"],
  [720, "Environmental disturbances"],
  [480, "Hidden temple activation"],
  [300, "Corruption begins"],
  [120, "Civilian panic"],
  [30, "Final warning"],
  [0, "The Reaping"],
];
export class CycleClock {
  remaining: number;
  cycle = 1;
  stage = "Dormant";
  running = false;
  private started = false;
  private thresholds: [number, string][];
  constructor(
    readonly bus = new EventBus(),
    readonly duration = 1020,
    config = stages,
  ) {
    if (!Number.isFinite(duration) || duration <= 0)
      throw Error("Invalid cycle duration");
    this.remaining = duration;
    this.thresholds = config
      .filter(([t]) => t <= duration && t >= 0)
      .sort(([a], [b]) => b - a);
  }
  get elapsed() {
    return this.duration - this.remaining;
  }
  get display() {
    const n = Math.ceil(this.remaining);
    return [Math.floor(n / 60), n % 60]
      .map((v) => String(v).padStart(2, "0"))
      .join(":");
  }
  start() {
    if (this.started) return;
    this.running = this.started = true;
    this.bus.emit("CycleStarted", this.cycle);
    this.cross(Infinity);
  }
  pause() {
    this.running = false;
  }
  resume() {
    if (this.started && this.remaining > 0) this.running = true;
  }
  reset(cycle = this.cycle + 1) {
    this.started = this.running = false;
    this.cycle = cycle;
    this.stage = "Dormant";
    this.remaining = this.duration;
  }
  private cross(before: number) {
    for (const [remaining, stage] of this.thresholds) {
      if (before > remaining && remaining >= this.remaining) {
        this.stage = stage;
        this.bus.emit("Threshold", { remaining, stage });
      }
    }
  }
  tick(seconds: number) {
    if (!this.running || seconds <= 0 || !Number.isFinite(seconds)) return;
    const before = this.remaining;
    this.remaining = Math.max(0, before - seconds);
    if (this.remaining < 1e-8) this.remaining = 0;
    this.cross(before);
    if (!this.remaining) {
      this.pause();
      this.bus.emit("ReapingStarted", this.cycle);
    }
  }
}
