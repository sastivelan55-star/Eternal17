# ETERNAL 17

*The world forgets. You remember.*

<<<<<<< HEAD
Phase 1 introduces a playable Jack with temporary original skeletal art. **New Game** starts The Forgotten Warrior. Watch for ten seconds or press Escape to skip. Move with WASD, hold left Shift to walk, click to capture the mouse and use the wheel to zoom. No story progress is saved.

![Jack in Aetheria](docs/screenshots/phase1-rear.png)

## Run locally

On Windows, double-click **Play Eternal 17.cmd** in the project folder. Keep the server window open while playing. The launcher opens the address selected by Vite. Close that window when finished.

Use desktop Chrome, Edge or Firefox with WebGL 2 and WebAssembly. Tested toolchain is Node 24.21.0 with npm 11.19.0. From this folder on Windows run

```powershell
npm.cmd ci
npm.cmd run dev
```

Dependencies are already installed in the delivered workspace. Skip ci there. Open the local address printed by Vite, normally http://localhost:5173/. Stop with Ctrl+C. The first installation needs registry access. Gameplay uses local files via the local HTTP server. Opening index.html directly with file:// is unsupported.

| Input | Phase 1 |
|---|---|
| Arrows, Enter, Escape | Navigate, confirm, pause or return |
| Tab, Shift+Tab, arrows, Space | Navigate settings and adjust native controls |
| WASD, Shift | Camera-relative jog, hold to walk |
| Click then mouse, or drag if denied | Look around |
| Wheel, R | Zoom, recenter behind Jack |
| F3 | Development statistics |
| F4 or V | Toggle live colliders |
| F6 | Skeleton |
| F7 | Inspection camera. WASD flies, Shift accelerates, Space/C adjust height and R resets |
| F8 | Safe spawn |
| F9 | Replay intro from spawn |
| B | Test hand and back sword sockets |
| T | Restart test clock at 17:00 and increment cycle |
| N | Skip to next stage |
| G | Toggle 30× test speed |

F3, F4, F6–F9 and B, V, T, N and G are development tools. The countdown runs in both builds. At zero choose Restart cycle or return to the menu. Escape may first release browser mouse capture. Settings apply without a restart. Fullscreen needs a browser gesture. Restore defaults edits the draft until Apply. Cancel, Back and Escape discard the draft.

## Verification

Regenerate the original temporary rig using `npm run assets:jack`. The validated GLB is already included. Blender is optional. See [the asset guide](docs/ASSET_GUIDELINES.md).

- `npm run check` runs strict TypeScript. `npm test` runs Vitest. `npm run lint` and `npm run format` run ESLint and Prettier.
- `npm run build` builds dist. `npm run preview` serves it locally.
- `npm run smoke` runs the dev server, headless local Chrome and screenshot checks. `npm run smoke -- --prod --edge` runs the production checks in installed Edge after a build. Tests manage their own server and browser. They use isolated profiles.
- After building, `node tests/portraits.mjs` captures three timed views from the production introduction in Chrome and asserts that the clock starts at the gameplay handoff.

See [project status](docs/PROJECT_STATUS.md), [architecture](docs/ARCHITECTURE.md), [design](docs/GAME_DESIGN.md), [canon](docs/STORY_AND_LORE.md), [cycle](docs/TIME_LOOP_RULES.md), [combat](docs/COMBAT_DESIGN.md), [art](docs/ART_DIRECTION.md), [assets](docs/ASSET_GUIDELINES.md), [performance](docs/PERFORMANCE_BUDGET.md) and [roadmap](docs/DEVELOPMENT_ROADMAP.md).
=======
Explore Aetheria as Jack in this 3D action RPG prototype. A 17-minute cycle shapes what happens in the world. Start a **New Game** to play the prologue and opening battle, then explore Dawnfall Village. Press **Escape** to skip each opening sequence.

![Dawnfall Village](docs/phase-9/screenshots/03-dawnfall-1700.png)

## Play on desktop

Use Chrome or Edge with WebGL 2 enabled, a mouse and keyboard. Move with **WASD**, attack with the **left and right mouse buttons**, and interact with **E**. Use **1–4** to change weapons, **I** for equipment, **M** for the map and **J** for the journal.

## Run and deploy

Use Node.js 24 and npm. Run `npm ci` followed by `npm run dev`. For a production build run `npm run build`. Run `npm test` for the automated tests and `node tests/phase9/browser-phase9.mjs --edge` after building for the opening gameplay check on Windows with Edge.

On Vercel import the main branch as **Vite** from the repository root. Use `npm ci`, `npm run build` and output directory `dist`. No environment variables, server or database are required. Saves are stored in the browser.

## Source snapshots

The main branch contains the integrated Phase 9 game. The [original game](https://github.com/sastivelan55-star/Eternal17/tree/snapshot-base) and [phase snapshots](https://github.com/sastivelan55-star/Eternal17/tags) preserve the separate development folders, including the standalone Phase 4 and 5 previews. Each tag represents a complete folder snapshot. The optional character authoring scripts require separate local Blender assets. Downloaded source packs and experimental exports are excluded. All models required by the game are included.

[Original Phase 1 notes](docs/PHASE_1_README.md)
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
