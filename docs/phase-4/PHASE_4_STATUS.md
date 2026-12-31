# Phase 4 status · The Forgotten Armoury

**INDEPENDENTLY TESTED · AWAITING INTEGRATION**

The standalone preview, validated registry, four ordinary weapon sets, sealed development study, per-hand strike windows, Echo Shift simulation, switching, attachments, local effects and inventory payload are implemented. Launch with [Play Armoury](../../tools/phase4-weapons/Play%20Armoury.cmd). See [controls](WEAPON_SYSTEM.md), [tuning](WEAPON_STATISTICS.md), [assets](WEAPON_ASSETS.md), [animations](WEAPON_ANIMATIONS.md), [links](ECHO_SHIFT.md), [test evidence](TEST_RESULTS.md) and [handoff](INTEGRATION_PLAN.md).

## Isolation

The source folder C:\Users\Developer\Downloads\Eternal 17 had no Git repository, branch, worktree or base commit. A new sibling ETERNAL-17-PHASE4 holds a private copy of the 0.2.0 source, game data, documentation, tests and tooling. See baseline.json for 84 SHA-256 hashes and FILES.txt for additions. Existing locked node_modules were copied into a separate directory without changing the source. No ARRAN work was copied. No running development process was taken over. No production code was integrated, no saves were read or written and no branch was pushed. The launcher and test servers bind loopback only and refuse port conflicts.

## Remaining work

- TEMPORARY FALLBACK — Original procedural art and clips, simulated stamina, mock floor and approach limit. The preview uses a bounded advance over the plinth and a no-damage request sink. Motion is illustrative. No game physics, live targets, collision sweeps, damage or controller state are simulated as production results.
- AWAITING INTEGRATION — Echo Counter, authoritative hit approval, enemy and wall filtering, movement resolution, stamina, progression migration, shared rendering and HUD. Phase 3 was absent in the snapshot. Phase 11 owns Eternal Judgment.
- NOT VERIFIED — Blender pass, physical controller, mobile layouts, extended hardware testing and final retargeting. Production art, hand contact through all blends and sustained performance require review.
- No work on Phase 5.