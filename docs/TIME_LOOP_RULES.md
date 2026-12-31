# Cycle contract

CycleClock measures seconds. It starts stopped at 1020 and displays the ceiling of remaining seconds as MM:SS. Start once, pause and resume explicitly. Reset defaults to the next cycle and leaves it stopped. The preview starts a fresh test at cycle one on each entry. Time advancement and the HUD are active in both builds after the introductory sequence. Only the debug shortcuts are development-only. At zero, present the test restart screen and wait for player input.

| Remaining | Stage |
|---|---|
|17:00|Peaceful world|
|12:00|Environmental disturbances|
|08:00|Hidden temple activation|
|05:00|Corruption begins|
|02:00|Civilian panic|
|00:30|Final warning|
|00:00|The Reaping|

Crossing multiple thresholds emits them all in descending order. At zero stop, emit ReapingStarted once and await a future restoration coordinator. Do not automatically restart. Entering menus, loading, pausing and hiding the tab consume no time. Resumption requires direct player action after focus loss. Time advances in normal exploration, combat and active puzzles. A failed puzzle calls enemies without stopping the timer. Treat the final seventeen seconds as a separate boss encounter script.

## Ownership across resets

Keep memories, weapons, abilities, seals, discoveries, locations, chapter, decisions, special quest items and cycle count in durable progression. Give items stable IDs and classify special quest items before implementing inventory writes. A save also needs a resumable snapshot of remaining time, health, stamina and position. Resume and world reset must be separate operations.

Discard ordinary enemy positions, temporary NPC memories, destroyed buildings, environmental damage, unfinished events, ordinary resource availability and temporary combat effects. Rebuild from a world seed and reapply durable unlocks. On successful restoration emit WorldReset, then start the next cycle. Define incapacitation costs before enabling combat saves.
