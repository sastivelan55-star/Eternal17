# ETERNAL 17 — Persistent Progression & SaveV3 (`src/save/SaveStore.ts`)

`SaveStore` persists structured progression locally in IndexedDB (`eternal17` / `slots`) using `SaveV3` while migrating `SaveV1` and `SaveV2` forward explicitly.

## Persistent vs. Transient State Separation

| Persists Across Resets | Resets Each Cycle |
| :--- | :--- |
| `cycle` number & `cycleSummaries` | Enemy positions, health, and ordinary deaths |
| `memoriesSnapshot` (fragments & `echoUnlocked`) | Temporary civilian threat/memory state |
| `discoveredScars` & `echoRecords` (bounded) | Destructible crates, barrels, crystals |
| `locations` (discovered regions) & `waypoints` | Temporary weather & corruption intensity |
| `weapons`, `abilities`, `weaponProgressJson` | Projectiles, poison stacks, active combat buffs |
| `reflectionTendencies` (Forgotten Reflection) | Jack's HP/stamina (restored to max at Dawnfall) |
