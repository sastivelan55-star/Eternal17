# Creature Animations & Asset Pipeline

Each monster uses a distinct articulated joint hierarchy animated procedurally in `src/enemy-system/animation/EnemyAnimator.ts` and exported as validated GLB binaries in `public/assets/monster-library/`.

## Per-Creature Motion Profiles

- **Hollow Beast**: 21 joints (`Body`, `Spine`, `Chest`, `Neck`, `Head`, `Jaw`, `Tail1..3`, 4× `Hip/Knee/Paw`). Uses bounding/diagonal quadrupedal leg phasing rather than humanoid walking; lowers posture during `Stalk`, tilts neck/jaw during `Howl` and `Bite`, and telegraphs `Leap` before lunging.
- **Stone Guardian**: 12 joints (`Pelvis`, `Torso`, `Head`, `Left/RightShoulder`, `Left/RightForearm`, `Weapon`, `Left/RightLeg`, `Left/RightShin`). Heavy lateral pelvis sway, high overhead windup on `TitanSlam` / `EarthFracture`, rotational torso follow-through on `MountainSweep`, and shield-forward `ShieldCharge`. Destructible armour meshes toggle visibility automatically when broken.
- **Shadow Walker**: 14 joints (`Hips`, `Chest`, `Cloak`, `Head`, dual `Arm/Forearm/Dagger`, dual `Leg/Shin`). Low crouched `Stalk`, billowing cloak pitch, rapid diagonal dagger swings, and `vanished` visibility fade during `Vanish`.
- **Venom Queen**: 14 joints (`Segment_0..10`, `Neck`, `Head`, `Jaw`). `Segment_1..10` follow `EnemyMovement.segments` with fixed `0.72 m` spacing plus sinusoidal S-wave slithering, coiling sweep on `TailSweep`, and jaw opening on `VenomSpit` / `SerpentStrike`.
- **Fallen Seraph**: 16 joints including multi-jointed `Left/RightWingRoot` and `WingMid`. Wing beat frequency accelerates in flight and folds into grounded stances once both wing crystals shatter.
- **Forgotten Reflection**: 13 joints mirroring Jack's 1.82 m proportions with half-mantle sway, sword guard stance (`Defend`), high telegraph windups, and crimson afterimages on `Dodge`.

## Asset Generation

Blender was unavailable on this machine, so `tools/phase5-monsters/generate_monsters.mjs` exports all 6 procedural Three.js rigs via `GLTFExporter`, validates bounds/meshes/triangles with `GLTFLoader`, and writes `public/assets/monster-library/<slug>/<slug>.glb`. Equivalent Blender Python scripts remain ready in `tools/phase5-monsters/create_*.py`.
