# ETERNAL 17 — Deterministic World Reset (`src/world-reset/ResetCoordinator.ts`)

`ResetCoordinator` restores Aetheria in-place without reloading the page, recreating the renderer, or wiping storage.

## 19-Step Execution & Re-Entrancy Protection

1. `resetInProgress` guard rejects concurrent or duplicate calls (e.g., skipping rebirth).
2. Transitions FSM to `RESTORING` and emits `WorldResetStarted`.
3. Runs registered `ResettableSubsystem` hooks in deterministic order:
   - `prepareReset()` / `capturePersistentState()`
   - `clearTransientState()` (clears enemies, rigs, lock-on targets, reaping beams, destructible debris)
   - `restoreBaseline()` (restores destructibles, interactive doors/mechanisms, peaceful weather/corruption, NPC adapter state, initial encounters, Jack's spawn `(0, 88)`, full HP/stamina)
   - `applyPersistentState()`
   - `validateReset()` (verifies entity/rig parity, terrain/player finite coordinates, `health > 0`)
4. Calls `CycleManager.prepareNextCycle(fromCycle + 1)` — incrementing `cycle` **exactly once** and resetting `CycleClock` to `17:00`.
5. Commits `SaveV3` autosave and emits `WorldResetCompleted`.

Measured live reset latency in browser E2E (`07-memory-journal.png` telemetry): **`3.1 ms`**.
