# ETERNAL 17

*The world forgets. You remember.*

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
