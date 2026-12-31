import { build } from "vite";
await build({
  configFile: false,
  base: "./",
  build: {
    outDir: "tools/phase4-weapons/out",
    target: "es2022",
    rollupOptions: { input: "phase4-preview.html" },
  },
});
