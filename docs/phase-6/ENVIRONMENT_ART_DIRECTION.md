# ETERNAL 17 — Environment Art Direction & Audio Hooks

## 1. Visual Language

ETERNAL 17 blends dark medieval stonecraft with fading celestial gold and creeping crimson blight:
- **Color Anchors**: Warm parchment gold (`#c9a56a`), weathered limestone/slate, deep forest moss, obsidian shadow, abyssal water teal, and restrained crimson veins.
- **Avoided Anti-Patterns**: No neon oversaturation, no untextured primitive cubes, no infinite flat green planes, no cloned identical tree grids. All foliage, boulders, buildings, and monuments vary deterministically by `SeededRng` and biome masks.

## 2. Dynamic Sky, Lighting & Atmospheric Fog

- **Sky (`SkyManager.ts`)**: Single `560 m` camera-centered hemisphere dome (`BackSide`, `fog: false`) computing Rayleigh-inspired zenith-to-horizon gradients, procedural 2-octave FBM scrolling clouds, sun disc + aureole, and crimson lightning flash blending.
- **Lighting (`LightingManager.ts`)**:
  - Single directional sunlight casting shadows across a bounded shadow frustum snapped around Jack (`sunShadowDistance`). Shadow map updates use throttled cadence (`0.12 s` outdoors / `0.40 s` calm) in `Game.ts` to keep CPU/GPU shadow passes light.
  - Hemisphere sky/ground bounce light + localized fill inside Crystal Caverns and Forgotten Library so interiors remain legible rather than pitch black.
- **Fog (`FogManager.ts`)**: `FogExp2` tuned dynamically by biome (`caverns` denser cool blue, `ashen_waste` smoky charcoal-crimson, `forest` damp moss mist), weather (`mist`, `corrupted_storm`), and seventeen-minute corruption stage.

## 3. Vegetation, Wind & Interactive Grass (`FoliageShader.ts`, `VegetationManager.ts`, `TreeGenerator.ts`)

- Shared multi-part procedural geometries (`trunkGeo`, `canopyGeo`, `grassGeo`, `rockGeo`, `mushGeo`) instanced per chunk via `THREE.InstancedMesh` with per-instance biome tinting.
- **GPU Vertex Wind**: Both grass blades and tree canopies displace in vertex shaders using `uTime`, `uWindDir`, `uWindStrength`, and world-space spatial phase.
- **Interactive Player Grass Displacement**: Grass shader receives `uPlayerPos` every frame and bends blades radially away from Jack within `1.6 m` smoothly, recovering organically once he moves past without per-blade JS physics queries.

## 4. Regional Audio Zone Routing (`WorldEventBus` -> `AudioZoneChanged`)

| Region | Audio Zone | Intended Character |
| :--- | :--- | :--- |
| Dawnfall Village | `village` | Warm woodwind/acoustic calm; chimes |
| Whispering Forest | `forest` | Rustling canopy, distant stream, wildlife |
| Shattered Mountains / Celestial Gateway | `mountains` | High mountain wind, sparse stone resonance |
| Crystal Caverns | `caverns` | Subterranean drip, harmonic crystal hum |
| Sunken Temple / Forgotten Library | `temple` | Hollow stonework, water lap, muted choir |
| Ashen Battlefield / Mirror Sanctuary / Throne of Ruin | `corrupted` | Low sub-drone, crimson wind, ember crackle |
