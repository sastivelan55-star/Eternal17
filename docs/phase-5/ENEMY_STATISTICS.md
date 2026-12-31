# Enemy Statistics & Attack Tables

## Base Attributes

| Enemy | HP | Posture | Walk (m/s) | Chase (m/s) | Sight (m) | Base Armour Red. | Recommended Weapon |
|---|---:|---:|---:|---:|---:|---:|---|
| Hollow Beast | 150 | 60 | 4.5 | 7.5 | 22 | 0% | Twin Fangs |
| Stone Guardian | 550 | 220 | 1.7 | 4.5 | 20 | 60% (armour plates) | Earthbreaker |
| Shadow Walker | 220 | 90 | 3.2 | 4.8 | 24 | 10% | Echo Blade |
| Venom Queen | 650 | 180 | 3.4 | 5.8 | 26 | 18% | Celestial Spear |
| Fallen Seraph | 750 | 200 | 3.8 | 6.4 | 28 | 20% | Celestial Spear |
| Forgotten Reflection | 1000 | 250 | 2.6 | 5.2 | 26 | 12% | Echo Blade |

## Difficulty Presets (`EnemyDifficulty.ts`)

| Preset | Reaction Delay | Aggression | Cooldown Scale | Recovery Scale | Max Melee / Ranged Tokens | Adaptation Mistake Rate |
|---|---:|---:|---:|---:|---:|---:|
| Story | 0.42 s | 0.70× | 1.30× | 1.25× | 1 / 1 | 36% |
| Balanced (Default) | 0.24 s | 1.00× | 1.00× | 1.00× | 2 / 1 | 20% |
| Challenging | 0.14 s | 1.22× | 0.82× | 0.86× | 2 / 2 | 10% |

## Hearing Radii (`DEFAULT_NOISE_RADII`)

- Crouching: `2 m` · Walking: `5 m` · Jogging: `9 m` · Sprinting: `16 m` · Sword Impact: `20 m` · Hammer Impact: `25 m`
- Each obstructing solid wall attenuates effective hearing radius by `0.55×`.
