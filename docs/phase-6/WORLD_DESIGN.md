# ETERNAL 17 — World Design (`src/open-world/`)

**World**: Aetheria  
**Scale**: ~800 × 800 m (`WORLD_SIZE = 832` m, playable half-extent `HALF_WORLD = 400` m, 13 × 13 grid of `64 × 64` m chunks)  
**Coordinate Convention**: Metres, `+Y` up, `-Z` north  
**Deterministic World Seed**: `DEFAULT_WORLD_SEED = 17017`  
**Loop Alignment**: Designed around the 17-minute (`1020` s) `CycleClock`.

---

## 1. Design Philosophy

Aetheria is structured as a compact, interconnected dark-fantasy realm rather than an empty macro-terrain. Every key region lies within 30–110 seconds of sprint traversal along authored primary roads, secondary climbs, or riverbank shortcuts, allowing Jack to explore, discover landmarks, battle corrupted monsters, and witness the world degrade across the seventeen-minute countdown.

The central visual tension contrasts:
- **Aureon's Creation**: Warm morning grass meadows, stone bridges, silver rivers, blue crystalline caverns, sunken temple stonework, and celestial gold/ivory pillars.
- **Malith's Exploitation**: Fractured mountain ridges, crimson-veined ash craters, dead black timber on the Ashen Battlefield, dark-red horizon storms, and chained obsidian spires at the Throne of Ruin.

## 2. Traversal & Road Graph (`AETHERIA_ROADS`)

| Road ID | Name | Kind | Width (m) | Route |
| :--- | :--- | :--- | :---: | :--- |
| `village_to_forest` | Whispering Road | Primary | 4.5 | Dawnfall Village `(0, 72)` -> Whispering Forest `(-118, 12)` |
| `village_to_temple` | Sunken Causeway | Primary | 4.2 | Dawnfall Village `(0, 72)` -> Sunken Temple `(138, 36)` |
| `village_to_battlefield` | King's Northern Road | Primary | 4.8 | Dawnfall Village `(0, 72)` -> Ashen Battlefield `(12, -132)` |
| `forest_to_mountains` | Shattered Ascent | Primary | 3.8 | Whispering Forest `(-118, 12)` -> Shattered Mountains `(-140, -156)` |
| `mountains_to_caverns` | Miner's Gorge | Secondary | 3.4 | Shattered Mountains `(-140, -156)` -> Cave Mouth `(-188, -152)` |
| `temple_to_library` | Archive Steps | Primary | 4.0 | Sunken Temple `(138, 36)` -> Forgotten Library `(168, -108)` |
| `battlefield_to_mirror` | Ashen Pilgrimage | Primary | 4.2 | Ashen Battlefield `(12, -132)` -> Mirror Sanctuary `(42, -242)` |
| `library_to_gateway` | Celestial Ascent | Secondary | 3.8 | Forgotten Library `(168, -108)` -> Celestial Gateway `(222, -232)` |
| `mirror_to_throne` | Ruin Approach | Secondary | 4.2 | Mirror Sanctuary `(42, -242)` -> Throne of Ruin `(0, -346)` |
| `forest_temple_shortcut` | Riverbank Shortcut | Shortcut | 2.8 | `(-62, -22)` -> `(10, -18)` -> `(82, 4)` |

## 3. Water Network (`AETHERIA_RIVER` + Pools + Waterfalls)

- **Silver River (`silver_river`)**: 9 m wide continuous waterway running west-to-east from `(-175, -90)` past Dawnfall Village `(-24, 54)` -> `(35, 50)` into Sunken Temple `(142, 36)` and east to `(210, 56)`. Crossed by the Dawnfall wooden bridge.
- **Pools**: `sunken_temple_basin` `(138, 1.38, 36, r=34)`, `mirror_sanctuary_pool` `(42, 16.10, -242, r=18.5)`, `crystal_cavern_lake` `(-228, -14.1, -158, r=18)`, `forest_spring` `(-152, h+0.8, -26, r=11)`.
- **Waterfalls**: 3 animated waterfall planes at Forest Spring `(-154, -30)`, Sunken Temple `(158, 24)`, and Celestial Cascade `(240, -248)`.

## 4. Authoritative Module Architecture (`src/open-world/`)

`WorldManager` is the single orchestrator owning terrain (`HeightMap`, `TerrainGenerator`, `TerrainCollision`, `TerrainMaterial`), chunk streaming (`ChunkManager`, `WorldLOD`), atmosphere (`SkyManager`, `LightingManager`, `FogManager`, `WindManager`, `WeatherManager`, `CorruptionManager`), vegetation (`TreeGenerator`, `FoliageShader`, `VegetationManager`), water (`RiverSystem`, `WaterShader`), landmarks (`LocationsManager`), ambient life (`AmbientEffects`, `WildlifeManager`), interactions (`InteractionSystem`, `DestructibleManager`, `DiscoverySystem`, `WorldMapRenderer`), and typed events (`WorldEventBus`).
