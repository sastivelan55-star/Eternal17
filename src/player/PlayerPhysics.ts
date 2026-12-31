import R from "@dimforge/rapier3d-compat";
import { Vector3, MathUtils } from "three";
import { groups, PhysicsWorld } from "../engine/PhysicsWorld";
import { step } from "../core/GameLoop";
export const config = {
  height: 1.8,
  radius: 0.3,
  walk: 1.95,
  jog: 3.95,
  gravity: -9.81,
  slope: 45,
  stepHeight: 0.3,
};
export function validateConfig(c: typeof config) {
  if (
    !Object.values(c).every(Number.isFinite) ||
    c.radius <= 0 ||
    c.height <= 2 * c.radius ||
    c.walk <= 0 ||
    c.jog < c.walk ||
    c.slope <= 0 ||
    c.slope >= 90 ||
    c.stepHeight < 0 ||
    c.gravity >= 0
  )
    throw Error("Invalid player dimensions or movement settings");
}
export function direction(
  x: number,
  z: number,
  yaw: number,
  out = new Vector3(),
) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw);
  return out.set(a * x + b * z, 0, a * z - b * x).normalize();
}
export type Motion =
  | "Spawning"
  | "Idle"
  | "Walking"
  | "Jogging"
  | "Turning"
  | "Falling"
  | "Paused";
export function motion(grounded: boolean, speed: number, turn: number): Motion {
  if (!grounded) return "Falling";
  if (Math.abs(turn) > 0.85 && speed < 1.55) return "Turning";
  return speed > 0.12 ? (speed > 2.55 ? "Jogging" : "Walking") : "Idle";
}
const identity = { x: 0, y: 0, z: 0, w: 1 };
const fixed = R.QueryFilterFlags.ONLY_FIXED;
export class PlayerPhysics {
  collider: R.Collider;
  body: R.RigidBody;
  controller: R.KinematicCharacterController;
  position = new Vector3();
  previous = new Vector3();
  velocity = new Vector3();
  private desired = new Vector3();
  private delta = new Vector3();
  private state: Motion = "Spawning";
  paused = false;
  get mode(): Motion {
    return this.paused ? "Paused" : this.state;
  }
  yaw = 0;
  speed = 0;
  slope = 0;
  grounded = false;
  private half = config.height / 2;
  private probe = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  constructor(readonly physics: PhysicsWorld) {
    validateConfig(config);
    const world = physics.world;
    world.step();
    this.collider = physics.create(
      R.RigidBodyDesc.kinematicPositionBased(),
      R.ColliderDesc.capsule(this.half - config.radius, config.radius),
      groups.player,
    );
    this.body = this.collider.parent()!;
    const cc = (this.controller = world.createCharacterController(0.012));
    cc.enableSnapToGround(0.28);
    cc.enableAutostep(config.stepHeight, 0.15, false);
    cc.setSlideEnabled(true);
    cc.setMaxSlopeClimbAngle(MathUtils.degToRad(config.slope));
    cc.setMinSlopeSlideAngle(MathUtils.degToRad(config.slope + 1));
    this.reset();
  }
  reset(x = 0, z = 3.5) {
    const world = this.physics.world;
    for (const [u, v] of [
      [x, z],
      [0, 3.5],
      [1, 2],
      [-1, 2],
      [0, 0],
    ]) {
      if (!Number.isFinite(u + v) || Math.max(Math.abs(u), Math.abs(v)) > 73)
        continue;
      const ray = new R.Ray(
        { x: u + 0.001, y: 25, z: v + 0.001 },
        { x: 0, y: -1, z: 0 },
      );
      const hit = world.castRayAndGetNormal(
        ray,
        50,
        true,
        fixed,
        ((65535 << 16) | groups.ground) >>> 0,
      );
      if (!hit || hit.normal.y < 0.75) continue;
      const pos = { x: u, y: 25 - hit.timeOfImpact + this.half + 0.03, z: v };
      if (
        world.intersectionWithShape(pos, identity, this.collider.shape, fixed)
      )
        continue;
      this.body.setTranslation(pos, true);
      this.body.setNextKinematicTranslation(pos);
      world.step();
      this.position.set(u, pos.y - this.half - 0.012, v);
      this.previous.copy(this.position);
      this.velocity.setScalar(0);
      this.yaw = this.speed = this.slope = 0;
      this.grounded = true;
      this.state = "Spawning";
      this.advance(0, 0, 0, false);
      this.previous.copy(this.position);
      return;
    }
    throw Error("No clear ground at the Aetheria spawn points.");
  }
  advance(x: number, z: number, cameraYaw: number, walking: boolean) {
    if (this.paused) return;
    const wish = direction(x, z, cameraYaw, this.desired);
    const moving = wish.lengthSq() > 0;
    const diff = moving ? Math.atan2(-wish.x, -wish.z) - this.yaw : 0;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.yaw += MathUtils.clamp(turn, -step * 12, step * 12);
    wish.multiplyScalar(
      (walking ? config.walk : config.jog) *
        MathUtils.clamp(1.6 - Math.abs(turn) * 0.57, 0.12, 1),
    );
    const vel = this.velocity;
    const change = this.delta
      .set(wish.x - vel.x, 0, wish.z - vel.z)
      .clampLength(0, (moving ? 21 : 27) * step * (this.grounded ? 1 : 0.28));
    vel.add(change);
    vel.y = this.grounded
      ? -0.85
      : Math.max(-35, vel.y + config.gravity * step);
    this.controller.computeColliderMovement(
      this.collider,
      this.delta.copy(vel).multiplyScalar(step),
      fixed,
    );
    const move = this.controller.computedMovement(),
      p = this.body.translation();
    this.body.setNextKinematicTranslation(
      this.delta.set(p.x + move.x, p.y + move.y, p.z + move.z),
    );
    this.physics.world.step();
    const next = this.body.translation();
    if (
      !Number.isFinite(next.x + next.y + next.z) ||
      next.y < -15 ||
      Math.max(Math.abs(next.x), Math.abs(next.z)) > 74
    )
      return this.reset();
    this.previous.copy(this.position);
    this.position.set(next.x, next.y - this.half - 0.012, next.z);
    this.speed = Math.hypot(move.x, move.z) / step;
    this.grounded = this.controller.computedGrounded();
    this.probe.origin = next;
    const floor = this.physics.world.castRayAndGetNormal(
      this.probe,
      this.half + 0.07,
      true,
      fixed,
    );
    this.slope = floor
      ? MathUtils.radToDeg(Math.acos(MathUtils.clamp(floor.normal.y, 0, 1)))
      : 0;
    if (this.grounded) vel.y = 0;
    this.state = motion(this.grounded, this.speed, turn);
  }
  dispose() {
    this.physics.world.removeCharacterController(this.controller);
    this.physics.remove(this.collider);
  }
}
