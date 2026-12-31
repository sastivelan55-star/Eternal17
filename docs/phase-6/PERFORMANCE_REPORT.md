# ETERNAL 17 — Phase 6 & 6.1 Performance Report

All measurements below were captured on the final integrated production & development builds inside `ETERNAL-17-PHASE6-1` using headless Chromium / Edge with `--enable-unsafe-swiftshader` at `1280 × 720`.

## 1. Production Build Browser Measurements (`browser-phase6-1.mjs`)

| Browser | Channel | FPS | Frame Time (ms) | Console Errors |
| :--- | :--- | :---: | :---: | :---: |
| Chrome `159.0.8154.113` | `chrome` | `60.1` | `16.64` | `0` |
| Microsoft Edge `159.0.4402.78` | `msedge` | `60.3` | `16.57` | `0` |

## 2. Development Telemetry Across Regions (`browser-gameplay-full.mjs`)

| Region / State | FPS | Frame Time | Draw Calls | Triangles | Geometries | Textures | Active Chunks | Active Enemies | Rapier Bodies |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dawnfall Village** (spawn, `17:00`) | `31.0` | `32.3 ms` | `125` | `74,283` | `60` | `8` | `25` | `0` | `139` |
| **Mirror Sanctuary** (Stage 1, `16:54`) | `60.2` | `16.6 ms` | `90` | `71,408` | `105` | `8` | `25` | `4` | `139` |
| **Celestial Gateway** (Stage 5 `01:59`, `High`) | `60.1` | `16.6 ms` | `67` | `58,856` | `94` | `8` | `25` | `6` | `139` |

## 3. Applied Optimizations

1. **Static Location Batching (`LocationsManager.batchStaticMeshes`)**: Merged ~400 static meshes across all 10 locations by material using `mergeGeometries`, cutting architecture draw calls to ~12–13.
2. **Instanced Vegetation (`VegetationManager`)**: Chunk-scoped `InstancedMesh` batches for tree trunks, canopies, grass blades, boulders, and mushrooms with GPU vertex wind + player grass displacement.
3. **Throttled Shadow Map Cadence (`Game.ts`)**: Shadow map updates throttled (`0.12 s` / `0.40 s`) instead of unconditional full shadow passes on idle frames.
4. **Chunk Streaming & Clean Disposal (`ChunkManager`, `TerrainCollision`)**: Predictive look-ahead chunk queue (`maxCreatesPerFrame = 2`) and deterministic Rapier rigid-body + geometry disposal on chunk unload.
5. **Production Bundle**: `dist/assets/index-BHa8B761.js` (`3,180.21 kB` / `1,097.40 kB` gzip), `dist/assets/index-hPQgv2e9.css` (`16.62 kB` / `4.68 kB` gzip), `137` transformed modules. (Note: Three.js + Rapier WASM in a single chunk triggers Vite's >500 kB chunk advisory; manual chunk splitting is deferred to future polish.)
