# ETERNAL 17 — The Reaping System (`src/reaping/`, `src/cycle-effects/`, `src/cycle-cinematics/`)

## 1. Sequence Flow

1. **Malith's Arrival (`00:30` -> `00:00`)**: Sky-scale procedural silhouette (`ReapingEffects.ts`) with dark armour, floating broken crimson crown, and 17-segment extraction halo descends above the northern horizon. Subtitle: *"Once more, your world shall sustain mine."*
2. **Resource Extraction (`ResourceExtraction.ts`)**: 7 regional extraction nodes (Dawnfall Village, Whispering Forest, Silver River, Crystal Caverns, Shattered Mountains, Sunken Temple, Ashen Battlefield) emit upward crimson/gold energy beams for `12.0 s`.
3. **Monster Invasion (`InvasionDirector.ts`)**: Connects directly to Phase 5 `EnemyController` (no duplicate AI). Spawns up to 3 bounded waves (`Hollow Beast` scouts -> coordinated pack + `Shadow Walker` -> `Stone Guardian` / `Shadow Walker` elite) at terrain-validated positions around Jack (`maxDuration = 90 s`), concluding early if all waves are defeated.
4. **Civilian Rescue (`RescueManager.ts`)**: Coordinates with `Phase8NpcAdapter` (`SimulatedVillageCivilians` fallback). Rescuing `Lyra` or `Blacksmith` unlocks persistent memories (`rescued_lyra`, `rescued_blacksmith`) with cross-cycle duplicate-reward prevention.
5. **World Collapse (`DestructionManager.ts`)**: 3 reversible stages (`structural` -> `regional` -> `divine_collapse`), breaking selected destructibles without invalidating Jack's ground collision.
6. **Rebirth (`ReapingCinematics.ts`)**: 9-second 5-part sequence (`Aetheria Dissolves` -> `Memory Remains` -> `The World Rebuilds` -> `17:00 · Cycle 02`), skippable from Cycle 2 onward via `Esc` while executing the exact-once reset transaction.
