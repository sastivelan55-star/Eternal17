# ETERNAL 17 · The Forgotten Armoury

The world forgets. You remember.

Open tools/phase4-weapons/Play Armoury.cmd in this isolated folder or run the following from this root. Keep the terminal open, then press Ctrl+C when finished.

    npm.cmd run dev -- --host 127.0.0.1 --port 6481 --strictPort --open /phase4-preview.html

The launcher refuses to take another port. No server needs to run in the main game. This preview is desktop oriented and requires WebGL 2. The standalone page has one renderer and one 60 Hz fixed simulation. Every launch starts a fresh preview. Four weapons are available by default. Disable the ordinary weapon unlock in Settings to inspect the early loadout. In development the sealed model study is available for inspection only.

| Input | Purpose |
|---|---|
| Select list item or arrow | Inspect, comparing with the equipped weapon |
| Enter or Equip | Request selection |
| Mouse drag, A or D, wheel, R | Rotate, zoom and reset |
| T held, mouse direction / arrows / number | Select on the wheel. Release T to request. Escape cancels |
| 1 through 4 | Request direct equip, or a valid Echo Shift while recovering |
| Space / Combat trial | Switch between display and Jack |
| J / K / Q | Next light, heavy, special |
| W / Shift + W | Walk or sprint in place |
| Z | Stow or draw |
| Guard / Echo Shift | Block pose or recovery link |
| Settings | Unlock simulation, low effects, reduced flashes, measured frame and geometry counters |

## Ownership

Definitions are validated and frozen. The registry accepts authoritative Echo stat overrides. Controller state stores the previous, requested and current slots, cooldowns and a pending reservation. Switching holds the old attachment until completion. A 220 ms lockout follows success or interruption. A distinct group number grants one claim per target per action. Shared groups prevent both blades counting the same strike twice. Hand windows use seconds. Timelines emit requests, never damage or physics writes.

The memory payload version is 1. Fresh starts with Echo. Milestones unlock the ordinary weapons. A retained payload carries owned weapons, equipped ID, ability unlocks, upgrades and discovered lore across cycles. Unknown versions, sealed slots, negative levels and inconsistent ownership fail validation. No browser storage or production timer APIs are used. Production transfer is deferred. See INTEGRATION_PLAN.md.