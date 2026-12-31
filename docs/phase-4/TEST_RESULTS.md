# Verification · 31 December 2026

## Baseline and environment

Sibling snapshot from Eternal 17 0.2.0. Git 2.55.0.windows.5 was installed but status, branch and worktree inspection found no repository. No commit or tracked/untracked classification exists. Node 24.21.0, npm 11.19.0, Python 3.13.15. Blender not detected. Three and @types/three 0.180.0, Rapier 0.19.3, TypeScript 5.9.3, Vite 7.3.8, Vitest 4.1.12, playwright-core 1.66.1. npm ls --depth=0 succeeded. Optional gsap, postprocessing and lil-gui absent and unnecessary.

## Reproduce from the isolated folder

- Scoped Prettier on src/weapon-system, phase4-preview.html, the new tests and JS tooling. The shared format script writes unrelated files, so it was excluded. npm.cmd run lint and node_modules/.bin/tsc.cmd -p tools/phase4-weapons passed.
- npm.cmd test passed 51/51 across five files including all 29 new weapon tests. Coverage includes IDs, frozen definitions, invalid windows, locks, saved progression, all slot timings and directed links, veto, failed spending, recovery, cooldown continuity, target claims, dual mounts, clip validation, wheel direction and effect disposal. No world clock dependency exists in the controller. These tests cannot certify actual production collisions.
- node tools/phase4-weapons/export.mjs, clips.mjs and check-clips.mjs in that same directory passed. See WEAPON_ANIMATIONS.md for hand deviation. Node 24 authoring scripts use a local resolution hook. The optional Blender path remains untested.
- node tools/phase4-weapons/build.mjs passed. The preview JS was 619.63 kB minified, 164.24 kB compressed. Vite warned about chunk size. npm.cmd run build -- --outDir tools/phase4-weapons/game-check also passed. Game JavaScript matched the original build by SHA-256. Neither build was deployed. Both output folders are disposable local verification artifacts, outside the source handoff.
- node tools/phase4-weapons/smoke.mjs passed in headless Chrome 159.0.8154.113 on 6481. The same command with --prod passed on the final build in Edge 159.0.4402.78 on 6482. The dedicated suite replaces the main game smoke command to keep ports and screenshot output separate. Both checked the wheel, switching, three ability demonstrations, locked restrictions, cancellation, disposal and the browser console. The dev route additionally showed the sealed concept. Chrome ran before the last two-handed contact refinement. Edge verified the final revision.
- At 1440 × 900, the last Edge samples showed inspection at 33 FPS, 17 draws and 58,138 triangles, and combat at 28 FPS, 20 draws and 77,334 triangles. Earlier Edge samples reached 58 FPS in inspection. Short samples during automated captures vary considerably. These are not sustained frame rates. No 60 FPS guarantee. Profile actual hardware before shipping.
- node tools/phase4-weapons/audit.mjs checks the two source trees against the starting hash manifest and writes FILES.txt. This audit reports future upstream edits as differences. Do not automatically revert them.

## Captures

[Echo](shots/edge-blade.jpg) · [Wheel](shots/edge-wheel.jpg) · [Fangs](shots/edge-fangs.jpg) · [Jack](shots/edge-jack.jpg) · [Hammer](shots/edge-hammer.jpg) · [Grip](shots/edge-hammer-grip.jpg) · [Spear](shots/edge-spear.jpg) · [Sealed concept](shots/sealed.jpg)