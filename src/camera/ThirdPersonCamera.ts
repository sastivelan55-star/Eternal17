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
    this.camera.fov = 61;
    this.camera.updateProjectionMatrix();
    this.pivot.copy(pos);
    this.pivot.y += 1.36;
    this.follow(pos, 0, false);
  }
  update(
    pos: Vector3,
    facing: number,
    input: InputManager,
    dt: number,
    s: Settings,
  ) {
    if (input.pressed.has("KeyR"))
      this.horizontal =
        this.yaw +
        Math.atan2(Math.sin(facing - this.yaw), Math.cos(facing - this.yaw));
    const scale = s.sensitivity * 0.000045;
    this.horizontal -= input.dx * scale;
    this.vertical = pitchLimit(
      this.vertical + input.dy * scale * (s.invert ? -1 : 1),
    );
    this.distance = zoomLimit(this.distance + input.wheel * 0.002);
    const ease = s.reduced ? 1 : 1 - Math.exp(-32 * dt);
    this.yaw += (this.horizontal - this.yaw) * ease;
    this.pitch += (this.vertical - this.pitch) * ease;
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
    this.camera.lookAt(this.target.copy(this.camera.position).sub(dir));
  }
}
