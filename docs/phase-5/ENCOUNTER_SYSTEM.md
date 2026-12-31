# Encounter Coordination & Spawning

## Group Intelligence (`EnemyCoordinator`)

- **Shared Alert Propagation**: Compatible enemies (`hollow_beast`, `stone_guardian`, `shadow_walker`) within `16 m` share visual alerts; `Hollow Beast` `Pack Howl` rallies allies within `22 m`.
- **Surround Flanking Slots**: Engaged enemies are sorted by distance and assigned distinct flank angles (`0`, `±0.42π`, `±0.78π`) around Jack so packs surround rather than stack into a single point.
- **Attack Token Budgeting**: Balanced difficulty caps simultaneous committed melee attackers at `2` and ranged attackers at `1`, with a `0.28 s` global lock gap between new melee commits to prevent unavoidable stun-lock.

## Spawning Foundation (`EnemySpawner`)

Configurable spawn groups in `EnemySpawner.createDefaultSpawnTable()`:
- `forest`, `village_outskirts`, `mountain_ruins`, `temple`, `celestial_gateway`, `reaping_invasion`.

Safeguards enforced by `validateSpawnPosition` and `update`:
- Minimum `4.5 m` clearance from Jack (never spawns inside the player).
- Walkability, slope (`<= 46°`), and obstacle clearance checks.
- Per-point `maxPopulation`, global active cap (`12`), respawn `cooldown`, and `despawnDistance` cleanup.
- Lifecycle event subscriptions for `CycleStarted`, `ReapingStarted`, `PuzzleFailed`, `WorldReset`, `EnemyDefeated`, and `BossDefeated`.
