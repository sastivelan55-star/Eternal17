# Jack replacement guide

Jack is an original temporary procedural asset. All mesh shapes, skin weights, actions and Echo Blade geometry were authored in this project by OpenAI Codex. Sources are src/player/JackRig.ts, src/animation/Clips.ts and src/equipment/EchoBlade.ts. No borrowed character content or outside attribution. Three vertex-colored PBR materials represent woven cloth and skin, aged metal and hide. Future textured glTF materials can use base color, metallic/roughness, normal, AO and emissive channels through GLTFLoader.

## Rebuild or refine

Run npm run assets:jack with Node 24 from the root. This regenerates public/assets/characters/jack/jack.glb. Keep hand-edited replacements elsewhere before regenerating. The direct path builds the armature, geometry, weights and actions in Three.js, exports a binary GLB, then loads it back and verifies dimensions, bones, normalized weights, triangles and action names. Force this path with npm run assets:jack -- --direct.

When the launcher finds Blender via BLENDER_PATH, PATH or Windows installation directories it runs the generated source through tools/blender/create_jack.py in background factory mode with bundled Python. The script corrects normals, removes degenerate geometry and exports a Y-up skinned GLB with actions. The Node validator checks the result before replacing the runtime file. Check terminal errors and .cache/jack-source.glb if a Blender version changes action names. The optional Blender path has not been executed on this PC.

## Replacement contract

- Use a 1.80 m Y-up character, soles at zero and forward along negative Z. Apply transforms and use one root. Keep Jack's capsule and motion logic independent.
- Supply embedded in-place clips named Idle, Walk, Jog, Turn, Look and Fall. Include all required sockets. Update aliases in PlayerModel.ts for alternate source bone names. Refit local socket transforms and confirm the back scabbard clears the mantle. The generated reference character has Mantle. The Chest attachment remains available for other rigs.
- For differing proportions or rest poses, retarget and bake in the DCC first. A bone name change alone does not convert axes, joint rolls or translations. Recheck foot contact at 1.95 and 3.95 m/s. Check F6 and B in development. Keep the procedural fallback until a replacement passes browser tests.
- Retain any third-party licence and add provenance to the register below before distribution.

# Asset intake and attribution

Use local assets in public/assets organized by type. Name files with lowercase kebab-case, variant and LOD suffix where applicable. Prefer GLB or glTF 2.0 with local dependencies. One unit equals one metre, Y up. Apply transforms and place character origins at ground contact. Use stable joint names, a single root and named clips with documented loop, root-motion and event conventions. Test skin weights and retargeting before accepting animation.

Prefer 1024² maps, 2048² for justified hero details. Assign sRGB to base color and emissive, linear to data maps. Audit GPU cost and disposal. Add local KTX2 or Draco decoders through AssetManager before importing compressed assets. No extracted content or external runtime URLs.

## Register

| Asset | Creator | Source | Licence | Changes | Attribution |
|---|---|---|---|---|---|
| Cinzel 500 Latin | Cinzel Project Authors | @fontsource/cinzel 5.3.1, github.com/NDISCOVER/Cinzel | SIL OFL 1.1 | None | Ship public/assets/fonts/cinzel-license.txt |
| Cormorant Garamond 500 italic Latin | Cormorant Project Authors | @fontsource/cormorant-garamond 5.3.1, github.com/CatharsisFonts/Cormorant | SIL OFL 1.1 | None | Ship public/assets/fonts/cormorant-garamond-license.txt |
| Emblem and title layout | OpenAI Codex for ETERNAL 17 | public/favicon.svg and src/styles | Original project work | Created here | No external asset attribution |
| Sword, monument, landscape, foliage, lighting and texture generation | OpenAI Codex for ETERNAL 17 | src/world and src/scenes | Original project work | Created here | No external asset attribution |
| UI sound | OpenAI Codex for ETERNAL 17 | AudioManager | Original synthesized effect | Created here | No external sample |

Check source and retain licence text for every new third-party asset before distribution. Add modification and credit details here. Keep software licensing separate from content rights.
