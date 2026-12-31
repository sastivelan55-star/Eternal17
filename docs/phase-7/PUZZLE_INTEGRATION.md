# ETERNAL 17 — Phase 9 Puzzle Integration Hooks

Time-dependent puzzle events emitted by `CycleManager` (`src/cycle-system/CycleEvents.ts`):
- `HiddenClueRevealed` at `10:00` (`600 s` remaining) pointing toward deterministic `CycleHistory.getVariation().bonusClueLocation`.
- `AncientTemplesActivated`, `TempleActivated`, and `PuzzleWindowOpened` at `08:00` (`480 s` remaining) when Sunken Temple / monument cyan accents awaken.
- `SealAvailable` for future Celestial Gateway seal progression.
- `MemoryScars` (`scar_silent_monument`) records persistent monument insights across resets so players never lose puzzle knowledge across cycles.
