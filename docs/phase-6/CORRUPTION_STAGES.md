# ETERNAL 17 — Seventeen-Minute Corruption Progression

Implemented in `src/open-world/environment/CorruptionManager.ts` and synchronized every frame from `CycleClock.remaining` inside `AetheriaWorldScene.ts`.

## Seven Threshold Stages

| Stage | Remaining Time Window | Label | Environmental Effects |
| :---: | :---: | :--- | :--- |
| **1** | `17:00` – `12:00` (`≥ 720 s`) | *The Peaceful World* | Clear sky, warm sunlight, gentle wind, `wildlifeFactor` near `1.0`, clean water. |
| **2** | `12:00` – `08:00` (`480–720 s`) | *The First Disturbance* | Cloud coverage thickens, wind rises, birds begin dispersing, ruins monument glow awakens (`clamped <= 480`). |
| **3** | `08:00` – `05:00` (`300–480 s`) | *The Awakening Ruins* | Sanctuary/temple glyphs brighten, misty atmosphere thickens, ash begins forming below `300 s`. |
| **4** | `05:00` – `02:00` (`120–300 s`) | *The Corruption* | Crimson terrain/vegetation desaturation ramps smoothly (`uCorruption`), sunlight dims (`sunDimming`), `ashIntensity` rises. |
| **5** | `02:00` – `00:30` (`30–120 s`) | *The Dying World* | Dark red horizon sky, heavy wind (`windBoost`), drifting ash particles, wildlife vacates (`wildlifeFactor -> 0`). |
| **6** | `00:30` – `00:00` (`> 0–30 s`) | *The Final Warning* | Intense crimson storm light, monument peak glow, camera tremor/impulse hooks, accelerated storm clouds. |
| **7** | `00:00` (`0 s`) | *The Reaping* | `reapingActive = true`; triggers `CycleExpired` / Reaping hook for Phase 7 invasion & world reset. |

## Transition Smoothing & Safety

- All shaders (`SkyManager`, `TerrainMaterial`, `FoliageShader`, `WaterShader`) consume normalized continuous uniforms (`uCorruption`, `uWind`, `uCloudCover`) computed via `Math.pow(elapsedNorm, 1.35)` — zero shader recompilation occurs across stage thresholds.
- Stage transitions emit typed `CorruptionStageChanged` events on `WorldEventBus`.
- Development builds include time controls (`+` / `−` seconds, Stage presets, and `Reaping` jump) without altering production `CycleClock` rules.
