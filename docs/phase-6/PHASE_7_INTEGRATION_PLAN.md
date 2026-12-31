# ETERNAL 17 — Phase 7 Integration Plan (The Reaping, NPCs & Persistent Reset)

Phase 6.1 establishes clean integration surfaces for Phase 7 without prematurely implementing full destruction or quest AI:

## 1. Seventeen-Minute Reaping & Restoration Hooks

- **Event Boundary**: `WorldManager.corruption.evaluate(remaining)` returns `reapingActive: true` when `CycleClock` hits `00:00`. `AetheriaWorldScene` forwards this to `Game.onCycleExpired()`, currently showing the Reaping/Loop-Reset UI handler (`Menu` / restart / return to menu).
- **World Reset Hook**: `WorldIntegrationPorts.cycleEnvironment.restoreWorld()` resets temporary destructible props (`DestructibleManager.resetAll()`), temporary doors/levers (`InteractionSystem.resetTemporaryStates()`), and enemy spawner state (`EnemySpawner` / `EnemyCoordinator`), while preserving persistent progression (`SaveV2.locations`, `SaveV2.seals`, `SaveV2.weapons`, `SaveV2.reflectionTendencies`).
- **Village Invasion Anchors**: Dawnfall Village provides navigable central plazas, wide cobblestone roads, wooden bridges, and clearing radii (`34 m` inner flat pad) ready for Phase 7 Reaping waves.

## 2. NPC & Village Schedule Markers

Dawnfall Village exposes labeled anchors (`InteractionPoints` / `LocationsData`) ready for NPC AI & dialogue schedules:
- `npc_lyra`
- `npc_blacksmith`
- `npc_merchant`
- `npc_elder`
- `interact_jack_house_door`, `interact_jack_bed`, `interact_jack_books` (readable lore / resting anchors).

## 3. Destructibles & Resource Extraction

`DestructibleManager` supports breakable crates, barrels, pottery, barricades, and corrupted crystals emitting `DestructibleBroken` events on `WorldEventBus`, ready to spawn harvestable resources or Malith reaping shards in Phase 7.
