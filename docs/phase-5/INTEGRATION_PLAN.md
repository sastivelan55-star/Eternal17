# Phase 5.1 Integration Plan

Phase 5 was developed in full isolation inside `ETERNAL-17-PHASE5/` (`src/enemy-system/`, `public/assets/monster-library/`, `tools/phase5-monsters/`, `tests/phase5-monsters/`, `docs/phase-5/`, `phase5-preview.html`) without altering `src/core/`, `src/player/`, `src/weapon-system/`, `package.json`, `vite.config.ts`, or `tsconfig.json`.

## Integration Adapters (`src/enemy-system/adapters/contracts.ts`)

| Adapter | Production Owner (Phase 5.1 Wiring Target) | Assumption |
|---|---|---|
| `PlayerObservationAdapter` | `Player` + `PhysicsWorld` / Phase 4 weapon state | Exposes world position, velocity, yaw, crouch/dodge/parry flags, visible `WeaponCategory`, and Rapier LoS query. |
| `EnemyDamageAdapter` | Phase 3 Damage System (`src/combat/`) | Production remains authoritative for player HP, stamina, dodge iframes, parry windows, and block mitigation. |
| `WeaponInteractionAdapter` | Phase 4 `WeaponDefinition` (`src/weapon-system/`) | Maps `echo_blade`, `twin_fangs`, `earthbreaker`, `celestial_spear`, `divine_blade` to armour/weak-point multipliers. |
| `PlayerCombatAdapter` | Phase 3/4 Combat Controller | Reports active attack/recovery windows and accepts `grantCounterOpening` on enemy parry. |
| `NavigationAdapter` | `Terrain.ts` + `SanctuaryScene` / Phase 6 World | Supplies `height(x,z)`, static colliders, and region waypoint graphs. |
| `PhysicsAdapter` | `PhysicsWorld` (Rapier) | Supplies `castRayAndGetNormal` obstacle raycasts and sphere sweeps. |
| `AnimationAdapter` | `EnemyAnimator` / GLTFLoader mixer | Plays creature clips or procedural rig states. |
| `EnemyAudioAdapter` | `AudioManager` | Plays positional 3D cues respecting pause/volume settings. |
| `WorldEventAdapter` | `EventBus` (`src/core/EventBus.ts`) | Bridges `CycleStarted`, `ReapingStarted`, `PuzzleFailed`, `WorldReset`, `EnemyDefeated`, `BossDefeated`. |
| `EnemyHUDAdapter` | Production HUD overlay (`src/ui/`) | Mounts `EnemyHUD` cleanly inside `#ui` without blocking menu/pause states. |
| `CinematicAdapter` | `CinematicDirector` (`src/cinematics/`) | Hands camera/input control to `MonsterCinematicPlayer` and restores `ThirdPersonCamera` + `CycleClock` on completion/skip. |
| `CycleMemoryAdapter` | `SaveStore` (`src/save/SaveStore.ts`) | Persists `PlayerTendencySnapshot` aggregate ratios under an explicit v2 save migration without raw input logs. |

## Deferred Production File Edits (for Phase 5.1)

1. `src/core/EventBus.ts`: Add `BossDefeated` and `CorruptionIncreased` typed event payloads (keeping existing keys untouched).
2. `src/scenes/SanctuaryScene.ts`: Instantiate `EnemyController`, `EnemyEffects`, `EnemyHUD`, and bind `PlayerObservationAdapter` + Phase 3/4 combat adapters in `fixed()` and `update()`.
3. `src/core/Game.ts`: Pause enemy simulation during `PAUSED`, `MAIN_MENU`, and cinematics; trigger `EnemyController.resetAll()` on scene exit and `WorldReset`.
4. `vite.config.ts`: Optionally add `phase5-preview.html` to `build.rollupOptions.input` if keeping the standalone testbed in multi-page builds, or keep behind `import.meta.env.DEV`.
5. `src/save/SaveStore.ts`: Add versioned migration for `CycleMemoryAdapter` aggregate boss tendencies.
