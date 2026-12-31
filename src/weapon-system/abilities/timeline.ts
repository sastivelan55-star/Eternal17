import type { Ordinary, WeaponAttack, WeaponStats } from "../types/index";
import type { Ports } from "../adapters/contracts";
export class Timeline {
  elapsed = 0;
  private emitted = new Set<number>();
  private taken = new Set<string>();
  private distance = 0;
  constructor(
    readonly id: Ordinary,
    readonly attack: WeaponAttack,
    private stats: WeaponStats,
    private serial: number,
    private ports: Ports,
  ) {}
  get phase() {
    const a = this.attack;
    return this.elapsed < a.windows[0].start
      ? "Wind-up"
      : this.elapsed < a.windows.at(-1)!.end
        ? "Strike"
        : "Recovery";
  }
  step(dt: number) {
    const { attack: a, id, ports: p } = this;
    const last = this.elapsed;
    this.elapsed = Math.min(a.seconds, last + dt);
    const first = a.windows[0].start;
    if (a.advance && last < first) {
      const amount = Math.min(
        a.advance - this.distance,
        (a.advance * (Math.min(this.elapsed, first) - last)) / first,
      );
      const travelled = p.combat.advance(amount, a.motion === "rush");
      this.distance += Math.max(0, Math.min(amount, travelled));
    }
    a.windows.forEach((w, i) => {
      if (this.elapsed < w.start || this.emitted.has(i)) return;
      this.emitted.add(i);
      p.effects.strike(id, a, w);
      if (a.radius) p.effects.impulse(0.22);
      p.combat.resolve({
        id,
        attack: a,
        window: w,
        serial: this.serial,
        damage: this.stats.damage * w.damage,
        armour: this.stats.armour * (a.radius ? 1.6 : 1),
        lineOfSight: true,
        sameLayer: true,
        claim: (target) => {
          const key = w.group + ":" + target;
          if (this.taken.has(key)) return false;
          this.taken.add(key);
          return true;
        },
      });
    });
    return this.elapsed >= a.seconds - 1e-8;
  }
}
