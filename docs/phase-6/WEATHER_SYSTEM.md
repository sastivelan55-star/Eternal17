# ETERNAL 17 — Dynamic Weather System

Implemented in `src/open-world/environment/WeatherManager.ts` and `WindManager.ts`.

## Weather Profiles (`WEATHER_PROFILES`)

| Profile ID | Cloud Cover | Fog Density Scale | Wind Scale | Wetness | Rain Opacity | Lightning Chance |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `clear` | `0.18` | `0.78` | `0.80` | `0.00` | `0.00` | `0.00` |
| `partly_cloudy` | `0.42` | `0.92` | `1.00` | `0.05` | `0.00` | `0.00` |
| `overcast` | `0.72` | `1.15` | `1.15` | `0.20` | `0.00` | `0.00` |
| `light_rain` | `0.82` | `1.28` | `1.30` | `0.75` | `0.55` | `0.00` |
| `mist` | `0.60` | `1.65` | `0.60` | `0.35` | `0.00` | `0.00` |
| `wind` | `0.48` | `0.95` | `2.10` | `0.10` | `0.00` | `0.00` |
| `corrupted_storm` | `0.95` | `1.48` | `2.40` | `0.65` | `0.72` | `0.28` |

## Behaviour

- **Rain Particle Pool**: Single pooled `720`-point `THREE.Points` volume centered dynamically around the player (`44 × 20 × 44 m`), scaled by quality preset `particleDensity` via `setDrawRange`.
- **Wet Surface Material**: `wetness` drives `TerrainMaterialController.setWetness`, lowering roughness to `0.34` and darkening surface albedo without shader recompilation.
- **Lightning Accessibility**: `lightningFlash` is suppressed whenever `Settings.reducedMotion` is enabled (`!reducedMotion`).
- **Events**: Emits `WeatherChanged` on `WorldEventBus`.
