export const step = 1 / 60;
export class GameLoop {
  private id = 0;
  private last = 0;
  private due = 0;
  private accumulator = 0;
  limit = 60;
  constructor(
    private fixed: () => void,
    private frame: (dt: number, alpha: number) => void,
    private fail: (e: unknown) => void,
  ) {}
  start() {
    if (!this.id) this.id = requestAnimationFrame(this.run);
  }
  stop() {
    cancelAnimationFrame(this.id);
    this.last = this.due = this.id = this.accumulator = 0;
  }
  private run = (now: number) => {
    this.id = requestAnimationFrame(this.run);
    if (now + 0.7 < this.due) return;
    const interval = this.limit ? 1000 / this.limit : 0;
    this.due = Math.max(this.due + interval, now + interval * 0.5);
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    try {
      this.accumulator += dt;
      let count = 0;
      while (this.accumulator >= step && count++ < 6) {
        this.fixed();
        this.accumulator -= step;
      }
      this.frame(dt, this.accumulator / step);
    } catch (e) {
      this.stop();
      this.fail(e);
    }
  };
}
