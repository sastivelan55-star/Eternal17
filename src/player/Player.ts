import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
<<<<<<< HEAD
import { PlayerPhysics } from "./PlayerPhysics";
=======
import { PlayerPhysics, type AdvanceOptions } from "./PlayerPhysics";
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
import { PlayerModel } from "./PlayerModel";
import { AnimationController } from "../animation/AnimationController";
import { EchoBlade } from "../equipment/EchoBlade";
import { ThirdPersonCamera } from "../camera/ThirdPersonCamera";
import type { PhysicsWorld } from "../engine/PhysicsWorld";
import { bindings, type InputManager } from "../engine/InputManager";
import type { Settings } from "../config/Settings";
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export class Player {
  model: PlayerModel;
  motor: PlayerPhysics;
  view: ThirdPersonCamera;
  anim: AnimationController;
  blade: EchoBlade;
  health = 100;
  readonly maxHealth = 100;
  helper?: T.SkeletonHelper;
  inspect = false;
<<<<<<< HEAD
  constructor(world: PhysicsWorld, camera: T.PerspectiveCamera, asset?: GLTF) {
    this.motor = new PlayerPhysics(world);
=======
  crouchToggled = false;

  constructor(
    world: PhysicsWorld,
    camera: T.PerspectiveCamera,
    asset?: GLTF,
    initialSpawn?: {
      x: number;
      z: number;
      fallbackHeight?: (u: number, v: number) => number;
      maxWorldExtent?: number;
    },
  ) {
    this.motor = new PlayerPhysics(world, initialSpawn);
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
    this.model = new PlayerModel(asset);
    const { right, back, left } = this.model.sockets;
    this.blade = new EchoBlade(right, back, left);
    this.anim = new AnimationController(this.model.rig, this.model.actions);
    this.view = new ThirdPersonCamera(camera, world.world);
    this.sync();
  }
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  private sync() {
    this.model.root.visible = true;
    this.model.root.position.copy(this.motor.position);
    this.model.root.rotation.y = this.motor.yaw;
    this.view.reset(this.motor.position, this.motor.yaw);
    this.anim.reset();
    this.inspect = false;
  }
<<<<<<< HEAD
  reset() {
    this.motor.reset();
    this.sync();
  }
  fixed(input: InputManager) {
    const x = this.inspect ? 0 : input.axis("right", "left"),
      z = this.inspect ? 0 : input.axis("back", "forward");
    this.motor.advance(x, z, this.view.yaw, input.held.has(bindings.fast));
  }
=======

  reset(x = 0, z = 3.5, fallbackHeight?: (u: number, v: number) => number) {
    this.health = this.maxHealth;
    this.crouchToggled = false;
    this.motor.reset(x, z, fallbackHeight);
    this.sync();
  }

  fixed(input: InputManager, extra: AdvanceOptions = {}) {
    if (!this.inspect && input.pressed.has("KeyX")) {
      this.crouchToggled = !this.crouchToggled;
    }
    const x = this.inspect ? 0 : input.axis("right", "left"),
      z = this.inspect ? 0 : input.axis("back", "forward");
    this.motor.advance(x, z, this.view.yaw, input.held.has(bindings.fast), {
      sprint: !this.inspect && input.held.has("KeyF"),
      jumpPressed: !this.inspect && input.pressed.has("Space"),
      dodgePressed: !this.inspect && input.pressed.has("KeyC"),
      crouching: this.crouchToggled,
      ...extra,
    });
  }

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  update(dt: number, alpha: number, input: InputManager, s: Settings) {
    const root = this.model.root,
      m = this.motor;
    root.position.lerpVectors(m.previous, m.position, alpha);
    root.rotation.y = m.yaw;
    this.anim.update(dt, m.mode, m.speed);
    if (!this.inspect) this.view.update(root.position, m.yaw, input, dt, s);
    root.visible = this.inspect || this.view.actual > 0.72;
  }
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  dispose() {
    this.helper?.dispose();
    this.helper?.removeFromParent();
    this.anim.dispose();
    this.blade.dispose();
    this.model.dispose();
    this.motor.dispose();
  }
}
