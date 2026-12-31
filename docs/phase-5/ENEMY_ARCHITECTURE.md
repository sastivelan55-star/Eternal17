# Phase 5 Enemy Architecture

Phase 5 implements an isolated, data-driven monster AI, locomotion, animation, and combat system inside `src/enemy-system/` without modifying Phase 0–1 production systems or Antigravity's parallel Phase 4 workspace.

## Layered Separation

1. **Knowledge (`EnemyBlackboard`, `EnemyMemory`)**: Holds perceived target visibility, suspicion `0..1`, last known player coordinates, last heard noise, observed weapon category, recent player actions, active attack timing, cooldowns, phase state, and broken armour/crystals.
2. **Perception (`EnemyPerception`)**: Evaluates sight range, horizontal/vertical FOV, obstacle line-of-sight occlusion (`segmentIntersectsObstacle` + `PhysicsAdapter`), suspicion accumulation/decay, and hearing attenuation across noise categories (`crouching` 2 m up to `hammer_impact` 25 m).
3. **Decision Making (`EnemyStateMachine`, `UtilitySelector`, `ReflectionAdaptation`)**: Hierarchical 22-state FSM filtered per monster's `allowedStates` combined with utility-scored attack selection and cooldown gating.
4. **Navigation & Movement (`EnemyNavigation`, `EnemyMovement`, `SpatialHashGrid`)**: A* waypoint routing, obstacle repulsion, neighbor separation, terrain height/slope clamping, stuck detection, and 6 distinct locomotion profiles (`quadrupedal`, `heavy_humanoid`, `agile_humanoid`, `serpentine`, `aerial`, `tactical_humanoid`).
5. **Combat & Abilities (`EnemyCombat`, `EnemyHitbox`, `EnemyHealth`, `EnemyPosture`, `EnemyWeakness`, `EnemyAbilityManager`)**: Enforces `prepare -> telegraph -> active -> recovery`, deduplicated hit instances, parry counter openings, destructible armour/crystals, poison pools, shockwaves, projectiles, and decoys.
6. **Encounter Coordination & Spawning (`EnemyCoordinator`, `EnemySpawner`)**: Attack token budgeting (max 2 melee / 1 ranged on Balanced), flanking angle assignment, pack rallying, and spawn clearance validation.
7. **Presentation (`creatures/*`, `EnemyAnimator`, `EnemyEffects`, `MonsterCinematics`, `EnemyHUD`)**: Articulated Three.js creature rigs, procedural animations synced to attack windows, VFX, skippable 4.8–6.5 s cinematics, and tier-aware HUD.
8. **Simulation Cadence**: `EnemyController.step(dt)` advances movement, hitboxes, and abilities at the fixed 60 Hz simulation step while staggering AI decision ticks by distance (15 Hz nearby combat, 8 Hz nearby patrol, 2 Hz distant inactive).
