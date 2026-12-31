# Adaptive Boss AI — The Forgotten Reflection

`ReflectionAdaptation` (`src/enemy-system/adaptation/ReflectionAdaptation.ts`) implements a deterministic, zero-ML rolling-history tactical analyzer for `forgotten_reflection`.

## Observation & Fairness Rules

- **Bounded Rolling History**: Retains the latest 32 non-idle observable actions (`light_attack`, `heavy_attack`, `dodge_*`, `parry`, `block`, `weapon_switch`, `ability`) along with visible `WeaponCategory` and combat distance.
- **No Input Reading**: Only actions observed while `bb.canSeePlayer` is true enter the buffer; future inputs are never inspected.
- **Minimum Sample Threshold**: Pattern adaptation stays dormant until at least 6 observations are gathered AND the boss reaches **Phase 2 (65% HP: The Memory)**.
- **Human-Like Uncertainty**: Difficulty presets inject `adaptationMistakeRate` (36% Story, 20% Balanced, 10% Challenging) so the boss can still misread or mistime counters.

## Tactical Responses

| Detected Player Habit | Phase 2–3 Adaptation | Counterplay / Weakness |
|---|---|---|
| Repeated light attacks (`>= 45%`) | Raises guard (`defend`) and increases `memory_counter` utility | Heavy attacks break through; stagger on parry |
| Repeated heavy attacks (`>= 35%`) | Lateral repositioning and recovery punishes | Feint into fast light cuts or weapon swap |
| Repeated parries (`>= 25%`) | Boosts `delayed_feint_thrust` to disrupt parry timing | Dodge laterally or interrupt windup |
| Repeated back-dodges (`>= 30%`) | Uses advancing thrust attacks to catch backward exits | Side-dodge or close in |
| Weapon switch / tactic shift | Sets `patternBrokenByPlayer = true`, reducing attack bias and exposing `pattern_break` | Changing weapons mid-fight creates reliable openings |
| Phase 3 (`<= 30% HP`) | Unlocks `echo_eclipse_combo` and crimson afterimage dodges | Preserve spacing and punish combo recovery |

## Cross-Cycle Memory Hook

`CycleMemoryAdapter` persists only aggregate `PlayerTendencySnapshot` ratios (never raw input logs or personal data) when defeated or synced across future world resets.
