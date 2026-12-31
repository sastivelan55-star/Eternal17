# ETERNAL 17 development conventions

Before a major change read README, docs/PROJECT_STATUS.md, docs/ARCHITECTURE.md, the roadmap, lore and relevant design notes. Inspect the corresponding implementation and tests. Confirm scope for the requested phase. Preserve working systems, user files, local saves, lockfile and original art direction.

- Work in strict TypeScript with npm. Keep one renderer, RAF and input owner. Use metres, Y up, seconds and fixed 60 Hz simulation. Use seeded placement and reusable geometry.
- Route gameplay through state changes. Clear held inputs and release pointer lock on exit. Never run world systems behind menus. Never create a second RAF for animation.
- Dispose scene resources and listeners. Keep shared assets owned by their cache. Use typed events at system boundaries. Keep tools behind import.meta.env.DEV and inspect production output.
- Keep durable progression outside disposable scenes. Never overwrite saves implicitly. Add validation, fixture tests and explicit migrations for schema changes.
- Use local licensed assets only. Maintain docs/ASSET_GUIDELINES.md and ship notices. Update status, budgets, test evidence and any affected design contracts.
- Before delivery run npm run format, npm run lint, npm test, npm run build and npm run smoke. Recheck screenshots and browser console. Use npm run smoke -- --prod --edge on Windows with Edge installed. Stop temporary servers. Report unverified items.
