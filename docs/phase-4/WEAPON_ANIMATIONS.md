# Motion libraries

**Functional skeletal clips, procedural preview quality.** The offline authoring tool evaluates original poses on Jack's independent 23-bone hierarchy, then exports each motions.glb with bone names, rotation tracks and an in-place Hips position track. It reads the original character GLB and never writes to it. Load animations from the resulting GLTF and bind them by name to the host rig, without importing a second visible Jack. Preview evaluates the same pose function live.

| Library | Clips | Light actions |
|---|---:|---|
| Echo Blade | 15 | Opening, reverse and final arc |
| Twin Fangs | 18 | Right cut, left return, split diagonal, falling cross and whirl |
| Earthbreaker | 15 | Gate sweep and overhead return |
| Celestial Spear | 17 | Swift point, oblique return, shaft sweep and long lunge |

Each ordinary library includes draw, sheath, idle, walk, sprint, defense, block, recovery, switching and charge, plus its light chain, heavy and incoming Echo Shift. The three new weapons include one ability each. Echo Counter remains a Phase 3 callback. Divine Blade has no playable clip.

## Regeneration and validation

Run node tools/phase4-weapons/clips.mjs to regenerate, then node tools/phase4-weapons/check-clips.mjs to load the files, check every target and sample the mixer on a separate Jack instance. The baker samples one-handed poses near 60 Hz and the two-handed sets near 120 Hz. Simulation remains at 60 Hz.

Animation poses combine hips, torso, shoulder turns, leg bends, a reach-constrained two-bone elbow solver and a shared shaft target. Heavy preparation precedes the swing, and multi-hit windows return to a neutral midpoint. The test sampled 181 points per clip. For two-handed clips excluding draw, sheath and switch, the largest measured left hand socket deviation was 15.02 mm on the hammer and 9.01 mm on the spear. This measures socket positions only. No finger contact, motion capture, planted-foot IK, animation retargeting or production-quality transitions are claimed. Mount transfers are discrete. Use actual gameplay contact and recovery markers in Phase 4.1.