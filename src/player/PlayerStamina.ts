export class PlayerStamina {
  current: number;
  readonly max: number;
  private regenCooldown = 0;
  private readonly regenDelay = 1.05;
  private readonly regenRate = 26;

  constructor(max = 100) {
    this.max = max;
    this.current = max;
  }

  get ratio(): number {
    return Math.max(0, Math.min(1, this.current / this.max));
  }

  canSpend(amount: number): boolean {
    return this.current >= Math.max(0.1, amount);
  }

  spend(amount: number): boolean {
    if (amount <= 0) return true;
    if (this.current < amount) return false;
    this.current = Math.max(0, this.current - amount);
    this.regenCooldown = this.regenDelay;
    return true;
  }

  drain(amount: number): boolean {
    if (amount <= 0) return true;
    if (this.current <= 0.5) return false;
    this.current = Math.max(0, this.current - amount);
    this.regenCooldown = this.regenDelay;
    return true;
  }

  update(dt: number, regenScale = 1): void {
    if (this.regenCooldown > 0) {
      this.regenCooldown = Math.max(0, this.regenCooldown - dt);
      return;
    }
    if (this.current < this.max) {
      this.current = Math.min(
        this.max,
        this.current + this.regenRate * regenScale * dt,
      );
    }
  }

  reset(): void {
    this.current = this.max;
    this.regenCooldown = 0;
  }
}

