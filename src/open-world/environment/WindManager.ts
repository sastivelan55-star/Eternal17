import * as T from "three";

export class WindManager {
  readonly direction = new T.Vector2(0.76, 0.65).normalize();
  baseSpeed = 1.0;
  speed = 1.0;
  time = 0;

  update(dt: number, weatherWindScale: number, corruptionWindBoost: number): void {
    this.speed = this.baseSpeed * weatherWindScale + corruptionWindBoost;
    this.time += dt * (0.8 + this.speed * 0.65);
  }
}
