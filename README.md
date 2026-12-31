# ETERNAL 17

*The world forgets. You remember.*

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
