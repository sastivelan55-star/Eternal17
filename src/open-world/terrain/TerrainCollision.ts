import R from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../../engine/PhysicsWorld";
import { groups } from "../../engine/PhysicsWorld";
import { CHUNK_SEGMENTS, CHUNK_SIZE } from "../core/WorldConfig";

export class TerrainCollision {
  private colliders = new Map<string, R.Collider>();

  constructor(private readonly physics?: PhysicsWorld) {}

  attachChunkCollider(
    key: string,
    cx: number,
    cz: number,
    heightfield: Float32Array,
    segments = CHUNK_SEGMENTS,
  ): void {
    if (!this.physics || this.colliders.has(key)) return;
    const body = this.physics.world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE),
    );
    const shape = R.ColliderDesc.heightfield(segments, segments, heightfield, {
      x: CHUNK_SIZE,
      y: 1,
      z: CHUNK_SIZE,
    }).setCollisionGroups((groups.ground << 16) | 65535);
    const collider = this.physics.world.createCollider(shape, body);
    this.colliders.set(key, collider);
  }

  detachChunkCollider(key: string): void {
    const collider = this.colliders.get(key);
    if (!collider || !this.physics) return;
    this.physics.remove(collider);
    this.colliders.delete(key);
  }

  dispose(): void {
    for (const key of [...this.colliders.keys()]) {
      this.detachChunkCollider(key);
    }
  }
}
