import { it, expect } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { Scene } from "three";
import { PhysicsWorld } from "../src/engine/PhysicsWorld";
import { height, terrain, stoneMap } from "../src/world/Terrain";
import { release } from "../src/engine/AssetManager";
it("aligns terrain samples and settles a dynamic ball under gravity", async () => {
  await PhysicsWorld.init();
  const p = new PhysicsWorld(),
    scene = new Scene();
  terrain(scene, stoneMap(), p);
  const ball = p.create(
    R.RigidBodyDesc.dynamic().setTranslation(0, 2, 0),
    R.ColliderDesc.ball(0.5),
  );
  for (let i = 0; i < 120; i++) p.world.step();
  expect(ball.translation().y).toBeCloseTo(0.5, 1);
  for (const [x, z] of [
    [-17, 26],
    [28, -8],
    [4, 23],
  ]) {
    const hit = p.world.castRay(
      new R.Ray({ x: x + 0.001, y: 10, z: z + 0.001 }, { x: 0, y: -1, z: 0 }),
      20,
      true,
    );
    expect(10 - hit!.timeOfImpact).toBeCloseTo(height(x, z), 2);
  }
  p.remove(ball);
  expect(p.world.bodies.len()).toBe(1);
  p.dispose();
  release(scene);
});
