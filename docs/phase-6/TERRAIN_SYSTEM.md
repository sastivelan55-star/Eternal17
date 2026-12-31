# ETERNAL 17 — Procedural Terrain & Physics Collision (`src/open-world/terrain/`)

Implemented in `HeightMap.ts`, `TerrainGenerator.ts`, `TerrainMaterial.ts`, `TerrainChunk.ts`, and `TerrainCollision.ts`.

## 1. Heightfield Synthesis (`HeightMap.ts`)

Height sampling is deterministic from `DEFAULT_WORLD_SEED = 17017` and evaluates continuously at any `(x, z)` query (`sampleHeight(x, z)`, `sampleDetails(x, z)`):

1. **Macro Landforms**: 4-octave `fbm2D(x * 0.0055, z * 0.0055)` (`7.5 m` amplitude, `+5.2 m` offset) + 3-octave surface detail (`1.4 m`).
2. **Northern Ridge & World Rim**: `ridgedFbm2D` weighted smoothly northward (`smoothstep(-40, -280, z)`) plus radial edge rim (`smoothstep(320, 415, r) * 28 m`) to form natural world boundaries.
3. **Authored Region Pads (`AETHERIA_LOCATIONS`)**: Surface locations smoothly flatten toward `targetElevation` inside `plateauRadius..radius`, guaranteeing usable building foundations and unobstructed boss/combat arenas without vertical spikes. Underground Crystal Caverns (`underground: true`) skip surface flattening and instead slope smoothly down at `(-188, -152)` into the tunnel mouth.
4. **River & Crater Carving**: `silver_river` carves a smooth riverbed (`riverCarve * 0.72` -> `-3.6 m` depression); Ashen Battlefield excavates twin impact craters near `(4, -124)` and `(26, -144)`.
5. **Road Grading**: `samplePathMask(x, z)` softens micro-bumps along `AETHERIA_ROADS` so Jack and enemies traverse connecting paths cleanly.

## 2. Materials & Surface Blending (`TerrainMaterial.ts`)

- Single shared `MeshStandardMaterial` driven by vertex colors + `256 × 256` seeded `DataTexture` (diffuse detail & bump) + `onBeforeCompile` shader hooks.
- Blends surfaces across biomes (grass meadow, stone road, moss/forest loam, mountain scree/cliff rock, ash waste, sandy bank, and wet riverbank) using height, slope, path mask, water proximity, and corruption mask.
- **Anti-Tiling**: Macro spatial cosine/sine variation attenuates regular texel repetition across large open plains.
- **Dynamic Uniforms**: `setCorruption(0..1)` shifts terrain albedo toward corrupted blight; `setWetness(0..1)` reduces roughness toward `0.34` and darkens soil during rain without shader recompilation.

## 3. Physics Collision Separation (`TerrainCollision.ts`)

- Visual chunks render `32 × 32` triangles per `64 × 64 m` chunk.
- Rapier collision creates per-chunk fixed rigid bodies attached with `heightfield` colliders (`CHUNK_SEGMENTS × CHUNK_SEGMENTS`).
- Each chunk stores its `R.RigidBody` handle so `unloadChunk` removes the body safely via `physics.world.removeRigidBody(body)` without triggering Rapier's `collider.parent()` WASM aliasing panic.
- Immediate `3 × 3` chunks around Jack are forced synchronously so character movement and enemy navigation never fall through unloaded ground.
