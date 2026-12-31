# ETERNAL 17 — Reset & Multi-Cycle Test Report

## 1. Automated Vitest Results (`tests/phase7/cycle-phase7.test.ts` + Full Suite)

- **Total Suite**: `9` test files, **`76/76` tests passed** (`0` failed, `0` skipped).
- **10 Consecutive Resets Test**: Executed `ResetCoordinator.executeReset()` 10 consecutive times (`Cycle 1 -> Cycle 11`), verifying:
  - `fromCycle` / `toCycle` incremented by exactly `1` per reset.
  - `CycleClock.remaining` restored to `1020 s` (`17:00`).
  - `validateReset()` returned `true` on every cycle.
  - Persistent weapons and unlocked memory fragments (`the_first_reaping`) remained intact while temporary enemy and reaping states cleared.
- **Threshold & Save Migration Tests**: Verified large `dt` jumps process all thresholds without duplicates, `EchoPlayback` caps at `24` records and enforces `15 s` cooldown, `RescueManager` prevents cross-cycle duplicate rewards, and `SaveV1`/`SaveV2` migrate cleanly to `SaveV3`.

## 2. Browser E2E Verification (`tests/phase7/browser-phase7.mjs`)

- Verified full live transition in Chrome `159.0.8154.113`:
  `17:00` Peaceful -> `02:00` Corruption -> `00:30` Malith's Arrival -> `00:00` (`THE REAPING`) -> World Collapse -> Rebirth Sequence (`XVII AETHERIA DISSOLVES`) -> `17:00` Cycle `02` (`Reset 3.1ms`) -> Memory Journal (`The First Reaping` present) -> Echo Memory (`[G]`) activation, with `0` console/page errors.
