# ETERNAL 17 — World Streaming & Level of Detail

Implemented in `src/open-world/streaming/ChunkManager.ts` and `src/open-world/streaming/WorldLOD.ts`.

---

## 1. Chunk Grid Specification (`WorldConfig.ts`)

- **Chunk Dimensions**: `64 × 64` m (`CHUNK_SIZE = 64`).
- **Mesh Tessellation**: `32 × 32` segments (`CHUNK_SEGMENTS = 32`, `2 m` vertex spacing). Adjacent chunks share boundary coordinates identically via integer grid indexing (`cx, cz`), preventing seams or cracks.
- **Total World Coverage**: `13 × 13` chunk domain covering `[-400, 400]` m in `X` and `Z`.

## 2. Streaming Policy (`ChunkManager.ts`)

- **Predictive Centering**: Computes look-ahead chunk center clamped up to `±24 m` along player horizontal velocity so terrain and collision load ahead of sprinting traversal.
- **Priority Queue**: Missing chunks inside `[-radius, radius]` are sorted by Euclidean chunk distance from the player and built incrementally (throttled at `maxCreatesPerFrame = 2` during active traversal, or boosted via `forceLoadAround(pos)` on game start / dev warp so terrain + Rapier heightfields exist before character physics ticks).
- **Deterministic Unload**: Chunks outside `desired` set unload cleanly:
  1. Fires `onChunkUnloading` -> `VegetationManager.unloadChunk(key)` disposes chunk instanced meshes.
  2. `TerrainCollision.unloadChunk(key)` removes the Rapier fixed rigid body.
  3. Disposes chunk `BufferGeometry` and removes mesh from `AetheriaChunks`.

## 3. Quality Tier Matrix (`QUALITY_PRESETS`)

| Preset | `chunkLoadRadius` | Active Chunks | Grass Scale | Tree Scale | Shadow Map | Particle Scale | Water Detail |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `low` | `1` (`3 × 3`) | up to `9` | `0.25` | `0.45` | `512` | `0.30` | `0` |
| `medium` | `2` (`5 × 5`) | up to `25` | `0.48` | `0.72` | `1024` | `0.60` | `1` |
| `high` | `2` (`5 × 5`) | up to `25` | `0.75` | `0.90` | `1024` | `0.90` | `2` |
| `ultra` | `3` (`7 × 7`) | up to `49` | `1.00` | `1.10` | `2048` | `1.20` | `2` |

## 4. Far Horizon & Landmark Silos (`WorldLOD.ts`)

`WorldLOD` renders an outer simplified low-poly mountain ring (`radius 430..530 m`) around Aetheria so distant horizons remain grounded even when peripheral gameplay chunks are streamed out on `low` or `medium` presets.

## 5. Geometry Batching (`LocationsManager.ts`)

To keep GPU draw calls inside browser WebGL budgets, `LocationsManager.batchStaticMeshes()` merges all static meshes across all 10 locations by shared `T.Material` using `mergeGeometries`, cutting ~400 individual architectural meshes down to ~12–13 draw calls while preserving dynamic animated meshes (Jack's cottage door, floating sanctuary/celestial/throne stones).
