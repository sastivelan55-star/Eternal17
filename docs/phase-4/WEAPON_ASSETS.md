# Model register

All five weapon builds, engraved SVGs, hall geometry and procedural effects are original ETERNAL 17 work. No downloaded models, hosted assets or external textures. The snapshot's original Jack is loaded as an independent instance. The two existing fonts retain their bundled SIL notices in public/assets/fonts. Add these entries to the shared asset register during Phase 4.1.

| Model | Y span, metres | Triangles | GLB bytes |
|---|---:|---:|---:|
| Echo Blade | 1.143 | 4464 | 327820 |
| Twin Fangs, pair | 0.623 | 5232 | 388152 |
| Earthbreaker | 1.404 | 5612 | 410412 |
| Celestial Spear | 2.280 | 6820 | 498264 |
| Divine Blade study | 1.354 | 4704 | 345084 |

Run node tools/phase4-weapons/export.mjs with Node 24 from the isolated root to regenerate the five weapon.glb files. This replaces generated output. It checks scale, normals, node metadata and triangle limits after GLTFLoader round-trip. Optional Blender command is in export_weapons.py. It saves separate refined.glb files and refuses to overwrite them. Blender was unavailable. Review normals and extras before promoting any refined result.

The metal, leather, ribbons, gems and inlays use procedural profiles and PBR material batches. Positive local Y points from grip to tip. Origin is the hand pivot. Use right and left nodes from each GLB, never the combined scene for dual wielding. Inspect mode normalizes display size. Combat trial uses metres. Secondary hand offsets lie on the shaft. Runtime identity and mounting are defined in the registry and adapters/sockets. Each display clone borrows its model geometry and materials. Four compact models preload for instantaneous mounting. The concept loads only on development request. Motion libraries are separate and not fetched by the live procedural preview.

The hall uses seeded floor materials, pooled motes, a central dais, braziers and an orrery. Its static meshes are batched by material. Two short dynamic ribbons follow actual mounted endpoints. An instanced burst pool, fading ring and short-lived borrowed blade silhouettes provide ability cues. The wind is represented by streaks, with no screen refraction or terrain writes.