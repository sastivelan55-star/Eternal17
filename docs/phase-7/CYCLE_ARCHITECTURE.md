# ETERNAL 17 — Cycle Architecture (`src/cycle-system/`)

## 1. Authoritative Clock & State Machine

Phase 7 wraps the single authoritative `CycleClock` (`src/timeloop/CycleClock.ts`, `1020 s` / `17:00`) inside `CycleManager` (`src/cycle-system/CycleManager.ts`) without introducing a second production clock.

### 13-State Cycle FSM (`CycleStateMachine.ts`)

`INITIALIZING` -> `PEACEFUL` -> `DISTURBED` -> `ANCIENT_AWAKENING` -> `CORRUPTION` -> `DIVINE_ARRIVAL` -> `IMMINENT_REAPING` -> `RESOURCE_EXTRACTION` -> `MONSTER_INVASION` -> `WORLD_COLLAPSE` -> `REBIRTH` -> `RESTORING` -> `NEXT_CYCLE` -> `PEACEFUL`.

### Chronological Thresholds (`CycleConfig.ts`)

| Remaining | ID | State | Effects & Events |
| :---: | :--- | :--- | :--- |
| `17:00` (`1020 s`) | `stage_peaceful` | `PEACEFUL` | `CycleStarted`, peaceful Dawnfall morning |
| `12:00` (`720 s`) | `stage_disturbed` | `DISTURBED` | `WorldDisturbed`, `NPCDangerState("disturbed")` |
| `10:00` (`600 s`) | `monument_clue` | `DISTURBED` | `HiddenClueRevealed` |
| `08:00` (`480 s`) | `stage_awakening` | `ANCIENT_AWAKENING` | `AncientTemplesActivated`, `TempleActivated`, `PuzzleWindowOpened` |
| `05:00` (`300 s`) | `stage_corruption` | `CORRUPTION` | `CorruptionStarted` |
| `03:00` (`180 s`) | `malith_shadow` | `CORRUPTION` | `DivinePresenceDetected` (distant sky shadow) |
| `02:00` (`120 s`) | `stage_dying` | `CORRUPTION` | `NPCDangerState("dying")`, ash & red sky |
| `01:00` (`60 s`) | `reaping_warning` | `CORRUPTION` | `ReapingWarning` ("The Reaping approaches."), `NPCSeekShelter`, `VillageEmergency` |
| `00:30` (`30 s`) | `stage_arrival` | `DIVINE_ARRIVAL` | Malith's celestial silhouette arrives |
| `00:10` / `00:05` | `final_urgency` / `circle_awaken` | `IMMINENT_REAPING` | Countdown urgency & 17-segment symbol pulse |
| `00:00` (`0 s`) | `stage_reaping` | `RESOURCE_EXTRACTION` | Clock stops; `ReapingStarted` launches extraction & invasion |

Large time jumps (`jumpToRemaining`) process all intermediate thresholds in descending chronological order and deduplicate via `firedThresholds`.
