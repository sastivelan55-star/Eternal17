import R from "@dimforge/rapier3d-compat";
import { Vector3, MathUtils } from "three";
import { groups, PhysicsWorld } from "../engine/PhysicsWorld";
import { step } from "../core/GameLoop";
<<<<<<< HEAD
=======
import { PlayerStamina } from "./PlayerStamina";

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export const config = {
  height: 1.8,
  radius: 0.3,
  walk: 1.95,
  jog: 3.95,
<<<<<<< HEAD
  gravity: -9.81,
  slope: 45,
  stepHeight: 0.3,
};
=======
  sprint: 6.25,
  jumpVelocity: 6.3,
  dodgeSpeed: 8.6,
  gravity: -18.0,
  slope: 45,
  stepHeight: 0.35,
};

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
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
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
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
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export type Motion =
  | "Spawning"
  | "Idle"
  | "Walking"
  | "Jogging"
<<<<<<< HEAD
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
=======
  | "Sprinting"
  | "Dodging"
  | "Falling"
  | "Turning"
  | "Paused";

export function motion(grounded: boolean, speed: number, turn: number): Motion {
  if (!grounded) return "Falling";
  if (Math.abs(turn) > 0.85 && speed < 1.55) return "Turning";
  if (speed > 5.0) return "Sprinting";
  return speed > 0.12 ? (speed > 2.55 ? "Jogging" : "Walking") : "Idle";
}

export interface AdvanceOptions {
  sprint?: boolean;
  jumpPressed?: boolean;
  dodgePressed?: boolean;
  crouching?: boolean;
  inWaterDepth?: number;
  maxWorldExtent?: number;
  fallbackHeightSampler?: (x: number, z: number) => number;
}

const identity = { x: 0, y: 0, z: 0, w: 1 };
const fixed = R.QueryFilterFlags.ONLY_FIXED;

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export class PlayerPhysics {
  collider: R.Collider;
  body: R.RigidBody;
  controller: R.KinematicCharacterController;
<<<<<<< HEAD
=======
  stamina = new PlayerStamina(100);
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  position = new Vector3();
  previous = new Vector3();
  velocity = new Vector3();
  private desired = new Vector3();
  private delta = new Vector3();
<<<<<<< HEAD
  private state: Motion = "Spawning";
  paused = false;
  get mode(): Motion {
    return this.paused ? "Paused" : this.state;
  }
=======
  private dodgeDir = new Vector3();
  private state: Motion = "Spawning";
  paused = false;

  get mode(): Motion {
    return this.paused ? "Paused" : this.state;
  }

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  yaw = 0;
  speed = 0;
  slope = 0;
  grounded = false;
<<<<<<< HEAD
  private half = config.height / 2;
  private probe = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  constructor(readonly physics: PhysicsWorld) {
    validateConfig(config);
=======
  crouching = false;
  sprinting = false;
  dodgeTimer = 0;
  iframeTimer = 0;
  isBackstep = false;
  heavyLandingTriggered = false;
  private wasAirborne = false;
  private airFallPeak = 0;
  private half = config.height / 2;
  private probe = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private spawnX = 0;
  private spawnZ = 3.5;
  private maxWorldExtent = 74;

  constructor(
    readonly physics: PhysicsWorld,
    initialSpawn?: {
      x: number;
      z: number;
      fallbackHeight?: (u: number, v: number) => number;
      maxWorldExtent?: number;
    },
  ) {
    validateConfig(config);
    if (initialSpawn?.maxWorldExtent) {
      this.maxWorldExtent = initialSpawn.maxWorldExtent;
    }
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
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
<<<<<<< HEAD
    this.reset();
  }
  reset(x = 0, z = 3.5) {
    const world = this.physics.world;
    for (const [u, v] of [
      [x, z],
=======
    this.reset(
      initialSpawn?.x ?? 0,
      initialSpawn?.z ?? 3.5,
      initialSpawn?.fallbackHeight,
    );
  }

  reset(x = 0, z = 3.5, fallbackHeight?: (u: number, v: number) => number) {
    this.spawnX = x;
    this.spawnZ = z;
    this.maxWorldExtent = Math.max(
      this.maxWorldExtent,
      74,
      Math.abs(x) + 32,
      Math.abs(z) + 32,
    );
    const world = this.physics.world;
    const candidates: [number, number][] = [
      [x, z],
      [x + 1.5, z],
      [x - 1.5, z],
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
      [0, 3.5],
      [1, 2],
      [-1, 2],
      [0, 0],
<<<<<<< HEAD
    ]) {
      if (!Number.isFinite(u + v) || Math.max(Math.abs(u), Math.abs(v)) > 73)
        continue;
      const ray = new R.Ray(
        { x: u + 0.001, y: 25, z: v + 0.001 },
=======
    ];
    for (const [u, v] of candidates) {
      if (!Number.isFinite(u + v) || Math.max(Math.abs(u), Math.abs(v)) > 405)
        continue;
      const ray = new R.Ray(
        { x: u + 0.001, y: 80, z: v + 0.001 },
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
        { x: 0, y: -1, z: 0 },
      );
      const hit = world.castRayAndGetNormal(
        ray,
<<<<<<< HEAD
        50,
=======
        140,
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
        true,
        fixed,
        ((65535 << 16) | groups.ground) >>> 0,
      );
<<<<<<< HEAD
      if (!hit || hit.normal.y < 0.75) continue;
      const pos = { x: u, y: 25 - hit.timeOfImpact + this.half + 0.03, z: v };
=======
      let groundY: number | null = null;
      if (hit && hit.normal.y >= 0.72) {
        groundY = 80 - hit.timeOfImpact;
      } else if (fallbackHeight) {
        groundY = fallbackHeight(u, v);
      }
      if (groundY === null) continue;
      const pos = { x: u, y: groundY + this.half + 0.03, z: v };
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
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
<<<<<<< HEAD
=======
      this.dodgeTimer = 0;
      this.iframeTimer = 0;
      this.wasAirborne = false;
      this.airFallPeak = 0;
      this.stamina.reset();
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
      this.state = "Spawning";
      this.advance(0, 0, 0, false);
      this.previous.copy(this.position);
      return;
    }
    throw Error("No clear ground at the Aetheria spawn points.");
  }
<<<<<<< HEAD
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
=======

  teleportTo(x: number, z: number, yOverride?: number) {
    const world = this.physics.world;
    let gy = yOverride;
    if (gy === undefined) {
      const hit = world.castRayAndGetNormal(
        new R.Ray({ x, y: 120, z }, { x: 0, y: -1, z: 0 }),
        200,
        true,
        fixed,
        ((65535 << 16) | groups.ground) >>> 0,
      );
      gy = hit ? 120 - hit.timeOfImpact : this.position.y;
    }
    const pos = { x, y: gy + this.half + 0.05, z };
    this.body.setTranslation(pos, true);
    this.body.setNextKinematicTranslation(pos);
    world.step();
    this.position.set(x, gy + 0.04, z);
    this.previous.copy(this.position);
    this.velocity.setScalar(0);
    this.dodgeTimer = 0;
    this.iframeTimer = 0;
    this.grounded = true;
  }

  nudgeForward(distance: number) {
    const dx = -Math.sin(this.yaw) * distance;
    const dz = -Math.cos(this.yaw) * distance;
    this.controller.computeColliderMovement(
      this.collider,
      { x: dx, y: 0, z: dz },
      fixed,
    );
    const move = this.controller.computedMovement();
    const p = this.body.translation();
    this.body.setNextKinematicTranslation({
      x: p.x + move.x,
      y: p.y + move.y,
      z: p.z + move.z,
    });
    this.physics.world.step();
    const next = this.body.translation();
    this.position.set(next.x, next.y - this.half - 0.012, next.z);
    return Math.hypot(move.x, move.z);
  }

  advance(
    x: number,
    z: number,
    cameraYaw: number,
    walking: boolean,
    opts: AdvanceOptions = {},
  ) {
    if (this.paused) return;
    this.heavyLandingTriggered = false;
    this.crouching = Boolean(opts.crouching);

    const wish = direction(x, z, cameraYaw, this.desired);
    const moving = wish.lengthSq() > 0;

    this.iframeTimer = Math.max(0, this.iframeTimer - step);

    if (
      opts.dodgePressed &&
      this.grounded &&
      this.dodgeTimer <= 0 &&
      this.stamina.spend(18)
    ) {
      this.dodgeTimer = 0.38;
      this.iframeTimer = 0.34;
      this.isBackstep = !moving;
      if (moving) {
        this.dodgeDir.copy(wish);
        this.yaw = Math.atan2(-wish.x, -wish.z);
      } else {
        this.dodgeDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      }
    }

    if (
      opts.jumpPressed &&
      this.grounded &&
      this.dodgeTimer <= 0 &&
      this.stamina.spend(10)
    ) {
      this.velocity.y = config.jumpVelocity;
      this.grounded = false;
      this.controller.setUp({ x: 0, y: 1, z: 0 });
    }

    const vel = this.velocity;
    let turn = 0;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - step);
      const speed = this.isBackstep ? config.dodgeSpeed * 0.78 : config.dodgeSpeed;
      vel.x = this.dodgeDir.x * speed;
      vel.z = this.dodgeDir.z * speed;
      this.sprinting = false;
    } else {
      const diff = moving ? Math.atan2(-wish.x, -wish.z) - this.yaw : 0;
      turn = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.yaw += MathUtils.clamp(turn, -step * 12, step * 12);

      const wantsSprint = Boolean(opts.sprint) && moving && !walking && !this.crouching;
      this.sprinting = wantsSprint && this.stamina.drain(12 * step);

      const waterPenalty = opts.inWaterDepth && opts.inWaterDepth > 0.25 ? 0.78 : 1.0;
      const targetSpeed =
        (this.sprinting
          ? config.sprint
          : walking || this.crouching
            ? config.walk
            : config.jog) *
        waterPenalty *
        MathUtils.clamp(1.6 - Math.abs(turn) * 0.57, 0.12, 1);

      wish.multiplyScalar(targetSpeed);
      const change = this.delta
        .set(wish.x - vel.x, 0, wish.z - vel.z)
        .clampLength(0, (moving ? 21 : 27) * step * (this.grounded ? 1 : 0.28));
      vel.add(change);
    }

    this.stamina.update(step, this.sprinting ? 0 : 1);

    vel.y =
      this.grounded && vel.y <= 0
        ? -0.85
        : Math.max(-35, vel.y + config.gravity * step);

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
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
<<<<<<< HEAD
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
=======
    const limit = opts.maxWorldExtent ?? this.maxWorldExtent;
    if (
      !Number.isFinite(next.x + next.y + next.z) ||
      next.y < -35 ||
      Math.max(Math.abs(next.x), Math.abs(next.z)) > limit
    ) {
      return this.reset(this.spawnX, this.spawnZ, opts.fallbackHeightSampler);
    }

    this.previous.copy(this.position);
    this.position.set(next.x, next.y - this.half - 0.012, next.z);
    this.speed = Math.hypot(move.x, move.z) / step;
    const prevGrounded = this.grounded;
    this.grounded = this.controller.computedGrounded();

    if (!this.grounded) {
      this.wasAirborne = true;
      this.airFallPeak = Math.min(this.airFallPeak, vel.y);
    } else if (this.wasAirborne && !prevGrounded) {
      if (this.airFallPeak < -7.5) this.heavyLandingTriggered = true;
      this.wasAirborne = false;
      this.airFallPeak = 0;
    }

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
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
<<<<<<< HEAD
    if (this.grounded) vel.y = 0;
    this.state = motion(this.grounded, this.speed, turn);
  }
=======
    if (this.grounded && vel.y < 0) vel.y = 0;

    this.state =
      this.dodgeTimer > 0
        ? "Dodging"
        : motion(this.grounded, this.speed, turn);
  }

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  dispose() {
    this.physics.world.removeCharacterController(this.controller);
    this.physics.remove(this.collider);
  }
}
