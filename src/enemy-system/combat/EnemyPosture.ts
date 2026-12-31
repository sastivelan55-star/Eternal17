export class EnemyPosture {
  current = 0;
  readonly max: number;
  readonly regenDelay: number;
  readonly regenRate: number;
  private timeSinceDamage = 0;
  staggered = false;
  staggerRemaining = 0;

  constructor(maxPosture: number, regenDelay: number, regenRate: number) {
    this.max = maxPosture;
    this.regenDelay = regenDelay;
    this.regenRate = regenRate;
  }

  get ratio(): number {
    return Math.min(1, Math.max(0, this.current / this.max));
  }

  addPostureDamage(amount: number, staggerDuration: number): boolean {
    if (amount <= 0 || this.staggered) return false;
    this.timeSinceDamage = 0;
    this.current = Math.min(this.max, this.current + amount);
    if (this.current >= this.max) {
      this.staggered = true;
      this.staggerRemaining = staggerDuration;
      return true;
    }
    return false;
  }

  update(dt: number): boolean {
    if (this.staggered) {
      this.staggerRemaining = Math.max(0, this.staggerRemaining - dt);
      if (this.staggerRemaining <= 0) {
        this.staggered = false;
        this.current = 0;
        return true; // stagger ended
      }
      return false;
    }
    this.timeSinceDamage += dt;
    if (this.timeSinceDamage >= this.regenDelay && this.current > 0) {
      this.current = Math.max(0, this.current - this.regenRate * dt);
    }
    return false;
  }

  reset(): void {
    this.current = 0;
    this.timeSinceDamage = 0;
    this.staggered = false;
    this.staggerRemaining = 0;
  }
}
