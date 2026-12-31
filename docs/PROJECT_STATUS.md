# Phase 1 delivery audit · 0.2.0

New Game now enters the original Aetheria test area with a playable Jack. On Windows double-click **Play Eternal 17.cmd** and keep its console open. From a terminal in this folder use `npm.cmd run dev -- --open`. Stop it with Ctrl+C. No application installation, login, save creation or Blender setup is needed to play with the existing dependencies.

## Implemented

- The Forgotten Warrior runs for ten seconds with a title, letterbox, two camera setups, an animated glance and a third-person handoff. Escape skips it. The existing CycleClock starts at 17:00 when the HUD appears. It stops during explicit pause, loading, focus loss and cinematics. At zero choose a test restart or the main menu.
- WASD moves relative to the camera. Hold left Shift to walk at 1.95 m/s. Jogging targets 3.95 m/s. Mouse capture, drag fallback, wheel distance, R recenter, pointer release, settings and pause use the existing input owner.
- A 1.80 m kinematic capsule with radius 0.30 m uses the existing Rapier world at 60 Hz. It supports spawn checks, gravity, slope limits, sliding, snap and 0.30 m automatic steps. The visual rig interpolates between physics samples. A separate sphere sweep handles camera clearance.
- The mixer blends in-place actions. Echo Blade mounts on the back with hand socket tests. The HUD shows current health and time. The development overlay adds movement, animation, contact, camera and equipment diagnostics. See [controls](../README.md) for shortcuts.

## Assets and environment

No compatible model was present. Node 24.21.0, npm 11.19.0, Git 2.55.0.windows.5 and TypeScript 5.9.3 were available. This workspace has no .git directory. No new package was needed. Blender and standalone Python were absent from the checked paths.

The temporary Jack GLB was generated directly with Three.js and reloaded through GLTFLoader. It measures 1.803 m with 23 bones, 18,048 triangles, three material batches and six named clips. The GLB is 847,844 bytes. A runtime fallback builds the same rig if the file cannot load. The optional Blender cleanup and re-export script has not been run. See [asset replacement](ASSET_GUIDELINES.md) and [architecture](ARCHITECTURE.md).

## Change map

- New modules in src/player, src/animation, src/equipment, src/cinematics, src/camera/ThirdPersonCamera.ts and src/styles/player.css. New GLB in public/assets/characters/jack. Authoring scripts in tools/blender.
- Updated Game, game states, scene orchestration, input, physics, sanctuary colliders, overlays, main entry, npm scripts and version. Tests live in tests/player.test.ts and tests/browser.mjs. Existing Phase 0 tests and historical screenshots remain available.
- Updated README, project status, architecture, asset guide, roadmap, cycle rules and performance notes. See [intro](screenshots/phase1-establishing.png), [Jack](screenshots/phase1-jack.png), [profile](screenshots/phase1-profile.png), [third-person HUD](screenshots/phase1-rear.png), [walk](screenshots/phase1-walk.png), [ruins](screenshots/phase1-ruins.png), [skeleton](screenshots/phase1-bones.png) and [colliders](screenshots/phase1-physics.png).

## Verification

- Strict TypeScript, ESLint, Prettier and Vite production build passed. Vitest passed 22 tests in four suites. The new checks exercise diagonal input, animation selection, one-shot interruptions, pause and input clearing, spawn recovery, wall sliding, curbs, falling, Aetheria slopes, corridor corners, pillars, a thin trunk, overhead and ground clearance, fallback loading and disposal.
- The Windows launcher started Vite and returned the ETERNAL 17 HTML with HTTP 200. Automated launch verification suppressed default-browser opening. The production capture test used controlled browser time to inspect three frames of the actual introduction, then confirmed the HUD handoff at 17:00.
- Chrome 159.0.8154.113 development and Edge 159.0.4402.78 production passed local browser checks. Both paths entered the world twice, played and skipped the introduction, displayed 17:00 at handoff, paused, resumed and returned to the main menu. App listener counts for window/document/canvas remained 10/3/7 in Chrome and 9/3/7 in Edge. No page exceptions or console errors appeared. The known internal Rapier initialization warning and Vite size warning remain.
- Chrome captured the pointer and recorded Jogging, Walking at 1.95 m/s, a stop on the altar at y = 0.48 m, hand attachment, skeleton, inspection mode, replay, expiration and manual restart. The production build kept the F3 overlay hidden and excluded the development command bindings. See [performance measurements](PERFORMANCE_BUDGET.md).
- Browser tests used isolated headless profiles. Firefox, long play sessions, physical tab switching and lower-end hardware were not verified. Visual checks cover representative poses and scenes, not every possible contact. See the historical section for installed package versions.

## Limitations and next scope

Jack is a stylized procedural stand-in. The face, hair and material wear need an artist pass. The cape uses one secondary bone. Foot placement has no IK and may slide or intersect ridges. Decorative rocks and leaves are approximate or nonblocking. The camera can hide Jack at very short range. Model swaps require matching animation names and a suitable rest pose. Automatic retargeting, fully simulated cloth and authored facial performance are outside this delivery.

Keep the following historical Phase 0 audit for baseline measurements. Its inspection-only, development-only clock and next-phase descriptions are superseded above. Phase 2 has not begun. Start with locomotion contact and transition tests before adding sprint, jumping, dodge and stamina. Combat, NPCs, persistent gameplay saves and full Reaping destruction remain future work.

# Phase 0 delivery audit

**Status** — Working browser foundation, ready for Phase 1 engineering. Future gameplay has not started. The project was initialized in the empty Eternal 17 folder. No pre-existing work was replaced.

## Run

From the project root use `npm.cmd run dev` and open the local address printed by Vite. On a clean checkout first use `npm.cmd ci`. To serve the production build run `npm.cmd run build` followed by `npm.cmd run preview`. Stop servers with Ctrl+C. See [README](../README.md) for controls and test commands.

## Toolchain and files

Node 24.21.0, npm 11.19.0, TypeScript 5.9.3, Vite 7.3.8, Three.js and @types/three 0.180.0, @dimforge/rapier3d-compat 0.19.3, Vitest 4.1.12, ESLint 9.39.5, typescript-eslint 8.79.0, Prettier 3.10.3, playwright-core 1.66.1, Fontsource Cinzel and Cormorant Garamond 5.3.1. Browser APIs supply UI, Web Audio, IndexedDB and localStorage. npm flagged the installed ESLint 9 release as deprecated. Revisit tooling compatibility before the next dependency upgrade.

- Root files include index.html, package.json, package-lock.json, tsconfig.json, vite.config.ts, eslint.config.js, .gitignore, README.md and AGENTS.md.
- src/main.ts and src/core own startup, state, loop, renderer, scenes and typed events. src/engine owns assets, browser input, Rapier and audio. src/config, src/save and src/timeloop hold settings, save schema and CycleClock.
- src/scenes, src/world and src/camera supply two views of the sanctuary, terrain, instancing, foliage, sword, monument and free flight. src/styles and src/ui implement native overlays. public holds the SVG and local font notices. Font binaries come from locked npm packages and are bundled into dist.
- tests contains clock, physics and storage/engine suites and the Playwright harness. docs contains ten design and engineering references plus screenshots. dist is generated.

## Implemented

Real-time menu with custom SVG, 17 marks, keyboard and pointer navigation, disabled Continue, loading milestones, controls, credits and settings. New Game enters a seeded 150 × 150 m test site with a path, hillside forest, overgrown ruins, gateway, arena, pond and sword altar. The separate fly camera supports height, speed, look and reset. Pause freezes the clock. Resume and Main Menu are available.

The engine owns one WebGL 2 renderer, fixed-step physics, scene resource cleanup, device scaling, static shadows, procedural sky, distance haze, mist, dust, simple bloom and depth occlusion. Local preference drafts support presets, individual graphics, UI volume, mouse adjustments and accessibility. Development builds add diagnostics, collision lines and the accelerated seventeen-minute demonstration. See [architecture](ARCHITECTURE.md) and [cycle rules](TIME_LOOP_RULES.md).

## Verified

- Installation, strict checking, lint, formatting, production build and 9 Vitest tests across 3 suites passed. Tests cover threshold ordering, expiration and reset, hidden-state logic, clock controls, terrain ray samples, gravity, removal, invalid records, preference bounds, RAF limits and request deduplication.
- Chrome 159.0.8154.113 dev and Edge 159.0.4402.78 production both opened in isolated headless profiles. Both passed the automated menu, settings persistence, controls, credits, pause, resume and two world round trips without uncaught exceptions or console errors. Edge kept F3 and the timer inactive. The production bundle lacked test timer labels and shortcut strings for G, N and T.
- Chrome acquired pointer lock, recorded camera movement, crossed the first threshold by shortcut and retained the same cycle display while paused. Canvas width followed 1280×720, 1366×768, 1920×1080, 2560×1440 and 2560×1080 viewports. Screenshots were inspected for the menu, world and ultrawide layout. The initial mountain seam and conifer silhouettes were revised.
- Local script listener counts on window, document and canvas remained 10/3/7 in development and 9/3/7 in production. Chrome automation added 13 anonymous handlers including the Playwright listener marker, counted separately from local scripts. These checks do not rule out all memory leaks.
- [Measured performance](PERFORMANCE_BUDGET.md) · [Menu](screenshots/menu.png) · [Ultrawide](screenshots/wide.png) · [World High](screenshots/world-high.png) · [World Low](screenshots/world.png)

## Partial, planned and unverified

- Save support ends at IndexedDB initialization, existence checks, validation and a migration boundary. No progress is created. Continue stays disabled until playable chapters can be restored.
- Audio supplies channel routing, a synthesized click and playback APIs. Music, ambient and dialogue content, subtitles and camera shake are future work. Their settings are disabled. The camera is for inspection and can pass through structures. Proxies are approximate. The static pond has no water simulation. Occlusion and bloom are lightweight screen-space approximations.
- Firefox, genuine OS tab switching, audible output, fullscreen and error recovery across drivers, extended profiling and real third-party GLB/HDR assets were not verified. No implementation blocker remains for this phase.
- Known warnings are Rapier's internal deprecated initialization signature despite calling the public zero-argument API, npm's ESLint notice and Vite's bundle-size warning. The original failed sandbox registry access and config-loader access were resolved with approved commands.
- Next phase should introduce Jack, a capsule controller, third-person camera and animation groundwork. Verify spawn clearance, authored animation scale and dynamic shadows. Combat, enemies, puzzles, Reaping destruction, progression writes, narrative and endings remain on the [roadmap](DEVELOPMENT_ROADMAP.md).
