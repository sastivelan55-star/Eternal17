import R from "@dimforge/rapier3d-compat";
import * as T from "three";
import { step } from "../core/GameLoop";
export const groups = {
  player: 1,
  enemy: 2,
  ground: 4,
  environment: 8,
  weapon: 16,
  projectile: 32,
  interactable: 64,
  trigger: 128,
  companion: 256,
};
export class PhysicsWorld {
  static async init() {
    await R.init();
  }
  world = new R.World({ x: 0, y: -9.81, z: 0 });
  private lines?: T.LineSegments<T.BufferGeometry, T.LineBasicMaterial>;
  constructor() {
    this.world.timestep = step;
  }
  create(
    desc: R.RigidBodyDesc,
    shape: R.ColliderDesc,
    group: number = groups.environment,
  ) {
    const body = this.world.createRigidBody(desc);
    return this.world.createCollider(
      shape.setCollisionGroups((group << 16) | 65535),
      body,
    );
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number) {
    return this.create(
      R.RigidBodyDesc.fixed().setTranslation(x, y, z),
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2),
    );
  }
  cylinder(x: number, y: number, z: number, h: number, r: number) {
    return this.create(
      R.RigidBodyDesc.fixed().setTranslation(x, y, z),
      R.ColliderDesc.cylinder(h / 2, r),
    );
  }
  refresh() {
    if (!this.lines?.visible) return;
    const g = this.lines.geometry;
    const data = this.world.debugRender().vertices;
    const attr = g.getAttribute("position");
    if (data.length === attr.array.length) {
      attr.array.set(data);
      attr.needsUpdate = true;
    } else {
      g.dispose();
      g.setAttribute("position", new T.BufferAttribute(data, 3));
    }
  }
  terrain(segments: number, size: number, data: Float32Array) {
    this.create(
      R.RigidBodyDesc.fixed(),
      R.ColliderDesc.heightfield(segments, segments, data, {
        x: size,
        y: 1,
        z: size,
      }),
      groups.ground,
    );
  }
  remove(collider: R.Collider) {
    const parent = collider.parent();
    this.world.removeCollider(collider, true);
    if (parent && !parent.numColliders()) this.world.removeRigidBody(parent);
  }
  toggle(scene: T.Scene) {
    if (this.lines) {
      this.lines.visible = !this.lines.visible;
      return;
    }
    const debug = this.world.debugRender();
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(debug.vertices, 3));
    this.lines = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0x58ffc9,
        transparent: true,
        opacity: 0.55,
        depthTest: false,
      }),
    );
    this.lines.renderOrder = 20;
    scene.add(this.lines);
  }
  dispose() {
    this.world.free();
  }
}
