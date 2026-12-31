# ETERNAL 17 — Phase 7 Performance Report

Measured on `ETERNAL-17-PHASE7` (`1280 × 720`, headless `--enable-unsafe-swiftshader`):

| Test Suite | Browser | FPS | Frame Time | Console Errors |
| :--- | :--- | :---: | :---: | :---: |
| `tests/phase7/browser-phase7.mjs` (Dev Full Cycle) | Chrome `159.0.8154.113` | `60.3` | `16.59 ms` | `0` |
| `tests/phase6-world/browser-phase6-1.mjs` (Prod) | Chrome `159.0.8154.113` | `60.2` | `16.61 ms` | `0` |
| `tests/phase6-world/browser-phase6-1.mjs --edge` (Prod) | Edge `159.0.4402.78` | `60.2` | `16.62 ms` | `0` |

- **Reset Execution Time**: `3.1 ms` measured live in-browser (`C2 · PEACEFUL · 1x · Mem 2 · Reset 3.1ms`).
- **Production Bundle**: `dist/assets/index-CKXMbfPP.js` (`3,220.52 kB` / `1,109.51 kB` gzip), `dist/assets/index-cqQW7eie.css` (`20.23 kB` / `5.45 kB` gzip), `156` modules.
