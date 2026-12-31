# Phase 5 Performance Report

Measured in **ETERNAL 17 — THE REAPING GROUNDS** (`phase5-preview.html`) at `1280×720` via Playwright (`tests/phase5-monsters/browser-phase5.mjs`) using headless WebGL 2 (SwiftShader / ANGLE) over `800 ms` RAF sampling windows.

## Observed Frame & Geometry Telemetry

| Active Enemies | Chrome 159 FPS | Chrome ms/frame | Edge 159 FPS | Edge ms/frame | Draw Calls | Triangles |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 37.5 | 26.65 | 42.9 | 23.29 | 106 | 249,395 |
| 3 | 44.9 | 22.27 | 48.4 | 20.64 | 165 | 250,523 |
| 5 | 48.9 | 20.45 | 49.8 | 20.07 | 241 | 254,991 |
| 10 | 33.0 | 30.31 | 46.8 | 21.36 | 357 | 260,159 |

## Creature Asset Budgets (`public/assets/monster-library/manifest.json`)

| Creature | GLB Size (bytes) | Height (m) | Articulated Joints | Meshes | Triangles |
|---|---:|---:|---:|---:|---:|
| Hollow Beast | 23,392 | 1.540 | 21 | 52 | 2,248 |
| Stone Guardian | 11,244 | 4.190 | 12 | 34 | 532 |
| Shadow Walker | 12,372 | 2.168 | 14 | 25 | 596 |
| Venom Queen | 19,256 | 2.248 | 14 | 32 | 3,540 |
| Fallen Seraph | 16,080 | 2.648 | 16 | 42 | 800 |
| Forgotten Reflection | 13,488 | 1.990 | 13 | 27 | 628 |

## Implemented Optimizations

- **Staggered Distance-Based AI Rates**: `EnemyEntity` updates AI decisions at `15 Hz` in nearby combat (`<= 18 m`), `8 Hz` in nearby patrol (`<= 32 m`), and `2 Hz` when distant, while locomotion and attack windows stay synced at `60 Hz`.
- **Cached Line-of-Sight Queries**: `EnemyPerception` caches obstacle raycasts for `80 ms` per entity.
- **Spatial Hash Partitioning**: `SpatialHashGrid` (`6 m` cells) limits neighbor separation queries to local cells.
- **Pooled Projectiles & Bounded Effects**: `EnemyAbilityManager` pools `24` projectiles and caps poison pools (`8`) and decoys (`2` per Shadow Walker).
- **Draw Call Note**: With `10` active multi-part procedural enemies, draw calls reached `357` (above the `200` target). Merging static sub-parts per joint/material before Phase 5.1 integration is recommended to reduce draw calls.

## Production & Preview Bundle Sizes

- Production `index.html` bundle: `2,937.56 kB` minified / `1,023.04 kB` gzip (unchanged from Phase 1 baseline).
- Isolated `phase5-preview.html` bundle (`.cache/dist-phase5/`): `3,018.32 kB` minified / `1,042.84 kB` gzip.
