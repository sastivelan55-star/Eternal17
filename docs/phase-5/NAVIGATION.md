# Navigation & Terrain Movement

`EnemyNavigation` (`src/enemy-system/navigation/EnemyNavigation.ts`) and `EnemyMovement` (`src/enemy-system/movement/EnemyMovement.ts`) combine lightweight waypoint routing with local collision-aware steering.

## Key Capabilities

1. **Throttled Pathfinding**: A* searches run over `WaypointNode[]` only when direct clearance (`hasDirectClearance`) is obstructed and at most every `0.45 s` (`pathRecalcTimer`), avoiding per-frame path rebuilds.
2. **Spatial Hash Partitioning**: `SpatialHashGrid` (`cellSize = 6 m`) indexes active enemies each simulation step for `O(1)` local neighbor separation queries.
3. **Obstacle Avoidance & Collision Resolution**: Combines look-ahead steering repulsion with deterministic sphere-vs-box/cylinder push-out (`resolveObstacleCollisions`) so creatures never walk through trees, pillars, or ruins.
4. **Terrain Height & Slope Enforcement**: Samples ground elevation via `NavigationAdapter.sampleTerrainHeight` and rejects steep cliff steps (`heightDiff / horizStep > 1.15`) for grounded locomotion.
5. **Stuck Detection & Recovery**: Tracks progress over `1.2 s` windows; on stall, reverses `circleDirection` and forces path recalculation.
6. **Valid Teleportation (`findValidTeleportPosition`)**: Validates destination walkability, terrain slope, and obstacle clearance before allowing `shadow_walker` (`Vanish`) or `venom_queen` (`Burrow`) to relocate.
7. **Creature-Specific Locomotion**:
   - `quadrupedal` / `heavy_humanoid` / `agile_humanoid` / `tactical_humanoid`: Ground-clamped smooth yaw steering.
   - `serpentine`: 11-node chained spine following (`0.72 m` spacing) with lateral sinusoidal slither.
   - `aerial`: Controlled hover elevation, banking turns proportional to angular velocity, descent during recovery/stagger, and permanent ground transition when both wing crystals break.
