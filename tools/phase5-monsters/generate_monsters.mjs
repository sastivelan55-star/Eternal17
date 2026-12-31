import fs from "node:fs";
import path from "node:path";
import * as T from "three";
import { createServer } from "vite";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const vite = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const { createHollowBeastRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/HollowBeastRig.ts");
  const { createStoneGuardianRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/StoneGuardianRig.ts");
  const { createShadowWalkerRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/ShadowWalkerRig.ts");
  const { createVenomQueenRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/VenomQueenRig.ts");
  const { createFallenSeraphRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/FallenSeraphRig.ts");
  const { createForgottenReflectionRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/ForgottenReflectionRig.ts");
  const { disposeCreatureRig } = await vite.ssrLoadModule("/src/enemy-system/creatures/CreatureRigUtils.ts");

  const CREATURES = [
    { slug: "hollow-beast", build: createHollowBeastRig, minHeight: 0.9 },
    { slug: "stone-guardian", build: createStoneGuardianRig, minHeight: 3.0 },
    { slug: "shadow-walker", build: createShadowWalkerRig, minHeight: 1.5 },
    { slug: "venom-queen", build: createVenomQueenRig, minHeight: 1.3 },
    { slug: "fallen-seraph", build: createFallenSeraphRig, minHeight: 1.9 },
    { slug: "forgotten-reflection", build: createForgottenReflectionRig, minHeight: 1.5 },
  ];

  const exporter = new GLTFExporter();
  const loader = new GLTFLoader();
  const manifest = [];

  for (const entry of CREATURES) {
    const rig = entry.build();
    const glb = await exporter.parseAsync(rig.root, { binary: true, trs: true });
    const parsed = await loader.parseAsync(glb, "");
    const box = new T.Box3().setFromObject(parsed.scene, true);
    let triangles = 0;
    let meshes = 0;
    parsed.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        meshes++;
        triangles += (obj.geometry.index?.count ?? obj.geometry.attributes.position.count) / 3;
      }
    });
    const height = Number((box.max.y - box.min.y).toFixed(3));
    if (height < entry.minHeight || meshes === 0 || triangles === 0) {
      throw new Error(`Validation failed for ${entry.slug}: height=${height}, meshes=${meshes}`);
    }
    const dir = path.resolve("public/assets/monster-library", entry.slug);
    fs.mkdirSync(dir, { recursive: true });
    const outPath = path.join(dir, `${entry.slug}.glb`);
    fs.writeFileSync(outPath, new Uint8Array(glb));
    manifest.push({
      id: entry.slug,
      glbBytes: glb.byteLength,
      height,
      joints: Object.keys(rig.joints).length,
      meshes,
      triangles,
    });
    disposeCreatureRig(rig);
  }

  fs.mkdirSync(path.resolve("public/assets/monster-library/textures"), { recursive: true });
  fs.mkdirSync(path.resolve("public/assets/monster-library/animations"), { recursive: true });
  fs.mkdirSync(path.resolve("public/assets/monster-library/effects"), { recursive: true });
  fs.writeFileSync(
    path.resolve("public/assets/monster-library/manifest.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), creatures: manifest }, null, 2),
  );
  console.log("Generated & validated Phase 5 monster library:", manifest);
} finally {
  await vite.close();
}
