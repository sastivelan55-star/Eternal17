# Phase 1 runtime

This section supersedes the inspection-only and development-only clock behavior recorded below. Game and SceneManager still own one RAF, renderer, input context and scene. New Game loads a cached GLB, then SanctuaryScene constructs world colliders before Player. Game shows CINEMATIC, then DEVELOPMENT_WORLD. EXPIRED offers an explicit test restart or menu. The clock ticks in both release and development while the gameplay context is active. Menus, cinematics and hidden tabs suspend it. Returning focus after gameplay requires Resume.

## Simulation and rendering

1. Player.fixed maps held axes through the camera yaw. PlayerPhysics applies bounded acceleration, normalizes diagonals and turns along the shortest arc. Rapier resolves a kinematic capsule including autostep and snap at 60 Hz. Motion is derived from resolved displacement and contact. Pause overlays the previous state. Visual transforms interpolate the last two foot positions. Physics alone owns translation.
2. AnimationController uses named, in-place mixer actions. Clips are authored against the Jack rest pose. Preserve gait phase during crossfades. Use a higher priority one-shot for a temporary override and subscribe to onComplete. A future root-motion mode must replace desired translation with collision-resolved clip deltas and strip the translation track from the visible mesh.
3. ThirdPersonCamera damps pivot, yaw and pitch. A swept sphere ignoring the avatar shortens the shoulder boom at obstacles. Return is damped. Hide the mesh at very short distances. F7 switches to the old inspection camera in development. The model stays simulated.
4. CinematicDirector owns The Forgotten Warrior. Timeline dispatches crossed callbacks once. Camera keyframes interpolate position, target and FOV. An obscured cut changes to a front angle. Timed callbacks support a dialogue cue and Look animation. Reduced motion uses fixed compositions. Completion and Escape share cleanup. Game restores input, clock and HUD. The browser requires a gesture to capture the mouse.
5. PlayerModel clones the cached rig with SkeletonUtils. Skins share geometries and materials with the cache. On exit remove the instance, release its skeletons, sockets, equipment, mixer and controller before freeing the world. The embedded fallback owns its resources. Dynamic shadows update while moving and at reduced cadence while idle.

# Phase 0 architecture

## Runtime boundaries

src/main.ts starts Game. Game owns the boot and failure paths, UI routing, settings application, one renderer and one game loop. Browser events are registered once per Game and InputManager with abortable handlers. Navigation nodes are replaced on state changes. Avoid registering global handlers from a scene.

GameStateManager owns BOOT → LOADING → MAIN_MENU. Menu panels return to MAIN_MENU. New Game passes through LOADING to DEVELOPMENT_WORLD. PAUSED can resume, edit settings or return through LOADING to MAIN_MENU. Errors expose reload recovery. Save validation cannot yet produce a playable story continuation. Future states are typed separately.

GameLoop limits the render cadence and accumulates seconds for up to six fixed 1/60 steps. It clamps long frames to 100 ms. The frame callback receives interpolation alpha for future rendering. Hidden tabs stop RAF and clear time debt. The inspection camera consumes frame delta and mouse deltas. Replace it with a fixed-step capsule controller plus interpolated camera in Phase 1. Do not move the physics body from a render callback.

## Scene and renderer

SceneManager exits and disposes the old scene before constructing the next. SanctuaryScene shares two compositions. The menu uses an orbit fragment with gentle parallax. The world uses free flight, a 150 m square heightfield, inspection controls and Rapier bodies. Loading progress is weighted by completed tasks including renderer creation, local assets and fonts, physics, scene generation and first render. Additional paint frames allow the DOM to present changes. A failed boot can be retried with a reload.

Builder batches static transforms by geometry and material. Foliage is divided into cullable cells. Terrain's one-metre samples are transposed into Rapier column-major height data. Collider proxies cover the main ruins, larger boulders and nearby trunks. Decorative meshes are intentionally nonblocking. The terrain test uses points inside faces to avoid ambiguous edge hits. Static shadow maps update on scene entry or reconfiguration. Enable updates for moving casters in Phase 1.

Renderer uses one WebGL 2 canvas, a linear render target with depth, optional multisampling, a small screen-space bloom and depth-occlusion pass, ACES and sRGB conversion. Quality change can reallocate render targets without restarting. Lighting, sky and mist live with the scene. Later weather should drive those parameters and invalidate shadows explicitly.

## Data and resource ownership

- EventBus is typed and synchronous. Keep and call the unsubscribe function on exit. CycleClock emits CycleStarted, Threshold and ReapingStarted. Reserve restoration, damage and quest events for owners of those features.
- Settings validate localStorage key eternal17.preferences.v1 field by field. Fullscreen follows the actual document and requires a gesture. SaveStore probes IndexedDB eternal17 / slots, validates v1 and leaves unknown saves untouched. No save writes exist. Follow TIME_LOOP_RULES before adding snapshots.
- AssetManager coalesces requests and deletes rejected cache entries. It owns cached models and textures. A future scene using a borrowed model must detach it before scene disposal or clone its resources. Do not dispose borrowed geometry with scene-owned resources. Scene release traverses owned geometry, instance buffers, materials, textures and skeletons. Renderer owns targets. Rapier worlds are freed on exit.
- AudioManager unlocks on interaction, routes UI and combat through effects and supports positional playback. The current sound is generated per click. Add listener orientation and appropriate pause routing before adding spatial ambience.
- Debug shortcuts and test clock updates require Vite development mode. The production preview retains the inspection camera for evaluation. Keep production debug access disabled.
