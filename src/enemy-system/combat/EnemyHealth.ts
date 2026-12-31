import type { EnemyPhaseThreshold } from "../types";

export class EnemyHealth {
  current: number;
  readonly max: number;
  invulnerable = false;
  private phases: readonly EnemyPhaseThreshold[];
  currentPhase = 1;

  constructor(maxHealth: number, phases: readonly EnemyPhaseThreshold[]) {
    this.max = maxHealth;
    this.current = maxHealth;
    this.phases = [...phases].sort((a, b) => b.healthRatio - a.healthRatio);
  }

  get ratio(): number {
    return Math.max(0, this.current / this.max);
  }

  get defeated(): boolean {
    return this.current <= 0;
  }

  applyDamage(amount: number): {
    applied: number;
    newPhase: number | null;
    defeated: boolean;
  } {
    if (this.invulnerable || this.defeated || amount <= 0) {
      return { applied: 0, newPhase: null, defeated: this.defeated };
    }
    const prev = this.current;
    this.current = Math.max(0, this.current - amount);
    const applied = prev - this.current;

    let newPhase: number | null = null;
    const r = this.ratio;
    for (const p of this.phases) {
      if (r <= p.healthRatio && p.phase > this.currentPhase) {
        this.currentPhase = p.phase;
        newPhase = p.phase;
      }
    }
    return { applied, newPhase, defeated: this.current <= 0 };
  }

  reset(): void {
    this.current = this.max;
    this.currentPhase = 1;
    this.invulnerable = false;
  }
}
