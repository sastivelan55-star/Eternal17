# ETERNAL 17 — Phase 5 Integration Plan & Live Wiring

Phase 5 (`src/enemy-system/`) is now connected directly to Aetheria (`src/open-world/`) through `src/integration/WorldAdapters.ts` and `src/integration/AetheriaWorldScene.ts`.

## 1. Spawn Anchors (`PHASE5_ENEMY_ANCHORS`)

| Anchor ID | Enemy ID | Region | Coordinates `(x, y, z)` | Arena Radius (m) | Boss |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `anchor_hollow_beast_pack` | `hollow_beast` | Whispering Forest | `(-124, 7.5, 6)` (+ pack mates) | `24` | No |
| `anchor_stone_guardian` | `stone_guardian` | Shattered Mountains | `(-140, 26, -156)` | `24` | No |
| `anchor_shadow_walker` | `shadow_walker` | Forgotten Library | `(168, 14, -108)` | `22` | No |
| `anchor_venom_queen` | `venom_queen` | Sunken Temple | `(138, 1.5, 36)` | `24` | Yes |
| `anchor_fallen_seraph` | `fallen_seraph` | Celestial Gateway | `(222, 30, -232)` | `26` | Yes |
| `anchor_forgotten_reflection` | `forgotten_reflection` | Mirror Sanctuary | `(42, 16, -242)` | `24` | Yes |

## 2. Typed Adapter Contract (`ProductionEnemyPorts` <-> `WorldIntegrationPorts`)

- **Terrain Height & Slope**: `WorldIntegrationPorts.terrain.sampleHeight` / `sampleDetails` -> drives enemy ground snapping, walkable slope gating, and cave detection.
- **Line-of-Sight & Raycasts**: `ProductionEnemyPorts.hasLineOfSight` casts real Rapier rays against loaded world colliders (`PhysicsWorld`), preventing enemies from seeing or striking through solid walls, boulders, or buildings.
- **Player Action Noise**: Player sprinting, footsteps, landing, and heavy weapon swings emit noise events into `EnemyCoordinator.reportNoise` with distance attenuation.
- **Damage Routing**: Enemy attack hitboxes call `ProductionEnemyPorts.applyPlayerDamage` with real blocking (`Block`), parry window (`Parry` -> Echo Counter), and dodge i-frames (`0.34 s`), synced to `Game.ts` player health & stamina.
- **Cycle Tendencies**: `SaveV2.reflectionTendencies` persists Forgotten Reflection tactical adaptations across resets without storing raw input logs.
