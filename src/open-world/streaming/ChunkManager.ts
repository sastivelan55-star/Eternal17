import * as T from "three";
import { CHUNK_SIZE, HALF_WORLD, QUALITY_PRESETS } from "../core/WorldConfig";
import type { WorldEventBus } from "../core/WorldEvents";
import type { QualityTier, Vec3 } from "../types";
import { TerrainCollision } from "../terrain/TerrainCollision";
import { TerrainGenerator } from "../terrain/TerrainGenerator";
import { createTerrainMaterial, type TerrainMaterialController } from "../terrain/TerrainMaterial";

export interface LoadedChunk {
  key: string;
  cx: number;
  cz: number;
  mesh: T.Mesh;
  distanceTier: "near" | "mid" | "far";
  disposeCallback?: () => void;
}

export class ChunkManager {
  readonly group = new T.Group();
  readonly loaded = new Map<string, LoadedChunk>();
  readonly materialCtrl: TerrainMaterialController;
  private pendingQueue: { cx: number; cz: number; dist: number }[] = [];
  private quality: QualityTier = "high";
  private lastPlayerChunkKey = "";

  constructor(
    scene: T.Scene,
    readonly generator: TerrainGenerator,
    readonly collision: TerrainCollision,
    private readonly events: WorldEventBus,
    private readonly onChunkCreated?: (chunk: LoadedChunk) => void,
    private readonly onChunkUnloading?: (chunk: LoadedChunk) => void,
  ) {
    this.group.name = "AetheriaChunks";
    this.materialCtrl = createTerrainMaterial();
    scene.add(this.group);
  }

  static worldToChunk(x: number, z: number): { cx: number; cz: number } {
    return {
      cx: Math.round(x / CHUNK_SIZE),
      cz: Math.round(z / CHUNK_SIZE),
    };
  }

  static chunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  setQuality(tier: QualityTier): void {
    this.quality = tier;
    this.lastPlayerChunkKey = "";
  }

  update(playerPos: Vec3, playerVel?: Vec3, maxCreatesPerFrame = 2): void {
    const preset = QUALITY_PRESETS[this.quality];
    const radius = preset.chunkLoadRadius;

    // Predictive bias along player velocity
    const lookX = playerPos.x + (playerVel ? Math.max(-24, Math.min(24, playerVel.x * 2.5)) : 0);
    const lookZ = playerPos.z + (playerVel ? Math.max(-24, Math.min(24, playerVel.z * 2.5)) : 0);
    const center = ChunkManager.worldToChunk(lookX, lookZ);
    const playerChunk = ChunkManager.worldToChunk(playerPos.x, playerPos.z);
    const currentKey = ChunkManager.chunkKey(playerChunk.cx, playerChunk.cz);

    const maxGrid = Math.ceil(HALF_WORLD / CHUNK_SIZE);

    if (currentKey !== this.lastPlayerChunkKey || this.loaded.size === 0) {
      this.lastPlayerChunkKey = currentKey;
      const desired = new Set<string>();
      this.pendingQueue = [];

      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = center.cx + dx;
          const cz = center.cz + dz;
          if (Math.abs(cx) > maxGrid || Math.abs(cz) > maxGrid) continue;
          const key = ChunkManager.chunkKey(cx, cz);
          desired.add(key);
          if (!this.loaded.has(key)) {
            this.pendingQueue.push({ cx, cz, dist: Math.hypot(dx, dz) });
          }
        }
      }

      this.pendingQueue.sort((a, b) => a.dist - b.dist);

      // Unload out-of-range chunks cleanly
      for (const [key, chunk] of this.loaded) {
        if (!desired.has(key)) {
          this.unloadChunk(key, chunk);
        }
      }
    }

    // Immediate synchronous load for the immediate 3x3 around Jack so he never falls through terrain
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = playerChunk.cx + dx;
        const cz = playerChunk.cz + dz;
        if (Math.abs(cx) > maxGrid || Math.abs(cz) > maxGrid) continue;
        const key = ChunkManager.chunkKey(cx, cz);
        if (!this.loaded.has(key)) {
          this.createChunk(cx, cz);
          this.pendingQueue = this.pendingQueue.filter(
            (q) => !(q.cx === cx && q.cz === cz),
          );
        }
      }
    }

    // Budgeted deferred load for outer streaming ring
    let built = 0;
    while (this.pendingQueue.length > 0 && built < maxCreatesPerFrame) {
      const next = this.pendingQueue.shift()!;
      const key = ChunkManager.chunkKey(next.cx, next.cz);
      if (!this.loaded.has(key)) {
        this.createChunk(next.cx, next.cz);
        built++;
      }
    }
  }

  private createChunk(cx: number, cz: number): void {
    const key = ChunkManager.chunkKey(cx, cz);
    const { geometry, heightfield } = this.generator.generateChunk(cx, cz);
    const mesh = new T.Mesh(geometry, this.materialCtrl.material);
    mesh.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = `chunk_${key}`;
    this.group.add(mesh);

    this.collision.attachChunkCollider(key, cx, cz, heightfield);

    const chunk: LoadedChunk = {
      key,
      cx,
      cz,
      mesh,
      distanceTier: "near",
    };
    this.loaded.set(key, chunk);
    this.onChunkCreated?.(chunk);
    this.events.emit("ChunkLoaded", { key, cx, cz });
  }

  private unloadChunk(key: string, chunk: LoadedChunk): void {
    this.onChunkUnloading?.(chunk);
    chunk.disposeCallback?.();
    chunk.mesh.removeFromParent();
    chunk.mesh.geometry.dispose();
    this.collision.detachChunkCollider(key);
    this.loaded.delete(key);
    this.events.emit("ChunkUnloaded", { key, cx: chunk.cx, cz: chunk.cz });
  }

  dispose(): void {
    for (const [key, chunk] of [...this.loaded]) {
      this.unloadChunk(key, chunk);
    }
    this.pendingQueue = [];
    this.materialCtrl.dispose();
    this.group.removeFromParent();
  }
}
