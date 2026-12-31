import R from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../../engine/PhysicsWorld";
import { groups } from "../../engine/PhysicsWorld";
import { CHUNK_SEGMENTS, CHUNK_SIZE } from "../core/WorldConfig";

export class TerrainCollision {
  private bodies = new Map<string, R.RigidBody>();

  constructor(private readonly physics?: PhysicsWorld) {}

  attachChunkCollider(
    key: string,
    cx: number,
    cz: number,
    heightfield: Float32Array,
    segments = CHUNK_SEGMENTS,
  ): void {
    if (!this.physics || this.bodies.has(key)) return;
    const body = this.physics.world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE),
    );
    const shape = R.ColliderDesc.heightfield(segments, segments, heightfield, {
      x: CHUNK_SIZE,
      y: 1,
      z: CHUNK_SIZE,
    }).setCollisionGroups((groups.ground << 16) | 65535);
    this.physics.world.createCollider(shape, body);
    this.bodies.set(key, body);
  }

  detachChunkCollider(key: string): void {
    const body = this.bodies.get(key);
    if (!body || !this.physics) return;
    this.physics.world.removeRigidBody(body);
    this.bodies.delete(key);
  }

  dispose(): void {
    for (const key of [...this.bodies.keys()]) {
      this.detachChunkCollider(key);
    }
  }
}
