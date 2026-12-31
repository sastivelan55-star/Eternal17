# ETERNAL 17 — Asset Register (Open World, Weapons & Monsters)

All assets loaded or synthesized in `ETERNAL-17-PHASE6-1` are local and require zero runtime CDN URLs.

## 1. Characters, Weapons & Monster GLBs (`public/assets/`)

| Category | Path | Format | Notes / Provenance |
| :--- | :--- | :--- | :--- |
| **Player (Jack)** | `public/assets/characters/jack/jack.glb` | GLB (`847,844` B) | 1.803 m rigged humanoid, 23 bones, 6 embedded clips (authored procedural stand-in). |
| **Echo Blade** | `public/assets/weapon-library/echo-blade/{weapon,motions}.glb` + `icons/echo_blade.svg` | GLB + SVG | Original Phase 4 procedural blade + combat clips (`Armoury` fallback also available). |
| **Twin Fangs** | `public/assets/weapon-library/twin-fangs/{weapon,motions}.glb` + `icons/twin_fangs.svg` | GLB + SVG | Dual blades (main + offhand sockets) + Phase 4 motion set. |
| **Earthbreaker** | `public/assets/weapon-library/earthbreaker/{weapon,motions}.glb` + `icons/earthbreaker.svg` | GLB + SVG | Two-handed stone-iron warhammer + Seismic Break animations. |
| **Celestial Spear** | `public/assets/weapon-library/celestial-spear/{weapon,motions}.glb` + `icons/celestial_spear.svg` | GLB + SVG | Two-handed celestial polearm + Piercing Tempest motions. |
| **Divine Blade** | `public/assets/weapon-library/divine-blade/weapon.glb` + `icons/divine_blade.svg` | GLB + SVG | Locked Aureon relic reserved for Phase 11 progression. |
| **Monsters (6)** | `public/assets/monster-library/{hollow-beast,stone-guardian,shadow-walker,venom-queen,fallen-seraph,forgotten-reflection}/*.glb` + `manifest.json` | GLB + JSON | Original articulated rigs + procedural Three.js runtime hierarchy (`CreatureModelFactory`). |

## 2. World Geometry, Materials & Shaders (`src/open-world/`)

| Asset Group | Location | Implementation |
| :--- | :--- | :--- |
| **Terrain Detail & Bump** | `src/open-world/terrain/TerrainMaterial.ts` | Seeded `256 × 256` RGBA `DataTexture` (`SeededRng(1717)`) + vertex color blending + `onBeforeCompile` shader uniforms. |
| **Sky Dome Shader** | `src/open-world/environment/SkyManager.ts` | Custom procedural GLSL Rayleigh gradient, 2-octave FBM clouds, solar disc, corruption/lightning blend. |
| **Water & Waterfall Shaders** | `src/open-world/water/WaterShader.ts`, `RiverSystem.ts` | Custom transparent GLSL flow, ripple, edge foam, and depth color tinting shaders. |
| **Trees, Grass, Rocks, Mushrooms** | `src/open-world/vegetation/TreeGenerator.ts`, `FoliageShader.ts` | Shared multi-part procedural `BufferGeometry` instanced per chunk with GPU wind sway & player grass displacement. |
| **10 Regional Architectures** | `src/open-world/locations/*.ts`, `LocationsManager.ts` | Original stone cottages, bridges, statues, cave pillars, flooded colonnades, library arches, mirror plinths, seal sockets, and chained spire merged by material (`mergeGeometries`). |
| **Fonts** | `public/assets/fonts/` + `@fontsource/{cinzel,cormorant-garamond}` | Bundled OFL-licensed Cinzel and Cormorant Garamond fonts. |
| **Blender / Authoring Tools** | `tools/blender/`, `tools/phase4-weapons/`, `tools/phase5-monsters/` | Authored offline asset generation & validation scripts (optional at runtime; runtime remains self-contained). |
