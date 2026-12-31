# Performance budget and measurements

Targets are 60 FPS at 1080p on suitable desktops and 30 FPS on less powerful supported systems at Low. Prefer fewer than 200 visible calls and 300,000 visible triangles. Keep procedural and common textures at or below 1024², exceptional assets at 2048². Cap pixel ratio at 1.5. Shadow maps run at 512, 1024 or 2048 pixels per side and can be disabled.

## Phase 1 measurements

Development Chrome 159.0.8154.113 on Windows, headless WebGL 2 via ANGLE, Intel Arc Graphics 0x7D55 on D3D11. The final smoke pass used the ordinary 60 FPS limit. The HUD consumes no Three.js draw calls. The skinned character adds 18,048 triangles before equipment and shadow passes.

| Observation | Viewport | Scale | FPS | ms/frame | Calls | Submitted triangles |
|---|---|---|---:|---:|---:|---:|
| Low, idle | 1280×720 | 60% | 59.7 | 16.8 | 75 | 268,811 |
| High, walking | 1280×720 | 100% | 58.8 | 17.0 | 130 | 372,833 |
| High, altar steps | 1280×720 | 100% | 42.6 | 23.5 | 83 | 234,825 |
| High, spawn | 1920×1080 | 100% | 50.9 | 19.7 | 90 | 272,153 |
| High, returned menu | 1920×1080 | 100% | 34.9 | 28.7 | 60 | 266,539 |

FPS and frame times are short samples over at least 500 ms. Geometry and calls are from the last frame of each sample and include shadow renders. Repeating these observations on a loaded machine gives variable results. The earlier Low check during a concurrent build read 44.4 FPS. These observations do not establish sustained 60 FPS. No low-end GPU or extended soak tests were performed.

World shadows refresh in motion and at roughly 12 Hz when stationary. The High walking frame exceeded the preferred 300,000-triangle budget. Profile separate static and dynamic shadow work before increasing the number of animated actors. F4/V physics visualization is costly because it rebuilds lines from Rapier and draws the complete heightfield. Keep it off while profiling normal gameplay.

Phase 1 production JavaScript is 2,937.56 kB minified and 1,023.04 kB gzip. The 847,844-byte GLB loads on New Game, then instances borrow the cached geometry. High world samples showed 41–42 geometries and 10 textures. The return to menu showed 34 and 7, including the cached rig.

## Phase 0 observations

Windows, headless Chrome 159.0.8154.113, WebGL 2 via ANGLE, Intel Arc Graphics 0x7D55, Direct3D 11. Captured from the development overlay after settling, at default 60 FPS cap. Camera at spawn in Aetheria. Menu on its scripted camera path.

| Scene | Viewport | Scale | Sample FPS | ms/frame | Calls | Triangles | Geometries | Textures |
|---|---|---|---|---|---|---|---|---|
| Aetheria Low | 1280×720 | 60% | 60.0 | 16.7 | 43 | 196,091 | 31 | 6 |
| Aetheria High | 1920×1080 | 100% | 60.0 | 16.7 | 61 | 257,943 | 31 | 7 |
| Menu High | 1920×1080 | 100% | 60.0 | 16.7 | 60 | 266,539 | 31 | 7 |

These are short RAF samples over roughly half a second each. Counts use renderer.info across scene and post passes. The static shadow update on entry can cost more. No GPU timestamps, worst-case traversal, prolonged memory profile, uncapped benchmark or low-end hardware data. A sample at the cap does not establish sustained throughput.

The initial detailed menu submitted 305,347 triangles. Culling foliage by cells, reducing grass density and simplifying distant paving brought that view under budget. Re-profile when characters, animated shadows, particles or combat enter. In particular, measure first render and transition latency separately from steady state.

The production JS bundle is 2,894.43 kB minified, 1,008.65 kB gzip. Vite warns about chunk size. Rapier compatibility bundles WebAssembly and initializes during boot. Investigate deferred physics and GLTF decoder loading if network delivery becomes a goal. No network service is needed beyond local static hosting.
