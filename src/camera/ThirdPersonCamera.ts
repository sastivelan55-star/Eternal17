import { Vector3, MathUtils, PerspectiveCamera } from "three";
import R from "@dimforge/rapier3d-compat";
import type { Settings } from "../config/Settings";
import type { InputManager } from "../engine/InputManager";

const identity = { x: 0, y: 0, z: 0, w: 1 };
export const pitchLimit = (angle: number) =>
  MathUtils.clamp(angle, (-65 * Math.PI) / 180, Math.PI / 3);
export const zoomLimit = (distance: number) =>
  MathUtils.clamp(distance, 2.2, 5.8);

export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.19;
  distance = 3.8;
  actual = 3.8;
  blocked = false;
  lockTarget: Vector3 | null = null;
  private impulseTime = 0;
  private impulseStrength = 0;
  private pivot = new Vector3();
  private target = new Vector3();
  private offset = new Vector3();
  private direction = new Vector3();
  private probe = new R.Ball(0.2);
  private horizontal = 0;
  private vertical = 0.19;

  constructor(
    readonly camera: PerspectiveCamera,
    private world: R.World,
  ) {}

  reset(pos: Vector3, yaw = 0) {
    this.horizontal = this.yaw = yaw;
    this.pitch = this.vertical = 0.19;
    this.distance = this.actual = 3.8;
    this.lockTarget = null;
    this.camera.fov = 61;
    this.camera.updateProjectionMatrix();
    this.pivot.copy(pos);
    this.pivot.y += 1.36;
    this.follow(pos, 0, false);
  }

  triggerImpulse(strength: number, duration = 0.25) {
    this.impulseStrength = Math.max(this.impulseStrength, strength);
    this.impulseTime = Math.max(this.impulseTime, duration);
  }

  update(
    pos: Vector3,
    facing: number,
    input: InputManager,
    dt: number,
    s: Settings,
  ) {
    if (this.lockTarget) {
      const dx = this.lockTarget.x - pos.x;
      const dy = this.lockTarget.y - (pos.y + 1.3);
      const dz = this.lockTarget.z - pos.z;
      const horiz = Math.max(0.2, Math.hypot(dx, dz));
      if (horiz > 32) {
        this.lockTarget = null;
      } else {
        const desiredYaw = Math.atan2(dx, dz) + Math.PI;
        const diff = Math.atan2(
          Math.sin(desiredYaw - this.horizontal),
          Math.cos(desiredYaw - this.horizontal),
        );
        this.horizontal += diff * Math.min(1, dt * 8);
        this.vertical = pitchLimit(0.22 - Math.atan2(dy, horiz) * 0.55);
      }
    } else {
      if (input.pressed.has("KeyR"))
        this.horizontal =
          this.yaw +
          Math.atan2(Math.sin(facing - this.yaw), Math.cos(facing - this.yaw));
      const scale = s.sensitivity * 0.000045;
      this.horizontal -= input.dx * scale;
      this.vertical = pitchLimit(
        this.vertical + input.dy * scale * (s.invert ? -1 : 1),
      );
    }

    this.distance = zoomLimit(this.distance + input.wheel * 0.002);
    const ease = s.reduced ? 1 : 1 - Math.exp(-32 * dt);
    this.yaw += (this.horizontal - this.yaw) * ease;
    this.pitch += (this.vertical - this.pitch) * ease;

    if (this.impulseTime > 0 && !s.reduced) {
      this.impulseTime = Math.max(0, this.impulseTime - dt);
    } else {
      this.impulseStrength = 0;
    }

    this.follow(pos, dt, s.reduced);
  }

  follow(pos: Vector3, dt: number, reduced: boolean) {
    const a = Math.sin(this.yaw),
      b = Math.cos(this.yaw),
      h = Math.cos(this.pitch);
    this.target.copy(pos);
    this.target.y += 1.36;
    this.pivot.lerp(this.target, reduced ? 1 : 1 - Math.exp(-18 * dt));
    const dir = this.direction.set(a * h, Math.sin(this.pitch), b * h);
    this.offset.copy(dir).multiplyScalar(this.distance);
    this.offset.x += b * 0.29;
    this.offset.z -= a * 0.29;
    const length = this.offset.length();
    this.offset.normalize();
    const hit = this.world.castShape(
      this.pivot,
      identity,
      this.offset,
      this.probe,
      0,
      length,
      true,
      R.QueryFilterFlags.ONLY_FIXED,
    );
    this.blocked = !!hit;
    const safe = hit ? Math.max(0.01, hit.time_of_impact - 0.055) : length;
    this.actual = Math.min(
      safe,
      this.actual + (safe - this.actual) * (1 - Math.exp(-7 * dt)),
    );
    this.camera.position
      .copy(this.pivot)
      .addScaledVector(this.offset, this.actual);
    if (this.impulseTime > 0 && this.impulseStrength > 0 && !reduced) {
      const shake = this.impulseStrength * Math.sin(this.impulseTime * 48) * 0.14;
      this.camera.position.y += shake;
    }
    this.camera.lookAt(this.target.copy(this.camera.position).sub(dir));
  }
}
