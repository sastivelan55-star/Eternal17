# ETERNAL 17 — Memory System (`src/memory-system/`)

## 1. Memory Fragments & Journal (`MemoryFragment.ts`, `MemoryManager.ts`, `MemoryJournal.ts`)

- **Journal (`J`)**: Categorized personal record (`Important`, `Cycles`, `Clues`, `Monsters`, `Divine History`, `Protected`, `Mysteries`) plus a `Cycle Chronicle` log of recent cycle outcomes.
- Entries unlock strictly from real gameplay events (surviving The Reaping, inspecting Memory Scars, rescuing civilians) and never auto-spoil future secrets.

## 2. Echo Memory (`EchoPlayback.ts`, `G`)

- **Unlock**: Awakens after Jack survives his first Reaping reset (`memory.unlockEchoMemory()`).
- **Mechanics**: `5.0 s` active window, `15.0 s` cooldown, bounded `MAX_ECHO_RECORDS = 24` sparse spatial snapshots.
- Reveals non-physical translucent cyan silhouettes (`CapsuleGeometry`) and environmental clues without blocking navigation, dealing damage, alerting AI, or pausing the `17:00` countdown.

## 3. Memory Scars (`MemoryScars.ts`)

Reset-resistant divine objects with gold-and-cyan octahedral shimmer placed at:
- `scar_bracelet` (Dawnfall Village) -> `scar_bracelet_clue`
- `scar_silent_monument` (Whispering Forest) -> `the_silent_monument`
- `scar_guardian_tablet` (Shattered Mountains) -> `the_guardians_heart`
- `scar_ashen_shard` (Ashen Battlefield) -> `maliths_harvest`
