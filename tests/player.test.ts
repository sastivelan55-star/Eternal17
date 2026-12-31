import { beforeAll, it, expect, vi } from "vitest";
import * as T from "three";
import {
  PlayerPhysics,
  direction,
  motion,
  config,
  validateConfig,
} from "../src/player/PlayerPhysics";
import {
  ThirdPersonCamera,
  pitchLimit,
  zoomLimit,
} from "../src/camera/ThirdPersonCamera";
import { Player } from "../src/player/Player";
import { PhysicsWorld, groups } from "../src/engine/PhysicsWorld";
import { GameStateManager } from "../src/core/GameStateManager";
import { Timeline } from "../src/cinematics/CinematicDirector";
import { InputManager } from "../src/engine/InputManager";
import R from "@dimforge/rapier3d-compat";
import { selection } from "../src/animation/AnimationController";
import { height, stoneMap, terrain } from "../src/world/Terrain";
import { release } from "../src/engine/AssetManager";
beforeAll(async () => {
  await PhysicsWorld.init();
});
function flat() {
  const p = new PhysicsWorld();
  p.create(
    R.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0),
    R.ColliderDesc.cuboid(75, 0.25, 75),
    groups.ground,
  );
  return p;
}
it("keeps the camera inside a narrow corridor and its end corners", () => {
  const p = flat();
  for (const s of [-1, 1]) {
    p.box(s * 0.94, 1.5, 3.5, 0.28, 3, 5);
    p.box(0, 1.5, 3.5 + s * 2.36, 2, 3, 0.28);
  }
  const m = new PlayerPhysics(p);
  const view = new ThirdPersonCamera(new T.PerspectiveCamera(), p.world);
  view.reset(m.position);
  for (let i = 0; i < 72; i++) {
    view.yaw = (i * Math.PI) / 36;
    view.follow(m.position, 1 / 60, false);
    expect(view.blocked).toBe(true);
    expect(Math.abs(view.camera.position.x)).toBeLessThan(0.61);
    expect(Math.abs(view.camera.position.z - 3.5)).toBeLessThan(2.04);
  }
  m.dispose();
  p.dispose();
});
it("resolves a pillar and a thin tree trunk without pushing the lens through either", () => {
  const p = flat();
  p.cylinder(0.12, 2, 5.45, 4, 0.44);
  p.box(-0.15, 2, 1.6, 0.24, 4, 0.24);
  const m = new PlayerPhysics(p);
  const view = new ThirdPersonCamera(new T.PerspectiveCamera(), p.world);
  view.reset(m.position);
  expect(view.blocked).toBe(true);
  expect(view.camera.position.z).toBeLessThan(4.85);
  view.yaw = Math.PI;
  view.follow(m.position, 1, false);
  expect(view.blocked).toBe(true);
  expect(view.camera.position.z).toBeGreaterThan(1.9);
  m.dispose();
  p.dispose();
});
it("detects an unsupported capsule and settles after falling", () => {
  const p = flat(),
    m = new PlayerPhysics(p);
  const raised = { x: 0, y: 3, z: 3.5 };
  m.body.setTranslation(raised, true);
  m.body.setNextKinematicTranslation(raised);
  p.world.step();
  m.advance(0, 0, 0, false);
  expect(m.mode).toBe("Falling");
  for (let i = 0; i < 90; i++) m.advance(0, 0, 0, false);
  expect(m.mode).toBe("Idle");
  expect(m.position.y).toBeCloseTo(0, 2);
  m.dispose();
  p.dispose();
});
it("normalizes all diagonals, neutral input and quarter turns", () => {
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      expect(direction(x, z, 0.72).length()).toBeCloseTo(1);
  expect(direction(0, 0, 0).length()).toBe(0);
  expect(direction(0, -1, Math.PI / 2).x).toBeCloseTo(-1);
});
it("validates capsule and camera bounds", () => {
  expect(() => validateConfig({ ...config, radius: 1 })).toThrow();
  expect(() => validateConfig({ ...config, jog: NaN })).toThrow();
  expect(pitchLimit(-4)).toBeCloseTo((-65 * Math.PI) / 180);
  expect(pitchLimit(5)).toBeCloseTo(Math.PI / 3);
  expect(zoomLimit(-1)).toBe(2.2);
  expect(zoomLimit(10)).toBe(5.8);
});
it("selects motion and animation from grounded state and actual speed", () => {
  expect(selection[motion(true, 0, 0)]).toBe("Idle");
  expect(selection[motion(false, 1, 0)]).toBe("Fall");
  expect(selection[motion(true, 1, 2)]).toBe("Turn");
  expect(selection[motion(true, 1.9, 0)]).toBe("Walk");
  expect(selection[motion(true, 4, 0)]).toBe("Jog");
});
it("does not spend time in a cinematic or repeat events after a long frame", () => {
  const g = new GameStateManager();
  g.set("CINEMATIC");
  const trigger = vi.fn(),
    timeline = new Timeline(10, [{ at: 6, run: trigger }]);
  g.clock.tick(10);
  expect(g.clock.display).toBe("17:00");
  expect(timeline.tick(5)).toBe(false);
  expect(timeline.tick(7)).toBe(true);
  timeline.tick(1);
  expect(trigger).toHaveBeenCalledOnce();
  g.set("DEVELOPMENT_WORLD");
  g.clock.tick(1);
  g.set("CINEMATIC");
  g.clock.tick(2);
  expect(g.clock.elapsed).toBe(1);
});
it("clears input edges, mouse deltas and held keys", () => {
  const fake = new EventTarget();
  vi.stubGlobal("window", fake);
  vi.stubGlobal("document", fake);
  try {
    const input = new InputManager(
      fake as HTMLCanvasElement,
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );
    input.context(true);
    input.held.add("KeyW");
    input.pressed.add("KeyR");
    input.dx = 5;
    input.context(false);
    expect(input.axis("forward", "back")).toBe(0);
    expect(input.dx).toBe(0);
    expect(input.pressed.size).toBe(0);
    input.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("uses a skinned fallback, gates one shots, frees physics and model", () => {
  const p = flat(),
    player = new Player(p, new T.PerspectiveCamera());
  expect(player.model.cached).toBe(false);
  expect(player.model.rig.getObjectByName("Woven")).toBeInstanceOf(
    T.SkinnedMesh,
  );
  const event = vi.fn();
  player.anim.onComplete = event;
  player.anim.play("Look", 1, true, false);
  expect(player.anim.play("Walk")).toBe(false);
  player.anim.update(2.5, "Idle", 0);
  expect(event).toHaveBeenCalledWith("Look");
  player.anim.update(0.1, "Walking", 2);
  expect(player.anim.name).toBe("Walk");
  player.blade.attach("right");
  expect(player.blade.weapon.parent).toBe(player.model.sockets.right);
  const scene = new T.Scene();
  scene.add(player.model.root);
  player.dispose();
  expect(scene.children.length).toBe(0);
  expect(p.world.bodies.len()).toBe(1);
  p.dispose();
});
it("recovers invalid and blocked spawns, stays grounded and slides on walls", () => {
  const p = flat();
  p.box(0, 1, 3.5, 1, 2, 1);
  p.box(0, 1, -1, 30, 2, 0.5);
  const m = new PlayerPhysics(p);
  m.reset(NaN, 1);
  expect(m.position.z).toBe(2);
  for (let i = 0; i < 120; i++) m.advance(0, -1, 0, false);
  expect(m.position.z).toBeGreaterThan(-0.48);
  expect(m.position.z).toBeLessThan(-0.39);
  for (let i = 0; i < 60; i++) m.advance(1, -1, 0, false);
  expect(m.position.x).toBeGreaterThan(3);
  expect(m.grounded).toBe(true);
  m.paused = true;
  const before = m.position.clone();
  m.advance(1, 0, 0, false);
  expect(m.mode).toBe("Paused");
  expect(m.position.equals(before)).toBe(true);
  m.paused = false;
  expect(m.mode).toBe("Jogging");
  m.dispose();
  p.dispose();
});
it("steps onto a low curb and stops at a tall riser", () => {
  const p = flat();
  p.box(0, 0.105, 1, 5, 0.21, 2);
  p.box(0, 0.56, -1, 5, 1.12, 2);
  const m = new PlayerPhysics(p);
  for (let i = 0; i < 100; i++) m.advance(0, -1, 0, false);
  expect(m.position.z).toBeCloseTo(0.31, 1);
  expect(m.position.y).toBeCloseTo(0.21, 2);
  m.dispose();
  p.dispose();
});
it("sweeps camera against a rear wall and overhead stone, excludes self and restores distance", () => {
  const p = flat();
  const m = new PlayerPhysics(p),
    view = new ThirdPersonCamera(new T.PerspectiveCamera(), p.world);
  view.reset(m.position);
  expect(view.blocked).toBe(false);
  const wall = p.box(0, 1.5, 5, 3, 3, 0.4);
  p.world.step();
  view.follow(m.position, 0.016, false);
  expect(view.blocked).toBe(true);
  expect(view.camera.position.z).toBeLessThan(4.61);
  p.remove(wall);
  p.world.step();
  view.follow(m.position, 1, false);
  expect(view.actual).toBeGreaterThan(3.7);
  p.box(0, 2.4, 4, 3, 0.2, 3);
  p.world.step();
  view.pitch = 1;
  view.follow(m.position, 0.016, false);
  expect(view.camera.position.y).toBeLessThan(2.15);
  view.pitch = -1;
  view.follow(m.position, 0.016, false);
  expect(view.camera.position.y).toBeGreaterThan(0.18);
  m.dispose();
  p.dispose();
});
it("follows the real Aetheria heightfield and rests on a slope", () => {
  const p = new PhysicsWorld(),
    scene = new T.Scene();
  terrain(scene, stoneMap(), p);
  const m = new PlayerPhysics(p);
  for (let i = 0; i < 355; i++) m.advance(1, 0, 0, false);
  for (let i = 0; i < 30; i++) m.advance(0, 0, 0, false);
  const halt = m.position.clone();
  expect(halt.x).toBeGreaterThan(19);
  expect(Math.abs(halt.y - height(halt.x, halt.z))).toBeLessThan(0.12);
  for (let i = 0; i < 180; i++) m.advance(0, 0, 0, false);
  expect(m.position.distanceTo(halt)).toBeLessThan(0.025);
  expect(m.grounded).toBe(true);
  m.dispose();
  p.dispose();
  release(scene);
});
